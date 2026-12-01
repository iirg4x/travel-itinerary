'use strict';
// Browser-level integration against a fake transport. Never sign in to the real
// Firebase project from CI or send the fixture to it.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium,webkit,devices}=require('playwright');
const root=path.resolve(process.env.PAGES_ARTIFACT||'dist');
const prefix='/travel-itinerary/';
const trip={id:'sync-qa',name:'Synthetic sync trip',startDate:'2027-06-01',endDate:'2027-06-02',days:[]};
let data={marker:'',records:{}};
const sdk={
  app:'export const initializeApp=()=>({});',
  auth:`let user,listen;
    export const browserLocalPersistence={};export const initializeAuth=()=>({});
    export const onAuthStateChanged=(auth,callback)=>{listen=callback;callback(user);return ()=>{};};
    export const signInWithEmailAndPassword=()=>{user={email:'sync@example.invalid',uid:'fixture-user',emailVerified:true};listen(user);};
    export const signOut=()=>{user=null;listen(null);};`,
  firestore:`const call=async body=>(await fetch('./sync-fixture',{method:'POST',body:JSON.stringify(body)})).json();
    const snap=v=>({data:()=>v});export const getFirestore=()=>({});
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
  async function phone(seed){
    const context=await browser.newContext({...devices[wk?'iPhone 13':'Pixel 7'],serviceWorkers:'block',reducedMotion:'reduce'});
    await context.route('**/*',route=>{
      const url=route.request().url();
      if(url.startsWith(base))return route.continue();
      const fixture=/^https:\/\/www\.gstatic\.com\/firebasejs\/13\.4\.0\/firebase-(app|auth|firestore)\.js$/.exec(url);
      if(fixture)return route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:sdk[fixture[1]]});
      return route.abort();
    });
    if(seed)await context.addInitScript(trip=>{localStorage.setItem('trips_v1',JSON.stringify({[trip.id]:trip}));},trip);
    const page=await context.newPage();await page.goto(base);
    await page.getByRole('button',{name:'App settings'}).tap();
    await page.getByRole('button',{name:'Sync across phones',exact:true}).tap();
    const sheet=page.getByRole('dialog',{name:'Sync across phones'});
    await sheet.getByRole('textbox',{name:'Email',exact:true}).fill('sync@example.invalid');
    await sheet.getByLabel('Password',{exact:true}).fill('fake-password');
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
    console.log(engine+': Firestore opt-in and two-phone round trip (mock transport)');
  }finally{await browser.close();}
}
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port+prefix;
  try{for(const engine of (process.env.SMOKE_ENGINES||'chromium,webkit').split(','))await run(engine,base);}
  finally{server.closeAllConnections();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
