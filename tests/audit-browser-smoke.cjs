'use strict';
// Production artifact, disposable contexts, fixture-only transport. Selectors
// deliberately exercise the exact user flows that failed the product audit.
const assert=require('node:assert/strict');
const {chromium,webkit,devices}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.env.PAGES_ARTIFACT||'dist'),prefix='/travel-itinerary/';
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  const uri=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(root,uri.slice(prefix.length)||'index.html');
  if(!uri.startsWith(prefix)||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'text/plain'});
  fs.createReadStream(file).pipe(res);
});
const sample={id:'spring',name:'Spring',startDate:'2027-04-05',endDate:'2027-04-07',
  homeCurrency:'AED',baseCurrency:'MAD',budget:500,days:[5,6,7].map(n=>({
    title:'Day '+n,date:'2027-04-0'+n,checklist:['Pack camera','Buy water'],
    timeline:[{label:'Museum',placeQuery:'Tokyo National Museum',lat:null,lon:null},{label:'Park',placeQuery:'Central Park',lat:' ',lon:''}]
  }))};
async function run(engine,base){
  const wk=engine==='webkit';
  const browser=await (wk?webkit:chromium).launch({executablePath:process.env[wk?'SMOKE_WEBKIT_EXECUTABLE':'SMOKE_CHROMIUM_EXECUTABLE']});
  async function scenario(name,fn,{seed={},hash='',route,init,width=390,height=844}={}){
    const context=await browser.newContext({...devices[wk?'iPhone 13':'Pixel 7'],deviceScaleFactor:1,viewport:{width,height},
      serviceWorkers:'block',reducedMotion:'reduce',colorScheme:'light',timezoneId:'Asia/Dubai',locale:'en-US'});
    try{
      await context.addInitScript(seed=>{
        if(!localStorage.getItem('fixture-loaded')){
          for(const [key,value] of Object.entries(seed))localStorage.setItem(key,value);
          localStorage.setItem('fixture-loaded','1');
        }
      },seed);
      if(init)await init(context);
      await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():route?route(r):r.abort());
      const p=await context.newPage(),errors=[];
      p.setDefaultTimeout(8000);
      p.on('pageerror',err=>errors.push(err.message));
      const loc=selector=>p.locator(selector);
      const click=async selector=>{await loc(selector).click();await p.evaluate(()=>window.__app.router.whenTransitionEnds());};
      const saved=key=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
      const importFile=async data=>{
        await click('#libraryImport');
        await loc('#initialFile').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
        await loc('#dayTools').waitFor();
      };
      await p.goto(base+hash);
      await fn({p,context,loc,click,saved,importFile});
      assert.deepEqual(errors,[]);
      console.log(engine+' PASS '+name);
    }finally{await context.close();}
  }
  try{
    await scenario('import, maps, sharing and cold library recovery',async({p,loc,click,saved,importFile})=>{
      await importFile({...sample,dayCount:3,start:'user field',dayDate:'user field'});
      assert.match(await loc('[data-stop-title="0"]').getAttribute('href'),/Tokyo\+National\+Museum/);
      await click('#dayTools');await click('#shareDay');
      assert.equal(await loc('.day-share-preview a').count(),0);
      await p.goto(base+'#/trips');await p.reload();await loc('#backupAll').waitFor();
      assert.equal(await loc('.library-trip').count(),2);
      assert.equal((await saved('trips_v1')).spring.dayCount,3);
    },{seed:{trips_v1:JSON.stringify({other:{...sample,id:'other',name:'Another trip'}})}});
    await scenario('date edits, monetary input and confirmation before trimming',async({p,loc,click,saved})=>{
      await click('#libraryNew');await loc('#tfName').fill('City break');
      await loc('#tfStart').fill(sample.startDate);await loc('#tfEnd').fill(sample.endDate);
      await loc('#tfBudget').fill('12,50');await click('#tfSave');await loc('#dayTools').waitFor();
      assert.equal((await saved('trips_v1'))['city-break'].budget,12.5);
      await click('#tripMenuTrigger');await click('#tmEdit');
      await loc('#tfStart').fill('2027-05-10');await loc('#tfEnd').fill('2027-05-14');
      await click('#tfSave');await loc('#tfSave').waitFor({state:'detached'});
      assert.equal(await loc('[data-day]').count(),5);
      assert.match(await loc('#dayTools').getAttribute('aria-label'),/May 10/);
      await click('[data-tab="spend"]');await click('#spendFloatingAdd');
      assert.equal(await loc('#exDate').inputValue(),'2027-05-10');
      await loc('#exAmt').fill('12,50');await click('#exSave');await loc('#exSave').waitFor({state:'detached'});
      assert.equal((await saved('expenses_city-break'))[0].amt,12.5);
      await click('[data-tab="trip"]');await click('#tripMenuTrigger');await click('#tmEdit');
      await loc('#tfEnd').fill('2027-05-11');await click('#tfSave');
      await loc('.trip-detail-error').waitFor();
      assert.equal((await saved('trips_v1'))['city-break'].days.length,5);
      await loc('#tfTrim').check();await click('#tfSave');await loc('#tfSave').waitFor({state:'detached'});
      assert.equal((await saved('trips_v1'))['city-break'].days.length,2);
      assert.equal((await saved('expenses_city-break'))[0].date,'2027-05-10');
    });
    await scenario('unknown conversion stays unknown in report',async({loc,click,importFile})=>{
      await importFile(sample);await click('[data-tab="spend"]');await click('#spendFloatingAdd');
      await loc('#exAmt').fill('100');await click('#exSave');await click('[data-all-days]');await click('#spendPDF');
      assert.equal(await loc('.pdf-doc .tot').innerText(),'—');
      const report=await loc('.pdf-doc').innerText();
      assert.match(report,/Known total/);assert.match(report,/MAD 100\.00/);assert.doesNotMatch(report,/AED 0|remaining/);
    });
  }finally{await browser.close();}
}
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    for(const engine of (process.env.SMOKE_ENGINES||'chromium,webkit').split(',')){
      await run(engine,'http://127.0.0.1:'+server.address().port+prefix);
    }
  }finally{server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
