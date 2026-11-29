const {fixtureSource}=require('./helpers/source.cjs');
/* Synthetic security boundary checks. Never load personal itineraries. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const DaySharing=require(path.join(root,'assets/day-sharing.js')).default;
const source=fixtureSource('day-sharing.js');
const results=[];
async function test(name,fn){try{await fn();results.push({name,status:'passed'});}catch(error){results.push({name,status:'failed',message:error.stack});}}
const canonical=(lat,lon)=>'https://www.google.com/maps/search/?api=1&query='+lat+','+lon;
const makeTrip=()=>({id:'synthetic-share',name:'PRIVATE_TRIP_NAME',startDate:'2028-02-28',endDate:'2028-03-01',days:[{title:'PRIVATE_DAY_TITLE',date:'2028-02-29',timeline:[{label:'East garden',time:'09:10',lat:10.5,lon:20.25},{label:'Harbor walk',time:'10:30–11:15',directionsUrl:'https://maps.apple.com/?daddr=11.5,21.25&booking=PRIVATE_URL_TOKEN#PRIVATE_FRAGMENT'}]}]});
function deepFreeze(value){Object.freeze(value);Object.values(value).forEach(child=>{if(child&&typeof child==='object'&&!Object.isFrozen(child))deepFreeze(child);});return value;}
function browser(share){
 const state={html:'',copied:[],native:[],downloads:[],blobs:[],revoked:[],timers:[],fetches:0,toasts:[],focus:[],closed:false};
 function App(){}
 App.prototype.copyText=async text=>{state.copied.push(text);};
 let ui;
 App.prototype.sheet=html=>{
  state.html=html;const nodes={};for(const [,id]of html.matchAll(/id="([^"]+)"/g))nodes['#'+id]={disabled:false,hidden:true,textContent:''};
  ui={sheet:{dataset:{}},$:selector=>nodes[selector],isCurrent:()=>!state.closed,close:()=>{state.closed=true;},focus:target=>state.focus.push(target),nodes};return ui;
 };
 class LocalURL extends URL{}
 LocalURL.createObjectURL=blob=>{state.blobs.push(blob);return 'blob:synthetic-'+state.blobs.length;};
 LocalURL.revokeObjectURL=url=>state.revoked.push(url);
 const document={body:{appendChild(){}},createElement:()=>({click(){state.downloads.push({href:this.href,name:this.download});},remove(){}})};
 const navigator={};if(share)navigator.share=async payload=>{state.native.push(payload);return share(payload);};
 const context=vm.createContext({App,navigator,document,URL:LocalURL,Blob,Date,console,toast:text=>state.toasts.push(text),cIcon:()=>'<svg aria-hidden="true"></svg>',esc:text=>String(text).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'),setTimeout:fn=>{state.timers.push(fn);return state.timers.length;},fetch:()=>{state.fetches++;throw Error('No network permitted');}});
 vm.runInContext(source,context);const app=new context.App();
 return {state,app,get ui(){return ui;}};
}
(async()=>{
 await test('Whitelisted snapshot preserves chronology and canonical coordinate directions',()=>{
  const snapshot=DaySharing.snapshot(makeTrip(),0);
  assert.equal(snapshot.heading,'Day 1 · 2028-02-29');assert.deepEqual(snapshot.stops,[{name:'East garden',time:'09:10',directions:canonical(10.5,20.25)},{name:'Harbor walk',time:'10:30–11:15',directions:canonical(11.5,21.25)}]);assert.equal(snapshot.filename,'itinerary-day-2028-02-29.txt');
 });
 await test('Private sentinels in all excluded fields never enter share content',()=>{
  const trip=makeTrip();Object.assign(trip,{notes:'PRIVATE_NOTES',expenses:[{note:'PRIVATE_EXPENSE',amt:9876}],attachments:[{id:'PRIVATE_FILE'}],unknown:{secret:'PRIVATE_UNKNOWN'}});
  const day=trip.days[0];Object.assign(day,{note:'PRIVATE_DAY_NOTE',checklist:['PRIVATE_CHECKLIST'],routeMapUrl:'https://example.test/?private=PRIVATE_ROUTE'});
  Object.assign(day.timeline[0],{_visitId:'PRIVATE_STOP_ID',id:'PRIVATE_ID',note:'PRIVATE_STOP_NOTE',stopInfo:{parking:'PRIVATE_PARKING',tip:'PRIVATE_TIP'},bookLink:{url:'https://example.test/?ref=PRIVATE_BOOKING',label:'PRIVATE_BOOKING_LABEL'},attachmentIds:['PRIVATE_REF'],metadata:{value:'PRIVATE_METADATA'}});
  const serialized=JSON.stringify(DaySharing.snapshot(trip,0));assert(!serialized.includes('PRIVATE_'));
 });
 await test('Excluded fields are never read or spread',()=>{
  const trip=makeTrip();for(const owner of [trip,trip.days[0],trip.days[0].timeline[0]])for(const key of ['notes','bookLink','attachments','expense','unknown'])Object.defineProperty(owner,key,{get(){throw Error('Private field read: '+key);},enumerable:true});
  assert.equal(DaySharing.snapshot(trip,0).stops.length,2);
 });
 await test('Source remains frozen and output is deeply immutable',()=>{
  const trip=deepFreeze(makeTrip()),before=JSON.stringify(trip),snapshot=DaySharing.snapshot(trip,0);
  assert.equal(JSON.stringify(trip),before);assert(Object.isFrozen(snapshot));assert(Object.isFrozen(snapshot.stops));assert(snapshot.stops.every(Object.isFrozen));
 });
 await test('Saved numeric coordinates take precedence over URLs without exposing URL content',()=>{
  assert.equal(DaySharing.directions({lat:1,lon:2,directionsUrl:'https://evil.test/?token=SECRET'}),canonical(1,2));
  assert.equal(DaySharing.directions({lat:'1',lon:'2'}),'');
 });
 await test('Recognized Google search and directions coordinate inputs are rebuilt',()=>{
  const links=['https://google.com/maps?q=1.5,2.5&token=SECRET#SECRET','https://maps.google.com/?q=1.5,2.5','http://www.google.com/maps/search/?api=1&query=1.5%2C2.5&redirect=https://evil.test','https://www.google.com/maps/search/1.5%2C2.5','https://www.google.com/maps/dir/?api=1&destination=1.5,2.5&origin=SECRET'];
  links.forEach(directionsUrl=>assert.equal(DaySharing.directions({directionsUrl}),canonical(1.5,2.5),directionsUrl));
 });
 await test('Recognized Apple coordinate links strip labels, fragments and all other parameters',()=>{
  for(const suffix of ['?daddr=1.5,2.5&saddr=SECRET','?q=1.5,2.5&secret=SECRET','?ll=1.5,2.5&q=SECRET#SECRET'])assert.equal(DaySharing.directions({mapUrl:'https://maps.apple.com/'+suffix}),canonical(1.5,2.5));
  assert.equal(DaySharing.directions({mapUrl:'https://maps.apple.com/?daddr=PRIVATE_ADDRESS&ll=1.5,2.5'}),'');
 });
 await test('Spoofed hosts, credentials, nonstandard ports and unknown schemes are omitted',()=>{
  const urls=['https://google.com.evil.test/maps?q=1,2','https://maps.apple.com.evil.test/?daddr=1,2','https://secret:password@www.google.com/maps?q=1,2','https://www.google.com:444/maps?q=1,2','javascript:alert(1)','data:text/html,SECRET','file:///PRIVATE','//www.google.com/maps?q=1,2'];
  urls.forEach(directionsUrl=>assert.equal(DaySharing.directions({directionsUrl}),'',directionsUrl));
 });
 await test('Shortlinks, arbitrary map queries and viewport centres are not guessed',()=>{
  const urls=['https://maps.app.goo.gl/SECRET','https://goo.gl/maps/SECRET','https://www.google.com/maps?q=PRIVATE_BOOKING','https://www.google.com/maps/dir/?destination=https://evil.test/?SECRET','https://www.google.com/maps/place/SECRET/@1,2,13z','https://www.google.com/maps/search/1,2/SECRET'];
  urls.forEach(directionsUrl=>assert.equal(DaySharing.directions({directionsUrl}),'',directionsUrl));
 });
 await test('Out-of-range, nonfinite and malformed coordinate pairs are omitted',()=>{
  for(const [lat,lon]of [[91,2],[1,-181],[NaN,2],[1,Infinity]])assert.equal(DaySharing.directions({lat,lon}),'');
  for(const coordinate of ['91,2','1,-181','NaN,2','1,Infinity','1,2 SECRET','1,2,3','1e2,2','1,2&secret=1'])assert.equal(DaySharing.directions({directionsUrl:'https://google.com/maps?q='+encodeURIComponent(coordinate)}),'');
 });
 await test('Valid clock formats and ranges survive; arbitrary timing notes do not',()=>{
  for(const value of ['09:10','9:10','23:59','9 am','09:10 PM','9:10–10:15','9 am - 10 am'])assert.equal(DaySharing.time(value),value);
  for(const value of ['24:01','12:60','0 am','13 pm','Morning PRIVATE','09:10 PRIVATE','09:10 https://example.test/token','Tomorrow'])assert.equal(DaySharing.time(value),'');
 });
 await test('Date fallback handles leap and month boundaries without device timezone',()=>{
  const trip={startDate:'2028-02-28',days:[{}, {}, {timeline:[]}]};assert.equal(DaySharing.snapshot(trip,2).date,'2028-03-01');
  assert.equal(DaySharing.snapshot({startDate:'bad',days:[{date:'2028-02-30'}]},0).date,'');
 });
 await test('Empty and partly mapped days retain intelligible ordered snapshots',()=>{
  assert.match(DaySharing.snapshot({days:[{}]},0).text,/No stops planned/);
  const snapshot=DaySharing.snapshot({days:[{timeline:[{label:'North gate',time:'09:00'},{label:'South gate',lat:1,lon:2}]}]},0);assert.equal(snapshot.stops[0].directions,'');assert.equal(snapshot.stops[1].directions,canonical(1,2));
 });
 await test('Invalid day indices fail without manufacturing a different day',()=>{for(const index of [-1,1,NaN,0.5])assert.throws(()=>DaySharing.snapshot(makeTrip(),index),/Day not found/);});
 await test('Preview does not call share, copy, download or network and escapes markup',()=>{
  const x=browser(async()=>{}),trip=makeTrip();trip.days[0].timeline[0].label='<img src="https://evil.test/SECRET" onerror="alert(1)">';x.app.openDayShare(trip,0);
  assert.equal(x.state.fetches,0);assert.equal(x.state.native.length,0);assert.equal(x.state.copied.length,0);assert.equal(x.state.downloads.length,0);assert(x.state.html.includes('&lt;img'));assert(!x.state.html.includes('<img'));assert.deepEqual(x.state.focus,['#dayShareClose']);
 });
 await test('Share sends the frozen preview snapshot only after an explicit tap',async()=>{
  const x=browser(async()=>{}),trip=makeTrip(),expected=DaySharing.snapshot(trip,0);x.app.openDayShare(trip,0);trip.days[0].timeline[0].label='CHANGED_AFTER_PREVIEW';
  const button=x.ui.$('#dayShareNative');await button.onclick({currentTarget:button});assert.equal(x.state.native.length,1);assert.equal(x.state.native[0].text,expected.text);assert.equal(x.state.native[0].title,expected.heading);assert.equal(button.disabled,false);assert.equal(x.state.copied.length,0);assert.equal(x.state.downloads.length,0);
 });
 await test('Native cancellation causes no automatic copy or download',async()=>{
  const x=browser(async()=>{const error=Error('cancel');error.name='AbortError';throw error;});x.app.openDayShare(makeTrip(),0);const button=x.ui.$('#dayShareNative');await button.onclick({currentTarget:button});assert.equal(x.state.copied.length,0);assert.equal(x.state.downloads.length,0);assert.equal(x.ui.$('#dayShareStatus').textContent,'');assert.equal(button.disabled,false);
 });
 await test('Native failure offers explicit fallbacks without executing them',async()=>{
  const x=browser(async()=>{throw Error('PRIVATE_ERROR');});x.app.openDayShare(makeTrip(),0);const button=x.ui.$('#dayShareNative');await button.onclick({currentTarget:button});assert.equal(x.state.copied.length,0);assert.equal(x.state.downloads.length,0);assert.match(x.ui.$('#dayShareStatus').textContent,/Use Copy or Save/);assert(!x.ui.$('#dayShareStatus').textContent.includes('PRIVATE'));
 });
 await test('Copy and text-file save contain the exact preview snapshot, not raw data',async()=>{
  const x=browser(),trip=makeTrip(),expected=DaySharing.snapshot(trip,0);x.app.openDayShare(trip,0);assert.equal(x.ui.$('#dayShareNative'),undefined);
  await x.ui.$('#dayShareCopy').onclick();assert.deepEqual(x.state.copied,[expected.text]);x.ui.$('#dayShareSave').onclick();assert.equal(x.state.downloads[0].name,expected.filename);assert.equal(x.state.blobs[0].type,'text/plain;charset=utf-8');assert.equal(await x.state.blobs[0].text(),expected.text);assert.equal(x.state.revoked.length,0);x.state.timers.forEach(fn=>fn());assert.equal(x.state.revoked.length,1);assert.equal(x.state.fetches,0);
 });
 await test('Closing preview leaves no pending send operation',()=>{const x=browser(async()=>{});x.app.openDayShare(makeTrip(),0);x.ui.$('#dayShareClose').onclick();assert(x.state.closed);assert.equal(x.state.native.length,0);assert.equal(x.state.copied.length,0);assert.equal(x.state.downloads.length,0);});
 const failed=results.filter(result=>result.status==='failed');results.forEach(result=>console.log((result.status==='passed'?'PASS':'FAIL')+' '+result.name+(result.message?'\n'+result.message:'')));console.log('\n'+(results.length-failed.length)+' passed, '+failed.length+' failed');if(failed.length)process.exitCode=1;
})();
