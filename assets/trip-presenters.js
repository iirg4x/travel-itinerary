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
let monthDay,monthDayYear;
function companionRange(t,style){
 const a=t.start,b=t.end;
 if(isNaN(a)||isNaN(b)) return '';
 if(style==='month-first'){
  monthDay??=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric'});
  monthDayYear??=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric'});
  if(isoLocal(a)===isoLocal(b))return monthDayYear.format(a);
  return (a.getFullYear()===b.getFullYear()?monthDay:monthDayYear).format(a)+' – '+monthDayYear.format(b);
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

// Shared title, dates and trip controls; day selection belongs to each view.
function tripMainHeader(t){
 return '<div class="trip-main-header"><header class="trip-header"><h1><button type="button" class="trip-switch" id="tripSwitch" aria-label="'+esc(t.name+', back to Your Trips')+'" data-library-return><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg><strong>'+esc(t.name)+'</strong></button></h1><button type="button" class="trip-menu-trigger" id="tripMenuTrigger" aria-label="Trip options" aria-haspopup="dialog">'+cIcon('dots')+'</button><p class="trip-date-range">'+esc(companionRange(t,'month-first'))+'</p></header></div>';
}
function mountTripHeader(root,app,trip){
 const header=root.querySelector('.trip-main-header');
 if(!header)return;
 header.querySelector('#tripSwitch').onclick=()=>app.openTripSwitcher();
 header.querySelector('#tripMenuTrigger').onclick=()=>app.openTripMenu(trip);
}
// One pair of formatters for the entire rail, reused when a view changes.
let dayLabel,dayWeekday;
function tripDaySelector(t,index,{spending=false,anchor,compact=true}={}){
 dayLabel??=new Intl.DateTimeFormat('en',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 dayWeekday??=new Intl.DateTimeFormat('en',{weekday:'short'});
 const face=(top,bottom)=>{
  const label='<span>'+top+'</span> <strong>'+bottom+'</strong>';
  return '<span class="day-face">'+label+'</span>';
 };
 const tiles=t.days.map((day,i)=>{
  const date=t.dayDate(i),selected=i===index;
  return '<button type="button" class="day-choice'+(selected?' selected':'')+'" data-day="'+i+'"'+(i===anchor?' data-day-anchor':'')+' aria-label="'+esc(dayLabel.format(date))+'" aria-current="'+(selected?'date':'false')+'">'+face(dayWeekday.format(date),date.getDate())+'</button>';
 }).join('');
 return '<div class="day-selector'+(compact?' day-slider':'')+'" role="group" aria-label="'+(spending?'Choose spending day':'Choose day')+'">'+tiles+'</div>';
}
const dayScrollMotion={duration:360,easing:'cubic-bezier(.3,.08,.25,1)'};
const railMoves=new WeakMap(),highlights=new WeakMap();

// Save the painted position, including a fractional day during a fast retap.
// Trip and Map replace the view. Spending keeps its existing buttons.
function captureDayRail(root){
 const strip=root?.querySelector('.day-slider');
 if(!strip)return;
 const selected=strip.querySelector('.selected');
 return {from:strip.scrollLeft,selection:highlights.get(strip)?.position??(selected?Number(selected.dataset.day):null)};
}

// One blue window moves over the dates. Only the two labels intersecting it
// need contrasting ink. They stay aligned with their real, accessible buttons.
function dayHighlight(strip){
 const current=highlights.get(strip);
 if(current)return current;
 const first=strip.firstElementChild,last=strip.lastElementChild,count=strip.childElementCount;
 if(count<2)return;
 const step=(last.getBoundingClientRect().left-first.getBoundingClientRect().left)/(count-1);
 if(!step)return;
 const marker=document.createElement('span');
 marker.className='day-highlight';
 marker.setAttribute('aria-hidden','true');
 marker.style.height=first.firstElementChild.offsetHeight+'px';
 const labels=new Map();
 let enlarged;
 const highlight={
  step,
  paint(value){
   // A resize or wheel scroll can retire this drag before its last frame.
   if(highlights.get(strip)!==highlight)return;
   if(!marker.parentNode){strip.dataset.gliding='';strip.append(marker);}
   const position=highlight.position=Math.max(0,Math.min(count-1,value));
   const left=Math.floor(position),right=Math.ceil(position);
   const nearest=strip.children[Math.round(position)].firstElementChild;
   if(enlarged!==nearest){enlarged?.style.removeProperty('scale');enlarged=nearest;}
   marker.style.transform='translate3d('+position*step+'px,-50%,0)';
   for(const [i,label] of labels)if(i<left||i>right){label.remove();labels.delete(i);}
   for(let i=left;i<=right;i++){
    const face=strip.children[i].firstElementChild;
    let label=labels.get(i);
    if(!label){
     label=face.cloneNode(true);
     label.className='day-highlight-label';label.removeAttribute('style');
     marker.append(label);labels.set(i,label);
    }
    // At the midpoint both labels are at rest. Only the label under
    // the center of the highlight can grow beyond its normal size.
    const weight=Math.max(0,1-2*Math.abs(position-i));
    const scale=.86+.14*weight*weight*(3-2*weight);
    if(face===nearest)face.style.scale=String(scale);
    label.style.transform='translate3d('+(i-position)*step+'px,0,0) scale('+scale+')';
   }
  },
  clear(){
   enlarged?.style.removeProperty('scale');
   marker.remove();delete strip.dataset.gliding;highlights.delete(strip);
  }
 };
 highlights.set(strip,highlight);
 return highlight;
}

// Follow a swipe on the day content without choosing a date until release.
function followDaySwipe(root){
 const strip=root.querySelector('.day-slider'),tile=strip?.querySelector('.selected');
 if(!tile||dayDrag||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const {from,selection}=captureDayRail(root);
 railMoves.get(strip)?.();
 const highlight=dayHighlight(strip);
 if(!highlight)return;
 const {step}=highlight;
 // Keep the initial motion nearly linear and ease up to one date of travel.
 return dx=>{
  const delta=-dx/Math.hypot(step*1.5,dx);
  strip.scrollLeft=from+step*delta;
  highlight.paint(selection+delta);
 };
}

function centerTripDay(root,{from,selection,smooth=false,onFrame}={}){
 const strip=root.querySelector('.day-selector'),selected=strip?.querySelector('.day-choice.selected, [data-day-anchor]');
 if(!selected)return;
 selection??=highlights.get(strip)?.position;
 railMoves.get(strip)?.();
 if(Number.isFinite(from))strip.scrollLeft=from;
 const frame=strip.getBoundingClientRect(),tile=selected.getBoundingClientRect();
 const start=strip.scrollLeft,limit=strip.scrollWidth-strip.clientWidth;
 const center=Math.max(0,Math.min(limit,start+tile.left-frame.left+(tile.width-strip.clientWidth)/2));
 const distance=Number.isFinite(selection)&&selected.classList.contains('selected')?Number(selected.dataset.day)-selection:0;
 if(!smooth||!strip.animate||(Math.abs(start-center)<1&&Math.abs(distance)<.01)){
  highlights.get(strip)?.clear();
  strip.scrollLeft=center;
  return;
 }
 if(!distance)highlights.get(strip)?.clear();
 const highlight=distance?dayHighlight(strip):null;
 highlight?.paint(selection);
 // A single frame clock prevents the highlight and scroll drifting apart.
 // Lead the centering slightly so the slide is visible even between two
 // centered dates. Cap the lead on long jumps to stay inside a narrow strip.
 const lead=Math.max(-2,Math.min(2,distance));
 const clock=strip.animate([],{...dayScrollMotion,fill:'both'});
 let frameId;
 const stop=()=>{
  cancelAnimationFrame(frameId);clock.cancel();railMoves.delete(strip);
  highlight?.clear();
 };
 const tick=()=>{
  const progress=clock.effect.getComputedTiming().progress??0;
  strip.scrollLeft=start+(center-start)*progress;
  highlight?.paint(selection+distance*progress+lead*progress*(1-progress)*(2-progress));
  onFrame?.();
  if(progress<1)frameId=requestAnimationFrame(tick);
  else stop();
 };
 railMoves.set(strip,stop);
 frameId=requestAnimationFrame(tick);
}

// Preview only the rail while held. A single committed click on release
// goes through the same selection handler as a tap or keyboard activation.
let dayDrag=null,releaseRoot=null;
function dayRailNavigation(root){
 return root===releaseRoot?{resetScroll:false,keepScroll:true}:{};
}
function lockDayRailDrag(root,strip,stopScroll){
 const scope=strip.closest('#outlet');
 if(!scope)return ()=>{};
 let abortDrag,touchDrag;
 const start=(id,x,y,touch)=>{
  if(dayDrag)return;
  const tiles=[...strip.querySelectorAll('.day-choice')],original=strip.querySelector('.day-choice.selected');
  const all=root.querySelector('.spend-toolbar [data-all-days]');
  const allWasSelected=all?.getAttribute('aria-pressed')==='true';
  const drag={id,x,y,axis:null};
  let preview=original,frameId=null,latestDx=0,geometry,highlight;
  dayDrag=drag;
  const paint=next=>{
   if(next===preview)return;
   preview?.classList.remove('selected');
   preview?.setAttribute('aria-current','false');
   next?.classList.add('selected');
   next?.setAttribute('aria-current','date');
   if(all)all.setAttribute('aria-pressed',String(!next&&allWasSelected));
   preview=next;
  };
  // Touch can report more often than the display paints. Apply the newest
  // position on every available browser frame, not on a timer or fixed FPS.
  const follow=()=>{
   frameId=null;
   strip.scrollLeft=geometry.scroll-latestDx;
   const position=geometry.step>0?(geometry.center+strip.scrollLeft)/geometry.step:0;
   paint(tiles[Math.max(0,Math.min(tiles.length-1,Math.round(position)))]);
   highlight?.paint(position);
  };
  const moveTo=(event,x,y)=>{
   const dx=x-drag.x,dy=y-drag.y;
   if(!drag.axis&&Math.max(Math.abs(dx),Math.abs(dy))>=(touch?5:8)){
    drag.axis=Math.abs(dx)>Math.abs(dy)*1.25?'x':'y';
    if(drag.axis==='x'){
     stopScroll();
     if(tiles.length){
      // Measure the unscaled slots once, before writing any scroll offsets.
      const frame=strip.getBoundingClientRect(),first=tiles[0].getBoundingClientRect();
      const scroll=strip.scrollLeft;
      geometry={scroll,center:frame.left+(strip.clientWidth-first.width)/2-first.left-scroll,
       step:tiles[1]?tiles[1].getBoundingClientRect().left-first.left:0};
      if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)highlight=dayHighlight(strip);
     }
     if(!touch&&event.isTrusted)try{scope.setPointerCapture(drag.id);}catch{}
    }
   }
   if(!geometry)return;
   if(event.cancelable)event.preventDefault();
   latestDx=dx;
   if(frameId===null)frameId=requestAnimationFrame(follow);
  };
  const suppress=event=>{
   if(drag.axis&&event.detail){event.preventDefault();event.stopImmediatePropagation();}
  };
  const finish=({released=false,finalX,disposed=false}={})=>{
   dayDrag=null;abortDrag=null;touchDrag=null;
   listeners.abort();
   // This also catches mouse-compatibility clicks after a synthetic swipe.
   setTimeout(()=>scope.removeEventListener('click',suppress,true),0);
   if(frameId!==null){cancelAnimationFrame(frameId);frameId=null;}
   if(disposed||!geometry)return;
   // Release can land before the next display frame. Commit the actual final
   // position even then; on cancellation, discard the queued movement.
   if(released){latestDx=finalX-drag.x;follow();}
   if(released&&preview&&preview!==original){
    releaseRoot=root;
    try{preview.click();}finally{releaseRoot=null;}
   }else{
    paint(original);
    centerTripDay(root,{smooth:!window.matchMedia('(prefers-reduced-motion: reduce)').matches});
   }
  };
  const listeners=new AbortController(),options={signal:listeners.signal};
  abortDrag=()=>finish({disposed:true});
  scope.addEventListener('click',suppress,true);
  window.addEventListener('blur',()=>finish(),options);
  if(touch){
   touchDrag={id,moveTo,finish,ownsHorizontal:()=>!!geometry};
  }else{
   window.addEventListener('pointermove',event=>{
    if(event.pointerId===drag.id)moveTo(event,event.clientX,event.clientY);
   },{...options,passive:false});
   window.addEventListener('pointerup',event=>{
    if(event.pointerId===drag.id)finish({released:true,finalX:event.clientX});
   },options);
   window.addEventListener('pointercancel',event=>{if(event.pointerId===drag.id)finish();},options);
  }
 };
 const pointerDown=event=>{
  if(event.pointerType==='touch'&&(!event.isPrimary||window.visualViewport?.scale>1.01)){abortDrag?.();return;}
  if(!event.isPrimary||event.button!==0||
     (event.isTrusted&&event.pointerType==='touch'&&typeof TouchEvent==='function'))return;
  start(event.pointerId,event.clientX,event.clientY,false);
 };
 const touchStart=event=>{
  if(event.touches.length!==1||window.visualViewport?.scale>1.01){touchDrag?.finish();return;}
  const point=event.changedTouches[0];
  if(point)start(point.identifier,point.clientX,point.clientY,true);
 };
 // Register before the first touch, so WebKit knows this region can
 // cancel a native horizontal pan even if it cancels pointer events.
 const point=event=>Array.from(event.changedTouches).find(t=>t.identifier===touchDrag?.id);
 const touchMove=event=>{
  if(!touchDrag)return;
  if(event.touches.length!==1){touchDrag.finish();return;}
  const p=point(event);
  if(p)touchDrag.moveTo(event,p.clientX,p.clientY);
 };
 const touchEnd=event=>{
  const p=point(event);
  if(!p)return;
  if(touchDrag.ownsHorizontal()&&event.cancelable)event.preventDefault();
  touchDrag.finish({released:true,finalX:p.clientX});
 };
 const touchCancel=event=>{if(point(event))touchDrag.finish();};
 strip.addEventListener('pointerdown',pointerDown);
 strip.addEventListener('touchstart',touchStart,{passive:true});
 strip.addEventListener('touchmove',touchMove,{passive:false});
 strip.addEventListener('touchend',touchEnd,{passive:false});
 strip.addEventListener('touchcancel',touchCancel,{passive:true});
 return ()=>{
  abortDrag?.();
  strip.removeEventListener('pointerdown',pointerDown);
  strip.removeEventListener('touchstart',touchStart);
  strip.removeEventListener('touchmove',touchMove);
  strip.removeEventListener('touchend',touchEnd);
  strip.removeEventListener('touchcancel',touchCancel);
 };
}

function mountTripDayAnchor(root,options){
 const strip=root.querySelector('.day-selector');
 if(!strip)return;
 const first=strip.querySelector('.day-choice'),last=strip.lastElementChild;
 let width,firstLeft,lastRight,peek,lastLeftFade,lastRightFade;
 const measure=()=>{
  width=strip.clientWidth;
  if(!first||!last)return;
  const frame=strip.getBoundingClientRect(),firstBox=first.getBoundingClientRect(),lastBox=last.getBoundingClientRect();
  firstLeft=strip.scrollLeft+firstBox.left-frame.left;
  lastRight=strip.scrollLeft+lastBox.right-frame.left;
  peek=firstBox.width*.42+2;
 };
 const updateEdges=()=>{
  if(peek==null)return;
  const x=strip.scrollLeft;
  const left=Math.max(0,Math.min(peek,x-firstLeft));
  const right=Math.max(0,Math.min(peek,lastRight-x-width));
  const style=strip.style;
  if(left!==lastLeftFade){style.setProperty('--day-fade-left',left+'px');lastLeftFade=left;}
  if(right!==lastRightFade){style.setProperty('--day-fade-right',right+'px');lastRightFade=right;}
  if(strip.dataset.railLeft!==String(left>1))strip.dataset.railLeft=String(left>1);
  if(strip.dataset.railRight!==String(right>1))strip.dataset.railRight=String(right>1);
 };
 const stopScroll=()=>{railMoves.get(strip)?.();highlights.get(strip)?.clear();};
 strip.addEventListener('scroll',updateEdges,{passive:true});
 const releaseDrag=strip.classList.contains('day-slider')?lockDayRailDrag(root,strip,stopScroll):null;
 strip.addEventListener('wheel',stopScroll,{passive:true});
 centerTripDay(root,{...options,onFrame:updateEdges});
 measure();
 updateEdges();
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
  if(strip.clientWidth&&strip.clientWidth!==width){centerTripDay(root);measure();updateEdges();}
 }):null;
 observer?.observe(strip);
 return ()=>{
  stopScroll();observer?.disconnect();
  strip.removeEventListener('scroll',updateEdges);
  releaseDrag?.();
  strip.removeEventListener('wheel',stopScroll);
 };
}

export { cIcon, companionDayIndex, companionFee, companionRange, companionURL, companionVisits, tripPath, tripMainHeader, mountTripHeader, tripDaySelector, centerTripDay, followDaySwipe, mountTripDayAnchor, dayRailNavigation, captureDayRail };
