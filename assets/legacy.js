'use strict';
/* ════════════════════════════════════════════════════════════
   Travel Itinerary — object-oriented single-file PWA
   Storage · FX · Trip · TripStore · Router · View(s) · App
   ════════════════════════════════════════════════════════════ */

const CATS = {
  tickets:{icon:'ticket',label:'Tickets'}, food:{icon:'food',label:'Food'}, groceries:{icon:'cart',label:'Groceries'},
  fuel:{icon:'fuel',label:'Fuel'}, parking:{icon:'parking',label:'Parking'}, hotel:{icon:'bed',label:'Hotel'},
  flight:{icon:'plane',label:'Flight'}, transport:{icon:'train',label:'Transport'}, shopping:{icon:'bag',label:'Shopping'}, other:{icon:'dots',label:'Other'}
};
/* Stable per-category colour for the spend donut slices (distinct, theme-friendly). */
const CAT_COLORS = {
  tickets:'#9a6cb0', food:'#e0723c', groceries:'#5a9e8f', fuel:'#c2503a', parking:'#6b8fd4',
  hotel:'#3b6ea5', flight:'#c8466b', transport:'#1f2d52', shopping:'#d4a64a', other:'#8a93a8'
};
/* Compact money for donut badges: 4320 -> "4.32K", 1700 -> "1.7K", 8200 -> "8.2K". */
function kCompact(v){
  if(v>=1000){ const k=v/1000; let s = k>=100 ? Math.round(k).toString() : (k>=10 ? k.toFixed(1) : k.toFixed(2));
    if(s.indexOf('.')>=0) s=s.replace(/0+$/,'').replace(/\.$/,''); return s+'K'; }
  return Math.round(v).toString();
}

/* ── Inline SVG icon set (replaces emoji chrome) ──
   Stroke-based, 24×24, inherits text colour via currentColor so it adapts to
   light/dark themes and active states. Render with svg(name[, extraClass]). */
