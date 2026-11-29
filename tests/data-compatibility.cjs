const {fixtureSource}=require('./helpers/source.cjs');
const fs = require('fs');
const path = require('node:path');
const vm = require('vm');
const assert = require('assert/strict');
const root = path.resolve(__dirname, '..');
const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'full-backup-acceptance-fixture.json'),'utf8')).storage;
const results = [];
function setup(initial = {}) {
  const values = new Map(Object.entries(initial));
  let fail = null;
  const localStorage = {
    get length(){ return values.size; }, key(i){ return [...values.keys()][i] ?? null; },
    getItem(k){ return values.has(k) ? values.get(k) : null; },
    setItem(k,v){ if(fail && fail(k,v)){ fail=null; throw Error('quota'); } values.set(k,String(v)); },
    removeItem(k){ if(fail&&fail(k,null)){fail=null;throw Error('quota');} values.delete(k); }, clear(){ values.clear(); }
  };
  const document = { documentElement:{setAttribute(){}}, querySelector(){ return null; },querySelectorAll(){return [];} };
  const ctx = vm.createContext({console, cIcon:()=>'', confirm:()=>true, Date, URL, Blob, Set, Map, JSON, Number, Math, Object, Array, String, RegExp, Error, localStorage, document, setTimeout(){}, clearTimeout(){}, fetch:async()=>{throw Error('offline')},window:{isoLocal:d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,matchMedia:()=>({matches:false})}});
  ctx.isoLocal = ctx.window.isoLocal;
  vm.runInContext(fixtureSource('legacy.js'),ctx);
  vm.runInContext(fixtureSource('data.js'),ctx);
  vm.runInContext(fixtureSource('trip-editor.js'),ctx);
  vm.runInContext('toast=()=>{}; globalThis.Test={Storage,Trip,TripStore,FX,App,AppData,Router};',ctx);
  const {App,TripStore,FX}=ctx.Test;
  const app=Object.create(App.prototype); app.store=new TripStore();app.fx=new FX();app._syncThemeIcon=()=>{};app.download=(name,text)=>{app.lastDownload={name,text};};
  return {ctx,app,values,localStorage,failOnce:fn=>{fail=fn;},snap:()=>Object.fromEntries(values)};
}
function equal(a,b){assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)));}
function test(name,fn){try{fn();results.push({name,status:'passed'});}catch(e){results.push({name,status:'failed',message:e.stack});}}
function fakeSheet(app, entries = {}) {
 const elements = {}, state = {closed:false};
 app.sheet=()=>({sheet:{classList:{add(){}},querySelector(){return null;}},close(){state.closed=true;},$:selector=>elements[selector]||(elements[selector]={value:entries[selector.slice(1)]||'',addEventListener(type,fn){this[type]=fn;},focus(){}})});
 return {elements,state};
}
(async()=>{
 test('Fresh storage stays empty; no bundled itinerary seeded',()=>{const x=setup();equal(x.app.store.list(),[]);equal(x.snap(),{});});
 test('Existing two-trip storage stays byte-for-byte unchanged at initialization',()=>{const x=setup(fixture);equal(x.snap(),fixture);assert.equal(x.app.store.activeId(),'bellora');});
 test('Independent windows keep unrelated imports and reject same-trip conflicts',()=>{
  const x=setup(fixture),{TripStore,App}=x.ctx.Test;
  const other=Object.create(App.prototype);other.store=new TripStore();
  const make=id=>({id,name:id,startDate:'2028-01-01',endDate:'2028-01-01',days:[]});
  x.app.importTripJSON(make('extra-a'));other.importTripJSON(make('extra-b'));
  const current=JSON.parse(x.localStorage.getItem('trips_v1'));
  assert(current['extra-a']&&current['extra-b']);
  x.app.store.update('bellora',{...x.app.store.trips.bellora,name:'Revised'});
  assert.throws(()=>other.store.update('bellora',{...other.store.trips.bellora,name:'Stale'}),/changed in another window/);
  assert.equal(JSON.parse(x.localStorage.getItem('trips_v1')).bellora.name,'Revised');
 });
 test('Deleted trip preferences are removed and explicit old IDs are retired',()=>{
  const x=setup(fixture),trip=x.app.store.get('bellora');
  x.app.store.remove('bellora');
  for(const key of ['expenses_bellora','prep_bellora_passport','chk_bellora_2','lastday_bellora','conv_from_bellora','conv_to_bellora'])assert.equal(x.localStorage.getItem(key),null);
  assert(JSON.parse(x.localStorage.getItem('retired_trip_ids_v1')).includes('bellora'));
  assert.notEqual(x.app.importTripJSON({...trip,name:'Replacement'}),'bellora');
  assert(x.app.store.get('orven'));
 });
 test('A legacy backup receives unique editable expense record identities without dropping records',()=>{
  const x=setup(fixture),records=[{id:'repeat',cur:'AED',amt:10},{id:'repeat',cur:'AED',amt:20},{cur:'AED',amt:30}];
  const repaired=x.ctx.Test.AppData.validateBackup({format:'travel-itinerary-backup',version:1,storage:{...fixture,expenses_bellora:JSON.stringify(records)}});
  const parsed=JSON.parse(repaired.expenses_bellora);
  assert.equal(new Set(parsed.map(r=>r.id)).size,3);equal(parsed.map(r=>r.amt),[10,20,30]);
 });
 test('Full backup round-trip includes both trips, expenses, chk/prep, active/day, routes, theme, FX and visited',()=>{
  const initial={...fixture,visited_bellora:'{"v-synthetic":true}',unrelated_app:'keep'};const x=setup(initial);const backup=x.app.exportBackup();assert(!('unrelated_app'in backup.storage));
  const y=setup({trips_v1:'{}',visited_stale:'{}',unrelated_app:'different'});y.app.restoreBackup(JSON.stringify(backup));equal(y.ctx.Test.AppData.snapshot(),backup.storage);assert.equal(y.localStorage.getItem('unrelated_app'),'different');assert.equal(y.localStorage.getItem('visited_stale'),null);
 });
 test('Invalid or foreign-key backup is rejected before any writes',()=>{const x=setup(fixture),before=x.snap();assert.throws(()=>x.app.restoreBackup({format:'travel-itinerary-backup',version:1,storage:{...fixture,unrelated_app:'overwrite'}}));equal(x.snap(),before);assert.throws(()=>x.app.restoreBackup({format:'travel-itinerary-backup',version:2,storage:fixture}));equal(x.snap(),before);});
 test('Interrupted restore rolls back every saved app value',()=>{const x=setup({...fixture,visited_before:'{}'}),before=x.snap();const next={...fixture,theme:'dark',visited_after:'{}'};x.failOnce(k=>k==='active_trip');assert.throws(()=>x.app.restoreBackup({format:'travel-itinerary-backup',version:1,storage:next}),/previous saved data is unchanged/);equal(x.snap(),before);});
 test('Bulk import rejects a later invalid trip without adding an earlier valid trip',()=>{const x=setup(fixture),before=x.snap();const trip={name:'New synthetic',startDate:'2028-01-01',endDate:'2028-01-01',days:[]};assert.throws(()=>x.app.importTripJSON([trip,{name:'Invalid',startDate:'bad'}]));equal(x.snap(),before);assert.equal(x.app.store.list().length,2);});
 test('Whole-trip fenced paste imports with collision-safe ID and preserves existing data',()=>{const x=setup(fixture),trip=JSON.parse(fixture.trips_v1).bellora;const id=x.app.importTripJSON('Here is JSON:\n```json\n'+JSON.stringify(trip)+'\n```');assert.notEqual(id,'bellora');assert.equal(x.app.store.list().length,3);assert.equal(x.localStorage.getItem('expenses_bellora'),fixture.expenses_bellora);assert.equal(x.localStorage.getItem('chk_bellora_2'),fixture.chk_bellora_2);});
 test('Trip-only export remains itinerary-only and separate from full backup',()=>{const x=setup(fixture);x.app.exportTrip(x.app.store.get('bellora'));const value=JSON.parse(x.app.lastDownload.text);assert.equal(value.id,'bellora');assert(!value.storage);assert(!value.expenses);assert(!value.format);});
 test('Stop normalization preserves coords, parking metadata, booking URL and stable visit identity',()=>{const x=setup(),trip=JSON.parse(fixture.trips_v1).bellora;trip.days[2].timeline[1]._visitId='visit-123';const id=x.app.importTripJSON(trip),stop=x.app.store.get(id).days[2].timeline[1];assert.equal(stop.lat,45.01);assert.equal(stop.stopInfo.parking,'East gate parking');assert.equal(stop.bookLink.url,'https://example.com/garden');assert.equal(stop._visitId,'visit-123');});
 test('Single-day JSON preserves existing stop visit identity and remaps checked item by text',()=>{const x=setup(fixture),trip=x.app.store.trips.bellora;trip.days[2].timeline[1]._visitId='visit-preserved';x.app.store.save();const replacement=JSON.parse(JSON.stringify(trip.days[2]));delete replacement.timeline[1]._visitId;replacement.checklist=['Save ticket','Bring water'];x.app.replaceDayJSON('bellora',2,replacement);assert.equal(x.app.store.get('bellora').days[2].timeline[1]._visitId,'visit-preserved');equal(JSON.parse(x.localStorage.getItem('chk_bellora_2')),[1]);assert.equal(x.localStorage.getItem('prep_bellora_passport'),fixture.prep_bellora_passport);});
 test('Single-day replacement matches identical stop occurrences one-to-one',()=>{
  const x=setup(fixture),trip=x.app.store.trips.bellora;
  const repeated={time:'10:00',label:'Synthetic pickup',placeQuery:'Fictional port',lat:10,lon:20,area:'Port district',subarea:'Arrival hall',unknown:{retain:true}};
  trip.days[0].timeline=[{...repeated},{...repeated,_visitId:'visited-second'}];
  trip.days[1].timeline=[{...repeated,_visitId:'different-day'}];
  x.app.store.save();x.localStorage.setItem('visited_bellora',JSON.stringify({'visited-second':true}));
  const replacement=JSON.parse(JSON.stringify(trip.days[0]));replacement.timeline.forEach(stop=>delete stop._visitId);
  x.app.replaceDayJSON('bellora',0,replacement);
  const saved=x.app.store.get('bellora');assert.equal(saved.days[0].timeline[0]._visitId,undefined);assert.equal(saved.days[0].timeline[1]._visitId,'visited-second');assert.equal(saved.days[1].timeline[0]._visitId,'different-day');
  const restored=setup();restored.app.restoreBackup(x.app.exportBackup());equal(restored.app.store.trips.bellora.days,saved.days);equal(JSON.parse(restored.localStorage.getItem('visited_bellora')),{'visited-second':true});
 });
 test('Day replacement never reuses an explicitly retained visited identity for a duplicate row',()=>{
  const x=setup(fixture),trip=x.app.store.trips.bellora;
  const repeated={time:'10:00',label:'Synthetic pickup',placeQuery:'Fictional port'};
  trip.days[0].timeline=[{...repeated,_visitId:'first-occurrence'},{...repeated,_visitId:'second-occurrence'}];x.app.store.save();
  const replacement={...trip.days[0],timeline:[{...repeated},{...repeated,_visitId:'first-occurrence'}]};x.app.replaceDayJSON('bellora',0,replacement);
  equal(x.app.store.get('bellora').days[0].timeline.map(stop=>stop._visitId),['second-occurrence','first-occurrence']);
 });
 test('Optional hierarchy and directions metadata round-trip through legacy import and trip export',()=>{
  const x=setup(),raw={id:'synthetic-areas',name:'Synthetic areas',startDate:'2028-01-01',endDate:'2028-01-01',days:[{title:'One day',timeline:[{time:'10:00',label:'East gate',area:'Garden district',subarea:'East garden',directionsUrl:'https://example.com/route',lat:10,lon:20,_visitId:'stable-old-id',unknown:{nested:['keep']}}]}]};
  const id=x.app.importTripJSON(raw);const actual=x.app.store.get(id).days[0].timeline[0];
  assert.equal(actual.area,'Garden district');assert.equal(actual.subarea,'East garden');assert.equal(actual.directionsUrl,'https://example.com/route');assert.equal(actual._visitId,'stable-old-id');equal(actual.unknown,{nested:['keep']});
  x.app.exportTrip(x.app.store.get(id));const exported=JSON.parse(x.app.lastDownload.text);equal(exported.days[0].timeline[0],actual);
 });
 test('Explicit day date is used instead of implicit start-date offset',()=>{const x=setup(fixture),trip=x.app.store.get('bellora');trip.days[0].date='2027-06-01';assert.equal(x.ctx.window.isoLocal(trip.dayDate(0)),'2027-06-01');});
 test('Stop form editing preserves hidden metadata and visit ID while updating visible fields',()=>{
  const x=setup(fixture),stop=x.app.store.trips.bellora.days[2].timeline[1];stop._visitId='visit-edit';x.app.store.save();
  const entries={sfTime:'11:30',sfLabel:'Garden revised',sfPlace:'Fictional Bellora gardens',sfNote:'',sfKind:'normal',sfBookLabel:'Garden tickets',sfBookUrl:'https://example.com/garden'};const elements={};
  x.app.sheet=()=>({sheet:{classList:{add(){}},querySelector(){return null;}},close(){},$:selector=>elements[selector]||(elements[selector]={value:entries[selector.slice(1)]||'',addEventListener(type,fn){this[type]=fn;},focus(){}})});
  x.app.openStopForm(x.app.store.get('bellora'),2,1,()=>{});elements['#stopEditForm'].onsubmit({preventDefault(){}});const saved=x.app.store.get('bellora').days[2].timeline[1];assert.equal(saved.label,'Garden revised');assert.equal(saved.lat,45.01);assert.equal(saved.lon,12.02);assert.equal(saved.stopInfo.parking,'East gate parking');assert.equal(saved._visitId,'visit-edit');assert(!saved.note);
 });
 test('Derived route refreshes when stops change; explicit custom route stays intact',()=>{const x=setup();const old=[{placeQuery:'A'},{placeQuery:'B'}];const day={timeline:[{placeQuery:'A'},{placeQuery:'C'}],routeMapUrl:'https://www.google.com/maps/dir/A/B'};x.app.refreshDayRoute(day,old);assert.equal(day.routeMapUrl,'https://www.google.com/maps/dir/A/C');day.routeMapUrl='https://example.com/custom';x.app.refreshDayRoute(day,old);assert.equal(day.routeMapUrl,'https://example.com/custom');});
 test('Fallback and saved FX statuses are distinct, with unchanged AED arithmetic',()=>{const empty=setup(),cached=setup(fixture);assert.equal(empty.app.fx.status,'fallback');assert.equal(cached.app.fx.status,'saved');assert.equal(cached.app.fx.live,false);assert.equal(cached.app.fx.convert(50,'EUR','AED'),200);assert.equal(cached.app.fx.convert(50,'UNKNOWN','AED'),null);});
 test('Storage write failure is surfaced instead of silent success',()=>{const x=setup();x.failOnce(()=>true);assert.throws(()=>x.ctx.Test.Storage.set('active_trip','nope'),/Could not save/);assert.equal(x.localStorage.getItem('active_trip'),null);});
 test('Malformed stop input is rejected atomically',()=>{const x=setup(fixture),before=x.snap();assert.throws(()=>x.app.importTripJSON({name:'Bad',startDate:'2027-01-01',endDate:'2027-01-01',days:[{timeline:[null]}]}));equal(x.snap(),before);});
 test('Hash routing decodes each ID exactly once and rejects malformed escapes safely',()=>{
  const x=setup();x.ctx.window.addEventListener=()=>{};x.ctx.location={hash:'#/trip/old%2Fid%252F50%25/overview'};
  const router=new x.ctx.Test.Router({});let seen;router.add('/trip/:id/overview',params=>({params}),1);router.add('/trips',()=>({params:{id:'trips'}}),0);router._render=view=>{seen=view.params.id;};
  router.resolve();assert.equal(seen,'old/id%2F50%');x.ctx.location.hash='#/trip/%ZZ/overview';assert.doesNotThrow(()=>router.resolve());assert.equal(x.ctx.location.hash,'/trips');router.resolve();assert.equal(seen,'trips');
 });
 test('Blocked active-trip preference writes retain session navigation without throwing',()=>{const x=setup(fixture);x.failOnce(k=>k==='active_trip');assert.doesNotThrow(()=>x.app.store.setActive('orven'));assert.equal(x.app.store.activeId(),'orven');assert.equal(x.localStorage.getItem('active_trip'),'bellora');});
 test('Blocked selected-day preference writes retain the day for the current session',()=>{const x=setup(fixture);x.failOnce(k=>k==='lastday_bellora');assert.doesNotThrow(()=>x.app.setLastDay('bellora',4));assert.equal(x.app.lastDay('bellora'),4);assert.equal(x.localStorage.getItem('lastday_bellora'),'2');});
 test('Restore resets temporary navigation preferences to the restored values',()=>{const x=setup(fixture);x.app.store._sessionActive='orven';x.app._sessionLastDays=new Map([['bellora',6]]);x.app.restoreBackup({format:'travel-itinerary-backup',version:1,storage:fixture});assert.equal(x.app.store.activeId(),'bellora');assert.equal(x.app.lastDay('bellora'),2);});
 test('Malformed saved trip structures are rejected before replacing any backup data',()=>{
  const mutations=[trip=>trip.days=[null],trip=>trip.days[0].timeline=[null],trip=>trip.startDate='2027-02-30',trip=>trip.endDate='2020-01-01',trip=>trip.days[0].date='2027-15-22',trip=>trip.id='different-key',trip=>trip.hotels=[null],trip=>trip.prep=[{title:'Prep',items:[null]}],trip=>trip.days[0].costs=[null],trip=>trip.days[0].timeline[0].stopInfo=[]];
  for(const change of mutations){const x=setup(fixture),before=x.snap(),trip=JSON.parse(fixture.trips_v1).bellora;change(trip);assert.throws(()=>x.app.restoreBackup({format:'travel-itinerary-backup',version:1,storage:{trips_v1:JSON.stringify({bellora:trip}),active_trip:'bellora'}}));equal(x.snap(),before);assert.equal(x.app.store.list().length,2);}
 });
 test('Malformed expense and checklist records cannot replace valid backup data',()=>{
  for(const invalid of [{expenses_bellora:'[null]'},{expenses_bellora:'[{"amt":"nope","cur":"EUR"}]'},{chk_bellora_2:'[{}]'}]){const x=setup(fixture),before=x.snap();assert.throws(()=>x.app.restoreBackup({format:'travel-itinerary-backup',version:1,storage:{...fixture,...invalid}}));equal(x.snap(),before);}
 });
 test('Failed stop edit leaves memory and storage unchanged and cannot leak through a later save',()=>{
  const x=setup(fixture),before=JSON.parse(fixture.trips_v1).bellora.days[2].timeline[1];const ui=fakeSheet(x.app,{sfLabel:'UNSAVED CHANGED LABEL',sfKind:'normal'});
  x.app.openStopForm(x.app.store.get('bellora'),2,1);x.failOnce(k=>k==='trips_v1');assert.doesNotThrow(()=>ui.elements['#stopEditForm'].onsubmit({preventDefault(){}}));assert.equal(ui.state.closed,false);equal(x.app.store.get('bellora').days[2].timeline[1],before);x.app.store.save();equal(JSON.parse(x.localStorage.getItem('trips_v1')).bellora.days[2].timeline[1],before);
  ui.elements['#stopEditForm'].onsubmit({preventDefault(){}});assert.equal(ui.state.closed,true);assert.equal(x.app.store.get('bellora').days[2].timeline[1].label,'UNSAVED CHANGED LABEL');
 });
 test('Failed stop additions can be retried without duplicated stops',()=>{
  const x=setup(fixture),count=x.app.store.get('bellora').days[2].timeline.length,ui=fakeSheet(x.app,{sfLabel:'New synthetic stop',sfKind:'normal'});x.app.openStopForm(x.app.store.get('bellora'),2,null);x.failOnce(k=>k==='trips_v1');ui.elements['#stopEditForm'].onsubmit({preventDefault(){}});assert.equal(x.app.store.get('bellora').days[2].timeline.length,count);ui.elements['#stopEditForm'].onsubmit({preventDefault(){}});assert.equal(x.app.store.get('bellora').days[2].timeline.length,count+1);
 });
 test('Failed stop deletion leaves the current trip and hidden stop metadata intact',()=>{
  const x=setup(fixture),before=x.snap(),trip=JSON.stringify(x.app.store.trips);x.failOnce(k=>k==='trips_v1');assert.throws(()=>x.app.deleteStop('bellora',2,1));equal(x.snap(),before);assert.equal(JSON.stringify(x.app.store.trips),trip);
 });
 test('Failed day edit and addition preserve memory and can retry without duplicate days',()=>{
  for(const index of [2,null]){const x=setup(fixture),before=JSON.stringify(x.app.store.trips),count=x.app.store.get('bellora').days.length,ui=fakeSheet(x.app,{dfTitle:'Revised synthetic day',dfTags:'Walk',dfDate:'2027-05-16'});x.app.openDayForm(x.app.store.get('bellora'),index);x.failOnce(k=>k==='trips_v1');ui.elements['#dayEditForm'].onsubmit({preventDefault(){}});assert.equal(JSON.stringify(x.app.store.trips),before);assert.equal(ui.state.closed,false);ui.elements['#dayEditForm'].onsubmit({preventDefault(){}});assert.equal(x.app.store.get('bellora').days.length,count+(index==null?1:0));assert.equal(x.app.store.get('bellora').days[index==null?count:index].title,'Revised synthetic day');}
 });
 test('Trip update, add and delete stage memory until persistence succeeds',()=>{
  for(const action of ['update','add','remove']){const x=setup(fixture),before=x.snap(),memory=JSON.stringify(x.app.store.trips);x.failOnce(k=>k==='trips_v1');assert.throws(()=>{if(action==='update')x.app.store.update('bellora',{...x.app.store.trips.bellora,name:'Changed'});if(action==='add')x.app.store.add({name:'Added',startDate:'2027-01-01',endDate:'2027-01-01',days:[]});if(action==='remove')x.app.store.remove('bellora');});equal(x.snap(),before);assert.equal(JSON.stringify(x.app.store.trips),memory);}
 });
 test('Trip deletion rolls back if expense cleanup fails after the trip write',()=>{const x=setup(fixture),before=x.snap(),memory=JSON.stringify(x.app.store.trips);x.failOnce(k=>k==='expenses_bellora');assert.throws(()=>x.app.store.remove('bellora'));equal(x.snap(),before);assert.equal(JSON.stringify(x.app.store.trips),memory);});
 test('Day deletion moves checked progress, selected day and stored deep link together',()=>{
  const x=setup({...fixture,chk_bellora_1:'[9]',chk_bellora_3:'[1]'}),oldDays=x.app.store.trips.bellora.days;const ui=fakeSheet(x.app);x.app.openDayForm(x.app.store.get('bellora'),1);ui.elements['#dfDelete'].onclick();assert.equal(ui.state.closed,true);assert.equal(x.app.store.get('bellora').days[1].title,oldDays[2].title);assert.equal(x.localStorage.getItem('chk_bellora_1'),fixture.chk_bellora_2);assert.equal(x.localStorage.getItem('chk_bellora_2'),'[1]');assert.equal(x.localStorage.getItem('chk_bellora_3'),null);assert.equal(x.app.lastDay('bellora'),1);assert.equal(x.localStorage.getItem('lastday_bellora'),'1');assert.equal(x.localStorage.getItem('last_route'),'/trip/bellora/day/2');assert.equal(x.localStorage.getItem('prep_bellora_passport'),fixture.prep_bellora_passport);assert.equal(x.localStorage.getItem('expenses_bellora'),fixture.expenses_bellora);
 });
 test('Day deletion is atomic if writing shifted checklist progress fails',()=>{
  const x=setup({...fixture,chk_bellora_1:'[9]'}),before=x.snap(),memory=JSON.stringify(x.app.store.trips);x.failOnce(k=>k==='chk_bellora_1');assert.throws(()=>x.app.deleteDayWithProgress('bellora',1));equal(x.snap(),before);assert.equal(JSON.stringify(x.app.store.trips),memory);assert.equal(x.app.lastDay('bellora'),2);
 });
 test('Day deletion keeps earlier selections and clamps deleted final-day selections',()=>{
  const x=setup(fixture);x.app.setLastDay('bellora',0);x.app.deleteDayWithProgress('bellora',2);assert.equal(x.app.lastDay('bellora'),0);const last=x.app.store.get('bellora').dayCount-1;x.app.setLastDay('bellora',last);x.app.deleteDayWithProgress('bellora',last);assert.equal(x.app.lastDay('bellora'),last-1);
 });
 const x=setup(fixture);x.ctx.fetch=async()=>({json:async()=>({time_last_update_unix:Math.floor(Date.now()/1000),rates:{CHF:1,EUR:1,AED:4,USD:1.1}})});const ok=await x.app.fx.refresh();assert(ok);assert.equal(x.app.fx.status,'live');results.push({name:'Successful network FX refresh reports live and persists rates',status:'passed'});
 const output={type:'Node VM model tests; not browser/device tests',passed:results.filter(r=>r.status==='passed').length,failed:results.filter(r=>r.status==='failed').length,results};
 console.log(JSON.stringify(output,null,2));if(output.failed)process.exitCode=1;
})();
