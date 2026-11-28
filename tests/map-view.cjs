/* Synthetic map regression cases; no personal itinerary or service requests. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..'),results=[];
function setup(){
 const context=vm.createContext({console,URL,Date,Map,Set,Number,JSON,Math,Object,Array,String,RegExp,Error,setTimeout,clearTimeout,window:{},document:{documentElement:{setAttribute(){}}}});
 vm.runInContext(fs.readFileSync(path.join(root,'assets/legacy.js'),'utf8'),context);
 vm.runInContext(fs.readFileSync(path.join(root,'assets/itinerary-model.js'),'utf8'),context);
 vm.runInContext("function tripPath(id,tail){return '/trip/'+encodeURIComponent(id)+'/'+tail;}function companionURL(v){try{const u=new URL(v);return /^https?:$/.test(u.protocol)?u.href:'';}catch(e){return '';}}function cIcon(){return '';}globalThis.Test={MapView};",context);
 const trip={id:'map/test',name:'Synthetic map trip',days:[{title:'First day',timeline:[{label:'Arrival',lat:45,lon:12,area:'Harbour'},{label:'Desk',directionsUrl:'https://example.com/desk'},{label:'Lookout',lat:45,lon:12,area:'Harbour'}]},{title:'Later day',timeline:[{label:'Return',lat:45,lon:12},{label:'Station',lat:46,lon:11}]}]};
 const app={store:{get:()=>trip},lastDay:()=>1,setLastDay(id,n){this.savedDay=n;},clearLastDay(){throw Error('Whole trip must not clear current day');},notFound:()=>'<p>Not found</p>'};
 return{context,trip,app,view:n=>new context.Test.MapView(app,{id:trip.id,...(n==null?{}:{n:String(n)})})};
}
function test(name,fn){try{fn();results.push({name,status:'passed'});}catch(e){results.push({name,status:'failed',error:e.stack});}}
function plain(value){return JSON.parse(JSON.stringify(value));}
test('Partial day preserves missing occurrence and original pin numbers',()=>{const x=setup(),rows=x.view(1)._records();assert.deepEqual(plain(rows.map(r=>[r.index,r.number,!!r.point])),[[0,1,true],[1,2,false],[2,3,true]]);});
test('Identical coordinates and later-day repeat remain separate occurrences',()=>{const x=setup(),rows=x.view()._records();assert.equal(rows.length,5);assert.deepEqual(plain(rows.map(r=>r.key)),['0:0','0:1','0:2','1:0','1:1']);assert.deepEqual(plain(rows.map(r=>r.number)),[1,2,3,4,5]);});
test('Map rendering never changes raw trip contents or IDs',()=>{const x=setup(),before=JSON.stringify(x.trip);x.view().render();x.view(1).render();assert.equal(JSON.stringify(x.trip),before);});
test('Whole-trip route returns to previous selected day without clearing it',()=>{const x=setup(),view=x.view();assert.equal(view.back,'/trip/map%2Ftest/day/2');assert.equal(x.app.savedDay,undefined);});
test('Day map preserves existing encoded route and selected-day state',()=>{const x=setup(),view=x.view(1);assert.equal(view.back,'/trip/map%2Ftest/day/1');assert.equal(x.app.savedDay,0);assert.match(view.render(),/#\/trip\/map%2Ftest\/map\/2/);});
test('Unmapped day renders all details and directions without an invented center',()=>{const x=setup();x.trip.days[0].timeline.forEach(s=>{delete s.lat;delete s.lon;});const html=x.view(1).render();assert(!html.includes('id="mapEl"'));assert.equal((html.match(/data-map-row=/g)||[]).length,3);assert.match(html,/https:\/\/example.com\/desk/);assert.match(html,/No saved stop locations for this day/);assert(!html.includes('46.8'));});
test('Invalid, null and out-of-range coordinates are not mapped',()=>{const x=setup();x.trip.days[0].timeline=[{label:'Null',lat:null,lon:null},{label:'Text',lat:'45',lon:'12'},{label:'NaN',lat:NaN,lon:12},{label:'Outside',lat:100,lon:12},{label:'Origin',lat:0,lon:0}];assert.deepEqual(plain(x.view(1)._records().map(r=>!!r.point)),[false,false,false,false,true]);});
test('Empty trip retains map navigation and fallback without crashing',()=>{const x=setup();x.trip.days=[];const view=x.view(1),html=view.render();assert.equal(view._records().length,0);assert(!html.includes('id="mapEl"'));assert.match(html,/No stops for this day/);});
test('All days remain reachable including those with no coordinates',()=>{const x=setup();x.trip.days[1].timeline=[{label:'Indoors'}];const html=x.view(1).render();assert.match(html,/Day 2<\/a>/);assert.match(html,/Whole trip<\/a>/);});
test('Stop and area text is escaped and unsafe saved links are not rendered',()=>{const x=setup();x.trip.days[0].timeline=[{label:'<script>alert(1)</script>',area:'<b>Unsafe</b>',directionsUrl:'javascript:alert(1)'}];const html=x.view(1).render();assert(html.includes('&lt;script&gt;'));assert(!html.includes('<script>'));assert(!html.includes('href="javascript:'));});
test('Disposed or detached views cannot mount an asynchronously loaded map',()=>{const x=setup(),view=x.view(1);view.el={isConnected:true};view._mounted=true;x.app.router={current:view};assert.equal(view._alive(),true);view._mounted=false;assert.equal(view._alive(),false);view._mounted=true;view.el.isConnected=false;assert.equal(view._alive(),false);view.el.isConnected=true;x.app.router.current={};assert.equal(view._alive(),false);});
const report={suite:'Map view model regression tests',passed:results.filter(x=>x.status==='passed').length,failed:results.filter(x=>x.status==='failed').length,results};console.log(JSON.stringify(report,null,2));if(report.failed)process.exitCode=1;
