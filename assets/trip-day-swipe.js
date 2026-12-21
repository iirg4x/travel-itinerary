import { centerTripDay, followDaySwipe } from './trip-presenters.js';

/* Horizontal swipe for day-based views. The date rail, tab bar, browser edge gestures
   and vertical page scroll keep their own independent input. */
function attachDaySwipe(view, {canStart,step}) {
  const abort=new AbortController(),options={signal:abort.signal};
  const threshold=10;
  let drag=null;
  const reset=()=>{if(drag?.follow)centerTripDay(view,{smooth:true});drag=null;};
  const settle=event=>{if(drag?.id===event.pointerId)reset();};
  view.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch'&&(!event.isPrimary||window.visualViewport?.scale>1.01)){reset();return;}
    if(drag||!event.isPrimary||event.button!==0||!['touch','pen'].includes(event.pointerType)||!canStart())return;
    if(event.clientX<18||event.clientX>innerWidth-18||
       event.target.closest('.day-selector,input,textarea,select,[contenteditable],.stop-editor-actions'))return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,time:event.timeStamp,owned:false};
  },options);
  view.addEventListener('touchstart',event=>{if(event.touches.length>1)reset();},{...options,passive:true});
  window.addEventListener('blur',reset,options);
  view.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.owned){
      if(Math.abs(dy)>9&&Math.abs(dy)>Math.abs(dx)){drag=null;return;}
      if(Math.abs(dx)<threshold||Math.abs(dx)<Math.abs(dy)*1.35)return;
      drag.owned=true;
      drag.follow=followDaySwipe(view);
      try{view.setPointerCapture(event.pointerId);}catch{}
    }
    if(event.cancelable)event.preventDefault();
    // Do not jump by the gesture threshold when we first own the drag.
    drag.follow?.(Math.sign(dx)*Math.max(0,Math.abs(dx)-threshold));
  },options);
  view.addEventListener('pointerup',event=>{
    if(drag?.id!==event.pointerId)return;
    const capture=drag;drag=null;
    if(!capture.owned)return;
    // A swipe can replace content before the browser's synthetic
    // click. Shield the live outlet briefly, never a fresh tap or keyboard.
    const shield=new AbortController(),outlet=view.parentElement;
    const release=()=>shield.abort();
    window.addEventListener('pointerdown',release,{capture:true,once:true,signal:shield.signal});
    outlet?.addEventListener('click',click=>{
      if(click.detail>0){click.preventDefault();click.stopImmediatePropagation();release();}
    },{capture:true,signal:shield.signal});
    setTimeout(release,350);
    if(event.cancelable)event.preventDefault();
    const dx=event.clientX-capture.x,dy=event.clientY-capture.y,distance=Math.abs(dx);
    const fast=distance>=30&&distance/Math.max(1,event.timeStamp-capture.time)>.45;
    const commit=canStart()&&distance>Math.abs(dy)*1.35&&(fast||distance>=Math.max(52,view.clientWidth*.14));
    if(commit&&step(dx<0?1:-1)!==false)return;
    if(capture.follow)centerTripDay(view,{smooth:true});
  },options);
  view.addEventListener('pointercancel',settle,options);
  view.addEventListener('lostpointercapture',event=>{if(event.target===view)settle(event);},options);
  return ()=>abort.abort();
}
export { attachDaySwipe };