const ICONS = {
  home:'<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.7V20h13V9.7"/><path d="M10 20v-5h4v5"/>',
  calendar:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M16 3v4M8 3v4M3.5 9.5h17"/>',
  map:'<path d="m9 4-6 2.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4Z"/><path d="M9 4v13M15 6.5v13"/>',
  card:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 9.5h18"/><path d="M7 14.5h4"/>',
  exchange:'<path d="M7.5 4 4 7.5l3.5 3.5"/><path d="M4 7.5h15"/><path d="M16.5 20 20 16.5 16.5 13"/><path d="M20 16.5H5"/>',
  moon:'<path d="M20 13.5A8 8 0 1 1 10.5 4 6.2 6.2 0 0 0 20 13.5Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.5 1.5M17.9 17.9l1.5 1.5M2.5 12h2M19.5 12h2M4.6 19.4l1.5-1.5M17.9 6.1l1.5-1.5"/>',
  users:'<path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20"/><circle cx="9.5" cy="7.5" r="3.5"/><path d="M21 20v-1.5a4 4 0 0 0-3-3.85M16 4.15a3.5 3.5 0 0 1 0 6.7"/>',
  pencil:'<path d="M17 3a2.85 2.85 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
  code:'<path d="M8.5 3.5H7.5A2.5 2.5 0 0 0 5 6v3.5a2 2 0 0 1-2 2 2 2 0 0 1 2 2V17a2.5 2.5 0 0 0 2.5 2.5h1"/><path d="M15.5 3.5h1A2.5 2.5 0 0 1 19 6v3.5a2 2 0 0 0 2 2 2 2 0 0 0-2 2V17a2.5 2.5 0 0 1-2.5 2.5h-1"/>',
  upload:'<path d="M21 15.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3.5"/><path d="M7.5 8 12 3.5 16.5 8"/><path d="M12 3.5v12.5"/>',
  download:'<path d="M21 15.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3.5"/><path d="M7.5 11.5 12 16l4.5-4.5"/><path d="M12 16V3.5"/>',
  star:'<path d="M12 3.5l2.6 5.27 5.82.85-4.21 4.1.99 5.79L12 16.77l-5.2 2.74.99-5.79-4.21-4.1 5.82-.85Z"/>',
  trash:'<path d="M4 6.5h16"/><path d="M8.5 6.5V5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5"/><path d="M18 6.5 17.2 20a2 2 0 0 1-2 1.8H8.8a2 2 0 0 1-2-1.8L6 6.5"/><path d="M10 11v6M14 11v6"/>',
  file:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 16.5h6"/>',
  compass:'<circle cx="12" cy="12" r="9"/><polygon points="15.6 8.4 13.4 13.4 8.4 15.6 10.6 10.6"/>',
  bulb:'<path d="M9.5 18h5"/><path d="M10 21h4"/><path d="M15 14c.2-1 .7-1.8 1.5-2.6A4.7 4.7 0 0 0 18 8 6 6 0 0 0 6 8c0 1.2.5 2.4 1.5 3.4.8.8 1.3 1.6 1.5 2.6"/>',
  ticket:'<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5.5v13"/>',
  food:'<path d="M5 3v6a2 2 0 0 0 4 0V3"/><path d="M7 9v12"/><path d="M17 3c-1.5 0-3 1.6-3 4v5h3"/><path d="M17 3v18"/>',
  cart:'<circle cx="9.5" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/><path d="M2.5 3.5h2.2l2.2 11a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.2L21 7H6"/>',
  fuel:'<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16"/><path d="M3 21h12"/><path d="M4 12h10"/><path d="M14 8h2.5a2 2 0 0 1 2 2v6a1.8 1.8 0 0 0 3.5 0V9l-3-3"/>',
  parking:'<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M9.5 16V8h3.2a2.6 2.6 0 0 1 0 5.2H9.5"/>',
  bed:'<path d="M3 6v13"/><path d="M3 10h15a3 3 0 0 1 3 3v6"/><path d="M3 16h18"/><path d="M7 10V8a1.5 1.5 0 0 1 1.5-1.5H13A1.5 1.5 0 0 1 14.5 8v2"/>',
  plane:'<path d="M21 14.5 13.5 12V5.5a1.5 1.5 0 0 0-3 0V12L3 14.5V17l7.5-1.5V19L8 20.5V22l4-1 4 1v-1.5L13.5 19v-3.5L21 17Z"/>',
  train:'<rect x="5" y="3" width="14" height="13" rx="3"/><path d="M5 11h14"/><path d="M12 3v8"/><circle cx="8.5" cy="13.5" r="1"/><circle cx="15.5" cy="13.5" r="1"/><path d="m7 19-2 3M17 19l2 3"/>',
  bag:'<path d="M6.5 8 5 21h14L17.5 8Z"/><path d="M9 9V6.5a3 3 0 0 1 6 0V9"/>',
  dots:'<circle cx="5.5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  briefcase:'<rect x="3" y="7.5" width="18" height="12.5" rx="2.5"/><path d="M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5"/><path d="M3 13h18"/>',
  offline:'<path d="M3 3l18 18"/><path d="M6.3 9.2A5.5 5.5 0 0 1 16 9.5a3.5 3.5 0 0 1 2.4 6.05"/><path d="M5.5 16.1A4 4 0 0 0 8 18h7"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.8-2.7 2.3-2.7 4"/><circle cx="12" cy="17.2" r="0.7" fill="currentColor" stroke="none"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/>',
  coin:'<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.2A3 3 0 0 0 12 8c-1.4 0-2.5.9-2.5 2s1.1 1.6 2.5 1.9 2.5.9 2.5 2-1.1 2-2.5 2a3 3 0 0 1-2.5-1.2"/><path d="M12 6.6v1.4M12 16v1.4"/>',
  copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'
};
function svg(name, cls){
  const p = ICONS[name]; if(!p) return '';
  return `<svg class="ic${cls?' '+cls:''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}
const CURRENCY_GROUPS = [
  { label:'★ Most used', items:['AED','USD','EUR','GBP','CHF','JPY'] },
  { label:'Asia / Pacific', items:['AUD','CNY','HKD','IDR','INR','KRW','MYR','NZD','PHP','SGD','THB','TWD','VND'] },
  { label:'Middle East', items:['BHD','EGP','ILS','JOD','KWD','OMR','QAR','SAR'] },
  { label:'Europe', items:['CZK','DKK','HUF','NOK','PLN','RUB','SEK','TRY'] },
  { label:'Americas', items:['BRL','CAD','MXN'] },
  { label:'Africa & South Asia', items:['BDT','LKR','NPR','PKR','ZAR'] }
];
const CURRENCIES = CURRENCY_GROUPS.reduce((a,g)=>a.concat(g.items),[]);
const FX_FALLBACK = { CHF:1, USD:1.13, EUR:1.07, GBP:0.89, JPY:175, AED:4.67, AUD:1.73, CAD:1.55, CNY:8.12, HKD:8.85, INR:95, KRW:1530, SGD:1.52, THB:41, TWD:36, NZD:1.86, NOK:12.7, SEK:12.4, DKK:7.98, MXN:22.5, BRL:6.4, ZAR:21, TRY:39, RUB:113, SAR:4.24, EGP:56, QAR:4.62, OMR:0.43, KWD:0.35, BHD:0.42, JOD:0.80, PHP:65, MYR:5.05, IDR:18000, VND:28500, ILS:4.15, NPR:152, LKR:340, PKR:318, BDT:138, PLN:4.60, CZK:26.5, HUF:408 };

/* ─── Utilities ─── */
const $  = (s,r=document)=>r.querySelector(s);
const $$ = (s,r=document)=>Array.prototype.slice.call(r.querySelectorAll(s));
function h(html){ const t=document.createElement('template'); t.innerHTML=String(html).trim(); return t.content.firstElementChild; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function gmaps(q){ return 'https://www.google.com/maps/search/'+encodeURIComponent(q); }
const WD = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MO = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function fmtMoney(n,cur){ if(n==null||isNaN(n)) return '—'; const dp = (n>=1000||Number.isInteger(n))?0:2; return (cur?cur+' ':'')+Number(n).toLocaleString('en-US',{minimumFractionDigits:dp,maximumFractionDigits:2}); }
function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function toast(msg){
  const t=h('<div class="toast"></div>');t.textContent=msg;
  const sliding=()=>[...document.querySelectorAll('.sheet,.pdf-overlay')].some(el=>el.getAnimations().some(animation=>animation.playState==='running'));
  // A save message is immediate while its sheet slides away; two different
  // motion styles must not compete for the same interaction.
  if(document.querySelector('.sheet,.pdf-overlay'))t.style.animation='none';
  document.body.appendChild(t);
  setTimeout(()=>{
    if(AppMotion.reduced() || sliding()){t.remove();return;}
    t.style.animation='none';t.style.transition='opacity .14s';t.style.opacity='0';
    setTimeout(()=>t.remove(),140);
  },1700);
}

/* ─── Storage: safe localStorage wrapper ─── */
class Storage {
  static get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  static set(k,v){ try{ localStorage.setItem(k,v); }catch(e){ throw new Error('Could not save on this device. Check available storage and try again.'); } }
  static getJSON(k,fb){ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):fb; }catch(e){ return fb; } }
  static setJSON(k,v){ Storage.set(k, JSON.stringify(v)); }
}

/* ─── FX: live rates (CHF pivot) with offline fallback ─── */
class FX {
  static freshForMs = 36 * 60 * 60 * 1000; // The free feed updates daily; allow 12 hours of slack.
  static requestTimeoutMs = 6000;
  static timestamp(value, now = Date.now()) {
    return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= now + 5 * 60 * 1000 ? value : null;
  }
  constructor(){
    this.rates = { ...FX_FALLBACK };
    this.rateSources = Object.fromEntries(Object.keys(FX_FALLBACK).map(code=>[code,'fallback']));
    this.rateMeta = Object.create(null);
    this.live = false; this.status = 'fallback'; this.fetchedAt = null;
    const cache = Storage.getJSON('fx_cache', null);
    if(cache && cache.rates && typeof cache.rates==='object' && !Array.isArray(cache.rates)){
      const estimated = new Set(Array.isArray(cache.estimatedRates) ? cache.estimatedRates : []);
      const legacyFetched = FX.timestamp(cache.at);
      for(const [code,value] of Object.entries(cache.rates)){
        if(code==='CHF'||!CURRENCIES.includes(code)||!Number.isFinite(value)||value<=0)continue;
        this.rates[code]=value;
        if(estimated.has(code)){this.rateSources[code]='fallback';continue;}
        const meta=cache.rateMeta?.[code];
        this.rateSources[code]='saved';
        this.rateMeta[code]={quotedAt:FX.timestamp(meta?.quotedAt),fetchedAt:FX.timestamp(meta?.fetchedAt)||legacyFetched};
      }
      this.fetchedAt=Object.values(this.rateMeta).reduce((latest,meta)=>Math.max(latest,meta.fetchedAt||0),0)||null;
      if(Object.keys(this.rateMeta).length)this.status='saved';
    }
    this.rates.CHF=1;
    window.__fxRate = this.rates.AED || 4.67;
  }
  describePair(from,to,{online=typeof navigator==='undefined'||navigator.onLine!==false,now=Date.now()}={}){
    if(from===to)return {source:'same',quotedAt:null,fetchedAt:null};
    if(this.convert(1,from,to)===null)return {source:'unavailable',quotedAt:null,fetchedAt:null};
    const codes=[...new Set([from,to])].filter(code=>code!=='CHF');
    const sources=codes.map(code=>{
      const source=this.rateSources[code]||'fallback', quotedAt=this.rateMeta[code]?.quotedAt;
      return source==='live' && (!online || (quotedAt && now-quotedAt>FX.freshForMs))?'saved':source;
    });
    const source=sources.includes('fallback')?'fallback':sources.includes('saved')?'saved':'live';
    const oldest=field=>{
      const values=codes.map(code=>this.rateMeta[code]?.[field]);
      return source!=='fallback'&&values.length&&values.every(value=>FX.timestamp(value,now))?Math.min(...values):null;
    };
    return {source,quotedAt:oldest('quotedAt'),fetchedAt:oldest('fetchedAt')};
  }
  refresh(){
    if(!this._refreshing)this._refreshing=this._requestRates().finally(()=>{this._refreshing=null;});
    return this._refreshing;
  }
  _markSaved(){
    Object.keys(this.rateSources).forEach(code=>{if(this.rateSources[code]==='live')this.rateSources[code]='saved';});
    this.live=false;
    this.status=Object.values(this.rateSources).includes('saved')?'saved':'fallback';
    return false;
  }
  async _requestRates(){
    if(typeof navigator!=='undefined'&&navigator.onLine===false)return this._markSaved();
    const controller=typeof AbortController==='function'?new AbortController():null;
    let timer;
    try {
      const request=async()=>{
        const response=await fetch('https://open.er-api.com/v6/latest/CHF',controller?{signal:controller.signal}:undefined);
        if(response.ok===false||response.headers?.get('X-Itinerary-Cache')==='saved')throw new Error('Fresh rates unavailable');
        return response.json();
      };
      const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller?.abort();reject(new Error('Rate request timed out'));},FX.requestTimeoutMs);});
      const payload=await Promise.race([request(),deadline]);
      if(!payload||payload.result==='error'||(payload.base_code&&payload.base_code!=='CHF')||!payload.rates||typeof payload.rates!=='object'||Array.isArray(payload.rates))return this._markSaved();
      const now=Date.now();
      const quotedAt=FX.timestamp(typeof payload.time_last_update_unix==='number'?payload.time_last_update_unix*1000:null,now);
      const fresh=quotedAt!==null&&now-quotedAt<=FX.freshForMs;
      const currencies=CURRENCIES.filter(code=>code!=='CHF'&&Number.isFinite(payload.rates[code])&&payload.rates[code]>0);
      let applied=false;
      for(const code of currencies){
        const previous=this.rateMeta[code];
        if(previous?.quotedAt && (!quotedAt||quotedAt<previous.quotedAt))continue;
        this.rates[code]=payload.rates[code];
        this.rateSources[code]=fresh?'live':'saved';
        this.rateMeta[code]={quotedAt,fetchedAt:now};
        applied=true;
      }
      if(!applied){this._markSaved();return false;}
      // A partial table does not give omitted currencies today's quote or retrieval times.
      for(const code of Object.keys(this.rateSources)){
        if(this.rateSources[code]==='live'&&now-this.rateMeta[code]?.quotedAt>FX.freshForMs)this.rateSources[code]='saved';
      }
      this.live=Object.values(this.rateSources).includes('live');
      this.status=this.live?'live':'saved';
      this.fetchedAt=now;
      window.__fxRate=this.rates.AED||4.67;
      const estimatedRates=Object.keys(this.rateSources).filter(code=>this.rateSources[code]==='fallback');
      // A transient storage failure must not discard verified in-memory quotes.
      try{Storage.setJSON('fx_cache',{rates:this.rates,at:this.fetchedAt,estimatedRates,rateMeta:this.rateMeta});}catch(_){}
      return true;
    } catch(_){return this._markSaved();}
    finally{clearTimeout(timer);}
  }
  convert(amt, from, to){
    const r = this.rates;
    amt=Number(amt);
    if(!Number.isFinite(amt)) return null;
    if(from===to) return amt;
    if(!Number.isFinite(r[from]) || !Number.isFinite(r[to]) || r[from]<=0 || r[to]<=0) return null;
    const chf = from==='CHF' ? amt : amt / r[from];
    return to==='CHF' ? chf : chf * r[to];
  }
}

/* ─── Trip model ─── */
class Trip {
  constructor(data){ Object.assign(this, data); this.days = this.days || []; }
  get dayCount(){ return this.days.length; }
  get start(){ return new Date(this.startDate + 'T00:00:00'); }
  get end(){ return new Date(this.endDate + 'T00:00:00'); }
  dayDate(i){ const explicit = this.days[i] && this.days[i].date; if(explicit && /^\d{4}-\d{2}-\d{2}$/.test(explicit)){ const d = new Date(explicit+'T00:00:00'); if(Number.isFinite(d.getTime())) return d; } const d = new Date(this.start); d.setDate(d.getDate()+i); return d; }
  get todayIndex(){ const t = new Date(); t.setHours(0,0,0,0); return Math.round((t - this.start)/86400000); }
  get phase(){
    const ti = this.todayIndex;
    if(ti < 0) return { state:'before', n:Math.abs(ti) };
    if(ti < this.dayCount) return { state:'during', n:ti };
    return { state:'after' };
  }
}

/* ─── TripStore: load/seed/persist ─── */
class TripStore {
  constructor(){ this.trips = Storage.getJSON('trips_v1', null) || {}; this._repairIds(); this._savedTripBaseline=JSON.stringify(this.trips); }
  /* One-time repair: a past edit bug could re-slug a trip's `id` so it no longer
     matched its storage key (e.g. key "switzerland" holding id "switzerland-2"),
     which broke routes/expenses/checklist. The key is authoritative, so re-sync
     each trip's `id` back to its key. */
  _repairIds(){
    let dirty = false;
    for(const key of Object.keys(this.trips)){
      const t = this.trips[key];
      if(t && typeof t === 'object' && t.id !== key){ t.id = key; dirty = true; }
    }
    if(dirty) this.save();
  }
  save(){ Storage.setJSON('trips_v1', this.trips); this._savedTripBaseline=JSON.stringify(this.trips); }
  list(){ return Object.keys(this.trips).map(id => new Trip(this.trips[id])); }
  get(id){ return this.trips[id] ? new Trip(this.trips[id]) : null; }
  activeId(){ const a = this._sessionActive || Storage.get('active_trip'); if(a && this.trips[a]) return a; const f = Object.keys(this.trips)[0]; return f || null; }
  setActive(id){ this._sessionActive=id; try{ Storage.set('active_trip', id); return true; }catch(e){ return false; } }
  slug(name){
    let base = String(name||'trip').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40) || 'trip';
    let id = base, n = 2;
    while(this.trips[id]) id = base + '-' + (n++);
    return id;
  }
  add(obj){ const t = this.normalizeTrip(obj); this.trips[t.id] = t; this.save(); return t.id; }
  update(id, obj){ if(!this.trips[id]) return; this.trips[id] = obj; this.save(); }
  remove(id){ if(this.trips[id]){ delete this.trips[id]; this.save();
    Storage.set('expenses_'+id, ''); // best-effort cleanup
    if(Storage.get('active_trip')===id) Storage.set('active_trip', Object.keys(this.trips)[0]||''); } }
  /* Validate + clean an arbitrary object into a storable trip. Throws on bad data. */
  normalizeTrip(obj){
    if(!obj || typeof obj !== 'object') throw new Error('Not a trip object');
    const isDate = s => typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
    const name = String(obj.name||'').trim();
    if(!name) throw new Error('Trip needs a name');
    if(!isDate(obj.startDate)) throw new Error('startDate must be YYYY-MM-DD');
    if(!isDate(obj.endDate)) throw new Error('endDate must be YYYY-MM-DD');
    let id = (typeof obj.id==='string' && obj.id.trim()) ? obj.id.trim() : '';
    if(!id || (this.trips[id] && this.trips[id] !== obj)) id = this.slug(name);
    const days = Array.isArray(obj.days) ? obj.days.map(d=>{
      const timeline = Array.isArray(d&&d.timeline) ? d.timeline.map(s=>{
        const o = { time:String(s&&s.time||''), label:String(s&&s.label||'') };
        if(s&&s.note) o.note = String(s.note);
        if(s&&s.placeQuery) o.placeQuery = String(s.placeQuery);
        if(s&&s.kind) o.kind = String(s.kind);
        if(s&&s.bookLink && s.bookLink.url) o.bookLink = { label:String(s.bookLink.label||'Book'), url:String(s.bookLink.url) };
        const lat=Number(s&&s.lat), lon=Number(s&&s.lon);
        if(isFinite(lat) && isFinite(lon) && lat>=-90 && lat<=90 && lon>=-180 && lon<=180 && (s.lat!==undefined && s.lon!==undefined)){ o.lat=lat; o.lon=lon; }
        const si = (s&&s.stopInfo && typeof s.stopInfo==='object') ? this.cleanStopInfo(s.stopInfo) : undefined;
        if(si) o.stopInfo = si;
        return o;
      }) : [];
      // Auto-build a Google Maps directions link from the stops when none was supplied.
      let routeMapUrl = (d&&typeof d.routeMapUrl==='string' && d.routeMapUrl.trim()) ? d.routeMapUrl.trim() : undefined;
      if(!routeMapUrl){
        const pts = timeline.map(s=>s.placeQuery).filter(Boolean);
        if(pts.length>=2) routeMapUrl = 'https://www.google.com/maps/dir/' + pts.map(encodeURIComponent).join('/');
      }
      const dLat=Number(d&&d.lat), dLon=Number(d&&d.lon);
      const hasCentre = isFinite(dLat) && isFinite(dLon) && dLat>=-90 && dLat<=90 && dLon>=-180 && dLon<=180 && (d.lat!==undefined && d.lon!==undefined);
      const checklist = Array.isArray(d&&d.checklist) ? d.checklist.map(c=>String(c)).filter(c=>c.trim()) : undefined;
      const costs = Array.isArray(d&&d.costs) ? d.costs.map(x=>({ n:String(x&&x.n||'').trim(), c:Number(x&&x.c)||0 })).filter(x=>x.n) : undefined;
      return {
        title: String(d&&d.title||'Untitled day'),
        date: isDate(d&&d.date) ? d.date : undefined,
        town: (d&&typeof d.town==='string' && d.town.trim()) ? d.town.trim() : undefined,
        lat: hasCentre ? dLat : undefined,
        lon: hasCentre ? dLon : undefined,
        tags: Array.isArray(d&&d.tags) ? d.tags.map(String) : [],
        routeMapUrl,
        timeline,
        checklist: (checklist && checklist.length) ? checklist : undefined,
        costs: costs ? costs : undefined
      };
    }) : [];
    const hotels = Array.isArray(obj.hotels) ? obj.hotels.map(h=>({
      nights: String(h&&h.nights||'').trim(),
      name:   String(h&&h.name||'').trim(),
      loc:    String(h&&h.loc||'').trim(),
      url:    (h&&typeof h.url==='string' && /^https?:\/\//i.test(h.url)) ? h.url.trim() : ''
    })).filter(h=>h.name) : [];
    const bookings = Array.isArray(obj.bookings) ? obj.bookings.map(b=>({
      ico:   String(b&&b.ico||'').trim(),
      label: String(b&&b.label||'').trim(),
      url:   (b&&typeof b.url==='string' && /^https?:\/\//i.test(b.url)) ? b.url.trim() : ''
    })).filter(b=>b.label && b.url) : [];
    const prep = Array.isArray(obj.prep) ? obj.prep.map(sec=>({
      title: String(sec&&sec.title||'').trim(),
      items: Array.isArray(sec&&sec.items) ? sec.items.map(it=>({
        id:   String(it&&it.id||'').trim(),
        text: String(it&&it.text||'').trim(),
        hint: String(it&&it.hint||'').trim()
      })).filter(it=>it.text) : []
    })).filter(sec=>sec.title && sec.items.length) : [];
    return {
      id, name,
      tagline: String(obj.tagline||'').trim(),
      startDate: obj.startDate, endDate: obj.endDate,
      travelers: parseInt(obj.travelers,10) || 1,
      baseCurrency: String(obj.baseCurrency||'CHF'),
      homeCurrency: String(obj.homeCurrency||'AED'),
      budget: Number(obj.budget)||0,
      tags: Array.isArray(obj.tags) ? obj.tags.map(String) : [],
      hotels,
      bookings,
      prep,
      days
    };
  }
  /* Keep only meaningful stopInfo pills (matches the AI JSON guide shape). */
  cleanStopInfo(si){
    const o = {};
    if(typeof si.parking==='string' && si.parking.trim()) o.parking = si.parking.trim();
    if(si.fee!==undefined){
      if(typeof si.fee==='number') o.fee = si.fee;
      else if(si.fee && typeof si.fee==='object' && si.fee.chf!=null) o.fee = { chf:Number(si.fee.chf), note:String(si.fee.note||'') };
    }
    if(typeof si.hours==='string' && si.hours.trim()) o.hours = si.hours.trim();
    if(typeof si.duration==='string' && si.duration.trim()) o.duration = si.duration.trim();
    if(typeof si.tip==='string' && si.tip.trim()) o.tip = si.tip.trim();
    return Object.keys(o).length ? o : undefined;
  }
  /* Build an empty trip skeleton with one blank day per date in the range. */
  blankTrip(meta){
    const t = this.normalizeTrip(Object.assign({ days:[] }, meta));
    const start = new Date(t.startDate+'T00:00:00'), end = new Date(t.endDate+'T00:00:00');
    const days = [];
    for(let d=new Date(start); d<=end; d.setDate(d.getDate()+1)){
      days.push({ title:'New day', date: window.isoLocal ? window.isoLocal(d) : d.toISOString().slice(0,10), tags:[], timeline:[] });
    }
    if(days.length) t.days = days;
    return t;
  }
}

/* ─── View base class ─── */
class View {
  constructor(app, params){ this.app = app; this.params = params || {}; this.title = 'Travel'; this.showBack = false; this.tab = null; this.level = 0; }
  build(){ const v = h('<section class="view"></section>'); v.innerHTML = this.render(); this.el = v; return v; }
  render(){ return ''; }
  mount(){}
  unmount(){}
}

/* Retain the outgoing paint until the next route is visibly in place. */
class Router {
  constructor(app){
    this.app = app; this.routes = []; this.current = null;
    this._scrollPositions = new Map();
    // The router owns reading positions; native history restoration would race
    // it and can attribute the destination's position to the outgoing screen.
    if(typeof history !== 'undefined' && 'scrollRestoration' in history) history.scrollRestoration='manual';
    window.addEventListener('hashchange', ()=>this.resolve());
    // Record navigation and selected controls in the tap itself.
    // Back/forward and externally supplied hashes still use hashchange.
    if(document.addEventListener) document.addEventListener('click', event=>{
      if(event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link=event.target.closest && event.target.closest('a[href^="#/"]');
      if(!link || link.target || link.hasAttribute('download')) return;
      event.preventDefault(); this.go(link.getAttribute('href').slice(1));
    });
  }
  add(pattern, factory, level){
    const keys = [];
    const rx = new RegExp('^' + pattern.replace(/:[^/]+/g, m => { keys.push(m.slice(1)); return '([^/]+)'; }) + '$');
    this.routes.push({ rx, keys, factory, level: level||0 });
    return this;
  }
  admitNavigation(){
    const sheet=this.app._activeSheet?.sheet;
    if(sheet?.dataset.dismissLocked==='true')return false;
    if(sheet?.dataset.dirty==='true'){
      if(!confirm('Discard your unsaved changes?'))return false;
      delete sheet.dataset.dirty;
    }
    return true;
  }
  go(path, opts){
    if(!opts?.admitted&&!this.admitNavigation())return false;
    if(('#'+path) !== location.hash) history.pushState(null, '', '#'+path);
    this.resolve(opts);return true;
  }
  resolve(opts){
    const locked=this.app._activeSheet;
    if(locked?.sheet?.dataset.dismissLocked==='true'){
      // Back/hash changes must not write last_route or expose the old dataset
      // during a confirmed multi-store restore. Keep its current modal route.
      if(location.hash!==locked.returnRoute)history.replaceState(null,'',locked.returnRoute||'#/trips');
      return;
    }
    // Match the encoded path first: decoding the whole path turns an ID's %2F
    // into a route separator and double-decodes literal percent signs.
    const path = location.hash.replace(/^#/, '') || '/';
    if(path!==this._renderPath&&!opts?.admitted&&!this.admitNavigation()){
      history.replaceState(null,'','#'+(this._renderPath||'/trips'));return;
    }
    if(!this.app._activeSheet&&!this.app._closingSheet)try{this.app.store?.refreshFromStorage?.();}catch(error){console.warn(error.message);}
    let match = null, params = {}, def = null;
    for(const r of this.routes){
      const m = path.match(r.rx);
      if(m){
        try { r.keys.forEach((k,i)=>params[k] = decodeURIComponent(m[i+1])); }
        catch(e){ location.hash = '/trips'; return; }
        def = r; match = true; break;
      }
    }
    if(!match){ location.hash = '/trips'; return; }
    const view = def.factory(params);
    view.level = def.level;
    // Remember the current location so a cold app launch can restore it.
    try{ Storage.set('last_route', path); }catch(e){}
    this._render(view, 'none', opts);
  }
  _selectionFeedback(view, path){
    // Selection responds to the tap before content fades. Keep the surrounding
    // chrome/layout in place until the invisible route commit.
    const bar=document.getElementById('tabbar');
    if(view.tab && bar?.classList.contains('show')){
      const focused=[...bar.querySelectorAll('.tab')].indexOf(document.activeElement);
      bar.innerHTML=this.app._tabs(view.params.id||this.app.store.activeId(),view.tab,view);
      if(focused>=0)bar.querySelectorAll('.tab')[focused]?.focus({preventScroll:true});
    }
    if(this.current?.trip?.id===view.trip?.id && Number.isInteger(view.idx)){
      this.current.el?.querySelectorAll('[data-day]').forEach(button=>{
        const selected=Number(button.dataset.day)===view.idx;
        button.classList.toggle('selected',selected);
        button.setAttribute('aria-current',selected?'date':'false');
      });
    }
    if(view.tab==='map'&&this.current?.tab==='map')this.current.el?.querySelectorAll('a.map-chip').forEach(link=>{
      const selected=link.getAttribute('href')==='#'+path;
      link.classList.toggle('on',selected);
      if(selected)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
    });
  }
  finishTransition(){AppMotion.finishFade(document.getElementById('outlet'));}
  async whenTransitionEnds(){
    let pending;do{pending=this._transitionPromise;await pending;}while(pending!==this._transitionPromise);
    await AppMotion.whenFadeEnds(document.getElementById('outlet'));
    if(typeof TabMotion!=='undefined')await TabMotion.whenEnds();
  }
  _render(view, dir, opts){
    const prevY=typeof OverlayScroll!=='undefined'?OverlayScroll.position().y:window.scrollY,path=location.hash.slice(1);
    const tabDirection=typeof TabNavigation!=='undefined'?TabNavigation.direction(this.current,view):0;
    const focusDay=opts?.resetScroll&&document.activeElement?.dataset?.day;
    const key=view.companion&&view.tab==='trip'&&view.trip
      ? 'trip:'+view.trip.id+':day:'+view.idx:path;
    if(this._scrollKey)this._scrollPositions.set(this._scrollKey,prevY);
    const target=opts?.resetScroll?0:opts?.keepScroll?prevY:(this._scrollPositions.get(key)||0);
    const outlet=document.getElementById('outlet');
    const revision=this._navigationRevision=(this._navigationRevision||0)+1;
    this._selectionFeedback(view,path);
    const commit=()=>{
      if(revision!==this._navigationRevision)return;
      if(this.current?.unmount)try{this.current.unmount();}catch(e){}
      const node=view.build();outlet.replaceChildren(node);
      this.current=view;this._scrollKey=key;this._renderPath=path;
      this.app.applyChrome(view);
      try{view.mount();}catch(e){console.error(e);}
      if(focusDay!==undefined&&focusDay!==false)node.querySelector('[data-day="'+focusDay+'"]')?.focus({preventScroll:true});
      window.scrollTo({top:target,left:0,behavior:'instant'});
    };
    const change=()=>{
      if(revision!==this._navigationRevision)return;
      if(this._renderPath===path&&AppMotion.isFading(outlet)&&!opts?.instant)return AppMotion.whenFadeEnds(outlet);
      if(opts?.tabGesture&&typeof TabMotion!=='undefined')return TabMotion.commit(opts.tabGesture,outlet,commit);
      if(this.current&&!opts?.instant&&(tabDirection||opts?.tabReselect)&&typeof TabMotion!=='undefined')return TabMotion.slide(outlet,commit,tabDirection||-1);
      if(this.current&&this._renderPath!==path&&!opts?.instant&&typeof TabMotion!=='undefined')return TabMotion.slide(outlet,commit,TabNavigation.windowDirection(this.current,view));
      if(this.current&&this._renderPath!==path&&!opts?.instant)return AppMotion.fadeSwap(outlet,commit);
      AppMotion.cancelFade(outlet);commit();
    };
    // Menu actions often call close() immediately before routing. Keep its
    // real exit alive, including when another destination interrupts it.
    const sheet=this.app._activeSheet||this.app._closingSheet;
    const leavingSheet=sheet&&(!opts?.instant||this._renderPath!==path);
    this._transitionPromise=leavingSheet
      ? Promise.resolve(sheet.close({forNavigation:true,restoreFocus:false})).then(change)
      : Promise.resolve(change());
  }

}
/* ════════════ Views ════════════ */

/* Itineraries (root list) */
class OverviewView extends View {
  constructor(app,p){ super(app,p); this.trip = app.store.get(p.id); this.title = this.trip ? this.trip.name : 'Trip'; this.tab='overview'; this.showBack=true; this.back='/trips'; }
  render(){
    const t = this.trip; if(!t) return this.app.notFound();
    const ph = t.phase;
    let badge;
    if(ph.state==='before') badge = `<div class="count-badge"><div class="cb-num">${ph.n}</div><div class="cb-lbl">${ph.n===1?'day to go':'days to go'}</div></div>`;
    else if(ph.state==='during') badge = `<div class="count-badge live"><div class="cb-num">${ph.n+1}</div><div class="cb-lbl">of ${t.dayCount}</div></div>`;
    else badge = `<div class="count-badge"><div class="cb-num">✓</div><div class="cb-lbl">complete</div></div>`;
    const pills = (t.tags || ['🏔 Alps + Lakes']);
    const heroPills = [`<span class="chip">${svg('calendar')} ${t.dayCount} days</span>`,`<span class="chip">${svg('users')} ${t.travelers||1} travellers</span>`,`<span class="chip">${esc(t.tagline||'Trip')}</span>`].join('');

    // budget
    const exp = this.app.expensesFor(t.id);
    const spent = this.app.spentHome(t, exp);
    const budget = t.budget || 0;
    const pct = budget ? Math.min(100, Math.round(spent/budget*100)) : 0;
    const budgetCard = budget ? `
      <div class="card pad" style="margin-top:14px">
        <div class="row between"><div class="eyebrow">Budget</div><div class="muted" style="font-size:12px">${pct}% used</div></div>
        <div class="row between" style="margin:6px 0 9px"><strong style="font-size:20px;font-family:var(--font-ui);color:var(--navy-text)">${fmtMoney(spent,t.homeCurrency)}</strong><span class="muted" style="font-size:13px">of ${fmtMoney(budget,t.homeCurrency)}</span></div>
        <div class="meter"><i style="width:${pct}%"></i></div>
      </div>` : '';

    // up next
    let nextIdx = ph.state==='before' ? 0 : ph.state==='during' ? ph.n : -1;
    let nextCard = '';
    if(nextIdx >= 0 && t.days[nextIdx]){
      const d = t.days[nextIdx];
      nextCard = `<div class="section-head"><h2>${ph.state==='during'?'Today':'Up next'}</h2><a class="link" href="#/trip/${esc(t.id)}/days">All days ›</a></div>
        <a class="day-row" href="#/trip/${esc(t.id)}/day/${nextIdx+1}">
          <div class="day-num">${nextIdx+1}</div>
          <div class="dr-body"><div class="dr-date">${this.app.dateLabel(t,nextIdx)}</div><div class="dr-title">${esc(d.title)}</div>
          <div class="dr-tags">${(d.tags||[]).slice(0,3).map(x=>`<span>${esc(x)}</span>`).join('')}</div></div>
          <div class="dr-chev">›</div></a>`;
    }

    // Pre-Departure entry — kept because it isn't in the bottom tab bar (the old
    // 'Plan' tile grid duplicated tabs we already have, so it was dropped).
    const base = `#/trip/${esc(t.id)}`;
    const prep = (Array.isArray(t.prep) && t.prep.length) ? `<div class="section-head"><h2>Before you go</h2></div>
      <div class="tiles"><a class="tile" style="grid-column:1/-1" href="${base}/prep"><div class="tile-ico">${svg('briefcase')}</div><div class="tile-title">Pre-Departure</div><div class="tile-sub">Packing &amp; documents checklist</div></a></div>` : '';

    // hotels + book-in-advance chips, both driven by the trip's own data
    let extras = '';
    const hotels = Array.isArray(t.hotels) ? t.hotels : [];
    if(hotels.length){
      extras += `<div class="section-head"><h2>Your Hotels</h2></div><div class="stagger" style="display:grid;gap:10px">` +
        hotels.map(ho=>`<div class="card pad">${ho.nights?`<div class="eyebrow">${esc(ho.nights)}</div>`:''}
          <div style="font-family:var(--font-ui);font-size:20px;font-weight:600;color:var(--navy-text);margin-top:2px">${esc(ho.name)}</div>
          ${ho.loc?`<div class="muted" style="font-size:13px">${esc(ho.loc)}</div>`:''}
          ${ho.url?`<a class="btn ghost" style="margin-top:10px" href="${esc(ho.url)}" target="_blank" rel="noopener">Book / View</a>`:''}</div>`).join('') + `</div>`;
    }
    const bookings = Array.isArray(t.bookings) ? t.bookings : [];
    if(bookings.length){
      extras += `<div class="section-head"><h2>Book in Advance</h2></div><div class="book-grid stagger">` +
        bookings.map(b=>`<a class="book-card" href="${esc(b.url)}" target="_blank" rel="noopener">
          <div class="bk-ic">${esc(b.ico||'🎟')}</div>
          <div class="bk-body"><div class="bk-label">${esc(b.label)}</div><div class="bk-sub">Book ↗</div></div></a>`).join('') + `</div>`;
    }

    return `<div class="hero-card view-anim-fade">
        <div class="hero-top">
          <div class="hero-head">
            <div class="eyebrow">${ph.state==='after'?'Trip complete':ph.state==='during'?'On trip now':'Upcoming trip'}</div>
            <h1>${esc(t.name)}</h1>
          </div>
          ${badge}
        </div>
        <div class="hero-sub">${this.app.fmtRange(t)}</div>
        <div class="hero-pills">${heroPills}</div>
      </div>
      ${nextCard}
      ${budgetCard}
      ${prep}
      ${extras}`;
  }
}

