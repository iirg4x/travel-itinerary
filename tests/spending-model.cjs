const {fixtureSource}=require('./helpers/source.cjs');
'use strict';
// Spending render and currency compatibility checks with synthetic data.
// Run with Node.js from any working directory. Node built-ins only.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const memory = new Map();
const context = {
  console, Date, Map, Set, Number, String, JSON, Math, Promise, Intl,
  document: {}, window: {},
  localStorage: {
    getItem: key => memory.get(key) || null,
    setItem: (key, value) => memory.set(key, String(value))
  },
  fetch: async () => { throw Error('offline'); },
  cIcon: () => '<svg></svg>',
  setTimeout, clearTimeout
};
vm.createContext(context);
vm.runInContext(
  fixtureSource('legacy.js') + '\n' +
  fixtureSource('dates.js') + '\n' +
  fixtureSource('spending-model.js') + '\n' +
  fixtureSource('trip-presenters.js') + '\n' +
  fixtureSource('spending.js'),
  context
);
const result = vm.runInContext(`(() => {
  const trip = new Trip({
    id:'synthetic', name:'Bellora', startDate:'2027-05-14', endDate:'2027-05-20',
    homeCurrency:'AED', baseCurrency:'EUR', days:[]
  });
  const expenses = [
    {id:'e1', amt:30, cur:'EUR', cat:'tickets', note:'Gardens & museum', date:'2027-05-16', ts:4},
    {id:'e2', amt:70, cur:'EUR', cat:'food', note:'Market lunches', date:'2027-05-15', ts:3},
    {id:'e3', amt:41, cur:'EUR', cat:'transport', note:'Coastal railway', date:'2027-05-15', ts:2},
    {id:'e4', amt:180, cur:'EUR', cat:'hotel', note:'Harbour House', date:'2027-05-14', ts:1}
  ];
  const before = JSON.stringify(expenses);
  const app = {
    store:{get:()=>trip},
    fx:{status:'saved', convert:(number, from, to)=>from==='EUR'&&to==='AED'?number*4:null},
    expensesFor:()=>expenses,
    _expCmp:App.prototype._expCmp,
    currencyOptions:App.prototype.currencyOptions,
    notFound:()=>''
  };
  const view = new CompanionSpendingView(app, {id:'synthetic'});
  const overview = view.render();
  view.state.overviewCurrency = 'EUR';
  const alternate = view.render();
  view.state.panel = 'activity';
  const html = view.render();
  const unsupported = spendingSummary(app, trip, [...expenses, {amt:12, cur:'ZZZ'}]);
  const escaped = new CompanionSpendingView({
    ...app,
    expensesFor:()=>[{...expenses[0], note:'<img src=x onerror=alert(1)>'}]
  }, {id:'synthetic'}).render();
  return {
    total:spendingSummary(app, trip, expenses).total,
    rate:spendingRateLabel(app, trip, expenses),
    same:before===JSON.stringify(expenses),
    groups:(html.match(/class="spend-group"/g)||[]).length,
    rows:(html.match(/class="spend-row"/g)||[]).length,
    dateOrder:html.indexOf('16 May')<html.indexOf('15 May')&&html.indexOf('15 May')<html.indexOf('14 May'),
    unknown:unsupported.unavailable,
    unknownTotal:unsupported.total,
    escaped:escaped.includes('&lt;img')&&!escaped.includes('<img src=x'),
    sameCurrency:spendingConversion(app, 10, 'AED', 'AED'),
    hasRing:overview.includes('class="spend-ring"'),
    currency:overview.includes('aria-label="Total currency: AED"'),
    alternate:alternate.includes('aria-label="Total currency: EUR"')&&alternate.includes('>321.00</div>')&&trip.homeCurrency==='AED'
  };
})()`, context);
assert.equal(result.total, 1284, 'AED total uses the saved fixture rate');
assert.equal(result.rate, 'Estimates · saved rates', 'saved rates are labeled');
assert.equal(result.same, true, 'rendering does not mutate expense records');
assert.equal(result.groups, 3, 'transactions form three date groups');
assert.equal(result.rows, 4, 'all four transactions are present');
assert.equal(result.dateOrder, true, 'groups are newest first');
assert.equal(result.unknown, 1, 'unavailable conversion is counted');
assert.equal(result.unknownTotal, 1284, 'only available conversions contribute to the labeled partial total');
assert.equal(result.escaped, true, 'expense note is escaped as text');
assert.equal(result.sameCurrency, 10, 'same-currency amounts need no exchange rate');
assert.equal(result.hasRing, true, 'source-verified category ring is present on overview');
assert.equal(result.currency, true, 'total currency defaults to home currency');
assert.equal(result.alternate,true,'display converts the total without changing home currency');
const days = vm.runInContext(`(() => {
  const trip=new Trip({id:'days',startDate:'2027-01-31',endDate:'2027-02-02',homeCurrency:'AED',baseCurrency:'CHF',days:[{},{},{}]});
  const records=[{id:'first',amt:10,cur:'CHF',cat:'food',date:'2027-01-31',note:'First day'}, {id:'second',amt:30,cur:'AED',cat:'tickets',date:'2027-02-01',note:'Second day'}, {id:'pre',amt:100,cur:'AED',cat:'hotel',date:'2027-01-01',note:'Prepaid'}, {id:'undated',amt:50,cur:'AED',cat:'other',date:'',note:'Undated'}];
  const before=JSON.stringify(records);let sharedDay=1;
  const app={store:{get:()=>trip},lastDay:()=>sharedDay,fx:{status:'saved',convert:(amt,from,to)=>from==='CHF'&&to==='AED'?amt*4.5:null},expensesFor:()=>records,currencyOptions:App.prototype.currencyOptions,notFound:()=>''};
  let view=new CompanionSpendingView(app,{id:'days'}),html=view.render();
  const initial={period:view.state.period,day:html.includes('data-day="1" aria-label=')&&html.includes('aria-current="date"'),date:html.includes('1 Feb 2027'),total:html.match(/id="spendTotal"[^>]*>([^<]*)/)[1],rows:(html.match(/data-expense-id=/g)||[]).length,month:html.includes('Previous month')||html.includes('Next month')};
  view.rerender=()=>Promise.resolve();window.scrollY=0;view.showActivity();
  const activity=view.activityData(view.records());
  const sameDayActivity=activity.filtered.map(row=>row.id).join(',');
  view.state.period='all';view.state.activityPeriod='all';view.state.category='food';view.state.search='day';
  App.prototype.resetSpendingOverview.call(app,'days');
  const reset={period:view.state.period,activityPeriod:view.state.activityPeriod,panel:view.state.panel,category:view.state.category};
  view=new CompanionSpendingView(app,{id:'days'});const retainedWhole=view.state.period==='all';
  sharedDay=0;view=new CompanionSpendingView(app,{id:'days'});const followedShared=view.state.period;
  view.state.period='day:2:2027-02-02';view.state.panel='activity';const empty=view.activityData(view.records());
  const untouched=before===JSON.stringify(records);
  return {initial,sameDayActivity,reset,retainedWhole,followedShared,empty:empty.filtered.length,emptyPeriod:view.state.period,untouched};
})()`,context);
assert.equal(days.initial.period,'day:1:2027-02-01','shared non-first day initializes Spending');
assert.equal(days.initial.day&&days.initial.date,true,'Day N and local date appear together');
assert.equal(days.initial.total,'30.00','ring total only includes selected day');
assert.equal(days.initial.rows,1,'recent activity only includes selected day');
assert.equal(days.initial.month,false,'month navigation is removed');
assert.equal(days.sameDayActivity,'second','See all follows the same day instead of broadening');
assert.equal(days.reset.period,'all','Spending reselection retains explicitly selected All Days');
assert.equal(days.reset.activityPeriod,'all','Activity returns to same period');
assert.equal(days.reset.category,'all','reselection clears category only');
assert.equal(days.reset.panel,'overview','reselection returns overview');
assert.equal(days.retainedWhole,true,'explicit All Days remains across ordinary tab entry');
assert.equal(days.followedShared,'day:0:2027-01-31','new Trip/Map selection updates Spending day');
assert.equal(days.empty,0,'no-expense day is empty in Activity');
assert.equal(days.emptyPeriod,'day:2:2027-02-02','empty day remains selected');
assert.equal(days.untouched,true,'day navigation never mutates expense dates or data');
console.log(JSON.stringify({checks:27, passed:27, result, days}, null, 2));
