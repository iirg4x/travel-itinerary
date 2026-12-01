import { isoLocal } from './dates.js';
import { SpendingModel } from './spending-model.js';
import { spendingCategory, spendingConversion, spendingCurrencyOptions, spendingDateLabel, spendingMoney } from './spending.js';
import { AppData } from './storage-repository.js';
import { cIcon } from './trip-presenters.js';
import { spendingIcon } from './spending-icons.js';
import { CATS, esc, toast, uid } from './ui-primitives.js';

'use strict';

/* Expense editing uses the existing record format, validation and save lifecycle. */
function app_openExpenseSheet(trip, onDone, existing, options = {}) {
  const editing = !!existing;
  const initialCurrency = editing ? existing.cur : trip.baseCurrency;
  const suggested=options.date,parsedSuggestion=new Date(String(suggested)+'T12:00:00');
  const validSuggestion=/^\d{4}-\d{2}-\d{2}$/.test(suggested||'')&&Number.isFinite(parsedSuggestion.getTime())&&isoLocal(parsedSuggestion)===suggested;
  const date = editing && existing.date ? existing.date : !editing&&validSuggestion ? suggested : this.defaultExpenseDate(trip);
  const category = editing ? existing.cat || 'other' : 'other';
  const categoryOptions = (!CATS[category] ? `<option value="${esc(category)}">${esc(category)}</option>` : '') + Object.entries(CATS).map(([key, value]) => `<option value="${esc(key)}"${key === category ? ' selected' : ''}>${esc(value.label)}</option>`).join('');
  const originalAmount = editing ? String(existing.amt) : '';
  const formattedAmount = editing && Number.isFinite(Number(existing.amt)) ? Number(existing.amt).toFixed(SpendingModel.fractionDigits(initialCurrency)) : originalAmount;
  // Formatting must not round an imported amount merely by opening and saving.
  const amount = Number(formattedAmount) === Number(originalAmount) ? formattedAmount : originalAmount;
  const ui = this.sheet(`<form id="expenseForm" class="expense-form" novalidate>
    <header class="expense-sheet-header"><button type="button" id="exCancel" aria-label="Cancel">${cIcon('close')}</button><h2>${editing ? 'Edit expense' : 'Add expense'}</h2><button type="submit" id="exSave">Save</button></header>
    <p class="expense-form-error" id="exError" role="alert" hidden></p>
    <div class="expense-amount-row"><label class="expense-amount-control"><span class="sr-only">Amount</span><span id="exAmtMeasure" class="expense-amount-measure" aria-hidden="true">${esc(amount || '0.00')}</span><input id="exAmt" name="amount" inputmode="decimal" type="text" placeholder="0.00" autocomplete="off" required value="${esc(amount)}" aria-describedby="exEstimate exError"></label><label class="expense-currency"><span class="sr-only">Currency</span><span class="expense-currency-value" aria-hidden="true"><span id="exCurValue">${esc(initialCurrency)}</span>${cIcon('down')}</span><select id="exCur" name="currency" aria-label="Currency">${spendingCurrencyOptions(this, initialCurrency)}</select></label></div>
    <p class="expense-estimate" id="exEstimate" aria-live="polite"></p>
    <div class="expense-note-field"><label class="sr-only" for="exNote">Note (optional)</label><input id="exNote" name="note" type="text" placeholder="Add a note (optional)" autocomplete="off" value="${editing ? esc(existing.note || '') : ''}"></div>
    <label class="expense-detail-row" for="exDate"><span>Date</span><span class="expense-detail-value" aria-hidden="true"><span id="exDateValue">${esc(spendingDateLabel(date))}</span>${cIcon('chevron')}</span><input id="exDate" name="date" type="date" value="${esc(date)}" required></label>
    <label class="expense-detail-row" for="exCat"><span>Category</span><span class="expense-detail-value" aria-hidden="true"><span id="exCatIcon">${spendingIcon(category)}</span><span id="exCatValue">${esc(spendingCategory(category))}</span>${cIcon('chevron')}</span><select id="exCat" name="category">${categoryOptions}</select></label>
    ${editing ? '<button type="button" class="expense-delete" id="exDel">Delete expense</button>' : ''}
  </form>`);
  ui.sheet.classList.add('expense-sheet');
  const amountEl = ui.$('#exAmt'), currencyEl = ui.$('#exCur'), errorEl = ui.$('#exError');
  const estimate = () => {
    const amount = Number(amountEl.value.trim().replace(',', '.'));
    const value = spendingConversion(this, amount, currencyEl.value, trip.homeCurrency);
    const state = this.fx.describePair?.(currencyEl.value,trip.homeCurrency)?.source || this.fx.status || (this.fx.live ? 'live' : this.fx.fetchedAt ? 'saved' : 'fallback');
    const rateLabel = state === 'live' ? 'live rate' : state === 'saved' ? 'saved rate' : 'estimated rate';
    ui.$('#exEstimate').textContent = amount > 0 && currencyEl.value !== trip.homeCurrency ? (value !== null ? `About ${spendingMoney(value, trip.homeCurrency)} · ${rateLabel}` : 'Conversion unavailable; original amount will be kept.') : '';
  };
  amountEl.addEventListener('input', () => { ui.$('#exAmtMeasure').textContent = amountEl.value || '0.00'; estimate(); });
  currencyEl.addEventListener('change', () => { ui.$('#exCurValue').textContent = currencyEl.value; estimate(); });
  ui.$('#exDate').addEventListener('change', event => { ui.$('#exDateValue').textContent = spendingDateLabel(event.target.value); });
  ui.$('#exCat').addEventListener('change', event => { ui.$('#exCatValue').textContent = spendingCategory(event.target.value); ui.$('#exCatIcon').innerHTML = spendingIcon(event.target.value); });
  estimate();
  ui.$('#exCancel').addEventListener('click', () => {
    if (ui.requestClose) ui.requestClose();
    else if (ui.sheet.dataset.dirty !== 'true' || confirm('Discard this unsaved expense?')) ui.close();
  });
  const fail = message => { errorEl.hidden = false; errorEl.textContent = message; };
  const write=(work)=>typeof AppData==='undefined'?work():AppData.write(()=>ui.isCurrent?.()===false?undefined:work());
  ui.$('#expenseForm').addEventListener('submit', event => {
    event.preventDefault();return write(()=>{
    const raw = amountEl.value.trim();
    const amount = Number(raw.replace(',', '.'));
    if (!/^\d+(?:[.,]\d+)?$/.test(raw) || !Number.isFinite(amount) || amount <= 0) {
      fail('Enter an amount greater than zero.'); amountEl.focus(); return;
    }
    const nextDate = ui.$('#exDate').value;
    const parsedDate = new Date(nextDate + 'T12:00:00');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate) || Number.isNaN(parsedDate.getTime()) || isoLocal(parsedDate) !== nextDate) {
      fail('Choose a valid date.'); ui.$('#exDate').focus(); return;
    }
    const patch = { amt:amount, cur:currencyEl.value, note:ui.$('#exNote').value.trim(), date:nextDate, cat:ui.$('#exCat').value };
    if(typeof AppData!=='undefined'&&!AppData.tripSnapshot().trips[trip.id]){fail('This trip was deleted in another window.');return;}
    const stored = this.expensesFor(trip.id);
    const records = Array.isArray(stored) ? stored.slice() : [];
    if (editing) {
      const index = records.findIndex(item => item.id === existing.id);
      if (index < 0 || JSON.stringify(records[index])!==JSON.stringify(existing)) { fail('This expense changed. Close and reopen it before editing.'); return; }
      records[index] = { ...records[index], ...patch };
    } else records.unshift({ id:uid(), ...patch, ts:Date.now() });
    try {
      this.saveExpenses(trip.id, records);
      toast(editing ? 'Expense updated' : 'Expense added'); if (onDone) onDone(); ui.close();
    } catch (error) { fail(error.message || 'Could not save expense. Your changes are still here.'); }
    });
  });
  const remove = ui.$('#exDel');
  if (remove) remove.addEventListener('click', () => {
    if (!confirm('Delete this expense?')) return;
    return write(()=>{try {
      const records=this.expensesFor(trip.id);
      if(!records.some(item=>item.id===existing.id&&JSON.stringify(item)===JSON.stringify(existing))){fail('This expense changed. Close and reopen it before deleting.');return;}
      this.saveExpenses(trip.id, records.filter(item => item.id !== existing.id));
      toast('Expense removed'); if (onDone) onDone(); ui.close();
    } catch (error) { fail(error.message || 'Could not delete expense.'); }});
  });
  // Keep native keyboards closed until the user chooses a text field.
  if (ui.focus) ui.focus('#exCancel');
};

export { app_openExpenseSheet };
