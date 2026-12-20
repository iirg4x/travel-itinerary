'use strict';
// Run the production revision/transaction adapter against an in-memory SDK.
// Publication is delayed until the callback succeeds, as on Firestore.
const assert=require('node:assert/strict');
const {syncCollection}=require('../assets/trip-sync-transport.js');
const {syncTripData}=require('../assets/trip-sync-engine.js');
const {AppData}=require('../assets/storage-repository.js');
function fixture(){
  const state={records:new Map(),marker:'',reads:0,writes:[],pause:null};
  const revision=()=>({data:()=>({value:state.marker})});
  const sdk={
    collection:()=>({}),doc:(parent,...keys)=>keys.at(-1),
    getDocFromServer:async()=>revision(),
    getDocsFromServer:async()=>{
      state.reads++;
      return {docs:[...state.records].map(([id,item])=>({id,data:()=>item}))};
    },
    async runTransaction(db,callback){
      let next;
      const draft=new Map(state.records),ops=[];
      await callback({
        get:async()=>revision(),
        set(id,obj){if(id==='revision')next=obj.value;else{draft.set(id,obj);ops.push(id);}},
        delete(id){draft.delete(id);ops.push(id);}
      });
      if(state.pause)await state.pause();
      assert.equal(new Set(ops).size,ops.length);
      state.records=draft;state.marker=next;state.writes.push(ops.length);
    }
  };
  return {state,backend:syncCollection(sdk,{},'test')};
}
const trip={id:'spring',name:'Trip',startDate:'2027-04-01',endDate:'2027-04-01',days:[]};
const storage=new Map();
global.localStorage={
  get length(){return storage.size;},key:i=>[...storage.keys()][i],getItem:k=>storage.get(k)??null,
  setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)
};
(async()=>{
  for(const count of [399,400,401,650]){
    storage.clear();
    const {state,backend}=fixture();
    const items=Array.from({length:count-1},(_,i)=>({id:String(i),amt:i+1,cur:'AED'}));
    storage.set('trips_v1',JSON.stringify({spring:trip}));
    storage.set('expenses_spring',JSON.stringify(items));
    const sync=()=>syncTripData('test',backend,()=>true,()=>{});
    state.pause=async()=>{
      assert.equal((await backend.read()).records.size,0,'a second reader cannot see a partial upload');
      throw Error('Disconnected');
    };
    await assert.rejects(sync(),/Disconnected/);
    assert.equal(storage.has(AppData.syncBaselineKey),false);
    assert.equal(state.records.size,0);
    state.pause=null;
    assert.equal(await sync(),'synced');
    assert.deepEqual(state.writes,[count]);
    assert.equal(state.records.size,count);
    const reads=state.reads;
    for(let i=0;i<3;i++)assert.equal(await sync(),'synced');
    assert.equal(state.reads,reads,'unchanged cloud reads only its revision');
    items[0].amt=80;
    storage.set('expenses_spring',JSON.stringify(items));
    const stale=state.marker;
    assert.equal(await sync(),'synced');
    assert.equal(state.reads,reads,'a local-only change can use the baseline');
    assert.equal(JSON.parse(state.records.get('expense|spring|0').payload).amt,80);
    assert.equal(await backend.write(stale,new Map([['trip|spring|spring',null]])),false);
    assert.equal(state.records.size,count);
    const record=state.records.get('trip|spring|spring');
    record.payload=JSON.stringify({...trip,name:'Different itinerary'});
    state.marker=crypto.randomUUID();
    assert.equal(await sync(),'synced');
    assert.equal(state.reads,reads+1);
    assert.equal(JSON.parse(storage.get('trips_v1')).spring.name,'Different itinerary');
    assert.equal(JSON.parse(storage.get('expenses_spring')).length,count-1);
    await assert.rejects(backend.write(state.marker,new Map([['trip|spring|spring',{...record,payload:'x'.repeat(680001)}]])),/too large/);
    assert.deepEqual(state.writes,[count,1]);
    record.payload=JSON.stringify({...trip,days:[null]});state.marker=crypto.randomUUID();
    await assert.rejects(sync(),/day must be/);
    assert.equal(JSON.parse(storage.get('trips_v1')).spring.name,'Different itinerary');
  }
  console.log('PASS atomic 399/400/401/650-record sync, interruption, revision reuse, remote changes, invalid plans and oversize rejection');
})().catch(e=>{console.error(e);process.exitCode=1;});
