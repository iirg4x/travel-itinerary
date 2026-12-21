import { TabMotion } from './navigation-motion.js';

/* Overlay ownership outlives its exit animation. The document never scrolls
   beneath a sheet; the sheet's own scroll containers keep native scrolling. */
'use strict';
const OverlayScroll=(()=>{
 const owners=new Map();
 let saved=null,touch=null;
 const surfaceProps=['position','top','left','right','width','overflow','padding-right'];
 const rootProps=['overflow-x','overflow-y','scroll-behavior'];
 const snapshot=(style,properties)=>properties.map(name=>[name,style.getPropertyValue(name),style.getPropertyPriority(name)]);
 const restore=(style,values)=>values.forEach(([name,value,priority])=>value?style.setProperty(name,value,priority):style.removeProperty(name));
 // Overlay and motion can both own the live route. A transition finishing
 // under a sheet clears only its own reason, never modal inertness.
 function baseInert(element){return saved?.background.has(element)?saved.background.get(element):element.inert;}
 function setBaseInert(element,value){
  if(saved?.background.has(element))saved.background.set(element,value);
  else element.inert=value;
 }
 const position=()=>saved?{x:saved.x,y:saved.y}:{x:window.scrollX||0,y:window.scrollY||0};
 function freeze(){
  const root=document.documentElement,body=document.body,bar=document.getElementById('tabbar');
  const surface=document.getElementById('appSurface')||body;
  const p=position(),gutter=Math.max(0,window.innerWidth-root.clientWidth);
  saved={...p,surface,surfaceStyles:snapshot(surface.style,surfaceProps),root:snapshot(root.style,rootProps),bar,barInert:bar?.inert,background:new Map()};
  watchScroll(true);
  for(const id of ['appbar','outlet']){const element=document.getElementById(id);if(element){saved.background.set(element,element.inert);element.inert=true;}}
  // Freeze the page, not the body holding the drawer. Safari can rebase or
  // clip a fixed drawer in a frozen body when it adjusts the visible viewport.
  root.dataset.overlayOpen='true';root.style.overflow='hidden';
  surface.style.position='fixed';surface.style.top=-p.y+'px';surface.style.left=-p.x+'px';surface.style.right='0';surface.style.width='100%';surface.style.overflow='hidden';
  if(gutter)surface.style.paddingRight=(parseFloat(getComputedStyle(surface).paddingRight)||0)+gutter+'px';
  body.classList.add('no-scroll');
  if(typeof TabMotion!=='undefined'&&TabMotion.setBarVisible)TabMotion.setBarVisible(false,{modal:true});
  else if(bar)bar.inert=true;
 }
 function thaw(){
  if(!saved)return;const previous=saved;saved=null;touch=null;
  watchScroll(false);
  const root=document.documentElement,body=document.body;
  restore(previous.surface.style,previous.surfaceStyles);restore(root.style,previous.root);
  delete root.dataset.overlayOpen;
  previous.background.forEach((value,element)=>{if(element.isConnected)element.inert=value;});
  if(typeof TabMotion!=='undefined'&&TabMotion.setBarVisible)TabMotion.setBarVisible(true,{modal:true});
  else if(previous.bar?.isConnected)previous.bar.inert=previous.barInert;
  if(!document.querySelector('.sheet,.pdf-overlay'))body.classList.remove('no-scroll');
  // Disable any authored smooth scroll only for this exact restoration.
  const behavior=root.style.getPropertyValue('scroll-behavior'),priority=root.style.getPropertyPriority('scroll-behavior');
  root.style.setProperty('scroll-behavior','auto');
  window.scrollTo({left:previous.x,top:previous.y,behavior:'instant'});
  behavior?root.style.setProperty('scroll-behavior',behavior,priority):root.style.removeProperty('scroll-behavior');
 }
 function acquire(element){
  if(!element||owners.has(element))return;
  if(!owners.size)freeze();owners.set(element,true);
 }
 function release(element){
  if(!owners.delete(element))return;
  if(!owners.size)thaw();
 }
 let keyboardOpen=false;
 function syncViewport(){
  const v=window.visualViewport;
  // Normalize pinch zoom to unzoomed layout pixels. Pinching alone must not
  // become a keyboard inset, and keyboard close must still work while zoomed.
  const zoomed=!!(v && Math.abs(v.scale-1)>.01);
  const layoutHeight=document.documentElement.clientHeight || innerHeight;
  const h=v?v.height*(zoomed?v.scale:1):innerHeight;
  const active=document.activeElement;
  const textEntry=active?.matches('textarea:not([readonly]),[contenteditable="true"],input:is(:not([type]),[type="text"],[type="search"],[type="email"],[type="number"],[type="tel"],[type="password"],[type="url"]):not([readonly])');
  const reduced=layoutHeight-h>80;
  keyboardOpen=!!(v && reduced && (textEntry || keyboardOpen));
  // During pinch, offsetTop is zoom panning rather than keyboard displacement.
  const inset=keyboardOpen?Math.max(0,layoutHeight-h-(zoomed?0:v.offsetTop)):0;
  const style=document.documentElement.style;
  style.setProperty('--layout-viewport-height',layoutHeight+'px');
  style.setProperty('--visual-viewport-height',h+'px');
  style.setProperty('--keyboard-inset',inset+'px');
  style.setProperty('--sheet-safe-bottom',keyboardOpen?'0px':'env(safe-area-inset-bottom)');
  if(document.documentElement.dataset.keyboardOpen!==String(keyboardOpen))document.documentElement.dataset.keyboardOpen=String(keyboardOpen);
  if(typeof TabMotion!=='undefined'&&TabMotion.setBarVisible)TabMotion.setBarVisible(!keyboardOpen,{keyboard:true});
  // Scroll the inner pane only. Scrolling the page here would displace the
  // saved itinerary position and recreate the gap around keyboard accessories.
  if(keyboardOpen && textEntry && active.closest('.sheet-scroll')) requestAnimationFrame(()=>{
   if(document.activeElement!==active || !active.isConnected) return;
   const pane=active.closest('.sheet-scroll'), field=active.getBoundingClientRect(), box=pane.getBoundingClientRect();
   const header=pane.querySelector('.expense-sheet-header,.converter-header');
   const top=box.top+(header?header.getBoundingClientRect().height:0)+8;
   const bottom=box.bottom-52;
   if(field.height>bottom-top || field.top<top) pane.scrollTop+=field.top-top;
   else if(field.bottom>bottom) pane.scrollTop+=field.bottom-bottom;
  });
 }
 let viewportStarted=false;
 function installViewport(){
  if(viewportStarted)return;viewportStarted=true;
  const visual=window.visualViewport;
  if(visual){visual.addEventListener('resize',syncViewport);visual.addEventListener('scroll',syncViewport);}
  window.addEventListener('resize',syncViewport);
  document.addEventListener('focusin',syncViewport);
  document.addEventListener('focusout',()=>queueMicrotask(syncViewport));
  syncViewport();
 }
 const top=()=>[...owners.keys()].reverse().find(element=>element.isConnected&&!element.inert);
 function paneFor(target){
  const pane=top(),element=target?.nodeType===1?target:target?.parentElement;
  return pane&&element&&pane.contains(element)?{pane,element}:null;
 }
 function canScroll(target,dx,dy){
  const match=paneFor(target);if(!match)return false;
  const axis=Math.abs(dx)>Math.abs(dy)?'x':'y',delta=axis==='x'?dx:dy;
  if(!delta)return true;
  for(let element=match.element;element;element=element.parentElement){
   const style=getComputedStyle(element),overflow=axis==='x'?style.overflowX:style.overflowY;
   if(/^(auto|scroll)$/.test(overflow)){
    const at=axis==='x'?element.scrollLeft:element.scrollTop;
    const max=axis==='x'?element.scrollWidth-element.clientWidth:element.scrollHeight-element.clientHeight;
    if(max>1 && (delta<0?at>0:at<max-1))return true;
   }
   if(element===match.pane)break;
  }
  return false;
 }
 const prevent=event=>{if(event.cancelable)event.preventDefault();};
 const start=event=>{
  if(!saved||event.touches.length!==1){touch=null;return;}
  const point=event.touches[0];touch={id:point.identifier,x:point.clientX,y:point.clientY};
 };
 const move=event=>{
  if(!saved||event.touches.length!==1||!touch)return;
  const point=[...event.touches].find(t=>t.identifier===touch.id);if(!point)return;
  const dx=touch.x-point.clientX,dy=touch.y-point.clientY;touch={id:point.identifier,x:point.clientX,y:point.clientY};
  // Native selection handles and two-finger pinch retain their normal behavior.
  const selection=document.getSelection?.();
  if(selection&&!selection.isCollapsed&&paneFor(selection.anchorNode))return;
  if(!canScroll(event.target,dx,dy))prevent(event);
 };
 const wheel=event=>{if(saved&&!event.ctrlKey&&!canScroll(event.target,event.deltaX,event.deltaY))prevent(event);};
 const endTouch=()=>{touch=null;};
 // A non-passive document listener makes even unrelated scrolling wait for
 // JavaScript. Only the first overlay acquires these guards and the last
 // one releases them, including when a sheet is replaced during its exit.
 const guards=[['touchstart',start,true],['touchmove',move,false],['touchend',endTouch,true],['touchcancel',endTouch,true],['wheel',wheel,false]];
 function watchScroll(enabled){
  for(const [type,handler,passive] of guards){
   if(enabled)document.addEventListener(type,handler,{capture:true,passive});
   else document.removeEventListener(type,handler,true);
  }
 }
 let installedEvents=false;
 function installEvents(){
  if(installedEvents)return;
  installedEvents=true;
 // The existing PDF report owns a separate lifecycle. Observe its presence,
 // and also release owners removed by an interrupted/replaced overlay.
 if(typeof MutationObserver!=='undefined')new MutationObserver(()=>{
  document.querySelectorAll('.pdf-overlay').forEach(acquire);
  [...owners.keys()].filter(element=>!element.isConnected).forEach(release);
 }).observe(document.body,{childList:true});
 }
 return Object.freeze({acquire,release,position,installEvents,installViewport, baseInert, setBaseInert, isLocked:()=>!!saved});
})();

export { OverlayScroll };
