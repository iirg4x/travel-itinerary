const {fixtureSource}=require('./helpers/source.cjs');
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fixtureSource('essentials.js');
const companion=fixtureSource('companion.js');
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function setup({last=1,today='2027-08-10',days=2}={}){
 const data=new Map(),writes=[],calls=[];let fail=false;
 class View{constructor(app,params){this.app=app;this.params=params;}}
 const context={queueMicrotask:fn=>fn(),document:{documentElement:{getAttribute:()=>'dark'}},View,Object,Array,Number,String,Map,Promise,Date,esc:escape,cIcon:name=>'<svg class="ic">'+name+'</svg>',svg:name=>'<svg class="ic">'+name+'</svg>',companionRange:()=> '10–11 Aug 2027',companionURL:value=>/^https?:\/\//i.test(value||'')?value:'',Storage:{get:key=>data.get(key)||null,getJSON:(key,fallback)=>{try{return JSON.parse(data.get(key))??fallback}catch{return fallback}},set:(key,value)=>{if(fail)throw Error('Storage full');writes.push([key,value]);data.set(key,value);}},isoLocal:date=>date?date.toISOString().slice(0,10):today,window:{},AppMotion:{reveal:(...args)=>calls.push(['reveal',...args])},toast:value=>calls.push(['toast',value])};
 vm.createContext(context);vm.runInContext(source+';globalThis.api={EssentialsModel,CompanionEssentialsView};',context);
 const trip={id:'fictional/coast',name:'Harbor sample',days:Array.from({length:days},(_,i)=>({title:'Sample day '+i,checklist:['Water','Tickets']})),hotels:[{name:'Harbor inn',nights:'2 nights',loc:'Old quay',url:'https://example.com/stay',unknown:{retain:true}}],bookings:[{label:'Museum reservation',url:'https://example.com/booking'}],notes:'Bring a light jacket.',prep:[{title:'Documents',items:[{id:'passport',text:'Passport',hint:'Keep accessible'},{id:0,text:'Travel details'},{text:'Unkeyed legacy item'}]}],dayDate:index=>new Date(Date.UTC(2027,7,10+index))};
 const app={lastDay:()=>last,store:{get:id=>id===trip.id?trip:null},router:{current:null},openTripSwitcher:()=>calls.push(['trips']),openSavedTickets:()=>calls.push(['tickets']),openTripMenu:t=>calls.push(['edit',t]),exportTrip:t=>calls.push(['export',t]),exportBackup:()=>calls.push(['backup']),openRestore:()=>calls.push(['restore']),toggleTheme:()=>calls.push(['theme']),openDayInformation:(t,i)=>{calls.push(['day',t,i]);return {closed:Promise.resolve()};}};
 const view=new context.api.CompanionEssentialsView(app,{id:trip.id});app.router.current=view;
 return {context,model:context.api.EssentialsModel,trip,app,view,data,writes,calls,fail:()=>{fail=true;}};
}
const plain=value=>JSON.parse(JSON.stringify(value));let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
test('explicit shared day wins over today and rendering writes nothing',()=>{const x=setup();assert.equal(x.view.idx,1);const before=JSON.stringify(x.trip);x.view.render();assert.equal(JSON.stringify(x.trip),before);assert.deepEqual(x.writes,[]);assert.equal(x.view.tab,'essentials');assert.equal(x.view.showBack,false);});
test('invalid or absent day falls back to actual today then first day',()=>{for(const last of [null,-1,100,'1',NaN]){const x=setup({last,today:'2027-08-11'});assert.equal(x.view.idx,1);}assert.equal(setup({last:null,today:'2027-08-30'}).view.idx,0);});
function panel(x,method){
 const elements={},inputs=[{dataset:{essentialPrep:'passport'},checked:false},{dataset:{essentialPrep:'0'},checked:false}];
 let body,title;
 x.view.panel=(name,html)=>{
   title=name;body=html;
   return {sheet:{dataset:{},querySelectorAll:()=>inputs}, close(){},
      $:key=>elements[key]??=(key==='#essentialsPrepProgress'?{textContent:''}:{})};
 };
 const content=x.view[method]();
 return {body,title,content,inputs,elements};
}
test('empty itinerary has no invented day but retains all utility launchers',()=>{
 const x=setup({days:0}),html=x.view.render();assert.equal(x.view.idx,null);assert(!html.includes('id="essentialsDay"'));
 for(const id of ['essentialsTickets','essentialsPrep','essentialsData','essentialsTheme'])assert(html.includes('id="'+id+'"'));
});
test('legacy stays and bookings project without changing unknown source data',()=>{const x=setup(),before=JSON.stringify(x.trip);assert.deepEqual(plain(x.model.records(x.trip.hotels,'stay')),[{label:'Harbor inn',meta:'2 nights · Old quay',url:'https://example.com/stay'}]);assert.match(panel(x,'openTripData').body,/Harbor inn.*Museum reservation/);assert.equal(JSON.stringify(x.trip),before);assert(x.trip.hotels[0].unknown.retain);});
test('unsafe external protocols are not rendered as actions and labels escape markup',()=>{const x=setup();x.trip.hotels=[{name:'<img src=x onerror=bad()>',url:'javascript:bad()'}];x.trip.bookings=[{label:'Plain booking',url:'data:text/html,bad'}];const {body}=panel(x,'openTripData');assert(!body.includes('href="javascript:'));assert(!body.includes('href="data:'));assert(!body.includes('<img'));assert(body.includes('&lt;img'));assert(body.includes('Plain booking'));});
test('string notes render once and unsupported structured notes remain untouched',()=>{const x=setup();assert.equal((panel(x,'openTripData').body.match(/Bring a light jacket\./g)||[]).length,1);x.trip.notes={privateSource:'unchanged'};assert(!panel(x,'openTripData').body.includes('[object Object]'));assert.deepEqual(x.trip.notes,{privateSource:'unchanged'});});
test('existing prep keys and numeric IDs retain their exact checked state',()=>{const x=setup();x.data.set('prep_'+x.trip.id+'_passport','1');x.data.set('prep_'+x.trip.id+'_0','0');const {body,title}=panel(x,'openPreparation');assert.equal(title,'Pre-departure checklist');assert.match(body,/data-essential-prep="passport" checked/);assert.match(body,/data-essential-prep="0" >/);assert(body.includes('1 of 2 checked'));assert(body.includes('Unkeyed legacy item'));assert.deepEqual(x.writes,[]);});
test('legacy prep route opens the same checklist sheet',()=>{const x=setup();x.view.params.section='prep';let opened=0;x.view.openPreparation=()=>opened++;mount(x);assert.equal(opened,1);});
test('Day information preview keeps only the selected date and original day data',()=>{const x=setup();x.data.set('chk_'+x.trip.id+'_1','[1]');assert.equal(x.view.daySummary(),'Wed, Aug 11');assert.deepEqual(x.writes,[]);});
test('empty trip-wide data is not described by an extra paragraph or sample content',()=>{const x=setup();x.trip.hotels=[];x.trip.bookings=[];x.trip.notes='';x.trip.prep=[];assert(!panel(x,'openTripData').body.includes('No trip-wide accommodation'));assert(panel(x,'openPreparation').body.includes('No pre-departure list was included.'));assert(!x.view.render().includes('Harbor inn'));});
test('day, utilities and appearance render as three distinct surfaces',()=>{const x=setup(),html=x.view.render();assert.match(html,/essentials-group essentials-day/);assert.doesNotMatch(html,/Harbor sample|essentials-header/);assert.match(html,/essentials-group essentials-utilities.*essentialsTickets.*essentialsPrep.*essentialsData/);assert.match(html,/essentials-group essentials-settings.*Appearance.*Dark/);});
function mount(x){const elements={};for(const id of ['essentialsDay','essentialsTickets','essentialsPrep','essentialsData','essentialsTheme'])elements['#'+id]={};x.view.el={querySelector:key=>elements[key]};x.view.mount();return elements;}
test('prep toggle changes only its legacy key and reports saved completion',()=>{const x=setup(),{inputs,elements}=panel(x,'openPreparation');x.data.set('expenses_'+x.trip.id,'[{"id":"retain"}]');inputs[0].checked=true;inputs[0].onchange();assert.deepEqual(x.writes,[['prep_'+x.trip.id+'_passport','1']]);assert.equal(x.data.get('expenses_'+x.trip.id),'[{"id":"retain"}]');assert.equal(elements['#essentialsPrepProgress'].textContent,'1 of 2 checked');});
test('failed prep save restores the checkbox and reports the failure',()=>{const x=setup(),{inputs}=panel(x,'openPreparation');x.fail();inputs[0].checked=true;inputs[0].onchange();assert.equal(inputs[0].checked,false);assert.deepEqual(x.writes,[]);assert.deepEqual(x.calls,[['toast','Storage full']]);});
test('export, backup, restore and editor stay available from the Trip & data sheet',()=>{const x=setup(),{elements,title}=panel(x,'openTripData');assert.equal(title,'Trip & data');for(const id of ['essentialsEdit','essentialsExport','essentialsBackup','essentialsRestore'])elements['#'+id].onclick();assert.deepEqual(x.calls.map(x=>x[0]),['edit','export','backup','restore']);assert.equal(x.calls[0][1],x.trip);assert.equal(x.calls[1][1],x.trip);assert.deepEqual(x.writes,[]);});
test('missing trip uses the existing not-found surface',()=>{const x=setup();x.app.notFound=()=>'<p>Not found</p>';const view=new x.context.api.CompanionEssentialsView(x.app,{id:'missing'});assert.equal(view.render(),'<p>Not found</p>');});
test('legacy Essentials entry routes to the encoded standalone destination',()=>{class App{};const context={App,tripPath:(id,tail)=>'/trip/'+encodeURIComponent(id)+'/'+tail};vm.createContext(context);vm.runInContext(companion.slice(companion.indexOf('App.prototype.openEssentials=function'),companion.indexOf('App.prototype.openDayInformation=function')),context);const app=new App(),calls=[];app.router={go:path=>calls.push(path)};app.openEssentials({id:'coast/50%'},1);assert.deepEqual(calls,['/trip/coast%2F50%25/essentials']);app.openEssentials(null);assert.equal(calls.length,1);});
console.log(passed+' essentials checks passed.');
