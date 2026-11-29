import { AppMotion } from './motion.js';
import { View } from './router.js';
import { spendingConversion, spendingMoney } from './spending.js';
import { AppData } from './storage-repository.js';
import { Storage } from './storage.js';
import { cIcon, tripPath } from './trip-presenters.js';
import { CURRENCIES, esc, toast } from './ui-primitives.js';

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

let currencyNames;
function converterCurrencyName(code) {
  if (code==='AED') return 'UAE dirham';
  if (code==='CHF') return 'Swiss franc';
  if (!/^[A-Z]{3}$/.test(code)) return '';
  if (typeof Intl.DisplayNames!=='function') return '';
  currencyNames ||= new Intl.DisplayNames(['en'],{type:'currency',fallback:'none'});
  const name=currencyNames.of(code);
  return name || '';
}
const converterBackspace='<svg class="ic" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 12 7-8h14a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H9Z"/><path d="m14 9 6 6m0-6-6 6"/></svg>';

class CompactConverterView extends View {
  constructor(app, params) {
    super(app, params);
    this.trip = app.store.get(params.id);
    this.title = 'Converter'; this.tab = 'convert'; this.companion = true; this.showBack = false;
    app._converterStates = app._converterStates || new Map();
    if (!app._converterStates.has(params.id)) app._converterStates.set(params.id, {amount:'100',active:'from'});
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
    return `<label class="converter-currency"><span class="converter-currency-value" aria-hidden="true"><span class="converter-code"><span data-code>${esc(code)}</span>${cIcon('down')}</span><span data-currency-name>${esc(converterCurrencyName(code))}</span></span><select id="${id}" aria-label="${label}">${this.options(code)}</select></label>`;
  }
  render() {
    if (!this.trip) return this.app.notFound();
    return `<section class="currency-converter" aria-labelledby="converterTitle">
      <h1 id="converterTitle" class="sr-only">Converter</h1>
      <div class="converter-cards">
        <div class="converter-card converter-card-input">
          <button type="button" class="converter-clear" data-converter-key="clear">Clear</button>
          ${this.picker('converterFrom', this.from, 'From currency')}
          <div class="converter-quantity"><input id="converterAmount" class="converter-amount" type="text" inputmode="none" autocomplete="off" spellcheck="false" value="${esc(this.state.amount)}" placeholder="0" aria-label="From amount" aria-describedby="converterRate converterError"></div>
        </div>
        <div class="converter-card converter-card-output">
          ${this.picker('converterTo', this.to, 'To currency')}
          <div class="converter-quantity"><input id="converterResult" class="converter-result" type="text" inputmode="none" autocomplete="off" spellcheck="false" placeholder="—" aria-label="To amount" aria-describedby="converterRate converterError"></div>
        </div>
      </div>
      <output id="converterAnnouncement" class="sr-only" aria-live="polite"></output>
      <div class="converter-controls">
        <div class="converter-keypad" role="group" aria-label="Number keypad">${['1','2','3','4','5','6','7','8','9','.','0','backspace'].map(key=>`<button type="button" data-converter-key="${key}" aria-label="${key==='backspace'?'Backspace':key==='.'?'Decimal point':key}">${key==='backspace'?converterBackspace:key}</button>`).join('')}</div>
        <div class="converter-meta"><p id="converterError" class="converter-error" role="alert" hidden></p>
          <p id="converterRate" class="converter-rate"></p><div class="converter-source"><span id="converterFetched" class="converter-fetched"></span><a href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer">Rates by Exchange Rate API</a></div>
        </div>
      </div>
    </section>`;
  }
  isCurrent() { return this._mounted && this.el?.isConnected && this.app.router.current === this; }
  mount() {
    if (!this.trip) return;
    this._mounted = true;
    this.assignAmountFields();
    this.fromEl = this.el.querySelector('#converterFrom');
    this.toEl = this.el.querySelector('#converterTo');
    for(const [side,field] of Object.entries(this.amountFields)){
      field.addEventListener('focus',()=>this.activate(side));
      field.addEventListener('input',()=>{this.state.active=side;this.state.amount=field.value;this.update();});
    }
    this.fromEl.addEventListener('change', () => this.choose(this.fromEl.value, this.to));
    this.toEl.addEventListener('change', () => this.choose(this.from, this.toEl.value));
    this.el.querySelectorAll('[data-converter-key]').forEach(button=>button.addEventListener('click',()=>this.enter(ConverterModel.key(this.state.amount,button.dataset.converterKey))));

    this._online = () => { this.update(); this.refreshRates(); };
    this._offline = () => this.update();
    window.addEventListener('online', this._online);
    window.addEventListener('offline', this._offline);
    this.update();
    // The native keyboard stays closed on entry. A cached table works without
    // a network request; refresh only the existing provider when online.
    this.refreshRates();
  }
  assignAmountFields(){
    this.amountFields={from:this.el.querySelector('#converterAmount'),to:this.el.querySelector('#converterResult')};
  }
  activate(side){
    if(side===this.state.active)return;
    this.state.amount=this.amountFields[side].dataset.editableValue||'';
    this.state.active=side;
    this.update();
  }
  enter(amount) {
    this.state.amount=amount;this.update();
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
    this.assignAmountFields();
    this.fromEl=this.el.querySelector('#converterFrom');this.toEl=this.el.querySelector('#converterTo');
    for (const picker of [this.fromEl,this.toEl]) {
      const label=picker.closest('label');
      label.querySelector('[data-code]').textContent=picker.value;
      label.querySelector('[data-currency-name]').textContent=converterCurrencyName(picker.value);
    }
    const active=this.state.active==='to'?'to':'from',computed=active==='from'?'to':'from';
    const value=ConverterModel.calculate(this.app,this.state.amount,this[active],this[computed]);
    const formatted=spendingMoney(value.result,this[computed]);
    const number=formatted==='—'?'':formatted.slice(this[computed].length+1);
    const paint=(selector,commit)=>{
      const region=this.el.querySelector(selector);
      // Currency changes fade the result in place. Typing, keypad input and
      // refreshes remain immediate, including while a prior fade is active.
      if(animate&&typeof AppMotion!=='undefined'&&AppMotion.fadeContent&&region)return AppMotion.fadeContent(region,commit);
      if(typeof AppMotion!=='undefined'&&region)AppMotion.cancelFade?.(region);
      commit();
    };
    const editable=this.amountFields[active],calculated=this.amountFields[computed];
    if(editable.value!==this.state.amount)editable.value=this.state.amount;
    editable.dataset.editableValue=this.state.amount;
    editable.placeholder='0';
    editable.setAttribute('aria-invalid',String(!value.valid));
    editable.style.setProperty('--value-length',String(Math.max(5,editable.value.length)));
    AppMotion.cancelFade?.(editable.parentElement);
    paint(computed==='to'?'.converter-card-output .converter-quantity':'.converter-card-input .converter-quantity',()=>{
      if(calculated.value!==number)calculated.value=number;
      calculated.dataset.editableValue=number.replace(/,/g,'');
      calculated.placeholder='—';
      calculated.setAttribute('aria-invalid','false');
      calculated.style.setProperty('--value-length',String(Math.max(5,number.length)));
      this.el.querySelector('#converterAnnouncement').textContent=number?number+' '+this[computed]:'';
    });
    paint('.converter-meta',()=>{
      const fetched=this.el.querySelector('#converterFetched');fetched.textContent=this.from===this.to?'':ConverterModel.fetchedAt(this.app,this.from,this.to);fetched.hidden=!fetched.textContent;
      const error=this.el.querySelector('#converterError');error.hidden=value.valid;error.textContent=value.valid?'':'Enter a valid amount.';
      this.el.querySelector('#converterRate').textContent=ConverterModel.rate(this.app,this[active],this[computed],navigator.onLine);
    });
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
