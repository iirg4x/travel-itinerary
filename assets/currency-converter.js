import { AppMotion } from './motion.js';
import { View } from './router.js';
import { spendingConversion, spendingMoney } from './spending.js';
import { AppData } from './storage-repository.js';
import { Storage } from './storage.js';
import { cIcon, tripPath } from './trip-presenters.js';
import { CURRENCIES, esc, svg, toast } from './ui-primitives.js';

'use strict';

/* A local calculator over the app's existing FX table. It never creates expenses. */
const ConverterModel = Object.freeze({
  amount(raw) {
    const text = String(raw == null ? '' : raw).trim();
    if (!text) return {empty:true, valid:true, value:null};
    const valid = /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text) && Number.isFinite(Number(text.replace(',', '.')));
    return {empty:false, valid, value:valid ? Number(text.replace(',', '.')) : null};
  },
  key(raw, key) {
    let value=String(raw == null ? '' : raw);
    if(key==='clear')return '';
    if(key==='backspace')return value.slice(0,-1);
    if(key==='.')return /[.,]/.test(value)?value:(value||'0')+'.';
    if(!/^\d$/.test(key))return value;
    return value==='0'?key:value+key;
  },
  fetchedAt(app, from, to) {
    if(from&&to&&app.fx.describePair){
      const pair=app.fx.describePair(from,to);
      const date=at=>new Date(at).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
      if(pair.quotedAt)return 'Oldest quote '+date(pair.quotedAt);
      if(pair.fetchedAt)return 'Quote time unavailable · oldest fetch '+date(pair.fetchedAt);
      return '';
    }
    if(from&&to&&(from===to||spendingConversion(app,1,from,to)===null||[from,to].filter(code=>code!=='CHF').some(code=>!app.fx.rateSources?.[code]||app.fx.rateSources[code]==='fallback')))return '';
    const at=Number(app.fx.fetchedAt);
    if(!Number.isFinite(at)||at<=0||at>Date.now()+60000)return '';
    return 'Table fetched '+new Date(at).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
  },
  rate(app, from, to, online) {
    if (from === to) return 'Same currency';
    const one = spendingConversion(app, 1, from, to);
    if (one === null) return `No rate available for ${from} → ${to}.`;
    const sources = [from,to].filter(code => code !== 'CHF').map(code => app.fx.rateSources?.[code] || 'fallback');
    const state=app.fx.describePair?.(from,to,{online})?.source ?? (sources.includes('fallback') ? 'fallback' : sources.includes('saved') || online === false ? 'saved' : 'live');
    const source = state === 'live' ? 'Live rate' : state === 'saved' ? 'Saved rate' : 'Estimated rate';
    const unit = one.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:6});
    return `1 ${from} = ${to} ${unit} · ${source}${state === 'fallback' ? '' : ' estimate'}`;
  },
  calculate(app, raw, from, to) {
    const amount = this.amount(raw);
    return {...amount, result:amount.value === null ? null : spendingConversion(app, amount.value, from, to)};
  }
});

