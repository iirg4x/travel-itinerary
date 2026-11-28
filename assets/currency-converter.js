'use strict';

/* A local calculator over the app's existing FX table. It never creates expenses. */
App.prototype.openCurrencyConverter = function(trip, displayCurrency) {
  const from = trip.baseCurrency || displayCurrency || 'AED';
  const target = displayCurrency || trip.homeCurrency || 'AED';
  const to = target !== from ? target : from !== 'AED' ? 'AED' : 'EUR';
  const currencyPicker = (id, code, label) => `<label class="converter-currency"><span class="converter-currency-value" aria-hidden="true"><span data-code>${esc(code)}</span>${cIcon('down')}</span><select id="${id}" aria-label="${label}">${spendingCurrencyOptions(this, code)}</select></label>`;
  const ui = this.sheet(`<section class="currency-converter" aria-labelledby="converterTitle">
    <header class="converter-header"><button type="button" id="converterClose" aria-label="Close currency converter">${cIcon('close')}</button><h2 id="converterTitle">Currency converter</h2><span aria-hidden="true"></span></header>
    <div class="converter-side"><label class="converter-label" for="converterAmount">From</label><div class="converter-value-row"><input id="converterAmount" type="text" inputmode="decimal" autocomplete="off" value="1" aria-label="Amount to convert" aria-describedby="converterRate converterError">${currencyPicker('converterFrom',from,'From currency')}</div></div>
    <div class="converter-divider"><button type="button" id="converterSwap" aria-label="Swap currencies">${svg('exchange')}</button></div>
    <div class="converter-side"><span class="converter-label">To</span><div class="converter-value-row"><output id="converterResult" aria-label="Converted amount" aria-live="polite"></output>${currencyPicker('converterTo',to,'To currency')}</div></div>
    <p id="converterError" class="converter-error" role="alert" hidden></p>
    <p id="converterRate" class="converter-rate"></p>
  </section>`);
  ui.sheet.classList.add('converter-sheet');
  ui.sheet.dataset.autosave = 'true';
  const amount = ui.$('#converterAmount'), fromEl = ui.$('#converterFrom'), toEl = ui.$('#converterTo');
  const result = ui.$('#converterResult'), rate = ui.$('#converterRate'), error = ui.$('#converterError');
  const initialCodes = [...new Set([from,to].filter(Boolean))];
  const options = selected => initialCodes.filter(code => !CURRENCIES.includes(code)).map(code => `<option value="${esc(code)}"${code === selected ? ' selected' : ''}>${esc(code)}</option>`).join('') + this.currencyOptions(selected);
  // Include unknown imported currencies in both native pickers so swapping never
  // silently drops a code whose conversion is unavailable.
  fromEl.innerHTML = options(from); toEl.innerHTML = options(to);
  const update = () => {
    if (!ui.isCurrent()) return;
    for (const picker of [fromEl, toEl]) picker.closest('label').querySelector('[data-code]').textContent = picker.value;
    const raw = amount.value.trim();
    const valid = /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(raw) && Number.isFinite(Number(raw.replace(',', '.')));
    const value = valid ? spendingConversion(this, Number(raw.replace(',', '.')), fromEl.value, toEl.value) : null;
    const number = value === null ? '—' : spendingMoney(value, toEl.value).slice(toEl.value.length + 1);
    result.textContent = number;
    error.hidden = !raw || valid;
    error.textContent = !raw || valid ? '' : 'Enter a valid amount.';
    amount.setAttribute('aria-invalid', raw && !valid ? 'true' : 'false');
    if (fromEl.value === toEl.value) { rate.textContent = 'Same currency'; return; }
    const one = spendingConversion(this, 1, fromEl.value, toEl.value);
    if (one === null) { rate.textContent = `No rate available for ${fromEl.value} → ${toEl.value}.`; return; }
    const sources = [fromEl.value,toEl.value].filter(code=>code!=='CHF').map(code=>this.fx.rateSources[code] || 'fallback');
    const state = sources.includes('fallback') ? 'fallback' : sources.includes('saved') || navigator.onLine === false ? 'saved' : 'live';
    const source = state === 'live' ? 'Live rate' : state === 'saved' ? 'Saved rate' : 'Estimated rate';
    const unitRate = one.toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:6 });
    rate.textContent = `1 ${fromEl.value} = ${toEl.value} ${unitRate} · ${source}${state === 'fallback' ? '' : ' estimate'}`;
  };
  amount.addEventListener('input', update);
  fromEl.addEventListener('change', update);
  toEl.addEventListener('change', update);
  ui.$('#converterSwap').addEventListener('click', () => { const previous = fromEl.value; fromEl.value = toEl.value; toEl.value = previous; update(); });
  ui.$('#converterClose').addEventListener('click', () => ui.close());
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  ui.closed.then(() => { window.removeEventListener('online', update); window.removeEventListener('offline', update); });
  update();
  // Keep the native keyboard closed on entry. The current table works offline;
  // a successful refresh uses the same existing provider and cache as the app.
  this.fx.refresh().then(() => update());
};
