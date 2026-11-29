const {fixtureSource}=require('./helpers/source.cjs');
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function setup({last=1,days=2}={}){
 const storage=new Map(),events=[];let fail=false;
 class View{constructor(app,params){this.app=app;this.params=params;}}
 const c=vm.createContext({View,Object,Array,Number,String,Map,Promise,Date,esc,cIcon:n=>'<svg>'+n+'</svg>',svg:n=>'<svg>'+n+'</svg>',
  tripPath:(id,tail)=>'/trip/'+encodeURIComponent(id)+'/'+tail,
  companionURL:value=>typeof value==='string'&&/^https?:\/\//i.test(value)?value:'',
  isoLocal:date=>date?date.toISOString().slice(0,10):'2027-08-10',
  Storage:{get:key=>storage.get(key)||null,set:(key,val)=>{if(fail)throw Error('No space');storage.set(key,val);events.push(['write',key,val]);}},
  AppData:{prepIds:s=>s},toast:text=>events.push(['toast',text])});
 for(const file of ['essentials.js','trip-utilities.js'])vm.runInContext(fixtureSource(file),c);
 vm.runInContext('globalThis.API={EssentialsModel,CompanionEssentialsView,openTripPreparation};',c);
 const trip={id:'fictional',name:'Harbor sample',days:Array.from({length:days},(_,i)=>({timeline:[{label:'Dock',_visitId:'dock'+i,bookLink:{label:'Boat tickets',url:'https://example.test/ticket'+i}}]})),
  hotels:[{name:'Harbor inn',nights:'2 nights',loc:'Old quay',url:'https://example.test/stay',unknown:true}],
  bookings:[{label:'Museum reservation',url:'https://example.test/booking'}],notes:'A light jacket',
  quickAccess:{notes:[{id:'1',title:'Weather',detail:'Bring water'}],bookings:[{id:'2',title:'Car rental',detail:'Desk opens early'}]},
  prep:[{title:'Documents',items:[{id:'passport',text:'Passport'},{text:'Unkeyed item'}]}],
  dayDate:i=>new Date(Date.UTC(2027,7,10+i))};
 const elements={},inputs=[{dataset:{tripPrep:'passport'},checked:false}],app={lastDay:()=>last,store:{get:()=>trip},router:{current:null},
  sheet(html){app.lastSheet=html;return {sheet:{dataset:{},querySelectorAll:()=>inputs},close(){},$:key=>elements[key]??={}};}};
 const view=new c.API.CompanionEssentialsView(app,{id:trip.id});app.router.current=view;
 return {api:c.API,view,trip,app,storage,inputs,events,elements,fail(){fail=true;}};
}
const plain=x=>JSON.parse(JSON.stringify(x));
function check(name,fn){fn();console.log('PASS '+name);}
check('selected day drives the featured ticket and respects the original record',()=>{
 const x=setup(),before=JSON.stringify(x.trip);
 const active={id:'active',name:'Day two ticket.pdf',stopId:'dock1'},other={id:'other',name:'Other',stopId:'dock0'};
 x.view.files=[other,active];const html=x.view.render();
 assert.match(html,/href="#\/trip\/fictional\/day\/2"/);
 assert.match(html,/Day 2 · Wed, Aug 11/);assert.match(html,/data-hub-file="active"/);
 assert.doesNotMatch(html,/data-hub-file="other"|Harbor sample|essentials-header/);
 assert.equal(JSON.stringify(x.trip),before);
});
check('falls back only to the selected day’s legitimate ticket link, or no hero',()=>{
 const x=setup(),html=x.view.render();assert.match(html,/https:\/\/example.test\/ticket1/);
 assert.doesNotMatch(html,/https:\/\/example.test\/ticket0/);
 x.trip.days[1].timeline[0].bookLink.url='javascript:bad()';assert.doesNotMatch(x.view.render(),/hub-feature|javascript:/);
});
check('saved records, visible pinned notes and a single Add action render safely',()=>{
 const x=setup();x.trip.bookings.push({label:'<img>',url:'data:text/html,test'});
 const html=x.view.render();assert.match(html,/Harbor inn.*Museum reservation.*Car rental/s);
 assert.match(html,/Weather.*Bring water.*Trip notes.*A light jacket/s);
 assert.equal((html.match(/id="hubAdd"/g)||[]).length,1);
 assert.doesNotMatch(html,/<img>|href="data:|Trip &amp; data|Appearance|Pre-departure/);
});
check('plain trips get an Add action without invented records or a fake ticket',()=>{
 const x=setup({days:0});x.trip.hotels=[];x.trip.bookings=[];x.trip.notes='';delete x.trip.quickAccess;
 const html=x.view.render();assert.match(html,/id="hubAdd"/);assert.doesNotMatch(html,/hub-feature|hub-note|hub-saved|Day [0-9]/);
});
check('trip-wide files remain saved but do not masquerade as a day ticket',()=>{
 const x=setup();x.view.files=[{id:'doc',name:'Insurance.pdf',stopId:'dock1',scope:'trip'}];
 const html=x.view.render();assert.match(html,/Insurance\.pdf/);assert.match(html,/https:\/\/example.test\/ticket1/);
 assert.doesNotMatch(html,/data-hub-file="doc"/);
});
check('Trip preparation reuses exact saved keys, updates progress and recovers from quota errors',()=>{
 const x=setup();x.storage.set('prep_fictional_passport','1');x.api.openTripPreparation(x.app,x.trip);
 assert.match(x.app.lastSheet,/Trip preparation.*1 of 1 checked/s);assert.match(x.app.lastSheet,/data-trip-prep="passport" checked/);
 x.inputs[0].onchange();assert.equal(x.storage.get('prep_fictional_passport'),'0');
 assert.equal(x.elements['#tripPrepProgress'].textContent,'0 of 1 checked');
 x.inputs[0].checked=true;x.fail();x.inputs[0].onchange();assert.equal(x.inputs[0].checked,false);
 assert.deepEqual(plain(x.events).at(-1),['toast','No space']);
});
