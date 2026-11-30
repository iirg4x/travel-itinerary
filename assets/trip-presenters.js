import { isoLocal } from './dates.js';
import { Storage } from './storage.js';
import { esc, fmtMoney } from './ui-primitives.js';

/* Travel companion. Existing storage and secondary routes stay compatible. */
'use strict';
function cIcon(name){
 const paths={
 search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
 list:'<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
 wallet:'<path d="M4 7V5l13-3v5M4 7h16v14H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><path d="M16 12h6v5h-6z"/>',
 exchange:'<path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4"/>',
 down:'<path d="m6 9 6 6 6-6"/>',chevron:'<path d="m9 5 7 7-7 7"/>',arrow:'<path d="M6 18 18 6M6 6h12v12"/>',
 document:'<path d="M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h8"/>',
 plus:'<path d="M12 4v16M4 12h16"/>',dots:'<circle cx="4" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="20" cy="12" r="1"/>',
 check:'<path d="m5 12 4 4L19 6"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
 bed:'<path d="M3 4v17M21 12v9M3 17h18M3 9h6v8M9 10h9a3 3 0 0 1 3 3v4"/>',
 food:'<path d="M4 3v6q3 4 6 0V3M7 3v18M18 3v18M18 3q-6 6 0 10"/>',
 train:'<rect x="5" y="2" width="14" height="17" rx="4"/><path d="M5 12h14M9 19l-3 3M15 19l3 3M9 6h6"/><circle cx="9" cy="15" r=".7"/><circle cx="15" cy="15" r=".7"/>',
 car:'<path d="m4 12 2-6a2 2 0 0 1 2-1.5h8A2 2 0 0 1 18 6l2 6M4 12h16v7H4zm3 3h1m8 0h1M5 19v2m14-2v2"/>',
 insurance:'<path d="M4 3h11l4 4v3M4 3v18h8M8 8h6m-6 4h2m5 0 4-1 4 1v3c0 3-2 5-4 6-2-1-4-3-4-6z"/>',
 pin:'<path d="m15 3 6 6-3 1-4 4v4l-8-8h4l4-4zm-4 11-7 7"/>',
 settings:'<path d="M9.31 5.00L10.02 2.71L13.98 2.71L14.69 5.00L16.72 6.17L19.06 5.64L21.04 9.06L19.41 10.83L19.41 13.17L21.04 14.94L19.06 18.36L16.72 17.83L14.69 19.00L13.98 21.29L10.02 21.29L9.31 19.00L7.28 17.83L4.94 18.36L2.96 14.94L4.59 13.17L4.59 10.83L2.96 9.06L4.94 5.64L7.28 6.17Z"/><circle cx="12" cy="12" r="3.25"/>',
 importFile:'<path d="M10 3h7l4 4v14H10M17 3v5h4M2 12h12m-4-4 4 4-4 4"/>',
 downloadFile:'<path d="M6 3h10l4 4v14H6zM16 3v5h4M13 10v7m-3-3 3 3 3-3"/>',
 checklist:'<path d="m2 6 2 2 4-4M11 6h11m-11 6h11m-11 6h11M2 15l2 2 4-4"/>',
 archive:'<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v12h14V8m-9 4h4"/>',
 folder:'<path d="M2 6h8l2 3h10v12H2zM2 6V3h8l2 3h10v3"/>'
 };
 return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.document)+'</svg>';
}
function companionURL(value){ if(typeof value!=='string'||!/^https?:\/\//i.test(value.trim()))return '';try{const u=new URL(value,location.href);return /^https?:$/.test(u.protocol)?u.href:'';}catch(e){return '';} }
function companionVisits(id){const value=Storage.getJSON('visited_'+id,{});return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}
function companionFee(value,currency){try{return new Intl.NumberFormat('en',{style:'currency',currency:currency||'EUR',maximumFractionDigits:2}).format(Number(value));}catch(e){return fmtMoney(value,currency);}}
function tripPath(id,tail){return '/trip/'+encodeURIComponent(id)+'/'+tail;}
function companionRange(t,style){
 const a=t.start,b=t.end;
 if(isNaN(a)||isNaN(b)) return '';
 if(style==='month-first'){
  const simple=date=>date.toLocaleDateString('en-US',{month:'short',day:'numeric'});
  const full=date=>date.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
  if(isoLocal(a)===isoLocal(b))return full(a);
  return (a.getFullYear()===b.getFullYear()?simple(a):full(a))+' – '+full(b);
 }
 const month=new Intl.DateTimeFormat('en',{month:'short'});
 return a.getMonth()===b.getMonth()&&a.getFullYear()===b.getFullYear()
  ? a.getDate()+'–'+b.getDate()+' '+month.format(b)+' '+b.getFullYear()
  : a.toLocaleDateString('en',{day:'numeric',month:'short'})+' – '+b.toLocaleDateString('en',{day:'numeric',month:'short',year:'numeric'});
}
function companionDayIndex(app,t){
 const today=isoLocal(), current=t.days.findIndex((d,i)=>isoLocal(t.dayDate(i))===today);
 return current>=0?current:Math.max(0,Math.min(t.dayCount-1,app.lastDay(t.id)||0));
}

function tripHeading(t){
 return '<header class="trip-header"><h1><button type="button" class="trip-switch" id="tripSwitch" aria-label="'+esc(t.name+', back to Your Trips')+'" data-library-return><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg><strong>'+esc(t.name)+'</strong></button></h1><button type="button" class="trip-menu-trigger" id="tripMenuTrigger" aria-label="Trip &amp; data" aria-haspopup="dialog">'+cIcon('dots')+'</button><p class="trip-date-range">'+esc(companionRange(t,'month-first'))+'</p></header>';
}
function tripDaySelector(t,index,{spending=false,anchor,compact=true}={}){
 const face=(top,bottom)=>{
  const label='<span>'+top+'</span> <strong>'+bottom+'</strong>';
  return '<span class="day-face">'+label+'</span>';
 };
 const tiles=t.days.map((day,i)=>{
  const date=t.dayDate(i),selected=i===index;
  const arcOffset=compact&&Number.isInteger(index)?' data-arc-offset="'+Math.max(-2,Math.min(2,i-index))+'"':'';
  return '<button type="button" class="day-choice'+(selected?' selected':'')+'" data-day="'+i+'"'+(i===anchor?' data-day-anchor':'')+arcOffset+' aria-label="'+esc(date.toLocaleDateString('en',{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'" aria-current="'+(selected?'date':'false')+'">'+face(date.toLocaleDateString('en',{weekday:'short'}),date.getDate())+'</button>';
 }).join('');
 return '<div class="day-selector'+(compact?' day-slider':'')+'" aria-label="'+(spending?'Choose spending day':'Choose day')+'">'+tiles+'</div>';
}
function centerTripDay(root,{from,smooth=false}={}){
 const strip=root.querySelector('.day-selector'),selected=strip?.querySelector('.day-choice.selected, [data-day-anchor]');
 if(!selected)return;
 if(Number.isFinite(from))strip.scrollLeft=from;
 const frame=strip.getBoundingClientRect(),tile=selected.getBoundingClientRect();
 const center=strip.scrollLeft+(tile.left-frame.left)+(tile.width-strip.clientWidth)/2;
 strip.scrollTo({left:center,behavior:smooth?'smooth':'instant'});
}
function mountTripDayAnchor(root,options){
 const strip=root.querySelector('.day-selector');
 if(!strip)return;
 const first=strip.querySelector('.day-choice'),last=strip.querySelector('.day-choice:last-child');
 const updateEdges=()=>{
  if(!first||!last)return;
  const frame=strip.getBoundingClientRect();
  const left=String(first.getBoundingClientRect().left<frame.left-1);
  const right=String(last.getBoundingClientRect().right>frame.right+1);
  if(strip.dataset.railLeft!==left)strip.dataset.railLeft=left;
  if(strip.dataset.railRight!==right)strip.dataset.railRight=right;
 };
 strip.addEventListener('scroll',updateEdges,{passive:true});
 centerTripDay(root,options);
 updateEdges();
 let width=strip.clientWidth;
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
  const next=strip.clientWidth;
  if(next&&next!==width){width=next;centerTripDay(root);updateEdges();}
 }):null;
 observer?.observe(strip);
 return ()=>{strip.removeEventListener('scroll',updateEdges);observer?.disconnect();};
}

// Sample the current visual pose rather than the layout dimensions. A second
// selection can continue from an in-flight scale, tilt or color without a jump.
function dayFacePose(face){
 const {scale,rotate,translate,backgroundColor,color}=getComputedStyle(face);
 return {scale,rotate,translate,backgroundColor,color};
}
function captureTripDayFaces(root){
 if(!root||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return null;
 return new Map([...root.querySelectorAll('.day-slider .day-face')].map(face=>[
  face.parentElement.dataset.day,dayFacePose(face)
 ]));
}
function animateTripDayFaces(root,before,easing){
 if(!before?.size)return;
 for(const face of root.querySelectorAll('.day-slider .day-face')){
  const from=before.get(face.parentElement.dataset.day);
  if(!from||!face.animate)continue;
  const to=dayFacePose(face);
  if(Object.keys(to).some(key=>from[key]!==to[key]))face.animate([from,to],{duration:260,easing});
 }
}

export { cIcon, companionDayIndex, companionFee, companionRange, companionURL, companionVisits, tripPath, tripHeading, tripDaySelector, centerTripDay, mountTripDayAnchor, captureTripDayFaces, animateTripDayFaces };
