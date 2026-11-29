import { AppMotion } from './motion.js';
import { TripTickets } from './tickets.js';
import { refreshTripEditor, tripEditorMotionNodes } from './trip-editor.js';
import { cIcon } from './trip-presenters.js';
import { esc, svg, toast } from './ui-primitives.js';

'use strict';

/* Tickets are local binary files. No file content or reference enters trip JSON. */
const TicketUI = (() => {
 const accepted='.pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp';
 const size=value=>value>=1024*1024?(value/(1024*1024)).toLocaleString('en',{maximumFractionDigits:1})+' MiB':Math.max(1,Math.ceil(value/1024))+' KiB';
 const kind=record=>record.type==='application/pdf'?'PDF':({ 'image/png':'PNG','image/jpeg':'JPEG','image/webp':'WebP' }[record.type]||'Image');
 const nativeLeases=new Set();
 const context=(app,record)=>{
  const trip=app.store.trips[record.tripId];
  if(record.scope==='trip')return {linked:!!trip,text:[trip?.name,'Trip document'].filter(Boolean).join(' · ')};
  if(trip){for(let day=0;day<(trip.days||[]).length;day++){
   const stop=(trip.days[day].timeline||[]).find(item=>item._visitId===record.stopId);
   if(stop)return {linked:true,text:[trip.name,stop.label||'Stop','Day '+(day+1)].filter(Boolean).join(' · ')};
  }}
  return {linked:false,text:[trip?.name,'Unlinked ticket'].filter(Boolean).join(' · ')};
 };
 function shell(app,title,add=false){
  const ui=app.sheet('<section class="ticket-manager"><header class="ticket-header"><button type="button" id="ticketClose" aria-label="Close '+esc(title.toLowerCase())+'">'+cIcon('close')+'</button><h2>'+esc(title)+'</h2>'+(add?'<button type="button" id="ticketAdd" aria-label="Add ticket">'+cIcon('plus')+'</button>':'<span aria-hidden="true"></span>')+'</header><p class="ticket-context" id="ticketContext"></p><p class="ticket-error" id="ticketError" role="alert" hidden></p><div id="ticketBody" class="ticket-body"><p class="ticket-empty" role="status">Loading tickets…</p></div><p class="ticket-status" id="ticketStatus" role="status"></p></section>');
  ui.sheet.classList.add('ticket-sheet');ui.sheet.dataset.autosave='true';
  ui.$('#ticketClose').onclick=()=>ui.close();
  ui.fail=message=>{if(!ui.isCurrent())return;const error=ui.$('#ticketError');error.hidden=false;error.textContent=message||'Could not open tickets.';};
  ui.clearError=()=>{ui.$('#ticketError').hidden=true;ui.$('#ticketError').textContent='';};
  ui.focus?.('#ticketClose');return ui;
 }
 function ownedResource(lease){
  let owners=0;return {...lease,retain(){owners++;let released=false;return()=>{if(released)return;released=true;if(--owners===0)lease.revoke();};}};
 }
 function releaseNative(resource,popup){
  // Each reader owns a reference independently of the sheet and other readers.
  const releaseOwner=resource.retain(),entry={timer:null,close:null};
  entry.close=()=>{clearInterval(entry.timer);nativeLeases.delete(entry);releaseOwner();};nativeLeases.add(entry);
  entry.timer=setInterval(()=>{try{if(popup.closed)entry.close();}catch(_){entry.close();}},1000);
 }
 function installTicketLifecycle(){window.addEventListener('pagehide',()=>{for(const entry of [...nativeLeases])entry.close();},{once:false});}
 async function open(app,record,returnTo){
  if(!record||typeof record.id!=='string')return;
  const token=app._ticketOpenToken=(app._ticketOpenToken||0)+1,route=location.hash,sourceSheet=app._activeSheet,sourceFocus=app._sheetFocusToken;
  const wanted=()=>token===app._ticketOpenToken&&location.hash===route&&app._activeSheet===sourceSheet&&app._sheetFocusToken===sourceFocus&&(!sourceSheet||sourceSheet.isCurrent());
  // Reserve the native reader within the actual tap. IndexedDB completion is
  // asynchronous and must not be relied on to retain iOS user activation.
  let popup=null;
  if(record.type==='application/pdf'){
   try{popup=window.open('about:blank','_blank');if(popup)popup.opener=null;}catch(_){popup=null;}
  }
  let lease;
  try{lease=await TripTickets.createObjectURL(record.id);}catch(error){if(popup&&!popup.closed)popup.close();if(wanted())toast(error.message||'Could not open this ticket.');return;}
  if(!wanted()){lease.revoke();if(popup&&!popup.closed)popup.close();return;}
  lease=ownedResource(lease);const releaseSheet=lease.retain();record=lease.record;
  if(record.type!=='application/pdf'&&popup){try{popup.close();}catch(_){}popup=null;}
  if(record.type==='application/pdf'&&popup&&!popup.closed){
   try{popup.location.replace(lease.url);releaseNative(lease,popup);releaseSheet();return;}catch(_){try{popup.close();}catch(__){}}
  }
  const ui=shell(app,record.scope==='trip'?'Document':record.type==='application/pdf'?'PDF ticket':'Ticket');
  ui.sheet.classList.add('ticket-preview-sheet');
  if(returnTo){const back=ui.$('#ticketClose');back.setAttribute('aria-label','Back to tickets');back.innerHTML=cIcon('chevron');back.classList.add('ticket-back');back.onclick=()=>{ui.close();returnTo();};}
  ui.$('#ticketContext').textContent=record.name;
  const body=ui.$('#ticketBody');body.replaceChildren();
  if(record.type==='application/pdf'){
   const openLink=document.createElement('a');openLink.className='ticket-pdf-open';openLink.href=lease.url;openLink.target='_blank';openLink.rel='noopener';openLink.innerHTML=cIcon('document')+'<span>Open PDF</span>'+cIcon('arrow');
   openLink.addEventListener('click',event=>{
    event.preventDefault();let reader=null;try{reader=window.open(lease.url,'_blank');if(reader)reader.opener=null;}catch(_){}
    if(reader)releaseNative(lease,reader);
    ui.$('#ticketStatus').textContent=reader?'PDF opened in the reader.':'Reader unavailable. Save the file to open it.';
   });body.append(openLink);
  }else{
   const image=document.createElement('img');image.className='ticket-image';image.alt=record.name;image.src=lease.url;
   image.onerror=()=>ui.fail('This image could not be displayed. You can still save the file.');body.append(image);
  }
  const actions=document.createElement('div');actions.className='ticket-preview-actions';
  const save=document.createElement('a');save.href=lease.url;save.download=record.name;save.className='ticket-save';save.innerHTML=svg('download')+'<span>Save file</span>';
  const remove=document.createElement('button');remove.type='button';remove.className='ticket-delete';remove.setAttribute('aria-label','Delete '+record.name);remove.innerHTML=svg('trash');
  remove.onclick=async()=>{if(!confirm('Delete “'+record.name+'” from this device?'))return;remove.disabled=true;try{await TripTickets.remove(record.id);ui.close();toast('Ticket deleted');}catch(error){remove.disabled=false;ui.fail(error.message);}};
  actions.append(save,remove);body.append(actions);ui.$('#ticketStatus').textContent=kind(record)+' · '+size(record.size)+' · On this device';
  ui.closed.then(releaseSheet);
 }
 function list(app,trip,dayIndex,stopIndex){
  const isStop=!!trip,ui=shell(app,isStop?'Tickets':'Saved tickets',isStop);let request=0,adding=false,rendered=false,lastSignature='',listTurn=0,listMotions=[];
  const rawStop=()=>app.store.trips[trip?.id]?.days?.[dayIndex]?.timeline?.[stopIndex];
  const currentStop=rawStop();let originalId=currentStop?._visitId;
  // A file picker can remain open while other data changes. Resolve the same
  // occurrence again, not whichever stop later occupies the old array index.
  const target=()=>tripTicketLocate(app,trip?.id,currentStop,originalId);
  ui.$('#ticketContext').textContent=isStop?(currentStop?.label||'Stop'):'On this device';
  const draw=items=>{
   if(!ui.isCurrent())return;
   const pane=ui.$('#ticketBody'),signature=JSON.stringify(items.map(item=>[item.id,item.name,item.type,item.size,isStop?'':context(app,item).text]));
   if(rendered&&signature===lastSignature)return;
   const canMove=rendered&&!AppMotion.reduced(),before=new Map([...pane.querySelectorAll('[data-ticket-id]')].map(node=>[node.dataset.ticketId,node.getBoundingClientRect()]));
   const focus=document.activeElement,focusedId=focus?.closest('[data-ticket-id]')?.dataset.ticketId,focusedDelete=focus?.hasAttribute('data-ticket-delete');
   const motionTurn=++listTurn;listMotions.forEach(motion=>motion.cancel());listMotions=[];pane.style.removeProperty('overflow');
   const commit=()=>{
    pane.innerHTML=items.length?'<ul class="ticket-list">'+items.map(record=>{const place=context(app,record);return '<li class="ticket-row" data-ticket-id="'+esc(record.id)+'"><button type="button" class="ticket-open" data-ticket-open="'+esc(record.id)+'">'+cIcon('document')+'<span><strong>'+esc(record.name)+'</strong><small>'+esc([kind(record),size(record.size)].join(' · '))+'</small>'+(!isStop?'<small class="ticket-location'+(!place.linked?' ticket-unlinked':'')+'">'+esc(place.text)+'</small>':'')+'</span></button><button type="button" class="ticket-row-delete" data-ticket-delete="'+esc(record.id)+'" aria-label="Delete '+esc(record.name)+'">'+svg('trash')+'</button></li>';}).join('')+'</ul>':'<p class="ticket-empty">No tickets saved.</p>';
    pane.querySelectorAll('[data-ticket-open]').forEach(button=>button.onclick=()=>open(app,items.find(item=>item.id===button.dataset.ticketOpen),()=>{const place=isStop?target():null;if(isStop&&place)app.openStopTickets(app.store.get(trip.id),place.day,place.index);else app.openSavedTickets();}));
    pane.querySelectorAll('[data-ticket-delete]').forEach(button=>button.onclick=async()=>{const item=items.find(record=>record.id===button.dataset.ticketDelete);if(!item||!confirm('Delete “'+item.name+'” from this device?'))return;button.disabled=true;try{await TripTickets.remove(item.id);if(ui.isCurrent())ui.$('#ticketStatus').textContent='Ticket deleted';}catch(error){button.disabled=false;ui.fail(error.message);}});
    if(focusedId&&pane.contains(focus)===false&&ui.isCurrent()){
     const selector=focusedDelete?'[data-ticket-delete]':'[data-ticket-open]';
     const row=[...pane.querySelectorAll('[data-ticket-id]')].find(node=>node.dataset.ticketId===focusedId);
     const next=row?.querySelector(selector)||pane.querySelector(selector)||ui.$('#ticketAdd')||ui.$('#ticketClose');ui.focus?.(next);
    }
   };
   commit();
   // Hold this manager's list viewport steady while files are added/removed.
   // Additional rows scroll inside it; the anchored shell never jumps upward.
   if(!rendered){const minimum=parseFloat(getComputedStyle(document.documentElement).fontSize)*12;pane.style.setProperty('--ticket-list-height',Math.max(minimum,pane.scrollHeight)+'px');}
   lastSignature=signature;rendered=true;
   if(canMove){
    pane.querySelectorAll('[data-ticket-id]').forEach(node=>{const next=node.getBoundingClientRect(),old=before.get(node.dataset.ticketId),x=old?old.left-next.left:0,y=old?old.top-next.top:next.height;if(!node.animate||Math.abs(x)<.5&&Math.abs(y)<.5)return;const motion=node.animate([{transform:'translate('+x+'px,'+y+'px)'},{transform:'translate(0,0)'}],{duration:AppMotion.duration,easing:AppMotion.easing});listMotions.push(motion);});
    if(listMotions.length){pane.style.overflow='hidden';Promise.all(listMotions.map(motion=>motion.finished.catch(()=>{}))).then(()=>{if(motionTurn===listTurn){pane.style.removeProperty('overflow');listMotions=[];}});}
   }
  };
  const refresh=async()=>{
   const token=++request;
   try{
    const resolved=isStop?target():null;
    const items=isStop?(resolved?.stop?._visitId?await TripTickets.list({tripId:trip.id,stopId:resolved.stop._visitId}):[]):await TripTickets.list({});
    if(token===request&&ui.isCurrent())draw(items);
   }catch(error){if(token===request)ui.fail(error.message);}
  };
  if(isStop){
   const input=document.createElement('input');input.type='file';input.accept=accepted;input.hidden=true;input.id='ticketFile';ui.sheet.append(input);
   ui.$('#ticketAdd').onclick=()=>{if(!adding)input.click();};
   input.onchange=async()=>{
    const file=input.files?.[0];if(!file)return;const resolved=target();
    if(!resolved){ui.fail('This stop changed or was removed. Reopen its tickets to add a file.');input.value='';return;}
    adding=true;ui.clearError();ui.$('#ticketAdd').disabled=true;ui.$('#ticketStatus').textContent='Saving ticket…';
    try{const saved=await TripTickets.add(app,trip.id,resolved.day,resolved.index,file);originalId=saved.stopId;if(ui.isCurrent()){ui.$('#ticketStatus').textContent='Ticket saved';await refresh();}}
    catch(error){ui.fail(error.message||'Could not save this ticket.');if(ui.isCurrent())ui.$('#ticketStatus').textContent='';}
    finally{adding=false;input.value='';if(ui.isCurrent())ui.$('#ticketAdd').disabled=false;}
   };
   const limits=document.createElement('p');limits.className='ticket-limits';limits.textContent='On this device · PDF or image · 10 MiB per file, 50 MiB total';ui.$('.ticket-manager').append(limits);
  }
  window.addEventListener('trip-tickets-changed',refresh);ui.closed.then(()=>{request++;listTurn++;listMotions.forEach(motion=>motion.cancel());window.removeEventListener('trip-tickets-changed',refresh);});refresh();return ui;
 }
 return Object.freeze({open,list,installTicketLifecycle});
})();
function app_openStopTickets(trip,dayIndex,stopIndex){return TicketUI.list(this,trip,dayIndex,stopIndex);};
function app_openSavedTickets(){return TicketUI.list(this);};
function app_openTicketFile(record){return TicketUI.open(this,record);};

