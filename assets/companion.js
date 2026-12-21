import { openTripPreparation } from './trip-utilities.js';
import { mountDayChecklist } from './data.js';
import { isoLocal } from './dates.js';
import { ItineraryModel } from './itinerary-model.js';
import { googleStopURL, prepareMapLocations, resolveMapLocations } from './map-locations.js';
import { AppMotion } from './motion.js';
import { optionalStop, placeIconFor, placeIconSVG, stopDisplayLabel } from './place-icons.js';
import { View } from './router.js';
import { AppData } from './storage-repository.js';
import { Storage } from './storage.js';
import { timelineProgress } from './timeline-progress.js';
import { attachDaySwipe } from './trip-day-swipe.js';
import { mountTripEditing } from './trip-editor.js';
import { cIcon, companionDayIndex, tripMainHeader, tripDaySelector, mountTripHeader, centerTripDay, mountTripDayAnchor, dayRailNavigation, companionURL, companionVisits, tripPath } from './trip-presenters.js';
import { esc, svg } from './ui-primitives.js';

class CompanionTripView extends View {
 get itineraryEditor(){return true;}
 constructor(app,p){
  super(app,p);this.trip=app.store.get(p.id);this.title='Trip';this.tab='trip';this.companion=true;
  this.idx=this.trip?(p.n?Math.max(0,Math.min(this.trip.dayCount-1,(parseInt(p.n,10)||1)-1)):companionDayIndex(app,this.trip)):0;
  if(this.trip){app.setLastDay(p.id,this.idx);app.store.setActive(p.id);}
 }
 prepare(){return prepareMapLocations(this.trip?.days[this.idx],this.trip);}
 build(){const el=super.build();el.classList.add('companion-view','trip-view');return el;}
 render(){
  const t=this.trip;if(!t)return this.app.notFound();
  const days=t.days||[],d=days[this.idx], visits=companionVisits(t.id);
  const stops=d&&Array.isArray(d.timeline)?d.timeline:[];
  const pins=resolveMapLocations(d,t).pins;
  const next=stops.findIndex(s=>!s._visitId||!visits[s._visitId]),groups=ItineraryModel.groupDay(d,t);
  const dateLabel=t.dayDate(this.idx).toLocaleDateString('en',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  return tripMainHeader(t)+(days.length?tripDaySelector(t,this.idx)+'<div class="day-caption"><button type="button" class="day-counter" id="dayTools" aria-haspopup="dialog" aria-label="'+esc('Day information: '+dateLabel+', day '+(this.idx+1)+' of '+days.length)+'">Day '+(this.idx+1)+' of '+days.length+'</button><div class="day-view-controls"><button type="button" class="day-map-link" aria-label="Show day on map" data-show-day-map>'+svg('map')+'</button></div></div>':'')+
   '<div class="companion-timeline itinerary-groups">'+groups.map((group,gi)=>{
    const areaTitle=ItineraryModel.heading(group.area,group.entries);
    const onlySubgroup=group.subgroups.length===1?group.subgroups[0]:null;
    const inlineLocality=areaTitle&&onlySubgroup?ItineraryModel.heading(onlySubgroup.subarea,onlySubgroup.entries,group.area):'';
    const first=group.entries[0]?.index,previous=groups[gi-1];
    const leg=previous&&previous.area&&group.area&&previous.area!==group.area?ItineraryModel.incomingLeg(d,t,first):null;
    const departure=leg?.leaveBy;
    const departureDate=departure&&departure.date!==isoLocal(t.dayDate(this.idx))?' · '+departure.date:'';
    const travel=leg?'<div class="itinerary-leg"><span>'+esc(leg.label)+'</span>'+(departure?'<span>Leave by '+esc(departure.time+departureDate+' · '+departure.timeZone)+'</span>':'')+'</div>':'';
    return travel+'<section class="itinerary-area'+(areaTitle?' has-area':'')+'"'+(areaTitle?' aria-labelledby="area-'+gi+'"':'')+'>'+
     (areaTitle?'<h2 class="itinerary-area-title" id="area-'+gi+'">'+esc(areaTitle)+(inlineLocality?'<span class="itinerary-inline-locality"><span aria-hidden="true">·</span> '+esc(inlineLocality)+'</span>':'')+'</h2>':'')+
     group.subgroups.map(subgroup=>{
      const subTitle=inlineLocality?'':ItineraryModel.heading(subgroup.subarea,subgroup.entries,group.area);
      const heading=areaTitle?'h3':'h2';
      return '<div class="itinerary-subarea'+(subTitle?' has-subarea':'')+'">'+(subTitle?'<'+heading+' class="itinerary-subarea-title">'+esc(subTitle)+'</'+heading+'>':'')+
       '<div class="itinerary-pois">'+subgroup.entries.map(({stop,index})=>this.renderStop(stop,index,next,visits,{...pins[index],pinSource:pins[index]?.source,area:group.area,subarea:subgroup.subarea,town:d?.town,country:d?.country||t.country})).join('')+'</div></div>';
     }).join('')+'</section>';
   }).join('')+'</div>'+
   (!stops.length?'<div class="companion-empty-day"><h2>'+(days.length?'No stops for this day':'No days planned')+'</h2>'+
    (this.app._editingTripId===t.id?'':'<button type="button" class="btn" id="startDayPlan">'+cIcon('plus')+(days.length?'Add your first stop':'Add your first day')+'</button>')+'</div>':'');
 }
 renderStop(s,i,next,visits,context){
  const done=!!(s._visitId&&visits[s._visitId]),active=i===next,optional=optionalStop(s),icon=placeIconFor(s);
  const url=googleStopURL(s,context),rowKey=s._visitId?'visit:'+s._visitId:'index:'+i;
  const label=esc(stopDisplayLabel(s)),editing=this.app._editingTripId===this.trip.id;
  const meta=(s.time?'<span class="stop-time">'+esc(s.time)+'</span>':'')+('<span class="stop-status" aria-hidden="'+!active+'">Next</span>')+(optional?'<span class="stop-optional">Optional</span>':'');
  const tag=editing?'button':url?'a':'div';
  const attributes=editing?' type="button" aria-label="Edit '+label+'"':url?' href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" aria-label="Open '+label+' in Google Maps"':'';
  const title='<'+tag+' class="stop-title" data-stop-title="'+i+'"'+attributes+(s.time||active||optional?' aria-describedby="stop-meta-'+i+'"':'')+'>'+
   ('<span class="stop-meta" id="stop-meta-'+i+'">'+meta+'</span>')+'<span class="stop-name">'+label+'</span></'+tag+'>';
  return '<article class="companion-stop'+(active?' next-stop':'')+(done?' visited':'')+(optional?' optional-stop':'')+'" data-stop="'+i+'" data-stop-key="'+esc(rowKey)+'"><span class="rail-dot" data-place-icon="'+icon+'" aria-hidden="true">'+placeIconSVG(icon)+'</span><div class="stop-main">'+title+'</div><button type="button" class="visit-toggle" data-visit="'+i+'" aria-pressed="'+done+'" aria-label="'+(done?'Undo visit to ':'Mark visited: ')+label+'"><span class="visit-circle">'+cIcon('check')+'</span><span>'+(done?'Visited':'Mark visited')+'</span></button></article>';
 }
 // A visit updates existing DOM; replacing the rail nodes would snap their
 // size/color instead of letting CSS interpolate from the previous state.
 paintVisits(visits){
  const stops=this.trip.days[this.idx]?.timeline||[];
  const next=stops.findIndex(stop=>!stop._visitId||!visits[stop._visitId]);
  this.el.querySelectorAll('.companion-stop[data-stop]').forEach(row=>{
   const i=Number(row.dataset.stop),stop=stops[i];if(!stop)return;
   const done=!!(stop._visitId&&visits[stop._visitId]),active=i===next;
   row.classList.toggle('visited',done);row.classList.toggle('next-stop',active);
   if(stop._visitId)row.dataset.stopKey='visit:'+stop._visitId;
   row.querySelector('.stop-status').setAttribute('aria-hidden',String(!active));
   const title=row.querySelector('[data-stop-title]');
   if(stop.time||active||optionalStop(stop))title.setAttribute('aria-describedby','stop-meta-'+i);
   else title.removeAttribute('aria-describedby');
   const button=row.querySelector('[data-visit]');
   button.setAttribute('aria-pressed',String(done));
   button.setAttribute('aria-label',(done?'Undo visit to ':'Mark visited: ')+stopDisplayLabel(stop));
   button.lastElementChild.textContent=done?'Visited':'Mark visited';
  });
  this.layoutTimeline();
 }
 /* Mutation refresh has no entrance animation. Keyed row elements survive a
    regroup/reorder so the editor can apply one transform-only FLIP sequence. */
 refresh({preserveScroll=true}={}){
  const y=window.scrollY,stripX=this.el.querySelector('.day-selector')?.scrollLeft||0;
  const active=document.activeElement,focusId=active&&active.id;
  const focusVisit=active&&active.getAttribute('data-visit');
  const focusTitle=active&&active.getAttribute('data-stop-title');
  const oldRows=new Map([...this.el.querySelectorAll('[data-stop-key]')].map(row=>[row.dataset.stopKey,row]));
  this.trip=this.app.store.get(this.trip.id);
  const staged=document.createElement('div');staged.innerHTML=this.render();
  staged.querySelectorAll('[data-stop-key]').forEach(row=>{
   let old=oldRows.get(row.dataset.stopKey);
   // A first visit creates its stable identity without replacing that row.
   if(!old&&row.dataset.stopKey.startsWith('visit:'))old=oldRows.get('index:'+row.dataset.stop);
   if(!old)return;
   [...old.attributes].forEach(attr=>{if(!row.hasAttribute(attr.name))old.removeAttribute(attr.name);});
   [...row.attributes].forEach(attr=>old.setAttribute(attr.name,attr.value));
   if(old.innerHTML!==row.innerHTML)old.innerHTML=row.innerHTML;
   row.replaceWith(old);
  });
  this.el.replaceChildren(...staged.childNodes);this.mount();
  const strip=this.el.querySelector('.day-selector');if(strip)strip.scrollLeft=stripX;
  if(preserveScroll)window.scrollTo({top:y,left:0,behavior:'instant'});
  let focus=focusId?this.el.querySelector('#'+CSS.escape(focusId)):null;
  if(!focus&&focusVisit!=null)focus=this.el.querySelector('[data-visit="'+focusVisit+'"]');
  if(!focus&&focusTitle!=null)focus=this.el.querySelector('[data-stop-title="'+focusTitle+'"]');
  if(focus)focus.focus({preventScroll:true});
 }
 /* The rail follows rendered marker positions during the existing row FLIP;
    it adds no independent animation or opacity change. */
 layoutTimeline(){
  if(this._railFrame)cancelAnimationFrame(this._railFrame);
  if(!this.el?.isConnected)return;
  // Sample the row FLIPs and rail in one frame. Letting transforms advance on
  // the compositor independently leaves the main-thread rail one frame behind.
  if(this._editorMotionDriver){
   const elapsed=Math.min(AppMotion.duration,performance.now()-this._editorMotionDriver.startedAt);
   this._editorMotionDriver.animations.forEach(motion=>{motion.currentTime=elapsed;});
   if(elapsed>=AppMotion.duration){this._editorMotionDriver.animations.forEach(motion=>motion.finish());this._editorMotionDriver=null;}
  }
  const rails=[...this.el.querySelectorAll('.itinerary-area')].map(area=>{
   const rect=area.getBoundingClientRect(),rows=[...area.querySelectorAll('.companion-stop')];
   const markers=rows.map(row=>{const position=row.getBoundingClientRect(),dot=row.querySelector('.rail-dot');return {visited:row.classList.contains('visited'),y:position.top-rect.top+(dot?dot.offsetTop+dot.offsetHeight/2:0)};});
   const points=markers.map(marker=>marker.y),start=points.length?Math.min(...points):0,end=points.length?Math.max(...points):0;
   return {area,start,length:end-start,hasMarkers:markers.length>0,progress:timelineProgress(markers,area.nextElementSibling?20:0)};
  });
  rails.forEach(({area,start,length,hasMarkers,progress})=>{
   area.style.setProperty('--rail-start',start+'px');area.style.setProperty('--rail-length',length+'px');area.style.setProperty('--rail-visible',hasMarkers?'1':'0');
   area.style.setProperty('--rail-progress',progress.map(({start,length,fade})=>'linear-gradient(to bottom,var(--rail-accent),'+(fade?'transparent':'var(--rail-accent)')+') 0 '+start+'px / 1px '+length+'px no-repeat').join(',')||'none');
  });
  this._railFrame=this._editorMotionDriver||this._editorMotion?.some(motion=>motion.playState==='running'||motion.pending)?requestAnimationFrame(()=>this.layoutTimeline()):0;
 }
 unmount(){this._disposeTripSwipe?.();this._disposeDayAnchor?.();this._editorMotionDriver=null;this._editorMotion?.forEach(motion=>motion.cancel());this._railObserver?.disconnect();if(this._railFrame)cancelAnimationFrame(this._railFrame);if(this._railResize)window.removeEventListener('resize',this._railResize);}

 mount(){
  if(!this.trip)return;
  this._railObserver?.disconnect();
  if(this._railResize)window.removeEventListener('resize',this._railResize);
  mountTripHeader(this.el,this.app,this.trip);
  if(this.params.section==='prep')queueMicrotask(()=>{if(this.app.router.current===this)openTripPreparation(this.app,this.trip);});
  const mapButton=this.el.querySelector('[data-show-day-map]');
  if(mapButton)mapButton.onclick=()=>this.app.router.go(tripPath(this.trip.id,'map/'+(this.idx+1)));
  const dayTools=this.el.querySelector('#dayTools');if(dayTools)dayTools.onclick=()=>this.app.openDayInformation(this.trip,this.idx);
  this.el.querySelector('#startDayPlan')?.addEventListener('click',()=>{
   if(this.trip.days.length)this.app.openStopForm(this.trip,this.idx,null);
   else this.app.openDayForm(this.trip,null);
  });
  const selectDay=index=>{
   if(index===this.idx&&this.dayTarget==null){centerTripDay(this.el,{smooth:!AppMotion.reduced()});return;}
   if(index<0||index>=this.trip.days.length)return false;
   return this.app.router.go(tripPath(this.trip.id,'day/'+(index+1)),{resetScroll:true,dayPicker:true,...dayRailNavigation(this.el)});
  };
  this.el.querySelectorAll('[data-day]').forEach(button=>button.onclick=()=>selectDay(Number(button.dataset.day)));
  this._disposeTripSwipe?.();
  this._disposeTripSwipe=attachDaySwipe(this.el,{
   canStart:()=>this.el.isConnected&&!this.app._activeSheet&&!this.app._closingSheet,
   step:direction=>selectDay((this.dayTarget??this.idx)+direction)
  });
  this.el.querySelectorAll('[data-visit]').forEach(b=>b.onclick=()=>AppData.writeAction(()=>{
   const id=this.trip.id,store=this.app.store,trip=AppData.currentTrip(store,id);
   const di=this.idx,si=Number(b.dataset.visit),stop=trip.days[di]?.timeline?.[si];
   if(!stop||JSON.stringify(stop)!==JSON.stringify(this.trip.days[di]?.timeline?.[si]))throw Error('This stop changed. Reopen the trip.');
   const visits=companionVisits(id),key='visited_'+id;
   let visitId=stop._visitId;
   const duplicate=visitId&&trip.days.some((day,d)=>(day.timeline||[]).some((s,i)=>s._visitId===visitId&&(di!==d||si!==i)));
   if(!AppData.validStopId(visitId)||duplicate){
    // Only legacy plans need an atomic migration of the plan and progress.
    const snapshot=AppData.tripSnapshot();
    AppData.checkTrip(snapshot,id,store);
    const staged=snapshot.trips[id];
    AppData.identifyStops(staged,{fill:true,visits});
    visitId=staged.days[di].timeline[si]._visitId;
    visits[visitId]=!visits[visitId];
    AppData.publishTrips(store,snapshot,snapshot.trips,{[key]:JSON.stringify(visits)});
    this.trip=store.get(id);
   }else{
    visits[visitId]=!Object.hasOwn(visits,visitId)||!visits[visitId];
    Storage.setJSON(key,visits);
    globalThis.dispatchEvent?.(new Event('itinerary-records-changed'));
   }
   if(this.el.isConnected)this.paintVisits(visits);
  }));
  // Add the editor controls before measuring the day and the timeline.
  // ResizeObserver already covers any late font or wrapping changes.
  mountTripEditing.call(this);
  this._disposeDayAnchor?.();
  this._disposeDayAnchor=mountTripDayAnchor(this.el,{from:this.dayStripStart,smooth:Number.isFinite(this.dayStripStart)&&!AppMotion.reduced()});
  delete this.dayStripStart;
  this.layoutTimeline();
  if(typeof ResizeObserver==='function'){this._railObserver=new ResizeObserver(()=>this.layoutTimeline());this.el.querySelectorAll('.itinerary-area').forEach(area=>this._railObserver.observe(area));}
  else{this._railResize=()=>this.layoutTimeline();window.addEventListener('resize',this._railResize);}
 }
}
function app_applyChrome(view){
 const bar=document.querySelector('#tabbar'),focusedTab=bar?[...bar.querySelectorAll('.tab')].indexOf(document.activeElement):-1;
 this.setBaseChrome(view);
 if(bar){
  const measure=()=>{if(bar.classList.contains('show'))document.documentElement.style.setProperty('--tabbar-footprint',bar.getBoundingClientRect().height+'px');};
  if(!this._tabbarObserver){
   if(typeof ResizeObserver==='function'){this._tabbarObserver=new ResizeObserver(measure);this._tabbarObserver.observe(bar);}
   measure();
  }
 }
 if(focusedTab>=0)bar.querySelectorAll('.tab')[focusedTab]?.focus({preventScroll:true});
 document.body.classList.toggle('companion-chrome',!!view.companion);
 document.title=view.title+' · Itinerary';
};
function app_tabItems(id){
 const trip=this.store.get(id),count=trip?.days?.length||0,saved=this.lastDay(id);
 const day=Number.isInteger(saved)&&saved>=0&&saved<count?saved:0;
 return [
  {key:'trip',icon:'list',label:'Trip',path:tripPath(id,'day/'+(day+1))},
  {key:'map',icon:'map',label:'Map',path:tripPath(id,count?'map/'+(day+1):'map')},
  {key:'spend',icon:'wallet',label:'Spending',path:tripPath(id,'spend')},
  {key:'convert',icon:'exchange',label:'Converter',path:tripPath(id,'currency')}
 ];
};
function app__tabs(id,active){
 const items=this.tabItems(id),selected=items.some(item=>item.key===active)?active:'trip';
 return items.map(({key,icon,label})=>'<button type="button" class="tab'+(key===selected?' active':'')+'" data-tab="'+key+'"'+(key===selected?' aria-current="page"':'')+'><span class="tab-selection">'+(key==='map'?svg(icon):cIcon(icon))+'<span>'+label+'</span></span></button>').join('');
};
function app_openDayInformation(t,i){
 const d=t.days[i]||{},checks=Array.isArray(d.checklist)?d.checklist:[],saved=Storage.getJSON('chk_'+t.id+'_'+i,[]);
 const route=companionURL(d.routeMapUrl);
 const ui=this.sheet('<div class="sheet-title-row"><h3>'+esc(d.title||'Day information')+'</h3><button id="closeDayInfo" class="icon-btn" aria-label="Close">'+cIcon('close')+'</button></div>'+
  (typeof d.note==='string'?'<p>'+esc(d.note)+'</p>':'')+
  (checks.length?'<div class="day-checklist">'+checks.map((x,k)=>'<label class="check-row"><input type="checkbox" data-check="'+k+'" '+(saved.includes(k)?'checked':'')+'><span>'+esc(x)+'</span></label>').join('')+'</div>':'<p class="muted">No checklist was included for this day.</p>')+
  '<div class="menu-list"><button id="shareDay">'+cIcon('arrow')+'Share this day</button>'+(route?'<a href="'+esc(route)+'" target="_blank" rel="noopener">'+svg('map')+'Open saved route in Maps</a>':'')+'<button id="editDayJSON">'+svg('code')+'Paste or edit this day’s JSON</button><button id="editDayPlan">'+svg('pencil')+'Edit day and stops</button></div>');
 ui.sheet.dataset.autosave='true';
 ui.$('#closeDayInfo').onclick=ui.close;
 ui.$('#shareDay').onclick=()=>{ui.close();this.openDayShare(t,i);};
 const dispose=mountDayChecklist(this,t,i,ui.sheet);
 ui.closed.then(dispose);
 ui.$('#editDayJSON').onclick=()=>{ui.close();this.openDayJsonEditor(t,i,()=>this.router.resolve({instant:true,keepScroll:true}));};
 ui.$('#editDayPlan').onclick=()=>{ui.close();this.router.go(tripPath(t.id,'day/'+(i+1)+'/edit'));};
 return ui;
};
function app_openCompanionTools(t,i){
 const ui=this.sheet('<h3>Trip tools</h3><div class="menu-list"><button id="toolsManage">'+svg('pencil')+'Edit trip / JSON</button><button id="toolsExport">'+svg('upload')+'Export itinerary JSON</button><button id="toolsBackup">'+cIcon('document')+'Back up all data</button><button id="toolsRestore">'+cIcon('document')+'Restore a backup</button><button id="toolsMap">'+svg('map')+'Map</button><button id="toolsConvert">'+svg('exchange')+'Currency converter</button></div><button class="btn ghost block" id="closeTools">Done</button>');
 ui.$('#closeTools').onclick=ui.close;
 ui.$('#toolsManage').onclick=()=>{ui.close();this.openTripMenu(t);};
 ui.$('#toolsExport').onclick=()=>this.exportTrip(t);
 ui.$('#toolsBackup').onclick=()=>this.exportBackup();
 ui.$('#toolsRestore').onclick=()=>{ui.close();this.openRestore();};
 ui.$('#toolsMap').onclick=()=>{ui.close();this.router.go(tripPath(t.id,'map/'+(i+1)));};
 ui.$('#toolsConvert').onclick=()=>{ui.close();this.router.go(tripPath(t.id,'currency'));};
};

export { CompanionTripView, app__tabs, app_applyChrome, app_openCompanionTools, app_openDayInformation, app_tabItems };
