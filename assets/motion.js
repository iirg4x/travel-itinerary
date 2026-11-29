/* One motion per interaction. Native keyboard and picker animation stays native. */
'use strict';
const AppMotion = (() => {
 let transitionCapture=null;
 function connectTransitionCapture(captureLayer){transitionCapture=captureLayer;}
 const dayCurtainDuration=520,dayCurtainEasing='cubic-bezier(.38,0,.38,1)';
 const duration=180,easing='cubic-bezier(.2,.7,.2,1)';
 const fades=new WeakMap(),activeFades=new Set(),reveals=new WeakMap(),dayCurtains=new WeakMap();
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 function settle(state,keepSnapshot=false){
  state.animation?.cancel();
  if(!keepSnapshot)state.snapshot.remove();
  if(fades.get(state.element)===state)fades.delete(state.element);
  activeFades.delete(state);state.resolve();
 }
 function cancelFade(element){const state=fades.get(element);if(state)settle(state);}
 function snapshot(element,{bounded=false,viewportOnly=false}={}){
  const rect=element.getBoundingClientRect();
  const originals=[],copies=[];
  const rows=bounded?[]:[...element.querySelectorAll('.companion-stop,.spend-row,.map-stop')];
  // Long views need only the visible detail trees during a horizontal
  // transition. Offscreen rows retain their dimensions and position, not
  // controls/icons/text. A small margin covers fractional pixel rounding.
  const placeholders=new Map();
  if(viewportOnly||rows.length>48)for(const row of rows){
   const bounds=row.getBoundingClientRect();
   if(bounds.height&&(bounds.bottom < -48 || bounds.top > window.innerHeight+48))placeholders.set(row,bounds.height);
  }
  function cloneVisible(node){
   const clone=node.cloneNode(false);
   if(node.nodeType!==1)return clone;
   const height=placeholders.get(node);
   if(height!==undefined){
    clone.removeAttribute('id');clone.removeAttribute('autofocus');
    Object.assign(clone.style,{height:height+'px',minHeight:height+'px',maxHeight:height+'px',boxSizing:'border-box',visibility:'hidden'});
    return clone;
   }
   originals.push(node);copies.push(clone);
   for(const child of node.childNodes)clone.appendChild(cloneVisible(child));
   return clone;
  }
  const copy=placeholders.size?cloneVisible(element):element.cloneNode(true);
  if(!placeholders.size){originals.push(element,...element.querySelectorAll('*'));copies.push(copy,...copy.querySelectorAll('*'));}
  originals.forEach((node,i)=>{
   const clone=copies[i];
   // Small stationary regions lose ancestor selectors when lifted out. Freeze
   // their actual paint (only a handful of nodes), not generic text defaults.
   if(bounded){const style=getComputedStyle(node);for(const property of style)clone.style.setProperty(property,style.getPropertyValue(property));}
   // A mode change can interrupt a stop/heading FLIP. Preserve its painted
   // position in the outgoing fade instead of cloning the final layout.
   if(node.matches?.('[data-stop-key],.itinerary-area-title,.itinerary-subarea-title,.itinerary-leg')){
    const transform=getComputedStyle(node).transform;
    if(transform!=='none')clone.style.transform=transform;
   }
   if(reveals.has(node))clone.style.height=getComputedStyle(node).height;
   if(node.hasAttribute('data-day-fading')){
    clone.style.opacity=getComputedStyle(node).opacity;
    clone.removeAttribute('data-day-fading');
   }
   if(node.id==='editItineraryDay')clone.style.color=getComputedStyle(node).color;
   if(node.tagName.toLowerCase()==='svg'&&['spendBack','spendPrevious'].includes(node.parentElement?.id))clone.style.transform=getComputedStyle(node).transform;
   clone.removeAttribute('id');
   clone.removeAttribute('autofocus');
   // Browsers forbid assigning a selected file input's value, including copies.
   if('value' in node&&node.type!=='file')clone.value=node.value;
   if('checked' in node)clone.checked=node.checked;
  });
  Object.assign(copy.style,{position:'absolute',top:rect.top+'px',left:rect.left+'px',width:rect.width+'px',height:rect.height+'px',maxWidth:'none',margin:'0',opacity:'1',animation:'none',transition:'none'});
  const layer=document.createElement('div');layer.className='motion-snapshot';layer.inert=true;layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style,{position:'fixed',inset:'0',zIndex:'40',overflow:'hidden',pointerEvents:'none',background:'var(--bg)',contain:'strict'});
  if(bounded){Object.assign(layer.style,{inset:'auto',top:rect.top+'px',left:rect.left+'px',width:rect.width+'px',height:rect.height+'px'});Object.assign(copy.style,{top:'0',left:'0'});}
  layer.append(copy);document.body.append(layer);
  originals.forEach((node,i)=>{if(node.scrollTop)copies[i].scrollTop=node.scrollTop;if(node.scrollLeft)copies[i].scrollLeft=node.scrollLeft;});
  return layer;
 }
 function pruneSnapshots(layer,opacity=1){
  for(const child of layer.children){
   if(!child.classList.contains('motion-snapshot'))continue;
   const visible=opacity*Number(child.style.opacity||1);
   if(visible<.025)child.remove();else pruneSnapshots(child,visible);
  }
 }
 function capture(element,options){
  const layer=snapshot(element,options);
  // Rapid reversals start with the exact currently painted composite. Freeze
  // and retain the old fading layer above the newly captured mounted screen.
  [...activeFades].filter(s=>s.element===element||element.contains(s.element)||s.element.contains(element)).forEach(state=>{
   const opacity=getComputedStyle(state.snapshot).opacity;
   state.snapshot.style.opacity=opacity;settle(state,true);layer.append(state.snapshot);
  });
  pruneSnapshots(layer);
  return layer;
 }
 function fadeSwap(element,commit,bounded=false){
  if(reduced()||!element.animate){
   [...activeFades].filter(s=>s.element===element||element.contains(s.element)||s.element.contains(element)).forEach(s=>settle(s));
   commit();return Promise.resolve(true);
  }
  const layer=bounded?capture(element,{bounded:true}):(transitionCapture||capture)(element);
  let resolve;const done=new Promise(r=>{resolve=r;});
  const state={element,snapshot:layer,animation:null,done,resolve};fades.set(element,state);activeFades.add(state);
  try{
   // Incoming content stays fully painted underneath the opaque outgoing copy.
   // Fading that copy reveals it continuously: no all-transparent midpoint.
   commit();
   state.animation=layer.animate([{opacity:1},{opacity:0}],{duration,easing,fill:'both'});
   state.animation.finished.catch(()=>{}).then(()=>{if(fades.get(element)===state)settle(state);});
  }catch(error){settle(state);throw error;}
  return done.then(()=>true);
 }
 async function whenFadeEnds(element){
  let pending;
  while((pending=[...activeFades].filter(s=>s.element===element||element?.contains(s.element)||s.element.contains(element))).length)await Promise.all(pending.map(s=>s.done));
 }
 function finishFade(element){cancelFade(element);}
 /* A short gradient bridges the two downward-moving edges. It conceals
    the snapshot's cut while each timeline separately fades toward the page. */
 function cancelDayCurtain(owner,{keep=false}={}){
  const state=dayCurtains.get(owner);
  if(!state)return;
  dayCurtains.delete(owner);
  if(state.frame)cancelAnimationFrame(state.frame);
  if(keep){
   state.old.style.clipPath=getComputedStyle(state.old).clipPath;
   state.strip.style.transform=getComputedStyle(state.strip).transform;
   state.paint.style.opacity=getComputedStyle(state.paint).opacity;
  }
  state.animations.forEach(animation=>animation.cancel());
  state.next?.removeAttribute('data-day-fading');
  if(!keep)state.layer.remove();
  return keep?state.layer:undefined;
 }
 async function curtainDay(owner,outgoing,commit,incoming){
  if(reduced()||!outgoing?.animate){
   cancelDayCurtain(owner);commit();return;
  }
  // Capture the live incoming fade before cancelling an interrupted pass.
  const outgoingBounds=outgoing.getBoundingClientRect();
  const old=snapshot(outgoing.closest('.companion-view')||owner,{viewportOnly:true});
  const previous=cancelDayCurtain(owner,{keep:true});
  const layer=document.createElement('div'),strip=document.createElement('div'),paint=document.createElement('div');
  paint.dataset.dayWipePaint='true';
  Object.assign(paint.style,{position:'absolute',inset:'0',willChange:'opacity'});
  paint.append(...old.childNodes);
  if(previous)paint.append(previous);
  old.append(paint);
  layer.className='motion-snapshot';layer.inert=true;
  layer.setAttribute('aria-hidden','true');layer.dataset.dayWipe='true';
  Object.assign(layer.style,{position:'fixed',inset:'0',zIndex:'40',overflow:'hidden',pointerEvents:'none',contain:'strict'});
  const state={layer,old,strip,paint,animations:[]};dayCurtains.set(owner,state);
  const current=()=>dayCurtains.get(owner)===state;
  try{
   commit();
   const next=incoming();
   if(!next)return;
   // A scrolled swipe resets the document to the next day's top. Do not
   // clip off the visible upper part of the old day at that reset.
   const top=Math.max(0,Math.min(outgoingBounds.top,next.getBoundingClientRect().top)-6),bottom=window.innerHeight;
   if(top>=bottom)return;
   layer.style.clipPath='inset('+top+'px 0 0)';
   const gap=Math.min(124,(bottom-top)*.28),feather=Math.min(32,gap*.5),tail=Math.min(84,gap*.72);
   strip.dataset.dayWipeGap='true';
   Object.assign(strip.style,{position:'absolute',top:'0',left:'0',right:'0',height:(gap+feather+tail)+'px',zIndex:'41',
    background:`linear-gradient(to bottom, transparent, var(--bg) ${feather}px, var(--bg) ${feather+gap}px, transparent)`});
   layer.append(old,strip);document.body.append(layer);
   // Start with the separator above the content. A flat center hides the
   // exact cut at the start of the lower fade, even on fractional pixels.
   const trail=top-gap-feather-tail,lead=top-tail-.5,travel=bottom-trail;
   // Complete the opacity fade as the separator reaches the last visible
   // outgoing content. Any remaining travel then carries only background.
   const visibleBottom=Math.min(bottom,outgoingBounds.bottom);
   const fullyFaded=Math.max(.23,Math.min(.88,(visibleBottom-top)/travel+.11));
   const timing={duration:dayCurtainDuration,easing:dayCurtainEasing,fill:'both'};
   const position=y=>({transform:'translateY('+y+'px)'});
   // Insets beyond the viewport are valid; keep the same travel throughout
   // so the solid seam and the snapshot's edge stay aligned.
   const oldMask=y=>({clipPath:'inset('+y+'px 0 0)'});
   Object.assign(old.style,{...oldMask(lead),willChange:'clip-path'});
   Object.assign(strip.style,{...position(trail),willChange:'transform'});
   state.next=next;
   next.dataset.dayFading='true';
   // The outgoing paint fades over its opaque snapshot backdrop, not over
   // the incoming day. No new rows can ghost through below the gap.
   state.animations=[
    old.animate([oldMask(lead),oldMask(lead+travel)],timing),
    strip.animate([position(trail),position(trail+travel)],timing),
    paint.animate([{opacity:1,easing:'ease-in-out'},{opacity:0,offset:fullyFaded},{opacity:0}],timing),
    next.animate([{opacity:.12},{opacity:1}],timing),
   ];
   // Let the old frame paint once before spending any of the motion's
   // timeline. A late first paint must not skip the top of the curtain.
   state.animations.forEach(animation=>{animation.pause();animation.currentTime=0;});
   state.frame=requestAnimationFrame(()=>{
    state.frame=requestAnimationFrame(()=>{state.frame=null;state.animations.forEach(animation=>animation.play());});
   });
   // Scroll affects the live page immediately but must not tear down the
   // inert outgoing frame mid-fade.
   await Promise.all(state.animations.map(a=>a.finished.catch(()=>{})));
  }finally{if(old.parentElement===document.body)old.remove();if(current())cancelDayCurtain(owner);}
 }
 function reveal(element,open){
  const from=element.hidden?0:element.getBoundingClientRect().height,previous=reveals.get(element);
  previous?.cancel();element.hidden=false;element.inert=!open;element.style.height='auto';
  if(reduced()||!element.animate){element.hidden=!open;element.style.removeProperty('height');element.style.removeProperty('overflow');reveals.delete(element);return;}
  const to=open?element.scrollHeight:0;element.style.overflow='hidden';element.style.height=to+'px';
  const animation=element.animate([{height:from+'px'},{height:to+'px'}],{duration,easing});reveals.set(element,animation);
  animation.finished.catch(()=>{}).then(()=>{if(reveals.get(element)!==animation)return;reveals.delete(element);element.hidden=!open;element.style.removeProperty('height');element.style.removeProperty('overflow');});
 }
 return Object.freeze({connectTransitionCapture,duration,easing,reduced,capture,fadeSwap,curtainDay,cancelDayCurtain,fadeContent:(element,commit)=>fadeSwap(element,commit,true),cancelFade,finishFade,whenFadeEnds,reveal,isFading:element=>fades.has(element)});
})();

export { AppMotion };
