const {fixtureSource,moduleBody}=require('./helpers/source.cjs');
/* Synthetic map regression cases; no personal itinerary or service requests. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..'),results=[];
function setup(){
 const context=vm.createContext({console,URL,URLSearchParams,Date,Map,Set,Number,JSON,Math,Object,Array,String,RegExp,Error,setTimeout,clearTimeout,window:{},location:{href:'https://example.com/'},document:{documentElement:{setAttribute(){}}}});
 vm.runInContext(fixtureSource('legacy.js'),context);
 vm.runInContext(fixtureSource('itinerary-model.js'),context);
 vm.runInContext(moduleBody('dates.js')+'\n'+moduleBody('trip-presenters.js'),context);
 vm.runInContext("const AppMotion={reduced:()=>true};globalThis.Test={MapView,googleStopURL};",context);
 const trip={id:'map/test',name:'Synthetic map trip',start:new Date('2027-05-01T12:00:00'),end:new Date('2027-05-02T12:00:00'),dayDate(i){return new Date(2027,4,i+1);},days:[{title:'First day',timeline:[{label:'Arrival',lat:45,lon:12,area:'Harbour'},{label:'Desk',directionsUrl:'https://example.com/desk'},{label:'Lookout',lat:45,lon:12,area:'Harbour'}]},{title:'Later day',timeline:[{label:'Return',lat:45,lon:12},{label:'Station',lat:46,lon:11}]}]};
 const app={store:{get:()=>trip},lastDay:()=>1,setLastDay(id,n){this.savedDay=n;},clearLastDay(){throw Error('Whole trip must not clear current day');},notFound:()=>'<p>Not found</p>'};
 return{context,trip,app,view:n=>new context.Test.MapView(app,{id:trip.id,...(n==null?{}:{n:String(n)})})};
}
function test(name,fn){try{fn();results.push({name,status:'passed'});}catch(e){results.push({name,status:'failed',error:e.stack});}}
function plain(value){return JSON.parse(JSON.stringify(value));}
test('Partial day preserves missing occurrence and original pin numbers',()=>{const x=setup(),rows=x.view(1)._records();assert.deepEqual(plain(rows.map(r=>[r.index,r.number,!!r.point])),[[0,1,true],[1,2,false],[2,3,true]]);});
test('Day maps reset numbering and never combine different days',()=>{const x=setup(),rows=x.view(2)._records();assert.deepEqual(plain(rows.map(r=>[r.key,r.number])),[['1:0',1],['1:1',2]]);});
test('Map rendering never changes raw trip contents or IDs',()=>{const x=setup(),before=JSON.stringify(x.trip);x.view().render();x.view(1).render();assert.equal(JSON.stringify(x.trip),before);});
test('The unqualified Map route resumes the prior selected day',()=>{const x=setup(),view=x.view();assert.equal(view.focus,1);assert.equal(view.back,'/trip/map%2Ftest/day/2');});
test('Day map preserves the encoded route and selected day',()=>{const x=setup(),view=x.view(1);assert.equal(view.back,'/trip/map%2Ftest/day/1');assert.equal(x.app.savedDay,0);assert.match(view.render(),/data-day="1"/);});
test('Unmapped day still has all card activities and uses Google Maps search',()=>{const x=setup();x.trip.days[0].timeline.forEach(s=>{delete s.lat;delete s.lon;});const view=x.view(1),html=view.render();assert(!html.includes('id="mapEl"'));assert.match(html,/No saved stop locations for this day/);assert.equal(view.records.length,3);assert.equal(view.constructor.directions(view.records[1]),'https://www.google.com/maps/search/?api=1&query=Desk');});
test('Legacy numeric strings map without accepting null or out-of-range coordinates',()=>{const x=setup();x.trip.days[0].timeline=[{label:'Null',lat:null,lon:null},{label:'Text',lat:'45',lon:'12'},{label:'NaN',lat:NaN,lon:12},{label:'Outside',lat:100,lon:12},{label:'Origin',lat:0,lon:0}];assert.deepEqual(plain(x.view(1)._records().map(r=>!!r.point)),[false,true,false,false,true]);});
test('Empty trip retains map navigation and fallback without crashing',()=>{const x=setup();x.trip.days=[];const view=x.view(1),html=view.render();assert.equal(view._records().length,0);assert(!html.includes('id="mapEl"'));assert.match(html,/No stops for this day/);});
test('All days remain reachable including those with no coordinates',()=>{const x=setup();x.trip.days[1].timeline=[{label:'Indoors'}];assert.match(x.view(1).render(),/data-day="1"/);assert.match(x.view(2).render(),/No saved stop locations/);});
test('Marker names are escaped and unsafe saved links are never rendered',()=>{const x=setup();x.trip.days[0].timeline=[{label:'<script>alert(1)</script>',lat:45,lon:12,directionsUrl:'javascript:alert(1)'}];const view=x.view(1),html=view.render();assert(html.includes('&lt;script&gt;'));assert(!html.includes('<script>'));assert.match(view.constructor.directions(view.records[0]),/^https:\/\/www.google.com\/maps\/search\/\?api=1&query=45%2C12$/);assert.equal(view.constructor.directions({stop:{directionsUrl:'javascript:alert(1)'}}),'');});
test('Shared link prefers a saved Google Maps link and rejects lookalike URLs',()=>{
 const {googleStopURL}=setup().context.Test;
 const short='https://maps.app.goo.gl/abc123',fake='https://www.google.com.example.test/maps?q=a';
 assert.equal(googleStopURL({directionsUrl:short,lat:12,lon:34}),short);
 assert.equal(googleStopURL({directionsUrl:fake,lat:12,lon:34}),'https://www.google.com/maps/search/?api=1&query=12%2C34');
 assert.equal(googleStopURL({directionsUrl:'https://maps.apple.com/?daddr=46.2,6.1',label:'Generic'}),'https://www.google.com/maps/search/?api=1&query=46.2%2C6.1');
 assert.equal(new URL(googleStopURL({label:'Arrival'},{pinSource:'recognized',placeName:'Geneva Airport',point:[46,6]})).searchParams.get('query'),'Geneva Airport, Switzerland');
 assert.equal(new URL(googleStopURL({label:'Vineyard viewpoint'},{subarea:'Chexbres',country:'Switzerland'})).searchParams.get('query'),'Vineyard viewpoint, Chexbres, Switzerland');
});
test('Disposed or detached views cannot mount an asynchronously loaded map',()=>{const x=setup(),view=x.view(1);view.el={isConnected:true};view._mounted=true;x.app.router={current:view};assert.equal(view._alive(),true);view._mounted=false;assert.equal(view._alive(),false);view._mounted=true;view.el.isConnected=false;assert.equal(view._alive(),false);view.el.isConnected=true;x.app.router.current={};assert.equal(view._alive(),false);});
test('Coordinate schematic retains coincident occurrences without invented positions',()=>{const x=setup(),rows=x.view(1)._records(),before=JSON.stringify(rows),points=x.context.Test.MapView.schematic(rows);assert.equal(points.length,1);assert.deepEqual(plain(points[0].records.map(r=>r.number)),[1,3]);assert.equal(JSON.stringify(rows),before);});
test('Schematic keeps north above south and east right of west at regional scale',()=>{const x=setup(),records=[{point:[45,10],number:1},{point:[46,11],number:2}],points=x.context.Test.MapView.schematic(records);assert(points[1].x>points[0].x);assert(points[1].y<points[0].y);});
test('Schematic unwraps the dateline instead of stretching adjacent stops across the world',()=>{const x=setup(),points=x.context.Test.MapView.schematic([{point:[0,179]},{point:[0,-179]},{point:[1,178]}]);assert(points[1].x>points[0].x);assert(points[0].x>points[2].x);assert(Math.abs((points[1].x-points[0].x)/(points[0].x-points[2].x)-2)<1e-9);});
test('Distant and polar coordinates remain finite and fitted at narrow/desktop sizes',()=>{const x=setup();for(const [width,height]of[[220,120],[360,250],[700,500]]){const points=x.context.Test.MapView.schematic([{point:[-90,-170]},{point:[90,170]},{point:[0,0]}],width,height);for(const point of points){assert(Number.isFinite(point.x)&&Number.isFinite(point.y));assert(point.x>=31.99&&point.x<=width-31.99);assert(point.y>=31.99&&point.y<=height-31.99);}}});
test('Single saved coordinate is centered; absent coordinates create no points',()=>{const x=setup();assert.equal(x.context.Test.MapView.schematic([{point:null}]).length,0);const [point]=x.context.Test.MapView.schematic([{point:[0,0]}],320,220);assert.equal(point.x,160);assert.equal(point.y,110);});
test('The schematic groups coincident stops and does not bridge missing coordinates',()=>{
 const x=setup(),view=x.view(1),html=view.render();assert.match(html,/1 · 3/);assert.deepEqual(plain(view.legs),[]);
 assert.match(html,/Saved stop positions/);
});
test('Only consecutive known, distinct stops form a preview segment',()=>{
 const x=setup();x.trip.days[0].timeline.push({label:'Next',lat:46,lon:14});
 const view=x.view(1),html=view.render();assert.deepEqual(plain(view.legs),[[view.groups[0].key,view.groups[1].key]]);
 assert.match(html,/Stop order · not roads/);
});
test('Tapping a selected group cycles among its occurrences without skipping chronological arrow indexes',()=>{
 const x=setup(),view=x.view(1);view.render();view._select=index=>{view.selected=index;};
 view._chooseGroup(view.groups[0]);assert.equal(view.selected,2);
 view._chooseGroup(view.groups[0]);assert.equal(view.selected,0);
});
test('A day center provides map context without making up a stop pin',()=>{
 const x=setup();x.trip.days[0].timeline=[{label:'Unpinned stop'}];Object.assign(x.trip.days[0],{lat:45,lon:11});
 const view=x.view(1);assert.match(view.render(),/id="mapEl"/);assert.deepEqual(plain(view.center),[45,11]);assert.equal(view.groups.length,0);
});
test('A day without saved coordinates or a center does not request a map',()=>{
 const x=setup(),view=x.view(1);let requested=0;x.context.navigator={onLine:true};view.el={querySelector:()=>null};x.app.loadLeaflet=()=>{requested++;};
 view._loadMap();assert.equal(requested,0);
});
const report={suite:'Map view model regression tests',passed:results.filter(x=>x.status==='passed').length,failed:results.filter(x=>x.status==='failed').length,results};console.log(JSON.stringify(report,null,2));if(report.failed)process.exitCode=1;
