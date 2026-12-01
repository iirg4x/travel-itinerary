const {fixtureSource}=require('./helpers/source.cjs');
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..'),results=[];
const localISO=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function setup(){
 const trip={id:'sample',name:'Sample journey',startDate:'2027-06-01',endDate:'2027-06-03',baseCurrency:'CHF',homeCurrency:'AED',unknownTrip:{retain:1},days:[{title:'Arrival',timeline:[{label:'Arrival gate',time:'09:00',lat:46,lon:7,placeQuery:'Example gate',_visitId:'first',area:'Arrival',stopInfo:{parking:'Keep exactly'},bookLink:{url:'https://example.com/tickets',label:'Ticket'},unknown:{keep:[1,2]}},{label:'Pickup',time:'10:00',lat:46,lon:7,placeQuery:'Example pickup',_visitId:'second'}]},{title:'Explore',timeline:[{label:'Return visit',lat:46,lon:7,placeQuery:'Example gate',_visitId:'third'}]},{title:'Return',timeline:[]}]};
 const entries={trips_v1:JSON.stringify({sample:trip}),active_trip:'sample',expenses_sample:'[{"id":"cost","amt":20,"cur":"CHF"}]',visited_sample:'{"first":true}',chk_sample_1:'[0]',prep_sample_passport:'true',lastday_sample:'1',last_route:'/trip/sample/day/2'};
 const values=new Map(Object.entries(entries));let failing=null;
 const localStorage={get length(){return values.size;},key(i){return [...values.keys()][i]},getItem(k){return values.get(k)??null},setItem(k,v){if(failing===k){failing=null;throw Error('quota')}values.set(k,String(v))},removeItem(k){values.delete(k)}};
 const window={isoLocal:localISO,matchMedia:()=>({matches:true})},document={documentElement:{setAttribute(){}},querySelector(){return null},querySelectorAll(){return []}};
 const ctx=vm.createContext({console,Date,URL,Blob,Set,Map,JSON,Number,Math,Object,Array,String,RegExp,Error,localStorage,document,window,isoLocal:localISO,setTimeout(){},clearTimeout(){},fetch:async()=>{throw Error('offline')},confirm:()=>true});
 for(const file of ['legacy.js','data.js','itinerary-model.js'])vm.runInContext(fixtureSource(file),ctx);
 vm.runInContext('class CompanionTripView{};class CompanionTripsView{};',ctx);vm.runInContext(fixtureSource('trip-editor.js'),ctx);
 vm.runInContext('toast=()=>{};globalThis.Test={App,TripStore,Trip,TripEditing,AppData};',ctx);
 const app=Object.create(ctx.Test.App.prototype);app.store=new ctx.Test.TripStore();app.download=(name,text)=>app.lastDownload={name,text};
 return {app,edit:ctx.Test.TripEditing,data:ctx.Test.AppData,values,trip:()=>app.store.trips.sample,snapshot:()=>JSON.stringify([...values].sort((a,b)=>a[0].localeCompare(b[0]))),fail:key=>failing=key};
}
function equal(a,b){assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)));}
function test(name,run){try{run();results.push({name,status:'passed'});}catch(error){results.push({name,status:'failed',error:error.stack});}}
test('Editing an imported stop preserves all hidden and unknown metadata, exact links, and visit identity',()=>{const x=setup(),before=x.trip().days[0].timeline[0];x.edit.saveStop(x.app,'sample',0,0,{label:'Arrival revised',time:'09:15',area:'Terminal',subarea:'Ground floor',note:'Meet here'});const after=x.trip().days[0].timeline[0];for(const key of ['lat','lon','bookLink','stopInfo','unknown','_visitId','placeQuery'])equal(after[key],before[key]);assert.equal(after.area,'Terminal');assert.equal(after.subarea,'Ground floor');assert.equal(after.label,'Arrival revised');});
test('Stop appearance saves and round-trips without changing pins or identity',()=>{
 const x=setup(),before=x.trip().days[0].timeline[0];
 x.edit.saveStop(x.app,'sample',0,0,{label:'Arrival gate (optional)',time:'09:00',placeIcon:'station',optional:true});
 const saved=x.trip().days[0].timeline[0];
 equal(saved,{...before,label:'Arrival gate',placeIcon:'station',optional:true});
 const imported=x.app.importTripJSON(x.trip());const copy=x.app.store.trips[imported].days[0].timeline[0];
 assert.equal(copy.placeIcon,'station');assert.equal(copy.optional,true);
 const storage=x.snapshot();
 assert.throws(()=>x.edit.saveStop(x.app,'sample',0,0,{label:'Arrival gate',placeIcon:'constructor'}),/valid place icon/);
 assert.equal(x.snapshot(),storage);
 x.edit.saveStop(x.app,'sample',0,0,{label:'Arrival gate',time:'09:00',placeIcon:'',optional:false});
 equal(x.trip().days[0].timeline[0],before);
});
test('Cleared group fields retain an explicit override while other blank optional fields are removed',()=>{const x=setup();x.edit.saveStop(x.app,'sample',0,0,{label:'Arrival gate',area:'',note:'',subarea:''});assert.equal(x.trip().days[0].timeline[0].area,'');assert(!('note'in x.trip().days[0].timeline[0]));assert(!('subarea'in x.trip().days[0].timeline[0]));assert(x.trip().days[0].timeline[0].bookLink);});
test('New stop gets an independent stable identity and no invented geography',()=>{const x=setup();const id=x.edit.saveStop(x.app,'sample',2,null,{label:'New place',time:'',area:'Harbour'});const stop=x.trip().days[2].timeline[0];assert.equal(stop._visitId,id);assert(id);assert(!('lat'in stop));assert(!('lon'in stop));});
test('No-ID legacy stops sharing coordinates are assigned unique identities without changing visit data',()=>{const x=setup();x.trip().days.forEach(day=>day.timeline.forEach(stop=>delete stop._visitId));const before=x.values.get('visited_sample');x.edit.identify(x.app,'sample');const ids=x.trip().days.flatMap(day=>day.timeline.map(stop=>stop._visitId));assert.equal(new Set(ids).size,3);assert.equal(x.values.get('visited_sample'),before);});
test('Reordering one occurrence preserves independently visited duplicate-coordinate stops',()=>{const x=setup();x.edit.move(x.app,'sample',0,0,0,2);equal(x.trip().days[0].timeline.map(stop=>stop._visitId),['second','first']);equal(JSON.parse(x.values.get('visited_sample')),{'first':true});assert.equal(x.trip().days[1].timeline[0]._visitId,'third');});
test('Cross-day and group move keeps one occurrence, metadata, and unrelated state exactly',()=>{const x=setup(),before=new Map(x.values),stop=x.trip().days[0].timeline[0];x.edit.move(x.app,'sample',0,0,1,0,{area:'Old town',subarea:'River'});equal(x.trip().days[1].timeline[0],{...stop,area:'Old town',subarea:'River'});assert.equal(x.trip().days[0].timeline.length,1);for(const key of ['expenses_sample','visited_sample','chk_sample_1','prep_sample_passport','active_trip'])assert.equal(x.values.get(key),before.get(key));});
test('Moving to end of same day and repeated move preserve exact chronological array order',()=>{const x=setup();x.edit.move(x.app,'sample',0,0,0,2);x.edit.move(x.app,'sample',0,1,0,0);equal(x.trip().days[0].timeline.map(stop=>stop.label),['Arrival gate','Pickup']);});
test('Move rebuilds derived route but retains explicit custom route',()=>{const x=setup();x.trip().days[0].routeMapUrl='https://www.google.com/maps/dir/Example%20gate/Example%20pickup';x.trip().days[1].routeMapUrl='https://example.com/exact-route';x.edit.move(x.app,'sample',0,0,1,0);assert(!x.trip().days[0].routeMapUrl);assert.equal(x.trip().days[1].routeMapUrl,'https://example.com/exact-route');});
test('Unsafe new directions URL and empty name reject without changing data',()=>{const x=setup(),before=x.snapshot();assert.throws(()=>x.edit.saveStop(x.app,'sample',0,0,{label:'Gate',directionsUrl:'javascript:alert(1)'}));assert.throws(()=>x.edit.saveStop(x.app,'sample',0,0,{label:' '}));assert.equal(x.snapshot(),before);});
test('Invalid move indices are rejected atomically',()=>{const x=setup(),before=x.snapshot();for(const args of [[0,99,1,0],[0,0,8,0],[0,0,1,5],[0,0,1,-1]])assert.throws(()=>x.edit.move(x.app,'sample',...args));assert.equal(x.snapshot(),before);});
test('Storage failure leaves add/edit/move/identify memory and saved data intact',()=>{for(const action of ['add','edit','move','identify']){const x=setup();if(action==='identify')delete x.trip().days[0].timeline[0]._visitId;const memory=JSON.stringify(x.trip()),before=x.snapshot();x.fail('trips_v1');assert.throws(()=>action==='add'?x.edit.saveStop(x.app,'sample',0,null,{label:'New'}):action==='edit'?x.edit.saveStop(x.app,'sample',0,0,{label:'Revised'}):action==='move'?x.edit.move(x.app,'sample',0,0,1,0):x.edit.identify(x.app,'sample'));assert.equal(JSON.stringify(x.trip()),memory);assert.equal(x.snapshot(),before);}});
test('Editing first or middle day to earlier/later date preserves every other effective legacy date',()=>{for(const index of [0,1])for(const date of ['2027-05-30','2027-06-10']){const x=setup();x.edit.saveDay(x.app,'sample',index,{title:'Revised day',date});for(let i=0;i<3;i++)assert.equal(localISO(x.app.store.get('sample').dayDate(i)),i===index?date:'2027-06-0'+(i+1));}});
test('Adding an earlier day expands range without shifting original legacy dates',()=>{const x=setup();x.edit.saveDay(x.app,'sample',null,{title:'Earlier arrival',date:'2027-05-30'});equal(x.trip().days.map(day=>day.date),['2027-06-01','2027-06-02','2027-06-03','2027-05-30']);assert.equal(x.trip().startDate,'2027-05-30');});
test('Removing a legacy implicit first or middle day preserves dates and remaps day checklist',()=>{for(const index of [0,1]){const x=setup();x.app.deleteDayWithProgress('sample',index);equal(x.trip().days.map(day=>day.date),['2027-06-01','2027-06-02','2027-06-03'].filter((_,i)=>i!==index));if(index===0)assert.equal(x.values.get('chk_sample_0'),'[0]');}});
test('Failed day save and delete do not materialize dates or mutate memory',()=>{for(const action of ['save','delete']){const x=setup(),memory=JSON.stringify(x.trip()),before=x.snapshot();x.fail('trips_v1');assert.throws(()=>action==='save'?x.edit.saveDay(x.app,'sample',0,{title:'Changed',date:'2027-05-01'}):x.app.deleteDayWithProgress('sample',0));assert.equal(JSON.stringify(x.trip()),memory);assert.equal(x.snapshot(),before);}});
test('Imported empty trip can add a day then stop and preserve trip identity',()=>{const x=setup();x.trip().days=[];const index=x.edit.saveDay(x.app,'sample',null,{title:'First day',date:'2027-06-01'});x.edit.saveStop(x.app,'sample',index,null,{label:'First stop'});assert.equal(x.trip().id,'sample');assert.equal(x.trip().days.length,1);assert.equal(x.trip().days[0].timeline.length,1);});
test('Invalid calendar date is rejected without data loss',()=>{const x=setup(),before=x.snapshot();assert.throws(()=>x.edit.saveDay(x.app,'sample',0,{title:'Day',date:'2027-02-30'}));assert.equal(x.snapshot(),before);});
test('Trip-only export/import round-trip preserves edited groups, IDs, dates and unknown metadata',()=>{const x=setup();x.edit.saveStop(x.app,'sample',0,0,{label:'Gate',area:'Terminal',subarea:'Arrivals',directionsUrl:'https://example.com/exact'});x.edit.move(x.app,'sample',0,0,1,1);x.app.exportTrip(x.app.store.get('sample'));const exported=JSON.parse(x.app.lastDownload.text),imported=x.app.importTripJSON(exported);exported.days.forEach((day,i)=>Object.entries(day).forEach(([key,value])=>{if(key==='timeline')value.forEach((stop,j)=>Object.entries(stop).forEach(([field,entry])=>equal(x.app.store.trips[imported].days[i].timeline[j][field],entry)));else equal(x.app.store.trips[imported].days[i][key],value);}));equal(x.app.store.trips[imported].unknownTrip,{retain:1});});
test('Full backup/restore preserves moved visited state and expenses/checklists',()=>{const x=setup();x.edit.move(x.app,'sample',0,0,1,0,{area:'Town'});const before=x.snapshot(),backup={format:x.data.format,version:x.data.version,storage:x.data.snapshot()};x.app.store.update('sample',{...x.trip(),name:'Temporary'});x.app.restoreBackup(backup);assert.equal(x.snapshot(),before);assert.equal(x.trip().days[1].timeline[0]._visitId,'first');equal(JSON.parse(x.values.get('visited_sample')),{first:true});});
test('Saving incoming travel stores numeric minutes bound to the preceding occurrence and optional zone',()=>{
 const x=setup();x.trip().days[0].timeline[1].fromStopId='unrelated-provider-id';const original=JSON.parse(JSON.stringify(x.trip().days[0].timeline[1]));
 x.edit.saveStop(x.app,'sample',0,1,{label:original.label,time:original.time,incomingTravelMinutes:'35',timeZone:'Europe/Zurich'});const stop=x.trip().days[0].timeline[1];
 assert.equal(stop.incomingTravelMinutes,35);assert.equal(stop.incomingTravelFromStopId,'first');assert.equal(stop.timeZone,'Europe/Zurich');assert.equal(stop.fromStopId,'unrelated-provider-id');
 for(const key of Object.keys(original))equal(stop[key],original[key]);
});
test('Saving travel for a legacy predecessor assigns only the necessary stable source identity',()=>{
 const x=setup();delete x.trip().days[0].timeline[0]._visitId;const before=new Map(x.values),source=JSON.parse(JSON.stringify(x.trip().days[0].timeline[0]));
 x.edit.saveStop(x.app,'sample',0,1,{label:'Pickup',time:'10:00',incomingTravelMinutes:'0'});const origin=x.trip().days[0].timeline[0],destination=x.trip().days[0].timeline[1];
 assert.equal(typeof origin._visitId,'string');assert(origin._visitId);assert.equal(destination.incomingTravelFromStopId,origin._visitId);assert.equal(destination.incomingTravelMinutes,0);assert.equal(destination._visitId,'second');
 for(const key of Object.keys(source))equal(origin[key],source[key]);for(const[key,value]of before)if(key!=='trips_v1')assert.equal(x.values.get(key),value,key);
});
test('Blank travel and zone fields remove only their owned metadata and permit zone inheritance',()=>{
 const x=setup(),stop=x.trip().days[0].timeline[1];Object.assign(stop,{incomingTravelMinutes:35,incomingTravelFromStopId:'first',timeZone:'Europe/Zurich',fromStopId:'unrelated',travelProvider:{minutes:91,retain:true}});
 x.edit.saveStop(x.app,'sample',0,1,{label:'Pickup',time:'10:00',incomingTravelMinutes:'',timeZone:''});const after=x.trip().days[0].timeline[1];
 for(const key of ['incomingTravelMinutes','incomingTravelFromStopId','timeZone'])assert(!Object.hasOwn(after,key),key);assert.equal(after.fromStopId,'unrelated');equal(after.travelProvider,{minutes:91,retain:true});
});
test('An unrelated stop edit retains omitted travel metadata and custom time zone',()=>{
 const x=setup(),stop=x.trip().days[0].timeline[1];Object.assign(stop,{incomingTravelMinutes:35,incomingTravelFromStopId:'first',timeZone:'Europe/Zurich',fromStopId:'provider-id'});
 x.edit.saveStop(x.app,'sample',0,1,{label:'Renamed pickup',time:'10:00',note:'Keep ticket'});const after=x.trip().days[0].timeline[1];for(const key of ['incomingTravelMinutes','incomingTravelFromStopId','timeZone','fromStopId'])equal(after[key],stop[key]);
});
test('A label-only edit does not silently bind or rewrite an imported unbound travel estimate',()=>{
 const x=setup();x.trip().days[0].timeline[1].incomingTravelMinutes=35;x.edit.saveStop(x.app,'sample',0,1,{label:'Renamed pickup',time:'10:00'});const after=x.trip().days[0].timeline[1];assert.equal(after.incomingTravelMinutes,35);assert(!Object.hasOwn(after,'incomingTravelFromStopId'));
});
test('Invalid minutes and time zones reject before any memory, identity or storage mutation',()=>{
 const fields=[...['-1','1.5','abc','NaN','Infinity'].map(incomingTravelMinutes=>({incomingTravelMinutes})),{timeZone:'Mars/Olympus'}];
 for(const field of fields){const x=setup();delete x.trip().days[0].timeline[0]._visitId;const memory=JSON.stringify(x.trip()),stored=x.snapshot();assert.throws(()=>x.edit.saveStop(x.app,'sample',0,1,{label:'Pickup',time:'10:00',...field}));assert.equal(JSON.stringify(x.trip()),memory);assert.equal(x.snapshot(),stored);}
});
test('Incoming travel cannot be entered for the first stop or the first stop of an empty day',()=>{
 for(const [day,index]of [[0,0],[2,null]]){const x=setup(),memory=JSON.stringify(x.trip()),stored=x.snapshot();assert.throws(()=>x.edit.saveStop(x.app,'sample',day,index,{label:'First place',time:'09:00',incomingTravelMinutes:'20'}));assert.equal(JSON.stringify(x.trip()),memory);assert.equal(x.snapshot(),stored);}
});
test('A failed travel save does not leave a generated origin ID or partial travel fields',()=>{
 const x=setup();delete x.trip().days[0].timeline[0]._visitId;const memory=JSON.stringify(x.trip()),stored=x.snapshot();x.fail('trips_v1');assert.throws(()=>x.edit.saveStop(x.app,'sample',0,1,{label:'Pickup',time:'10:00',incomingTravelMinutes:'35',timeZone:'Europe/Zurich'}));assert.equal(JSON.stringify(x.trip()),memory);assert.equal(x.snapshot(),stored);
});
test('An imported unbound leg is bound before reordering and is not reapplied to a different predecessor',()=>{
 const x=setup(),day=x.trip().days[0];day.timeline[1].incomingTravelMinutes=35;day.timeline[1].fromStopId='unrelated';day.timeline.push({label:'Third place',_visitId:'third-place',time:'11:00'});
 x.edit.move(x.app,'sample',0,2,0,1);const changed=x.trip().days[0],destination=changed.timeline[2];assert.equal(destination._visitId,'second');assert.equal(destination.incomingTravelMinutes,35);assert.equal(destination.incomingTravelFromStopId,'first');assert.equal(destination.fromStopId,'unrelated');
 const model=require('../assets/itinerary-model.js').default;assert.equal(model.incomingLeg(changed,x.trip(),2),null);
});
test('Deleting a preceding occurrence does not reapply its imported travel duration to another stop',()=>{
 const x=setup(),day=x.trip().days[0];day.timeline.push({label:'Third place',_visitId:'third-place',time:'11:00',incomingTravelMinutes:20});
 x.app.deleteStop('sample',0,1);const changed=x.trip().days[0],destination=changed.timeline[1];assert.equal(destination._visitId,'third-place');assert.equal(destination.incomingTravelMinutes,20);assert.equal(destination.incomingTravelFromStopId,'second');
 const model=require('../assets/itinerary-model.js').default;assert.equal(model.incomingLeg(changed,x.trip(),1),null);
});
test('Day time zone can be saved, omitted or cleared while retaining dates and source metadata',()=>{
 const x=setup();x.trip().days[0].unknownDay={retain:true};x.edit.saveDay(x.app,'sample',0,{title:'Arrival',date:'2027-06-01',timeZone:'Europe/Zurich'});assert.equal(x.trip().days[0].timeZone,'Europe/Zurich');
 x.edit.saveDay(x.app,'sample',0,{title:'Arrival updated',date:'2027-06-01'});assert.equal(x.trip().days[0].timeZone,'Europe/Zurich');
 x.edit.saveDay(x.app,'sample',0,{title:'Arrival updated',date:'2027-06-01',timeZone:''});assert(!Object.hasOwn(x.trip().days[0],'timeZone'));equal(x.trip().days[0].unknownDay,{retain:true});assert.equal(x.trip().days[1].date,'2027-06-02');
});
test('Invalid day time zone does not materialize implicit day dates or mutate storage',()=>{
 const x=setup(),memory=JSON.stringify(x.trip()),stored=x.snapshot();assert.throws(()=>x.edit.saveDay(x.app,'sample',0,{title:'Arrival',date:'2027-06-01',timeZone:'Mars/Olympus'}));assert.equal(JSON.stringify(x.trip()),memory);assert.equal(x.snapshot(),stored);
});
test('Trip export and legacy reimport retain travel binding, time zone and unrelated source metadata',()=>{
 const x=setup();x.trip().days[0].timeline[1].fromStopId='provider-source';x.edit.saveStop(x.app,'sample',0,1,{label:'Pickup',time:'10:00',incomingTravelMinutes:'35',timeZone:'Europe/Zurich'});x.app.exportTrip(x.app.store.get('sample'));const exported=JSON.parse(x.app.lastDownload.text),id=x.app.importTripJSON(exported),copy=x.app.store.trips[id];
 equal(copy.days[0].timeline,exported.days[0].timeline);assert.equal(copy.days[0].timeline[1].incomingTravelFromStopId,copy.days[0].timeline[0]._visitId);assert.equal(copy.days[0].timeline[1].fromStopId,'provider-source');
});
test('Full backup round-trip preserves travel metadata and all expense, visit and checklist associations',()=>{
 const x=setup();x.edit.saveStop(x.app,'sample',0,1,{label:'Pickup',time:'10:00',incomingTravelMinutes:'35',timeZone:'Europe/Zurich'});const before=x.snapshot(),backup={format:x.data.format,version:x.data.version,storage:x.data.snapshot()};
 x.edit.saveStop(x.app,'sample',0,1,{label:'Pickup changed',time:'10:00',incomingTravelMinutes:'',timeZone:''});x.app.restoreBackup(backup);assert.equal(x.snapshot(),before);assert.equal(x.trip().days[0].timeline[1].incomingTravelFromStopId,'first');equal(JSON.parse(x.values.get('visited_sample')),{first:true});
});
console.log(JSON.stringify({passed:results.filter(r=>r.status==='passed').length,total:results.length,results},null,2));if(results.some(r=>r.status!=='passed'))process.exitCode=1;
