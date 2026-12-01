'use strict';
const assert=require('node:assert/strict');
(async()=>{
  const {syncTripData}=await import('../assets/trip-sync-engine.js');
  const {tripRecords}=await import('../assets/trip-sync-model.js');
  const state=new Map();
  global.localStorage={
    get length(){return state.size;},key:i=>[...state.keys()][i]??null,getItem:key=>state.get(key)??null,
    setItem:(key,value)=>state.set(key,String(value)),removeItem:key=>state.delete(key)
  };
  const trip={id:'alps',name:'Alps',startDate:'2027-06-01',endDate:'2027-06-02',days:[]};
  localStorage.setItem('trips_v1',JSON.stringify({alps:trip}));
  localStorage.setItem('theme','dark');
  let marker='',cloud=new Map(),reads=0,writes=0,applies=0,readHook;
  const backend={
    async read(){reads++;readHook?.();return {marker,records:new Map(cloud)};},
    async write(expected,changes){
      assert.equal(expected,marker);
      for(const [key,entry] of changes)if(entry)cloud.set(key,entry);else cloud.delete(key);
      marker+='x';writes++;return true;
    }
  };
  const sync=(uid='owner',active=()=>true)=>syncTripData(uid,backend,active,()=>applies++);
  assert.equal(await sync(),'synced');
  assert.equal(writes,1);assert.equal(cloud.size,1);assert.equal(applies,0);
  assert.equal(await sync(),'synced');assert.equal(writes,1);
  cloud=tripRecords({trips_v1:localStorage.getItem('trips_v1'),visited_alps:'{"first":true}'},rows=>rows);
  readHook=()=>localStorage.setItem('expenses_alps','[{"id":"later","amt":"9"}]');
  assert.equal(await sync(),'retry');readHook=null;
  assert.equal(localStorage.getItem('visited_alps'),'{"first":true}');
  assert.equal(localStorage.getItem('expenses_alps'),'[{"id":"later","amt":"9"}]');
  assert.equal(await sync(),'synced');assert.equal(cloud.size,3);
  assert.equal(localStorage.getItem('theme'),'dark');
  const before=reads;await assert.rejects(sync('other'),/different sync account/);assert.equal(reads,before);
  assert.equal(await sync('owner',()=>false),'stopped');
  assert.equal(writes,2);
  const {AppData}=await import('../assets/storage-repository.js');
  const saved=AppData.snapshot();
  assert.equal(localStorage.getItem(AppData.syncEnabledKey),null,'simulate a signed-out device');
  assert.throws(()=>AppData.commit({trips_v1:'{}'},true),/linked to sync/);
  assert.deepEqual(AppData.snapshot(),saved,'no local deletion or upload signal');
  localStorage.removeItem(AppData.syncBaselineKey);
  localStorage.setItem(AppData.syncEnabledKey,'owner');
  assert.throws(()=>AppData.commit({trips_v1:'{}'},true),/linked to sync/);
  assert.deepEqual(AppData.snapshot(),saved,'protect the gap before first sync completes');
  console.log('PASS private sync engine: durable baseline, in-flight edits, no duplicate writes and account isolation');
})().catch(error=>{console.error(error);process.exitCode=1;});
