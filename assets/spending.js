'use strict';

/* The spending companion keeps the existing expense records and FX model intact. */
function spendingMoney(amount, currency) {
  if (!Number.isFinite(Number(amount))) return '—';
  return (currency ? currency + ' ' : '') + Number(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  });
}
function spendingCurrencyOptions(app, selected) {
  const known = CURRENCIES.includes(selected);
  return (!known && selected ? `<option value="${esc(selected)}" selected>${esc(selected)}</option>` : '') + app.currencyOptions(selected);
}
function spendingDateLabel(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return value || 'Undated';
  const date = new Date(value + 'T12:00:00');
  return Number.isNaN(date.getTime()) ? value : `${date.getDate()} ${MO[date.getMonth()]}`;
}
function spendingRange(trip) {
  const start = trip.start, end = trip.end;
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '';
  if (start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()) {
    return `${start.getDate()}–${end.getDate()} ${MO[end.getMonth()]} ${end.getFullYear()}`;
  }
  return `${spendingDateLabel(trip.startDate)} ${start.getFullYear()} – ${spendingDateLabel(trip.endDate)} ${end.getFullYear()}`;
}
function spendingIcon(category) {
  if (category === 'tickets') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 8 9-5 9 5H3Zm2 3v8m5-8v8m4-8v8m5-8v8M3 21h18"/></svg>';
  const map = {hotel:'bed', food:'food', groceries:'food', transport:'train', flight:'train', other:'wallet'};
  return typeof cIcon === 'function' ? cIcon(map[category] || 'wallet') : svg((CATS[category] || CATS.other).icon);
}
function spendingConversion(app, amount, from, to) {
  const number = Number(amount);
  if (!Number.isFinite(number)) return null;
  if (from === to) return number;
  const result = app.fx.convert(number, from, to);
  return Number.isFinite(result) ? result : null;
}
function spendingSummary(app, trip, expenses) {
  let total = 0, unavailable = 0;
  expenses.forEach(expense => {
    const converted = spendingConversion(app, expense.amt, expense.cur, trip.homeCurrency);
    if (converted === null) unavailable += 1;
    else total += converted;
  });
  return { total, unavailable };
}
function spendingRateLabel(app, trip, expenses) {
  const foreign = [...new Set(expenses.map(e => e.cur).filter(c => c && c !== trip.homeCurrency))];
  const from = foreign.length === 1 ? foreign[0] : trip.baseCurrency;
  if (!foreign.length && expenses.length) return `Amounts in ${trip.homeCurrency}`;
  const status = app.fx.status || (app.fx.live ? 'live' : app.fx.fetchedAt ? 'saved' : 'fallback');
  const title = status === 'live' ? 'Live rate' : status === 'saved' ? 'Saved rate' : 'Estimated rate';
  if (foreign.length > 1) return `${title}s · Totals in ${trip.homeCurrency}`;
  const rate = spendingConversion(app, 1, from, trip.homeCurrency);
  return rate === null ? `Conversion unavailable for ${from}` : `${title} · 1 ${from} = ${spendingMoney(rate)} ${trip.homeCurrency}`;
}

