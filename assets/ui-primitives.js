import { AppMotion } from './motion.js';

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
  folder:'<path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/><path d="M3 9h18"/>',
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

export { $, $$, CATS, CAT_COLORS, CURRENCIES, CURRENCY_GROUPS, FX_FALLBACK, ICONS, MO, WD, esc, fmtMoney, gmaps, h, kCompact, svg, toast, uid };
