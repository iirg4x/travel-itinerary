'use strict';
// Regression checks for calendar, monetary and import boundaries. No network.
const assert=require('node:assert/strict');
const {Trip,TripStore}=require('../assets/trip-store.js');
const {tripDatePlan}=require('../assets/dates.js');
const {SpendingModel}=require('../assets/spending-model.js');
const {spendingDocument}=require('../assets/spending-report.js');
const {googleStopURL}=require('../assets/map-locations.js');
const {App}=require('../assets/app.js');
const {validateSavedTrip}=require('../assets/backup-schema.js');

const base={id:'spring',name:'Spring',startDate:'2027-04-05',endDate:'2027-04-07',
  days:[5,6,7].map(day=>({date:'2027-04-0'+day,title:'Day '+day,timeline:[{label:'Museum',placeQuery:'Tokyo National Museum'}]})),
  homeCurrency:'AED',baseCurrency:'MAD',budget:500};
const store=Object.create(TripStore.prototype);
store.trips={};
const imported=store.normalizeTrip({...base,dayCount:8,start:'early',end:'late',phase:'later',todayIndex:99,dayDate:'Monday'});
validateSavedTrip('spring',imported);
store.trips={spring:imported,broken:{id:'broken',days:[null]},another:{...base,id:'another'}};
assert.equal(store.list().length,2);
assert.equal(store.get('spring').dayCount,3);
assert.equal(store.get('spring').dayDate(0).getDate(),5);
assert.equal(imported.dayCount,8,'preserve raw extension for export');
assert.equal(imported.dayDate,'Monday');
assert.equal(store.get('broken'),null);
store.trips={};
assert.equal(typeof new Trip(JSON.parse('{"__proto__":{},"dayDate":false}')).dayDate,'function');

const plan=tripDatePlan(base,'2027-05-10','2027-05-14');
assert.deepEqual(plan.days().map(d=>d.date),[10,11,12,13,14].map(d=>'2027-05-'+d));
assert.deepEqual(plan.days()[0].timeline,base.days[0].timeline);
assert.deepEqual(plan.days()[4].timeline,[]);
assert.equal(tripDatePlan(base,'2027-05-10','2027-05-11').stops,1);
assert.deepEqual(tripDatePlan(base,'2027-05-10','2027-05-11',true).days(),base.days);
assert.equal(tripDatePlan(base,'2028-02-28','2028-03-01').days()[1].date,'2028-02-29');
assert.equal(tripDatePlan(base,'2027-05-12','2027-05-01'),null);
assert.equal(base.days[0].date,'2027-04-05');

const fixture=Object.create(App.prototype);
fixture.fx={convert:(amount,from)=>from==='USD'?4.133*amount:null,status:'fallback'};
const report=(entries,homeCurrency='AED')=>spendingDocument(fixture,new Trip({...base,homeCurrency}),
  entries.map(([amt,cur])=>({amt,cur,cat:'food',date:'2027-04-05'})));
const unknown=report([[100,'MAD']]);
assert.match(unknown,/Known total/);
assert.match(unknown,/MAD 100\.00 without a rate/);
assert.doesNotMatch(unknown,/AED 0|remaining/);
assert.match(unknown,/<div class="tot">—/);
const mixed=report([[25,'AED'],[100,'MAD']]);
assert.match(mixed,/AED 25\.00/);
assert.doesNotMatch(mixed,/remaining|Total spent/);
assert.match(report(Array(3).fill([1,'USD'])),/AED 12\.39/);
assert.match(report([[1.234,'KWD'],[.009,'KWD']],'KWD'),/KWD 1\.243/);
assert.match(report([[3,'JPY']],'JPY'),/JPY 3</);
assert.match(report([[0,'AED']]),/AED 0\.00/);
assert.match(report([[20,'AED']]),/AED 480\.00 of AED 500\.00 remaining/);
for(const [text,n] of [['12,50',12.5],['12.50',12.5],['1,234.50',1234.50],['1.234,50',1234.50],
  ['12 345,6',12345.6],['0,123',.123],['1.234',1.234],['1,234,567',1234567],['1,234',null],
  ['12,3.4',null],['1,2,3',null],['1e5',null],['',null],['.5',.5]]){
  assert.equal(SpendingModel.parseAmount(text),n,text);
}

for(const [lat,lon] of [[null,null],[' ',''],[false,0],[0,null],['',4],[200,0],[1,181],[0,undefined]]){
  const d=store.normalizeTrip({...base,days:[{lat,lon,timeline:[{...base.days[0].timeline[0],lat,lon}]}]}).days[0];
  const stop=d.timeline[0];
  assert.equal(d.lat,undefined);
  assert.equal(d.lon,undefined);
  assert.equal(Object.hasOwn(stop,'lat'),false);
  assert.equal(Object.hasOwn(stop,'lon'),false);
  assert.match(googleStopURL(stop),/Tokyo\+National\+Museum/);
}
for(const [lat,lon] of [[0,0],[0,53],[-12,0],['0.0','0']]){
  const stop=store.normalizeTrip({...base,days:[{timeline:[{lat,lon}]}]}).days[0].timeline[0];
  assert.deepEqual([stop.lat,stop.lon],[Number(lat),Number(lon)]);
}
console.log('PASS archive-safe imports, calendar changes, missing-rate and precision reports, amount separators and map coordinates');
