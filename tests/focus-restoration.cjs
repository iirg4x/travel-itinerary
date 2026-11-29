const {fixtureSource}=require('./helpers/source.cjs');
/* Synthetic DOM regressions for the real Trip mutation focus-restoration path.
   This harness checks focus ownership and identity, not browser/VoiceOver behavior. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),source=fixtureSource('trip-editor.js');
const results=[];
function test(name,run){try{run();results.push({name,status:'passed'});}catch(error){results.push({name,status:'failed',error:error.stack});}}
const dataName=name=>name.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase());
class Element {
 constructor(tag='div',attrs={},children=[]){this.tagName=tag.toUpperCase();this.nodeType=1;this.attrs={};this.dataset={};this.children=[];this.parentElement=null;this.style={};this.focusCalls=[];this.animationCalls=[];this.textContent='';this.rect={top:0,left:0,width:100,height:44};for(const [name,value]of Object.entries(attrs))this.setAttribute(name,value);this.append(...children);}
 get id(){return this.getAttribute('id')||'';}get isConnected(){let node=this;while(node.parentElement)node=node.parentElement;return node.connectedRoot===true;}
 get disabled(){return this.hasAttribute('disabled');}get hidden(){return this.hasAttribute('hidden');}get inert(){return this.hasAttribute('inert');}
 get classList(){return {contains:value=>(this.getAttribute('class')||'').split(/\s+/).includes(value)};}
 get tabIndex(){return this.hasAttribute('tabindex')?Number(this.getAttribute('tabindex')):/^(BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(this.tagName)||(this.tagName==='A'&&this.hasAttribute('href'))?0:-1;}
 setAttribute(name,value){this.attrs[name]=String(value);if(name.startsWith('data-'))this.dataset[dataName(name)]=String(value);}
 getAttribute(name){return Object.hasOwn(this.attrs,name)?this.attrs[name]:null;}hasAttribute(name){return Object.hasOwn(this.attrs,name);}removeAttribute(name){delete this.attrs[name];if(name.startsWith('data-'))delete this.dataset[dataName(name)];}
 append(...nodes){for(const node of nodes){node.remove();this.children.push(node);node.parentElement=this;}}
 replaceChildren(...nodes){for(const node of this.children)node.parentElement=null;this.children=[];this.append(...nodes);}
 remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(node=>node!==this);this.parentElement=null;}}
 contains(node){return node===this||this.children.some(child=>child.contains(node));}
 matches(selector){return selector.split(',').some(part=>{part=part.trim();if(!part)return false;if(part===':disabled')return this.disabled;if(part===':enabled')return !this.disabled;const tag=part.match(/^[a-zA-Z][\w-]*/)?.[0];if(tag&&this.tagName!==tag.toUpperCase())return false;const id=part.match(/#([\w-]+)/)?.[1];if(id&&this.id!==id)return false;const cls=part.match(/\.([\w-]+)/)?.[1];if(cls&&!(this.getAttribute('class')||'').split(/\s+/).includes(cls))return false;for(const [,name,operator,quoted,bare]of part.matchAll(/\[([^\s\]=]+)\s*(?:(=)\s*(?:["']([^"']*)["']|([^\]\s]+)))?\s*\]/g)){if(!this.hasAttribute(name))return false;if(operator&&this.getAttribute(name)!==(quoted??bare))return false;}return true;});}
 closest(selector){for(let node=this;node;node=node.parentElement)if(node.matches(selector))return node;return null;}
 querySelectorAll(selector){return this.children.flatMap(child=>[...(child.matches(selector)?[child]:[]),...child.querySelectorAll(selector)]);}querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 getBoundingClientRect(){return this.rect;}getClientRects(){return this.isConnected&&!this.closest('[hidden]')&&this.style.display!=='none'?[this.rect]:[];}
 focus(options){this.focusCalls.push(options);this.ownerDocument.activeElement=this;if(!options?.preventScroll)this.ownerDocument.scrollY=999;}
 animate(frames,options){const call={frames,options,canceled:false};this.animationCalls.push(call);this.ownerDocument.events.push('animate');return {cancel:()=>{call.canceled=true;},finished:Promise.resolve()};}
}
function setup({reduced=true}={}){
 const body=new Element('body');body.connectedRoot=true;const el=new Element('main');body.append(el);
 const document={body,activeElement:body,scrollY:248,events:[]},fadeCalls=[];
 const attach=node=>{node.ownerDocument=document;node.children.forEach(attach);return node;};attach(body);
 class CompanionTripView{}
 const view=new CompanionTripView();view.itineraryEditor=true;view.el=el;view.trip={id:'sample'};view._editorMotion=[];view.refresh=options=>{document.events.push('refresh');view.refreshOptions=options;if(view.onRefresh)view.onRefresh();attach(body);};
 const app={router:{current:view,resolve:()=>{throw Error('Unexpected route replacement');}},_activeSheet:null};
 const AppMotion={reduced:()=>reduced,duration:180,easing:'ease',fadeSwap:(element,commit)=>{document.events.push('fade');fadeCalls.push({element,children:[...element.children],reduced});commit();return Promise.resolve(true);}};
 const context=vm.createContext({console,Map,Set,Array,Object,String,Number,Math,document,window:{scrollTo:({top})=>{document.scrollY=top;}},getComputedStyle:node=>({display:node.style.display||'block',visibility:node.style.visibility||'visible'}),CSS:{escape:value=>String(value)},CompanionTripView,AppMotion,scrollY:document.scrollY});
 vm.runInContext(source.slice(source.indexOf('function tripEditorView('),source.indexOf('App.prototype.openStopForm='))+'\nglobalThis.refresh=refreshTripEditor;',context);
 const append=(...nodes)=>{el.append(...nodes);nodes.forEach(attach);return nodes[0];};
 const row=(key,index=0)=>new Element('article',{'data-stop-key':key,'data-stop':index});
 const button=(attributes={})=>new Element('button',attributes);
 return {app,view,el,body,document,append,row,button,attach,fadeCalls,run:(key,options)=>context.refresh(app,'sample',key,options)};
}
function focused(control){assert.equal(control.focusCalls.length,1);assert.equal(control.focusCalls[0].preventScroll,true);}

