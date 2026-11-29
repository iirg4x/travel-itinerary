import { AppMotion } from './motion.js';

/* Horizontal drags belong to the card only. The map, page and tab bar
   retain their own gestures. Animate the label in one property: transform. */
function mapSwipeDirection(dx,dy,width,elapsed){
  const distance=Math.abs(dx),fast=elapsed<240&&distance>=28&&distance/Math.max(elapsed,1)>.48;
  return distance>Math.abs(dy)*1.25&&(distance>=Math.max(38,width*.17)||fast)?(dx<0?1:-1):0;
}

function attachMapCardSwipe(surface,label,{canStep,step,beforeDrag}){
  let drag=null,animation=null,disposed=false,busy=false,suppressUntil=0;
  const listeners=new AbortController(),options={signal:listeners.signal};
  const translate=value=>'translateX('+value+'px)';
  const offset=value=>{label.style.transform=value?translate(value):'';};
  async function slide(from,to,duration){
    offset(to);
    if(AppMotion.reduced()||typeof label.animate!=='function')return;
    const tween=label.animate([{transform:translate(from)},{transform:translate(to)}],{duration,easing:AppMotion.easing});
    animation=tween;
    try{await tween.finished;}catch{}
    if(animation===tween)animation=null;
  }
  surface.addEventListener('pointerdown',event=>{
    if(disposed||busy||drag||!event.isPrimary||event.button!==0||event.pointerType==='mouse')return;
    drag={id:event.pointerId,startX:event.clientX,startY:event.clientY,time:event.timeStamp,width:surface.clientWidth,own:false,offset:0};
  },options);
  surface.addEventListener('pointermove',event=>{
    if(!drag||drag.id!==event.pointerId)return;
    const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;
    if(!drag.own){
      if(Math.abs(dy)>8&&Math.abs(dy)>=Math.abs(dx)){drag=null;return;}
      if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy)*1.25)return;
      drag.own=true;beforeDrag?.();
      try{surface.setPointerCapture(event.pointerId);}catch{}
    }
    if(event.cancelable)event.preventDefault();
    const direction=dx<0?1:-1;
    drag.offset=Math.max(-drag.width,Math.min(drag.width,dx))*(canStep(direction) ? .72 : .2);
    if(!AppMotion.reduced())offset(drag.offset);
  },options);
  const release=async(event,cancelled)=>{
    if(!drag||drag.id!==event.pointerId)return;
    const current=drag;drag=null;
    if(!current.own)return;
    suppressUntil=event.timeStamp+280;
    const direction=cancelled?0:mapSwipeDirection(event.clientX-current.startX,event.clientY-current.startY,current.width,event.timeStamp-current.time);
    busy=true;
    if(!direction||!canStep(direction)){
      await slide(current.offset,0,120);
    }else if(AppMotion.reduced()){
      step(direction);
    }else{
      const distance=Math.max(40,surface.clientWidth);
      await slide(current.offset,-direction*distance,85);
      if(!disposed){step(direction);await slide(direction*distance,0,140);}
    }
    if(!disposed){offset(0);busy=false;}
  };
  surface.addEventListener('pointerup',event=>release(event,false),options);
  surface.addEventListener('pointercancel',event=>release(event,true),options);
  surface.addEventListener('lostpointercapture',event=>{if(event.target===surface)release(event,true);},options);
  surface.addEventListener('click',event=>{
    if(event.detail!==0&&(busy||event.timeStamp<suppressUntil)){
      event.preventDefault();event.stopImmediatePropagation();suppressUntil=0;
    }
  },{...options,capture:true});
  return ()=>{disposed=true;listeners.abort();animation?.cancel();offset(0);};
}

export { attachMapCardSwipe, mapSwipeDirection };
