'use strict';
const assert = require('node:assert/strict');
const Model = require('../assets/spending-model.js').default;
let passed = 0, failed = 0;
const results = [];
function test(name, fn) { try { fn(); passed++; results.push({name,status:'passed'}); console.log('PASS', name); } catch (error) { failed++; results.push({name,status:'failed',message:error.stack}); console.error('FAIL', name, error.stack); } }
function deepFreeze(value) { if (value && typeof value === 'object') { Object.freeze(value); Object.values(value).forEach(deepFreeze); } return value; }
const expense = (id, amt, cur = 'AED', cat = 'food', date = '2027-05-16', extra = {}) => ({ id, amt, cur, cat, date, ts:1, note:'', ...extra });
const fx = (amount, from, to) => to === 'AED' && from === 'CHF' ? amount * 4.67 : null;

test('CHF is converted once; native AED needs no rate and original currencies stay separate', () => {
  let calls = 0;
  const summary = Model.summarize([expense('chf',10,'CHF','hotel'), expense('aed',20)], 'AED', (...args) => { calls++; return fx(...args); });
  assert.equal(calls,1); assert.equal(summary.total,66.7); assert.equal(summary.minorTotal,'6670'); assert.equal(summary.convertedCount,2); assert.equal(summary.unavailable,0);
  assert.deepEqual(summary.originalTotals,{CHF:10,AED:20}); assert.deepEqual(summary.originalMinorTotals,{CHF:'1000',AED:'2000'});
  assert.deepEqual(summary.categoryRows.map(row => row.key),['hotel','food']); assert.equal(summary.categories.hotel.percentage,'70%');
  assert.equal(summary.segments[0].start,0); assert.equal(summary.segments.at(-1).end,1);
});
test('Unavailable ZZZ conversion retains original amount without diluting known shares', () => {
  const summary = Model.summarize([expense('known',40,'AED','food'),expense('unknown',900,'ZZZ','hotel')], 'AED', fx);
  assert.equal(summary.total,40); assert.equal(summary.unavailable,1); assert.equal(summary.convertedCount,1); assert.equal(summary.categories.food.percentage,'100%');
  assert.equal(summary.categories.hotel.total,0); assert.equal(summary.categories.hotel.share,null); assert.equal(summary.categories.hotel.unknownCount,1); assert.deepEqual(summary.categories.hotel.unknownOriginalTotals,{ZZZ:900});
  assert.deepEqual(summary.originalTotals,{AED:40,ZZZ:900}); assert.deepEqual(summary.categoryRows.map(row => row.key),['food','hotel']); assert.equal(summary.segments.length,1);
});
test('Null, undefined, false, empty strings and NaN are never converted to zero', () => {
  for (const value of [null,undefined,false,'',NaN,Infinity,'12']) {
    assert.equal(Model.convertedAmount(expense('x',5,'ZZZ'),'AED',()=>value),null);
    const summary=Model.summarize([expense('x',5,'ZZZ')],'AED',()=>value);
    assert.equal(summary.convertedCount,0); assert.equal(summary.unavailable,1); assert.equal(summary.total,0);
  }
});
test('Native unknown home currency remains available without invoking conversion', () => {
  assert.equal(Model.convertedAmount(expense('x',12.34,'ZZZ'),'ZZZ',()=>{throw Error('must not call')}),12.34);
});
test('Empty and zero amounts give a neutral empty ring without percentages', () => {
  const empty=Model.summarize([], 'AED', fx), zero=Model.summarize([expense('zero',0)],'AED',fx);
  assert.equal(empty.total,0); assert.equal(empty.ringMode,'empty'); assert.deepEqual(empty.segments,[]); assert.deepEqual(empty.categoryRows,[]);
  assert.equal(zero.convertedCount,1); assert.equal(zero.unavailable,0); assert.equal(zero.categories.food.count,1); assert.equal(zero.categories.food.share,null); assert.deepEqual(zero.categoryRows,[]);
});
test('Unknown category labels survive normalization and reserved property names remain safe', () => {
  const summary=Model.summarize([expense('a',8,'AED','  Museum passes  '),expense('b',2,'AED','museum passes'),expense('c',1,'AED','__proto__'),expense('d',1,'AED','')],'AED',fx);
  assert.equal(summary.categories['museum passes'].label,'Museum passes'); assert.equal(summary.categories['museum passes'].total,10); assert.equal(summary.categories['museum passes'].count,2);
  assert.equal(summary.categories.__proto__.total,1); assert.equal(Object.getPrototypeOf(summary.categories),null); assert.equal(summary.categories.other.label,'Other');
});
test('Whole-trip includes prebooking, after-trip and undated records without a trip-date filter', () => {
  const rows=[expense('pre',1,'AED','hotel','2026-12-30'),expense('trip',2),expense('post',3,'AED','food','2027-08-01'),expense('undated',4,'AED','other','')];
  assert.deepEqual(Model.inPeriod(rows).map(row=>row.id),['pre','trip','post','undated']); assert.equal(Model.summarize(Model.inPeriod(rows),'AED',fx).total,10);
});
test('Day choices use actual itinerary days across month/year boundaries, with a Whole trip period', () => {
  const trip={startDate:'2026-12-31',endDate:'2027-01-02',days:[{},{},{}]};
  const choices=Model.periods(trip,[expense('pre',1,'AED','hotel','2026-10-01'),expense('post',1,'AED','food','2027-04-01')]);
  assert.deepEqual(choices.map(choice=>choice.value),['day:0:2026-12-31','day:1:2027-01-01','day:2:2027-01-02','all']);
  assert.equal(choices[1].label,'Day 2 · 1 Jan 2027'); assert.equal(choices.at(-1).label,'Whole trip');
});
test('Day filtering uses exact valid calendar dates and excludes prepaid, undated and malformed dates', () => {
  const rows=[expense('pre',10,'AED','hotel','2026-12-30'),expense('dec',1,'AED','food','2026-12-31'),expense('jan',2,'AED','food','2027-01-01'),expense('later',3,'AED','food','2027-01-02'),expense('undated',4,'AED','other',''),expense('invalid',5,'AED','food','2027-02-30')];
  assert.deepEqual(Model.inPeriod(rows,'day:1:2027-01-01').map(row=>row.id),['jan']);
  assert.deepEqual(Model.inPeriod(rows,'day:0:2027-02-30'),[]); assert.deepEqual(Model.inPeriod(rows,'2027-01'),[]);
  assert.equal(Model.summarize(Model.inPeriod(rows,'all'),'AED',fx).total,25);
});
test('Explicit dates win and a missing date does not create an expense-derived itinerary day', () => {
  assert.deepEqual(Model.periods({days:[{date:'2028-02-29'},{date:'2028-03-02'},{}]},[expense('other',1,'AED','food','2028-04-01')]).map(choice=>choice.value),['day:0:2028-02-29','day:1:2028-03-02','all']);
  assert.deepEqual(Model.periods({},[expense('valid',1,'AED','food','2028-02-29')]).map(choice=>choice.value),['all']);
  assert.deepEqual(Model.periods({startDate:'2027-03-01',days:[]}).map(choice=>choice.value),['all']);
});
test('Swipes follow the date rail, starting with Whole trip and never wrapping', () => {
  const trip={startDate:'2027-01-31',days:[{},{date:'2027-02-04'},{date:'2027-02-07'}]}, options=Model.periods(trip);
  assert.equal(Model.adjacentPeriod(trip,options[0].value,-1),'all');
  assert.equal(Model.adjacentPeriod(trip,options[0].value,1),options[1].value);
  assert.equal(Model.adjacentPeriod(trip,options[1].value,-1),options[0].value);
  assert.equal(Model.adjacentPeriod(trip,options[2].value,1),null);
  assert.equal(Model.adjacentPeriod(trip,'all',-1),null);
  assert.equal(Model.adjacentPeriod(trip,'all',1),options[0].value);
  assert.equal(Model.adjacentPeriod({days:[]},'all',1),null); assert.equal(Model.adjacentPeriod(trip,options[0].value,2),null);
});
test('Explicit shared day wins over today; otherwise local trip date then first day wins', () => {
  const trip={startDate:'2027-06-01',timeZone:'Europe/Zurich',days:[{},{},{}]}, now=new Date('2027-06-01T23:30:00Z');
  assert.equal(Model.defaultPeriod(trip,0,now),'day:0:2027-06-01');
  assert.equal(Model.defaultPeriod(trip,null,now),'day:1:2027-06-02');
  assert.equal(Model.defaultPeriod(trip,99,new Date('2028-01-01T12:00:00Z')),'day:0:2027-06-01');
  assert.equal(Model.defaultPeriod({days:[]},null,now),'all');
});
test('Repeated explicit dates preserve day identities while each view counts each expense once', () => {
  const trip={days:[{date:'2027-05-16'},{date:'2027-05-16'}]}, choices=Model.periods(trip), rows=[expense('a',5)];
  assert.notEqual(choices[0].value,choices[1].value);
  assert.equal(Model.defaultPeriod(trip,1),choices[1].value);
  assert.equal(Model.summarize(Model.inPeriod(rows,choices[1].value),'AED',fx).total,5);
  assert.equal(Model.summarize(Model.inPeriod(rows,'all'),'AED',fx).total,5);
});
test('Empty day remains selectable and mixed-currency day totals exclude only missing conversions', () => {
  const trip={startDate:'2027-05-16',days:[{},{}]}, choices=Model.periods(trip);
  const rows=[expense('chf',10,'CHF'),expense('aed',3),expense('unknown',20,'ZZZ'),expense('tomorrow',100,'AED','hotel','2027-05-18')];
  const today=Model.summarize(Model.inPeriod(rows,choices[0].value),'AED',fx), empty=Model.summarize(Model.inPeriod(rows,choices[1].value),'AED',fx);
  assert.equal(today.total,49.7); assert.equal(today.unavailable,1); assert.deepEqual(today.originalTotals,{CHF:10,AED:3,ZZZ:20});
  assert.equal(empty.total,0); assert.equal(empty.convertedCount,0); assert.equal(empty.ringMode,'empty');
});
test('Each row rounds to home minor units before category and total summation', () => {
  const rows=[expense('a',1,'CHF','food'),expense('b',1,'CHF','hotel')], convert=()=>4.675;
  const summary=Model.summarize(rows,'AED',convert);
  assert.equal(Model.convertedAmount(rows[0],'AED',convert),4.68); assert.equal(summary.total,9.36); assert.equal(summary.minorTotal,'936');
  assert.equal(summary.categories.food.minorTotal,'468'); assert.equal(summary.categories.hotel.minorTotal,'468');
});
test('Decimal sums and half-cent rounding avoid floating-point drift, including signed values', () => {
  const summary=Model.summarize([expense('a',0.1),expense('b',0.2),expense('c','1.005')],'AED',fx);
  assert.equal(summary.total,1.31); assert.equal(summary.minorTotal,'131'); assert.equal(Model.convertedAmount(expense('negative','-1.005'),'AED',fx),-1.01);
  assert.equal(Model.convertedAmount(expense('tiny','1e-30'),'AED',fx),0); assert.equal(Model.convertedAmount(expense('exp','1.005e1'),'AED',fx),10.05);
});
test('Exact minor-unit strings remain exact above JavaScript safe-integer limits', () => {
  const summary=Model.summarize([expense('big','90071992547409.91'),expense('cent','0.01')],'AED',fx);
  assert.equal(summary.minorTotal,'9007199254740992'); assert.equal(summary.originalMinorTotals.AED,'9007199254740992');
});
test('Native currency precision is respected for zero- and three-decimal currencies', () => {
  assert.equal(Model.fractionDigits('JPY'),0); assert.equal(Model.fractionDigits('KWD'),3); assert.equal(Model.fractionDigits('AED'),2);
  assert.equal(Model.summarize([expense('jpy','12.5','JPY')],'JPY',fx).minorTotal,'13');
  assert.equal(Model.summarize([expense('kwd','1.2345','KWD')],'KWD',fx).minorTotal,'1235');
});
test('Negative category net amounts disable misleading shares even with a positive grand total', () => {
  const summary=Model.summarize([expense('food',100),expense('refund',-20,'AED','hotel')],'AED',fx);
  assert.equal(summary.total,80); assert.equal(summary.ringMode,'refunds'); assert.deepEqual(summary.segments,[]); assert.equal(summary.categories.food.percentage,null); assert.equal(summary.categories.hotel.share,null); assert.equal(summary.originalTotals.AED,80);
});
test('Negative totals and offsetting zero totals retain signed records', () => {
  const refund=Model.summarize([expense('refund',-15)],'AED',fx), zero=Model.summarize([expense('spend',15),expense('refund',-15)],'AED',fx);
  assert.equal(refund.total,-15); assert.equal(refund.ringMode,'refunds'); assert.equal(zero.total,0); assert.equal(zero.ringMode,'empty'); assert.equal(zero.convertedCount,2); assert.equal(zero.categories.food.count,2);
});
test('Exact share display follows Dirham tiny/full/near-full percentage rules', () => {
  const summary=Model.summarize([expense('tiny',0.01,'AED','food'),expense('large',999.99,'AED','hotel')],'AED',fx);
  assert.equal(summary.categories.food.percentage,'<0.1%'); assert.equal(summary.categories.hotel.percentage,'>99.9%'); assert.equal(summary.segments.at(-1).end,1);
  assert.equal(Model.summarize([expense('only',1)],'AED',fx).categories.food.percentage,'100%');
});
test('Search/category/date filters combine only in Activity and use inclusive date bounds', () => {
  const rows=[expense('coffee',10,'AED','food','2027-05-16',{note:'Café on the hill'}),expense('lunch',20,'CHF','food','2027-05-17',{note:'Hill lunch'}),expense('hotel',30,'AED','hotel','2027-05-16',{note:'Hill hotel'}),expense('old',5,'AED','food','2027-04-30',{note:'Hill cafe'})];
  assert.deepEqual(Model.filter(rows,{period:'day:0:2027-05-16',category:'food',search:'CAFE AED',dateFrom:'2027-05-16',dateTo:'2027-05-16'}).map(row=>row.id),['coffee']);
  assert.deepEqual(Model.filter(rows,{category:'hotel',search:'hotel'}).map(row=>row.id),['hotel']); assert.deepEqual(Model.filter(rows,{dateFrom:'bad'}),[]);
  assert.equal(Model.inPeriod(rows,'day:0:2027-05-16').length,2); // category selection cannot mutate the overview's input.
});
test('Chronology is newest valid date, then timestamp, then stable id, with undated last', () => {
  const rows=[expense('a',1,'AED','food','2027-05-16',{ts:1}),expense('b',1,'AED','food','2027-05-16',{ts:2}),expense('z',1,'AED','food','2027-05-16',{ts:2}),expense('newday',1,'AED','food','2027-05-17'),expense('undated',1,'AED','food',''),expense('bad',1,'AED','food','2027-99-99')];
  assert.deepEqual(Model.filter(rows).map(row=>row.id),['newday','z','b','a','undated','bad']);
  const groups=Model.groupByDay(rows); assert.deepEqual(groups.map(group=>group.date),['2027-05-17','2027-05-16','']); assert.deepEqual(groups[1].records.map(row=>row.id),['z','b','a']);
});
test('Recent three can be taken from the same chronology without altering all Activity rows', () => {
  const rows=[1,2,3,4].map(day=>expense('day'+day,day,'AED','food','2027-05-0'+day));
  assert.deepEqual(Model.filter(rows).slice(0,3).map(row=>row.id),['day4','day3','day2']); assert.equal(Model.filter(rows).length,4);
});
test('Editing a record recalculates categories, missing-rate counts and totals without cached results', () => {
  const rows=[expense('one',10,'AED','food'),expense('two',5,'ZZZ','hotel')], before=Model.summarize(rows,'AED',fx);
  const edited=rows.map(row=>row.id==='two'?{...row,amt:20,cur:'AED',cat:'tickets'}:row), after=Model.summarize(edited,'AED',fx);
  assert.equal(before.total,10); assert.equal(before.unavailable,1); assert.equal(after.total,30); assert.equal(after.unavailable,0); assert.equal(after.categories.hotel,undefined); assert.equal(after.categories.tickets.total,20); assert.equal(before.categories.hotel.unknownCount,1);
});
test('Helpers neither mutate frozen inputs nor share aggregate state between trips', () => {
  const trip=deepFreeze({startDate:'2027-05-16',endDate:'2027-05-17',days:[{},{}]}), active=deepFreeze([expense('same',10)]), other=deepFreeze([expense('same',999,'CHF','hotel','2028-01-01')]);
  const before=JSON.stringify({trip,active,other}); const result=Model.summarize(active,'AED',fx);
  Model.periods(trip,active); Model.inPeriod(active); Model.filter(active,{search:'AED'}); Model.groupByDay(active); Model.summarize(other,'AED',fx);
  assert.equal(JSON.stringify({trip,active,other}),before); assert.equal(result.total,10); assert.deepEqual(Model.periods(trip,active).map(row=>row.value),['day:0:2027-05-16','day:1:2027-05-17','all']); assert.equal(Model.filter(active)[0],active[0]);
});
test('Identical values with distinct expense IDs count once each, without summing originals again', () => {
  const summary=Model.summarize([expense('a',10,'CHF'),expense('b',10,'CHF')],'AED',fx);
  assert.equal(summary.convertedCount,2); assert.equal(summary.categories.food.count,2); assert.equal(summary.total,93.4); assert.equal(summary.originalTotals.CHF,20);
});
test('Malformed amounts are reported unavailable and never add invented zeros to conversion counts', () => {
  const rows=[expense('empty',''),expense('null',null),expense('bad','not-money'),expense('valid',5)];
  const summary=Model.summarize(rows,'AED',fx); assert.equal(summary.total,5); assert.equal(summary.convertedCount,1); assert.equal(summary.unavailable,3); assert.equal(summary.invalid,3); assert.deepEqual(summary.originalTotals,{AED:5});
});
console.log(JSON.stringify({type:'Pure spending-model regression tests; no browser/device claims',passed,failed},null,2));
if (failed) process.exitCode=1;
