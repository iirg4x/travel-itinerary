/* Overlay ownership outlives its exit animation. The document never scrolls
   beneath a sheet; the sheet's own scroll containers keep native scrolling. */
'use strict';
const OverlayScroll=(()=>{
 const owners=new Map();
 let saved=null,touch=null;
 const bodyProps=['position','top','left','right','width','overflow','padding-right'];
 const rootProps=['overflow-x','overflow-y','scroll-behavior'];
 const snapshot=(style,properties)=>properties.map(name=>[name,style.getPropertyValue(name),style.getPropertyPriority(name)]);
 const restore=(style,values)=>values.forEach(([name,value,priority])=>value?style.setProperty(name,value,priority):style.removeProperty(name));
 const position=()=>saved?{x:saved.x,y:saved.y}:{x:window.scrollX||0,y:window.scrollY||0};
 function freeze(){
  const root=document.documentElement,body=document.body,bar=document.getElementById('tabbar');
  const p=position(),gutter=Math.max(0,window.innerWidth-root.clientWidth);
  saved={...p,body:snapshot(body.style,bodyProps),root:snapshot(root.style,rootProps),bar,barInert:bar?.inert};
  // Fixed-body anchoring is required on iOS, where overflow:hidden alone can
  // still let a backdrop drag move the document. No transform lifts the sheet.
  root.dataset.overlayOpen='true';root.style.overflow='hidden';
  body.style.position='fixed';body.style.top=-p.y+'px';body.style.left=-p.x+'px';body.style.right='0';body.style.width='100%';body.style.overflow='hidden';
  if(gutter)body.style.paddingRight=(parseFloat(getComputedStyle(body).paddingRight)||0)+gutter+'px';
  body.classList.add('no-scroll');
  if(typeof TabMotion!=='undefined'&&TabMotion.setBarVisible)TabMotion.setBarVisible(false,{modal:true});
  else if(bar)bar.inert=true;
 }
 function thaw(){
  if(!saved)return;const previous=saved;saved=null;touch=null;
  const root=document.documentElement,body=document.body;
  restore(body.style,previous.body);restore(root.style,previous.root);
  delete root.dataset.overlayOpen;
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
 document.addEventListener('touchstart',start,{capture:true,passive:true});
 document.addEventListener('touchmove',move,{capture:true,passive:false});
 document.addEventListener('touchend',()=>{touch=null;},{capture:true,passive:true});
 document.addEventListener('touchcancel',()=>{touch=null;},{capture:true,passive:true});
 document.addEventListener('wheel',wheel,{capture:true,passive:false});
 // The existing PDF report owns a separate lifecycle. Observe its presence,
 // and also release owners removed by an interrupted/replaced overlay.
 if(typeof MutationObserver!=='undefined')new MutationObserver(()=>{
  document.querySelectorAll('.pdf-overlay').forEach(acquire);
  [...owners.keys()].filter(element=>!element.isConnected).forEach(release);
 }).observe(document.body,{childList:true});
 return Object.freeze({acquire,release,position,isLocked:()=>!!saved});
})();
