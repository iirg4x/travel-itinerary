/* Pure itinerary spending calculations. No storage, UI or network access. */
const SpendingModel = (() => {
  'use strict';
  const labels = Object.freeze({ tickets:'Activities', food:'Food', groceries:'Groceries', fuel:'Fuel', parking:'Parking', hotel:'Hotel', flight:'Flight', transport:'Transport', shopping:'Shopping', other:'Other' });
  const digitsCache = new Map();
  const ratioScale = 1000000000000000n;
  const ownRecords = records => (Array.isArray(records) ? records : []).filter(record => record && typeof record === 'object' && !Array.isArray(record));
  const currency = value => typeof value === 'string' ? value.trim().toUpperCase() : '';
  const compare = (a, b) => a === b ? 0 : a < b ? -1 : 1;
  const isDate = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + 'T12:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };
  function fractionDigits(code) {
    code = currency(code);
    if (!digitsCache.has(code)) {
      let digits = 2;
      try { digits = new Intl.NumberFormat('en', { style:'currency', currency:code }).resolvedOptions().maximumFractionDigits; } catch (_) {}
      digitsCache.set(code, digits);
    }
    return digitsCache.get(code);
  }
  function numeric(value) {
    if (!['number', 'string'].includes(typeof value) || (typeof value === 'string' && !value.trim())) return null;
    const text = String(value).trim();
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return null;
    const number = Number(text);
    return Number.isFinite(number) ? number : null;
  }
  // The keyboard can supply either decimal separator. Require explicit
  // grouping when a single comma could equally mean thousands or decimals.
  function parseAmount(input){
    let text=String(input??'').trim().replace(/[\u00a0\u202f]/g,' ');
    if(!text)return null;
    if(/^[1-9]\d{0,2},\d{3}$/.test(text))return null;
    if(/^(?:\d{1,3}(,\d{3}){2,}|\d{1,3}(,\d{3})+\.\d+)$/.test(text))text=text.replace(/,/g,'');
    else if(/^\d{1,3}(\.\d{3})+,\d+$/.test(text))text=text.replace(/\./g,'');
    else if(/^\d{1,3}( \d{3})+([.,]\d+)?$/.test(text))text=text.replace(/ /g,'');
    if(!/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text))return null;
    return numeric(text.replace(',','.'));
  }
  /* Decimal half-away-from-zero, before summation. This agrees with displayed
     currency rows and avoids binary floating-point accumulation/1.005 errors. */
  function toMinor(value, code) {
    if (numeric(value) === null) return null;
    const match = String(value).trim().match(/^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i);
    const rawDigits = ((match[2] || '') + (match[3] || '')).replace(/^0+/, '') || '0';
    let amount = BigInt(rawDigits);
    if (!amount) return 0n;
    const shift = fractionDigits(code) + Number(match[4] || 0) - (match[3] || '').length;
    if (shift >= 0) amount *= 10n ** BigInt(shift);
    else {
      const discarded = -shift;
      if (discarded > rawDigits.length) return 0n;
      const divisor = 10n ** BigInt(discarded);
      amount = (amount + divisor / 2n) / divisor;
    }
    return match[1] === '-' ? -amount : amount;
  }
  const fromMinor = (value, code) => Number(value) / (10 ** fractionDigits(code));
  function category(value) {
    const display = typeof value === 'string' ? value.trim() : '';
    const key = display ? display.toLowerCase() : 'other';
    return { key, label:Object.prototype.hasOwnProperty.call(labels, key) ? labels[key] : display };
  }
  function convertedMinor(record, homeCurrency, convert) {
    const from = currency(record && record.cur), home = currency(homeCurrency);
    if (!from || !home || numeric(record && record.amt) === null) return null;
    // Native amounts remain available when no exchange rate is available.
    if (from === home) return toMinor(record.amt, home);
    if (typeof convert !== 'function') return null;
    let result;
    try { result = convert(numeric(record.amt), from, home); } catch (_) { return null; }
    // In particular, null, false and '' are not zero-valued conversions.
    return typeof result === 'number' && Number.isFinite(result) ? toMinor(result, home) : null;
  }
  function convertedAmount(record, homeCurrency, convert) {
    const value = convertedMinor(record, homeCurrency, convert);
    return value === null ? null : fromMinor(value, homeCurrency);
  }
  // Periods come from the itinerary, never expense months. Explicit day dates
  // win; implicit dates use calendar-day arithmetic rather than UTC conversion
  // of the device's local midnight. Repeated dates retain separate day identity.
  function periods(trip) {
    const days = Array.isArray(trip && trip.days) ? trip.days : [];
    const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const start = isDate(trip && trip.startDate) ? new Date(trip.startDate + 'T12:00:00Z') : null;
    const choices = days.flatMap((day, index) => {
      let date = isDate(day && day.date) ? day.date : '';
      if (!date && start) { const implicit = new Date(start); implicit.setUTCDate(implicit.getUTCDate() + index); date = implicit.toISOString().slice(0,10); }
      if (!date) return [];
      const dateLabel = Number(date.slice(8)) + ' ' + names[Number(date.slice(5,7)) - 1] + ' ' + date.slice(0,4);
      return [{ value:'day:' + index + ':' + date, label:'Day ' + (index + 1) + ' · ' + dateLabel, shortLabel:'Day ' + (index + 1), date, dateLabel, dayIndex:index }];
    });
    return [...choices, { value:'all', label:'All Days', shortLabel:'All Days' }];
  }
  function localDate(now, zone) {
    if (!(now instanceof Date) || !Number.isFinite(now.getTime())) return '';
    if (zone) try {
      const parts = new Intl.DateTimeFormat('en-CA-u-ca-gregory-nu-latn', {timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(now);
      const get = type => parts.find(part => part.type === type).value;
      return get('year') + '-' + get('month') + '-' + get('day');
    } catch (_) { /* Unknown source zone falls back to the device's local date. */ }
    return String(now.getFullYear()).padStart(4,'0') + '-' + String(now.getMonth() + 1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0');
  }
  function defaultPeriod(trip, selectedDay, now = new Date()) {
    const choices = periods(trip);
    const selected = Number.isInteger(selectedDay) && choices.find(choice => choice.dayIndex === selectedDay);
    if (selected) return selected.value;
    const current = choices.find(choice => choice.date && choice.date === localDate(now, trip.days[choice.dayIndex]?.timeZone || trip.timeZone));
    return (current || choices[0]).value;
  }
  function adjacentPeriod(trip, period, offset) {
    const choices = periods(trip).filter(choice => choice.value !== 'all');
    const index = choices.findIndex(choice => choice.value === period);
    return index >= 0 && (offset === -1 || offset === 1) ? choices[index + offset]?.value || null : null;
  }
  function inPeriod(records, period = 'all') {
    const source = ownRecords(records);
    if (period === 'all') return source;
    const match = typeof period === 'string' && /^day:(\d+):(\d{4}-\d{2}-\d{2})$/.exec(period);
    if (!match || !Number.isSafeInteger(Number(match[1])) || !isDate(match[2])) return [];
    return source.filter(record => record.date === match[2]);
  }
  const percentage = (amount, total) => {
    if (amount === total) return '100%';
    if (amount * 1000n < total) return '<0.1%';
    const tenths = (amount * 1000n + total / 2n) / total;
    return tenths >= 1000n ? '>99.9%' : (Number(tenths) / 10) + '%';
  };
  function summarize(records, homeCurrency, convert) {
    const home = currency(homeCurrency), originals = new Map(), buckets = new Map();
    let total = 0n, convertedCount = 0, unavailable = 0, invalid = 0;
    ownRecords(records).forEach(record => {
      const info = category(record.cat);
      if (!buckets.has(info.key)) buckets.set(info.key, { ...info, amount:0n, count:0, convertedCount:0, unavailable:0, unknowns:new Map() });
      const bucket = buckets.get(info.key), code = currency(record.cur);
      bucket.count++;
      const original = code ? toMinor(record.amt, code) : null;
      if (original !== null) originals.set(code, (originals.get(code) || 0n) + original);
      else invalid++;
      const amount = convertedMinor(record, home, convert);
      if (amount === null) {
        unavailable++; bucket.unavailable++;
        if (original !== null) bucket.unknowns.set(code, (bucket.unknowns.get(code) || 0n) + original);
      } else { total += amount; bucket.amount += amount; convertedCount++; bucket.convertedCount++; }
    });
    const toTotals = values => Object.fromEntries([...values].map(([code, value]) => [code, fromMinor(value, code)]));
    const toMinorTotals = values => Object.fromEntries([...values].map(([code, value]) => [code, value.toString()]));
    const ringMode = [...buckets.values()].some(bucket => bucket.amount < 0n) ? 'refunds' : total === 0n ? 'empty' : 'segments';
    const sorted = [...buckets.values()].sort((a, b) => a.amount === b.amount ? compare(a.key, b.key) : a.amount > b.amount ? -1 : 1);
    const categories = Object.create(null);
    sorted.forEach(bucket => {
      const positiveShare = ringMode === 'segments' && bucket.amount > 0n;
      categories[bucket.key] = {
        key:bucket.key, label:bucket.label, total:fromMinor(bucket.amount, home), minorTotal:bucket.amount.toString(),
        count:bucket.count, convertedCount:bucket.convertedCount, unavailable:bucket.unavailable, unknownCount:bucket.unavailable,
        unknownOriginalTotals:toTotals(bucket.unknowns), unknownOriginalMinorTotals:toMinorTotals(bucket.unknowns),
        share:positiveShare ? Number(bucket.amount * ratioScale / total) / Number(ratioScale) : null,
        percentage:positiveShare ? percentage(bucket.amount, total) : null
      };
    });
    const categoryRows = sorted.filter(bucket => bucket.amount !== 0n || bucket.unavailable).map(bucket => categories[bucket.key]);
    const segments = [];
    if (ringMode === 'segments') {
      const positive = sorted.filter(bucket => bucket.amount > 0n);
      let accumulated = 0n, start = 0;
      positive.forEach((bucket, index) => {
        accumulated += bucket.amount;
        const end = index === positive.length - 1 ? 1 : Number(accumulated * ratioScale / total) / Number(ratioScale);
        const row = categories[bucket.key];
        segments.push({ key:row.key, label:row.label, total:row.total, start, end, share:end - start, percentage:row.percentage });
        start = end;
      });
    }
    return { total:fromMinor(total, home), minorTotal:total.toString(), convertedCount, unavailable, invalid,
      originalTotals:toTotals(originals), originalMinorTotals:toMinorTotals(originals), categories, categoryRows, ringMode, segments };
  }
  function chronological(records) {
    return ownRecords(records).map((record,index)=>({
      record,index,date:isDate(record.date)?record.date:'',ts:numeric(record.ts)||0,id:String(record.id||'')
    })).sort((a,b)=>compare(b.date,a.date)||b.ts-a.ts||compare(b.id,a.id)||a.index-b.index).map(item=>item.record);
  }
  const searchable = value => String(value == null ? '' : value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function searchText(record,info){
    return searchable([record.note,info.label,record.cur,record.amt,record.date].join(' '));
  }
  // Built once for an open activity ledger. Keep metadata off the actual
  // expense objects so exports and conflict comparisons remain byte-stable.
  function ledgerIndex(sorted){
    const rows=new Map(),labels=new Map();
    for(const record of sorted){
      const info=category(record.cat);
      labels.set(info.key,info.label);
      rows.set(record,{info,text:searchText(record,info)});
    }
    const categories=[...labels].map(([key,label])=>({key,label})).sort((a,b)=>a.label.localeCompare(b.label));
    return {sorted,labels,categories,rows};
  }
  function filter(records, options = {},index) {
    const selected = options.category == null || options.category === 'all' ? 'all' : category(options.category).key;
    const terms = searchable(options.search).trim().split(/\s+/).filter(Boolean);
    if ((options.dateFrom && !isDate(options.dateFrom)) || (options.dateTo && !isDate(options.dateTo))) return [];
    const source = inPeriod(records, options.period == null ? 'all' : options.period).filter(record => {
      const row=index?.rows.get(record);
      const info = row?.info||category(record.cat);
      if (selected !== 'all' && info.key !== selected) return false;
      if (options.dateFrom && (!isDate(record.date) || record.date < options.dateFrom)) return false;
      if (options.dateTo && (!isDate(record.date) || record.date > options.dateTo)) return false;
      if(!terms.length)return true;
      const haystack = row?.text??searchText(record,info);
      return terms.every(term => haystack.includes(term));
    });
    return index?.sorted===records?source:chronological(source);
  }
  function groupByDay(records,{sorted=false}={}) {
    const groups = new Map();
    (sorted?records:chronological(records)).forEach(record => {
      const date = isDate(record.date) ? record.date : '';
      if (!groups.has(date)) groups.set(date, []);
      groups.get(date).push(record);
    });
    return [...groups].map(([date, records]) => ({ date, records }));
  }
  const model = Object.freeze({ periods, defaultPeriod, adjacentPeriod, inPeriod, summarize, convertedAmount, fractionDigits, parseAmount, category, filter, chronological, groupByDay, ledgerIndex });
  return model;
})();

export { SpendingModel };
export default SpendingModel;
