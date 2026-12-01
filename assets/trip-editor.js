import { pairText } from './map-locations.js';
import { updateDerivedDayRoute } from './data.js';
import { isoLocal } from './dates.js';
import { ItineraryModel } from './itinerary-model.js';
import { AppMotion } from './motion.js';
import { optionalStop, placeChoices, placeIconFor, placeIconSVG, stopDisplayLabel, validPlaceIcon } from './place-icons.js';
import { AppData } from './storage-repository.js';
import { cIcon, tripPath } from './trip-presenters.js';
import { Trip } from './trip-store.js';
import { esc, h, toast, uid } from './ui-primitives.js';

/* Small local itinerary edits. Flat timelines and all unedited metadata stay authoritative. */
'use strict';
const TripEditing = {
 clone(value) { return JSON.parse(JSON.stringify(value)); },
 trip(app, id) { const value=app.store.trips[id]; if(!value)throw Error('Trip not found.');return this.clone(value); },
 day(trip, index) { if(!Number.isInteger(index)||!trip.days[index])throw Error('Day not found.');const day=trip.days[index];day.timeline=day.timeline||[];return day; },
 date(value) { const date=new Date(value+'T12:00:00');return /^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(+date)&&isoLocal(date)===value; },
 timeZone(value) { const zone=String(value||'').trim();if(zone)try{new Intl.DateTimeFormat('en',{timeZone:zone}).format();}catch(error){throw Error('Enter a valid time zone, such as Europe/Zurich.');}return zone; },
 bindIncomingTravel(timeline) {
  (timeline||[]).forEach((stop,index)=>{
   if(!Number.isSafeInteger(stop.incomingTravelMinutes)||stop.incomingTravelMinutes<0||Object.hasOwn(stop,'incomingTravelFromStopId'))return;
   const previous=timeline[index-1];if(previous&&!previous._visitId)previous._visitId=uid();
   stop.incomingTravelFromStopId=previous?previous._visitId:'';
  });
 },
 identify(app,id) { const trip=this.trip(app,id),used=new Set();let changed=false;trip.days.forEach(day=>(day.timeline||[]).forEach(stop=>{if(!stop._visitId||used.has(stop._visitId)){stop._visitId=uid();changed=true;}used.add(stop._visitId);}));if(changed)app.store.update(id,trip); },
 saveStop(app,id,di,si,fields) {
  const trip=this.trip(app,id),day=this.day(trip,di),before=day.timeline.slice();
  if(si!=null&&(!Number.isInteger(si)||!day.timeline[si]))throw Error('Stop not found.');
  const label=String(fields.label||'').trim();if(!label)throw Error('Enter a stop name.');
  if(si==null)this.bindIncomingTravel(day.timeline);
  const stop={...(si==null?{}:day.timeline[si]),label,time:String(fields.time||'').trim()};
  for(const key of ['area','subarea','placeQuery','directionsUrl','note'])if(Object.hasOwn(fields,key)){const value=String(fields[key]||'').trim();if(value)stop[key]=value;else if((key==='area'||key==='subarea')&&Object.hasOwn(stop,key))stop[key]='';else delete stop[key];}
  if(Object.hasOwn(fields,'placeIcon')){
   if(fields.placeIcon==null||fields.placeIcon==='')delete stop.placeIcon;
   else if(validPlaceIcon(fields.placeIcon))stop.placeIcon=fields.placeIcon;
   else throw Error('Choose a valid place icon.');
  }
  if(typeof fields.optional==='boolean'){
   // Once edited, represent legacy "(optional)" titles with the real flag.
   stop.label=stopDisplayLabel(stop);
   if(fields.optional)stop.optional=true;else delete stop.optional;
  }
  if(Object.hasOwn(fields,'mapCoordinates')){
   const text=String(fields.mapCoordinates??'').trim(),point=pairText(text);
   if(text&&!point)throw Error('Enter latitude and longitude separated by a comma.');
   if(point)[stop.lat,stop.lon]=point;
   else{delete stop.lat;delete stop.lon;}
  }
  if(stop.directionsUrl&&!/^https?:\/\//i.test(stop.directionsUrl))throw Error('Use an http or https directions link.');
  if(Object.hasOwn(fields,'timeZone')){const zone=this.timeZone(fields.timeZone);if(zone)stop.timeZone=zone;else delete stop.timeZone;}
  if(Object.hasOwn(fields,'incomingTravelMinutes')){
   const raw=String(fields.incomingTravelMinutes??'').trim();
   if(!raw){delete stop.incomingTravelMinutes;delete stop.incomingTravelFromStopId;}
   else{
    const minutes=Number(raw),previous=day.timeline[(si==null?day.timeline.length:si)-1];
    if(!/^\d+$/.test(raw)||!Number.isSafeInteger(minutes))throw Error('Enter travel time in whole minutes.');
    if(!previous)throw Error('Travel time needs a previous stop.');
    if(!previous._visitId)previous._visitId=uid();stop.incomingTravelMinutes=minutes;stop.incomingTravelFromStopId=previous._visitId;
   }
  }
  if(!stop._visitId)stop._visitId=uid();
  if(si==null)day.timeline.push(stop);else day.timeline[si]=stop;
  app.refreshDayRoute(day,before);app.store.update(id,trip);return stop._visitId;
 },
 move(app,id,fromDay,fromIndex,toDay,beforeIndex,fields={}) {
  const trip=this.trip(app,id),source=this.day(trip,fromDay),target=this.day(trip,toDay);
  if(!Number.isInteger(fromIndex)||!source.timeline[fromIndex])throw Error('Stop not found.');
  if(!Number.isInteger(beforeIndex)||beforeIndex<0||beforeIndex>target.timeline.length)throw Error('Choose a position.');
  this.bindIncomingTravel(source.timeline);if(source!==target)this.bindIncomingTravel(target.timeline);
  const sourceBefore=source.timeline.slice(),targetBefore=target.timeline.slice(),stop=source.timeline[fromIndex];
  for(const key of ['area','subarea'])if(Object.hasOwn(fields,key)){const value=String(fields[key]||'').trim();if(value)stop[key]=value;else if(Object.hasOwn(stop,key))stop[key]='';else delete stop[key];}
  if(!stop._visitId)stop._visitId=uid();
  source.timeline.splice(fromIndex,1);const destination=fromDay===toDay&&beforeIndex>fromIndex?beforeIndex-1:beforeIndex;target.timeline.splice(destination,0,stop);
  app.refreshDayRoute(source,sourceBefore);if(fromDay!==toDay)app.refreshDayRoute(target,targetBefore);
  app.store.update(id,trip);return stop._visitId;
 },
 groupRange(app,id,di,fromIndex,throughIndex,fields={}) {
  const trip=this.trip(app,id),day=this.day(trip,di);
  if(!Number.isInteger(fromIndex)||!Number.isInteger(throughIndex)||fromIndex<0||throughIndex<fromIndex||throughIndex>=day.timeline.length)throw Error('Choose a valid range of stops.');
  const remove=fields.remove===true,area=typeof fields.area==='string'?fields.area.trim():'';
  if(!remove&&!area)throw Error('Enter a main area.');
  const subarea=typeof fields.subarea==='string'?fields.subarea.trim():'';
  for(let i=fromIndex;i<=throughIndex;i++){
   // Grouping only annotates the selected occurrences; it never rebuilds their
   // links, IDs or route, and a blank optional subarea keeps existing detail.
   day.timeline[i].area=remove?'':area;
   if(remove||subarea)day.timeline[i].subarea=remove?'':subarea;
  }
  app.store.update(id,trip);return throughIndex-fromIndex+1;
 },
 saveDay(app,id,index,fields) {
  const trip=this.trip(app,id),editing=index!=null;
  if(editing)this.day(trip,index);
  const originalDates=trip.days.map((day,i)=>day.date||isoLocal(new Trip(trip).dayDate(i)));
  const title=String(fields.title||'').trim(),date=String(fields.date||'');
  if(!title)throw Error('Enter a day name.');if(!this.date(date))throw Error('Choose a valid date.');
  trip.days=trip.days.map((day,i)=>({...day,date:originalDates[i]}));
  const day={...(editing?trip.days[index]:{timeline:[],tags:[]}),title,date};
  if(Object.hasOwn(fields,'timeZone')){const zone=this.timeZone(fields.timeZone);if(zone)day.timeZone=zone;else delete day.timeZone;}
  if(editing)trip.days[index]=day;else trip.days.push(day);
  // Adding a date outside the original trip extends the range, never discards days.
  trip.startDate=trip.startDate<date?trip.startDate:date;trip.endDate=trip.endDate>date?trip.endDate:date;
  app.store.update(id,trip);return editing?index:trip.days.length-1;
 }
};
/* Bind old implicit edges only while an edit is already being staged. Deleting
   a predecessor then leaves its saved estimate intact but inapplicable. */
function app_refreshDayRoute(day,previousTimeline){
 if(Array.isArray(previousTimeline)&&(day.timeline.length!==previousTimeline.length||previousTimeline.some((stop,index)=>day.timeline.includes(stop)&&day.timeline[index]!==stop)))TripEditing.bindIncomingTravel(previousTimeline);
 return updateDerivedDayRoute(day,previousTimeline);
};
function tripEditorIcon(name){const paths={up:'<path d="m6 15 6-6 6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',edit:'<path d="m4 16-1 5 5-1L21 7l-4-4L4 16ZM14 6l4 4"/>',move:'<path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4"/>'};return paths[name]?'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>':cIcon(name);}
function tripEditorHeader(title,save='Save'){return '<header class="trip-edit-header"><button type="button" id="teCancel" aria-label="Cancel">'+cIcon('close')+'</button><h2>'+esc(title)+'</h2><button type="submit" id="teSave">'+esc(save)+'</button></header><p class="trip-edit-error" id="teError" role="alert" hidden></p>';}
function tripEditorField(id,label,value='',attributes=''){return '<label class="trip-edit-field" for="'+id+'"><span>'+esc(label)+'</span><input id="'+id+'" value="'+esc(value)+'" '+attributes+'></label>';}
function tripEditorSetup(app,html){const ui=app.sheet(html);ui.sheet.classList.add('trip-edit-sheet');ui.$('#teCancel').onclick=()=>ui.requestClose();ui.fail=message=>{const node=ui.$('#teError');node.hidden=false;node.textContent=message;};if(ui.focus)ui.focus('#teCancel');return ui;}
function tripEditorDisclosure(ui){
 const details=ui.sheet.querySelector('.trip-edit-more');if(!details)return;const summary=details.querySelector('summary');let motion=null,target=details.open;
 summary.onclick=event=>{event.preventDefault();const from=details.getBoundingClientRect().height;target=!target;motion?.cancel();details.style.height='';details.style.overflow='';details.open=true;const to=target?details.getBoundingClientRect().height:summary.getBoundingClientRect().height;if(AppMotion.reduced()||!details.animate){details.open=target;return;}details.style.overflow='hidden';const current=details.animate([{height:from+'px'},{height:to+'px'}],{duration:AppMotion.duration,easing:AppMotion.easing});motion=current;current.finished.then(()=>{if(motion!==current)return;details.open=target;details.style.height='';details.style.overflow='';motion=null;}).catch(()=>{});};
}
function tripEditorAreas(trip){return [...new Set(trip.days.flatMap(day=>typeof ItineraryModel!=='undefined'?ItineraryModel.projectDay(day,trip).map(place=>place.area):(day.timeline||[]).map(stop=>typeof stop.area==='string'?stop.area:'')).filter(Boolean))];}
function tripEditorAreaFields(trip,stop){return tripEditorField('sfArea','Main area',stop.area||'','list="tripAreaNames" autocomplete="off" placeholder="Optional"')+'<datalist id="tripAreaNames">'+tripEditorAreas(trip).map(value=>'<option value="'+esc(value)+'"></option>').join('')+'</datalist>'+tripEditorField('sfSubarea','Subarea',stop.subarea||'','autocomplete="off" placeholder="Optional"');}
function tripEditorTravelFields(trip,day,index,stop){
 return (index>0?tripEditorField('sfTravel','Travel (minutes)',stop.incomingTravelMinutes??'','inputmode="numeric" pattern="[0-9]*" placeholder="From previous stop"'):'')+tripEditorField('sfZone','Time zone',stop.timeZone||'','autocomplete="off" placeholder="'+esc(day.timeZone||trip.timeZone||'Optional')+'"');
}
function tripEditorView(app,id){const view=app.router&&app.router.current;return view?.itineraryEditor===true&&view.trip?.id===id?view:null;}
/* Touch may leave focus on the body; an icon may belong to a button without an
   ID. Capture the real control, then resolve its occurrence after refreshing. */
function tripEditorFocusControl(root,node){
 const control=node?.closest?.('button,a[href],input,select,textarea,summary,[tabindex]');
 return control&&root.contains(control)&&control.isConnected&&typeof control.focus==='function'&&!control.matches(':disabled')&&!control.closest('[inert],[hidden]')&&control.getClientRects().length?control:null;
}
function tripEditorCaptureFocus(root){
 const control=tripEditorFocusControl(root,document.activeElement);if(!control)return null;
 const row=control.closest('[data-stop-key]');
 const selector=control.hasAttribute('data-visit')?'[data-visit]':control.hasAttribute('data-stop-title')?'[data-stop-title]':control.dataset.editorAction?'[data-editor-action="'+CSS.escape(control.dataset.editorAction)+'"]':null;
 return {control,id:control.id,row,key:row?.dataset.stopKey,selector};
}
function tripEditorRestoreFocus(root,focus,focusKey){
 if(!focus)return;
 const row=focus.row?(focusKey?[...root.querySelectorAll('[data-stop-key]')].find(node=>node.dataset.stopKey===focusKey):root.contains(focus.row)?focus.row:[...root.querySelectorAll('[data-stop-key]')].find(node=>node.dataset.stopKey===focus.key)):null;
 let target=row&&focus.selector?row.querySelector(focus.selector):null;
 if(!target&&focus.id)target=root.querySelector('#'+CSS.escape(focus.id));
 if(!target&&root.contains(focus.control))target=focus.control;
 target=tripEditorFocusControl(root,target);
 // A boundary move may disable its arrow. Keep focus on that occurrence,
 // never on an opposite move button or a neighbouring stop after reordering.
 if(!target&&row)target=tripEditorFocusControl(root,row.querySelector('.stop-title'));
 if(target&&target!==document.activeElement)target.focus({preventScroll:true});
}
function tripEditorMotionNodes(root){
 const occurrences=new Map();
 return [...root.querySelectorAll('[data-stop-key],.itinerary-area-title,.itinerary-subarea-title,.itinerary-leg')].map(node=>{
  if(node.dataset.stopKey)return {node,key:'stop:'+node.dataset.stopKey};
  const subarea=node.matches('.itinerary-subarea-title'),parent=subarea?node.closest('.itinerary-area')?.querySelector('.itinerary-area-title')?.textContent||'':'';
  const name=JSON.stringify([node.matches('.itinerary-leg')?'leg':subarea?'subarea':'area',parent.trim().replace(/\s+/g,' '),node.textContent.trim().replace(/\s+/g,' ')]),occurrence=occurrences.get(name)||0;
  occurrences.set(name,occurrence+1);return {node,key:name+':'+occurrence};
 });
}
/* Measure visual positions before interrupting an animation, then continue from
   those positions. Rows and their headings move together; mode changes fade. */
function refreshTripEditor(app,id,focusKey,{modeChange=false}={}){
 const view=tripEditorView(app,id);if(!view){app.router.resolve({instant:true,keepScroll:true});return;}
 const focus=tripEditorCaptureFocus(view.el);
 const commit=()=>{
  view._editorMotionDriver=null;view._editorMotion?.forEach(animation=>animation.cancel());view._editorMotion=[];
  if(view.refresh)view.refresh({animate:false,preserveScroll:true});else{const y=scrollY;view.trip=app.store.get(id);view.el.innerHTML=view.render();view.mount();window.scrollTo({top:y,behavior:'instant'});}
 };
 const restoreFocus=()=>{if(!app._activeSheet)tripEditorRestoreFocus(view.el,focus,focusKey);};
 if(modeChange){AppMotion.fadeSwap(view.el,()=>{commit();restoreFocus();});return;}
 const beforeNodes=tripEditorMotionNodes(view.el),beforeByNode=new Map(beforeNodes.map(({node})=>[node,node.getBoundingClientRect()])),before=new Map(beforeNodes.map(({node,key})=>[key,beforeByNode.get(node)]));
 commit();
 if(!AppMotion.reduced()){
  tripEditorMotionNodes(view.el).forEach(({node,key})=>{const old=beforeByNode.get(node)||before.get(key);if(!old)return;const next=node.getBoundingClientRect(),x=old.left-next.left,y=old.top-next.top;if((Math.abs(x)>0.5||Math.abs(y)>0.5)&&node.animate){const motion=node.animate([{transform:'translate('+x+'px,'+y+'px)'},{transform:'translate(0,0)'}],{duration:AppMotion.duration,easing:AppMotion.easing});view._editorMotion.push(motion);}});
 }
 if(view._editorMotion.length&&view.layoutTimeline){
  view._editorMotion.forEach(motion=>{motion.pause();motion.currentTime=0;});
  view._editorMotionDriver={animations:view._editorMotion,startedAt:performance.now()};
  view.layoutTimeline();
 }
 restoreFocus();
}
function stopAppearanceFields(stop){
 const selected=validPlaceIcon(stop.placeIcon)?stop.placeIcon:'';
 return '<label class="trip-edit-field" for="sfIcon"><span>Place icon</span><span class="stop-icon-field"><span id="sfIconPreview">'+placeIconSVG(placeIconFor(stop))+'</span><select id="sfIcon"><option value="">Automatic</option>'+placeChoices.map(({id,label})=>'<option value="'+id+'"'+(id===selected?' selected':'')+'>'+label+'</option>').join('')+'</select></span></label>'+
  '<label class="trip-edit-field stop-optional-field" for="sfOptional"><span>Optional stop</span><input id="sfOptional" type="checkbox"'+(optionalStop(stop)?' checked':'')+'></label>';
}
function app_openStopForm(trip,di,si,onDone,options={}){
 const raw=this.store.trips[trip.id],day=raw?.days[di];if(!day){toast('Day not found.');return;}
 const editing=si!=null,stop=editing?day.timeline[si]:{};if(!stop){toast('Stop not found.');return;}
 const savedPin=stop.lat!=null&&stop.lon!=null?String(stop.lat)+', '+String(stop.lon):'';
 const ui=tripEditorSetup(this,'<form id="stopEditForm" novalidate>'+tripEditorHeader(editing?'Edit stop':'Add stop')+tripEditorField('sfLabel','Name',editing?stopDisplayLabel(stop):'','autocomplete="off" required')+tripEditorField('sfTime','Time',stop.time||'','autocomplete="off" placeholder="Optional"')+stopAppearanceFields(stop)+tripEditorAreaFields(raw,stop)+'<details class="trip-edit-more"'+(options.showPlace?' open':'')+'><summary>Place, travel & notes '+cIcon('down')+'</summary>'+tripEditorTravelFields(raw,day,si==null?day.timeline.length:si,stop)+tripEditorField('sfPlace','Place or address',stop.placeQuery||'','autocomplete="off" placeholder="Optional"')+tripEditorField('sfCoordinates','Map coordinates',savedPin,'autocomplete="off" autocapitalize="off" placeholder="Latitude, longitude"')+tripEditorField('sfDirections','Directions link',stop.directionsUrl||'','type="url" autocomplete="off" autocapitalize="off" placeholder="https://…"')+'<label class="trip-edit-field" for="sfNote"><span>Notes</span><textarea id="sfNote" rows="3" placeholder="Optional">'+esc(stop.note||'')+'</textarea></label></details>'+(editing?'<button type="button" class="trip-edit-delete" id="sfDelete">Delete stop</button>':'')+'</form>');
 tripEditorDisclosure(ui);
 const icon=ui.$('#sfIcon'),name=ui.$('#sfLabel'),place=ui.$('#sfPlace');
 let iconEdited=false;
 const preview=()=>{ui.$('#sfIconPreview').innerHTML=placeIconSVG(placeIconFor({...stop,label:name.value,placeQuery:place.value,placeIcon:icon.value}));};
 icon.addEventListener('change',()=>{iconEdited=true;preview();});
 name.addEventListener('input',preview);place.addEventListener('input',preview);
 const travel=ui.$('#sfTravel');let travelEdited=false,zoneEdited=false,pinEdited=false;ui.$('#sfCoordinates').addEventListener('input',()=>{pinEdited=true;});travel?.addEventListener('input',()=>{travelEdited=true;});ui.$('#sfZone').addEventListener('input',()=>{zoneEdited=true;});
 ui.$('#stopEditForm').onsubmit=event=>{event.preventDefault();return AppData.writeModal(ui,()=>{try{TripEditing.saveStop(this,trip.id,di,si,{label:name.value,optional:ui.$('#sfOptional').checked,...(iconEdited||icon.value?{placeIcon:icon.value}:{}),time:ui.$('#sfTime').value,area:ui.$('#sfArea').value,subarea:ui.$('#sfSubarea').value,placeQuery:ui.$('#sfPlace').value,directionsUrl:ui.$('#sfDirections').value,note:ui.$('#sfNote').value,...(pinEdited?{mapCoordinates:ui.$('#sfCoordinates').value}:{}),...(zoneEdited?{timeZone:ui.$('#sfZone').value}:{}),...(travel&&(travelEdited||(si==null&&travel.value.trim()))?{incomingTravelMinutes:travel.value}:{})});ui.close();if(tripEditorView(this,trip.id))refreshTripEditor(this,trip.id);else if(onDone)onDone();toast(editing?'Stop saved':'Stop added');}catch(error){ui.fail(error.message);}});};
 const del=ui.$('#sfDelete');if(del)del.onclick=()=>{if(!confirm('Delete “'+(stop.label||'this stop')+'”?'))return;return AppData.writeModal(ui,()=>{try{this.deleteStop(trip.id,di,si);ui.close();if(tripEditorView(this,trip.id))refreshTripEditor(this,trip.id);else if(onDone)onDone();toast('Stop deleted');}catch(error){ui.fail(error.message);}});};
 return ui;
};
function app_openMoveStop(trip,di,si){
 const raw=this.store.trips[trip.id],stop=raw.days[di].timeline[si];
 const ui=tripEditorSetup(this,'<form id="moveStopForm" novalidate>'+tripEditorHeader('Move stop','Move')+'<p class="trip-edit-subtitle">'+esc(stop.label)+'</p><label class="trip-edit-field" for="moveDay"><span>Day</span><select id="moveDay">'+raw.days.map((day,i)=>'<option value="'+i+'"'+(i===di?' selected':'')+'>Day '+(i+1)+' · '+esc(day.title)+'</option>').join('')+'</select></label><label class="trip-edit-field" for="moveBefore"><span>Position</span><select id="moveBefore"></select></label>'+tripEditorAreaFields(raw,stop)+'</form>');
 const fill=()=>{const target=+ui.$('#moveDay').value,stops=raw.days[target].timeline||[];ui.$('#moveBefore').innerHTML=stops.map((s,i)=>target===di&&i===si?'':'<option value="'+i+'">Before '+esc(s.label||'Stop')+'</option>').join('')+'<option value="'+stops.length+'">End of day</option>';ui.$('#moveBefore').value=String(target===di?si+1:stops.length);};fill();ui.$('#moveDay').onchange=fill;
 ui.$('#moveStopForm').onsubmit=event=>{event.preventDefault();return AppData.writeModal(ui,()=>{try{TripEditing.move(this,trip.id,di,si,+ui.$('#moveDay').value,+ui.$('#moveBefore').value,{area:ui.$('#sfArea').value,subarea:ui.$('#sfSubarea').value});ui.close();refreshTripEditor(this,trip.id);toast('Stop moved');}catch(error){ui.fail(error.message);}});};return ui;
};
function app_openGroupStops(trip,di){
 const raw=this.store.trips[trip.id],day=raw?.days[di],stops=day?.timeline||[];
 if(!stops.length){toast('Add a stop first.');return;}
 const originalTimeline=JSON.stringify(stops);
 const option=(stop,i)=>'<option value="'+i+'">'+esc((i+1)+'. '+(stop.time?stop.time+' · ':'')+(stop.label||'Stop'))+'</option>';
 const ui=tripEditorSetup(this,'<form id="groupStopsForm" novalidate>'+tripEditorHeader('Group stops')+'<label class="trip-edit-field trip-group-range" for="groupFrom"><span>From</span><select id="groupFrom">'+stops.map(option).join('')+'</select></label><label class="trip-edit-field trip-group-range" for="groupThrough"><span>Through</span><select id="groupThrough"></select></label>'+tripEditorField('groupArea','Main area','','list="groupAreaNames" autocomplete="off" placeholder="Area name" required')+'<datalist id="groupAreaNames">'+tripEditorAreas(raw).map(value=>'<option value="'+esc(value)+'"></option>').join('')+'</datalist>'+tripEditorField('groupSubarea','Subarea','','autocomplete="off" placeholder="Keep existing"')+'<button type="button" class="trip-edit-delete" id="removeStopGrouping">Remove grouping</button></form>');
 const fillThrough=()=>{const from=+ui.$('#groupFrom').value,previous=ui.$('#groupThrough').value;ui.$('#groupThrough').innerHTML=stops.map((stop,i)=>i<from?'':option(stop,i)).join('');ui.$('#groupThrough').value=String(previous!==''&&+previous>=from?+previous:from);};fillThrough();
 ui.$('#groupFrom').onchange=fillThrough;
 const apply=remove=>AppData.writeModal(ui,()=>{try{if(JSON.stringify(this.store.trips[trip.id]?.days[di]?.timeline||[])!==originalTimeline)throw Error('This day changed. Reopen grouping to choose the stops.');TripEditing.groupRange(this,trip.id,di,+ui.$('#groupFrom').value,+ui.$('#groupThrough').value,{area:ui.$('#groupArea').value,subarea:ui.$('#groupSubarea').value,remove});ui.close();refreshTripEditor(this,trip.id);}catch(error){ui.fail(error.message);}});
 ui.$('#groupStopsForm').onsubmit=event=>{event.preventDefault();apply(false);};
 ui.$('#removeStopGrouping').onclick=()=>apply(true);
 return ui;
};
function app_openDayForm(trip,index,onDone){
 const raw=this.store.trips[trip.id],editing=index!=null,day=editing?raw.days[index]:null;
 let nextDate;if(editing)nextDate=isoLocal(trip.dayDate(index));else{const date=raw.days.length?trip.dayDate(raw.days.length-1):trip.start;if(raw.days.length)date.setDate(date.getDate()+1);nextDate=isoLocal(date);}
 const ui=tripEditorSetup(this,'<form id="dayEditForm" novalidate>'+tripEditorHeader(editing?'Edit day':'Add day')+tripEditorField('dfTitle','Name',day?.title||'','autocomplete="off" required')+tripEditorField('dfDate','Date',nextDate,'type="date" required')+tripEditorField('dfZone','Time zone',day?.timeZone||'','autocomplete="off" placeholder="'+esc(raw.timeZone||'Optional')+'"')+(editing?'<button type="button" class="trip-edit-delete" id="dfDelete">Delete day</button>':'')+'</form>');
 let zoneEdited=false;ui.$('#dfZone').addEventListener('input',()=>{zoneEdited=true;});
 ui.$('#dayEditForm').onsubmit=event=>{event.preventDefault();return AppData.writeModal(ui,()=>{try{const target=TripEditing.saveDay(this,trip.id,index,{title:ui.$('#dfTitle').value,date:ui.$('#dfDate').value,...(zoneEdited?{timeZone:ui.$('#dfZone').value}:{})});ui.close();if(tripEditorView(this,trip.id)){if(editing)refreshTripEditor(this,trip.id);else this.router.go(tripPath(trip.id,'day/'+(target+1)));}else if(onDone)onDone(target);toast(editing?'Day saved':'Day added');}catch(error){ui.fail(error.message);}});};
 const del=ui.$('#dfDelete');if(del)del.onclick=()=>{if(!confirm('Delete “'+day.title+'” and its '+(day.timeline||[]).length+' stops?'))return;return AppData.writeModal(ui,()=>{try{this.deleteDayWithProgress(trip.id,index);ui.close();if(tripEditorView(this,trip.id))this.router.go(tripPath(trip.id,'day/'+(Math.max(0,Math.min(index,this.store.trips[trip.id].days.length-1))+1)));else if(onDone)onDone('deleted');toast('Day deleted');}catch(error){ui.fail(error.message);}});};return ui;
};
function app_openNewTripEditor(){
 const today=isoLocal(new Date());const ui=tripEditorSetup(this,'<form id="newTripForm" novalidate>'+tripEditorHeader('New trip','Create')+tripEditorField('ntName','Name','','autocomplete="off" required')+tripEditorField('ntStart','Start date',today,'type="date" required')+tripEditorField('ntEnd','End date',today,'type="date" required')+'<label class="trip-edit-field" for="ntCurrency"><span>Trip currency</span><select id="ntCurrency">'+this.currencyOptions('AED')+'</select></label></form>');
 ui.$('#ntStart').onchange=()=>{if(ui.$('#ntEnd').value<ui.$('#ntStart').value)ui.$('#ntEnd').value=ui.$('#ntStart').value;};
 ui.$('#newTripForm').onsubmit=event=>{event.preventDefault();return AppData.writeModal(ui,()=>{try{const name=ui.$('#ntName').value.trim(),startDate=ui.$('#ntStart').value,endDate=ui.$('#ntEnd').value;if(!name)throw Error('Enter a trip name.');if(!TripEditing.date(startDate)||!TripEditing.date(endDate)||endDate<startDate)throw Error('Choose valid trip dates.');if((+new Date(endDate)-new Date(startDate))/86400000>730)throw Error('Choose a trip of up to two years.');const blank=this.store.blankTrip({name,startDate,endDate,baseCurrency:ui.$('#ntCurrency').value,homeCurrency:'AED',travelers:1});const id=this.store.add(blank);this.store.setActive(id);this._editingTripId=id;ui.close();this.router.go(tripPath(id,'day/1'));}catch(error){ui.fail(error.message);}});};return ui;
};
function mountTripEditing(){
 if(!this.trip)return;
 const app=this.app,id=this.trip.id,editing=app._editingTripId===id;
 this.el.classList.toggle('trip-is-editing',editing);
 let controls=this.el.querySelector('.day-view-controls');if(!controls){controls=h('<div class="day-view-controls"></div>');(this.el.querySelector('.day-caption')||this.el.querySelector('.trip-header')).after(controls);}
 if(!controls.querySelector('#editItinerary')){const edit=h('<button class="trip-edit-toggle" id="editItinerary" aria-pressed="'+editing+'" aria-label="'+(editing?'Finish editing':'Edit itinerary')+'">'+(editing?'Done':tripEditorIcon('edit'))+'</button>');controls.append(edit);edit.onclick=()=>AppData.write(()=>{try{if(!editing)TripEditing.identify(app,id);app._editingTripId=editing?null:id;refreshTripEditor(app,id,null,{modeChange:true});}catch(error){toast(error.message);}});}
 if(!editing)return;
 const tools=h('<div class="trip-editor-toolbar"><button id="addItineraryStop">'+cIcon('plus')+'<span>Add stop</span></button>'+(this.trip.days[this.idx]?.timeline?.length?'<button id="groupItineraryStops">Group stops</button>':'')+'<button id="editItineraryDay" aria-label="Day options">'+cIcon('dots')+'</button></div>');(controls.closest('.day-caption')||controls).after(tools);
 const add=tools.querySelector('#addItineraryStop');if(!this.trip.days.length)add.innerHTML=cIcon('plus')+'<span>Add day</span>';add.onclick=()=>this.trip.days.length?app.openStopForm(app.store.get(id),this.idx,null):app.openDayForm(app.store.get(id),null);
 tools.querySelector('#groupItineraryStops')?.addEventListener('click',()=>app.openGroupStops(app.store.get(id),this.idx));
 tools.querySelector('#editItineraryDay').onclick=()=>{const ui=app.sheet('<h2>Day</h2><div class="menu-list">'+(this.trip.days.length?'<button id="editorDayEdit">Edit day</button>':'')+'<button id="editorDayAdd">Add day</button></div>');ui.$('#editorDayEdit')?.addEventListener('click',()=>app.openDayForm(app.store.get(id),this.idx));ui.$('#editorDayAdd').onclick=()=>app.openDayForm(app.store.get(id),null);};
 this.el.querySelectorAll('.companion-stop[data-stop]').forEach(row=>{const si=+row.dataset.stop,s=this.trip.days[this.idx].timeline[si];row.dataset.stopKey=s._visitId?'visit:'+s._visitId:'index:'+si;const title=row.querySelector('.stop-title');if(title){title.onclick=()=>app.openStopForm(app.store.get(id),this.idx,si);title.setAttribute('aria-label','Edit '+stopDisplayLabel(s));}
  const buttons=h('<div class="stop-editor-actions"><button data-editor-action="up" aria-label="Move '+esc(s.label||'stop')+' up"'+(si===0?' disabled':'')+'>'+tripEditorIcon('up')+'</button><button data-editor-action="down" aria-label="Move '+esc(s.label||'stop')+' down"'+(si===this.trip.days[this.idx].timeline.length-1?' disabled':'')+'>'+tripEditorIcon('down')+'</button><button data-editor-action="move">'+tripEditorIcon('move')+'<span>Move</span></button></div>');row.append(buttons);
  buttons.querySelectorAll('[data-editor-action]').forEach(button=>button.onclick=()=>{const action=button.dataset.editorAction;if(action==='move'){app.openMoveStop(app.store.get(id),this.idx,si);return;}return AppData.write(()=>{try{TripEditing.move(app,id,this.idx,si,this.idx,action==='up'?si-1:si+2);refreshTripEditor(app,id,'visit:'+s._visitId);}catch(error){toast(error.message);}});});
 });
};

export { TripEditing, app_openDayForm, app_openGroupStops, app_openMoveStop, app_openNewTripEditor, app_openStopForm, app_refreshDayRoute, mountTripEditing, refreshTripEditor, tripEditorAreaFields, tripEditorAreas, tripEditorCaptureFocus, tripEditorDisclosure, tripEditorField, tripEditorFocusControl, tripEditorHeader, tripEditorIcon, tripEditorMotionNodes, tripEditorRestoreFocus, tripEditorSetup, tripEditorTravelFields, tripEditorView };
