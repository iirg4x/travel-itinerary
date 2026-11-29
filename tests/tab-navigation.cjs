const {fixtureSource}=require('./helpers/source.cjs');
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fixtureSource(name);
function setup({days=3,last=1,id='sample'}={}){
 class App{};App.prototype.start=function(){};
 const context={App,Map,Object,Number,Promise,Math,encodeURIComponent,esc:String,svg:x=>'<svg>'+x+'</svg>',cIcon:x=>'<svg>'+x+'</svg>',tripPath:(id,tail)=>'/trip/'+encodeURIComponent(id)+'/'+tail};vm.createContext(context);
 const c=read('companion.js'),s=read('spending.js');
 vm.runInContext(c.slice(c.indexOf('App.prototype.tabItems=function'),c.indexOf('App.prototype.openDayInformation=function')),context);
 vm.runInContext(s.slice(s.indexOf('App.prototype.resetSpendingOverview=function'),s.indexOf('class CompanionSpendingView extends View')),context);
 vm.runInContext(read('tab-navigation.js')+';globalThis.navigation=TabNavigation;',context);
 const app=new App(),trip={id,days:Array.from({length:days},()=>({timeline:[]}))},calls=[];
 app.store={get:key=>key===id?trip:null,activeId:()=>id};app.lastDay=()=>last;app._spendingStates=new Map();
 app.router={current:{tab:'trip',params:{id}},admitNavigation:()=>{calls.push('admit');return true;},go:(path,opts)=>{calls.push({path,opts});return true;}};
 return {app,trip,calls,nav:context.navigation,id};
}
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
const plain=value=>JSON.parse(JSON.stringify(value));
test('four stable destinations retain Converter and share remembered day',()=>{const x=setup({last:2}),items=plain(x.app.tabItems(x.id));assert.deepEqual(items.map(x=>x.key),['trip','map','spend','convert']);assert.equal(items[0].path,'/trip/sample/day/3');assert.equal(items[1].path,'/trip/sample/map/3');assert.equal(items[3].label,'Converter');assert.doesNotMatch(x.app._tabs(x.id,'trip'),/Essentials/);});
test('invalid day and empty itinerary have coherent Map routes',()=>{for(const last of [null,-1,9,NaN,'2']){const x=setup({last});assert.equal(x.app.tabItems(x.id)[1].path,'/trip/sample/map/1');}const x=setup({days:0});assert.equal(x.app.tabItems(x.id)[1].path,'/trip/sample/map');});
test('encoded IDs survive every tab link and only Map is active',()=>{const x=setup({id:'coast/50%'});for(const item of x.app.tabItems(x.id))assert(item.path.startsWith('/trip/coast%2F50%25/'));const html=x.app._tabs(x.id,'map');assert.equal((html.match(/aria-current="page"/g)||[]).length,1);assert.match(html,/class="tab active" data-tab="map"/);});
test('slide directions follow order, not hash names or distance',()=>{const x=setup(),v=tab=>({tab,params:{id:x.id}});assert.equal(x.nav.direction(v('trip'),v('convert')),1);assert.equal(x.nav.direction(v('spend'),v('map')),-1);assert.equal(x.nav.direction(v('convert'),{params:{id:x.id}}),0);assert.equal(x.nav.direction(v('map'),v('map')),0);assert.equal(x.nav.direction(v('prep'),v('map')),1);assert.equal(x.nav.direction(v('trip'),{tab:'map',params:{id:'other'}}),0);});
test('declined dirty-sheet navigation changes no route or Spending state',()=>{const x=setup(),state={panel:'activity',period:'month',search:'sample'};x.app._spendingStates.set(x.id,state);x.app.router.current.tab='spend';x.app.router.admitNavigation=()=>false;assert.equal(x.nav.activate(x.app,'spend'),false);assert.deepEqual(state,{panel:'activity',period:'month',search:'sample'});assert.equal(x.calls.length,0);});
test('admitted Spending reselect returns overview while retaining period',()=>{const x=setup(),state={panel:'activity',period:'2027-08',category:'food',search:'sample',filters:true};x.app._spendingStates.set(x.id,state);x.app.router.current.tab='spend';assert.equal(x.nav.activate(x.app,'spend'),true);assert.equal(x.calls[0],'admit');assert.equal(state.panel,'overview');assert.equal(state.period,'2027-08');assert.equal(state.category,'all');assert.equal(state.search,'');assert.equal(x.calls[1].path,'/trip/sample/spend');assert.equal(x.calls[1].opts.tabReselect,true);assert.equal(x.calls[1].opts.admitted,true);});
test('clean overview reselect does not replay a transition',()=>{const x=setup();x.app.router.current.tab='spend';x.app._spendingStates.set(x.id,{panel:'overview',period:'all',activityPeriod:'all',category:'all',search:'',filters:false});x.nav.activate(x.app,'spend');assert.deepEqual(x.calls,['admit']);});
test('Spending reselect closes a clean sheet through the admitted router',()=>{const x=setup();x.app.router.current.tab='spend';x.app._activeSheet={};x.app._spendingStates.set(x.id,{panel:'overview',activityPeriod:'all',category:'all'});x.nav.activate(x.app,'spend');assert.equal(x.calls[1].path,'/trip/sample/spend');assert.equal(x.calls[1].opts.admitted,true);});
test('Map reselection does not replace Whole trip with remembered day',()=>{const x=setup();x.app.router.current={tab:'map',params:{id:x.id},focus:null};x.nav.activate(x.app,'map');assert.deepEqual(x.calls,['admit']);});
test('entering Spending from another tab preserves its navigation until reselected',()=>{const x=setup(),state={panel:'activity'};x.app._spendingStates.set(x.id,state);x.nav.activate(x.app,'spend');assert.equal(state.panel,'activity');assert.equal(x.calls[1].path,'/trip/sample/spend');assert.equal(x.calls[1].opts.tabReselect,false);});
test('Converter remains canonical and does not mutate Spending or trip storage',()=>{const x=setup(),before=JSON.stringify(x.trip),state={panel:'activity'};x.app._spendingStates.set(x.id,state);x.nav.activate(x.app,'convert');assert.equal(x.calls[1].path,'/trip/sample/currency');assert.equal(JSON.stringify(x.trip),before);assert.equal(state.panel,'activity');});
test('invalid destination never requests confirmation or navigation',()=>{const x=setup();assert.equal(x.nav.activate(x.app,'unknown'),false);assert.deepEqual(x.calls,[]);});
test('full library windows push into trips and pop back without a fade',()=>{const x=setup(),library={tab:null,params:{},level:0},trip={tab:'trip',params:{id:x.id},level:1};assert.equal(x.nav.windowDirection(library,trip),1);assert.equal(x.nav.windowDirection(trip,library),-1);});
test('day and map window direction follows actual day sequence',()=>{const x=setup(),v=(tab,n)=>({tab,level:1,params:{id:x.id,n:String(n)}});assert.equal(x.nav.windowDirection(v('trip',1),v('trip',3)),1);assert.equal(x.nav.windowDirection(v('map',3),v('map',1)),-1);assert.equal(x.nav.windowDirection(v('map',1),v('map',0)),-1);});
test('secondary windows push and return by depth',()=>{const x=setup(),a={tab:'trip',level:1,params:{id:x.id}},b={tab:'trip',level:2,params:{id:x.id}};assert.equal(x.nav.windowDirection(a,b),1);assert.equal(x.nav.windowDirection(b,a),-1);});
console.log(passed+' tab navigation checks passed.');
