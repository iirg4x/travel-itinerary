/* Five local destinations. Gestures belong to the bar, never map/content. */
'use strict';
const TabMotion=(()=>{
 let active=null;
 const moving=()=>active;
 // Navigation chrome has independent ownership: route, modal and keyboard.
 // Keep its real DOM until fully offscreen; it is inert for both directions.
 let barState=null;
 function setBarVisible(visible,options={}){
  const bar=document.getElementById('tabbar');if(!bar)return Promise.resolve();
  if(!barState)barState={route:bar.classList.contains('show'),modal:false,keyboard:false,animation:null,revision:0,target:null,done:Promise.resolve()};
  const state=barState,reason=options.modal?'modal':options.keyboard?'keyboard':'route';
  state[reason]=reason==='route'?visible:!visible;
  const show=state.route&&!state.modal&&!state.keyboard;
  if(state.target===show)return state.done;
  const painted=bar.classList.contains('show')&&getComputedStyle(bar).visibility!=='hidden';
  const from=painted?getComputedStyle(bar).transform:null;
  state.target=show;state.revision++;const revision=state.revision;
  state.animation?.cancel();state.animation=null;
  bar.inert=true;bar.setAttribute('aria-hidden','true');bar.style.pointerEvents='none';
  bar.classList.add('show');
  const distance=bar.getBoundingClientRect().height+(parseFloat(getComputedStyle(bar).bottom)||0)+24;
  const hidden='translate(-50%, '+distance+'px)',shown='translate(-50%, 0px)';
  bar.style.visibility='visible';bar.style.transform=from||hidden;
  const complete=()=>{
   if(state.revision!==revision)return;
   state.animation?.cancel();state.animation=null;
   bar.style.transform=show?shown:hidden;
   bar.style.visibility=show?'visible':'hidden';
   if(!show)bar.classList.remove('show');
   bar.inert=!show;bar.setAttribute('aria-hidden',String(!show));
   bar.style.pointerEvents=show?'':'none';
  };
  if(options.immediate||AppMotion.reduced()||!bar.animate||(!painted&&!show)){complete();state.done=Promise.resolve();return state.done;}
  const animation=bar.animate([{transform:from||hidden},{transform:show?shown:hidden}],{duration:AppMotion.duration,easing:AppMotion.easing,fill:'both'});
  state.animation=animation;state.done=animation.finished.catch(()=>{}).then(complete);return state.done;
 }

 const x=value=>'translateX('+value+'px)';
 function finish(state,keepStage=false){
  if(!state||state.finished)return;
  state.finished=true;state.animations.forEach(a=>a.cancel());
  if(!keepStage)state.stage.remove();
  if(typeof OverlayScroll!=='undefined')OverlayScroll.setBaseInert(state.outlet,state.wasInert);else state.outlet.inert=state.wasInert;
  if(!keepStage&&!state.wasInert&&state.focus?.isConnected&&typeof state.focus.focus==='function'&&document.activeElement===document.body)state.focus.focus({preventScroll:true});
  if(active===state)active=null;
  state.resolve();
 }
 function capture(outlet){
  const layer=AppMotion.capture(outlet),previous=active;
  if(previous){
   // Freeze the painted composite before cancellation or a rapid reversal.
   previous.outgoing.style.transform=getComputedStyle(previous.outgoing).transform;
   if(previous.preview)previous.preview.style.transform=getComputedStyle(previous.preview).transform;
   previous.stage.style.position='absolute';
   finish(previous,true);layer.append(previous.stage);
  }
  return layer;
 }
 function create(outlet,outgoing,direction,preview=null){
  const stage=document.createElement('div');stage.className='tab-motion-stage';stage.inert=true;stage.setAttribute('aria-hidden','true');
  outgoing.style.position='absolute';outgoing.style.inset='0';outgoing.style.transform=x(0);
  if(preview){preview.style.position='absolute';preview.style.inset='0';stage.append(preview);}
  stage.append(outgoing);document.body.append(stage);
  let resolve;const done=new Promise(r=>{resolve=r;});
  const state={outlet,outgoing,preview,stage,direction,width:innerWidth,offset:0,animations:[],finished:false,wasInert:typeof OverlayScroll!=='undefined'?OverlayScroll.baseInert(outlet):outlet.inert,focus:outlet.contains(document.activeElement)?document.activeElement:null,done,resolve};
  if(typeof OverlayScroll!=='undefined')OverlayScroll.setBaseInert(outlet,true);else outlet.inert=true;
  active=state;return state;
 }
 function animate(state,offset,to,commitView){
  if(state.finished)return state.done;
  const ms=AppMotion.duration*Math.max(.35,Math.min(1,Math.abs(to-offset)/state.width));
  const timing={duration:ms,easing:AppMotion.easing,fill:'both'};
  const frames=[{transform:x(offset)},{transform:x(to)}];
  state.animations=[state.outgoing.animate(frames,timing)];
  const incoming=commitView?state.outlet:state.preview;
  if(incoming)state.animations.push(incoming.animate([{transform:x(state.direction*state.width+offset)},{transform:x(state.direction*state.width+to)}],timing));
  Promise.all(state.animations.map(a=>a.finished.catch(()=>{}))).then(()=>finish(state));
  return state.done;
 }
 function slide(outlet,commitView,direction){
  if(AppMotion.reduced()||!outlet.animate){finish(active);commitView();return Promise.resolve();}
  const outgoing=capture(outlet);commitView();
  const state=create(outlet,outgoing,direction);
  return animate(state,0,-direction*state.width,true);
 }
 function begin(outlet,direction,preview){
  if(AppMotion.reduced()||!outlet.animate)return {reduced:true,direction,offset:0,width:innerWidth};
  const outgoing=capture(outlet),incoming=preview(),state=create(outlet,outgoing,direction,incoming);
  // At either end of the bar, expose quiet canvas rather than the unchanged
  // live view beneath the resisted outgoing snapshot.
  if(!incoming)state.stage.style.background='var(--bg)';
  update(state,0);return state;
 }
 function update(state,offset){
  if(!state||state.finished)return;state.offset=offset;
  if(state.reduced)return;
  state.outgoing.style.transform=x(offset);
  if(state.preview)state.preview.style.transform=x(state.direction*state.width+offset);
 }
 function cancel(state){
  if(!state||state.reduced)return Promise.resolve();
  return animate(state,state.offset,0,false);
 }
 function commit(state,outlet,commitView){
  if(!state||state.reduced||state.finished){finish(active);commitView();return Promise.resolve();}
  commitView();state.preview?.remove();state.preview=null;
  return animate(state,state.offset,-state.direction*state.width,true);
 }
 async function whenEnds(){while(active)await active.done;}
 return Object.freeze({capture,slide,begin,update,cancel,commit,whenEnds,setBarVisible,isMoving:()=>!!moving()});
})();

