/* One motion per interaction. Native keyboard and picker animation stays native. */
'use strict';
const AppMotion = (() => {
 const duration=180,fadeOut=70,fadeIn=110,easing='cubic-bezier(.2,.7,.2,1)';
 const fades=new WeakMap(),reveals=new WeakMap();
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 function cancelFade(element){const state=fades.get(element);if(state){state.cancelled=true;state.animation?.cancel();fades.delete(element);}element.style.removeProperty('opacity');}
 async function fadeSwap(element,commit){
  const opacity=Number(getComputedStyle(element).opacity)||0;
  cancelFade(element);
  if(reduced()||!element.animate){commit();return true;}
  const state={cancelled:false,animation:null,committed:false,commit};fades.set(element,state);
  try{
   state.animation=element.animate([{opacity},{opacity:0}],{duration:fadeOut,easing,fill:'both'});
   await state.animation.finished;
   if(state.cancelled||!element.isConnected)return false;
   element.style.opacity='0';state.animation.cancel();state.committed=true;commit();
   state.animation=element.animate([{opacity:0},{opacity:1}],{duration:fadeIn,easing,fill:'both'});
   await state.animation.finished;
   return true;
  }catch(error){if(!state.cancelled&&error?.name!=='AbortError')console.error(error);return false;}
  finally{if(fades.get(element)===state){state.animation?.cancel();element.style.removeProperty('opacity');fades.delete(element);}}
 }
 function finishFade(element){const state=fades.get(element);if(!state)return;cancelFade(element);if(!state.committed&&element.isConnected){state.committed=true;state.commit();}}
 function reveal(element,open){
  const from=element.hidden?0:element.getBoundingClientRect().height,previous=reveals.get(element);
  previous?.cancel();element.hidden=false;element.inert=!open;element.style.height='auto';
  if(reduced()||!element.animate){element.hidden=!open;element.style.removeProperty('height');element.style.removeProperty('overflow');reveals.delete(element);return;}
  const to=open?element.scrollHeight:0;element.style.overflow='hidden';element.style.height=to+'px';
  const animation=element.animate([{height:from+'px'},{height:to+'px'}],{duration,easing});reveals.set(element,animation);
  animation.finished.catch(()=>{}).then(()=>{if(reveals.get(element)!==animation)return;reveals.delete(element);element.hidden=!open;element.style.removeProperty('height');element.style.removeProperty('overflow');});
 }
 return Object.freeze({duration,fadeOut,fadeIn,easing,reduced,fadeSwap,cancelFade,finishFade,reveal,isFading:element=>fades.has(element)});
})();
