/* Synthetic model tests for grouping an already-installed chronological day. */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..'),results=[];
const localISO=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function setup(){
 const trip={id:'sample',name:'Synthetic grouping trip',startDate:'2027-06-01',endDate:'2027-06-03',baseCurrency:'CHF',homeCurrency:'AED',unknownTrip:{retain:true},days:[
  {title:'First day',date:'2027-06-01',routeMapUrl:'https://example.com/exact-route',unknownDay:{retain:[1,2]},timeline:[
   {label:'Arrival gate',time:'09:00',lat:46,lon:7,placeQuery:'Example gate',_visitId:'first',area:'Old area',subarea:'Ground floor',stopInfo:{parking:'Keep exactly'},bookLink:{url:'https://example.com/ticket',label:'Ticket'},unknown:{keep:[1,2]}},
   {label:'Pickup desk',time:'09:30',lat:46,lon:7,placeQuery:'Example pickup',directionsUrl:'https://example.com/pickup',note:'Keep this note',subarea:'Counter'},
   {label:'Garden entry',time:'11:00',lat:46.1,lon:7.1,mapUrl:'https://example.com/garden',kind:'sight',region:'Original region'},
   {label:'Evening stop',time:'18:00',location:'Unspecified meal',unknown:{provider:'original'}}]},
  {title:'Return',date:'2027-06-02',timeline:[{label:'Arrival gate again',lat:46,lon:7,placeQuery:'Example gate',_visitId:'return',area:'Later area'}]},
  {title:'Empty',date:'2027-06-03',timeline:[]}
 ]};
 const second={id:'other',name:'Second synthetic trip',startDate:'2027-08-01',endDate:'2027-08-01',baseCurrency:'AED',days:[{title:'Only day',timeline:[{label:'Other place'}]}]};
 const entries={trips_v1:JSON.stringify({sample:trip,other:second}),active_trip:'sample',expenses_sample:'[{"id":"cost","amt":20,"cur":"CHF","note":"Synthetic expense"}]',visited_sample:'{"first":true}',chk_sample_0:'[1]',prep_sample_passport:'true',lastday_sample:'0',last_route:'/trip/sample/day/1',theme:'dark'};
 const values=new Map(Object.entries(entries));let failing=null;
 const localStorage={get length(){return values.size;},key(i){return [...values.keys()][i]},getItem(k){return values.get(k)??null},setItem(k,v){if(failing===k){failing=null;throw Error('quota')}values.set(k,String(v))},removeItem(k){values.delete(k)}};
 const window={isoLocal:localISO,matchMedia:()=>({matches:true})},document={documentElement:{setAttribute(){}},querySelector(){return null},querySelectorAll(){return []}};
 const ctx=vm.createContext({console,Date,URL,Blob,Set,Map,JSON,Number,Math,Object,Array,String,RegExp,Error,localStorage,document,window,isoLocal:localISO,setTimeout(){},clearTimeout(){},fetch:async()=>{throw Error('offline')},confirm:()=>true});
 for(const file of ['legacy.js','data.js','itinerary-model.js'])vm.runInContext(fs.readFileSync(path.join(root,'assets',file),'utf8'),ctx);
 vm.runInContext('class CompanionTripView{};class CompanionTripsView{};',ctx);
 vm.runInContext(fs.readFileSync(path.join(root,'assets/trip-editor.js'),'utf8'),ctx);
 vm.runInContext('toast=()=>{};globalThis.Test={App,TripStore,Trip,TripEditing,AppData,tripEditorAreas};',ctx);
 const app=Object.create(ctx.Test.App.prototype);app.store=new ctx.Test.TripStore();app.download=(name,text)=>app.lastDownload={name,text};
 return {app,edit:ctx.Test.TripEditing,data:ctx.Test.AppData,areas:ctx.Test.tripEditorAreas,values,trip:()=>app.store.trips.sample,snapshot:()=>JSON.stringify([...values].sort((a,b)=>a[0].localeCompare(b[0]))),fail:key=>failing=key};
}
const plain=value=>JSON.parse(JSON.stringify(value));
const equal=(a,b)=>assert.deepEqual(plain(a),plain(b));
function test(name,run){try{run();results.push({name,status:'passed'});}catch(error){results.push({name,status:'failed',error:error.stack});}}
function withoutGrouping(value){const copy=plain(value);copy.days.forEach(day=>day.timeline.forEach(stop=>{delete stop.area;delete stop.subarea;}));return copy;}