const TabNavigation=(()=>{
 const keys=['trip','map','spend','convert','essentials'];
 const family=view=>view?.tab?(keys.includes(view.tab)?view.tab:'trip'):null;
 function direction(from,to){
  if(!from||!to||from.params?.id!==to.params?.id)return 0;
  const a=keys.indexOf(family(from)),b=keys.indexOf(family(to));return a<0||b<0?0:Math.sign(b-a);
 }
 function windowDirection(from,to){
  if(!from||!to)return 0;
  const tabs=direction(from,to);if(tabs)return tabs;
  if(!family(from)&&family(to))return 1;
  if(family(from)&&!family(to))return -1;
  if(from.level!==to.level)return to.level>from.level?1:-1;
  const day=view=>Number.isInteger(view.idx)?view.idx:Number(view.params?.n||0)-1;
  const delta=day(to)-day(from);if(delta)return Math.sign(delta);
  return 1;
 }
 function preview(app,item,id){
  // Render-only shadow: canceled gestures cannot change selected trip/day,
  // converter preferences, spending navigation, storage, maps or network.
  const shadow=Object.create(app);shadow.store=Object.create(app.store);shadow.store.setActive=()=>{};shadow.setLastDay=()=>{};
  for(const key of ['_spendingStates','_converterStates','_converterDefaultTo'])if(app[key] instanceof Map)shadow[key]=new Map([...app[key]].map(([k,v])=>[k,v&&typeof v==='object'?{...v}:v]));
  const n=item.path.match(/\/(?:day|map)\/(\d+)$/)?.[1],params={id,...(n?{n}:{})};
  const view=item.key==='trip'?new CompanionTripView(shadow,params):item.key==='map'?new MapView(shadow,params):item.key==='spend'?new CompanionSpendingView(shadow,params):item.key==='essentials'?new CompanionEssentialsView(shadow,params):new CompactConverterView(shadow,params);
  const wrapper=document.createElement('div');wrapper.style.cssText='position:fixed;left:0;width:100%;visibility:hidden;pointer-events:none;';wrapper.inert=true;
  const scrollKey=item.key==='trip'?'trip:'+id+':day:'+view.idx:item.path;
  wrapper.style.top=-(app.router._scrollPositions.get(scrollKey)||0)+'px';wrapper.append(view.build());
  if(item.key==='convert'&&view.trip)view.paintValues();
  if(item.key==='map'&&navigator.onLine===false){const status=view.el.querySelector('#mapStatus');if(status&&view.records?.some(record=>record.point))status.textContent='Offline · Saved stop positions; not roads.';}
  document.body.append(wrapper);
  const layer=AppMotion.capture(wrapper);layer.firstElementChild.style.visibility='visible';wrapper.remove();return layer;
 }
 function activate(app,key,{gesture}={}){
  const current=app.router.current,id=current?.params?.id||app.store.activeId(),item=app.tabItems(id).find(item=>item.key===key);
  if(!item||!app.store.get(id)||!app.router.admitNavigation()){if(gesture)TabMotion.cancel(gesture);return false;}
  const reselect=family(current)===key;
  // Whole-trip Map and current day remain as chosen on a redundant tap.
  if(reselect&&key!=='spend'){if(gesture)TabMotion.cancel(gesture);return true;}
  const changed=reselect&&key==='spend'?app.resetSpendingOverview(id):false;
  if(reselect&&!changed&&!app._activeSheet){if(gesture)TabMotion.cancel(gesture);return true;}
  return app.router.go(item.path,{admitted:true,tabReselect:changed,tabGesture:gesture,resetScroll:reselect});
 }
 function install(app){
  const bar=document.getElementById('tabbar');if(!bar||bar.dataset.gestures==='ready')return;bar.dataset.gestures='ready';
  bar.setAttribute('aria-label','Main navigation');let drag=null,suppress=null;
  const cancel=()=>{if(drag?.motion)TabMotion.cancel(drag.motion);drag=null;};
  bar.addEventListener('click',event=>{
   if(suppress&&event.detail!==0&&event.timeStamp-suppress.time<500){event.preventDefault();event.stopPropagation();suppress=null;return;}
   const link=event.target.closest('a[data-tab]');if(!link)return;
   if(event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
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