test('Touch mutation with body focus and an empty id completes without focusing or scrolling',()=>{const x=setup();x.append(x.row('visit:first'));x.run();assert.equal(x.document.activeElement,x.body);assert.equal(x.body.focusCalls.length,0);assert.equal(x.document.scrollY,248);assert.equal(x.view.refreshOptions.preserveScroll,true);});
test('A document without an active element can refresh without inventing a focus target',()=>{const x=setup(),button=x.button({id:'editItinerary'});x.append(button);x.document.activeElement=null;x.run();assert.equal(button.focusCalls.length,0);assert.equal(x.document.activeElement,null);assert.equal(x.document.scrollY,248);});
test('An id-less visited button is restored to its replacement without requiring an editor action',()=>{const x=setup(),row=x.row('visit:first'),before=x.button({'data-visit':'0'}),after=x.button({'data-visit':'0'});row.append(before);x.append(row);x.document.activeElement=before;x.view.onRefresh=()=>row.replaceChildren(after);x.run();focused(after);assert.equal(before.focusCalls.length,0);assert.equal(x.document.scrollY,248);});
test('First visit retains the actual row when its identity changes from legacy index to stable visit id',()=>{const x=setup(),row=x.row('index:0'),before=x.button({'data-visit':'0'}),after=x.button({'data-visit':'0'});row.append(before);x.append(row);x.document.activeElement=before;x.view.onRefresh=()=>{row.setAttribute('data-stop-key','visit:new-id');row.replaceChildren(after);};x.run();focused(after);});
test('An SVG descendant restores its owning control rather than calling focus on the icon',()=>{const x=setup(),row=x.row('visit:first'),before=x.button({'data-editor-action':'down'}),icon=new Element('svg'),after=x.button({'data-editor-action':'down'});icon.focus=undefined;before.append(icon);row.append(before);x.append(row);x.document.activeElement=icon;x.view.onRefresh=()=>row.replaceChildren(after);x.run();focused(after);});
test('Keyboard reorder follows the keyed occurrence and same action after row replacement',()=>{const x=setup(),old=x.row('visit:first'),oldOther=x.row('visit:second',1),before=x.button({'data-editor-action':'down'}),replacement=x.row('visit:first',1),other=x.row('visit:second'),after=x.button({'data-editor-action':'down'}),wrong=x.button({'data-editor-action':'down'});old.append(before);replacement.append(after);other.append(wrong);x.append(old,oldOther);x.document.activeElement=before;x.view.onRefresh=()=>x.el.replaceChildren(other,replacement);x.run('visit:first');focused(after);assert.equal(wrong.focusCalls.length,0);assert.equal(x.document.scrollY,248);});
test('A move to the boundary restores its stop title rather than a disabled or opposite arrow',()=>{const x=setup(),row=x.row('visit:first'),before=x.button({'data-editor-action':'up'}),disabled=x.button({'data-editor-action':'up',disabled:''}),opposite=x.button({'data-editor-action':'down'}),title=x.button({class:'stop-title','data-stop-title':'0'});row.append(before);x.append(row);x.document.activeElement=before;x.view.onRefresh=()=>row.replaceChildren(title,disabled,opposite);x.run('visit:first');focused(title);assert.equal(disabled.focusCalls.length,0);assert.equal(opposite.focusCalls.length,0);});
test('Keyed details focus wins when the inner view restored the old numeric index after reordering',()=>{const x=setup(),old=x.row('visit:first'),before=x.button({'data-stop-title':'0'}),replacement=x.row('visit:first',1),after=x.button({'data-stop-title':'1'}),other=x.row('visit:other'),wrong=x.button({'data-stop-title':'0'});old.append(before);replacement.append(after);other.append(wrong);x.append(old);x.document.activeElement=before;x.view.onRefresh=()=>{x.el.replaceChildren(other,replacement);x.document.activeElement=wrong;};x.run('visit:first');focused(after);assert.equal(x.document.activeElement,after);assert.equal(x.document.scrollY,248);});
test('An ordinary toolbar button with an id restores to the newly rendered control',()=>{const x=setup(),before=x.button({id:'editItinerary'}),after=x.button({id:'editItinerary'});x.append(before);x.document.activeElement=before;x.view.onRefresh=()=>x.el.replaceChildren(after);x.run();focused(after);});
test('A retained control already holding focus is not redundantly focused',()=>{const x=setup(),control=x.button({id:'editItinerary'});x.append(control);x.document.activeElement=control;x.run();assert.equal(control.focusCalls.length,0);assert.equal(x.document.activeElement,control);assert.equal(x.document.scrollY,248);});
test('A non-control id and a missing focus method never become restoration targets',()=>{for(const bad of [new Element('div',{id:'decorative'}),Object.assign(new Element('svg',{id:'decorative'}),{focus:undefined})]){const x=setup();x.append(bad);x.document.activeElement=bad;x.run();assert.equal(bad.focusCalls.length,0);assert.equal(x.document.scrollY,248);}});
test('Focus outside the Trip view is not claimed by an identically named control inside it',()=>{const x=setup(),outside=x.button({id:'same'}),inside=x.button({id:'same'});x.body.append(outside);x.attach(outside);x.append(inside);x.document.activeElement=outside;x.run();assert.equal(inside.focusCalls.length,0);assert.equal(outside.focusCalls.length,0);assert.equal(x.document.activeElement,outside);});
test('Removed occurrences do not transfer focus to another stop at the same index',()=>{const x=setup(),old=x.row('visit:first'),before=x.button({'data-visit':'0'}),replacement=x.row('visit:other'),wrong=x.button({'data-visit':'0'});old.append(before);replacement.append(wrong);x.append(old);x.document.activeElement=before;x.view.onRefresh=()=>x.el.replaceChildren(replacement);x.run();assert.equal(before.focusCalls.length,0);assert.equal(wrong.focusCalls.length,0);});
test('Disabled, hidden, inert or detached replacement controls are not focused',()=>{for(const kind of ['disabled','hidden','inert','detached']){const x=setup(),before=x.button({id:'action'}),after=x.button({id:'action'});x.append(before);x.document.activeElement=before;x.view.onRefresh=()=>{x.el.replaceChildren();if(kind!=='detached'){if(kind==='disabled')after.setAttribute('disabled','');const wrap=new Element('div',kind==='hidden'?{hidden:''}:kind==='inert'?{inert:''}:{});wrap.append(after);x.el.append(wrap);}};x.run();assert.equal(after.focusCalls.length,0,kind);assert.equal(before.focusCalls.length,0,kind);}});
test('An open sheet keeps focus ownership during a Trip mutation',()=>{const x=setup(),before=x.button({id:'editItinerary'}),after=x.button({id:'editItinerary'});x.append(before);x.document.activeElement=before;x.app._activeSheet={};x.view.onRefresh=()=>x.el.replaceChildren(after);x.run();assert.equal(after.focusCalls.length,0);assert.equal(x.document.scrollY,248);});