/* Days list */
class DayDetailView extends View {
  constructor(app,p){ super(app,p); this.trip = app.store.get(p.id); this.idx = (parseInt(p.n,10)||1) - 1; this.title='Day '+(this.idx+1); this.tab='days'; this.showBack=true; this.back='/trip/'+p.id+'/days'; this.edit=false;
    if(this.trip && this.trip.days[this.idx]) app.setLastDay(p.id, this.idx); }
  render(){
    const t = this.trip; if(!t || !t.days[this.idx]) return this.app.notFound();
    const i = this.idx, d = t.days[i], ed = this.edit;
    const tl = d.timeline.map((s,j)=>{
      const label = s.placeQuery ? `<a class="dest" href="${gmaps(s.placeQuery)}" target="_blank" rel="noopener">${esc(s.label)}</a>` : esc(s.label);
      const note = s.note ? `<div class="tl-note">${esc(s.note)}</div>` : '';
      const book = s.bookLink ? `<a class="booknow" href="${esc(s.bookLink.url)}" target="_blank" rel="noopener">${svg('ticket')} ${esc(s.bookLink.label)}</a>` : '';
      const editBtns = ed ? `<div class="stop-edit"><button class="mini-btn" data-edit-stop="${j}">Edit</button><button class="mini-btn del" data-del-stop="${j}">Delete</button></div>` : '';
      return `<div class="tl-item ${esc(s.kind||'normal')}">
        <div class="tl-time">${esc(s.time||'')}</div><div class="tl-dot"></div>
        <div class="tl-body"><div class="tl-label">${label}</div>${note}${book}${this._pills(s.stopInfo)}${editBtns}</div></div>`;
    }).join('');
    const addStop = ed ? `<button class="add-stop-btn" id="addStopBtn">＋ Add stop</button>` : '';

    // cost row — shown when the day declares a `costs` array (per-person amounts in baseCurrency)
    let cost = '';
    if(Array.isArray(d.costs)){
      const items = d.costs;
      const cur = t.baseCurrency || 'CHF';
      const ppl = t.travelers || 1;
      if(items.length){
        const total = items.reduce((a,x)=>a + (Number(x.c)||0)*ppl, 0);
        const home = this.app.fx.convert(total, cur, t.homeCurrency);
        const homeStr = (home!=null && t.homeCurrency && t.homeCurrency!==cur) ? ` <span class="muted" style="font-weight:400;font-size:11px">≈ ${Math.round(home)} ${esc(t.homeCurrency)}</span>` : '';
        cost = `<div class="block"><h4>Day cost · ${ppl} ${ppl===1?'person':'people'}</h4><div class="cost-row"><span class="cost-bits">${items.map(x=>esc(x.n)).join(' · ')}</span><strong>${esc(cur)} ${total.toFixed(0)}${homeStr}</strong></div></div>`;
      } else {
        cost = `<div class="block"><h4>Day cost</h4><div class="cost-row"><span class="cost-bits">No paid attractions today</span><strong>—</strong></div></div>`;
      }
    }

    // checklist
    let check = '';
    const checklist = Array.isArray(d.checklist) ? d.checklist : [];
    if(checklist.length){
      const saved = Storage.getJSON('chk_'+t.id+'_'+i, []);
      check = `<div class="block"><h4>Checklist</h4><div id="dayChecklist">` +
        checklist.map((c,k)=>`<label class="check-row${saved.includes(k)?' done':''}" data-k="${k}"><input type="checkbox" ${saved.includes(k)?'checked':''}><span class="ct">${esc(c)}</span></label>`).join('') +
        `</div><div class="muted" style="font-size:10.5px;margin-top:6px">Saved on this device only</div></div>`;
    }

    const driveBtn = d.routeMapUrl ? `<a class="btn" href="${esc(d.routeMapUrl)}" target="_blank" rel="noopener">${svg('compass')} Driving route</a>` : '';
    const hasGeo = d.timeline.some(s=>typeof s.lat==='number' && typeof s.lon==='number');
    const stopsBtn = hasGeo ? `<a class="btn ghost" href="#/trip/${esc(t.id)}/map/${i+1}">${svg('map')} This day's stops</a>` : '';
    const route = (driveBtn||stopsBtn) ? `<div class="btn-row">${driveBtn}${stopsBtn}</div>` : '';

    // prev/next
    const prev = i>0 ? `<a href="#/trip/${esc(t.id)}/day/${i}"><div class="nav-card"><div class="nc-lbl">‹ Day ${i}</div><div class="nc-title">${esc(t.days[i-1].title)}</div></div></a>` : '<span style="flex:1"></span>';
    const next = i<t.dayCount-1 ? `<a href="#/trip/${esc(t.id)}/day/${i+2}"><div class="nav-card next"><div class="nc-lbl">Day ${i+2} ›</div><div class="nc-title">${esc(t.days[i+1].title)}</div></div></a>` : '<span style="flex:1"></span>';

    const editToolbar = ed ? `<div class="edit-toolbar">
        <button class="btn sm" id="editDayBtn">${svg('pencil')} Edit day details</button>
        <button class="btn sm" id="dayJsonBtn">${svg('code')} Edit JSON</button>
        <button class="btn sm danger" id="delDayBtn">${svg('trash')} Delete day</button>
      </div>` : '';

    return `<div class="detail-head">
        <div class="row between">
          <div class="eyebrow">${this.app.dateLabel(t,i)} · Day ${i+1} of ${t.dayCount}</div>
          <button class="icon-btn${ed?' primary':''}" id="editToggle" aria-label="${ed?'Done editing':'Edit day'}" title="${ed?'Done':'Edit day'}">${svg('pencil')}</button>
        </div>
        <h1>${esc(d.title)}</h1>
        <div class="detail-tags">${(d.tags||[]).map(x=>`<span class="chip">${esc(x)}</span>`).join('')}</div>
      </div>
      ${editToolbar}
      ${route}
      <div class="timeline">${tl}</div>
      ${addStop}
      ${cost}${check}
      <div class="detail-nav">${prev}${next}</div>`;
  }
  _rerender(){ this.el.innerHTML = this.render(); this.mount(); }
  _pills(p){
    if(!p) return '';
    const out=[];
    if(p.parking) out.push(`<div class="info-line parking"><span class="ico">${svg('parking')}</span><span>${esc(p.parking)}</span></div>`);
    if(p.fee!==undefined){
      const cur = (this.trip && this.trip.baseCurrency) || 'CHF';
      if(p.fee===0) out.push(`<div class="info-line fee free"><span class="ico">${svg('coin')}</span><span>Free</span></div>`);
      else if(typeof p.fee==='object') out.push(`<div class="info-line fee"><span class="ico">${svg('coin')}</span><span><strong>${cur} ${p.fee.chf}</strong> · ${esc(p.fee.note)}</span></div>`);
      else out.push(`<div class="info-line fee"><span class="ico">${svg('coin')}</span><span><strong>${cur} ${p.fee}</strong></span></div>`);
    }
    if(p.duration) out.push(`<div class="info-line"><span class="ico">${svg('clock')}</span><span>${esc(p.duration)}</span></div>`);
    if(p.hours) out.push(`<div class="info-line"><span class="ico">${svg('clock')}</span><span>${esc(p.hours)}</span></div>`);
    if(p.tip) out.push(`<div class="info-line tip"><span class="ico">${svg('bulb')}</span><span>${esc(p.tip)}</span></div>`);
    return out.length ? `<div class="stop-info">${out.join('')}</div>` : '';
  }
  mount(){
    const box = $('#dayChecklist', this.el);
    if(box) box.addEventListener('change', e=>{
      const row = e.target.closest('.check-row'); if(!row) return;
      const k = +row.dataset.k, key = 'chk_'+this.trip.id+'_'+this.idx;
      const saved = Storage.getJSON(key, []);
      if(e.target.checked){ if(!saved.includes(k)) saved.push(k); row.classList.add('done'); }
      else { const x=saved.indexOf(k); if(x>=0) saved.splice(x,1); row.classList.remove('done'); }
      Storage.setJSON(key, saved);
    });
    // edit-mode controls
    const toggle=$('#editToggle',this.el);
    toggle && toggle.addEventListener('click', ()=>{ this.edit=!this.edit; this._rerender(); });
    if(!this.edit) return;
    const t=this.trip;
    const editDay=$('#editDayBtn',this.el);
    editDay && editDay.addEventListener('click', ()=>this.app.openDayForm(t, this.idx, res=>{
      if(res==='deleted'){ this.app.router.go('/trip/'+t.id+'/days'); return; }
      this.trip=this.app.store.get(t.id); this._rerender();
    }));
    const dayJson=$('#dayJsonBtn',this.el);
    dayJson && dayJson.addEventListener('click', ()=>this.app.openDayJsonEditor(t, this.idx, ()=>{
      this.trip=this.app.store.get(t.id); this._rerender();
    }));
    const delDay=$('#delDayBtn',this.el);
    delDay && delDay.addEventListener('click', ()=>{
      if(!confirm('Delete day '+(this.idx+1)+'?')) return;
      try { this.app.deleteDayWithProgress(t.id, this.idx); } catch(e){ toast(e.message || 'Could not delete day'); return; }
      toast('Day deleted'); this.app.router.go('/trip/'+t.id+'/days');
    });
    const addStop=$('#addStopBtn',this.el);
    addStop && addStop.addEventListener('click', ()=>this.app.openStopForm(t, this.idx, null, ()=>{ this.trip=this.app.store.get(t.id); this._rerender(); }));
    // delegated stop edit/delete — attach to the persistent element once
    if(!this._delegated){
      this._delegated=true;
      this.el.addEventListener('click', e=>{
        if(!this.edit) return;
        const tt=this.trip;
        const ed=e.target.closest('[data-edit-stop]');
        if(ed){ this.app.openStopForm(tt, this.idx, +ed.dataset.editStop, ()=>{ this.trip=this.app.store.get(tt.id); this._rerender(); }); return; }
        const dl=e.target.closest('[data-del-stop]');
        if(dl){ if(!confirm('Delete this stop?')) return;
          try { this.app.deleteStop(tt.id, this.idx, +dl.dataset.delStop); } catch(e){ toast(e.message || 'Could not delete stop'); return; }
          toast('Stop deleted'); this.trip=this.app.store.get(tt.id); this._rerender(); }
      });
    }
  }
}

