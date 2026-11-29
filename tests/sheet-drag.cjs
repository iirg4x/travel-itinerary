const assert=require('node:assert/strict');
const {attachSheetDrag,sheetDragShouldClose}=require('../assets/sheet-drag.js');
for(const [distance,velocity,height,expected] of [[50,.2,300,false],[91,.2,300,true],[25,.9,300,true],[10,4,300,false],[55,.2,100,false],[57,.2,100,true],[130,.1,800,false],[132,.1,800,true]])assert.equal(sheetDragShouldClose(distance,velocity,height),expected);
function run(points,expected,{enabled=true}={}){
 const handle=new EventTarget(),calls=[];
 handle.setPointerCapture=id=>calls.push(['capture',id]);
 const cleanup=attachSheetDrag(handle,{canStart:()=>enabled,start:()=>calls.push('start'),move:y=>calls.push(y),release:close=>calls.push(['release',close]),height:()=>300});
 for(const [kind,x,y,time] of points){
  const event=new Event(kind,{cancelable:true});
  for(const [name,value] of Object.entries({pointerId:1,isPrimary:true,button:0,clientX:x,clientY:y,timeStamp:time}))Object.defineProperty(event,name,{value});
  handle.dispatchEvent(event);
 }
 cleanup();
 assert.deepEqual(calls,expected);
}
const down=['pointerdown',20,100,0];
run([down,['pointermove',20,135,50],['pointerup',20,135,200]],[['capture',1],'start',35,['release',false]]);
run([down,['pointermove',20,210,140],['pointerup',20,210,200]],[['capture',1],'start',110,['release',true]]);
run([down,['pointermove',20,210,30],['pointercancel',20,210,50]],[['capture',1],'start',110,['release',false]]);
run([down,['pointermove',45,105,30],['pointerup',45,105,50]],[['capture',1]]);
run([down,['pointermove',20,210,30],['pointerup',20,210,50]],[],{enabled:false});
console.log('PASS drawer distance, velocity, direction, cancellation and lock');
