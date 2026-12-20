'use strict';
const assert=require('node:assert/strict');
(async()=>{
  const {tripRecords,reconcile,resolveConflictingTrips,toStorage,decodeRemote}=await import('../assets/trip-sync-model.js');
  const initial={trips_v1:JSON.stringify({alps:{id:'alps',name:'Alps',startDate:'2027-06-01',endDate:'2027-06-02',days:[]}}),
    expenses_alps:'[{"id":"old","amt":"5"}]',visited_alps:'{"stop-1":false}',
    ticket_bytes:'private',lastday_alps:'1',theme:'dark'};
  const records=storage=>tripRecords(storage,rows=>rows);
  const base=records(initial);
  assert.equal(base.size,3);
  const left=records({...initial,visited_alps:'{"stop-1":true}'});
  const right=records({...initial,expenses_alps:'[{"id":"old","amt":"5"},{"id":"new","amt":"12"}]'});
  const merged=reconcile(base,left,right);
  assert.deepEqual(merged.conflicts,[]);
  assert.deepEqual([...merged.uploads.keys()],['stop|alps|stop-1']);
  const {data}=toStorage(merged.merged,initial);
  assert.equal(JSON.parse(data.visited_alps)['stop-1'],true);
  assert.equal(JSON.parse(data.expenses_alps).length,2);
  for(const key of ['ticket_bytes','lastday_alps','theme'])assert.equal(Object.hasOwn(data,key),false);
  assert.equal(reconcile(new Map(),base,base).uploads.size,0);
  assert.equal(reconcile(new Map(),new Map(),base).merged.size,3);
  assert.equal(reconcile(new Map(),base,new Map()).uploads.size,3);
  const edited=records({...initial,expenses_alps:'[{"id":"old","amt":"7"}]'});
  const editedAgain=records({...initial,expenses_alps:'[{"id":"old","amt":"8"}]'});
  assert.equal(reconcile(base,edited,editedAgain).conflicts.length,1);
  const choice=resolveConflictingTrips(reconcile(base,edited,editedAgain),edited,editedAgain,'cloud');
  assert.deepEqual([...choice.affected],['alps']);assert.equal(choice.uploads.size,0);
  assert.equal(JSON.parse(choice.merged.get('expense|alps|old').payload).amt,'8');
  const one=(a,b)=>records({...initial,trips_v1:JSON.stringify({alps:{...JSON.parse(initial.trips_v1).alps,
    days:[{timeline:[{label:'Airport',_visitId:a},{label:'Town',_visitId:b}]}]}})});
  const offlinePair=reconcile(one(),one('a'),one(undefined,'b'));
  assert.equal(offlinePair.conflicts.length,0);
  assert.deepEqual(JSON.parse(offlinePair.merged.get('trip|alps|alps').payload).days[0].timeline.map(item=>item._visitId),['a','b']);
  const assigned=(id,label='Airport')=>records({trips_v1:JSON.stringify({alps:{...JSON.parse(initial.trips_v1).alps,
    days:[{timeline:[{label,_visitId:id},{label:'Town',incomingTravelFromStopId:id}]}]}}),
    visited_alps:JSON.stringify({[id]:true})});
  const previous=assigned(undefined);previous.delete('stop|alps|undefined');
  const firstVisit=reconcile(previous,assigned('phone-a'),assigned('phone-b'));
  assert.equal(firstVisit.conflicts.length,0);
  assert.deepEqual(JSON.parse(toStorage(firstVisit.merged,{}).data.visited_alps),{'phone-b':true});
  assert.equal(JSON.parse(firstVisit.merged.get('trip|alps|alps').payload).days[0].timeline[1].incomingTravelFromStopId,'phone-b');
  assert.ok(reconcile(previous,assigned('phone-a','Museum'),assigned('phone-b','Hotel')).conflicts.length);
  assert.ok(reconcile(assigned('known'),assigned('phone-a'),assigned('phone-b')).conflicts.length);
  assert.equal(reconcile(new Map(),edited,editedAgain).conflicts.length,1);
  assert.equal(reconcile(base,new Map(),right).conflicts.length,1);
  const deleted=reconcile(base,new Map(),base);
  assert.equal(deleted.merged.size,0);
  assert.equal(deleted.uploads.size,3);
  assert.deepEqual(toStorage(deleted.merged,initial).removals,['expenses_alps','visited_alps']);
  assert.throws(()=>decodeRemote('expense|alps|other',base.get('expense|alps|old')),/invalid format/);
  console.log('PASS private sync model: migration, independent edits, deletion, conflicts and backup exclusions');
})().catch(error=>{console.error(error);process.exitCode=1;});