class CompanionSpendingView extends View {
  constructor(app, params) {
    super(app, params);
    this.trip = app.store.get(params.id);
    this.title = 'Spending';
    this.tab = 'spend';
    this.companion = true;
    this.showBack = false;
  }
  build() {
    const el = super.build();
    el.classList.add('companion-view', 'spending-view');
    return el;
  }
  records() {
    const stored = this.app.expensesFor(this.trip.id);
    return (Array.isArray(stored) ? stored : []).filter(e => e && typeof e === 'object').slice().sort(this.app._expCmp);
  }
  render() {
    const t = this.trip;
    if (!t) return this.app.notFound();
    const expenses = this.records();
    const summary = spendingSummary(this.app, t, expenses);
    const groups = new Map();
    expenses.forEach(e => {
      const date = e.date || '';
      if (!groups.has(date)) groups.set(date, []);
      groups.get(date).push(e);
    });
    const ledger = [...groups].map(([date, rows]) => `<section class="spend-group" aria-label="${esc(spendingDateLabel(date))}">
      <h3 class="spend-date">${esc(spendingDateLabel(date))}</h3>
      ${rows.map(e => {
        const converted = spendingConversion(this.app, e.amt, e.cur, t.homeCurrency);
        const label = e.note || (CATS[e.cat] || CATS.other).label;
        return `<button type="button" class="spend-row" data-expense-id="${esc(e.id)}" aria-label="Edit ${esc(label)}, ${esc(spendingMoney(e.amt, e.cur))}">
          <span class="spend-row-icon">${spendingIcon(e.cat)}</span>
          <span class="spend-row-copy"><span class="spend-row-name">${esc(label)}</span><span class="spend-original">${esc(spendingMoney(e.amt, e.cur))}</span></span>
          <span class="spend-converted" data-converted-id="${esc(e.id)}">${converted === null ? 'Unavailable' : esc(spendingMoney(converted, t.homeCurrency))}</span>
          <span class="spend-row-chevron">${cIcon('chevron')}</span>
        </button>`;
      }).join('')}
    </section>`).join('');
    return `<header class="spend-header"><h1>Spending</h1><button type="button" class="spend-menu-button" id="spendMenu" aria-label="Spending options">${cIcon('dots')}</button></header>
      <section class="spend-summary" aria-label="Spending total">
        <div class="spend-summary-top"><span>Total spent</span><label class="spend-home-currency"><span class="sr-only">Total currency</span><select id="spendHomeCurrency" aria-label="Total currency">${spendingCurrencyOptions(this.app, t.homeCurrency)}</select>${cIcon('down')}</label></div>
        <div class="spend-total" id="spendTotal" aria-live="polite">${esc(spendingMoney(summary.total, t.homeCurrency))}</div>
        <p class="spend-range">${esc(spendingRange(t))}</p>
        <span class="spend-wave spend-wave-one" aria-hidden="true"></span><span class="spend-wave spend-wave-two" aria-hidden="true"></span>
      </section>
      <button type="button" class="spend-add" id="addExpBtn">${cIcon('plus')}<span>Add expense</span></button>
      <section class="spend-ledger" aria-labelledby="spendTransactionsTitle">
        <h2 id="spendTransactionsTitle">Transactions</h2>
        <p class="spend-conversion-warning" id="spendConversionWarning" ${summary.unavailable ? '' : 'hidden'}>${summary.unavailable ? esc(`${summary.unavailable} amount${summary.unavailable === 1 ? '' : 's'} cannot be converted. The total includes available amounts only.`) : ''}</p>
        <div id="expList">${ledger || '<div class="spend-empty"><p>No expenses yet</p><span>Add your first expense to start keeping track.</span></div>'}</div>
      </section>
      <p class="spend-rate" id="spendRate">${esc(spendingRateLabel(this.app, t, expenses))}</p>`;
  }
  mount() {
    if (!this.trip) return;
    const refresh = () => this.app.router.resolve({ instant:true, keepScroll:true });
    this.el.querySelector('#addExpBtn').addEventListener('click', () => this.app.openExpenseSheet(this.trip, refresh));
    this.el.querySelector('#expList').addEventListener('click', event => {
      const row = event.target.closest('[data-expense-id]');
      if (!row) return;
      const expense = this.records().find(e => String(e.id) === row.dataset.expenseId);
      if (expense) this.app.openExpenseSheet(this.trip, refresh, expense);
    });
    this.el.querySelector('#spendHomeCurrency').addEventListener('change', event => {
      const next = event.target.value;
      const previous = this.trip.homeCurrency;
      const previousData = this.app.store.trips[this.trip.id];
      try {
        const data = { ...this.app.store.trips[this.trip.id], homeCurrency:next };
        this.app.store.update(this.trip.id, data);
        this.trip = this.app.store.get(this.trip.id);
        this.updateAmounts();
      } catch (error) {
        this.app.store.trips[this.trip.id] = previousData;
        event.target.value = previous;
        toast(error.message || 'Could not save currency');
      }
    });
    this.el.querySelector('#spendMenu').addEventListener('click', () => {
      const ui = this.app.sheet(`<h2>Spending options</h2><div class="menu-list"><button type="button" id="spendPDF">${cIcon('document')} Export spending report</button></div><button type="button" class="btn ghost block" id="spendMenuClose">Close</button>`);
      ui.$('#spendPDF').addEventListener('click', () => { ui.close(); this.app.exportSpendPDF(this.trip); });
      ui.$('#spendMenuClose').addEventListener('click', ui.close);
    });
    this.app.fx.refresh().then(ok => {
      if (ok && this.app.router.current === this) this.updateAmounts();
    }).catch(() => {});
  }
  updateAmounts() {
    const expenses = this.records();
    const summary = spendingSummary(this.app, this.trip, expenses);
    this.el.querySelector('#spendTotal').textContent = spendingMoney(summary.total, this.trip.homeCurrency);
    const warning = this.el.querySelector('#spendConversionWarning');
    warning.hidden = !summary.unavailable;
    warning.textContent = summary.unavailable ? `${summary.unavailable} amount${summary.unavailable === 1 ? '' : 's'} cannot be converted. The total includes available amounts only.` : '';
    this.el.querySelectorAll('[data-converted-id]').forEach(node => {
      const expense = expenses.find(e => String(e.id) === node.dataset.convertedId);
      if (!expense) return;
      const value = spendingConversion(this.app, expense.amt, expense.cur, this.trip.homeCurrency);
      node.textContent = value === null ? 'Unavailable' : spendingMoney(value, this.trip.homeCurrency);
    });
    this.el.querySelector('#spendRate').textContent = spendingRateLabel(this.app, this.trip, expenses);
  }
}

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
    <div class="expense-amount-row"><input id="exAmt" name="amount" inputmode="decimal" type="text" placeholder="0.00" autocomplete="off" required value="${editing ? esc(existing.amt) : ''}" aria-describedby="exError"><label class="expense-currency"><span class="sr-only">Currency</span><select id="exCur" name="currency" aria-label="Currency">${spendingCurrencyOptions(this, initialCurrency)}</select>${cIcon('down')}</label></div>
    <div class="expense-note-field"><label class="expense-field-label" for="exNote">Note (optional)</label><input id="exNote" name="note" type="text" placeholder="What was it for?" autocomplete="off" value="${editing ? esc(existing.note || '') : ''}"></div>
    <p class="expense-estimate" id="exEstimate" aria-live="polite"></p>
    <details class="expense-more"><summary>Date and category</summary><div class="expense-more-fields"><div class="form-row"><label for="exDate">Date</label><input id="exDate" name="date" type="date" value="${esc(date)}" required></div><div class="form-row"><label for="exCat">Category</label><select id="exCat" name="category">${categoryOptions}</select></div></div></details>
    ${editing ? '<button type="button" class="expense-delete" id="exDel">Delete expense</button>' : ''}
  </form>`);
  ui.sheet.classList.add('expense-sheet');
  const amountEl = ui.$('#exAmt'), currencyEl = ui.$('#exCur'), errorEl = ui.$('#exError');
  const estimate = () => {
    const amount = Number(amountEl.value.trim().replace(',', '.'));
    const value = spendingConversion(this, amount, currencyEl.value, trip.homeCurrency);
    const state = this.fx.status || (this.fx.live ? 'live' : this.fx.fetchedAt ? 'saved' : 'fallback');
    const rateLabel = state === 'live' ? 'live rate' : state === 'saved' ? 'saved rate' : 'estimated rate';
    ui.$('#exEstimate').textContent = amount > 0 && value !== null ? `${currencyEl.value === trip.homeCurrency ? '' : 'About '}${spendingMoney(value, trip.homeCurrency)}${currencyEl.value === trip.homeCurrency ? '' : ' · ' + rateLabel}` : amount > 0 ? 'Conversion unavailable; original amount will be kept.' : '';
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
      ui.close(); toast(editing ? 'Expense updated' : 'Expense added'); if (onDone) onDone();
    } catch (error) { fail(error.message || 'Could not save expense. Your changes are still here.'); }
  });
  const remove = ui.$('#exDel');
  if (remove) remove.addEventListener('click', () => {
    if (!confirm('Delete this expense?')) return;
    try {
      this.saveExpenses(trip.id, this.expensesFor(trip.id).filter(item => item.id !== existing.id));
      ui.close(); toast('Expense removed'); if (onDone) onDone();
    } catch (error) { fail(error.message || 'Could not delete expense.'); }
  });
  amountEl.focus({ preventScroll:true });
};