/* Map */
class MapView extends View {
  constructor(app,p){
    super(app,p); this.trip=app.store.get(p.id); this.tab='map'; this.showBack=false; this.companion=true;
    const count=this.trip?.days.length||0;
    this.focus=p.n!=null?Math.max(0,Math.min(Math.max(0,count-1),(parseInt(p.n,10)||1)-1)):null;
    this.title=this.focus!=null?'Day '+(this.focus+1)+' · Map':'Trip map';
    const previous=Math.max(0,Math.min(Math.max(0,count-1),app.lastDay(p.id)||0));
    this.back=tripPath(p.id,'day/'+((this.focus??previous)+1));
    if(this.trip&&this.focus!=null)app.setLastDay(p.id,this.focus);
    this._markers=new Map(); this._mounted=false;
  }
  build(){const el=super.build();el.classList.add('map-route','companion-view');return el;}
  // Keep every occurrence, including unlocated stops. Pin numbers are itinerary
  // positions, never the index of a filtered set of coordinates.
  _records(){
    const records=[];let number=0;
    (this.trip?.days||[]).forEach((day,dayIndex)=>{
      const places=ItineraryModel.projectDay(day,this.trip);
      (day.timeline||[]).forEach((stop,index)=>{
        number++;
        if(this.focus!=null&&dayIndex!==this.focus)return;
        records.push({stop,dayIndex,index,key:dayIndex+':'+index,number:this.focus==null?number:index+1,
          point:ItineraryModel.coordinates(stop),...places[index]});
      });
    });return records;
  }
  // A coordinate schematic, not route geometry. Unwrap the longitude interval
  // at its largest empty gap so a dateline crossing does not span the world.
  static schematic(records,width=400,height=280){
    const mapped=records.filter(r=>r.point);if(!mapped.length)return [];
    const longitude=p=>(p[1]%360+360)%360,sorted=[...new Set(mapped.map(r=>longitude(r.point)))].sort((a,b)=>a-b);
    let cut=sorted[0],gap=-1;
    sorted.forEach((value,i)=>{const next=sorted[(i+1)%sorted.length]+(i===sorted.length-1?360:0);if(next-value>gap){gap=next-value;cut=next%360;}});
    const latitudes=mapped.map(r=>r.point[0]),middle=(Math.min(...latitudes)+Math.max(...latitudes))/2,cos=Math.max(.000001,Math.cos(middle*Math.PI/180));
    const groups=new Map();mapped.forEach(r=>{const key=r.point.join(',');if(!groups.has(key))groups.set(key,{point:r.point,records:[],x:((longitude(r.point)-cut+360)%360)*cos,y:r.point[0]});groups.get(key).records.push(r);});
    const points=[...groups.values()],xs=points.map(p=>p.x),ys=points.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    const scale=Math.min(maxX===minX?Infinity:Math.max(1,width-64)/(maxX-minX),maxY===minY?Infinity:Math.max(1,height-64)/(maxY-minY)),factor=Number.isFinite(scale)?scale:1;
    return points.map(p=>({...p,x:width/2+(p.x-(minX+maxX)/2)*factor,y:height/2-(p.y-(minY+maxY)/2)*factor}));
  }
  _schematicHTML(){
    const pins=MapView.schematic(this.records).map(group=>{
      const numbers=group.records.length>3?group.records[0].number+' +'+(group.records.length-1):group.records.map(r=>r.number).join(' / '),names=group.records.map(r=>r.number+'. '+(r.stop.label||'Stop')).join('; ');
      return '<button class="schematic-pin" data-schematic-keys="'+esc(group.records.map(r=>r.key).join(' '))+'" style="left:'+group.x/4+'%;top:'+group.y/2.8+'%" aria-label="'+esc(names)+'"><span>'+numbers+'</span></button>';
    }).join('');
    return '<div class="map-schematic"><div class="schematic-heading"><span>Coordinate schematic</span><span aria-label="North is up">N ↑</span></div><div class="schematic-plot" aria-label="Saved stop positions, not roads">'+pins+'</div><p class="schematic-caption" id="schematicSelection" aria-live="polite">Saved coordinates · not roads</p></div>';
  }
  render(){
    const t=this.trip;if(!t)return this.app.notFound();
    this.records=this._records();const mapped=this.records.filter(r=>r.point),f=this.focus;
    const chips=t.days.map((day,i)=>'<a class="map-chip'+(i===f?' on':'')+'" href="#'+esc(tripPath(t.id,'map/'+(i+1)))+'"'+(i===f?' aria-current="page"':'')+'>Day '+(i+1)+'</a>').join('');
    const title=f==null?t.name:t.days[f]?.title;
    const route=f!=null?companionURL(t.days[f]?.routeMapUrl):'';
    let currentDay=-1;
    const rows=this.records.map(r=>{
      const s=r.stop,context=[r.area,r.subarea].filter((x,i,a)=>x&&a.indexOf(x)===i).join(' · ');
      const location=ItineraryModel.locationLabel(s,r),details=[s.time,context,location].filter(Boolean).join(' · '),parking=typeof s.stopInfo?.parking==='string'?s.stopInfo.parking.trim():'';
      const heading=this.focus==null&&r.dayIndex!==currentDay?'<li class="map-day-heading"><h2>Day '+(r.dayIndex+1)+(t.days[r.dayIndex].title?' · '+esc(t.days[r.dayIndex].title):'')+'</h2></li>':'';
      currentDay=r.dayIndex;
      const directions=ItineraryModel.directions(s);
      const title=r.point?'<button class="map-stop-name" data-map-select="'+r.key+'" aria-label="Show '+r.number+'. '+esc(s.label||'Stop')+' on map">'+esc(s.label||'Stop')+'</button>':'<strong class="map-stop-name">'+esc(s.label||'Stop')+'</strong>';
      return heading+'<li class="map-stop" data-map-row="'+r.key+'"><span class="map-stop-number" aria-hidden="true">'+r.number+'</span><div class="map-stop-content">'+title+(details?'<p>'+esc(details)+'</p>':'')+(parking?'<p>Parking · '+esc(parking)+'</p>':'')+(!r.point?'<p class="map-unlocated">Location not saved</p>':'')+'<div class="map-stop-actions">'+(directions?'<a href="'+esc(directions)+'" target="_blank" rel="noopener">Directions '+cIcon('arrow')+'</a>':'')+'<button data-map-details="'+r.key+'">Details '+cIcon('down')+'</button></div></div></li>';
    }).join('');
    return '<div class="map-view"><nav class="map-chips" aria-label="Map day"><a class="map-chip'+(f==null?' on':'')+'" href="#'+esc(tripPath(t.id,'map'))+'"'+(f==null?' aria-current="page"':'')+'>Whole trip</a>'+chips+'</nav>'+(title?'<h1 class="map-heading">'+esc(title)+'</h1>':'')+
      '<div class="map-layout"><section class="map-panel" aria-label="Stop map">'+(mapped.length?'<div id="mapEl" class="map-canvas" role="region" aria-label="Map of itinerary stops">'+this._schematicHTML()+'</div>':'<div class="map-no-locations">'+svg('map')+'<p>No saved stop locations'+(f==null?' for this trip':' for this day')+'.</p></div>')+
      '<div class="map-legend"><p id="mapStatus" role="status">'+(mapped.length?mapped.length+' of '+this.records.length+' stops mapped · Online map':'Your stops and saved directions are below.')+'</p><button id="mapRetry" hidden>Retry map</button>'+(route?'<a class="map-route-link" href="'+esc(route)+'" target="_blank" rel="noopener">Open route in Maps '+cIcon('arrow')+'</a>':'')+'</div></section>'+
      '<section class="map-stop-list" aria-label="Stops in itinerary order"><ol>'+rows+'</ol>'+(!rows?'<p class="map-empty-list">No stops for this day.</p>':'')+'</section></div></div>';
  }
  mount(){
    if(!this.trip)return;this._mounted=true;
    this.el.querySelectorAll('[data-map-select]').forEach(button=>button.onclick=()=>this._select(button.dataset.mapSelect,true));
    this.el.querySelectorAll('[data-map-details]').forEach(button=>button.onclick=()=>{const r=this.records.find(row=>row.key===button.dataset.mapDetails);if(r)this.app.openStopDetails(this.trip,r.dayIndex,r.index);});
    this.el.querySelector('#mapRetry').onclick=()=>this._loadMap();
    this._onOnline=()=>this._loadMap();
    this._onOffline=()=>this._showSchematic('Offline');
    window.addEventListener('online',this._onOnline);window.addEventListener('offline',this._onOffline);
    const strip=this.el.querySelector('.map-chips'),current=strip?.querySelector('.map-chip.on');if(strip&&current)strip.scrollLeft=Math.max(0,current.offsetLeft-strip.offsetLeft-(strip.clientWidth-current.offsetWidth)/2);
    this._bindSchematic();this._loadMap();
  }
  _alive(){return this._mounted&&this.el?.isConnected&&this.app.router.current===this;}
  _status(message,retry=false){if(!this._alive())return;this.el.querySelector('#mapStatus').textContent=message;this.el.querySelector('#mapRetry').hidden=!retry;}
  _bindSchematic(){
    this._schematicResize?.disconnect();
    const plot=this.el.querySelector('.schematic-plot');
    const layout=()=>{if(!plot?.isConnected)return;const rect=plot.getBoundingClientRect(),points=MapView.schematic(this.records,rect.width,rect.height);plot.querySelectorAll('[data-schematic-keys]').forEach((node,i)=>{node.style.left=points[i].x+'px';node.style.top=points[i].y+'px';});};
    layout();this._schematicResize=plot&&typeof ResizeObserver==='function'?new ResizeObserver(layout):null;this._schematicResize?.observe(plot);
    this.el.querySelectorAll('[data-schematic-keys]').forEach(button=>button.onclick=()=>{
      const keys=button.dataset.schematicKeys.split(' '),key=keys.includes(this._selectedKey)?this._selectedKey:keys[0];this._select(key,false);
      const row=this.el.querySelector('[data-map-row="'+key+'"]');row?.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    });
    if(this._selectedKey)this._paintSelection(this._selectedKey);
  }
  _disposeMap(){
    clearTimeout(this._tilesTimer);this._resize?.disconnect();this._resize=null;
    const map=this._map;this._map=null;map?.remove();this._tilesLayer=null;this._markers.clear();
  }
  _showSchematic(reason){
    if(!this._alive())return;const el=this.el.querySelector('#mapEl');if(!el)return;
    this._mapAttempt=(this._mapAttempt||0)+1;clearTimeout(this._loadTimer);this._loading=false;this._disposeMap();
    el.innerHTML=this._schematicHTML();this._bindSchematic();
    this._status(reason+' · '+this.records.filter(r=>r.point).length+' of '+this.records.length+' stops have saved coordinates',navigator.onLine!==false);
  }
  _loadMap(){
    const el=this.el.querySelector('#mapEl');if(!el||this._loading||this._map)return;
    if(navigator.onLine===false){this._showSchematic('Offline');return;}
    this._loading=true;const attempt=this._mapAttempt=(this._mapAttempt||0)+1;
    this._status('Loading online map · saved coordinates shown');
    // The local view remains usable while the map library loads or on error.
    this._loadTimer=setTimeout(()=>{if(this._alive()&&attempt===this._mapAttempt)this._showSchematic('Online map unavailable');},5000);
    this.app.loadLeaflet().then(L=>{
      if(!this._alive()||attempt!==this._mapAttempt)return;
      if(navigator.onLine===false){this._showSchematic('Offline');return;}
      clearTimeout(this._loadTimer);this._mountMap(L,el);
    }).catch(()=>{if(this._alive()&&attempt===this._mapAttempt)this._showSchematic('Online map unavailable');}).finally(()=>{if(attempt===this._mapAttempt)this._loading=false;});
  }
  _mountMap(L,el){
    const mapped=this.records.filter(r=>r.point);if(!mapped.length)return;
    const canvas=document.createElement('div');canvas.className='online-map-canvas';el.append(canvas);
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const map=L.map(canvas,{scrollWheelZoom:false,doubleClickZoom:false,zoomAnimation:!reduced,fadeAnimation:false,markerZoomAnimation:false});this._map=map;
    // No route geometry is stored. The online view and local fallback both
    // show supplied positions without suggesting a road route between them.
    const points=mapped.map(r=>r.point);
    if(points.every(p=>p[0]===points[0][0]&&p[1]===points[0][1]))map.setView(points[0],13,{animate:false});
    else map.fitBounds(points,{padding:[36,36],maxZoom:15,animate:false});
    this._tilesLayer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'});
    let painted=false, failed=false, partial=null;
    const current=()=>this._alive()&&this._map===map;
    const paintStatus=()=>{
      if(!painted||partial===failed)return;
      partial=failed;
      this._status(mapped.length+' of '+this.records.length+' stops mapped · '+(failed?'Some map tiles unavailable':'Online map'));
    };
    this._tilesLayer.on('loading',()=>{if(current())failed=false;});
    this._tilesLayer.on('tileerror',()=>{if(current()){failed=true;paintStatus();}});
    this._tilesLayer.on('tileload',()=>{
      if(!current()||painted)return;
      painted=true;
      clearTimeout(this._tilesTimer);
      this._schematicResize?.disconnect();
      el.querySelector('.map-schematic')?.remove();
      canvas.classList.add('ready');
      paintStatus();
    });
    this._tilesLayer.on('load',()=>{
      if(!current())return;
      // Leaflet's load event also fires when all requests failed.
      if(!painted){
        // Leaflet still accesses its map after dispatching load; do not tear it
        // down while that callback stack is still running.
        queueMicrotask(()=>{if(current()&&!painted)this._showSchematic('Map tiles unavailable');});
      }else paintStatus();
    });
    this._tilesTimer=setTimeout(()=>{if(current()&&!painted)this._showSchematic('Map tiles unavailable');},5000);
    this._tilesLayer.addTo(map);if(this._map!==map)return;
    mapped.forEach(r=>{
      const s=r.stop,meta=[this.focus==null?'Day '+(r.dayIndex+1):'',s.time,r.area,r.subarea].filter(Boolean).join(' · ');
      const icon=L.divIcon({className:'itinerary-map-marker',html:'<span class="map-pin-number">'+r.number+'</span>',iconSize:[44,44],iconAnchor:[22,22],popupAnchor:[0,-18]});
      const marker=L.marker(r.point,{icon,title:r.number+'. '+(s.label||'Stop'),alt:r.number+'. '+(s.label||'Stop'),keyboard:true,riseOnHover:true}).addTo(map);
      marker.bindPopup('<strong>'+r.number+'. '+esc(s.label||'Stop')+'</strong>'+(meta?'<p>'+esc(meta)+'</p>':''),{autoPan:false});
      marker.on('click',()=>this._select(r.key,false));this._markers.set(r.key,marker);
    });
    if(this._selectedKey)this._select(this._selectedKey,false);
    this._resize=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(this._alive())map.invalidateSize({animate:false,pan:false});}):null;
    this._resize?.observe(el);
  }
  _paintSelection(key){
    const row=this.el.querySelector('[data-map-row="'+key+'"]');
    this.el.querySelectorAll('[data-map-row]').forEach(node=>node.classList.toggle('selected',node===row));
    this.el.querySelectorAll('[data-schematic-keys]').forEach(node=>{const on=node.dataset.schematicKeys.split(' ').includes(key);node.classList.toggle('selected',on);node.setAttribute('aria-pressed',String(on));});
    const caption=this.el.querySelector('#schematicSelection'),record=this.records.find(r=>r.key===key);
    if(caption&&record)caption.textContent=record.number+'. '+(record.stop.label||'Stop')+(record.stop.time?' · '+record.stop.time:'');
  }
  _select(key,fromList){
    if(!this._alive())return;this._selectedKey=key;this._paintSelection(key);
    const marker=this._markers.get(key),reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for(const [id,pin]of this._markers){pin.getElement()?.classList.toggle('selected',id===key);pin.setZIndexOffset(id===key?1000:0);}
    if(fromList)this.el.querySelector('.map-panel').scrollIntoView({block:'nearest',behavior:reduced?'instant':'smooth'});
    if(!marker)return;
    if(fromList)this._map.panTo(marker.getLatLng(),{animate:!reduced,duration:.15});
    marker.openPopup();
  }
  unmount(){
    this._mounted=false;this._mapAttempt=(this._mapAttempt||0)+1;clearTimeout(this._loadTimer);this._loading=false;
    window.removeEventListener('online',this._onOnline);window.removeEventListener('offline',this._onOffline);this._schematicResize?.disconnect();this._disposeMap();
  }
}

