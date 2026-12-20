'use strict';
// Browser-level integration against a fake transport. Never sign in to the real
// Firebase project from CI or send the fixture to it.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium,webkit,devices}=require('playwright');
const {tripRecords}=require('../assets/trip-sync-model.js');
const root=path.resolve(process.env.PAGES_ARTIFACT||'dist');
const prefix='/travel-itinerary/';
const trip={id:'sync-qa',name:'Synthetic sync trip',startDate:'2027-06-01',endDate:'2027-06-02',days:[]};
let data={marker:'',records:{}};
const sdk={
  app:'export const registry={};export const initializeApp=()=>registry;',
  auth:`let user=localStorage.getItem('fixture-login')?{email:'sync@example.invalid',uid:'fixture-user',emailVerified:true}:null,listen;
    export const browserLocalPersistence={};export const initializeAuth=()=>({});
    export const onAuthStateChanged=(auth,callback)=>{listen=callback;callback(user);return ()=>{};};
    export const signInWithEmailAndPassword=()=>{user={email:'sync@example.invalid',uid:'fixture-user',emailVerified:true};listen(user);};
    export const signOut=()=>{user=null;listen(null);};`,
  firestore:`import {registry} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
    const call=async body=>(await fetch('./sync-fixture',{method:'POST',body:JSON.stringify(body)})).json();
    const snap=v=>({data:()=>v});export const getFirestore=app=>{if(app!==registry)throw Error('Mismatched Firebase module');return {};};
    export const collection=()=>({});export const doc=(parent,...ids)=>ids.at(-1);
    export const onSnapshot=(ref,callback)=>{let previous;
      const check=async()=>{const {marker}=await call({read:true});if(marker!==previous){previous=marker;callback({metadata:{fromCache:false}});}};
      const timer=setInterval(()=>check().catch(()=>{}),300);check().catch(()=>{});return ()=>clearInterval(timer);};
    export const getDocFromServer=async()=>snap({value:(await call({read:true})).marker});
    export const getDocsFromServer=async()=>({docs:Object.entries((await call({read:true})).records).map(([id,value])=>({id,data:()=>value}))});
    export const runTransaction=async(db,callback)=>{const state=await call({read:true});const ops={};let next=state.marker;
      await callback({get:async()=>snap({value:state.marker}),set:(id,value)=>{if(id==='revision')next=value.value;else ops[id]=value;},delete:id=>ops[id]=null});
      await call({next,ops});};`
};
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://local');
  if(url.pathname===prefix+'sync-fixture'){
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const request=JSON.parse(Buffer.concat(chunks));
    if(request.ops){for(const [key,item] of Object.entries(request.ops))if(item)data.records[key]=item;else delete data.records[key];data.marker=request.next;}
    res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(data));
  }
  if(!url.pathname.startsWith(prefix))return res.writeHead(404).end();
  const file=path.resolve(root,url.pathname.slice(prefix.length)||'index.html');
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
});
async function run(engine,base){
  data={marker:'',records:{}};
  const wk=engine==='webkit',browser=await (wk?webkit:chromium).launch({
    executablePath:process.env[wk?'SMOKE_WEBKIT_EXECUTABLE':'SMOKE_CHROMIUM_EXECUTABLE']
  });
  async function phone(seed,reconnect=false){
    let unavailable=reconnect;
    const context=await browser.newContext({...devices[wk?'iPhone 13':'Pixel 7'],serviceWorkers:'block',reducedMotion:'reduce',colorScheme:'dark'});
    await context.route('**/*',route=>{
      const url=route.request().url();
      if(url.startsWith(base))return route.continue();
      const fixture=/^https:\/\/www\.gstatic\.com\/firebasejs\/13\.4\.0\/firebase-(app|auth|firestore)\.js$/.exec(url);
      if(fixture&&unavailable)return route.abort('internetdisconnected');
      if(fixture)return route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:sdk[fixture[1]]});
      return route.abort();
    });
    if(seed)await context.addInitScript(trip=>{localStorage.setItem('trips_v1',JSON.stringify({[trip.id]:trip}));},trip);
    if(reconnect)await context.addInitScript(()=>{
      localStorage.setItem('itinerary_sync_enabled_v1','fixture-user');
      if(!localStorage.getItem('itinerary_sync_last_v1'))localStorage.setItem('itinerary_sync_last_v1',JSON.stringify({uid:'fixture-user',at:1700000000000}));
      localStorage.setItem('fixture-login','yes');
    });
    const page=await context.newPage();await page.goto(base);
    if(reconnect){
      await page.waitForFunction(()=>__app.sync.status==='unavailable',null,{timeout:8000});
      await page.evaluate(()=>__app.saveExpenses('sync-qa',[{id:'saved-offline',cur:'AED',amt:8}]));
      await page.reload();
      await page.waitForFunction(()=>__app.sync.status==='unavailable',null,{timeout:8000});
      assert.equal(await page.evaluate(()=>__app.sync.lastSuccess),1700000000000);
      assert.match(await page.evaluate(()=>__app.sync.describe()),/waiting to sync/);
      await page.getByRole('button',{name:'App settings'}).tap();
      await page.getByRole('button',{name:'Sync across phones',exact:true}).tap();
      await page.locator('#syncLast').filter({hasText:'Last sync'}).waitFor();
      await page.locator('#syncStatus').filter({hasText:'waiting to sync'}).waitFor();
      await page.waitForFunction(()=>__app.sync.status==='unavailable',null,{timeout:8000});
      unavailable=false;
      await page.evaluate(()=>window.dispatchEvent(new Event('online')));
      await page.waitForFunction(()=>__app.sync.status==='synced',null,{timeout:8000});
      assert.equal(await page.evaluate(()=>__app.sync.pending),false);
      assert.equal(await page.evaluate(()=>__app.sync.lastSuccess>1700000000000),true);
      assert.equal(JSON.parse(data.records['expense|sync-qa|saved-offline'].payload).amt,8);
      return context.close();
    }
    await page.getByRole('button',{name:'App settings'}).tap();
    await page.getByRole('button',{name:'Sync across phones',exact:true}).tap();
    const sheet=page.getByRole('dialog',{name:'Sync your trips'});
    await sheet.getByRole('textbox',{name:'Email',exact:true}).waitFor();
    assert.equal(await sheet.getByText('Access your trips on all your devices.',{exact:true}).isVisible(),true);
    assert.equal(await sheet.getByRole('button',{name:'Forgot password?',exact:true}).isVisible(),true);
    assert.equal(await sheet.getByRole('button',{name:'Create account',exact:true}).isVisible(),true);
    const geometry=()=>sheet.evaluate(dialog=>{
      const rect=dialog.getBoundingClientRect(),submit=dialog.querySelector('.sync-submit').getBoundingClientRect(),email=dialog.querySelector('#syncEmail').getBoundingClientRect();
      return {width:rect.width,offset:innerHeight-rect.bottom,center:Math.abs(rect.left+rect.width/2-innerWidth/2),
        radius:parseFloat(getComputedStyle(dialog).borderBottomRightRadius),fullWidth:Math.abs(submit.width-email.width)<1,
        noGrip:getComputedStyle(dialog.querySelector('.sheet-handle')).display==='none'};
    });
    const mobile=await geometry();
    assert.ok(mobile.offset>=12&&mobile.center<1&&mobile.radius>=24&&mobile.fullWidth&&mobile.noGrip,'mobile login floats above the edge');
    if(seed){
      const old=page.viewportSize();
      await page.setViewportSize({width:1587,height:991});
      const tablet=await geometry();
      assert.ok(Math.abs(tablet.width-604)<1&&tablet.offset>=95&&tablet.center<1&&tablet.radius===32&&tablet.fullWidth,'wide login matches reference dimensions');
      if(process.env.SMOKE_ARTIFACTS){fs.mkdirSync(process.env.SMOKE_ARTIFACTS,{recursive:true});await page.screenshot({path:path.join(process.env.SMOKE_ARTIFACTS,engine+'-sync-wide.png')});}
      await page.setViewportSize(old);
    }
    await sheet.getByRole('textbox',{name:'Email',exact:true}).fill('sync@example.invalid');
    await sheet.getByLabel('Password',{exact:true}).fill('fake-password');
    await sheet.getByRole('button',{name:'Show password',exact:true}).tap();
    assert.equal(await sheet.getByLabel('Password',{exact:true}).getAttribute('type'),'text');
    await sheet.getByRole('button',{name:'Hide password',exact:true}).tap();
    assert.equal(await sheet.getByLabel('Password',{exact:true}).getAttribute('type'),'password');
    await sheet.getByRole('button',{name:'Sign in',exact:true}).tap();
    await sheet.getByRole('button',{name:'Turn on sync',exact:true}).waitFor();
    return {context,page,sheet};
  }
  async function enable(phone){
    await phone.sheet.getByRole('button',{name:'Turn on sync',exact:true}).tap();
    await phone.sheet.getByText('Synced',{exact:true}).waitFor();
    await phone.sheet.getByRole('button',{name:'Close',exact:true}).tap();
    await phone.sheet.waitFor({state:'detached'});
  }
  try{
    await phone(true,true);
    data={marker:'',records:{}};
    const first=await phone(true);
    assert.equal(Object.keys(data.records).length,0,'sign-in does not upload by itself');
    await enable(first);
    assert.equal(Object.values(data.records)[0].kind,'trip');
    const second=await phone(false);
    await enable(second);
    await second.page.getByText(trip.name,{exact:true}).waitFor();
    await second.page.evaluate(()=>__app.saveExpenses('sync-qa',[{id:'coffee',cur:'AED',amt:'15',date:'2027-06-01'}]));
    await second.page.waitForFunction(async()=>{const r=await fetch('./sync-fixture',{method:'POST',body:'{}'});return !!(await r.json()).records['expense|sync-qa|coffee'];});
    await first.page.bringToFront();
    const settings=first.page.getByRole('button',{name:'App settings'});
    await settings.tap();
    await first.page.getByRole('button',{name:'Sync across phones',exact:true}).tap();
    await first.sheet.getByRole('button',{name:'Sync now',exact:true}).click();
    await first.page.waitForFunction(()=>__app.expensesFor('sync-qa').some(item=>item.id==='coffee'));
    await first.sheet.getByRole('button',{name:'Close',exact:true}).tap();
    await first.sheet.waitFor({state:'detached'});
    await first.page.getByRole('button',{name:'Import',exact:true}).tap();
    await first.page.getByRole('button',{name:'Restore a backup',exact:true}).tap();
    const restore=first.page.getByRole('dialog',{name:'Restore a backup'});
    await restore.getByText(/linked to sync/).waitFor();
    assert.equal(await restore.locator('input[type="file"]').count(),0);
    const attempt=()=>first.page.evaluate(async()=>{
      try{await __app.restoreBackup({format:'travel-itinerary-backup',version:1,storage:{trips_v1:'{}'}});return 'unexpected success';}
      catch(error){return error.message;}
    });
    assert.match(await attempt(),/linked to sync/);
    await first.page.evaluate(()=>__app.sync.signOut());
    assert.match(await attempt(),/linked to sync/,'signing out does not make a previously synced device safe for restore');
    assert.equal(Object.keys(data.records).length,2,'older backup neither deletes the trip nor changes cloud expenses');
    assert.equal(await second.page.evaluate(()=>__app.expensesFor('sync-qa').length),1);
    await first.context.close();await second.context.close();
    const copies=side=>({
      trips_v1:JSON.stringify(Object.fromEntries(['coast','hills'].map(id=>[id,{...trip,id,name:id+' '+side,
        days:[{title:'Arrival',timeline:[{label:side+' station',_visitId:'first'}]}]}]))),
      expenses_coast:JSON.stringify([{id:'meal',cur:'AED',note:'Meal '+side,amt:side==='device'?7:17}]),
      visited_hills:JSON.stringify({first:side==='device'})
    });
    const local=copies('device'),remote=copies('cloud');
    data={marker:'cloud-1',records:Object.fromEntries(tripRecords(remote,v=>v))};
    const third=await phone(false),{page,sheet}=third;
    await page.evaluate(saved=>{for(const [key,value] of Object.entries(saved))localStorage.setItem(key,value);},local);
    assert.match(await sheet.innerText(),/separate browser profile/);
    await sheet.locator('#syncEnable').click();await sheet.locator('#conflictReview').waitFor();
    assert.equal(await sheet.locator('.sync-trip').count(),2);
    assert.match(await sheet.innerText(),/Meal device/);
    assert.match(await sheet.innerText(),/cloud station/);
    assert.equal(await sheet.locator('#syncApply').isDisabled(),true);
    await sheet.locator('#syncCancel').click();await sheet.waitFor({state:'detached'});
    assert.equal(data.marker,'cloud-1');
    assert.equal(await page.evaluate(()=>localStorage.trips_v1),local.trips_v1);
    await page.getByRole('button',{name:'App settings'}).tap();
    await page.getByRole('button',{name:'Sync across phones',exact:true}).tap();
    await sheet.locator('#conflictReview').waitFor();
    const viewport=page.viewportSize();
    await page.setViewportSize({width:320,height:568});
    assert.ok(await sheet.evaluate(node=>node.scrollWidth<=node.clientWidth+1),'review must fit a narrow screen');
    if(process.env.SMOKE_ARTIFACTS)await page.screenshot({path:path.join(process.env.SMOKE_ARTIFACTS,engine+'-review.png')});
    await page.setViewportSize(viewport);
    await sheet.locator('.sync-trip').filter({hasText:'coast device'}).locator('input[value="local"]').check();
    await sheet.locator('.sync-trip').filter({hasText:'hills device'}).locator('input[value="cloud"]').check();
    await page.evaluate(()=>dispatchEvent(new Event('focus')));
    for(const [button,expected] of [['syncSaveLocal',local],['syncSaveCloud',remote]]){
      const download=page.waitForEvent('download');
      await sheet.locator('#'+button).click();
      const archive=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'));
      const sandbox=await browser.newContext({serviceWorkers:'block'});
      await sandbox.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
      const viewer=await sandbox.newPage();
      await viewer.goto(base);
      const restored=await viewer.evaluate(async archive=>{await __app.restoreBackup(archive);return JSON.parse(localStorage.trips_v1);},archive);
      assert.deepEqual(restored,JSON.parse(expected.trips_v1));
      assert.equal(await viewer.evaluate(()=>localStorage.expenses_coast),expected.expenses_coast);
      await sandbox.close();
    }
    assert.equal(await sheet.locator('#syncApply').isDisabled(),true);
    await sheet.locator('#syncSaved').check();
    page.once('dialog',dialog=>dialog.accept());
    await sheet.locator('#syncApply').click();
    await sheet.getByText('Synced',{exact:true}).waitFor();
    const merged=await page.evaluate(()=>JSON.parse(localStorage.trips_v1));
    assert.equal(merged.coast.name,'coast device');assert.equal(merged.hills.name,'hills cloud');
    assert.equal(JSON.parse(data.records['expense|coast|meal'].payload).amt,7);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.visited_hills).first),false);
    await sheet.locator('#syncSignout').click();
    await sheet.getByText(/separate browser profile/).waitFor();
    console.log(engine+': per-trip conflict review, cancel, recovery restore, independent choices and sign-out help');
    console.log(engine+': Firestore opt-in, two-phone round trip and restore isolation (mock transport)');
  }finally{await browser.close();}
}
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port+prefix;
  try{for(const engine of (process.env.SMOKE_ENGINES||'chromium,webkit').split(','))await run(engine,base);}
  finally{server.closeAllConnections();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
