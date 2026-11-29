import { isoLocal } from './dates.js';
import { ItineraryModel } from './itinerary-model.js';
import { AppMotion } from './motion.js';
import { View } from './router.js';
import { AppData } from './storage-repository.js';
import { Storage } from './storage.js';
import { mountTripEditing, refreshTripEditor } from './trip-editor.js';
import { cIcon, companionDayIndex, companionRange, companionURL, companionVisits, tripPath } from './trip-presenters.js';
import { esc, fmtMoney, svg, toast, uid } from './ui-primitives.js';

class CompanionTripView extends View {
 get itineraryEditor(){return true;}
 constructor(app,p){
  super(app,p);this.trip=app.store.get(p.id);this.title='Trip';this.tab='trip';this.companion=true;
  this.idx=this.trip?(p.n?Math.max(0,Math.min(this.trip.dayCount-1,(parseInt(p.n,10)||1)-1)):companionDayIndex(app,this.trip)):0;
  if(this.trip){app.setLastDay(p.id,this.idx);app.store.setActive(p.id);}
 }
 build(){const el=super.build();el.classList.add('companion-view','trip-view');return el;}
 render(){
  const t=this.trip;if(!t)return this.app.notFound();
  const days=t.days||[],d=days[this.idx], visits=companionVisits(t.id);
  const stops=d&&Array.isArray(d.timeline)?d.timeline:[];
  const next=stops.findIndex(s=>!s._visitId||!visits[s._visitId]),groups=ItineraryModel.groupDay(d,t);
  const selector=days.map((day,i)=>{
   const date=t.dayDate(i);return '<button type="button" class="day-choice'+(i===this.idx?' selected':'')+'" data-day="'+i+'" aria-label="'+esc(date.toLocaleDateString('en',{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'" aria-current="'+(i===this.idx?'date':'false')+'"><span>'+date.toLocaleDateString('en',{weekday:'short'})+'</span><strong>'+date.getDate()+'</strong></button>';
  }).join('');
  const dateLabel=t.dayDate(this.idx).toLocaleDateString('en',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  return '<header class="trip-header"><h1><button type="button" class="trip-switch" id="tripSwitch" aria-label="'+esc(t.name+', back to Your Trips')+'" data-library-return><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg><strong>'+esc(t.name)+'</strong></button></h1><p class="trip-date-range">'+esc(companionRange(t,'month-first'))+'</p></header>'+
   (days.length?'<div class="day-selector" aria-label="Choose day">'+selector+'</div><div class="day-caption"><button type="button" class="day-counter" id="dayTools" aria-haspopup="dialog" aria-label="'+esc('Day information: '+dateLabel+', day '+(this.idx+1)+' of '+days.length)+'">Day '+(this.idx+1)+' of '+days.length+'</button><div class="day-view-controls"><a class="day-map-link" aria-label="Show day on map" href="#'+esc(tripPath(t.id,'map/'+(this.idx+1)))+'">'+svg('map')+'</a></div></div>':'')+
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
     (areaTitle?'<h3 class="itinerary-area-title" id="area-'+gi+'">'+esc(areaTitle)+(inlineLocality?'<span class="itinerary-inline-locality"><span aria-hidden="true">·</span> '+esc(inlineLocality)+'</span>':'')+'</h3>':'')+
     group.subgroups.map(subgroup=>{
      const subTitle=inlineLocality?'':ItineraryModel.heading(subgroup.subarea,subgroup.entries,group.area);
      return '<div class="itinerary-subarea'+(subTitle?' has-subarea':'')+'">'+(subTitle?'<h4 class="itinerary-subarea-title">'+esc(subTitle)+'</h4>':'')+
       '<div class="itinerary-pois">'+subgroup.entries.map(({stop,index})=>this.renderStop(stop,index,next,visits)).join('')+'</div></div>';
     }).join('')+'</section>';
   }).join('')+'</div>'+
   (!stops.length?'<div class="companion-empty-day"><h2>No stops for this day</h2><p>Your imported information is available in Essentials.</p></div>':'');
 }
 renderStop(s,i,next,visits){
  const done=!!(s._visitId&&visits[s._visitId]),active=i===next;
  const url=ItineraryModel.directions(s),rowKey=s._visitId?'visit:'+s._visitId:'index:'+i;
  const label=esc(s.label||'Stop');
  const meta=(s.time?'<span class="stop-time">'+esc(s.time)+'</span>':'')+(active?'<span class="stop-status">Next</span>':'');
  const directions=active&&url
   ? '<div class="stop-actions"><a class="direction-btn" href="'+esc(url)+'" target="_blank" rel="noopener" aria-label="Directions to '+label+'"><svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.17 3.25a.9.9 0 0 1 1.14 1.14l-5.85 16.08a.9.9 0 0 1-1.72-.05l-2.08-7.03-7.03-2.08a.9.9 0 0 1-.05-1.72Z"/></svg></a></div>' : '';
  return '<article class="companion-stop'+(active?' next-stop':'')+(directions?' has-directions':'')+(done?' visited':'')+'" data-stop="'+i+'" data-stop-key="'+esc(rowKey)+'"><span class="rail-dot" aria-hidden="true"></span><div class="stop-main"><button type="button" class="stop-title" data-details="'+i+'" aria-haspopup="dialog" aria-label="Details for '+label+'"'+(meta?' aria-describedby="stop-meta-'+i+'"':'')+'>'+
   (meta?'<span class="stop-meta" id="stop-meta-'+i+'">'+meta+'</span>':'')+'<span class="stop-label-line"><span class="stop-name">'+label+'</span>'+cIcon('chevron')+'</span></button>'+
   (this.app.renderStopTicket?.(this.trip.id,s,i)||'<button class="stop-ticket-button" data-stop-tickets="'+i+'" aria-label="Tickets for '+label+'" hidden></button>')+'</div>'+directions+'<button type="button" class="visit-toggle" data-visit="'+i+'" aria-pressed="'+done+'" aria-label="'+(done?'Undo visit to ':'Mark visited: ')+label+'"><span class="visit-circle">'+(done?cIcon('check'):'')+'</span><span>'+(done?'Visited':'Mark visited')+'</span></button></article>';
 }
 /* Mutation refresh has no entrance animation. Keyed row elements survive a
    regroup/reorder so the editor can apply one transform-only FLIP sequence. */
 refresh({preserveScroll=true}={}){
  this._dayReveal?.finish();
  const y=window.scrollY,stripX=this.el.querySelector('.day-selector')?.scrollLeft||0;
  const active=document.activeElement,focusId=active&&active.id;
  const focusVisit=active&&active.getAttribute('data-visit');
  const focusDetails=active&&active.getAttribute('data-details');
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
  if(!focus&&focusDetails!=null)focus=this.el.querySelector('[data-details="'+focusDetails+'"]');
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
   const markers=rows.map(row=>{const position=row.getBoundingClientRect(),dot=row.querySelector('.rail-dot');return {dot,y:position.top-rect.top+(dot?dot.offsetTop+dot.offsetHeight/2:0),x:dot?rect.left+7.5-position.left-dot.offsetLeft-dot.offsetWidth/2:0};});
   const points=markers.map(marker=>marker.y),start=points.length?Math.min(...points):0,end=points.length?Math.max(...points):0;
   return {area,start,length:end-start,markers};
  });
  rails.forEach(({area,start,length,markers})=>{
   area.style.setProperty('--rail-start',start+'px');area.style.setProperty('--rail-length',length+'px');area.style.setProperty('--rail-visible',markers.length?'1':'0');
   // Subarea indentation moves the text horizontally; markers stay on the rail.
   markers.forEach(({dot,x})=>{if(dot)dot.style.transform=Math.abs(x)>.01?'translateX('+x+'px)':'';});
  });
  this._railFrame=this._editorMotionDriver||this._editorMotion?.some(motion=>motion.playState==='running'||motion.pending)?requestAnimationFrame(()=>this.layoutTimeline()):0;
 }
 unmount(){this._dayReveal?.finish();this.app.unmountTripTickets?.(this);this._editorMotionDriver=null;this._editorMotion?.forEach(motion=>motion.cancel());this._railObserver?.disconnect();if(this._railFrame)cancelAnimationFrame(this._railFrame);if(this._railResize)window.removeEventListener('resize',this._railResize);}