/* Currency converter */
class App {
  constructor(){
    this.store = new TripStore();
    this.fx = new FX();
    this.router = new Router(this);
    this._routes();
    this._chrome();
  }
  _routes(){
    // One live route table; old bookmarks remain explicit aliases.
    const routes = [
      ['/', TripLibraryView, 0], ['/trips', TripLibraryView, 0],
      ['/trip/:id/overview', CompanionTripView, 1], ['/trip/:id/days', CompanionTripView, 1],
      ['/trip/:id/day/:n', CompanionTripView, 1], ['/trip/:id/day/:n/edit', DayDetailView, 2],
      ['/trip/:id/summary', OverviewView, 2],
      ['/trip/:id/map', MapView, 1], ['/trip/:id/map/:n', MapView, 1],
      ['/trip/:id/currency', CompactConverterView, 1], ['/trip/:id/spend', CompanionSpendingView, 1],
      ['/trip/:id/essentials', CompanionEssentialsView, 1], ['/trip/:id/prep', CompanionEssentialsView, 1, {section:'prep'}]
    ];
    routes.forEach(([path, ViewType, level, params])=>{
      this.router.add(path, values=>new ViewType(this, params?{...values,...params}:values), level);
    });
  }
  _chrome(){
    const back=$('#backBtn'), theme=$('#themeBtn');
    back.addEventListener('click', ()=>{ if(this._back) this.router.go(this._back); else history.back(); });
    theme.addEventListener('click', ()=>this.toggleTheme());
    this._syncThemeIcon();
  }
  start(){
    const landing=TripLibraryModel.launch(location.hash);
    if(landing!==location.hash)history.replaceState(null,'',landing);
    this.router.resolve();
    this.fx.refresh();
    if(typeof TabNavigation!=='undefined')TabNavigation.install(this);
  }
  applyChrome(view){
    $('#appTitle').textContent = view.title || 'Travel';
    const back=$('#backBtn');
    back.style.visibility = view.showBack ? 'visible' : 'hidden';
    this._back = view.showBack ? (view.back || null) : null;
    // tab bar
    const bar=$('#tabbar');
    if(view.tab){
      const id = view.params.id || this.store.activeId();
      bar.innerHTML = this._tabs(id, view.tab, view);
      if(typeof TabMotion!=='undefined')TabMotion.setBarVisible(true,{immediate:!this.router._chromeMounted});else bar.classList.add('show');
    } else {
      if(typeof TabMotion!=='undefined')TabMotion.setBarVisible(false,{immediate:!this.router._chromeMounted});else {bar.classList.remove('show');bar.innerHTML='';}
    }
    this.router._chromeMounted=true;
    this._syncThemeIcon();
  }
  _tabs(id, active, view){
    const t=[
      ['overview','home','Overview'],['days','calendar','Days'],['map','map','Map'],['spend','card','Spend'],['convert','exchange','Convert']
    ];
    const ld=this.lastDay(id);
    const trip=this.store.get(id);
    const route={overview:'overview',days:'days',map:'map',spend:'spend',convert:'currency'};
    // Persist the current day: Days returns to it, Map focuses it.
    if(ld!=null && trip && ld>=0 && ld<trip.dayCount){
      route.days = 'day/'+(ld+1);
      route.map = 'map/'+(ld+1);
    }
    // But when already inside a specific day, the Days tab goes up to the list.
    if(view instanceof DayDetailView) route.days = 'days';
    return t.map(([key,ico,lbl])=>`<a class="tab${key===active?' active':''}" href="#/trip/${esc(id)}/${route[key]}"><span class="tab-ico">${svg(ico)}</span>${lbl}</a>`).join('');
  }
  toggleTheme(){
    const cur=document.documentElement.getAttribute('data-theme')||'light';
    const next=cur==='dark'?'light':'dark';
    document.documentElement.setAttribute('data-theme',next);
    Storage.set('theme',next);
    const meta=$('#themeColorMeta'); if(meta) meta.setAttribute('content', next==='dark'?'#09090b':'#f5f5f7');
    this._syncThemeIcon();
  }
  _syncThemeIcon(){ const b=$('#themeBtn'); if(b) b.innerHTML = (document.documentElement.getAttribute('data-theme')==='dark') ? svg('sun') : svg('moon'); }

