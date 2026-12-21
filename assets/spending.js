import { AppMotion } from './motion.js';
import { TabMotion } from './navigation-motion.js';
import { View } from './router.js';
import { attachDaySwipe } from './trip-day-swipe.js';
import { SpendingModel } from './spending-model.js';
import { Storage } from './storage.js';
import { spendingIcon } from './spending-icons.js';
import { cIcon, tripMainHeader, mountTripHeader, tripDaySelector, mountTripDayAnchor, centerTripDay, captureTripDayFaces, animateTripDayFaces } from './trip-presenters.js';
import { CATS, CURRENCIES, CURRENCY_GROUPS, MO, esc, h, svg } from './ui-primitives.js';

'use strict';

/* Dirham's ring → category list → recent activity hierarchy, using local trip data. */
const amountFormats=new Map();
function spendingMoney(amount, currency) {
  if (amount == null || amount === '' || !Number.isFinite(Number(amount))) return '—';
  const digits = currency ? SpendingModel.fractionDigits(currency) : 2;
  if(!amountFormats.has(digits))amountFormats.set(digits,new Intl.NumberFormat('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits}));
  return (currency ? currency + ' ' : '') + amountFormats.get(digits).format(Number(amount));
}
function spendingChoiceTrigger(id,label,value,visible=value,currency=false){
  return `<button type="button" class="expense-filter-chip${currency?' currency-choice-chip':''}" id="${id}" aria-haspopup="dialog" aria-label="${label}: ${esc(value)}"><span data-choice-value>${esc(visible)}</span>${cIcon('down')}</button>`;
}
function spendingCurrencyChoices(current,...extra){
  const known=CURRENCY_GROUPS.flatMap(({label:region,items})=>items.map(value=>({value,label:value,region})));
  const other=[...new Set([current,...extra])].filter(code=>code&&!CURRENCIES.includes(code));
  return [...known,...other.map(value=>({value,label:value,region:'Other'}))];
}
function renderSpendingChoices(choices,current){
  const button=({value,label,categoryIcon=false})=>`<button type="button" class="spend-day-choice${categoryIcon?' spend-icon-choice':''}" data-spend-choice="${esc(value)}"${value===current?' aria-current="true"':''}>${categoryIcon?spendingIcon(value):''}${esc(label)}</button>`;
  if(!choices.some(choice=>choice.region))return choices.map(button).join('');
  const groups=new Map();
  for(const choice of choices){
    const label=choice.region||'Other';
    if(!groups.has(label))groups.set(label,[]);
    groups.get(label).push(button(choice));
  }
  return [...groups].map(([label,items])=>`<section class="spend-choice-region" aria-label="${esc(label)}"><h4>${esc(label)}</h4>${items.join('')}</section>`).join('');
}
function openSpendingChoiceDrawer(app,trigger,title,choices,current,onChoice,{parent}={}){
  trigger.focus({preventScroll:true});
  const ui=app.sheet(`<div class="sheet-title-row"><h3>${title}</h3><button type="button" class="icon-btn" data-choice-close aria-label="Close ${title.toLowerCase()}">${cIcon('close')}</button></div><div class="spend-day-choices">${renderSpendingChoices(choices,current)}</div>`,{parent});
  ui.$('[data-choice-close]').onclick=ui.close;
  ui.$('.spend-day-choices').onclick=async event=>{
    const choice=event.target.closest('[data-spend-choice]');
    if(!choice||!ui.isCurrent())return;
    const value=choice.dataset.spendChoice;
    if(!choices.some(item=>item.value===value))return;
    await ui.close({restoreFocus:false});
    if(trigger.isConnected&&(!app._activeSheet||app._activeSheet===parent))onChoice(value,value!==current);
  };
}
function spendingCurrencyOptions(app, selected) {
  return (!CURRENCIES.includes(selected) && selected ? `<option value="${esc(selected)}" selected>${esc(selected)}</option>` : '') + app.currencyOptions(selected);
}
function spendingDateLabel(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return value || 'Undated';
  const date = new Date(value + 'T12:00:00');
  return Number.isNaN(date.getTime()) ? value : `${date.getDate()} ${MO[date.getMonth()]}${date.getFullYear() === new Date().getFullYear() ? '' : ' ' + date.getFullYear()}`;
}
function spendingRange(trip) {
  const start = trip.start, end = trip.end;
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '';
  const dayMonth=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short'});
  if(start.getFullYear()!==end.getFullYear())return `${spendingDateLabel(trip.startDate)} – ${spendingDateLabel(trip.endDate)}`;
  const first=start.getMonth()===end.getMonth()?start.getDate():dayMonth.format(start);
  return `${first} – ${dayMonth.format(end)}`;
}
function spendingCategory(category) { return (CATS[category] || {}).label || String(category || 'Other'); }
function spendingColor(category) {
  const palette = {shopping:'shopping', food:'dining', groceries:'groceries', transport:'transport', tickets:'entertainment', hotel:'bills', flight:'health', fuel:'fines', parking:'cash'};
  return `var(--spend-category-${palette[category] || 'other'})`;
}
function spendingConversion(app, amount, from, to) {
  const number = Number(amount);
  if (!Number.isFinite(number)) return null;
  if (from === to) return number;
  const result = app.fx.convert(number, from, to);
  return Number.isFinite(result) ? result : null;
}
function spendingSummary(app, trip, expenses, currency=trip.homeCurrency) { return SpendingModel.summarize(expenses, currency, (amount, from, to) => spendingConversion(app, amount, from, to)); }
function spendingRateLabel(app, trip, expenses, currency=trip.homeCurrency) {
  const foreign = [...new Set(expenses.map(e => e.cur).filter(c => c && c !== currency))];
  if (!foreign.length) return '';
  if(!app.fx.describePair){
    const state=app.fx.status||(app.fx.live?'live':app.fx.fetchedAt?'saved':'fallback');
    return `Estimates · ${state === 'live' ? 'live' : state === 'saved' ? 'saved' : 'fallback'} rates`;
  }
  const pairs=foreign.map(code=>app.fx.describePair(code,currency)).filter(pair=>pair.source!=='unavailable');
  if(!pairs.length)return 'No exchange rates for these expenses';
  const labels={live:'live rates',saved:'saved rates',fallback:'fallback rates'};
  const sources=new Set(pairs.map(pair=>pair.source));
  const oldest=pairs.every(pair=>pair.quotedAt)?Math.min(...pairs.map(pair=>pair.quotedAt)):null;
  const date=oldest?' · oldest quote '+new Date(oldest).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
  return 'Estimates · '+['live','saved','fallback'].filter(key=>sources.has(key)).map(key=>labels[key]).join(' and ')+date;
}
function spendingArc(start, end) {
  const point = fraction => { const angle = fraction * Math.PI * 2 - Math.PI / 2; return `${120 + 106 * Math.cos(angle)} ${120 + 106 * Math.sin(angle)}`; };
  if (end - start >= .999999) return `M ${point(start)} A 106 106 0 0 1 ${point(start + .5)} A 106 106 0 0 1 ${point(end)}`;
  return `M ${point(start)} A 106 106 0 ${end - start > .5 ? 1 : 0} 1 ${point(end)}`;
}

/* Admitted tab reselection resets navigation, never expense data. */
function app_resetSpendingOverview(id){
 const state=this._spendingStates?.get(id);if(!state)return false;
 const changed=state.panel!=='overview'||state.activityPeriod!==state.period||state.category!=='all'||!!state.search||!!state.filters;
 Object.assign(state,{panel:'overview',activityPeriod:state.period,category:'all',search:'',filters:false,overviewScroll:0,overviewCategory:null});
 return changed;
};

class CompanionSpendingView extends View {
  constructor(app, params) {
    super(app, params);
    this.trip = app.store.get(params.id);
    this.title = 'Spending'; this.tab = 'spend'; this.companion = true; this.showBack = false;
    // View preferences are ephemeral; expense/backup schemas remain unchanged.
    app._spendingStates = app._spendingStates || new Map();
    if (!app._spendingStates.has(params.id)) app._spendingStates.set(params.id, {panel:'overview', period:'all', activityPeriod:'all', category:'all', search:'', filters:false});
    this.state = app._spendingStates.get(params.id);
    if (this.trip) {
      const selected = typeof app.lastDay === 'function' ? app.lastDay(params.id) : null;
      const sharedDay = Number.isInteger(selected) ? selected : null;
      // Retain an explicit Spending choice until the shared Trip/Map day changes.
      // No expense, itinerary or stored day is rewritten by this view preference.
      if (!this.state.dayPeriods || this.state.sharedDay !== sharedDay) {
        this.state.period = SpendingModel.defaultPeriod(this.trip, sharedDay);
        this.state.dayPeriods = true;
        this.state.sharedDay = sharedDay;
      }
      if (!SpendingModel.periods(this.trip).some(period => period.value === this.state.period)) this.state.period = SpendingModel.defaultPeriod(this.trip, sharedDay);
      this.state.activityPeriod = this.state.period;
    }
  }
  build() { const el = super.build(); el.classList.add('companion-view', 'spending-view'); return el; }
  overviewCurrency() { return this.state.overviewCurrency || this.trip.homeCurrency; }
  records() {
    const raw=Storage.get('expenses_'+this.trip.id);
    if(!this._records||this._source!==raw){
      this._records=SpendingModel.chronological(this.app.expensesFor(this.trip.id));
      this._source=raw;this._index=null;
    }
    return this._records;
  }
  addButton(id,extra='') {
    return `<button type="button" id="${id}" class="spend-add${extra}" aria-label="Add expense">${cIcon('plus')}</button>`;
  }
  exportButton() {
    return `<button type="button" class="spend-icon-button" id="spendPDF" aria-label="Export spending report">${cIcon('downloadFile')}${this.state.panel==='activity'?'<span aria-hidden="true">PDF</span>':''}</button>`;
  }
  header() {
    return this.state.panel === 'activity' ? `<header class="spend-header expenses-header"><button type="button" id="spendBack" class="spend-icon-button" aria-label="Back to spending">${cIcon('chevron')}</button><h1>Expenses</h1>${this.addButton('addExpBtn')}${this.exportButton()}</header>` : tripMainHeader(this.trip);
  }
  dayPicker(period, {overview=false}={}) {
    const all=period.value==='all';
    const anchor=all?Math.max(0,Math.min(this.trip.days.length-1,this.state.sharedDay??0)):undefined;
    return `<button type="button" class="spend-all-days" data-all-days aria-pressed="${all}"><span>All</span> <strong>Days</strong></button>`+
      tripDaySelector(this.trip,period.dayIndex,{spending:true,anchor,compact:overview});
  }
  mountDayRail() {
    mountTripHeader(this.el,this.app,this.trip);
    return mountTripDayAnchor(this.el);
  }
  row(expense, recent = false) {
    const ledger=this.state.panel==='activity',currency=ledger?(this.state.activityCurrency||this.trip.homeCurrency):this.overviewCurrency();
    const converted = SpendingModel.convertedAmount(expense, currency, (a,f,t) => spendingConversion(this.app,a,f,t));
    const label = expense.note || spendingCategory(expense.cat);
    const original = spendingMoney(expense.amt, expense.cur);
    const subtitle = ledger?(expense.cur!==currency?'Recorded in '+expense.cur:expense.note?spendingCategory(expense.cat):''):[recent ? spendingDateLabel(expense.date) : expense.note ? spendingCategory(expense.cat) : '', expense.cur !== currency ? original : ''].filter(Boolean).join(' · ');
    const amount=converted===null?original:ledger?spendingMoney(converted,currency).slice(currency.length+1):spendingMoney(converted,currency);
    return `<button type="button" class="spend-row" data-expense-id="${esc(expense.id)}" aria-label="Edit ${esc(label)}, ${esc(original)}"><span class="spend-row-icon" style="--category-color:${spendingColor(expense.cat)}">${spendingIcon(expense.cat)}</span><span class="spend-row-copy"><span class="spend-row-name">${esc(label)}</span>${subtitle ? `<span class="spend-original">${esc(subtitle)}</span>` : ''}</span><span class="spend-row-amount"><span data-converted-id="${esc(expense.id)}">${esc(amount)}</span>${converted === null ? '<small>No exchange rate</small>' : ''}</span></button>`;
  }
  overview(records) {
    const t = this.trip, s = this.state, periods = SpendingModel.periods(t, records);
    if (!periods.some(p => p.value === s.period)) s.period = SpendingModel.defaultPeriod(t, s.sharedDay);
    s.activityPeriod = s.period;
    const selected=periods.find(p => p.value === s.period),whole=selected.value==='all';
    return `<header class="spend-overview-top">
      <div class="spend-toolbar">${this.dayPicker(selected,{overview:true})}<div class="spend-period-actions">${this.exportButton()}</div></div>
      <p class="spend-trip-range">${esc(whole?spendingRange(t):selected.dateLabel)}</p></header>`+this.overviewContent(records);
  }
  overviewContent(records){
    const t=this.trip,expenses=SpendingModel.inPeriod(records,this.state.period),currency=this.overviewCurrency(),summary=spendingSummary(this.app,t,expenses,currency);
    const hasForeign = expenses.some(e => e.cur !== currency);
    const caption = summary.unavailable ? 'Known total' : 'Total Spent';
    const amountOnly = amount => spendingMoney(amount,currency).slice(currency.length + 1);
    const display = summary.convertedCount ? amountOnly(summary.total) : expenses.length ? '—' : amountOnly(0);
    const ring = summary.ringMode === 'segments' ? summary.segments.map(segment => {
      const circumference=2*Math.PI*106, roundedGap=(12/2+1.25)/circumference;
      const rounded=segment.share>roundedGap*2+.002;
      const gap=summary.segments.length===1?0:rounded?roundedGap:Math.min(1.25/circumference,segment.share*.15);
      return `<path data-ring-category="${esc(segment.key)}" d="${spendingArc(segment.start + gap, segment.end - gap)}" fill="none" stroke="${spendingColor(segment.key)}" stroke-width="12" stroke-linecap="${rounded ? 'round' : 'butt'}"/>`;
    }).join('') : '';
    const categories = summary.categoryRows.map(category => {
      const missing = Object.entries(category.unknownOriginalTotals).map(([currency, amount]) => spendingMoney(amount,currency)).join(' + ');
      return `<li><button type="button" class="spend-category" data-category="${esc(category.key)}" style="--category-color:${spendingColor(category.key)}" aria-label="Show ${esc(category.label)} expenses, ${esc(spendingMoney(category.total,currency))}${missing ? ', plus ' + esc(missing) + ' without exchange rate' : ''}"><span class="spend-category-glyph">${spendingIcon(category.key)}</span><span class="spend-category-name">${esc(category.label)}${missing ? `<small>${esc(missing)} · no rate</small>` : ''}</span><span class="spend-category-share">${esc(category.percentage || '')}</span><span class="spend-category-amount">${category.convertedCount ? esc(spendingMoney(category.total,currency)) : '—'}</span></button></li>`;
    }).join('');
    return `<div class="spend-day-content">
      <section class="spend-summary" aria-label="Spending breakdown"><div class="spend-ring-frame"><svg class="spend-ring" viewBox="0 0 240 240" aria-hidden="true" focusable="false">${summary.ringMode === 'segments' ? ring : '<circle cx="120" cy="120" r="106" fill="none" stroke="var(--card-soft)" stroke-width="12"/>'}</svg><div class="spend-ring-center">${spendingChoiceTrigger('spendTotalCurrency','Total currency',currency,currency,true)}<div class="spend-total" id="spendTotal" style="--amount-characters:${Math.max(5,display.length)}" aria-live="polite">${esc(display)}</div><span class="spend-description">${caption}</span></div></div>
      ${summary.ringMode === 'refunds' ? '<p class="spend-ring-caption">A category has a negative total; shares are not shown.</p>' : !expenses.length ? '<p class="spend-ring-caption">No spending in this period</p>' : ''}
      </section>
      <p class="spend-conversion-warning" id="spendConversionWarning" ${summary.unavailable ? '' : 'hidden'}>${summary.unavailable ? `${summary.unavailable} expense${summary.unavailable === 1 ? ' has' : 's have'} no exchange rate and ${summary.unavailable === 1 ? 'is' : 'are'} excluded from totals.` : ''}</p>
      <section class="spend-categories" aria-labelledby="spendCategoriesTitle"><div class="spend-section-heading"><h2 id="spendCategoriesTitle">By category</h2>${summary.unavailable ? '<span>Known amounts</span>' : ''}</div>${categories ? `<ul class="spend-category-list">${categories}</ul>` : '<p class="spend-empty">Your spending categories will appear here.</p>'}</section>
      <section class="spend-recent" aria-labelledby="spendRecentTitle"><div class="spend-section-heading"><h2 id="spendRecentTitle">Recent activity</h2><button type="button" id="spendSeeAll" class="spend-text-button">See all</button></div><div id="expList" class="spend-grouped-list">${expenses.slice(0,3).map(e => this.row(e,true)).join('') || '<p class="spend-empty">No expenses in this period.</p>'}</div></section><p class="spend-rate" id="spendRate" ${hasForeign ? '' : 'hidden'}>${esc(spendingRateLabel(this.app,t,expenses,currency))} · <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer">Rates by Exchange Rate API</a></p></div>`;
  }
  activityData(records) {
    const s=this.state;
    if(this._index?.sorted!==records){
      this._index=SpendingModel.ledgerIndex(records);
      this._index.periods=SpendingModel.periods(this.trip);
    }
    const {periods,labels,categories}=this._index;
    if(!periods.some(period=>period.value===s.period))s.period=SpendingModel.defaultPeriod(this.trip,s.sharedDay);
    s.activityPeriod=s.period;
    if(s.category!=='all'&&!labels.has(s.category))s.category='all';
    const filtered=SpendingModel.filter(records,{period:s.activityPeriod,category:s.category,search:s.search},this._index);
    return {periods,categories,filtered,active:s.category!=='all'||!!s.search||s.period!==(s.activityInitialPeriod||s.period)};
  }
  activityLedger(records, filtered) {
    const limit=this._activityLimit||60;
    const subset=filtered.slice(0,limit);
    const rows=!subset.length?`<div class="spend-empty"><p>${records.length?'No matching expenses':'No expenses yet'}</p></div>`:
      this.state.period==='all'?SpendingModel.groupByDay(subset,{sorted:true}).map(group=>`<section class="spend-group"><h2 class="spend-date">${esc(spendingDateLabel(group.date))}</h2><div class="spend-grouped-list">${group.records.map(e=>this.row(e)).join('')}</div></section>`).join(''):
      `<div class="spend-grouped-list">${subset.map(e=>this.row(e)).join('')}</div>`;
    return rows+(filtered.length>limit?'<button type="button" class="spend-text-button" id="spendMore">Show more expenses</button>':'');
  }
  updateActivityList({focusIndex}={}) {
    const records=this.records(), {filtered,active}=this.activityData(records);
    this.el.querySelector('#expList').innerHTML=this.activityLedger(records,filtered);
    if(focusIndex!=null)this.el.querySelectorAll('#expList .spend-row')[focusIndex]?.focus({preventScroll:true});
    this.el.querySelector('#spendResultCount').textContent=`${filtered.length} expense${filtered.length===1?'':'s'}`;
    this.el.querySelector('#spendClear').disabled=!active;
  }
  activity(records) {
    const s=this.state, {periods,categories,filtered,active}=this.activityData(records);
    const selected=periods.find(period=>period.value===s.period);
    const category=categories.find(item=>item.key===s.category)?.label||'All categories';
    const currency=s.activityCurrency||this.trip.homeCurrency;
    const dayCaption=selected.date?selected.shortLabel+' · '+selected.dateLabel.slice(0,-5):selected.label;
    return `<div class="expenses-ledger"><label class="spend-search expenses-search">${cIcon('search')}<span class="sr-only">Search expenses</span><input id="spendSearch" type="search" placeholder="Search expenses" value="${esc(s.search)}" autocomplete="off"></label>
      <div class="expense-filter-bar" aria-label="Expense filters">${spendingChoiceTrigger('spendCategoryFilter','Expense category',category)}${spendingChoiceTrigger('spendDateFilter','Expense date',selected.label,dayCaption)}<button type="button" id="spendClear" class="spend-text-button"${active?'':' disabled'}>Reset</button></div>
      <div class="expense-currency-bar">${spendingChoiceTrigger('spendDisplayCurrency','Display currency',currency,currency,true)}</div><span id="spendResultCount" class="sr-only" aria-live="polite">${filtered.length} expense${filtered.length===1?'':'s'}</span><div id="expList">${this.activityLedger(records,filtered)}</div></div>`;
  }

  render() { if (!this.trip) return this.app.notFound(); const records = this.records(); return this.header() + (this.state.panel === 'activity' ? this.activity(records) : this.overview(records)); }
  rerender(resetScroll = false, options = {}) {
    const render = () => {
      const active=document.activeElement,inside=this.el.contains(active),id=inside&&active.id;
      const whole=inside&&active.hasAttribute('data-all-days'),day=inside&&active.dataset.day,category=inside&&active.dataset.category,keyboardFocus=inside&&active.matches(':focus-visible');
      const selection=inside&&typeof active.selectionStart==='number'?[active.selectionStart,active.selectionEnd]:null;
      const y=window.scrollY,oldRows=new Map([...this.el.querySelectorAll('[data-expense-id]')].map(node=>[node.dataset.expenseId,node]));
      const before=options.motion==='move'?new Map([...oldRows].map(([key,node])=>[key,node.getBoundingClientRect()])):null;
      this._rowMotion?.forEach(animation=>animation.cancel());this._rowMotion=[];
      const staged=document.createElement('div');staged.innerHTML=this.render();
      staged.querySelectorAll('[data-expense-id]').forEach(node=>{const old=oldRows.get(node.dataset.expenseId);if(!old)return;old.innerHTML=node.innerHTML;old.setAttribute('aria-label',node.getAttribute('aria-label'));node.replaceWith(old);});
      this.el.replaceChildren(...staged.childNodes);
      this._disposeDayAnchor?.();
      this._disposeDayAnchor=this.mountDayRail();
      let target=id?this.el.querySelector('#'+id):whole?this.el.querySelector('[data-all-days]'):day!==false&&day!=null?this.el.querySelector(`[data-day="${Number(day)}"]`):category?[...this.el.querySelectorAll('[data-category]')].find(el=>el.dataset.category===category):null;
      if(target&&(target.disabled||target.hidden||!target.getClientRects().length))target=null;
      if(!target&&keyboardFocus)target=this.el.querySelector(id==='spendClear'?'#spendSearch':'#addExpBtn');
      if(target){target.focus({preventScroll:true});if(selection&&target.setSelectionRange)target.setSelectionRange(...selection);}
      window.scrollTo({top:resetScroll?0:y,behavior:'instant'});
      options.afterCommit?.();
      if(options.motion==='move'&&!AppMotion.reduced())this.el.querySelectorAll('[data-expense-id]').forEach(node=>{const old=before.get(node.dataset.expenseId);if(!old)return;const next=node.getBoundingClientRect(),x=old.left-next.left,y=old.top-next.top;if((Math.abs(x)>.5||Math.abs(y)>.5)&&node.animate)this._rowMotion.push(node.animate([{transform:'translate('+x+'px,'+y+'px)'},{transform:'translate(0,0)'}],{duration:AppMotion.duration,easing:AppMotion.easing}));});
    };
    if(options.motion==='slide'&&typeof TabMotion!=='undefined')return TabMotion.slide(this.el,render,options.direction||1);
    render();return Promise.resolve(true);
  }
  showActivity(category='all') {
    this._activityLimit=60;
    const s=this.state;s.overviewScroll=window.scrollY;s.overviewCategory=category==='all'?null:category;
    s.panel='activity';s.activityInitialPeriod=s.period;s.activityPeriod=s.period;s.category=category;s.search='';s.filters=false;
    this.rerender(true,{motion:'slide',direction:1,afterCommit:()=>this.el.querySelector('#spendBack')?.focus({preventScroll:true})});
  }
  showOverview() {
    const s=this.state;s.panel='overview';
    this.rerender(false,{motion:'slide',direction:-1,afterCommit:()=>{window.scrollTo({top:s.overviewScroll||0,behavior:'instant'});const target=s.overviewCategory?[...this.el.querySelectorAll('[data-category]')].find(el=>el.dataset.category===s.overviewCategory)||this.el.querySelector('#spendSeeAll'):this.el.querySelector('#spendSeeAll');target?.focus({preventScroll:true});}});
  }
  openSpendingChoices(trigger,title,choices,current,apply) {
    openSpendingChoiceDrawer(this.app,trigger,title,choices,current,(value,changed)=>{
      if(this.app.router.current!==this)return;
      const restore=()=>this.el.querySelector('#'+trigger.id)?.focus({preventScroll:true});
      if(!changed){restore();return;}
      apply(value);this._activityLimit=60;
      this.rerender(false,{afterCommit:restore});
      if(trigger.id==='spendTotalCurrency'||trigger.id==='spendDisplayCurrency')this.refreshRates();
    });
  }
  selectOverviewPeriod(value){
    const s=this.state,selected=SpendingModel.periods(this.trip).find(item=>item.value===value);
    if(!selected)return;
    if(s.period===value){centerTripDay(this.el,{smooth:!AppMotion.reduced()});return;}
    const strip=this.el.querySelector('.day-selector'),whole=value==='all';
    const faces=captureTripDayFaces(this.el,selected.dayIndex,{inPlace:true});
    const content=this.el.querySelector('.spend-day-content'),active=document.activeElement;
    const restore=content.contains(active),y=window.scrollY;
    s.period=s.activityPeriod=value;
    if(Number.isInteger(selected.dayIndex)){s.sharedDay=selected.dayIndex;this.app.setLastDay(this.trip.id,selected.dayIndex);}
    // Only the values below the toolbar change. Keep the mounted date strip,
    // pointer listeners and keyboard focus through fast repeated choices.
    const old=strip.querySelector('.selected'),next=strip.children[selected.dayIndex];
    old?.classList.remove('selected');old?.setAttribute('aria-current','false');
    next?.classList.add('selected');next?.setAttribute('aria-current','date');
    strip.querySelector('[data-day-anchor]')?.removeAttribute('data-day-anchor');
    if(whole)strip.children[s.sharedDay??0]?.setAttribute('data-day-anchor','');
    this.el.querySelector('[data-all-days]').setAttribute('aria-pressed',String(whole));
    this.el.querySelector('.spend-trip-range').textContent=whole?spendingRange(this.trip):selected.dateLabel;
    content.replaceWith(h(this.overviewContent(this.records())));
    centerTripDay(this.el,{smooth:!AppMotion.reduced()});
    animateTripDayFaces(this.el,faces);
    if(restore){
      const target=active.id?this.el.querySelector('#'+CSS.escape(active.id)):active.dataset.category?
        [...this.el.querySelectorAll('[data-category]')].find(el=>el.dataset.category===active.dataset.category):null;
      target?.focus({preventScroll:true});
    }
    if(window.scrollY!==y)window.scrollTo({top:y,behavior:'instant'});
  }
  openPeriodPicker(trigger) {
    trigger.focus({preventScroll:true});
    const periods=SpendingModel.periods(this.trip),current=periods.find(item=>item.value===this.state.period);
    const ui=this.app.sheet(`<div class="sheet-title-row"><h3>Spending period</h3><button type="button" class="icon-btn" id="spendPeriodClose" aria-label="Close spending period">${cIcon('close')}</button></div><div class="spend-day-sheet">${this.dayPicker(current||periods.at(-1))}</div>`);
    ui.$('#spendPeriodClose').onclick=ui.close;
    const picker=ui.$('.spend-day-sheet');
    requestAnimationFrame(()=>centerTripDay(picker));
    picker.onclick=async event=>{
      const choice=event.target.closest('button');if(!choice||!ui.isCurrent())return;
      const value=choice.hasAttribute('data-all-days')?'all':periods.find(item=>item.dayIndex===Number(choice.dataset.day))?.value;
      if(!value)return;
      const changed=this.state.period!==value;
      if(changed){this.state.period=this.state.activityPeriod=value;this._activityLimit=60;}
      await ui.close({restoreFocus:false});
      if(this.app.router.current!==this||!this.el.isConnected||this.app._activeSheet)return;
      const restore=()=>this.el.querySelector('#'+trigger.id)?.focus({preventScroll:true});
      if(changed)this.rerender(false,{afterCommit:restore});else restore();
    };
  }
  refreshRates(force=false){
    const currency=this.state.panel==='activity'?this.state.activityCurrency||this.trip.homeCurrency:this.overviewCurrency();
    const codes=[currency,this.trip.baseCurrency,...this.records().map(row=>row.cur)];
    this.app.fx.refresh({codes,force}).then(updated=>{
      if(this.app.router.current===this&&(updated||force))this.updateAmounts();
    }).catch(()=>{});
  }
  unmount(){
    this._floatingAdd?.remove();
    this._disposeDaySwipe?.();this._disposeDayAnchor?.();
    this._rowMotion?.forEach(animation=>animation.cancel());
    if(this._searchFrame)cancelAnimationFrame(this._searchFrame);
    if(this._online)window.removeEventListener('online',this._online);
    if(this._offline)window.removeEventListener('offline',this._offline);
    if(this._wake)document.removeEventListener('visibilitychange',this._wake);
  }
  mount() {
    if (!this.trip) return;
    this._disposeDayAnchor=this.mountDayRail();
    this._disposeDaySwipe=attachDaySwipe(this.el,{
      canStart:()=>this.state.panel==='overview'&&this.app.router.current===this&&!this.app._activeSheet&&!this.app._closingSheet,
      step:direction=>{
        const next=this.state.period==='all'?SpendingModel.periods(this.trip).find(period=>period.dayIndex===(this.state.sharedDay??0))?.value:
          SpendingModel.adjacentPeriod(this.trip,this.state.period,direction);
        if(!next)return false;
        this.selectOverviewPeriod(next);
      }
    });
    const refresh = () => this.rerender(false,{motion:'move'});
    const addExpense = (trigger) => {
      const period=SpendingModel.periods(this.trip).find(p=>p.value===this.state.period);
      trigger.focus({preventScroll:true});
      this.app.openExpenseSheet(this.trip,refresh,null,{date:period?.date});
    };
    // Sibling of the tab bar, outside the scrolling and animated outlet.
    const bar=document.getElementById('tabbar');
    bar.insertAdjacentHTML('beforebegin',this.addButton('spendFloatingAdd',' spend-floating-add'));
    this._floatingAdd=bar.previousElementSibling;
    this._floatingAdd.onclick=()=>{
      if(this.app.router.current!==this||this.state.panel!=='overview'||this.el.closest('[inert]')||this.app._activeSheet||this.app._closingSheet)return;
      addExpense(this._floatingAdd);
    };
    this.el.addEventListener('click', event => {
      const button = event.target.closest('button'); if (!button || button.disabled) return;
      if (button.dataset.expenseId != null) { const expense = this.records().find(e => String(e.id) === button.dataset.expenseId); if (expense) this.app.openExpenseSheet(this.trip,refresh,expense); return; }
      if (button.dataset.category != null) { this.showActivity(button.dataset.category); return; }
      const s = this.state;
      if(button.dataset.day!=null){const period=SpendingModel.periods(this.trip).find(item=>item.dayIndex===Number(button.dataset.day));if(period)this.selectOverviewPeriod(period.value);return;}
      if (button.id === 'addExpBtn') addExpense(button);
      else if (button.id === 'spendSeeAll') this.showActivity();
      else if (button.id === 'spendBack') this.showOverview();
      else if (button.id === 'spendMore') { const prior=this._activityLimit||60;this._activityLimit=prior+60;this.updateActivityList({focusIndex:prior}); }
      else if (button.id === 'spendClear') { this._activityLimit=60;s.search=''; s.category='all'; s.period=s.activityPeriod=s.activityInitialPeriod||s.period; this.rerender(); }
      else if (button.hasAttribute('data-all-days')) this.selectOverviewPeriod('all');
      else if (button.id === 'spendPDF') this.app.exportSpendPDF(this.trip,button);
      else if (button.id === 'spendDateFilter') this.openPeriodPicker(button);
      else if (button.id === 'spendCategoryFilter') {
        const {categories}=this.activityData(this.records());
        const choices=[{value:'all',label:'All categories'},...categories.map(item=>({value:item.key,label:item.label}))];
        this.openSpendingChoices(button,'Expense category',choices,s.category,value=>{s.category=value;});
      } else if (button.id === 'spendTotalCurrency') {
        const active=this.overviewCurrency();
        this.openSpendingChoices(button,'Total currency',spendingCurrencyChoices(active),active,value=>{s.overviewCurrency=value;});
      } else if (button.id === 'spendDisplayCurrency') {
        const active=s.activityCurrency||this.trip.homeCurrency;
        const choices=spendingCurrencyChoices(active);
        this.openSpendingChoices(button,'Display currency',choices,active,value=>{s.activityCurrency=value;});
      }
    });
    this.el.addEventListener('input', event => {
      if(event.target.id!=='spendSearch')return;
      this.state.search=event.target.value;this._activityLimit=60;
      if(!this._searchFrame)this._searchFrame=requestAnimationFrame(()=>{
        this._searchFrame=0;
        if(this.el.isConnected&&this.state.panel==='activity')this.updateActivityList();
      });
    });
    this._online=()=>this.refreshRates(true);
    this._offline=()=>this.updateAmounts();
    this._wake=()=>{if(!document.hidden){this.updateAmounts();this.refreshRates();}};
    window.addEventListener('online',this._online);
    window.addEventListener('offline',this._offline);
    document.addEventListener('visibilitychange',this._wake);
    this.refreshRates();
  }
  updateAmounts(){if(this.state.panel==='activity')this.updateActivityList();else this.rerender();}
}

export { CompanionSpendingView, app_resetSpendingOverview, spendingArc, openSpendingChoiceDrawer, spendingChoiceTrigger, spendingCurrencyChoices, spendingCategory, spendingColor, spendingConversion, spendingCurrencyOptions, spendingDateLabel, spendingMoney, spendingRange, spendingRateLabel, spendingSummary };
