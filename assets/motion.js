/* One motion per interaction. Native keyboard and picker animation stays native. */
'use strict';
const AppMotion = (() => {
 let transitionCapture=null;
 function connectTransitionCapture(captureLayer){transitionCapture=captureLayer;}
 const duration=180,easing='cubic-bezier(.2,.7,.2,1)';
 const fades=new WeakMap(),activeFades=new Set(),reveals=new WeakMap();
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 function settle(state,keepSnapshot=false){
  state.animation?.cancel();
  if(state.onScroll)window.removeEventListener('scroll',state.onScroll);
  if(!keepSnapshot)state.snapshot.remove();
  if(fades.get(state.element)===state)fades.delete(state.element);
  activeFades.delete(state);state.resolve();
 }
 function cancelFade(element){const state=fades.get(element);if(state)settle(state);}
 function snapshot(element,{bounded=false,dayTop}={}){
  const rect=element.getBoundingClientRect();
  const originals=[],copies=[];
  const rows=bounded?[]:[...element.querySelectorAll('.companion-stop,.spend-row,.map-stop')];
  // Long views need only the visible detail trees during a horizontal
  // transition. Offscreen rows retain their dimensions and position, not
  // controls/icons/text. A small margin covers fractional pixel rounding.
  const placeholders=new Map();
  if(rows.length>48)for(const row of rows){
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
   if(Number.isFinite(dayTop)&&node.matches?.('.companion-timeline,.companion-empty-day,.companion-stop,.itinerary-area-title,.itinerary-subarea-title,.itinerary-leg')){
    const style=getComputedStyle(node);
    Object.assign(clone.style,{opacity:style.opacity,scale:style.scale,clipPath:style.clipPath,transformOrigin:style.transformOrigin});
   }
   if(reveals.has(node))clone.style.height=getComputedStyle(node).height;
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
  if(Number.isFinite(dayTop)){
   const mask=document.createElement('div');
   Object.assign(mask.style,{position:'absolute',inset:'0',background:'var(--bg)',clipPath:'inset('+Math.max(0,dayTop)+'px 0 0)'});
   layer.style.background='transparent';mask.append(copy);layer.append(mask);
  }else layer.append(copy);
  document.body.append(layer);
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
  const owner=options?.owner||element;
  [...activeFades].filter(s=>s.element===owner||owner.contains(s.element)||s.element.contains(owner)).forEach(state=>{
   const opacity=getComputedStyle(state.snapshot).opacity;
   state.snapshot.style.opacity=opacity;settle(state,true);layer.append(state.snapshot);
  });
  pruneSnapshots(layer);
  return layer;
 }
 function fadeSwap(element,commit,bounded=false,day){
  if(reduced()||!element.animate){
   [...activeFades].filter(s=>s.element===element||element.contains(s.element)||s.element.contains(element)).forEach(s=>settle(s));
   commit();return Promise.resolve(true);
  }
  const layer=day?capture(day.view,{dayTop:day.top,owner:element}):bounded?capture(element,{bounded:true}):(transitionCapture||capture)(element);
  let resolve;const done=new Promise(r=>{resolve=r;});
  if(day)layer.dataset.dayOutgoing='true';
  const state={element,snapshot:layer,animation:null,done,resolve};fades.set(element,state);activeFades.add(state);
  try{
   // Incoming content stays fully painted underneath the opaque outgoing copy.
   // Fading that copy reveals it continuously: no all-transparent midpoint.
   commit();
   if(day){
    const start=window.scrollY;
    state.onScroll=()=>{if(window.scrollY!==start&&fades.get(element)===state)settle(state);};
    window.addEventListener('scroll',state.onScroll,{passive:true});
   }
   state.animation=layer.animate([{opacity:1},{opacity:0}],{duration:day?285:duration,easing:day?'cubic-bezier(.34,.18,.3,1)':easing,fill:'both'});
   state.animation.finished.catch(()=>{}).then(()=>{if(fades.get(element)===state)settle(state);});
  }catch(error){settle(state);throw error;}
  return done.then(()=>true);
 }
 async function whenFadeEnds(element){
  let pending;
  while((pending=[...activeFades].filter(s=>s.element===element||element?.contains(s.element)||s.element.contains(element))).length)await Promise.all(pending.map(s=>s.done));
 }
 function finishFade(element){cancelFade(element);}
 /* Reveal the live layout, never a duplicate view. The clip brings the rail
    down with the content, while the entries ease into their final size. */
 function curtain(element,entrySelector){
  if(reduced()||!element?.animate)return;
  const rect=element.getBoundingClientRect(),height=rect.height;
  const edge=Math.min(height,Math.max(0,window.innerHeight-rect.top)+48);
  if(height<=0||rect.top>=window.innerHeight)return;
  const rows=[...element.querySelectorAll(entrySelector)];
  const entries=(rows.length?rows:[element])
   .map(node=>({node,y:Math.max(0,node.getBoundingClientRect().top-rect.top)}))
   .filter(({y})=>y<edge);
  const reach=240,settleDuration=155,total=reach+settleDuration;
  const clip=distance=>'inset(-8px -16px '+(height-distance)+'px -16px)';
  const animations=[element.animate([
   {clipPath:clip(0),offset:0},
   {clipPath:clip(edge+8),offset:reach/total},
   {clipPath:clip(edge+8),offset:1}
  ],{duration:total})];
  for(const {node,y} of entries){
   animations.push(node.animate([
    {opacity:0,scale:'.975',transformOrigin:'left top'},
    {opacity:1,scale:'1',transformOrigin:'left top'}
   ],{delay:reach*y/(edge+8),duration:settleDuration,easing,fill:'backwards'}));
  }
  const startScroll=window.scrollY;
  let finished=false;
  const finish=()=>{
   if(finished)return;
   finished=true;
   element.removeEventListener('focusin',finish);
   window.removeEventListener('scroll',onScroll);
   animations.forEach(animation=>animation.cancel());
  };
  const onScroll=()=>{if(window.scrollY!==startScroll)finish();};
  element.addEventListener('focusin',finish);
  window.addEventListener('scroll',onScroll,{passive:true});
  const done=Promise.all(animations.map(animation=>animation.finished.catch(()=>{}))).then(finish);
  return {finish,done};
 }
 function reveal(element,open){
  const from=element.hidden?0:element.getBoundingClientRect().height,previous=reveals.get(element);
  previous?.cancel();element.hidden=false;element.inert=!open;element.style.height='auto';
  if(reduced()||!element.animate){element.hidden=!open;element.style.removeProperty('height');element.style.removeProperty('overflow');reveals.delete(element);return;}
  const to=open?element.scrollHeight:0;element.style.overflow='hidden';element.style.height=to+'px';
  const animation=element.animate([{height:from+'px'},{height:to+'px'}],{duration,easing});reveals.set(element,animation);
  animation.finished.catch(()=>{}).then(()=>{if(reveals.get(element)!==animation)return;reveals.delete(element);element.hidden=!open;element.style.removeProperty('height');element.style.removeProperty('overflow');});
 }
 return Object.freeze({connectTransitionCapture,duration,easing,reduced,capture,fadeSwap,fadeDay:(outlet,view,top,commit)=>fadeSwap(outlet,commit,false,{view,top}),fadeContent:(element,commit)=>fadeSwap(element,commit,true),cancelFade,finishFade,whenFadeEnds,curtain,reveal,isFading:element=>fades.has(element)});
})();

export { AppMotion };
