// The handle has its own pointer scope. Menus, fields and nested scrollers
// are deliberately not drag targets.
function sheetDragShouldClose(distance,velocity,height){
  return distance>=Math.max(56,Math.min(132,height*.3)) || distance>=24&&velocity>.65;
}
function attachSheetDrag(handle,{canStart,start,move,release,height}){
  let drag=null;
  const listeners=new AbortController(),options={signal:listeners.signal};
  const end=(event,canceled)=>{
    if(!drag||drag.id!==event.pointerId)return;
    const current=drag;drag=null;
    if(!current.active)return;
    const age=event.timeStamp-current.lastTime;
    release(!canceled&&sheetDragShouldClose(current.distance,age<95?current.velocity:0,height()));
  };
  handle.addEventListener('pointerdown',event=>{
    if(drag||event.button!==0||!event.isPrimary||!canStart())return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,lastY:event.clientY,lastTime:event.timeStamp,distance:0,velocity:0,active:false};
    try{handle.setPointerCapture(event.pointerId);}catch{}
  },options);
  handle.addEventListener('pointermove',event=>{
    if(!drag||drag.id!==event.pointerId)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.active){
      if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)){drag=null;return;}
      if(dy<5||!canStart())return;
      drag.active=true;start();
    }
    if(event.cancelable)event.preventDefault();
    const dt=event.timeStamp-drag.lastTime;
    if(dt>0){drag.velocity=(event.clientY-drag.lastY)/dt;drag.lastTime=event.timeStamp;drag.lastY=event.clientY;}
    drag.distance=Math.max(0,dy);move(drag.distance);
  },options);
  handle.addEventListener('pointerup',event=>end(event,false),options);
  handle.addEventListener('pointercancel',event=>end(event,true),options);
  handle.addEventListener('lostpointercapture',event=>end(event,true),options);
  return ()=>{drag=null;listeners.abort();};
}
export { attachSheetDrag, sheetDragShouldClose };