// Imported IDs may be duplicated. Keep the exact selected occurrence while it
// exists; use a stable ID after rerenders only when it resolves uniquely.
function tripTicketLocate(app,tripId,originalStop,stopId){
 const trip=app.store.trips[tripId];if(!trip)return null;const matches=[];
 for(let day=0;day<(trip.days||[]).length;day++)for(let index=0;index<(trip.days[day].timeline||[]).length;index++){
  const stop=trip.days[day].timeline[index],location={day,index,stop};
  if(originalStop&&stop===originalStop)return location;
  if(stopId&&stop._visitId===stopId)matches.push(location);
 }
 return matches.length===1?matches[0]:null;
}
function tripTicketClip(){return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 13 6.8-6.8a3 3 0 0 1 4.2 4.2L10.1 19.3a5 5 0 0 1-7.1-7.1l9.5-9.5"/><path d="m5.9 15.1 8.9-8.9"/></svg>';}
function app_unmountTripTickets(view){view?._ticketDispose?.();if(view)view._ticketDispose=null;};
function app_renderStopTicket(tripId,stop,index){
 const records=this._tripTicketRecords?.get(tripId)||[],files=stop?._visitId?records.filter(record=>record.stopId===stop._visitId):[];
 const label=(files.length===1?'Open ticket':'Open '+files.length+' tickets')+' for '+(stop?.label||'stop');
 return '<button type="button" class="stop-ticket-button" data-stop-tickets="'+index+'" aria-label="'+esc(label)+'"'+(files.length?'':' hidden')+'>'+tripTicketClip()+'<span>'+files.length+'</span></button>';
};
function app_mountTripTickets(view){
 this.unmountTripTickets(view);const app=this,tripId=view.trip?.id;if(!tripId)return;
 app._tripTicketRecords=app._tripTicketRecords||new Map();
 const cached=app._tripTicketRecords.get(tripId);let disposed=false,turn=0,hydrated=Array.isArray(cached);
 const alive=()=>!disposed&&view.el?.isConnected&&app.router.current===view;
 const draw=(records,initial=false)=>{
  const trip=app.store.get(tripId),day=trip?.days?.[view.idx];
  const updates=[...view.el.querySelectorAll('[data-stop-tickets]')].map(button=>{const index=Number(button.dataset.stopTickets),stop=Number.isInteger(index)?day?.timeline?.[index]:null,files=stop?._visitId?records.filter(record=>record.stopId===stop._visitId):[];return {button,index,stop,files};});
  const layoutChanges=updates.some(({button,files})=>button.hidden!==!files.length);
  const canMove=!initial&&hydrated&&layoutChanges&&typeof tripEditorMotionNodes==='function'&&!AppMotion.reduced()&&!AppMotion.isFading(view.el)&&!AppMotion.isFading(document.getElementById('outlet'));
  const before=canMove?new Map(tripEditorMotionNodes(view.el).map(({node})=>[node,node.getBoundingClientRect()])):null;
  const focused=document.activeElement,focusedRow=focused?.closest?.('[data-stop-key]');
  if(canMove){view._editorMotionDriver=null;view._editorMotion?.forEach(motion=>motion.cancel());view._editorMotion=[];}
  updates.forEach(({button,index,stop,files})=>{
   button.hidden=!files.length;button.classList.add('stop-ticket-button');
   button.innerHTML=tripTicketClip()+'<span>'+files.length+'</span>';
   button.setAttribute('aria-label',(files.length===1?'Open ticket':'Open '+files.length+' tickets')+' for '+(stop?.label||'stop'));
   button.onclick=()=>{if(files.length===1)app.openTicketFile(files[0]);else if(files.length)app.openStopTickets(trip,view.idx,index);};
  });
  if(canMove){
   tripEditorMotionNodes(view.el).forEach(({node})=>{const old=before.get(node);if(!old||!node.animate)return;const next=node.getBoundingClientRect(),x=old.left-next.left,y=old.top-next.top;if(Math.abs(x)<.5&&Math.abs(y)<.5)return;const motion=node.animate([{transform:'translate('+x+'px,'+y+'px)'},{transform:'translate(0,0)'}],{duration:AppMotion.duration,easing:AppMotion.easing});motion.pause();motion.currentTime=0;view._editorMotion.push(motion);});
   if(view._editorMotion.length)view._editorMotionDriver={animations:view._editorMotion,startedAt:performance.now()};
  }
  view.layoutTimeline?.();hydrated=true;
  if(focused?.matches?.('[data-stop-tickets]')&&focused.hidden&&focusedRow?.isConnected)focusedRow.querySelector('.stop-title')?.focus({preventScroll:true});
 };
 const refresh=async()=>{
  const token=++turn;let records;
  try{records=await TripTickets.list({tripId});}catch(_){return;}
  if(!alive()||token!==turn)return;app._tripTicketRecords.set(tripId,records);
  // Ticket creation can reconcile a newer trip saved by another app window.
  // Rebind index-based controls to that order before exposing the new badge.
  const raw=app.store.trips[tripId];
  if(raw&&view.trip?.days!==raw.days&&typeof refreshTripEditor==='function'){refreshTripEditor(app,tripId);return;}
  draw(records);
 };
 view._ticketDispose=()=>{disposed=true;turn++;window.removeEventListener('trip-tickets-changed',refresh);};
 window.addEventListener('trip-tickets-changed',refresh);
 if(Array.isArray(cached))draw(cached,true);refresh();
};
function app_addStopTicket(trip,dayIndex,stopIndex){
 const ui=this.openStopTickets(trip,dayIndex,stopIndex);ui.$('#ticketFile')?.click();return ui;
};
function app_attachTicketDetails(ui,trip,dayIndex,stopIndex){
 if(!ui?.sheet||ui.sheet.querySelector('.ticket-detail-controls'))return;
 const app=this,controls=document.createElement('div');controls.className='ticket-detail-controls';
 controls.innerHTML='<button type="button" class="ticket-detail-open">'+tripTicketClip()+'<span>Tickets</span><span class="ticket-detail-count"></span></button><button type="button" class="ticket-detail-add" aria-label="Add ticket">'+cIcon('plus')+'</button>';
 const actions=ui.sheet.querySelector('.sheet-actions');if(actions)actions.before(controls);else ui.sheet.querySelector('.sheet-scroll').append(controls);
 let files=[],turn=0;const originalStop=app.store.trips[trip.id]?.days?.[dayIndex]?.timeline?.[stopIndex],stopId=originalStop?._visitId;
 const locate=()=>tripTicketLocate(app,trip.id,originalStop,stopId);
 const refresh=async()=>{
  const token=++turn;try{
   const target=locate();const records=target?.stop?._visitId?await TripTickets.list({tripId:trip.id,stopId:target.stop._visitId}):[];
   if(token!==turn||!ui.isCurrent())return;files=records;controls.querySelector('.ticket-detail-count').textContent=files.length?String(files.length):'';
  }catch(error){if(ui.isCurrent()){controls.querySelector('.ticket-detail-count').textContent='';controls.title=error.message;}}
 };
 controls.querySelector('.ticket-detail-open').onclick=()=>{const target=locate();if(!target){toast('This stop is no longer available.');return;}if(files.length===1)app.openTicketFile(files[0]);else app.openStopTickets(app.store.get(trip.id),target.day,target.index);};
 controls.querySelector('.ticket-detail-add').onclick=()=>{const target=locate();if(target)app.addStopTicket(app.store.get(trip.id),target.day,target.index);else toast('This stop is no longer available.');};
 window.addEventListener('trip-tickets-changed',refresh);ui.closed.then(()=>{turn++;window.removeEventListener('trip-tickets-changed',refresh);});refresh();
};

export { TicketUI, app_addStopTicket, app_attachTicketDetails, app_mountTripTickets, app_openSavedTickets, app_openStopTickets, app_openTicketFile, app_renderStopTicket, app_unmountTripTickets, tripTicketClip, tripTicketLocate };
