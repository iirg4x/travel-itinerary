'use strict';

/* Expense editing uses the existing record format, validation and save lifecycle. */
App.prototype.openExpenseSheet = function(trip, onDone, existing) {
  const editing = !!existing;
  const initialCurrency = editing ? existing.cur : trip.baseCurrency;
  const date = editing && existing.date ? existing.date : this.defaultExpenseDate(trip);
  const category = editing ? existing.cat || 'other' : 'other';
  const categoryOptions = (!CATS[category] ? `<option value="${esc(category)}">${esc(category)}</option>` : '') + Object.entries(CATS).map(([key, value]) => `<option value="${esc(key)}"${key === category ? ' selected' : ''}>${esc(value.label)}</option>`).join('');
  const ui = this.sheet(`<form id="expenseForm" class="expense-form" novalidate>
    <header class="expense-sheet-header"><button type="button" id="exCancel">Cancel</button><h2>${editing ? 'Edit expense' : 'Add expense'}</h2><button type="submit" id="exSave">Save</button></header>
    <p class="expense-form-error" id="exError" role="alert" hidden></p>
    <label class="expense-field-label" for="exAmt">Amount</label>
    <div class="expense-amount-row"><input id="exAmt" name="amount" inputmode="decimal" type="text" placeholder="0.00" autocomplete="off" required value="${editing ? esc(existing.amt) : ''}" aria-describedby="exEstimate exError"><label class="expense-currency"><span class="sr-only">Currency</span><select id="exCur" name="currency" aria-label="Currency">${spendingCurrencyOptions(this, initialCurrency)}</select>${cIcon('down')}</label></div>
    <p class="expense-estimate" id="exEstimate" aria-live="polite"></p>
    <div class="expense-note-field"><label class="expense-field-label" for="exNote">Note <span>(optional)</span></label><input id="exNote" name="note" type="text" placeholder="What was it for?" autocomplete="off" value="${editing ? esc(existing.note || '') : ''}"></div>
    <details class="expense-more"><summary><span>Date and category</span>${cIcon('down')}</summary><div class="expense-more-fields"><div class="form-row"><label for="exDate">Date</label><input id="exDate" name="date" type="date" value="${esc(date)}" required></div><div class="form-row"><label for="exCat">Category</label><select id="exCat" name="category">${categoryOptions}</select></div></div></details>
    ${editing ? '<button type="button" class="expense-delete" id="exDel">Delete expense</button>' : ''}
  </form>`);
  ui.sheet.classList.add('expense-sheet');
  const amountEl = ui.$('#exAmt'), currencyEl = ui.$('#exCur'), errorEl = ui.$('#exError');
  const estimate = () => {
    const amount = Number(amountEl.value.trim().replace(',', '.'));
    const value = spendingConversion(this, amount, currencyEl.value, trip.homeCurrency);
    const state = this.fx.status || (this.fx.live ? 'live' : this.fx.fetchedAt ? 'saved' : 'fallback');
    const rateLabel = state === 'live' ? 'live rate' : state === 'saved' ? 'saved rate' : 'estimated rate';
    ui.$('#exEstimate').textContent = amount > 0 && currencyEl.value !== trip.homeCurrency ? (value !== null ? `About ${spendingMoney(value, trip.homeCurrency)} · ${rateLabel}` : 'Conversion unavailable; original amount will be kept.') : '';
  };
  amountEl.addEventListener('input', estimate);
  currencyEl.addEventListener('change', estimate);
  estimate();
  ui.$('#exCancel').addEventListener('click', () => {
    if (ui.requestClose) ui.requestClose();
    else if (ui.sheet.dataset.dirty !== 'true' || confirm('Discard this unsaved expense?')) ui.close();
  });
  const fail = message => { errorEl.hidden = false; errorEl.textContent = message; };
  ui.$('#expenseForm').addEventListener('submit', event => {
    event.preventDefault();
    const raw = amountEl.value.trim();
    const amount = Number(raw.replace(',', '.'));
    if (!/^\d+(?:[.,]\d+)?$/.test(raw) || !Number.isFinite(amount) || amount <= 0) {
      fail('Enter an amount greater than zero.'); amountEl.focus(); return;
    }
    const nextDate = ui.$('#exDate').value;
    const parsedDate = new Date(nextDate + 'T12:00:00');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate) || Number.isNaN(parsedDate.getTime()) || isoLocal(parsedDate) !== nextDate) {
      fail('Choose a valid date.'); ui.$('.expense-more').open = true; ui.$('#exDate').focus(); return;
    }
    const patch = { amt:amount, cur:currencyEl.value, note:ui.$('#exNote').value.trim(), date:nextDate, cat:ui.$('#exCat').value };
    const stored = this.expensesFor(trip.id);
    const records = Array.isArray(stored) ? stored.slice() : [];
    if (editing) {
      const index = records.findIndex(item => item.id === existing.id);
      if (index < 0) { fail('This expense is no longer available. Close and try again.'); return; }
      records[index] = { ...records[index], ...patch };
    } else records.unshift({ id:uid(), ...patch, ts:Date.now() });
    try {
      this.saveExpenses(trip.id, records);
      toast(editing ? 'Expense updated' : 'Expense added'); if (onDone) onDone(); ui.close();
    } catch (error) { fail(error.message || 'Could not save expense. Your changes are still here.'); }
  });
  const remove = ui.$('#exDel');
  if (remove) remove.addEventListener('click', () => {
    if (!confirm('Delete this expense?')) return;
    try {
      this.saveExpenses(trip.id, this.expensesFor(trip.id).filter(item => item.id !== existing.id));
      toast('Expense removed'); if (onDone) onDone(); ui.close();
    } catch (error) { fail(error.message || 'Could not delete expense.'); }
  });
  if (ui.focus) ui.focus('#exAmt');
};
