import { AppMotion } from './motion.js';
import { View } from './router.js';
import { openSpendingChoiceDrawer, spendingChoiceTrigger, spendingConversion, spendingCurrencyChoices, spendingMoney } from './spending.js';
import { AppData } from './storage-repository.js';
import { Storage } from './storage.js';
import { animateTripDayFaces, captureTripDayFaces, centerTripDay, mountTripDayAnchor, mountTripHeader, rememberedTripDay, tripMainHeader, tripPath } from './trip-presenters.js';
import { esc, toast } from './ui-primitives.js';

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
  error(value, from, to) {
    if (!value.valid) return 'Enter a valid amount.';
    if (!value.empty && value.result === null) return `No rate available for ${from} → ${to}.`;
    return '';
  },
  calculate(app, raw, from, to) {
    const amount = this.amount(raw);
    return {...amount, result:amount.value === null ? null : spendingConversion(app, amount.value, from, to)};
  }
});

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
  openCurrencyPicker(side,trigger) {
    const label=side==='from'?'From currency':'To currency';
    openSpendingChoiceDrawer(this.app,trigger,label,spendingCurrencyChoices(this[side],...this.codes),this[side],(value,changed)=>{
      if(!this.isCurrent())return;
      if(changed)this.choose(side==='from'?value:this.from,side==='to'?value:this.to);
      trigger.focus({preventScroll:true});
    });
  }
  render() {
    if (!this.trip) return this.app.notFound();
    return `${tripMainHeader(this.trip,rememberedTripDay(this.app,this.trip))}<section class="currency-converter" aria-labelledby="converterTitle">
      <h2 id="converterTitle" class="sr-only">Converter</h2>
      <div class="converter-cards">
        <div class="converter-card converter-card-input">
          <a class="converter-credit" href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer" aria-label="Rates by Exchange Rate API" title="Rates by Exchange Rate API"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".65" fill="currentColor" stroke="none"/></svg><span class="sr-only">Rates by Exchange Rate API</span></a>
          <button type="button" class="converter-clear" data-converter-key="clear">Clear</button>
          ${spendingChoiceTrigger('converterFrom','From currency',this.from,this.from,true)}
          <div class="converter-quantity"><input id="converterAmount" class="converter-amount" type="text" inputmode="none" autocomplete="off" spellcheck="false" value="${esc(this.state.amount)}" placeholder="0" aria-label="From amount" aria-describedby="converterError"></div>
        </div>
        <div class="converter-card converter-card-output">
          ${spendingChoiceTrigger('converterTo','To currency',this.to,this.to,true)}
          <div class="converter-quantity"><input id="converterResult" class="converter-result" type="text" inputmode="none" autocomplete="off" spellcheck="false" placeholder="—" aria-label="To amount" aria-describedby="converterError"></div>
        </div>
      </div>
      <p id="converterError" class="converter-error" role="alert" hidden></p>
      <output id="converterAnnouncement" class="sr-only" aria-live="polite"></output>
      <div class="converter-controls">
        <div class="converter-keypad" role="group" aria-label="Number keypad">${['1','2','3','4','5','6','7','8','9','.','0','backspace'].map(key=>`<button type="button" data-converter-key="${key}" aria-label="${key==='backspace'?'Backspace':key==='.'?'Decimal point':key}">${key==='backspace'?converterBackspace:key}</button>`).join('')}</div>
      </div>
    </section>`;
  }
  isCurrent() { return this._mounted && this.el?.isConnected && this.app.router.current === this; }
  mount() {
    if (!this.trip) return;
    this._mounted = true;
    mountTripHeader(this.el,this.app,this.trip);
    this._disposeDayAnchor=mountTripDayAnchor(this.el);
    this.el.querySelectorAll('.trip-main-header [data-day]').forEach(button=>button.onclick=()=>{
      if(!this.isCurrent())return;
      const day=Number(button.dataset.day);
      if(day!==rememberedTripDay(this.app,this.trip)){
        const faces=captureTripDayFaces(this.el);
        this.app.setLastDay(this.trip.id,day);
        this.el.querySelectorAll('.trip-main-header [data-day]').forEach(tile=>{
          const selected=tile===button;
          tile.classList.toggle('selected',selected);
          tile.setAttribute('aria-current',selected?'date':'false');
        });
        animateTripDayFaces(this.el,faces);
      }
      centerTripDay(this.el,{smooth:!AppMotion.reduced()});
    });
    this.assignAmountFields();
    this.fromEl = this.el.querySelector('#converterFrom');
    this.toEl = this.el.querySelector('#converterTo');
    for(const [side,field] of Object.entries(this.amountFields)){
      field.addEventListener('focus',()=>this.activate(side));
      field.addEventListener('input',()=>{this.state.active=side;this.state.amount=field.value;this.update();});
    }
    this.fromEl.addEventListener('click', () => this.openCurrencyPicker('from',this.fromEl));
    this.toEl.addEventListener('click', () => this.openCurrencyPicker('to',this.toEl));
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
    for(const [button,code,name] of [[this.fromEl,this.from,'From currency'],[this.toEl,this.to,'To currency']]){
      button.querySelector('[data-choice-value]').textContent=code;
      button.setAttribute('aria-label',name+': '+code);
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
    const error=this.el.querySelector('#converterError');
    const message=ConverterModel.error(value,this[active],this[computed]);
    if(error.textContent!==message)error.textContent=message;
    error.hidden=!message;
  }

  refreshRates() {
    if (!this.isCurrent() || navigator.onLine === false || this._refreshing) return;
    this._refreshing = true;
    Promise.resolve(this.app.fx.refresh()).then(() => this.update()).catch(() => {}).finally(() => { this._refreshing = false; });
  }
  unmount() {
    this._mounted = false;
    this._disposeDayAnchor?.();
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