test('Contiguous grouping changes only selected area metadata and preserves chronological data',()=>{
 const x=setup(),before=plain(x.trip());x.edit.groupRange(x.app,'sample',0,0,2,{area:'  Harbour district  '});const after=x.trip();
 equal(withoutGrouping(after),withoutGrouping(before));equal(after.days[0].timeline.map(s=>s.area),['Harbour district','Harbour district','Harbour district',undefined]);
 assert.equal(after.days[0].timeline[0].subarea,'Ground floor');assert.equal(after.days[0].timeline[1].subarea,'Counter');
 equal(after.days[1],before.days[1]);equal(after.days[2],before.days[2]);
});
test('No-ID duplicate-coordinate stops remain independent without generated IDs',()=>{
 const x=setup();delete x.trip().days[0].timeline[0]._visitId;const before=plain(x.trip());x.edit.groupRange(x.app,'sample',0,0,1,{area:'Terminal',subarea:'Arrivals'});const after=x.trip();
 assert(!Object.hasOwn(after.days[0].timeline[0],'_visitId'));assert(!Object.hasOwn(after.days[0].timeline[1],'_visitId'));
 equal(after.days[0].timeline.map(s=>[s.label,s.lat,s.lon]),before.days[0].timeline.map(s=>[s.label,s.lat,s.lon]));equal(after.days[1],before.days[1]);
});
test('Grouping leaves saved visits, expenses, checklists and navigation unchanged',()=>{
 const x=setup(),before=new Map(x.values),other=plain(x.app.store.trips.other);x.edit.groupRange(x.app,'sample',0,0,2,{area:'District'});
 for(const[key,value]of before)if(key!=='trips_v1')assert.equal(x.values.get(key),value,key);equal(x.app.store.trips.other,other);equal(JSON.parse(x.values.get('visited_sample')),{first:true});
});
test('Inclusive range can group a single stop without changing its neighbours',()=>{
 const x=setup(),before=plain(x.trip());x.edit.groupRange(x.app,'sample',0,2,2,{area:'Gardens',subarea:'East entrance'});
 equal(x.trip().days[0].timeline[0],before.days[0].timeline[0]);equal(x.trip().days[0].timeline[1],before.days[0].timeline[1]);equal(x.trip().days[0].timeline[3],before.days[0].timeline[3]);
 assert.equal(x.trip().days[0].timeline[2].area,'Gardens');assert.equal(x.trip().days[0].timeline[2].subarea,'East entrance');
});
test('Blank or omitted subarea preserves existing subareas while a supplied one updates the range',()=>{
 for(const fields of [{area:'District'},{area:'District',subarea:''},{area:'District',subarea:'   '}]){const x=setup();x.edit.groupRange(x.app,'sample',0,0,2,fields);equal(x.trip().days[0].timeline.slice(0,3).map(s=>s.subarea),['Ground floor','Counter',undefined]);}
 const x=setup();x.edit.groupRange(x.app,'sample',0,0,1,{area:'District',subarea:'  North side  '});equal(x.trip().days[0].timeline.slice(0,2).map(s=>s.subarea),['North side','North side']);
});
test('Remove grouping writes explicit empty overrides without deleting original metadata',()=>{
 const x=setup(),before=plain(x.trip());x.edit.groupRange(x.app,'sample',0,0,2,{remove:true});const after=x.trip();
 for(const stop of after.days[0].timeline.slice(0,3)){assert(Object.hasOwn(stop,'area'));assert(Object.hasOwn(stop,'subarea'));assert.equal(stop.area,'');assert.equal(stop.subarea,'');}
 equal(withoutGrouping(after),withoutGrouping(before));assert.equal(after.days[0].timeline[2].region,'Original region');equal(after.days[1],before.days[1]);
});
test('Invalid, reversed and non-integer ranges reject before changing memory or storage',()=>{
 const cases=[[0,-1,1],[0,0,4],[0,2,1],[0,0.5,1],[0,0,1.5],[0,NaN,1],[0,0,Infinity],[9,0,0],[0.5,0,0],[2,0,0]];
 for(const[day,from,through]of cases){const x=setup(),memory=JSON.stringify(x.app.store.trips),stored=x.snapshot();assert.throws(()=>x.edit.groupRange(x.app,'sample',day,from,through,{area:'District'}));assert.equal(JSON.stringify(x.app.store.trips),memory);assert.equal(x.snapshot(),stored);}
});
test('Missing trip or blank area rejects without altering saved data',()=>{
 for(const area of [undefined,'','   ',null]){const x=setup(),memory=JSON.stringify(x.app.store.trips),stored=x.snapshot();assert.throws(()=>x.edit.groupRange(x.app,'sample',0,0,1,{area}));assert.equal(JSON.stringify(x.app.store.trips),memory);assert.equal(x.snapshot(),stored);}
 const x=setup(),before=x.snapshot();assert.throws(()=>x.edit.groupRange(x.app,'missing',0,0,0,{area:'District'}));assert.equal(x.snapshot(),before);
});
test('Storage failure leaves both grouped and ungrouped operations atomic and retryable',()=>{
 for(const fields of [{area:'District',subarea:'North'},{remove:true}]){const x=setup(),memory=JSON.stringify(x.app.store.trips),stored=x.snapshot();x.fail('trips_v1');assert.throws(()=>x.edit.groupRange(x.app,'sample',0,0,2,fields));assert.equal(JSON.stringify(x.app.store.trips),memory);assert.equal(x.snapshot(),stored);x.edit.groupRange(x.app,'sample',0,0,2,fields);assert.equal(x.trip().days[0].timeline.length,4);}
});
test('Trip export and legacy reimport preserve grouping, explicit empty overrides and unknown fields',()=>{
 const x=setup();x.edit.groupRange(x.app,'sample',0,0,1,{area:'Terminal',subarea:'Arrivals'});x.edit.groupRange(x.app,'sample',0,2,2,{remove:true});x.app.exportTrip(x.app.store.get('sample'));const exported=JSON.parse(x.app.lastDownload.text),id=x.app.importTripJSON(exported),reimported=x.app.store.trips[id];
 exported.days.forEach((day,i)=>Object.entries(day).forEach(([key,value])=>{if(key==='timeline')value.forEach((stop,j)=>Object.entries(stop).forEach(([field,entry])=>equal(reimported.days[i].timeline[j][field],entry)));else equal(reimported.days[i][key],value);}));
 assert.equal(reimported.days[0].timeline[2].area,'');assert.equal(reimported.days[0].timeline[2].subarea,'');equal(reimported.unknownTrip,{retain:true});
});
test('Full backup restore keeps grouped stop identities and all per-trip saved state exactly',()=>{
 const x=setup();x.edit.groupRange(x.app,'sample',0,0,2,{area:'District'});const before=x.snapshot(),backup={format:x.data.format,version:x.data.version,storage:x.data.snapshot()};
 x.edit.groupRange(x.app,'sample',0,0,2,{remove:true});x.app.restoreBackup(backup);assert.equal(x.snapshot(),before);assert.equal(x.trip().days[0].timeline[0]._visitId,'first');assert(!Object.hasOwn(x.trip().days[0].timeline[1],'_visitId'));
});
test('Removed grouping stays explicitly cleared after rename, move and export',()=>{
 const x=setup();x.edit.groupRange(x.app,'sample',0,2,2,{remove:true});x.edit.saveStop(x.app,'sample',0,2,{label:'Renamed garden entry',area:'',subarea:''});
 x.edit.move(x.app,'sample',0,2,1,0,{area:'',subarea:''});const stop=x.trip().days[1].timeline[0];assert.equal(stop.area,'');assert.equal(stop.subarea,'');assert.equal(stop.region,'Original region');
 x.app.exportTrip(x.app.store.get('sample'));const exported=JSON.parse(x.app.lastDownload.text),id=x.app.importTripJSON(exported);assert.equal(x.app.store.trips[id].days[1].timeline[0].area,'');assert.equal(x.app.store.trips[id].days[1].timeline[0].subarea,'');
 const model=require('../assets/itinerary-model.js');assert.equal(model.projectDay(x.trip().days[1],x.trip())[0].area,'');
});
test('Unchanged empty group inputs on an untagged stop do not create opt-out metadata',()=>{
 const x=setup();x.edit.saveStop(x.app,'sample',0,2,{label:'Renamed garden entry',area:'',subarea:''});let stop=x.trip().days[0].timeline[2];assert(!Object.hasOwn(stop,'area'));assert(!Object.hasOwn(stop,'subarea'));
 x.edit.move(x.app,'sample',0,2,1,0,{area:'',subarea:''});stop=x.trip().days[1].timeline[0];assert(!Object.hasOwn(stop,'area'));assert(!Object.hasOwn(stop,'subarea'));assert.equal(stop.region,'Original region');
});
test('Existing projected main areas are offered without annotating saved trips',()=>{
 const x=setup(),before=x.snapshot(),memory=JSON.stringify(x.app.store.trips),areas=x.areas(x.trip());
 assert(areas.includes('Old area'));assert(areas.includes('Original region'));assert(areas.includes('Later area'));assert(!areas.includes(''));
 assert.equal(x.snapshot(),before);assert.equal(JSON.stringify(x.app.store.trips),memory);
 x.edit.groupRange(x.app,'sample',0,2,2,{remove:true});assert(!x.areas(x.trip()).includes('Original region'));
});
console.log(JSON.stringify({suite:'Contiguous stop grouping model checks',passed:results.filter(r=>r.status==='passed').length,total:results.length,results},null,2));if(results.some(r=>r.status!=='passed'))process.exitCode=1;