class CompactConverterView extends View {
  constructor(app, params) {
    super(app, params);
    this.trip = app.store.get(params.id);
    this.title = 'Converter'; this.tab = 'convert'; this.companion = true; this.showBack = false;
    app._converterStates = app._converterStates || new Map();
    if (!app._converterStates.has(params.id)) app._converterStates.set(params.id, {amount:'100'});
    this.state = app._converterStates.get(params.id);
    const preferred = app._converterDefaultTo?.get(params.id);
    this.from = Storage.get('conv_from_' + params.id) || this.trip?.baseCurrency || 'AED';
    const target = preferred || this.trip?.homeCurrency || 'AED';
    this.to = Storage.get('conv_to_' + params.id) || (target !== this.from ? target : this.from !== 'AED' ? 'AED' : 'EUR');
    this.codes = [...new Set([this.from, this.to])];
  }
  build() {
    const el = super.build();
    el.classList.add('companion-view', 'converter-view');
    return el;
  }
  options(selected) {
    // Preserve unknown imported currencies in both native pickers, including
    // after swap. A missing conversion stays missing rather than changing code.
    return this.codes.filter(code => !CURRENCIES.includes(code)).map(code => `<option value="${esc(code)}"${code === selected ? ' selected' : ''}>${esc(code)}</option>`).join('') + this.app.currencyOptions(selected);
  }
  picker(id, code, label) {
    return `<label class="converter-currency"><span class="converter-currency-value" aria-hidden="true"><span data-code>${esc(code)}</span>${cIcon('down')}</span><select id="${id}" aria-label="${label}">${this.options(code)}</select></label>`;
  }
  render() {
    if (!this.trip) return this.app.notFound();
    return `<section class="currency-converter" aria-labelledby="converterTitle">
      <h1 id="converterTitle" class="sr-only">Converter</h1>
      <div class="converter-display"><output id="converterResult" class="converter-result" aria-label="Converted amount" aria-live="polite"></output><p id="converterEquation" class="converter-equation"></p></div>
      <label class="converter-amount-row" for="converterAmount"><span>Amount</span><input id="converterAmount" class="converter-amount" type="text" inputmode="decimal" autocomplete="off" value="${esc(this.state.amount)}" aria-label="Amount to convert" aria-describedby="converterRate converterError"></label>
      <div class="converter-controls"><div class="converter-pair"><div><span class="converter-label">From</span>${this.picker('converterFrom', this.from, 'From currency')}</div><button type="button" id="converterSwap" aria-label="Swap currencies">${svg('exchange')}</button><div><span class="converter-label">To</span>${this.picker('converterTo', this.to, 'To currency')}</div></div>
      <div class="converter-keypad" role="group" aria-label="Number keypad">${['7','8','9','4','5','6','1','2','3','.','0','backspace'].map(key=>`<button type="button" data-converter-key="${key}" aria-label="${key==='backspace'?'Backspace':key==='.'?'Decimal point':key}">${key==='backspace'?'⌫':key}</button>`).join('')}</div>
      <div class="converter-presets" role="group" aria-label="Quick amounts">${['10','50','100','500','1000'].map(amount=>`<button type="button" data-converter-amount="${amount}">${Number(amount).toLocaleString('en-US')}</button>`).join('')}<button type="button" data-converter-key="clear">Clear</button></div></div>
      <div class="converter-meta"><p id="converterError" class="converter-error" role="alert" hidden></p>
      <p id="converterRate" class="converter-rate"></p><p id="converterFetched" class="converter-fetched"></p><a class="converter-fetched" href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer">Rates by Exchange Rate API</a></div>
    </section>`;
  }
  isCurrent() { return this._mounted && this.el?.isConnected && this.app.router.current === this; }
  mount() {
    if (!this.trip) return;
    this._mounted = true;
    this.amountEl = this.el.querySelector('#converterAmount');
    this.fromEl = this.el.querySelector('#converterFrom');
    this.toEl = this.el.querySelector('#converterTo');
    this.amountEl.addEventListener('input', () => { this.state.amount = this.amountEl.value; this.update(); });
    this.fromEl.addEventListener('change', () => this.choose(this.fromEl.value, this.to));
    this.toEl.addEventListener('change', () => this.choose(this.from, this.toEl.value));
    this.el.querySelector('#converterSwap').addEventListener('click', () => this.choose(this.to, this.from));
    this.el.querySelectorAll('[data-converter-key]').forEach(button=>button.addEventListener('click',()=>this.enter(ConverterModel.key(this.state.amount,button.dataset.converterKey))));
    this.el.querySelectorAll('[data-converter-amount]').forEach(button=>button.addEventListener('click',()=>this.enter(button.dataset.converterAmount)));

    this._online = () => { this.update(); this.refreshRates(); };
    this._offline = () => this.update();
    window.addEventListener('online', this._online);
    window.addEventListener('offline', this._offline);
    this.update();
    // The native keyboard stays closed on entry. A cached table works without
    // a network request; refresh only the existing provider when online.
    this.refreshRates();
  }
  enter(amount) {
    this.state.amount=amount;this.amountEl.value=amount;this.update();
  }
  choose(from, to) {
    const previous = {from:this.from, to:this.to};
    try {
      // The existing atomic helper keeps the remembered pair consistent when
      // storage is full or blocked. No expense or trip records are touched.
      AppData.commit({['conv_from_' + this.params.id]:from, ['conv_to_' + this.params.id]:to});
      this.from = from; this.to = to;
    } catch (error) {
      this.from = previous.from; this.to = previous.to;
      toast(error.message);
    }
    this.fromEl.value = this.from; this.toEl.value = this.to;
    this.update({animate:this.from!==previous.from||this.to!==previous.to});
  }
  update(options) {
    if (!this.isCurrent()) return;
    this.paintValues(options);
  }
  // Also paints a read-only swipe preview without mounting or requesting rates.
  paintValues({animate=false}={}) {
    this.amountEl=this.el.querySelector('#converterAmount');
    this.fromEl=this.el.querySelector('#converterFrom');this.toEl=this.el.querySelector('#converterTo');
    for (const picker of [this.fromEl,this.toEl]) picker.closest('label').querySelector('[data-code]').textContent = picker.value;
    const value = ConverterModel.calculate(this.app, this.amountEl.value, this.from, this.to);
    const paint=(selector,commit)=>{
      const region=this.el.querySelector(selector);
      // Currency changes fade the result in place. Typing, keypad input and
      // refreshes remain immediate, including while a prior fade is active.
      if(animate&&typeof AppMotion!=='undefined'&&AppMotion.fadeContent&&region)return AppMotion.fadeContent(region,commit);
      if(typeof AppMotion!=='undefined'&&region)AppMotion.cancelFade?.(region);
      commit();
    };
    paint('.converter-display',()=>{
      this.el.querySelector('#converterResult').textContent=value.result===null?'—':spendingMoney(value.result,this.to);
      this.el.querySelector('#converterEquation').textContent=value.value===null?'':spendingMoney(value.value,this.from)+' =';
    });
    paint('.converter-meta',()=>{
      const fetched=this.el.querySelector('#converterFetched');fetched.textContent=this.from===this.to?'':ConverterModel.fetchedAt(this.app,this.from,this.to);fetched.hidden=!fetched.textContent;
      const error=this.el.querySelector('#converterError');error.hidden=value.valid;error.textContent=value.valid?'':'Enter a valid amount.';
      this.el.querySelector('#converterRate').textContent=ConverterModel.rate(this.app,this.from,this.to,navigator.onLine);
    });
    this.amountEl.setAttribute('aria-invalid',value.valid?'false':'true');
  }

  refreshRates() {
    if (!this.isCurrent() || navigator.onLine === false || this._refreshing) return;
    this._refreshing = true;
    Promise.resolve(this.app.fx.refresh()).then(() => this.update()).catch(() => {}).finally(() => { this._refreshing = false; });
  }
  unmount() {
    this._mounted = false;
    window.removeEventListener('online', this._online);
    window.removeEventListener('offline', this._offline);
  }
}

// Legacy menus and links converge on the same persistent tab, without opening
// a second calculator or introducing a sheet-specific currency preference.
function app_openCurrencyConverter(trip, displayCurrency) {
  if (!trip?.id) return;
  if (displayCurrency && !Storage.get('conv_to_' + trip.id)) {
    this._converterDefaultTo = this._converterDefaultTo || new Map();
    this._converterDefaultTo.set(trip.id, displayCurrency);
  }
  this.router.go(tripPath(trip.id, 'currency'));
};

export { CompactConverterView, ConverterModel, app_openCurrencyConverter };
