const {fixtureSource}=require('./helpers/source.cjs');
'use strict';
// Synthetic document/scrolling model; native touch and keyboard need browser QA.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
let passed=0;
function style(initial={}){
 const values=new Map(Object.entries(initial).map(([k,v])=>[k,[v,'']]));
 const target={getPropertyValue:k=>values.get(k)?.[0]||'',getPropertyPriority:k=>values.get(k)?.[1]||'',setProperty:(k,v,p='')=>values.set(k,[String(v),p]),removeProperty:k=>values.delete(k)};
 return new Proxy(target,{get:(o,k)=>k in o?o[k]:target.getPropertyValue(k.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())),set:(o,k,v)=>{target.setProperty(k.replace(/[A-Z]/g,m=>'-'+m.toLowerCase()),v);return true;}});
}
function fixture(withBarMotion=false){
 const events={},classes=new Set(),elements=[],restores=[];let mutate;
 const node=(parent=null,computed={})=>({nodeType:1,parentElement:parent,isConnected:true,inert:false,style:style(),_computed:computed,scrollTop:0,scrollLeft:0,scrollHeight:0,clientHeight:0,scrollWidth:0,clientWidth:0,contains(other){for(let n=other;n;n=n.parentElement)if(n===this)return true;return false;}});
 const root=node();root.dataset={};root.clientWidth=390;
 const body=node(root);body.classList={add:k=>classes.add(k),remove:k=>classes.delete(k)};
 const surface=node(body),bar=node(body),outlet=node(surface),appbar=node(surface);const document={documentElement:root,body,getElementById:id=>({tabbar:bar,outlet,appbar,appSurface:surface})[id]||null,addEventListener:(key,fn)=>events[key]=fn,removeEventListener:(key,fn)=>{if(events[key]===fn)delete events[key];},getSelection:()=>null,querySelector:()=>elements.find(e=>e.isConnected)||null,querySelectorAll:()=>elements.filter(e=>e.pdf&&e.isConnected)};
 const window={scrollX:3,scrollY:480,innerWidth:390,scrollTo(p){restores.push(p);this.scrollX=p.left;this.scrollY=p.top;}};
 const barCalls=[];
 const ctx={document,window,Map,Math,Object,parseFloat,getComputedStyle:n=>({overflowX:'visible',overflowY:'visible',paddingRight:'0',...n._computed}),MutationObserver:class{constructor(fn){mutate=fn;}observe(){}}};
 if(withBarMotion)ctx.TabMotion={setBarVisible(visible,options){barCalls.push({visible,modal:options.modal,overlay:root.dataset.overlayOpen,inertBefore:bar.inert});bar.inert=true;}};
 vm.createContext(ctx);vm.runInContext(fixtureSource('overlay-scroll.js'),ctx);const api=vm.runInContext('OverlayScroll',ctx);
 const sheet=()=>{const n=node(body);elements.push(n);return n;};
 const event=(target,extra={})=>({target,cancelable:true,prevented:false,preventDefault(){this.prevented=true;},...extra});
 const drag=(target,startY,nextY)=>{events.touchstart?.(event(target,{touches:[{identifier:1,clientX:5,clientY:startY}]}));const e=event(target,{touches:[{identifier:1,clientX:5,clientY:nextY}]});events.touchmove?.(e);return e;};
 return{api,root,body,surface,bar,outlet,appbar,window,events,elements,restores,node,sheet,event,drag,mutate:()=>mutate(),classes,document,barCalls};
}
function test(name,fn){fn();passed++;console.log('PASS '+name);}
test('document scrolling has no blocking listeners outside an overlay chain',()=>{
 const f=fixture(),a=f.sheet(),b=f.sheet();
 const listeners=()=>Object.keys(f.events).filter(k=>k==='wheel'||k==='touchmove').sort();
 f.api.installEvents();
 assert.deepEqual(listeners(),[]);
 f.api.acquire(a);f.api.acquire(b);f.api.release(a);
 assert.deepEqual(listeners(),['touchmove','wheel']);
 f.api.release(b);
 assert.deepEqual(listeners(),[]);
 f.api.acquire(a);a.isConnected=false;f.mutate();
 assert.deepEqual(listeners(),[]);
});
test('first overlay preserves the logical document position and disables the tab bar',()=>{const f=fixture(),s=f.sheet();f.api.acquire(s);f.window.scrollY=0;assert.deepEqual({...f.api.position()},{x:3,y:480});assert.equal(f.surface.style.position,'fixed');assert.equal(f.surface.style.top,'-480px');assert.equal(f.body.style.position,'');assert.equal(f.root.dataset.overlayOpen,'true');assert.equal(f.bar.inert,true);});
test('dismissal restores exact scroll and preexisting inline styles',()=>{const f=fixture(),s=f.sheet();f.surface.style.setProperty('width','95%','important');f.root.style.setProperty('scroll-behavior','smooth');f.api.acquire(s);s.isConnected=false;f.api.release(s);assert.equal(f.window.scrollY,480);assert.equal(f.window.scrollX,3);assert.equal(f.surface.style.width,'95%');assert.equal(f.surface.style.getPropertyPriority('width'),'important');assert.equal(f.root.style.getPropertyValue('scroll-behavior'),'smooth');assert.equal(f.bar.inert,false);assert.equal(f.root.dataset.overlayOpen,undefined);assert.equal(f.classes.has('no-scroll'),false);});
test('repeated acquire and release are idempotent',()=>{const f=fixture(),s=f.sheet();f.api.acquire(s);f.api.acquire(s);s.isConnected=false;f.api.release(s);f.api.release(s);assert.equal(f.restores.length,1);assert.equal(f.api.isLocked(),false);});
test('replacement keeps one lock until every retained surface has departed',()=>{const f=fixture(),a=f.sheet(),b=f.sheet();f.api.acquire(a);f.window.scrollY=0;f.api.acquire(b);a.inert=true;a.isConnected=false;f.api.release(a);assert.equal(f.api.isLocked(),true);assert.equal(f.restores.length,0);b.isConnected=false;f.api.release(b);assert.equal(f.window.scrollY,480);assert.equal(f.restores.length,1);});
test('backdrop and tab-bar touch movement cannot scroll the document',()=>{const f=fixture(),s=f.sheet();f.api.acquire(s);assert.equal(f.drag(f.body,100,50).prevented,true);assert.equal(f.drag(f.bar,100,50).prevented,true);});
test('inner content scrolls in either available direction',()=>{const f=fixture(),s=f.sheet(),pane=f.node(s,{overflowY:'auto'}),content=f.node(pane);pane.scrollHeight=1000;pane.clientHeight=300;pane.scrollTop=200;f.api.acquire(s);assert.equal(f.drag(content,100,50).prevented,false);assert.equal(f.drag(content,50,100).prevented,false);});
test('top and bottom boundary movement is blocked instead of chaining',()=>{const f=fixture(),s=f.sheet(),pane=f.node(s,{overflowY:'auto'});pane.scrollHeight=1000;pane.clientHeight=300;f.api.acquire(s);assert.equal(f.drag(pane,50,100).prevented,true);pane.scrollTop=700;assert.equal(f.drag(pane,100,50).prevented,true);});
test('nested textarea can consume movement even when outer pane is at its edge',()=>{const f=fixture(),s=f.sheet(),pane=f.node(s,{overflowY:'auto'}),text=f.node(pane,{overflowY:'auto'});pane.scrollHeight=500;pane.clientHeight=200;pane.scrollTop=300;text.scrollHeight=400;text.clientHeight=100;text.scrollTop=50;f.api.acquire(s);assert.equal(f.drag(text,100,50).prevented,false);});
test('closing inert sheets still block the background through removal',()=>{const f=fixture(),s=f.sheet(),pane=f.node(s,{overflowY:'auto'});pane.scrollHeight=1000;pane.clientHeight=300;f.api.acquire(s);s.inert=true;assert.equal(f.drag(pane,100,50).prevented,true);assert.equal(f.api.isLocked(),true);s.isConnected=false;f.api.release(s);assert.equal(f.drag(f.body,100,50).prevented,false);});
test('two-point pinch remains native while a modal is open',()=>{const f=fixture(),s=f.sheet();f.api.acquire(s);f.events.touchstart(f.event(s,{touches:[{identifier:1,clientX:5,clientY:100}]}));const e=f.event(s,{touches:[{identifier:1,clientX:5,clientY:80},{identifier:2,clientX:40,clientY:120}]});f.events.touchmove(e);assert.equal(e.prevented,false);});
test('wheel boundaries block chaining while browser zoom remains available',()=>{const f=fixture(),s=f.sheet();f.api.acquire(s);const a=f.event(f.body,{deltaX:0,deltaY:40,ctrlKey:false}),b=f.event(f.body,{deltaX:0,deltaY:40,ctrlKey:true});f.events.wheel(a);f.events.wheel(b);assert.equal(a.prevented,true);assert.equal(b.prevented,false);});
test('text selection inside the modal is not canceled',()=>{const f=fixture(),s=f.sheet(),text=f.node(s);f.api.acquire(s);f.document.getSelection=()=>({isCollapsed:false,anchorNode:text});assert.equal(f.drag(text,100,50).prevented,false);});
test('report handoff acquires before releasing removed sheet ownership',()=>{const f=fixture(),s=f.sheet(),report=f.sheet();f.api.acquire(s);s.isConnected=false;report.pdf=true;f.mutate();assert.equal(f.api.isLocked(),true);assert.equal(f.restores.length,0);report.isConnected=false;f.mutate();assert.equal(f.api.isLocked(),false);assert.equal(f.window.scrollY,480);});
test('unexpected DOM removal cannot leave a stale global lock',()=>{const f=fixture(),s=f.sheet();f.api.acquire(s);s.isConnected=false;f.mutate();assert.equal(f.api.isLocked(),false);assert.equal(f.bar.inert,false);});
test('preexisting inert state is retained and a later modal starts from its new position',()=>{const f=fixture(),a=f.sheet();f.bar.inert=true;f.api.acquire(a);a.isConnected=false;f.api.release(a);assert.equal(f.bar.inert,true);f.window.scrollY=91;const b=f.sheet();f.api.acquire(b);assert.equal(f.api.position().y,91);b.isConnected=false;f.api.release(b);assert.equal(f.window.scrollY,91);});
test('modal chrome animation receives one hide and one return for a replacement chain',()=>{const f=fixture(true),a=f.sheet(),b=f.sheet();f.api.acquire(a);f.api.acquire(b);a.isConnected=false;f.api.release(a);assert.equal(f.barCalls.length,1);assert.deepEqual(f.barCalls[0],{visible:false,modal:true,overlay:'true',inertBefore:false});b.isConnected=false;f.api.release(b);assert.equal(f.barCalls.length,2);assert.deepEqual(f.barCalls[1],{visible:true,modal:true,overlay:undefined,inertBefore:true});});
test('final release does not prematurely reactivate the returning tab bar',()=>{const f=fixture(true),s=f.sheet();f.api.acquire(s);s.isConnected=false;f.api.release(s);assert.equal(f.api.isLocked(),false);assert.equal(f.bar.inert,true);assert.equal(f.window.scrollY,480);});
test('reopening during the bar return reasserts its modal blocker',()=>{const f=fixture(true),a=f.sheet();f.api.acquire(a);a.isConnected=false;f.api.release(a);const b=f.sheet();f.api.acquire(b);assert.deepEqual(f.barCalls.map(c=>c.visible),[false,true,false]);assert.equal(f.bar.inert,true);assert.equal(f.root.dataset.overlayOpen,'true');});
test('background reading and focus are inert until the final overlay departs',()=>{const f=fixture(),a=f.sheet(),b=f.sheet();f.appbar.inert=true;f.api.acquire(a);f.api.acquire(b);assert.equal(f.outlet.inert,true);assert.equal(f.appbar.inert,true);a.isConnected=false;f.api.release(a);assert.equal(f.outlet.inert,true);b.isConnected=false;f.api.release(b);assert.equal(f.outlet.inert,false);assert.equal(f.appbar.inert,true);});
test('a route transition finishing under a modal cannot unblock it or leave it permanently inert',()=>{const f=fixture(),s=f.sheet();f.api.setBaseInert(f.outlet,true);f.api.acquire(s);f.api.setBaseInert(f.outlet,false);assert.equal(f.api.baseInert(f.outlet),false);assert.equal(f.outlet.inert,true);s.isConnected=false;f.api.release(s);assert.equal(f.outlet.inert,false);});
console.log(`${passed} overlay scroll checks passed.`);
