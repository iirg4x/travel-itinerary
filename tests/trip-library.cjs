const {fixtureSource}=require('./helpers/source.cjs');
'use strict';
// Launch and landing-page behavior against application code; no user data/network.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),memory=new Map(),replaces=[];
const context={console,Date,Map,Set,Number,String,JSON,Math,Promise,Intl,URL,
 location:{hash:'',href:'https://example.test/index.html'},
 history:{replaceState(_state,_unused,hash){replaces.push(hash);context.location.hash=hash;}},
 document:{querySelector:()=>null,addEventListener(){},documentElement:{dataset:{},clientHeight:844,style:{setProperty(){}}}},window:{addEventListener(){}},innerHeight:844,
 localStorage:{getItem:key=>memory.has(key)?memory.get(key):null,setItem:(key,value)=>memory.set(key,String(value)),removeItem:key=>memory.delete(key)},
 setTimeout,clearTimeout};
vm.createContext(context);
for(const file of ['legacy.js','companion.js','trip-library.js'])vm.runInContext(fixtureSource(file),context);
const run=source=>vm.runInContext(source,context);
run(`
globalThis.isoLocal=d=>d?d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'):'2028-01-31';
const sampleTrip=new Trip({id:'fiction / %',name:'Harbor & ridge',startDate:'2028-01-30',endDate:'2028-02-01',days:[{},{},{}]});
const blankTrip=new Trip({id:'empty',name:'Blank trip',startDate:'2028-01-30',endDate:'2028-01-30',days:[]});
let savedDay=2,resolveCount=0,refreshCount=0;
const landingApp={lastDay:()=>savedDay,store:{list:()=>[sampleTrip],get:id=>id===sampleTrip.id?sampleTrip:id==='empty'?blankTrip:null,activeId:()=>sampleTrip.id},router:{current:null,resolve(){resolveCount++;},go(path){this.path=path;return true;}},fx:{refresh(){refreshCount++;}}};
const landing=new TripLibraryView(landingApp,{});
`);
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
function start(hash){context.location.hash=hash;replaces.length=0;run('App.prototype.start.call(landingApp)');return context.location.hash;}
const protectedKeys={trips_v1:'synthetic existing records',active_trip:'fiction / %','lastday_fiction / %':'2','expenses_fiction / %':'[{"amt":10,"cur":"CHF"}]','visited_fiction / %':'{"stop-one":true}',fx_cache:'saved table',last_route:'/trip/fiction%20%2F%20%25/spend'};
for(const [key,value]of Object.entries(protectedKeys))memory.set(key,value);
test('bare returning launch opens Your trips instead of saved active route',()=>{assert.equal(start(''),'#/trips');assert.deepEqual(replaces,['#/trips']);});
test('explicit root hash and empty hash alias open the same landing page',()=>{assert.equal(start('#/'),'#/trips');assert.equal(start('#'),'#/trips');});
test('explicit trip day, map, spending, converter and essentials links remain untouched',()=>{for(const route of ['day/2','map/2','spend','currency','essentials']){const hash='#/trip/fiction%20%2F%20%25/'+route;assert.equal(start(hash),hash);assert.equal(replaces.length,0);}});
test('landing startup resolves once and does not rewrite trip data or saved day',()=>{const n=run('resolveCount');start('#/trips');assert.equal(run('resolveCount'),n+1);assert.equal(run('refreshCount'),run('resolveCount'));assert.deepEqual(Object.fromEntries(memory),protectedKeys);});
test('explicit saved day wins over today when opening a trip',()=>{assert.equal(run('TripLibraryModel.day(landingApp,sampleTrip)'),2);assert.equal(run('TripLibraryModel.path(landingApp,sampleTrip)'),'/trip/fiction%20%2F%20%25/day/3');});
test('missing or out-of-range saved day falls back to current actual trip day',()=>{run('savedDay=null');assert.equal(run('TripLibraryModel.day(landingApp,sampleTrip)'),1);run('savedDay=99');assert.equal(run('TripLibraryModel.day(landingApp,sampleTrip)'),1);run('savedDay=2');});
test('empty trip safely opens its ordinary first-day editor state',()=>{assert.equal(run('TripLibraryModel.path(landingApp,blankTrip)'),'/trip/empty/day/1');});
test('the library renders a photo, real dates and a separate three-action bar',()=>{
 const html=run('landing.render()'),bar=run('landing.renderActionBar()');
 assert.match(html,/<h1>Your Trips<\/h1>/);assert.match(html,/Harbor &amp; ridge/);
 assert.match(html,/assets\/trip-covers\/default.webp/);assert.match(html,/Jan 30 – Feb 1, 2028/);
 assert.doesNotMatch(html,/sheet|menu-list|dashboard|expenses|visited|3 days/);
 assert.deepEqual([...bar.matchAll(/id="([^"]+)"/g)].map(match=>match[1]),['libraryNew','libraryImport','backupAll']);
});
test('cover art is a local destination hint and ambiguous names use the fallback',()=>{
 assert.equal(run("TripLibraryModel.cover({name:'Switzerland in spring'})"),'switzerland');
 assert.equal(run("TripLibraryModel.cover({country:'Österreich'})"),'austria');
 assert.equal(run("TripLibraryModel.cover({name:'Japan'})"),'japan');
 assert.equal(run("TripLibraryModel.cover({name:'Japan and Austria'})"),'default');
});
test('empty first install has no fake trip or disabled dead-end',()=>{
 const view=run('new TripLibraryView({...landingApp,store:{list:()=>[]}},{}).render()');
 assert.match(view,/Start with your itinerary/);assert.doesNotMatch(view,/data-trip=/);
 assert.match(run('landing.renderActionBar()'),/New trip.*Import.*Back up all data/);
});
test('trip activation uses exact saved-day route without changing stored content',()=>{run('landing.open(sampleTrip.id)');assert.equal(run('landingApp.router.path'),'/trip/fiction%20%2F%20%25/day/3');assert.deepEqual(Object.fromEntries(memory),protectedKeys);});
test('title switcher returns the full page, leaving navigation admission to Router',()=>{assert.equal(run('App.prototype.openTripSwitcher.call(landingApp)'),true);assert.equal(run('landingApp.router.path'),'/trips');});
test('one route table maps existing aliases and deep-link factories',()=>{run(`
class CompactConverterView extends View{};
class CompanionSpendingView extends View{};
class CompanionEssentialsView extends View{};
const defs=[];
const routeApp={store:{get:()=>null},router:{add(path,factory,level){defs.push({path,factory,level});return this;}}};
App.prototype._routes.call(routeApp);
`);assert.equal(run('new Set(defs.map(d=>d.path)).size'),13);
for(const [pattern,type] of [['/','TripLibraryView'],['/trips','TripLibraryView'],['/trip/:id/currency','CompactConverterView'],['/trip/:id/spend','CompanionSpendingView']]){
 assert.equal(run('defs.find(d=>d.path==='+JSON.stringify(pattern)+').factory({id:"sample"}).constructor.name'),type);
}
assert.equal(run('defs.find(d=>d.path.endsWith("/prep")).factory({id:"sample"}).params.section'),'prep');});
console.log(`${passed} trip library checks passed.`);