 revealDay(){
  const timeline=this.el.querySelector('.companion-timeline:not(:empty),.companion-empty-day');
  this._dayReveal=AppMotion.curtain(timeline,
   '.itinerary-area-title,.itinerary-subarea-title,.itinerary-leg,.companion-stop');
  return this._dayReveal?.done;
 }

 mount(){
  if(!this.trip)return;
  this._railObserver?.disconnect();
  if(this._railResize)window.removeEventListener('resize',this._railResize);
  this.layoutTimeline();
  this._railFrame=requestAnimationFrame(()=>this.layoutTimeline());
  if(typeof ResizeObserver==='function'){this._railObserver=new ResizeObserver(()=>this.layoutTimeline());this.el.querySelectorAll('.itinerary-area').forEach(area=>this._railObserver.observe(area));}
  else{this._railResize=()=>this.layoutTimeline();window.addEventListener('resize',this._railResize);}
  this.el.querySelector('#tripSwitch').onclick=()=>this.app.openTripSwitcher();
  const dayTools=this.el.querySelector('#dayTools');if(dayTools)dayTools.onclick=()=>this.app.openDayInformation(this.trip,this.idx);
  this.el.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{
   if(+b.dataset.day!==this.idx)this.app.router.go(tripPath(this.trip.id,'day/'+(+b.dataset.day+1)),{resetScroll:true,dayPicker:true});
  });
  this.el.querySelectorAll('[data-details]').forEach(b=>b.onclick=()=>this.app.openStopDetails(this.trip,this.idx,+b.dataset.details));
  this.el.querySelectorAll('[data-visit]').forEach(b=>b.onclick=()=>AppData.write(()=>{
   const restoreFocus=document.activeElement===b,visitIndex=b.dataset.visit;
   try{
    const id=this.trip.id,snapshot=AppData.tripSnapshot();
    AppData.checkTrip(snapshot,id,this.app.store);
    const raw=JSON.parse(JSON.stringify(snapshot.trips[id])),staged={...snapshot.trips,[id]:raw};
    const s=raw.days[this.idx].timeline[+b.dataset.visit],key='visited_'+id;
    if(!s._visitId)s._visitId=uid();
    const visits={...companionVisits(this.trip.id)};visits[s._visitId]=!visits[s._visitId];
    AppData.publishTrips(this.app.store,snapshot,staged,{[key]:JSON.stringify(visits)});
    this.trip=this.app.store.get(this.trip.id);
    if(typeof refreshTripEditor==='function')refreshTripEditor(this.app,this.trip.id);
    else this.refresh({animate:false,preserveScroll:true});
    if(restoreFocus){const control=this.el.querySelector('[data-visit="'+visitIndex+'"]');if(control)control.focus({preventScroll:true});}
   }catch(e){toast(e.message||'Could not save this visit');}
  }));
  const strip=this.el.querySelector('.day-selector'),selected=this.el.querySelector('.day-choice.selected');
  if(strip&&selected)strip.scrollLeft=Math.max(0,selected.offsetLeft-strip.offsetLeft-(strip.clientWidth-selected.offsetWidth)/2);
  this.app.mountTripTickets(this);
  mountTripEditing.call(this);
 }
}
function app_applyChrome(view){
 const bar=document.querySelector('#tabbar'),focusedTab=bar?[...bar.querySelectorAll('.tab')].indexOf(document.activeElement):-1;
 this.setBaseChrome(view);
 if(bar){
  const measure=()=>{if(bar.classList.contains('show'))document.documentElement.style.setProperty('--tabbar-footprint',bar.getBoundingClientRect().height+'px');};
  if(!this._tabbarObserver&&typeof ResizeObserver==='function'){this._tabbarObserver=new ResizeObserver(measure);this._tabbarObserver.observe(bar);}
  measure();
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
  {key:'convert',icon:'exchange',label:'Converter',path:tripPath(id,'currency')},
  {key:'essentials',icon:'document',label:'Essentials',path:tripPath(id,'essentials')}
 ];
};
function app__tabs(id,active){
 const items=this.tabItems(id),selected=items.some(item=>item.key===active)?active:'trip';
 return items.map(({key,icon,label,path})=>'<a class="tab'+(key===selected?' active':'')+'" data-tab="'+key+'" '+(key===selected?'aria-current="page"':'')+' href="#'+esc(path)+'"><span class="tab-selection">'+(key==='map'?svg(icon):cIcon(icon))+'<span>'+label+'</span></span></a>').join('');
};
function app_openEssentials(t){
 if(t?.id)this.router.go(tripPath(t.id,'essentials'));
};
function app_openDayInformation(t,i){
 const d=t.days[i]||{},checks=Array.isArray(d.checklist)?d.checklist:[],saved=Storage.getJSON('chk_'+t.id+'_'+i,[]);
 const ui=this.sheet('<div class="sheet-title-row"><h3>'+esc(d.title||'Day information')+'</h3><button id="closeDayInfo" class="icon-btn" aria-label="Close">'+cIcon('close')+'</button></div>'+
  (typeof d.note==='string'?'<p>'+esc(d.note)+'</p>':'')+
  (checks.length?'<div class="day-checklist">'+checks.map((x,k)=>'<label class="check-row"><input type="checkbox" data-check="'+k+'" '+(saved.includes(k)?'checked':'')+'><span>'+esc(x)+'</span></label>').join('')+'</div>':'<p class="muted">No checklist was included for this day.</p>')+
  '<div class="menu-list"><button id="shareDay">'+cIcon('arrow')+'Share this day</button><button id="editDayJSON">'+svg('code')+'Paste or edit this day’s JSON</button><button id="editDayPlan">'+svg('pencil')+'Edit day and stops</button></div>');
 ui.sheet.dataset.autosave='true';
 ui.$('#closeDayInfo').onclick=ui.close;
 ui.$('#shareDay').onclick=()=>{ui.close();this.openDayShare(t,i);};
 ui.sheet.querySelectorAll('[data-check]').forEach(c=>c.onchange=()=>{const values=[...ui.sheet.querySelectorAll('[data-check]:checked')].map(x=>+x.dataset.check);try{Storage.setJSON('chk_'+t.id+'_'+i,values);}catch(e){c.checked=!c.checked;toast(e.message);}});
 ui.$('#editDayJSON').onclick=()=>{ui.close();this.openDayJsonEditor(t,i,()=>this.router.resolve({instant:true,keepScroll:true}));};
 ui.$('#editDayPlan').onclick=()=>{ui.close();this.router.go(tripPath(t.id,'day/'+(i+1)+'/edit'));};
 return ui;
};
function app_openStopDetails(t,i,j){
 const s=t.days[i].timeline[j],p=s.stopInfo||{};
 const place=ItineraryModel.projectDay(t.days[i],t)[j]||{};
 const values=[['Location',ItineraryModel.locationLabel(s,place)],['Notes',s.note],['Parking',p.parking],['Opening hours',p.hours],['Duration',p.duration],['Tip',p.tip]];
 if(p.fee!=null)values.push(['Entry',typeof p.fee==='object'?fmtMoney(p.fee.chf,t.baseCurrency)+(p.fee.note?' · '+p.fee.note:''):fmtMoney(p.fee,t.baseCurrency)]);
 const url=ItineraryModel.directions(s);
 const book=s.bookLink&&companionURL(s.bookLink.url);
 const ui=this.sheet('<div class="sheet-title-row"><h3>'+esc(s.label||'Stop details')+'</h3><button class="icon-btn" id="closeStop" aria-label="Close">'+cIcon('close')+'</button></div>'+
  (s.time?'<p class="detail-time">'+esc(s.time)+'</p>':'')+values.filter(x=>x[1]!=null&&x[1]!=='').map(([label,value])=>'<div class="essential-item"><h4>'+label+'</h4><p>'+esc(value)+'</p></div>').join('')+
  (book?'<a class="essential-link" href="'+esc(book)+'" target="_blank" rel="noopener">'+esc(s.bookLink.label||'Booking')+' '+cIcon('arrow')+'</a>':'')+
  '<div class="sheet-actions">'+(url?'<a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener">'+cIcon('arrow')+'Directions</a>':'')+'<button class="btn ghost" id="editStopInfo">Edit stop</button></div>');
 ui.$('#closeStop').onclick=ui.close;
 ui.$('#editStopInfo').onclick=()=>{ui.close();this.openStopForm(t,i,j,()=>this.router.resolve({instant:true,keepScroll:true}));};
 this.attachTicketDetails?.(ui,t,i,j);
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

export { CompanionTripView, app__tabs, app_applyChrome, app_openCompanionTools, app_openDayInformation, app_openEssentials, app_openStopDetails, app_tabItems };