  /* helpers */
  ddmmyyyy(d){ const p=n=>String(n).padStart(2,'0'); return `${p(d.getDate())}/${p(d.getMonth()+1)}/${d.getFullYear()}`; }
  isoToDDMM(iso){ const m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; }
  ddmmToISO(s){ const m=String(s||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if(!m) return '';
    const dd=+m[1], mm=+m[2], yy=+m[3]; if(mm<1||mm>12||dd<1||dd>31) return '';
    const dt=new Date(yy,mm-1,dd); if(dt.getFullYear()!==yy||dt.getMonth()!==mm-1||dt.getDate()!==dd) return '';
    const p=n=>String(n).padStart(2,'0'); return `${yy}-${p(mm)}-${p(dd)}`; }
  fmtRange(t){ return `${this.ddmmyyyy(t.start)} – ${this.ddmmyyyy(t.end)}`; }
  dateLabel(t,i){ const d=t.dayDate(i); return `${WD[d.getDay()]} ${this.ddmmyyyy(d)}`; }
  fmtDateShort(iso){ const m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${+m[3]} ${MO[+m[2]-1]}` : ''; }
  /* The date a new expense should default to: today, clamped into the trip range. */
  defaultExpenseDate(trip){
    const t=new Date(); t.setHours(0,0,0,0);
    const p=n=>String(n).padStart(2,'0');
    const iso=`${t.getFullYear()}-${p(t.getMonth()+1)}-${p(t.getDate())}`;
    if(trip && trip.startDate && trip.endDate){
      if(iso < trip.startDate) return trip.startDate;
      if(iso > trip.endDate) return trip.endDate;
    }
    return iso;
  }
  notFound(){ return `<div class="empty"><div class="e-ico">${svg('help')}</div><h3>Not found</h3><p><a class="link" href="#/trips">Back to itineraries</a></p></div>`; }
  emptyDays(t){ return `<div class="empty"><div class="e-ico">${svg('calendar')}</div><h3>No days yet</h3></div>`; }
  currencyOptions(sel){
    return CURRENCY_GROUPS.map(g=>`<optgroup label="${esc(g.label)}">`+
      g.items.map(c=>`<option value="${c}"${c===sel?' selected':''}>${c}</option>`).join('')+`</optgroup>`).join('');
  }
  lastDay(id){ if(this._sessionLastDays && this._sessionLastDays.has(id)) return this._sessionLastDays.get(id); const v=Storage.get('lastday_'+id); return (v===''||v==null) ? null : parseInt(v,10); }
  setLastDay(id, idx){ if(!this._sessionLastDays) this._sessionLastDays=new Map(); this._sessionLastDays.set(id,idx); try{ Storage.set('lastday_'+id, String(idx)); return true; }catch(e){ return false; } }
  clearLastDay(id){ if(!this._sessionLastDays) this._sessionLastDays=new Map(); this._sessionLastDays.set(id,null); try{ Storage.set('lastday_'+id, ''); return true; }catch(e){ return false; } }
  expensesFor(id){ const records=Storage.getJSON('expenses_'+id, []);return Array.isArray(records)?AppData.expenseIds(records.filter(item=>item&&typeof item==='object'&&!Array.isArray(item))):[]; }
  saveExpenses(id,arr){ Storage.setJSON('expenses_'+id, arr); }
  spentHome(trip, exp){ return (exp||[]).reduce((a,e)=>a + (this.fx.convert(e.amt, e.cur, trip.homeCurrency)||0), 0); }
  loadLeaflet(){
    if(window.L&&this._leafletStylesReady)return Promise.resolve(window.L);
    if(this._leafletP)return this._leafletP;
    const assets=[];
    const load=(tag,url)=>new Promise((resolve,reject)=>{
      const node=document.createElement(tag);assets.push(node);let timer;
      const done=error=>{clearTimeout(timer);node.onload=node.onerror=null;error?reject(error):resolve();};
      node.onload=()=>{if(tag==='link')this._leafletStylesReady=true;done();};node.onerror=()=>done(new Error('Map assets unavailable'));
      if(tag==='link'){node.rel='stylesheet';node.href=url;}else node.src=url;
      timer=setTimeout(()=>done(new Error('Map loading timed out')),12000);document.head.appendChild(node);
    });
    this._leafletP=Promise.all([load('link','./assets/vendor/leaflet/leaflet.css'),window.L?Promise.resolve():load('script','./assets/vendor/leaflet/leaflet.js')])
      .then(()=>{if(!window.L)throw new Error('Map assets unavailable');return window.L;})
      .catch(error=>{assets.forEach(node=>node.remove());this._leafletStylesReady=false;this._leafletP=null;throw error;});
    return this._leafletP;
  }

  exportSpendPDF(trip){
    const exp=this.expensesFor(trip.id).slice().sort(this._expCmp);
    if(!exp.length){ toast('No expenses to export'); return; }
    const hc=trip.homeCurrency;
    const spent=this.spentHome(trip,exp), budget=trip.budget||0;
    const sums={}; exp.forEach(e=>{ const v=this.fx.convert(e.amt,e.cur,hc)||0; sums[e.cat]=(sums[e.cat]||0)+v; });
    const catRows=Object.keys(sums).sort((a,b)=>sums[b]-sums[a]).map(c=>{
      const l=(CATS[c]||CATS.other);
      return `<tr><td>${esc(l.label)}</td><td class="r">${esc(fmtMoney(sums[c],hc))}</td></tr>`;
    }).join('');
    const rows=exp.map(e=>{
      const l=(CATS[e.cat]||CATS.other);
      const home=this.fx.convert(e.amt,e.cur,hc);
      const orig=e.cur===hc?'':esc(fmtMoney(e.amt,e.cur));
      return `<tr><td>${esc(this.fmtDateShort(e.date))}</td><td>${esc(l.label)}</td><td>${esc(e.note||'')}</td><td class="r">${orig}</td><td class="r">${esc(fmtMoney(home,hc))}</td></tr>`;
    }).join('');
    const today=this.ddmmyyyy(new Date());
    const report=`<div class="pdf-doc">
      <h1>${esc(trip.name)}</h1>
      <p class="sub">${esc(this.fmtRange(trip))} · Spending report</p>
      <div class="tot">${esc(fmtMoney(spent,hc))}</div>
      <div class="meta">Total spent${budget?` · ${esc(fmtMoney(Math.max(0,budget-spent),hc))} of ${esc(fmtMoney(budget,hc))} remaining`:''} · ${exp.length} item${exp.length===1?'':'s'} · generated ${esc(today)}</div>
      <h2>By category</h2>
      <table><tbody>${catRows}</tbody></table>
      <h2>All expenses</h2>
      <table>
        <thead><tr><th>Date</th><th>Category</th><th>Note</th><th class="r">Paid</th><th class="r">${esc(hc)}</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><td colspan="4">Total</td><td class="r">${esc(fmtMoney(spent,hc))}</td></tr></tfoot>
      </table></div>`;
    // Render the report inside the app as a full-screen overlay with a Back button,
    // so the user is never stranded (a popup window has no in-app way back, especially
    // in a standalone PWA). The toolbar's Save button triggers the browser print dialog.
    const overlay=h('<div class="pdf-overlay" role="dialog" aria-modal="true" aria-labelledby="pdfTitle"></div>');
    const reportTrigger=document.activeElement;
    overlay.innerHTML=`
      <div class="pdf-bar">
        <button class="appbar-btn" id="pdfBack" aria-label="Back">‹</button>
        <span class="pdf-title" id="pdfTitle">Spending report</span>
        <button class="pdf-print" id="pdfPrint">${svg('file')} Save as PDF</button>
      </div>
      <div class="pdf-scroll">${report}</div>`;
    overlay.style.animation='none';
    // Options may have called close() in this same handler. Keep its painted
    // surface still until the full-screen report has slid over it.
    const previous=this._activeSheet;
    let retained=previous?.retainForReplacement?.({keepBackdrop:true}) || [];
    if(this._activeSheet===previous)this._activeSheet=null;
    const backdrop=retained.length?(previous?.handoffBackdrop?.()||h('<div class="sheet-backdrop"></div>')):null;
    if(backdrop)document.body.appendChild(backdrop);
    document.body.appendChild(overlay);
    OverlayScroll.acquire(overlay);
    overlay.querySelector('#pdfBack').focus({preventScroll:true});
    let closed=false,reportMotion=null;
    const release=()=>{
      const predecessors=retained;retained=[];
      predecessors.forEach(item=>item.close({immediate:true,restoreFocus:false,keepScrollLock:true}));
      backdrop?.remove();
    };
    if(!AppMotion.reduced() && overlay.animate){
      reportMotion=overlay.animate([{transform:'translateY(100%)'},{transform:'translateY(0)'}],{duration:AppMotion.duration,easing:AppMotion.easing,fill:'both'});
      reportMotion.finished.then(()=>{if(!closed){reportMotion.cancel();reportMotion=null;release();}},()=>{});
    }else release();
    const cleanup=()=>{
      if(closed) return; closed=true;
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('keydown', onKey);
      overlay.inert=true;
      // Continue every visible surface from its painted position when Back
      // interrupts entrance; neither the report nor its predecessor disappears.
      const from=getComputedStyle(overlay).transform;
      if(reportMotion){reportMotion.cancel();reportMotion=null;}
      const departures=retained.map(item=>item.close({restoreFocus:false,keepScrollLock:true}));
      const done=()=>{
        release();overlay.remove();OverlayScroll.release(overlay);
        const target=previous?.returnFocus || reportTrigger;
        if(!this._activeSheet && target?.isConnected && (!previous || location.hash===previous.returnRoute))target.focus({preventScroll:true});
      };
      if(AppMotion.reduced() || typeof overlay.animate!=='function'){Promise.all(departures).then(done);return;}
      const y=from==='none'?0:new DOMMatrixReadOnly(from).m42;
      const remaining=Math.max(0,Math.min(1,1-y/Math.max(1,overlay.offsetHeight)));
      reportMotion=overlay.animate([{transform:from},{transform:'translateY(100%)'}],{duration:AppMotion.duration*remaining,easing:AppMotion.easing,fill:'both'});
      Promise.all([...departures,reportMotion.finished.catch(()=>{})]).then(done);
    };
    // One history entry guards the overlay so the hardware/browser back gesture closes
    // it (and lands back in the app) instead of leaving the user stranded on the report.
    const onPop=()=>cleanup();
    history.pushState({pdf:1}, '');
    window.addEventListener('popstate', onPop);
    const closeBtn=()=>{ if(history.state && history.state.pdf) history.back(); else cleanup(); };
    const onKey=event=>{
      if(event.key==='Escape'){event.preventDefault();closeBtn();}
      else if(event.key==='Tab'){
        const first=overlay.querySelector('#pdfBack'),last=overlay.querySelector('#pdfPrint');
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
      }
    };
    document.addEventListener('keydown',onKey);
    overlay.querySelector('#pdfBack').addEventListener('click', closeBtn);
    overlay.querySelector('#pdfPrint').addEventListener('click', ()=>{ try{ window.print(); }catch(e){} });
  }
  /* Sort expenses newest first by date, then by entry time. */
  _expCmp(a,b){ const da=a.date||'', db=b.date||''; if(da!==db) return db<da?-1:1; return (b.ts||0)-(a.ts||0); }

  /* ── Export / Import ── */
  download(filename, text){
    const blob=new Blob([text],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a'); a.href=url; a.download=filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url), 1000);
  }
  exportTrip(trip){
    const data=this.store.trips[trip.id]; if(!data) return;
    this.download((trip.id||'trip')+'.json', JSON.stringify(data,null,2));
    toast('Exported '+trip.name);
  }
  /* Copy text to clipboard, with a legacy fallback for non-secure contexts. */
  copyText(text){
    if(navigator.clipboard && navigator.clipboard.writeText){
      return navigator.clipboard.writeText(text).catch(()=>this._copyFallback(text));
    }
    return this._copyFallback(text);
  }
  _copyFallback(text){
    return new Promise((res,rej)=>{
      try{
        const ta=document.createElement('textarea'); ta.value=text;
        ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta);
        ta.focus(); ta.select(); document.execCommand('copy'); ta.remove(); res();
      }catch(e){ rej(e); }
    });
  }
  /* Parse pasted JSON, tolerating ```json fences and surrounding prose. */
  _parseImport(raw){
    let s = String(raw).trim();
    const fence = s.match(/```(?:json|jsonc)?\s*([\s\S]*?)```/i);
    if(fence) s = fence[1].trim();
    try{ return JSON.parse(s); }catch(e){}
    // Fall back: slice from the first opening brace/bracket to the last closing one.
    const fObj = s.indexOf('{'), fArr = s.indexOf('[');
    let start, close;
    if(fArr!==-1 && (fObj===-1 || fArr<fObj)){ start=fArr; close=']'; }
    else { start=fObj; close='}'; }
    if(start===-1) throw new Error("That isn't valid JSON");
    const end = s.lastIndexOf(close);
    if(end>start){ try{ return JSON.parse(s.slice(start, end+1)); }catch(e){} }
    throw new Error("That isn't valid JSON");
  }
  openImport(onDone){
    const ui=this.sheet(`
      <h3>Import itinerary</h3>
      <div class="hint">Copy the AI prompt below, paste it into any AI (Claude / ChatGPT / Gemini) with your rough plan, then paste its JSON reply here. Or pick a <code>.json</code> file you exported earlier. Code fences and extra text are stripped automatically.</div>
      <button class="btn ghost block" id="impCopyPrompt" style="margin-bottom:12px">${svg('copy')} Copy AI prompt</button>
      <div class="form-row"><label>JSON file</label><input id="impFile" type="file" accept="application/json,.json"></div>
      <textarea id="impText" placeholder='{ "name": "My Trip", "startDate": "2026-01-01", ... }'></textarea>
      <div class="sheet-actions"><button class="btn ghost block" id="impCancel">Cancel</button><button class="btn block" id="impGo">Import</button></div>`);
    ui.$('#impCopyPrompt').addEventListener('click', ()=>{
      fetch('./AI_JSON_GUIDE.md').then(r=>{ if(!r.ok) throw 0; return r.text(); })
        .then(txt=>this.copyText(txt).then(()=>toast('AI prompt copied — paste it into any AI')))
        .catch(()=>toast('Couldn\'t load the prompt'));
    });
    ui.$('#impFile').addEventListener('change', e=>{
      const f=e.target.files[0]; if(!f) return;
      const r=new FileReader(); r.onload=()=>{ ui.$('#impText').value=r.result; }; r.readAsText(f);
    });
    ui.$('#impCancel').addEventListener('click', ui.close);
    ui.$('#impGo').addEventListener('click', ()=>{
      let raw=ui.$('#impText').value.trim();
      if(!raw){ toast('Paste JSON or pick a file'); return; }
      let obj; try{ obj=this._parseImport(raw); }catch(e){ toast(e.message||'That isn\'t valid JSON'); return; }
      const trips = Array.isArray(obj) ? obj : [obj];
      let lastId=null, n=0;
      try{
        trips.forEach(o=>{ lastId=this.store.add(o); n++; });
      }catch(e){ toast(e.message||'Import failed'); return; }
      if(lastId) this.store.setActive(lastId);
      ui.close(); toast(n>1?('Imported '+n+' trips'):'Itinerary imported');
      onDone && onDone(lastId);
    });
    if (ui.focus) ui.focus('#impText');
  }

  /* ── Create / edit trip meta ── */
  openTripForm(trip, onDone, onCancel){
    const editing=!!trip;
    const d = trip ? this.store.trips[trip.id] : { name:'', tagline:'', startDate:'', endDate:'', travelers:2, baseCurrency:'CHF', homeCurrency:'AED', budget:0 };
    const ui=this.sheet(`
      <h3>${editing?'Edit trip':'New itinerary'}</h3>
      <div class="form-row"><label>Name</label><input id="tfName" value="${esc(d.name)}" placeholder="e.g. Japan Spring 2026" autocomplete="off"></div>
      <div class="form-row"><label>Tagline</label><input id="tfTag" value="${esc(d.tagline||'')}" placeholder="e.g. Cherry blossoms + temples" autocomplete="off"></div>
      <div class="form-grid">
        <div class="form-row"><label>Start date</label><input id="tfStart" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/yyyy" value="${esc(this.isoToDDMM(d.startDate))}" autocomplete="off"></div>
        <div class="form-row"><label>End date</label><input id="tfEnd" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/yyyy" value="${esc(this.isoToDDMM(d.endDate))}" autocomplete="off"></div>
      </div>
      <div class="form-grid">
        <div class="form-row"><label>Travellers</label><input id="tfTrav" type="number" min="1" value="${esc(d.travelers||1)}"></div>
        <div class="form-row"><label>Budget (${esc(d.homeCurrency||'AED')})</label><input id="tfBudget" type="number" min="0" value="${esc(d.budget||0)}"></div>
      </div>
      <div class="form-grid">
        <div class="form-row"><label>Spending currency</label><select id="tfBase">${this.currencyOptions(d.baseCurrency||'CHF')}</select></div>
        <div class="form-row"><label>Home currency</label><select id="tfHome">${this.currencyOptions(d.homeCurrency||'AED')}</select></div>
      </div>
      ${editing?'':'<div class="hint">A blank day will be created for each date in the range — you can edit them afterwards.</div>'}
      <div class="sheet-actions"><button class="btn ghost block" id="tfCancel">Cancel</button><button class="btn block" id="tfSave">${editing?'Save changes':'Create trip'}</button></div>`);
    ui.$('#tfCancel').addEventListener('click', ()=>{ ui.close(); if(onCancel) onCancel(); });
    // Auto-insert slashes so the field reads dd/mm/yyyy as you type.
    const maskDate=(el)=>el.addEventListener('input', ()=>{
      const v=el.value.replace(/[^\d]/g,'').slice(0,8);
      el.value = v.length>=5 ? v.slice(0,2)+'/'+v.slice(2,4)+'/'+v.slice(4)
               : v.length>=3 ? v.slice(0,2)+'/'+v.slice(2) : v;
    });
    maskDate(ui.$('#tfStart')); maskDate(ui.$('#tfEnd'));
    ui.$('#tfSave').addEventListener('click', ()=>AppData.write(()=>{
      const meta={
        name:ui.$('#tfName').value.trim(),
        tagline:ui.$('#tfTag').value.trim(),
        startDate:this.ddmmToISO(ui.$('#tfStart').value),
        endDate:this.ddmmToISO(ui.$('#tfEnd').value),
        travelers:ui.$('#tfTrav').value,
        budget:ui.$('#tfBudget').value,
        baseCurrency:ui.$('#tfBase').value,
        homeCurrency:ui.$('#tfHome').value
      };
      if(!meta.name){ toast('Give your trip a name'); return; }
      if(!/^\d{4}-\d{2}-\d{2}$/.test(meta.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(meta.endDate)){ toast('Enter dates as dd/mm/yyyy'); return; }
      if(meta.endDate < meta.startDate){ toast('End date is before start'); return; }
      try{
        if(editing){
          const next=Object.assign({}, d, this.store.normalizeTrip(Object.assign({}, d, meta, { id:trip.id, days:d.days })));
          next.id = trip.id; // keep the same id so expenses/checklist/routes stay linked (normalizeTrip can re-slug)
          this.store.update(trip.id, next);
          ui.close(); toast('Trip updated'); onDone && onDone(trip.id);
        } else {
          const t=this.store.blankTrip(meta);
          const id=this.store.add(t); t.id=id; this.store.setActive(id);
          ui.close(); toast('Trip created'); onDone && onDone(t.id);
        }
      }catch(e){ toast(e.message||'Could not save'); }
    }));
    if (ui.focus) ui.focus('#tfName');
  }

  /* ── Per-trip action menu (edit / export / activate / delete) ── */
  openTripMenu(trip){
    const ui=this.sheet(`
      <h3>${esc(trip.name)}</h3>
      <div class="menu-list">
        <button data-a="edit"><span class="mi">${svg('pencil')}</span>Edit details</button>
        <button data-a="json"><span class="mi">${svg('code')}</span>Edit JSON</button>
        <button data-a="export"><span class="mi">${svg('upload')}</span>Export JSON</button>
        <button data-a="active"><span class="mi">${svg('star')}</span>Set as active trip</button>
        <button data-a="delete" class="danger"><span class="mi">${svg('trash')}</span>Delete trip</button>
      </div>
      <div class="sheet-actions"><button class="btn ghost block" id="tmCancel">Cancel</button></div>`);
    ui.$('#tmCancel').addEventListener('click', ui.close);
    ui.sheet.querySelector('.menu-list').addEventListener('click', e=>{
      const b=e.target.closest('[data-a]'); if(!b) return;
      const a=b.dataset.a;
      if(a==='edit'){ ui.close(); this.openTripForm(trip, ()=>this.router.resolve(), ()=>this.openTripMenu(trip)); }
      else if(a==='json'){ ui.close(); this.openJsonEditor(trip, ()=>this.router.resolve(), ()=>this.openTripMenu(trip)); }
      else if(a==='export'){ ui.close(); this.exportTrip(trip); }
      else if(a==='active'){ this.store.setActive(trip.id); ui.close(); toast(trip.name+' is now active'); this.router.resolve(); }
      else if(a==='delete'){
        this.openDeleteTrip(trip);
      }
    });
  }

  /* ── Edit the trip's raw JSON directly ── */
  openJsonEditor(trip, onDone, onCancel){
    const data=this.store.trips[trip.id]; if(!data){ toast('Trip not found'); return; }
    const ui=this.sheet(`
      <h3>Edit JSON</h3>
      <div class="hint">Edit this itinerary's raw data. The <code>id</code> is kept fixed so your expenses and checklist stay attached. Invalid JSON won't be saved.</div>
      <button class="btn ghost block" id="jeCopy" style="margin-bottom:12px">${svg('copy')} Copy JSON</button>
      <textarea id="jeText" spellcheck="false" autocapitalize="off" autocomplete="off" style="font-family:var(--font-ui);line-height:1.5;min-height:46vh;white-space:pre"></textarea>
      <div class="sheet-actions"><button class="btn ghost block" id="jeCancel">Cancel</button><button class="btn block" id="jeSave">Save changes</button></div>`);
    ui.$('#jeText').value = JSON.stringify(data, null, 2);
    ui.$('#jeCopy').addEventListener('click', ()=> this.copyText(ui.$('#jeText').value).then(()=>toast('JSON copied')).catch(()=>toast('Copy failed')) );
    ui.$('#jeCancel').addEventListener('click', ()=>{ ui.close(); if(onCancel) onCancel(); });
    ui.$('#jeSave').addEventListener('click', ()=>AppData.writeModal(ui,()=>{
      let obj; try{ obj=this._parseImport(ui.$('#jeText').value); }catch(e){ toast(e.message||'That isn\'t valid JSON'); return; }
      if(Array.isArray(obj)) obj=obj[0];
      let normalized; try{ normalized=this.store.normalizeTrip(obj); }catch(e){ toast(e.message||'Could not save'); return; }
      normalized.id = trip.id; // keep editing the same trip so expenses/checklist stay linked
      try { this.store.update(trip.id, normalized); } catch(e){ toast(e.message || 'Could not save'); return; }
      ui.close(); toast('Itinerary updated'); onDone && onDone(trip.id);
    }));
    if (ui.focus) ui.focus('#jeText');
  }

  /* ── Edit a single day's raw JSON directly ── */
  openDayJsonEditor(trip, idx, onDone){
    const data=this.store.trips[trip.id];
    if(!data || !data.days || !data.days[idx]){ toast('Day not found'); return; }
    const ui=this.sheet(`
      <h3>Edit day ${idx+1} JSON</h3>
      <div class="hint">Edit just this day's raw data — <code>title</code>, <code>date</code>, <code>tags</code> and <code>timeline</code>. Invalid JSON won't be saved.</div>
      <button class="btn ghost block" id="djCopy" style="margin-bottom:12px">${svg('copy')} Copy JSON</button>
      <textarea id="djText" spellcheck="false" autocapitalize="off" autocomplete="off" style="font-family:var(--font-ui);line-height:1.5;min-height:46vh;white-space:pre"></textarea>
      <div class="sheet-actions"><button class="btn ghost block" id="djCancel">Cancel</button><button class="btn block" id="djSave">Save changes</button></div>`);
    ui.$('#djText').value = JSON.stringify(data.days[idx], null, 2);
    ui.$('#djCopy').addEventListener('click', ()=> this.copyText(ui.$('#djText').value).then(()=>toast('JSON copied')).catch(()=>toast('Copy failed')) );
    ui.$('#djCancel').addEventListener('click', ui.close);
    ui.$('#djSave').addEventListener('click', ()=>AppData.writeModal(ui,()=>{
      try { this.replaceDayJSON(trip.id, idx, this._parseImport(ui.$('#djText').value)); } catch(e){ toast(e.message || 'Could not update this day'); return; }
      ui.close(); toast('Day updated'); onDone && onDone(idx);
    }));
    if (ui.focus) ui.focus('#djText');
  }

  /* ── Add / edit / delete a day ── */
  openDayForm(trip, idx, onDone){
    const editing = idx!=null;
    const data=this.store.trips[trip.id];
    const day = editing ? data.days[idx] : { title:'', date:'', tags:[], timeline:[] };
    const ui=this.sheet(`
      <h3>${editing?'Edit day '+(idx+1):'Add a day'}</h3>
      <div class="form-row"><label>Title</label><input id="dfTitle" value="${esc(day.title||'')}" placeholder="e.g. Arrival in Tokyo" autocomplete="off"></div>
      <div class="form-row"><label>Date</label><input id="dfDate" type="date" value="${esc(day.date||'')}"></div>
      <div class="form-row"><label>Tags (comma separated)</label><input id="dfTags" value="${esc((day.tags||[]).join(', '))}" placeholder="e.g. 🚄 Travel, 🏯 Sightseeing" autocomplete="off"></div>
      <div class="sheet-actions">
        ${editing?'<button class="btn danger block" id="dfDelete">Delete</button>':'<button class="btn ghost block" id="dfCancel">Cancel</button>'}
        <button class="btn block" id="dfSave">${editing?'Save':'Add day'}</button>
      </div>`);
    const cancel=ui.$('#dfCancel'); cancel && cancel.addEventListener('click', ui.close);
    const del=ui.$('#dfDelete');
    del && del.addEventListener('click', ()=>{
      if(!confirm('Delete day '+(idx+1)+'?')) return;
      try { this.deleteDayWithProgress(trip.id, idx); } catch(e){ toast(e.message || 'Could not delete day'); return; }
      ui.close(); toast('Day deleted'); onDone && onDone('deleted');
    });
    ui.$('#dfSave').addEventListener('click', ()=>{
      const title=ui.$('#dfTitle').value.trim(); if(!title){ toast('Day needs a title'); return; }
      const tags=ui.$('#dfTags').value.split(',').map(s=>s.trim()).filter(Boolean);
      const date=ui.$('#dfDate').value || undefined;
      const next=JSON.parse(JSON.stringify(this.store.trips[trip.id]));
      if(editing){ Object.assign(next.days[idx], { title, tags, date }); }
      else { next.days.push({ title, date, tags, timeline:[] }); }
      try { this.store.update(trip.id, next); } catch(e){ toast(e.message || 'Could not save day'); return; }
      ui.close(); toast(editing?'Day saved':'Day added'); onDone && onDone(editing?idx:next.days.length-1);
    });
    if (ui.focus) ui.focus('#dfTitle');
  }

  /* ── Add / edit / delete a timeline stop ── */
  openStopForm(trip, di, si, onDone){
    const editing = si!=null;
    const data=this.store.trips[trip.id];
    const tl=data.days[di].timeline;
    const s = editing ? tl[si] : { time:'', label:'', note:'', placeQuery:'', kind:'normal', bookLink:null };
    const kinds=[['normal','Normal'],['highlight','Highlight'],['meal','Meal'],['transport','Transport'],['hotel','Hotel']];
    const ui=this.sheet(`
      <h3>${editing?'Edit stop':'Add stop'}</h3>
      <div class="form-grid">
        <div class="form-row"><label>Time</label><input id="sfTime" value="${esc(s.time||'')}" placeholder="e.g. 09:30" autocomplete="off"></div>
        <div class="form-row"><label>Type</label><select id="sfKind">${kinds.map(([k,l])=>`<option value="${k}"${(s.kind||'normal')===k?' selected':''}>${l}</option>`).join('')}</select></div>
      </div>
      <div class="form-row"><label>Label</label><input id="sfLabel" value="${esc(s.label||'')}" placeholder="e.g. Senso-ji Temple" autocomplete="off"></div>
      <div class="form-row"><label>Map search (optional)</label><input id="sfPlace" value="${esc(s.placeQuery||'')}" placeholder="e.g. Senso-ji, Tokyo" autocomplete="off"></div>
      <div class="form-row"><label>Note (optional)</label><input id="sfNote" value="${esc(s.note||'')}" placeholder="Anything to remember" autocomplete="off"></div>
      <div class="form-grid">
        <div class="form-row"><label>Booking label (optional)</label><input id="sfBookLabel" value="${esc(s.bookLink&&s.bookLink.label||'')}" placeholder="e.g. Buy tickets" autocomplete="off"></div>
        <div class="form-row"><label>Booking URL (optional)</label><input id="sfBookUrl" value="${esc(s.bookLink&&s.bookLink.url||'')}" placeholder="https://…" autocomplete="off"></div>
      </div>
      <div class="sheet-actions">
        ${editing?'<button class="btn danger block" id="sfDelete">Delete</button>':'<button class="btn ghost block" id="sfCancel">Cancel</button>'}
        <button class="btn block" id="sfSave">${editing?'Save':'Add stop'}</button>
      </div>`);
    const cancel=ui.$('#sfCancel'); cancel && cancel.addEventListener('click', ui.close);
    const del=ui.$('#sfDelete');
    del && del.addEventListener('click', ()=>{
      try { this.deleteStop(trip.id, di, si); } catch(e){ toast(e.message || 'Could not delete stop'); return; }
      ui.close(); toast('Stop deleted'); onDone && onDone();
    });
    ui.$('#sfSave').addEventListener('click', ()=>{
      const label=ui.$('#sfLabel').value.trim(); if(!label){ toast('Stop needs a label'); return; }
      const next=JSON.parse(JSON.stringify(this.store.trips[trip.id]));
      const timeline=next.days[di].timeline, previousTimeline=timeline.slice();
      const o={ ...(editing ? timeline[si] : s), time:ui.$('#sfTime').value.trim(), label };
      delete o.note; delete o.placeQuery; delete o.kind; delete o.bookLink;
      const note=ui.$('#sfNote').value.trim(); if(note) o.note=note;
      const place=ui.$('#sfPlace').value.trim(); if(place) o.placeQuery=place;
      const kind=ui.$('#sfKind').value; if(kind && kind!=='normal') o.kind=kind;
      const bl=ui.$('#sfBookLabel').value.trim(), bu=ui.$('#sfBookUrl').value.trim();
      if(bu && !/^https?:\/\//i.test(bu)){ toast('Use an http or https booking URL'); return; }
      if(bu) o.bookLink={ label:bl||'Book', url:bu };
      if(editing) timeline[si]=o; else timeline.push(o);
      this.refreshDayRoute(next.days[di], previousTimeline);
      try { this.store.update(trip.id, next); } catch(e){ toast(e.message || 'Could not save stop'); return; }
      ui.close(); toast(editing?'Stop saved':'Stop added'); onDone && onDone();
    });
    if (ui.focus) ui.focus('#sfLabel');
  }
}

/* update banner */
window.__showUpdateBanner = function(reg){
  if($('#updateBanner')) return;
  const b=h(`<div class="update-banner" id="updateBanner"><span style="flex:1;font-size:13px">A new version is ready.</span><button>Refresh</button></div>`);
  b.querySelector('button').addEventListener('click', ()=>{ if(reg.waiting) reg.waiting.postMessage({type:'SKIP_WAITING'}); else location.reload(); });
  document.body.appendChild(b);
};
