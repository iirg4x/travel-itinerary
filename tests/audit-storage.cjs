'use strict';
const assert=require('node:assert/strict');
const {TripStore}=require('../assets/trip-store.js');
const {AppData}=require('../assets/storage-repository.js');
const {replaceTripPlan,remapChecks,matchDays,app_replaceDayJSON}=require('../assets/data.js');
const {App}=require('../assets/app.js');
const memory=new Map();
let fail;
global.localStorage={
  get length(){return memory.size;},key:n=>[...memory.keys()][n],
  getItem:key=>memory.get(key)??null,
  setItem(key,value){if(fail===key){fail=null;throw Error('No space');}memory.set(key,String(value));},
  removeItem:key=>memory.delete(key)
};
const trip={id:'spring',name:'Spring',startDate:'2027-04-05',endDate:'2027-04-06',
  days:[5,6].map(i=>({title:'Tour '+i,date:'2027-04-0'+i,checklist:['Camera','Water','Water'],
    timeline:[{label:'Station',placeQuery:'Station',_visitId:'same'},{label:'Park',placeQuery:'City Park',_visitId:'same'},
      {label:'Lunch',incomingTravelFromStopId:'same'}]}))};
const store=new TripStore();
store.add(trip);
const data=store.trips.spring;
const allIds=t=>t.days.flatMap(day=>day.timeline.map(s=>s._visitId));
assert.equal(new Set(allIds(data)).size,6);
assert.equal(data.days[0].timeline[0]._visitId,'same');
for(const d of data.days)assert.equal(d.timeline[2].incomingTravelFromStopId,d.timeline[1]._visitId);
assert.equal(AppData.identifyStops(structuredClone(data),{fill:true}),false);
const old={days:[{timeline:[{label:'A'},{label:'B'}]}]};
const other=structuredClone(old);
for(const plan of [old,other])AppData.identifyStops(plan,{fill:true,visits:{'plan-1-1':true}});
assert.deepEqual(old,other);
assert.notEqual(allIds(old)[0],'plan-1-1');
assert.deepEqual(remapChecks(['Camera','Water','Water'],['Water','Added','Water','Camera'],[0,2]).saved,[2,3]);
assert.deepEqual(remapChecks(['A'],['A','A'],[0]),{saved:[],ambiguous:['A']});
assert.equal(matchDays([{id:'x',title:'Old'}],[{id:'x',title:'New'}]).get(0),0);
assert.equal(matchDays([{title:'Same'},{title:'Same'}],[{title:'Same'}]).size,0);
memory.set('chk_spring_0','[0,2]');memory.set('chk_spring_1','[1]');
const edited=structuredClone(data);
edited.days.reverse();edited.days[1].checklist=['Water','New','Camera','Water'];
edited.days[1].timeline[1].placeQuery='South Pier';
edited.days[0].routeMapUrl='https://example.org/custom';
const saved=new Map(memory);
fail='chk_spring_1';
assert.throws(()=>replaceTripPlan(store,'spring',structuredClone(edited)),/previous saved data is unchanged/);
assert.deepEqual(memory,saved);
replaceTripPlan(store,'spring',edited);
assert.equal(memory.get('chk_spring_0'),'[1]');
assert.equal(memory.get('chk_spring_1'),'[2,3]');
assert.equal(edited.days[0].routeMapUrl,'https://example.org/custom');
assert.equal(edited.days[1].routeMapUrl,'https://www.google.com/maps/dir/Station/South%20Pier');
const changed=structuredClone(edited.days[1]);
changed.timeline[0]._visitId=edited.days[0].timeline[0]._visitId;
changed.timeline.reverse();
app_replaceDayJSON.call({store},'spring',1,changed);
assert.equal(new Set(allIds(store.trips.spring)).size,6);
assert.equal(store.trips.spring.days[1].routeMapUrl,'https://www.google.com/maps/dir/South%20Pier/Station');
changed.timeline=[{label:'End',placeQuery:'End'}];
changed.routeMapUrl=store.trips.spring.days[1].routeMapUrl;
app_replaceDayJSON.call({store},'spring',1,changed);
assert.equal(store.trips.spring.days[1].routeMapUrl,undefined);
const shortened=structuredClone(store.trips.spring);shortened.days.shift();
global.confirm=()=>false;
assert.throws(()=>replaceTripPlan(store,'spring',structuredClone(shortened)),/draft/);
assert.equal(store.trips.spring.days.length,2);
global.confirm=()=>true;
replaceTripPlan(store,'spring',shortened);
assert.equal(memory.get('chk_spring_0'),'[2,3]');
assert.equal(memory.has('chk_spring_1'),false);
// Pasting a copy above the original must not steal the original's progress,
// even when an old visit already reserves the usual replacement ID.
const prior=structuredClone(store.trips.spring.days[0]);
prior.timeline=[{label:'Original station',_visitId:'station',placeQuery:'Central'}];
app_replaceDayJSON.call({store},'spring',0,prior);
memory.set('visited_spring',JSON.stringify({station:true,'plan-1-1':true}));
const pasted=structuredClone(prior);
pasted.timeline.unshift({...pasted.timeline[0],label:'Separate visit'});
app_replaceDayJSON.call({store},'spring',0,pasted);
const [copied,original]=store.trips.spring.days[0].timeline;
assert.equal(original._visitId,'station');
assert.ok(!['station','plan-1-1'].includes(copied._visitId));
const ambiguous=structuredClone(store.trips.spring.days[0]);
ambiguous.timeline.push({...original});
global.confirm=()=>false;
assert.throws(()=>app_replaceDayJSON.call({store},'spring',0,ambiguous),/draft/);
assert.equal(store.trips.spring.days[0].timeline.length,2);
global.confirm=()=>true;
app_replaceDayJSON.call({store},'spring',0,ambiguous);
assert.equal(new Set(allIds(store.trips.spring)).size,3);
memory.set('trips_v1','{}');
assert.throws(()=>AppData.currentTrip(store,'spring'),/changed in another window/);
(async()=>{
  let command,removed=0;
  global.document={createElement:()=>({style:{},focus(){},select(){},remove(){removed++;}}),body:{appendChild(){}},execCommand:()=>command()};
  const app=Object.create(App.prototype);
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{clipboard:{writeText:async()=>{}}}});
  await app.copyText('Native');assert.equal(removed,0);
  navigator.clipboard.writeText=async()=>{throw Error('Denied');};
  command=()=>true;await app.copyText('Fallback');
  command=()=>false;await assert.rejects(app.copyText('False result'),/Clipboard/);
  command=()=>{throw Error('Blocked');};await assert.rejects(app.copyText('Throws'),/Blocked/);
  assert.equal(removed,3);
  console.log('PASS stable visits, checklist edits and rollback, derived routes, stale writes and clipboard results');
})().catch(e=>{console.error(e);process.exitCode=1;});
