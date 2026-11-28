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
  fs.readFileSync(path.join(root, 'assets/legacy.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(root, 'assets/spending-model.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(root, 'assets/spending.js'), 'utf8'),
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
    currency:overview.includes('id="spendHomeCurrency"')
  };
})()`, context);
assert.equal(result.total, 1284, 'AED total uses the saved fixture rate');
assert.equal(result.rate, 'Converted estimates · saved rates · not bank settlement amounts', 'saved rates are labeled');
assert.equal(result.same, true, 'rendering does not mutate expense records');
assert.equal(result.groups, 3, 'transactions form three date groups');
assert.equal(result.rows, 4, 'all four transactions are present');
assert.equal(result.dateOrder, true, 'groups are newest first');
assert.equal(result.unknown, 1, 'unavailable conversion is counted');
assert.equal(result.unknownTotal, 1284, 'only available conversions contribute to the labeled partial total');
assert.equal(result.escaped, true, 'expense note is escaped as text');
assert.equal(result.sameCurrency, 10, 'same-currency amounts need no exchange rate');
assert.equal(result.hasRing, true, 'source-verified category ring is present on overview');
assert.equal(result.currency, true, 'home currency selection is retained');
console.log(JSON.stringify({checks:12, passed:12, result}, null, 2));
