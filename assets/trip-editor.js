/* Small local itinerary edits. Flat timelines and all unedited metadata stay authoritative. */
'use strict';
const TripEditing = {
 clone(value) { return JSON.parse(JSON.stringify(value)); },
 trip(app, id) { const value=app.store.trips[id]; if(!value)throw Error('Trip not found.');return this.clone(value); },
 day(trip, index) { if(!Number.isInteger(index)||!trip.days[index])throw Error('Day not found.');const day=trip.days[index];day.timeline=day.timeline||[];return day; },
 date(value) { const date=new Date(value+'T12:00:00');return /^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(+date)&&isoLocal(date)===value; },
 identify(app,id) { const trip=this.trip(app,id),used=new Set();let changed=false;trip.days.forEach(day=>(day.timeline||[]).forEach(stop=>{if(!stop._visitId||used.has(stop._visitId)){stop._visitId=uid();changed=true;}used.add(stop._visitId);}));if(changed)app.store.update(id,trip); },
 saveStop(app,id,di,si,fields) {
  const trip=this.trip(app,id),day=this.day(trip,di),before=day.timeline.slice();
  if(si!=null&&(!Number.isInteger(si)||!day.timeline[si]))throw Error('Stop not found.');
  const label=String(fields.label||'').trim();if(!label)throw Error('Enter a stop name.');
  const stop={...(si==null?{}:day.timeline[si]),label,time:String(fields.time||'').trim()};
  for(const key of ['area','subarea','placeQuery','directionsUrl','note'])if(Object.hasOwn(fields,key)){const value=String(fields[key]||'').trim();if(value)stop[key]=value;else delete stop[key];}
  if(stop.directionsUrl&&!/^https?:\/\//i.test(stop.directionsUrl))throw Error('Use an http or https directions link.');
  if(!stop._visitId)stop._visitId=uid();
  if(si==null)day.timeline.push(stop);else day.timeline[si]=stop;
  app.refreshDayRoute(day,before);app.store.update(id,trip);return stop._visitId;
 },
 move(app,id,fromDay,fromIndex,toDay,beforeIndex,fields={}) {
  const trip=this.trip(app,id),source=this.day(trip,fromDay),target=this.day(trip,toDay);
  if(!Number.isInteger(fromIndex)||!source.timeline[fromIndex])throw Error('Stop not found.');
  if(!Number.isInteger(beforeIndex)||beforeIndex<0||beforeIndex>target.timeline.length)throw Error('Choose a position.');
  const sourceBefore=source.timeline.slice(),targetBefore=target.timeline.slice(),stop=source.timeline[fromIndex];
  for(const key of ['area','subarea'])if(Object.hasOwn(fields,key)){const value=String(fields[key]||'').trim();if(value)stop[key]=value;else delete stop[key];}
  if(!stop._visitId)stop._visitId=uid();
  source.timeline.splice(fromIndex,1);const destination=fromDay===toDay&&beforeIndex>fromIndex?beforeIndex-1:beforeIndex;target.timeline.splice(destination,0,stop);
  app.refreshDayRoute(source,sourceBefore);if(fromDay!==toDay)app.refreshDayRoute(target,targetBefore);
  app.store.update(id,trip);return stop._visitId;
 },
 saveDay(app,id,index,fields) {
  const trip=this.trip(app,id),editing=index!=null;
  if(editing)this.day(trip,index);
  const originalDates=trip.days.map((day,i)=>day.date||isoLocal(new Trip(trip).dayDate(i)));
  const title=String(fields.title||'').trim(),date=String(fields.date||'');
  if(!title)throw Error('Enter a day name.');if(!this.date(date))throw Error('Choose a valid date.');
  trip.days=trip.days.map((day,i)=>({...day,date:originalDates[i]}));
  const day={...(editing?trip.days[index]:{timeline:[],tags:[]}),title,date};
  if(editing)trip.days[index]=day;else trip.days.push(day);
  // Adding a date outside the original trip extends the range, never discards days.
  trip.startDate=trip.startDate<date?trip.startDate:date;trip.endDate=trip.endDate>date?trip.endDate:date;
  app.store.update(id,trip);return editing?index:trip.days.length-1;
 }
};
function tripEditorIcon(name){const paths={up:'<path d="m6 15 6-6 6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',edit:'<path d="m4 16-1 5 5-1L21 7l-4-4L4 16ZM14 6l4 4"/>',move:'<path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4"/>'};return paths[name]?'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>':cIcon(name);}
function tripEditorHeader(title,save='Save'){return '<header class="trip-edit-header"><button type="button" id="teCancel" aria-label="Cancel">'+cIcon('close')+'</button><h2>'+esc(title)+'</h2><button type="submit" id="teSave">'+esc(save)+'</button></header><p class="trip-edit-error" id="teError" role="alert" hidden></p>';}
function tripEditorField(id,label,value='',attributes=''){return '<label class="trip-edit-field" for="'+id+'"><span>'+esc(label)+'</span><input id="'+id+'" value="'+esc(value)+'" '+attributes+'></label>';}
function tripEditorSetup(app,html){const ui=app.sheet(html);ui.sheet.classList.add('trip-edit-sheet');ui.$('#teCancel').onclick=()=>ui.requestClose();ui.fail=message=>{const node=ui.$('#teError');node.hidden=false;node.textContent=message;};if(ui.focus)ui.focus('#teCancel');return ui;}
function tripEditorDisclosure(ui){
 const details=ui.sheet.querySelector('.trip-edit-more');if(!details)return;const summary=details.querySelector('summary');let motion=null,target=details.open;
 summary.onclick=event=>{event.preventDefault();const from=details.getBoundingClientRect().height;target=!target;motion?.cancel();details.style.height='';details.style.overflow='';details.open=true;const to=target?details.getBoundingClientRect().height:summary.getBoundingClientRect().height;if(AppMotion.reduced()||!details.animate){details.open=target;return;}details.style.overflow='hidden';const current=details.animate([{height:from+'px'},{height:to+'px'}],{duration:AppMotion.duration,easing:AppMotion.easing});motion=current;current.finished.then(()=>{if(motion!==current)return;details.open=target;details.style.height='';details.style.overflow='';motion=null;}).catch(()=>{});};
}
function tripEditorAreas(trip){return [...new Set(trip.days.flatMap(day=>(day.timeline||[]).map(stop=>typeof stop.area==='string'?stop.area:'')).filter(Boolean))];}
function tripEditorAreaFields(trip,stop){return tripEditorField('sfArea','Main area',stop.area||'','list="tripAreaNames" autocomplete="off" placeholder="Optional"')+'<datalist id="tripAreaNames">'+tripEditorAreas(trip).map(value=>'<option value="'+esc(value)+'"></option>').join('')+'</datalist>'+tripEditorField('sfSubarea','Subarea',stop.subarea||'','autocomplete="off" placeholder="Optional"');}
function tripEditorView(app,id){const view=app.router&&app.router.current;return view instanceof CompanionTripView&&view.trip?.id===id?view:null;}
/* Measure visual positions before interrupting an animation, then continue from
   those positions. Rows move only; no simultaneous opacity entrance. */
function refreshTripEditor(app,id,focusKey){
 const view=tripEditorView(app,id);if(!view){app.router.resolve({instant:true,keepScroll:true});return;}
 const beforeNodes=[...view.el.querySelectorAll('[data-stop-key]')],beforeByNode=new Map(beforeNodes.map(node=>[node,node.getBoundingClientRect()])),before=new Map(beforeNodes.map(node=>[node.dataset.stopKey,beforeByNode.get(node)]));
 const active=document.activeElement,focusId=active?.id,focusStop=active?.closest('[data-stop-key]')?.dataset.stopKey,focusAction=active?.dataset.editorAction;
 view._editorMotion?.forEach(animation=>animation.cancel());view._editorMotion=[];
 if(view.refresh)view.refresh({animate:false,preserveScroll:true});else{const y=scrollY;view.trip=app.store.get(id);view.el.innerHTML=view.render();view.mount();window.scrollTo({top:y,behavior:'instant'});}
 if(!AppMotion.reduced()){
  view.el.querySelectorAll('[data-stop-key]').forEach(node=>{const old=beforeByNode.get(node)||before.get(node.dataset.stopKey);if(!old)return;const next=node.getBoundingClientRect(),x=old.left-next.left,y=old.top-next.top;if((Math.abs(x)>0.5||Math.abs(y)>0.5)&&node.animate){const motion=node.animate([{transform:'translate('+x+'px,'+y+'px)'},{transform:'translate(0,0)'}],{duration:AppMotion.duration,easing:AppMotion.easing});view._editorMotion.push(motion);}});
 }
 if(!app._activeSheet){let target=focusId&&view.el.querySelector('#'+CSS.escape(focusId));if(!target&&focusStop&&focusAction)target=[...view.el.querySelectorAll('[data-stop-key]')].find(node=>node.dataset.stopKey===(focusKey||focusStop))?.querySelector('[data-editor-action="'+focusAction+'"]');target?.focus({preventScroll:true});}
}
App.prototype.openStopForm=function(trip,di,si,onDone){
 const raw=this.store.trips[trip.id],day=raw?.days[di];if(!day){toast('Day not found.');return;}
 const editing=si!=null,stop=editing?day.timeline[si]:{};if(!stop){toast('Stop not found.');return;}
 const ui=tripEditorSetup(this,'<form id="stopEditForm" novalidate>'+tripEditorHeader(editing?'Edit stop':'Add stop')+tripEditorField('sfLabel','Name',stop.label||'','autocomplete="off" required')+tripEditorField('sfTime','Time',stop.time||'','autocomplete="off" placeholder="Optional"')+tripEditorAreaFields(raw,stop)+'<details class="trip-edit-more"><summary>Place & notes '+cIcon('down')+'</summary>'+tripEditorField('sfPlace','Place or address',stop.placeQuery||'','autocomplete="off" placeholder="Optional"')+tripEditorField('sfDirections','Directions link',stop.directionsUrl||'','type="url" autocomplete="off" autocapitalize="off" placeholder="https://…"')+'<label class="trip-edit-field" for="sfNote"><span>Notes</span><textarea id="sfNote" rows="3" placeholder="Optional">'+esc(stop.note||'')+'</textarea></label></details>'+(editing?'<button type="button" class="trip-edit-delete" id="sfDelete">Delete stop</button>':'')+'</form>');
 tripEditorDisclosure(ui);
 ui.$('#stopEditForm').onsubmit=event=>{event.preventDefault();try{TripEditing.saveStop(this,trip.id,di,si,{label:ui.$('#sfLabel').value,time:ui.$('#sfTime').value,area:ui.$('#sfArea').value,subarea:ui.$('#sfSubarea').value,placeQuery:ui.$('#sfPlace').value,directionsUrl:ui.$('#sfDirections').value,note:ui.$('#sfNote').value});ui.close();if(tripEditorView(this,trip.id))refreshTripEditor(this,trip.id);else if(onDone)onDone();toast(editing?'Stop saved':'Stop added');}catch(error){ui.fail(error.message);}};
 const del=ui.$('#sfDelete');if(del)del.onclick=()=>{if(!confirm('Delete “'+(stop.label||'this stop')+'”?'))return;try{this.deleteStop(trip.id,di,si);ui.close();if(tripEditorView(this,trip.id))refreshTripEditor(this,trip.id);else if(onDone)onDone();toast('Stop deleted');}catch(error){ui.fail(error.message);}};
 return ui;
};
App.prototype.openMoveStop=function(trip,di,si){
 const raw=this.store.trips[trip.id],stop=raw.days[di].timeline[si];
 const ui=tripEditorSetup(this,'<form id="moveStopForm" novalidate>'+tripEditorHeader('Move stop','Move')+'<p class="trip-edit-subtitle">'+esc(stop.label)+'</p><label class="trip-edit-field" for="moveDay"><span>Day</span><select id="moveDay">'+raw.days.map((day,i)=>'<option value="'+i+'"'+(i===di?' selected':'')+'>Day '+(i+1)+' · '+esc(day.title)+'</option>').join('')+'</select></label><label class="trip-edit-field" for="moveBefore"><span>Position</span><select id="moveBefore"></select></label>'+tripEditorAreaFields(raw,stop)+'</form>');
 const fill=()=>{const target=+ui.$('#moveDay').value,stops=raw.days[target].timeline||[];ui.$('#moveBefore').innerHTML=stops.map((s,i)=>target===di&&i===si?'':'<option value="'+i+'">Before '+esc(s.label||'Stop')+'</option>').join('')+'<option value="'+stops.length+'">End of day</option>';ui.$('#moveBefore').value=String(target===di?si+1:stops.length);};fill();ui.$('#moveDay').onchange=fill;
 ui.$('#moveStopForm').onsubmit=event=>{event.preventDefault();try{TripEditing.move(this,trip.id,di,si,+ui.$('#moveDay').value,+ui.$('#moveBefore').value,{area:ui.$('#sfArea').value,subarea:ui.$('#sfSubarea').value});ui.close();refreshTripEditor(this,trip.id);toast('Stop moved');}catch(error){ui.fail(error.message);}};return ui;
};
App.prototype.openDayForm=function(trip,index,onDone){
 const raw=this.store.trips[trip.id],editing=index!=null,day=editing?raw.days[index]:null;
 let nextDate;if(editing)nextDate=isoLocal(trip.dayDate(index));else{const date=raw.days.length?trip.dayDate(raw.days.length-1):trip.start;if(raw.days.length)date.setDate(date.getDate()+1);nextDate=isoLocal(date);}
 const ui=tripEditorSetup(this,'<form id="dayEditForm" novalidate>'+tripEditorHeader(editing?'Edit day':'Add day')+tripEditorField('dfTitle','Name',day?.title||'','autocomplete="off" required')+tripEditorField('dfDate','Date',nextDate,'type="date" required')+(editing?'<button type="button" class="trip-edit-delete" id="dfDelete">Delete day</button>':'')+'</form>');
 ui.$('#dayEditForm').onsubmit=event=>{event.preventDefault();try{const target=TripEditing.saveDay(this,trip.id,index,{title:ui.$('#dfTitle').value,date:ui.$('#dfDate').value});ui.close();if(tripEditorView(this,trip.id)){if(editing)refreshTripEditor(this,trip.id);else this.router.go(tripPath(trip.id,'day/'+(target+1)));}else if(onDone)onDone(target);toast(editing?'Day saved':'Day added');}catch(error){ui.fail(error.message);}};
 const del=ui.$('#dfDelete');if(del)del.onclick=()=>{if(!confirm('Delete “'+day.title+'” and its '+(day.timeline||[]).length+' stops?'))return;try{this.deleteDayWithProgress(trip.id,index);ui.close();if(tripEditorView(this,trip.id))this.router.go(tripPath(trip.id,'day/'+(Math.max(0,Math.min(index,this.store.trips[trip.id].days.length-1))+1)));else if(onDone)onDone('deleted');toast('Day deleted');}catch(error){ui.fail(error.message);}};return ui;
};
App.prototype.openNewTripEditor=function(){
 const today=isoLocal(new Date());const ui=tripEditorSetup(this,'<form id="newTripForm" novalidate>'+tripEditorHeader('New trip','Create')+tripEditorField('ntName','Name','','autocomplete="off" required')+tripEditorField('ntStart','Start date',today,'type="date" required')+tripEditorField('ntEnd','End date',today,'type="date" required')+'<label class="trip-edit-field" for="ntCurrency"><span>Trip currency</span><select id="ntCurrency">'+this.currencyOptions('AED')+'</select></label></form>');
 ui.$('#ntStart').onchange=()=>{if(ui.$('#ntEnd').value<ui.$('#ntStart').value)ui.$('#ntEnd').value=ui.$('#ntStart').value;};
 ui.$('#newTripForm').onsubmit=event=>{event.preventDefault();try{const name=ui.$('#ntName').value.trim(),startDate=ui.$('#ntStart').value,endDate=ui.$('#ntEnd').value;if(!name)throw Error('Enter a trip name.');if(!TripEditing.date(startDate)||!TripEditing.date(endDate)||endDate<startDate)throw Error('Choose valid trip dates.');if((+new Date(endDate)-new Date(startDate))/86400000>730)throw Error('Choose a trip of up to two years.');const blank=this.store.blankTrip({name,startDate,endDate,baseCurrency:ui.$('#ntCurrency').value,homeCurrency:'AED',travelers:1});const id=this.store.add(blank);this.store.setActive(id);this._editingTripId=id;ui.close();this.router.go(tripPath(id,'day/1'));}catch(error){ui.fail(error.message);}};return ui;
};
const tripEditorOriginalMount=CompanionTripView.prototype.mount;
CompanionTripView.prototype.mount=function(){
 tripEditorOriginalMount.call(this);if(!this.trip)return;
 const app=this.app,id=this.trip.id,editing=app._editingTripId===id;
 this.el.classList.toggle('trip-is-editing',editing);
 let controls=this.el.querySelector('.day-view-controls');if(!controls){controls=h('<div class="day-view-controls"></div>');(this.el.querySelector('.day-caption')||this.el.querySelector('.trip-header')).after(controls);}
 if(!controls.querySelector('#editItinerary')){const edit=h('<button class="trip-edit-toggle" id="editItinerary" aria-pressed="'+editing+'">'+(editing?'Done':tripEditorIcon('edit')+'<span>Edit</span>')+'</button>');controls.append(edit);edit.onclick=()=>{try{if(!editing)TripEditing.identify(app,id);app._editingTripId=editing?null:id;refreshTripEditor(app,id);}catch(error){toast(error.message);}};}
 if(!editing)return;
 const tools=h('<div class="trip-editor-toolbar"><button id="addItineraryStop">'+cIcon('plus')+'<span>Add stop</span></button><button id="editItineraryDay" aria-label="Day options">'+cIcon('dots')+'</button></div>');(controls.closest('.day-caption')||controls).after(tools);
 const add=tools.querySelector('#addItineraryStop');if(!this.trip.days.length)add.innerHTML=cIcon('plus')+'<span>Add day</span>';add.onclick=()=>this.trip.days.length?app.openStopForm(app.store.get(id),this.idx,null):app.openDayForm(app.store.get(id),null);
 tools.querySelector('#editItineraryDay').onclick=()=>{const ui=app.sheet('<h2>Day</h2><div class="menu-list">'+(this.trip.days.length?'<button id="editorDayEdit">Edit day</button>':'')+'<button id="editorDayAdd">Add day</button></div>');ui.$('#editorDayEdit')?.addEventListener('click',()=>app.openDayForm(app.store.get(id),this.idx));ui.$('#editorDayAdd').onclick=()=>app.openDayForm(app.store.get(id),null);};
 this.el.querySelectorAll('.companion-stop[data-stop]').forEach(row=>{const si=+row.dataset.stop,s=this.trip.days[this.idx].timeline[si];row.dataset.stopKey=s._visitId?'visit:'+s._visitId:'index:'+si;const title=row.querySelector('.stop-title');if(title){title.onclick=()=>app.openStopForm(app.store.get(id),this.idx,si);title.setAttribute('aria-label','Edit '+(s.label||'stop'));}
  const buttons=h('<div class="stop-editor-actions"><button data-editor-action="up" aria-label="Move '+esc(s.label||'stop')+' up"'+(si===0?' disabled':'')+'>'+tripEditorIcon('up')+'</button><button data-editor-action="down" aria-label="Move '+esc(s.label||'stop')+' down"'+(si===this.trip.days[this.idx].timeline.length-1?' disabled':'')+'>'+tripEditorIcon('down')+'</button><button data-editor-action="move">'+tripEditorIcon('move')+'<span>Move</span></button></div>');row.append(buttons);
  buttons.querySelectorAll('[data-editor-action]').forEach(button=>button.onclick=()=>{const action=button.dataset.editorAction;if(action==='move'){app.openMoveStop(app.store.get(id),this.idx,si);return;}try{TripEditing.move(app,id,this.idx,si,this.idx,action==='up'?si-1:si+2);refreshTripEditor(app,id,'visit:'+s._visitId);}catch(error){toast(error.message);}});
 });
};
const tripEditorShelfMount=CompanionTripsView.prototype.mount;
CompanionTripsView.prototype.mount=function(){tripEditorShelfMount.call(this);const button=h('<button class="text-action new-trip-action" id="newTrip">'+cIcon('plus')+'New trip</button>');const before=this.el.querySelector('#pasteTrip');before?before.before(button):this.el.append(button);button.onclick=()=>this.app.openNewTripEditor();};
