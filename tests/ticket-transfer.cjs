const {fixtureSource,moduleBody}=require('./helpers/source.cjs');
'use strict';
// Async transfer UI contracts with synthetic backups and no browser or IDB access.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fixtureSource('ticket-transfer.js');
const turn = () => new Promise(resolve => setImmediate(resolve));
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return {promise,resolve,reject}; }
function candidate(version=2, ticketCount=1) { return {version,storage:{trips_v1:JSON.stringify({fictional:{id:'fictional',name:'Sample trip',days:[]}}),active_trip:'fictional'},tickets:Array.from({length:ticketCount},(_,i)=>({id:'sample-'+i}))}; }
function setup(overrides={}) {
  const calls={exports:0,validations:[],restores:[],applies:[],downloads:[],toasts:[],routes:[],sheets:[]};
  const api={
    exportBackup:async()=>{calls.exports++;return candidate();},
    validateBackup:async raw=>{calls.validations.push(raw);return candidate();},
    restoreBackup:async raw=>{calls.restores.push(raw);return {storage:raw.storage};},
    ...overrides
  };
  const storage=new Map();
  function sheet(html) {
    const closed=deferred(),attrs=new Map(),nodes=new Map();
    const node=id=>{if(!nodes.has(id))nodes.set(id,{id,disabled:id==='#restoreGo',value:'',textContent:'',files:[],clicks:0,click(){this.clicks++;}});return nodes.get(id);};
    for(const id of ['#restoreChoose','#restoreFile','#restoreStatus','#restoreCancel','#restoreGo'])node(id);
    const ui={html,active:true,closes:0,closeAttempts:[],sheet:{dataset:{},setAttribute:(key,value)=>attrs.set(key,value),removeAttribute:key=>attrs.delete(key),getAttribute:key=>attrs.get(key)},$:node,isCurrent:()=>ui.active,close:()=>{ui.closeAttempts.push(ui.sheet.dataset.dismissLocked);if(ui.sheet.dataset.dismissLocked==='true')return closed.promise;if(ui.active){ui.active=false;ui.closes++;closed.resolve();}return closed.promise;},closed:closed.promise,attrs,nodes};
    calls.sheets.push(ui);return ui;
  }
  class App {}
  const AppData={hasSyncLink:()=>storage.has('linked'),linkedRestoreMessage:'This app is linked to sync.'};
  const context={App,AppData,TripTickets:api,Storage:{get:key=>storage.get(key)||null},isoLocal:()=> '2027-03-04',window:{},Date,JSON,Promise,encodeURIComponent,esc:x=>String(x),svg:()=>'<svg></svg>',toast:message=>calls.toasts.push(message)};
  vm.createContext(context);vm.runInContext(source,context);
  const app=new App();Object.assign(app,{sheet,store:{trips:{}},download:(name,body)=>calls.downloads.push({name,body}),applyBackupStorage:values=>{calls.applies.push(values);return values.active_trip||null;},router:{go:route=>calls.routes.push(route)}});
  function file(name='sample-backup.json',text='sample',size=10) {let reads=0;return {name,size,text:()=>{reads++;return typeof text==='function'?text():Promise.resolve(text);},get reads(){return reads;}};}
  function choose(ui,item) {const input=ui.$('#restoreFile');input.files=[item];input.value='selected';return input.onchange({target:input});}
  return {app,calls,api,storage,file,choose};
}
// Exercise the production Router guard, including its real render/Chrome path.
const routerSource=moduleBody('navigation-policy.js')+'\n'+moduleBody('router.js');
function routerSetup() {
  const calls={pushes:[],replacements:[],writes:[],constructs:[],builds:0,mounts:0,unmounts:0,renders:0,chrome:0,closes:0},events=new Map();
  const location={hash:'#/trip/fictional/day/1'},storage=new Map([['last_route','/trip/fictional/day/1']]);
  const outlet={replaceChildren(){calls.renders++;}},node={querySelector:()=>null};
  const app={datasetVersion:'original',applyChrome(){calls.chrome++;},store:{activeId:()=> 'fictional'}};
  const context={Map,Promise,Number,decodeURIComponent,console,location,
    history:{scrollRestoration:'auto',pushState(_s,_t,hash){calls.pushes.push(hash);location.hash=hash;},replaceState(_s,_t,hash){calls.replacements.push(hash);location.hash=hash;}},
    window:{scrollY:24,scrollTo(){},addEventListener:(name,fn)=>events.set(name,fn)},
    document:{activeElement:null,addEventListener:(name,fn)=>events.set(name,fn),getElementById:id=>id==='outlet'?outlet:null},
    Storage:{set:(key,value)=>{calls.writes.push([key,value]);storage.set(key,value);}},
    AppMotion:{finishFade(){},whenFadeEnds:()=>Promise.resolve(),isFading:()=>false,cancelFade(){},fadeSwap:(_el,commit)=>{commit();return Promise.resolve();}}
  };
  vm.createContext(context);vm.runInContext(routerSource+'\nglobalThis.TestRouter=Router;',context);
  const router=new context.TestRouter(app);app.router=router;
  const factory=params=>{calls.constructs.push({params,dataset:app.datasetVersion});return {params,tab:'trip',title:'Synthetic',build(){calls.builds++;return node;},mount(){calls.mounts++;}};};
  for(const route of ['/trip/:id/day/:n','/trip/:id/spend','/trip/:id/currency','/trips'])router.add(route,factory,1);
  router.current={el:{querySelectorAll:()=>[]},unmount(){calls.unmounts++;}};
  router._renderPath='/trip/fictional/day/1';
  const closed=deferred(),sheet={sheet:{dataset:{dismissLocked:'true'}},returnRoute:location.hash,close(){calls.closes++;if(this.sheet.dataset.dismissLocked==='true')return closed.promise;app._activeSheet=null;closed.resolve();return closed.promise;}};
  app._activeSheet=sheet;
  return {router,app,sheet,calls,events,location,storage};
}
let passed=0;
async function test(name,fn){await fn();passed++;console.log('PASS '+name);}
(async()=>{
  await test('simultaneous exports share one pending snapshot and one download',async()=>{
    const pending=deferred(),x=setup();x.api.exportBackup=()=>{x.calls.exports++;return pending.promise;};
    const first=x.app.exportBackup(),second=x.app.exportBackup();assert.strictEqual(first,second);assert.equal(x.calls.exports,1);assert.equal(x.calls.downloads.length,0);
    const backup=candidate();pending.resolve(backup);assert.strictEqual(await first,backup);assert.equal(x.calls.downloads.length,1);assert.match(x.calls.downloads[0].name,/^itinerary-backup-2027-03-04\.json$/);assert.deepEqual(JSON.parse(x.calls.downloads[0].body),backup);assert.equal(x.calls.toasts.filter(t=>t==='Full backup exported').length,1);assert.equal(x.app._backupExportPromise,null);
  });
  await test('export failure creates no artifact or success toast and permits retry',async()=>{
    const x=setup({exportBackup:async()=>{throw Error('Ticket bytes unavailable');}});assert.equal(await x.app.exportBackup(),null);assert.equal(x.calls.downloads.length,0);assert.deepEqual(x.calls.toasts,['Saved file bytes unavailable']);assert.equal(x.app._backupExportPromise,null);
    x.api.exportBackup=async()=>candidate();assert(await x.app.exportBackup());assert.equal(x.calls.downloads.length,1);
  });
  await test('linked device offers no file picker and rejects a direct restore',async()=>{
    const x=setup();x.storage.set('linked','signed-out-history');
    const ui=x.app.openRestore();assert.match(ui.html,/linked to sync/);assert.doesNotMatch(ui.html,/restoreChoose/);
    await assert.rejects(x.app.restoreBackup(candidate()),/linked to sync/);
    assert.equal(x.calls.restores.length,0);assert.equal(x.calls.applies.length,0);
  });
  await test('persistent restore failure leaves in-memory state untouched',async()=>{
    const x=setup({restoreBackup:async()=>{throw Error('Could not publish backup');}});await assert.rejects(x.app.restoreBackup(candidate()),/Could not publish/);assert.equal(x.calls.applies.length,0);assert.equal(x.calls.routes.length,0);
  });
  await test('applyBackupStorage runs once only after persistent publication resolves',async()=>{
    const pending=deferred(),x=setup({restoreBackup:()=>pending.promise});const storage=candidate().storage,restoring=x.app.restoreBackup(candidate());assert.equal(x.calls.applies.length,0);
    pending.resolve({storage});assert.equal(await restoring,'fictional');assert.equal(x.calls.applies.length,1);assert.strictEqual(x.calls.applies[0],storage);
  });
  await test('choosing validates first and requires a separate explicit restore tap',async()=>{
    const validation=deferred(),x=setup({validateBackup:()=>validation.promise}),ui=x.app.openRestore(),input=x.file();
    ui.$('#restoreChoose').onclick();assert.equal(ui.$('#restoreFile').clicks,1);
    const reading=x.choose(ui,input);await turn();assert.equal(ui.$('#restoreGo').disabled,true);await ui.$('#restoreGo').onclick();assert.equal(x.calls.restores.length,0);
    const prepared=candidate();validation.resolve(prepared);await reading;assert.equal(ui.$('#restoreGo').disabled,false);assert.equal(x.calls.restores.length,0);assert.equal(x.calls.applies.length,0);
    await ui.$('#restoreGo').onclick();assert.strictEqual(x.calls.restores[0],prepared);assert.equal(x.calls.applies.length,1);assert.equal(ui.closes,1);assert.deepEqual(x.calls.routes,['/trip/fictional/overview']);
  });
  await test('validation failure resets the file input and cannot restore an older prepared file',async()=>{
    const x=setup(),ui=x.app.openRestore();await x.choose(ui,x.file());assert.equal(ui.$('#restoreGo').disabled,false);
    x.api.validateBackup=async()=>{throw Error('Invalid backup');};await x.choose(ui,x.file('invalid.json'));assert.equal(ui.$('#restoreFile').value,'');assert.equal(ui.$('#restoreGo').disabled,true);assert.equal(ui.$('#restoreStatus').textContent,'Invalid backup');await ui.$('#restoreGo').onclick();assert.equal(x.calls.restores.length,0);
  });
  await test('successful validation resets the file input so the same file can be selected again',async()=>{
    const x=setup(),ui=x.app.openRestore(),input=x.file();await x.choose(ui,input);assert.equal(ui.$('#restoreFile').value,'');await x.choose(ui,input);assert.equal(input.reads,2);assert.equal(x.calls.validations.length,2);
  });
  await test('cancel during validation ignores the result and never publishes or navigates',async()=>{
    const pending=deferred(),x=setup({validateBackup:()=>pending.promise}),ui=x.app.openRestore();const reading=x.choose(ui,x.file());await turn();ui.$('#restoreCancel').onclick();const previous=ui.$('#restoreStatus').textContent;pending.resolve(candidate());await reading;await turn();assert.equal(ui.active,false);assert.equal(ui.$('#restoreGo').disabled,true);assert.equal(ui.$('#restoreStatus').textContent,previous);await ui.$('#restoreGo').onclick();assert.equal(x.calls.restores.length,0);assert.equal(x.calls.routes.length,0);assert.equal(ui.$('#restoreFile').value,'');
  });
  await test('an older asynchronous file selection cannot replace a newer validated choice',async()=>{
    const old=deferred(),latest=candidate(2,2),x=setup({validateBackup:raw=>raw==='old'?old.promise:Promise.resolve(latest)}),ui=x.app.openRestore();const reading=x.choose(ui,x.file('old.json','old'));await turn();await x.choose(ui,x.file('latest.json','new'));assert.match(ui.$('#restoreStatus').textContent,/^latest.json/);old.resolve(candidate(2,5));await reading;assert.match(ui.$('#restoreStatus').textContent,/^latest.json · 1 trip$/);await ui.$('#restoreGo').onclick();assert.strictEqual(x.calls.restores[0],latest);
  });
  await test('a stale validation failure cannot overwrite a newer successful status',async()=>{
    const old=deferred(),x=setup({validateBackup:raw=>raw==='old'?old.promise:Promise.resolve(candidate())}),ui=x.app.openRestore();const reading=x.choose(ui,x.file('old.json','old'));await turn();await x.choose(ui,x.file('latest.json','new'));old.reject(Error('Old file failed'));await reading;assert.match(ui.$('#restoreStatus').textContent,/^latest.json/);assert.equal(ui.$('#restoreGo').disabled,false);
  });
  await test('version 1 confirmation warns that older backups have no saved files',async()=>{
    const x=setup({validateBackup:async()=>candidate(1,0)}),ui=x.app.openRestore();await x.choose(ui,x.file('legacy.json'));assert.match(ui.$('#restoreStatus').textContent,/This older backup does not contain saved files\./);assert.equal(x.calls.restores.length,0);
  });
  await test('96 MiB envelope is enforced before reading or validating oversized files',async()=>{
    const x=setup(),ui=x.app.openRestore(),tooLarge=x.file('large.json','not read',96*1024*1024+1);await x.choose(ui,tooLarge);assert.equal(tooLarge.reads,0);assert.equal(x.calls.validations.length,0);assert.equal(ui.$('#restoreGo').disabled,true);assert.match(ui.$('#restoreStatus').textContent,/96 MiB maximum/);assert.equal(ui.$('#restoreFile').value,'');
    const boundary=x.file('boundary.json','allowed',96*1024*1024);await x.choose(ui,boundary);assert.equal(boundary.reads,1);assert.equal(x.calls.validations.length,1);
  });
  await test('restore errors restore retry controls and retry only the prepared candidate',async()=>{
    const pending=deferred(),x=setup(),ui=x.app.openRestore();await x.choose(ui,x.file());const prepared=x.calls.validations[0];x.api.restoreBackup=raw=>{x.calls.restores.push(raw);return pending.promise;};const first=ui.$('#restoreGo').onclick();assert.equal(ui.sheet.getAttribute('aria-busy'),'true');for(const id of ['#restoreGo','#restoreChoose','#restoreCancel'])assert.equal(ui.$(id).disabled,true);
    await ui.$('#restoreGo').onclick();ui.$('#restoreCancel').onclick();ui.$('#restoreChoose').onclick();assert.equal(x.calls.restores.length,1);assert.equal(ui.active,true);assert.equal(ui.$('#restoreFile').clicks,0);pending.reject(Error('Storage full'));await first;assert.equal(x.calls.applies.length,0);assert.equal(ui.sheet.getAttribute('aria-busy'),undefined);assert.equal(ui.$('#restoreStatus').textContent,'Storage full');for(const id of ['#restoreGo','#restoreChoose','#restoreCancel'])assert.equal(ui.$(id).disabled,false);
    assert.equal(ui.sheet.dataset.dismissLocked,undefined);x.api.restoreBackup=async raw=>{assert.equal(ui.sheet.dataset.dismissLocked,'true');x.calls.restores.push(raw);return {storage:raw.storage};};await ui.$('#restoreGo').onclick();assert.equal(ui.sheet.dataset.dismissLocked,undefined);assert.equal(x.calls.restores.length,2);assert.strictEqual(x.calls.restores[0],x.calls.restores[1]);assert.equal(x.calls.applies.length,1);assert.equal(ui.closes,1);assert.equal(x.calls.toasts.filter(t=>t==='Backup restored').length,1);assert.equal(x.calls.validations[0],prepared);
  });
  await test('confirmed restore holds the dismissal lock until persistence settles',async()=>{
    const pending=deferred(),x=setup({restoreBackup:()=>pending.promise}),ui=x.app.openRestore();await x.choose(ui,x.file());assert.equal(ui.sheet.dataset.dismissLocked,undefined);
    const restoring=ui.$('#restoreGo').onclick();assert.equal(ui.sheet.dataset.dismissLocked,'true');assert.strictEqual(ui.close(),ui.closed);let closed=false;ui.closed.then(()=>{closed=true;});await turn();assert.equal(ui.active,true);assert.equal(ui.closes,0);assert.equal(closed,false);assert.equal(ui.sheet.dataset.dismissLocked,'true');assert.equal(x.calls.applies.length,0);assert.equal(x.calls.routes.length,0);
    pending.resolve({storage:candidate().storage});await restoring;await ui.closed;assert.equal(closed,true);assert.equal(ui.closes,1);
  });
  await test('successful persistence removes the lock before requesting sheet close',async()=>{
    const pending=deferred(),x=setup({restoreBackup:()=>pending.promise}),ui=x.app.openRestore();await x.choose(ui,x.file());const restoring=ui.$('#restoreGo').onclick();assert.equal(ui.sheet.dataset.dismissLocked,'true');assert.equal(ui.closeAttempts.length,0);
    pending.resolve({storage:candidate().storage});await restoring;assert.deepEqual(ui.closeAttempts,[undefined]);assert.equal(ui.sheet.dataset.dismissLocked,undefined);assert.equal(ui.active,false);assert.equal(ui.closes,1);assert.equal(x.calls.applies.length,1);assert.equal(x.calls.routes.length,1);
  });
  await test('failed persistence releases the lock so cancellation remains possible',async()=>{
    const pending=deferred(),x=setup({restoreBackup:()=>pending.promise}),ui=x.app.openRestore();await x.choose(ui,x.file());const restoring=ui.$('#restoreGo').onclick();assert.equal(ui.sheet.dataset.dismissLocked,'true');pending.reject(Error('Publication failed'));await restoring;assert.equal(ui.sheet.dataset.dismissLocked,undefined);assert.equal(ui.active,true);assert.equal(ui.closes,0);assert.equal(ui.$('#restoreCancel').disabled,false);assert.equal(ui.$('#restoreGo').disabled,false);assert.equal(x.calls.applies.length,0);
    ui.$('#restoreCancel').onclick();await ui.closed;assert.deepEqual(ui.closeAttempts,[undefined]);assert.equal(ui.active,false);assert.equal(x.calls.routes.length,0);
  });
  await test('successful restore honors the published saved route',async()=>{
    const x=setup(),ui=x.app.openRestore();x.storage.set('last_route','/trip/fictional/currency');await x.choose(ui,x.file());await ui.$('#restoreGo').onclick();assert.deepEqual(x.calls.routes,['/trip/fictional/currency']);
  });
  await test('Router.go blocks history and all dataset/render work while restore is locked',async()=>{
    const x=routerSetup();x.router.go('/trip/fictional/spend');x.router.go('/trip/fictional/currency',{instant:true});await turn();assert.equal(x.location.hash,'#/trip/fictional/day/1');assert.equal(x.calls.pushes.length,0);assert.equal(x.calls.replacements.length,0);assert.equal(x.calls.constructs.length,0);assert.equal(x.calls.writes.length,0);assert.equal(x.calls.renders,0);assert.equal(x.calls.chrome,0);assert.equal(x.calls.builds,0);assert.equal(x.calls.mounts,0);assert.equal(x.calls.unmounts,0);assert.equal(x.calls.closes,0);assert.equal(x.storage.get('last_route'),'/trip/fictional/day/1');
  });
  await test('browser Back/hash resolution restores the modal route without saving the attempted route',async()=>{
    const x=routerSetup();x.location.hash='#/trip/fictional/spend';x.events.get('hashchange')();await turn();assert.equal(x.location.hash,x.sheet.returnRoute);assert.deepEqual(x.calls.replacements,['#/trip/fictional/day/1']);assert.equal(x.calls.pushes.length,0);assert.equal(x.calls.constructs.length,0);assert.equal(x.calls.writes.length,0);assert.equal(x.calls.renders,0);assert.equal(x.calls.chrome,0);assert.equal(x.calls.closes,0);assert.equal(x.storage.get('last_route'),'/trip/fictional/day/1');
    x.router.resolve();assert.equal(x.calls.replacements.length,1,'already-correct hash needs no history replacement');assert.equal(x.calls.constructs.length,0);
  });
  await test('locked hash fallback returns to trips without constructing an invalid route',async()=>{
    const x=routerSetup();x.sheet.returnRoute='';x.location.hash='#/unrecognized';x.router.resolve({instant:true});assert.equal(x.location.hash,'#/trips');assert.deepEqual(x.calls.replacements,['#/trips']);assert.equal(x.calls.constructs.length,0);assert.equal(x.calls.writes.length,0);assert.equal(x.calls.renders,0);assert.equal(x.calls.chrome,0);
  });
  await test('after unlock normal navigation constructs only the published dataset and resumes Chrome',async()=>{
    const x=routerSetup();x.router.go('/trip/fictional/spend');assert.equal(x.calls.constructs.length,0);x.app.datasetVersion='published';delete x.sheet.sheet.dataset.dismissLocked;x.router.go('/trip/fictional/currency',{instant:true});await x.router._transitionPromise;assert.deepEqual(x.calls.pushes,['#/trip/fictional/currency']);assert.equal(x.calls.constructs.length,1);assert.equal(x.calls.constructs[0].dataset,'published');assert.equal(x.calls.constructs[0].params.id,'fictional');assert.deepEqual(x.calls.writes,[['last_route','/trip/fictional/currency']]);assert.equal(x.calls.closes,1);assert.equal(x.calls.renders,1);assert.equal(x.calls.chrome,1);assert.equal(x.calls.builds,1);assert.equal(x.calls.mounts,1);assert.equal(x.calls.unmounts,1);assert.equal(x.storage.get('last_route'),'/trip/fictional/currency');
  });
  console.log(`${passed} ticket transfer checks passed.`);
})().catch(error=>{console.error(error);process.exitCode=1;});
