import { CompanionTripView } from './companion.js';
import { CompactConverterView } from './currency-converter.js';
import { MapView } from './map-view.js';
import { TabMotion } from './navigation-motion.js';
import { direction, family, keys, windowDirection } from './navigation-policy.js';
import { centerTripDay } from './trip-presenters.js';
import { CompanionSpendingView } from './spending.js';

/* Four local destinations. Gestures belong to the bar, never map/content. */
'use strict';
const TabNavigation=(()=>{
 function preview(app,item,id){
  // Render-only shadow: canceled gestures cannot change selected trip/day,
  // converter preferences, spending navigation, storage, maps or network.
  const shadow=Object.create(app);shadow.store=Object.create(app.store);shadow.store.setActive=()=>{};shadow.setLastDay=()=>{};
  for(const key of ['_spendingStates','_converterStates','_converterDefaultTo'])if(app[key] instanceof Map)shadow[key]=new Map([...app[key]].map(([k,v])=>[k,v&&typeof v==='object'?{...v}:v]));
  const n=item.path.match(/\/(?:day|map)\/(\d+)$/)?.[1],params={id,...(n?{n}:{})};
  const view=item.key==='trip'?new CompanionTripView(shadow,params):item.key==='map'?new MapView(shadow,params):item.key==='spend'?new CompanionSpendingView(shadow,params):new CompactConverterView(shadow,params);
  // This view is already disposable. Hand it straight to the inert stage
  // instead of mounting it off screen, copying it and laying it out again.
  const layer=document.createElement('div');layer.className='motion-snapshot';
  layer.style.cssText='overflow:hidden;contain:strict;background:var(--bg)';
  const wrapper=document.createElement('div');wrapper.style.cssText='position:absolute;left:0;width:100%';
  const scrollKey=item.key==='trip'?'trip:'+id+':day:'+view.idx:item.path;
  wrapper.style.top=-(app.router._scrollPositions.get(scrollKey)||0)+'px';wrapper.append(view.build());
  if(item.key==='convert'&&view.trip)view.paintValues();
  if(item.key==='map'&&navigator.onLine===false){const status=view.el.querySelector('#mapStatus');if(status&&view.groups?.length)status.textContent='Offline'+(view.legs.length?' · Stop order · not roads':'');}
  wrapper.querySelectorAll('[id],[autofocus]').forEach(node=>{node.removeAttribute('id');node.removeAttribute('autofocus');});
  layer.append(wrapper);
  return layer;
 }
 function activate(app,key,{gesture}={}){
  const current=app.router.current,id=current?.params?.id||app.store.activeId(),item=app.tabItems(id).find(item=>item.key===key);
  if(!item||!app.store.get(id)||!app.router.admitNavigation()){if(gesture)TabMotion.cancel(gesture);return false;}
  const reselect=family(current)===key;
  // Current Map day remains as chosen on a redundant tap.
  if(reselect&&key!=='spend'){if(gesture)TabMotion.cancel(gesture);return true;}
  const changed=reselect&&key==='spend'?app.resetSpendingOverview(id):false;
  if(reselect&&!changed&&!app._activeSheet){if(gesture)TabMotion.cancel(gesture);return true;}
  return app.router.go(item.path,{admitted:true,tabReselect:changed,tabGesture:gesture,resetScroll:reselect});
 }
 function install(app){
  const bar=document.getElementById('tabbar');if(!bar||bar.dataset.gestures==='ready')return;bar.dataset.gestures='ready';
  let drag=null,suppress=null;
  const cancel=()=>{if(drag?.motion)TabMotion.cancel(drag.motion);drag=null;};
  bar.addEventListener('click',event=>{
   if(suppress&&event.detail!==0&&event.timeStamp-suppress.time<500){event.preventDefault();event.stopPropagation();suppress=null;return;}
   const link=event.target.closest('button[data-tab]');if(!link)return;
   if(event.button)return;
   event.preventDefault();event.stopPropagation();activate(app,link.dataset.tab);
  });
  bar.addEventListener('keydown',event=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
   const links=[...bar.querySelectorAll('[data-tab]')],i=links.indexOf(document.activeElement);if(i<0)return;
   event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?links.length-1:Math.max(0,Math.min(links.length-1,i+(event.key==='ArrowRight'?1:-1)));links[next]?.focus({preventScroll:true});
  });
  bar.addEventListener('pointerdown',event=>{
   suppress=null;
   if(event.button||!event.isPrimary||app._activeSheet||app._closingSheet||document.documentElement.dataset.keyboardOpen==='true')return;
   const current=app.router.current,id=current?.params?.id,index=keys.indexOf(family(current));if(!id||index<0)return;
   drag={id:event.pointerId,startX:event.clientX,startY:event.clientY,lastX:event.clientX,lastTime:event.timeStamp,velocity:0,index,tripId:id,motion:null,item:null,direction:0};
  });
  bar.addEventListener('pointermove',event=>{
   if(!drag||event.pointerId!==drag.id)return;
   const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;
   if(!drag.motion){
    if(Math.abs(dy)>8&&Math.abs(dy)>=Math.abs(dx)){drag=null;return;}
    if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy)*1.2)return;
    drag.direction=dx<0?1:-1;drag.item=app.tabItems(drag.tripId)[drag.index+drag.direction]||null;
    drag.motion=TabMotion.begin(document.getElementById('outlet'),drag.direction,()=>drag.item?preview(app,drag.item,drag.tripId):null);
    if(drag.motion.preview)centerTripDay(drag.motion.preview);
    bar.setPointerCapture(event.pointerId);
   }
   event.preventDefault();const dt=event.timeStamp-drag.lastTime;if(dt>0)drag.velocity=(event.clientX-drag.lastX)/dt;drag.lastX=event.clientX;drag.lastTime=event.timeStamp;
   // Once direction is owned, reversing retreats toward the same starting view.
   const owned=Math.max(0,-dx*drag.direction),distance=Math.min(innerWidth,owned)*(drag.item?1:.18);
   TabMotion.update(drag.motion,-drag.direction*distance);
  });
  const end=(event,abort=false)=>{
   if(!drag||event.pointerId!==drag.id)return;const ended=drag;drag=null;if(!ended.motion)return;
   suppress={time:event.timeStamp,id:event.pointerId};
   if(bar.hasPointerCapture(event.pointerId))bar.releasePointerCapture(event.pointerId);
   const distance=Math.abs(ended.motion.offset),velocity=event.timeStamp-ended.lastTime<100?-ended.velocity*ended.direction:0;
   const commit=!abort&&ended.item&&(distance>=Math.max(40,innerWidth*.18)||(distance>18&&velocity>.5));
   if(commit)activate(app,ended.item.key,{gesture:ended.motion});else TabMotion.cancel(ended.motion);
  };
  bar.addEventListener('pointerup',event=>end(event));bar.addEventListener('pointercancel',event=>end(event,true));
  bar.addEventListener('lostpointercapture',event=>{if(event.target===bar&&drag?.id===event.pointerId&&drag.motion)cancel();});
  window.addEventListener('resize',cancel);window.addEventListener('blur',cancel);
 }
 return Object.freeze({family,direction,windowDirection,activate,install});
})();

export { TabNavigation };
