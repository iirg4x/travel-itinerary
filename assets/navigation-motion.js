import { AppMotion } from './motion.js';

/* The slide controller owns visual staging, never route selection. */
const TabMotion=(()=>{
 let active=null;
 let baseInert=element=>element.inert;
 let setBaseInert=(element,value)=>{element.inert=value;};
 function connectInertPolicy(policy){baseInert=policy.baseInert;setBaseInert=policy.setBaseInert;}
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
 const tripHeader=root=>root?.querySelector('.trip-main-header');
 // Paint the shared title once, above both sliding views. The real header
 // stays in layout, so scrolling, safe areas and control focus are unchanged.
 function pinHeader(state){
  const source=tripHeader(state.outlet);
  const box=source?.getBoundingClientRect();
  if(!box||box.bottom<=0||box.top>=innerHeight){state.headerLayer?.remove();state.headerLayer=null;return;}
  const layer=state.headerLayer||document.createElement('div');
  layer.className='tab-motion-header';
  const copy=source.cloneNode(true);
  copy.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
  Object.assign(copy.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});
  layer.style.height=Math.min(innerHeight,box.bottom)+'px';
  layer.replaceChildren(copy);
  if(!layer.isConnected)state.stage.append(layer);
  state.headerLayer=layer;
 }
 function finish(state,keepStage=false){
  if(!state||state.finished)return;
  state.finished=true;state.animations.forEach(a=>a.cancel());
  if(!keepStage)state.stage.remove();
  if(state.holdHeader)delete state.outlet.dataset.holdTripHeader;
  setBaseInert(state.outlet,state.wasInert);
  if(!keepStage&&!state.wasInert&&state.focus?.isConnected&&typeof state.focus.focus==='function'&&document.activeElement===document.body)state.focus.focus({preventScroll:true});
  if(active===state)active=null;
  state.resolve();
 }
 function capture(outlet,options){
  const layer=AppMotion.capture(outlet,options),previous=active;
  if(previous){
   // Freeze the painted composite before cancellation or a rapid reversal.
   previous.outgoing.style.transform=getComputedStyle(previous.outgoing).transform;
   if(previous.preview)previous.preview.style.transform=getComputedStyle(previous.preview).transform;
   previous.stage.style.position='absolute';
   finish(previous,true);layer.append(previous.stage);
  }
  return layer;
 }
 function create(outlet,outgoing,direction,{preview=null,holdHeader=false}={}){
  const stage=document.createElement('div');stage.className='tab-motion-stage';stage.inert=true;stage.setAttribute('aria-hidden','true');
  outgoing.style.position='absolute';outgoing.style.inset='0';outgoing.style.transform=x(0);
  if(preview){preview.style.position='absolute';preview.style.inset='0';stage.append(preview);}
  stage.append(outgoing);
  let resolve;const done=new Promise(r=>{resolve=r;});
  const state={outlet,outgoing,preview,stage,direction,holdHeader,width:innerWidth,offset:0,animations:[],finished:false,wasInert:baseInert(outlet),focus:outlet.contains(document.activeElement)?document.activeElement:null,done,resolve};
  if(holdHeader){
   stage.dataset.holdTripHeader='';
   pinHeader(state);
   outlet.dataset.holdTripHeader='';
  }
  setBaseInert(outlet,true);
  document.body.append(stage);
  AppMotion.restoreSnapshotScroll(outgoing);
  active=state;return state;
 }
 function animate(state,offset,to,commitView){
  if(state.finished)return state.done;
  const ms=AppMotion.duration*Math.max(.35,Math.min(1,Math.abs(to-offset)/state.width));
  // The short fade curve front-loads over half a screen into the first
  // 28 ms of a tab slide. Spread that travel over more display frames.
  const easing=state.holdHeader?'cubic-bezier(.25,.36,.33,1)':AppMotion.easing;
  const timing={duration:ms,easing,fill:'both'};
  const frames=[{transform:x(offset)},{transform:x(to)}];
  state.animations=[state.outgoing.animate(frames,timing)];
  const incoming=commitView?state.outlet:state.preview;
  if(incoming)state.animations.push(incoming.animate([{transform:x(state.direction*state.width+offset)},{transform:x(state.direction*state.width+to)}],timing));
  Promise.all(state.animations.map(a=>a.finished.catch(()=>{}))).then(()=>finish(state));
  return state.done;
 }
 function slide(outlet,commitView,direction,{sharedHeader=false}={}){
  if(AppMotion.reduced()||!outlet.animate){finish(active);commitView();return Promise.resolve();}
  const shared=sharedHeader&&!!tripHeader(outlet);
  const outgoing=capture(outlet,{detached:true});commitView();
  const state=create(outlet,outgoing,direction,{holdHeader:shared&&!!tripHeader(outlet)});
  return animate(state,0,-direction*state.width,true);
 }
 function begin(outlet,direction,preview){
  if(AppMotion.reduced()||!outlet.animate)return {reduced:true,direction,offset:0,width:innerWidth};
  const outgoing=capture(outlet,{detached:true}),incoming=preview();
  const state=create(outlet,outgoing,direction,{preview:incoming,holdHeader:!!tripHeader(outlet)&&(!incoming||!!tripHeader(incoming))});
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
  if(state.holdHeader)pinHeader(state);
  return animate(state,state.offset,-state.direction*state.width,true);
 }
 async function whenEnds(){while(active)await active.done;}
 return Object.freeze({capture,slide,begin,update,cancel,commit,whenEnds,setBarVisible,connectInertPolicy,finish:()=>finish(active),isMoving:()=>!!moving()});
})();

export { TabMotion };