function group(x,key,top,{subarea=true,name='District'}={}){
 const area=new Element('section',{class:'itinerary-area'}),heading=new Element('h3',{class:'itinerary-area-title'}),sub=new Element('div',{class:'itinerary-subarea'}),subheading=new Element('h4',{class:'itinerary-subarea-title'}),row=x.row(key);
 heading.textContent=name;subheading.textContent='Waterfront';heading.rect={...heading.rect,top};subheading.rect={...subheading.rect,top:top+30};row.rect={...row.rect,top:top+60};
 if(subarea)sub.append(subheading);sub.append(row);area.append(heading,sub);return {area,heading,subheading,row};
}
function transformsOnly(node){assert.equal(node.animationCalls.length,1);const call=node.animationCalls[0];assert(call.frames.every(frame=>Object.keys(frame).length===1&&Object.hasOwn(frame,'transform')));assert.equal(call.options.duration,180);return call.frames;}
test('Edit or Done captures one fade before canceling movement or replacing content, with no row FLIP',()=>{
 const x=setup({reduced:false}),before=x.button({id:'editItinerary'}),after=x.button({id:'editItinerary'}),old=x.row('visit:first'),next=x.row('visit:first');old.rect={...old.rect,top:10};next.rect={...next.rect,top:100};x.append(before,old);x.document.activeElement=before;
 x.view._editorMotion=[{cancel(){x.document.events.push('cancel');}}];x.view.onRefresh=()=>x.el.replaceChildren(after,next);x.run(undefined,{modeChange:true});
 assert.equal(x.fadeCalls.length,1);assert.equal(x.fadeCalls[0].element,x.el);assert.deepEqual(x.fadeCalls[0].children,[before,old]);assert.deepEqual(x.document.events,['fade','cancel','refresh']);assert.equal(old.animationCalls.length,0);assert.equal(next.animationCalls.length,0);focused(after);assert.equal(x.document.scrollY,248);
});
test('Reduced-motion mode changes use the same fade primitive without starting independent animations',()=>{
 const x=setup({reduced:true}),old=x.row('visit:first'),next=x.row('visit:first');x.append(old);x.view.onRefresh=()=>x.el.replaceChildren(next);x.run(undefined,{modeChange:true});assert.equal(x.fadeCalls.length,1);assert.equal(x.fadeCalls[0].reduced,true);assert.equal(next.animationCalls.length,0);assert.equal(x.document.scrollY,248);
});
test('Ordinary mutations move changed area headings, subarea headings and stops with transform only',()=>{
 const x=setup({reduced:false}),old=group(x,'visit:first',20),next=group(x,'visit:first',80);x.append(old.area);x.view.onRefresh=()=>x.el.replaceChildren(next.area);x.run();assert.equal(x.fadeCalls.length,0);
 for(const node of [next.heading,next.subheading,next.row]){const frames=transformsOnly(node);assert.match(frames[0].transform,/-60(?:px)?/);assert.equal(frames[1].transform,'translate(0,0)');}
});
test('Repeated area names receive separate transforms instead of sharing one position',()=>{
 const x=setup({reduced:false}),first=group(x,'visit:first',20,{subarea:false}),second=group(x,'visit:second',180,{subarea:false}),a=group(x,'visit:first',50,{subarea:false}),b=group(x,'visit:second',230,{subarea:false});x.append(first.area,second.area);x.view.onRefresh=()=>x.el.replaceChildren(a.area,b.area);x.run();assert.equal(x.fadeCalls.length,0);assert.match(transformsOnly(a.heading)[0].transform,/-30(?:px)?/);assert.match(transformsOnly(b.heading)[0].transform,/-50(?:px)?/);
});
test('An interrupted row mutation starts from the currently painted position captured before cancel',()=>{
 const x=setup({reduced:false}),row=x.row('visit:first');row.rect={...row.rect,top:100};x.append(row);x.view._editorMotion=[{cancel(){row.rect={...row.rect,top:90};}}];x.view.onRefresh=()=>{row.rect={...row.rect,top:150};};x.run();assert.equal(x.fadeCalls.length,0);assert.match(transformsOnly(row)[0].transform,/-50(?:px)?/);
});
test('Reduced-motion ordinary mutations update content without fades or element animations',()=>{
 const x=setup(),old=group(x,'visit:first',20),next=group(x,'visit:first',100);x.append(old.area);x.view.onRefresh=()=>x.el.replaceChildren(next.area);x.run();assert.equal(x.fadeCalls.length,0);for(const node of [next.heading,next.subheading,next.row])assert.equal(node.animationCalls.length,0);assert.equal(x.document.scrollY,248);
});

console.log(JSON.stringify({suite:'Trip focus and mutation motion regressions (synthetic DOM)',passed:results.filter(row=>row.status==='passed').length,total:results.length,results},null,2));
if(results.some(row=>row.status!=='passed'))process.exitCode=1;
