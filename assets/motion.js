/* One motion per interaction. Native keyboard and picker animation stays native. */
'use strict';
const AppMotion = (() => {
 const duration=180,easing='cubic-bezier(.2,.7,.2,1)';
 const fades=new WeakMap(),activeFades=new Set(),reveals=new WeakMap();
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 function removeSnapshot(layer){
  [layer,...layer.querySelectorAll('.motion-snapshot')].forEach(copy=>copy._motionStyle?.remove());
  layer.remove();
 }
 function settle(state,keepSnapshot=false){
  state.animation?.cancel();
  if(!keepSnapshot)removeSnapshot(state.snapshot);
  if(fades.get(state.element)===state)fades.delete(state.element);
  activeFades.delete(state);state.resolve();
 }
 function cancelFade(element){const state=fades.get(element);if(state)settle(state);}
 let snapshotId=0,styleKey='',snapshotRules='';
 function clonedIdRules(prefix){
  const sheets=[...document.styleSheets].filter(sheet=>!sheet.ownerNode?.hasAttribute('data-motion-style')),key=sheets.map(sheet=>{try{return (sheet.href||'inline')+':'+sheet.cssRules.length;}catch{return '';}}).join('|');
  if(key!==styleKey){
   const copyRules=rules=>[...rules].map(rule=>{
    if(rule.selectorText?.includes('#'))return rule.selectorText.replace(/#([\w-]+)/g,'#__motion_prefix__$1')+'{'+rule.style.cssText+'}';
    if(rule.cssRules){const nested=copyRules(rule.cssRules);return nested?rule.cssText.slice(0,rule.cssText.indexOf('{'))+'{'+nested+'}':'';}
    return '';
   }).join('');
   snapshotRules=sheets.map(sheet=>{try{return copyRules(sheet.cssRules);}catch{return '';}}).join('');styleKey=key;
  }
  return snapshotRules.replaceAll('__motion_prefix__',prefix);
 }
 function snapshot(element){
  const rect=element.getBoundingClientRect(),copy=element.cloneNode(true),prefix='motion-'+(++snapshotId)+'-';
  const originals=[element,...element.querySelectorAll('*')],copies=[copy,...copy.querySelectorAll('*')];
  originals.forEach((node,i)=>{
   const clone=copies[i];
   // Unique IDs preserve source selector specificity without computed-style
   // copying on every control (which blocked rapid taps on longer screens).
   if(node.id)clone.id=prefix+node.id;
   clone.removeAttribute('autofocus');
   if('value' in node)clone.value=node.value;
   if('checked' in node)clone.checked=node.checked;
  });
  Object.assign(copy.style,{position:'absolute',top:rect.top+'px',left:rect.left+'px',width:rect.width+'px',height:rect.height+'px',maxWidth:'none',margin:'0',opacity:'1',animation:'none',transition:'none'});
  const layer=document.createElement('div');layer.className='motion-snapshot';layer.inert=true;layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style,{position:'fixed',inset:'0',zIndex:'40',overflow:'hidden',pointerEvents:'none',background:'var(--bg)',contain:'strict'});
  // WebKit does not consistently apply a stylesheet inserted in an inert
  // snapshot. Keep its uniquely scoped rules in head for the same lifetime.
  const style=document.createElement('style');style.dataset.motionStyle=prefix;style.textContent=clonedIdRules(prefix);
  layer._motionStyle=style;document.head.append(style);
  layer.append(copy);document.body.append(layer);
  originals.forEach((node,i)=>{if(node.scrollTop)copies[i].scrollTop=node.scrollTop;if(node.scrollLeft)copies[i].scrollLeft=node.scrollLeft;});
  return layer;
 }
 function pruneSnapshots(layer,opacity=1){
  for(const child of layer.children){
   if(!child.classList.contains('motion-snapshot'))continue;
   const visible=opacity*Number(child.style.opacity||1);
   if(visible<.025)removeSnapshot(child);else pruneSnapshots(child,visible);
  }
 }
 function fadeSwap(element,commit){
  if(reduced()||!element.animate){
   [...activeFades].filter(s=>s.element===element||element.contains(s.element)||s.element.contains(element)).forEach(s=>settle(s));
   commit();return Promise.resolve(true);
  }
  const layer=snapshot(element);
  // Rapid reversals start with the exact currently painted composite. Freeze
  // and retain the old fading layer above the newly captured mounted screen.
  [...activeFades].filter(s=>s.element===element||element.contains(s.element)||s.element.contains(element)).forEach(state=>{
   const opacity=getComputedStyle(state.snapshot).opacity;
   state.snapshot.style.opacity=opacity;settle(state,true);layer.append(state.snapshot);
  });
  pruneSnapshots(layer);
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
 function reveal(element,open){
  const from=element.hidden?0:element.getBoundingClientRect().height,previous=reveals.get(element);
  previous?.cancel();element.hidden=false;element.inert=!open;element.style.height='auto';
  if(reduced()||!element.animate){element.hidden=!open;element.style.removeProperty('height');element.style.removeProperty('overflow');reveals.delete(element);return;}
  const to=open?element.scrollHeight:0;element.style.overflow='hidden';element.style.height=to+'px';
  const animation=element.animate([{height:from+'px'},{height:to+'px'}],{duration,easing});reveals.set(element,animation);
  animation.finished.catch(()=>{}).then(()=>{if(reveals.get(element)!==animation)return;reveals.delete(element);element.hidden=!open;element.style.removeProperty('height');element.style.removeProperty('overflow');});
 }
 return Object.freeze({duration,easing,reduced,fadeSwap,cancelFade,finishFade,whenFadeEnds,reveal,isFading:element=>fades.has(element)});
})();
