/* Travel companion. Existing storage and secondary routes stay compatible. */
'use strict';
function cIcon(name){
 const paths={
 list:'<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
 wallet:'<path d="M4 7V5l13-3v5M4 7h16v14H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><path d="M16 12h6v5h-6z"/>',
 exchange:'<path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4"/>',
 down:'<path d="m6 9 6 6 6-6"/>',chevron:'<path d="m9 5 7 7-7 7"/>',arrow:'<path d="M6 18 18 6M6 6h12v12"/>',
 document:'<path d="M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h8"/>',
 plus:'<path d="M12 4v16M4 12h16"/>',dots:'<circle cx="4" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="20" cy="12" r="1"/>',
 check:'<path d="m5 12 4 4L19 6"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
 bed:'<path d="M3 4v17M21 12v9M3 17h18M3 9h6v8M9 10h9a3 3 0 0 1 3 3v4"/>',
 food:'<path d="M4 3v6q3 4 6 0V3M7 3v18M18 3v18M18 3q-6 6 0 10"/>',
 train:'<rect x="5" y="2" width="14" height="17" rx="4"/><path d="M5 12h14M9 19l-3 3M15 19l3 3M9 6h6"/><circle cx="9" cy="15" r=".7"/><circle cx="15" cy="15" r=".7"/>',
 ticket:'<path d="m2 7 10-5 10 5H2ZM4 21h16M6 9v9M12 9v9M18 9v9"/>',
 folder:'<path d="M2 6h8l2 3h10v12H2zM2 6V3h8l2 3h10v3"/>'
 };
 return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.document)+'</svg>';
}
function companionURL(value){ if(typeof value!=='string'||!/^https?:\/\//i.test(value.trim()))return '';try{const u=new URL(value,location.href);return /^https?:$/.test(u.protocol)?u.href:'';}catch(e){return '';} }
function companionVisits(id){const value=Storage.getJSON('visited_'+id,{});return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}
function companionFee(value,currency){try{return new Intl.NumberFormat('en',{style:'currency',currency:currency||'EUR',maximumFractionDigits:2}).format(Number(value));}catch(e){return fmtMoney(value,currency);}}
function tripPath(id,tail){return '/trip/'+encodeURIComponent(id)+'/'+tail;}
function companionRange(t){
 const a=t.start,b=t.end;
 if(isNaN(a)||isNaN(b)) return '';
 const month=new Intl.DateTimeFormat('en',{month:'short'});
 return a.getMonth()===b.getMonth()&&a.getFullYear()===b.getFullYear()
  ? a.getDate()+'–'+b.getDate()+' '+month.format(b)+' '+b.getFullYear()
  : a.toLocaleDateString('en',{day:'numeric',month:'short'})+' – '+b.toLocaleDateString('en',{day:'numeric',month:'short',year:'numeric'});
}
function companionDayIndex(app,t){
 const today=window.isoLocal(), current=t.days.findIndex((d,i)=>window.isoLocal(t.dayDate(i))===today);
 return current>=0?current:Math.max(0,Math.min(t.dayCount-1,app.lastDay(t.id)||0));
}
class CompanionTripView extends View {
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
   const date=t.dayDate(i);return '<button class="day-choice'+(i===this.idx?' selected':'')+'" data-day="'+i+'" aria-label="'+esc(date.toLocaleDateString('en',{weekday:'long',day:'numeric',month:'long'}))+'" aria-current="'+(i===this.idx?'date':'false')+'"><span>'+date.toLocaleDateString('en',{weekday:'short'})+'</span><strong>'+date.getDate()+'</strong><small>'+date.toLocaleDateString('en',{month:'short'})+'</small></button>';
  }).join('');
  return '<header class="trip-header"><button class="trip-switch" id="tripSwitch" aria-label="Switch trip"><strong>'+esc(t.name)+cIcon('down')+'</strong><span>'+esc(companionRange(t))+'</span></button><button class="essentials-btn" id="essentialsBtn">'+cIcon('document')+'Essentials</button></header>'+
   (days.length?'<div class="day-selector" aria-label="Choose day">'+selector+'</div><div class="day-caption"><div><h2>'+esc(t.dayDate(this.idx).toLocaleDateString('en',{weekday:'long',day:'numeric',month:'long'}))+'</h2><span>Day '+(this.idx+1)+' of '+days.length+'</span></div><div class="day-view-controls"><a class="day-map-link" href="#'+esc(tripPath(t.id,'map/'+(this.idx+1)))+'">'+svg('map')+'<span>Map</span></a></div></div>':'')+
   '<div class="companion-timeline itinerary-groups">'+groups.map((group,gi)=>{
    const areaTitle=ItineraryModel.heading(group.area,group.entries);
    const first=group.entries[0]?.index,previous=groups[gi-1];
    const leg=previous&&previous.area&&group.area&&previous.area!==group.area?ItineraryModel.incomingLeg(d,t,first):null;
    const departure=leg?.leaveBy;
    const departureDate=departure&&departure.date!==window.isoLocal(t.dayDate(this.idx))?' · '+departure.date:'';
    const travel=leg?'<div class="itinerary-leg"><span>'+esc(leg.label)+'</span>'+(departure?'<span>Leave by '+esc(departure.time+departureDate+' · '+departure.timeZone)+'</span>':'')+'</div>':'';
    return travel+'<section class="itinerary-area'+(areaTitle?' has-area':'')+'"'+(areaTitle?' aria-labelledby="area-'+gi+'"':'')+'>'+
     (areaTitle?'<h3 class="itinerary-area-title" id="area-'+gi+'">'+esc(areaTitle)+'</h3>':'')+
     group.subgroups.map((subgroup,si)=>{
      const subTitle=ItineraryModel.heading(subgroup.subarea,subgroup.entries,group.area);
      return '<div class="itinerary-subarea'+(subTitle?' has-subarea':'')+'">'+(subTitle?'<h4 class="itinerary-subarea-title">'+esc(subTitle)+'</h4>':'')+
       '<div class="itinerary-pois">'+subgroup.entries.map(({stop,index})=>this.renderStop(stop,index,next,visits,{area:group.area,subarea:subgroup.subarea})).join('')+'</div></div>';
     }).join('')+'</section>';
   }).join('')+'</div>'+
   (!stops.length?'<div class="companion-empty-day"><h2>No stops for this day</h2><p>Your imported information is available in Essentials.</p></div>':'')+
   '<button class="day-tools-link" id="dayTools">Day information '+cIcon('chevron')+'</button>';
 }
 renderStop(s,i,next,visits,context){
  const done=!!(s._visitId&&visits[s._visitId]),active=i===next;
  const url=ItineraryModel.directions(s),rowKey=s._visitId?'visit:'+s._visitId:'index:'+i,detail=active?ItineraryModel.nextContext(s,this.trip):null;
  const meta=(s.time?'<span class="stop-time">'+esc(s.time)+'</span>':'')+(active?'<span class="stop-status">Next</span>':'');
  return '<article class="companion-stop'+(active?' next-stop':'')+(done?' visited':'')+'" data-stop="'+i+'" data-stop-key="'+esc(rowKey)+'"><span class="rail-dot" aria-hidden="true"></span><div class="stop-main"><button class="stop-title" data-details="'+i+'" aria-haspopup="dialog" aria-label="Details for '+esc(s.label||'Stop')+'"'+(meta?' aria-describedby="stop-meta-'+i+'"':'')+'><span class="stop-name">'+esc(s.label||'Stop')+'</span><span class="stop-meta" id="stop-meta-'+i+'">'+meta+cIcon('chevron')+'</span>'+'</button>'+
   (detail?'<p class="next-stop-context"><span>'+esc(detail.label)+'</span> '+esc(detail.value)+'</p>':'')+
   (active&&url?'<div class="stop-actions"><a class="direction-btn" href="'+esc(url)+'" target="_blank" rel="noopener" aria-label="Directions to '+esc(s.label||'Stop')+'">'+cIcon('arrow')+'Directions</a></div>':'')+
   (this.app.renderStopTicket?.(this.trip.id,s,i)||'<button class="stop-ticket-button" data-stop-tickets="'+i+'" aria-label="Tickets for '+esc(s.label||'stop')+'" hidden></button>')+'</div><button class="visit-toggle" data-visit="'+i+'" aria-pressed="'+done+'" aria-label="'+(done?'Undo visit to ':'Mark visited: ')+esc(s.label||'Stop')+'"><span class="visit-circle">'+(done?cIcon('check'):'')+'</span><span>'+(done?'Visited':'Mark visited')+'</span></button></article>';
 }
 /* Mutation refresh has no entrance animation. Keyed row elements survive a
    regroup/reorder so the editor can apply one transform-only FLIP sequence. */
 refresh({preserveScroll=true}={}){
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
   const markers=rows.map(row=>{const position=row.getBoundingClientRect(),dot=row.querySelector('.rail-dot');return {dot,y:position.top-rect.top+29,x:dot?rect.left+7.5-position.left-dot.offsetLeft-dot.offsetWidth/2:0};});
   const points=markers.map(marker=>marker.y),start=points.length?Math.min(...points):0,end=points.length?Math.max(...points):0;
   return {area,start,length:end-start,markers};
  });
  rails.forEach(({area,start,length,markers})=>{
   area.style.setProperty('--rail-start',start+'px');area.style.setProperty('--rail-length',length+'px');area.style.setProperty('--rail-scale',String(length));
   // Subarea indentation moves the text horizontally; markers stay on the rail.
   markers.forEach(({dot,x})=>{if(dot)dot.style.transform=Math.abs(x)>.01?'translateX('+x+'px)':'';});
  });
  this._railFrame=this._editorMotionDriver||this._editorMotion?.some(motion=>motion.playState==='running'||motion.pending)?requestAnimationFrame(()=>this.layoutTimeline()):0;
 }
 unmount(){this.app.unmountTripTickets?.(this);this._editorMotionDriver=null;this._editorMotion?.forEach(motion=>motion.cancel());this._railObserver?.disconnect();if(this._railFrame)cancelAnimationFrame(this._railFrame);if(this._railResize)window.removeEventListener('resize',this._railResize);}

 mount(){
  if(!this.trip)return;
  this._railObserver?.disconnect();
  if(this._railResize)window.removeEventListener('resize',this._railResize);
  this.layoutTimeline();
  this._railFrame=requestAnimationFrame(()=>this.layoutTimeline());
  if(typeof ResizeObserver==='function'){this._railObserver=new ResizeObserver(()=>this.layoutTimeline());this.el.querySelectorAll('.itinerary-area').forEach(area=>this._railObserver.observe(area));}
  else{this._railResize=()=>this.layoutTimeline();window.addEventListener('resize',this._railResize);}
  this.el.querySelector('#tripSwitch').onclick=()=>this.app.openTripSwitcher();
  this.el.querySelector('#essentialsBtn').onclick=()=>this.app.openEssentials(this.trip,this.idx);
  this.el.querySelector('#dayTools').onclick=()=>this.app.openDayInformation(this.trip,this.idx);
  this.el.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>this.app.router.go(tripPath(this.trip.id,'day/'+(+b.dataset.day+1)),{resetScroll:true}));
  this.el.querySelectorAll('[data-details]').forEach(b=>b.onclick=()=>this.app.openStopDetails(this.trip,this.idx,+b.dataset.details));
  this.el.querySelectorAll('[data-visit]').forEach(b=>b.onclick=()=>{
   const restoreFocus=document.activeElement===b,visitIndex=b.dataset.visit;
   const staged=JSON.parse(JSON.stringify(this.app.store.trips)),raw=staged[this.trip.id],s=raw.days[this.idx].timeline[+b.dataset.visit],key='visited_'+this.trip.id;
   try{
    if(!s._visitId)s._visitId=uid();
    const visits={...companionVisits(this.trip.id)};visits[s._visitId]=!visits[s._visitId];
    AppData.commit({trips_v1:JSON.stringify(staged),[key]:JSON.stringify(visits)});
    this.app.store.trips=staged;this.trip=this.app.store.get(this.trip.id);
    if(typeof refreshTripEditor==='function')refreshTripEditor(this.app,this.trip.id);
    else this.refresh({animate:false,preserveScroll:true});
    if(restoreFocus){const control=this.el.querySelector('[data-visit="'+visitIndex+'"]');if(control)control.focus({preventScroll:true});}
   }catch(e){toast(e.message||'Could not save this visit');}
  });
  const strip=this.el.querySelector('.day-selector'),selected=this.el.querySelector('.day-choice.selected');
  if(strip&&selected)strip.scrollLeft=Math.max(0,selected.offsetLeft-strip.offsetLeft-(strip.clientWidth-selected.offsetWidth)/2);
  this.app.mountTripTickets?.(this);
 }
}
class CompanionTripsView extends View {
 constructor(app,p){super(app,p);this.title='Your itinerary';this.companion=true;}
 build(){const el=super.build();el.classList.add('companion-view','import-view');return el;}
 render(){
  const trips=this.app.store.list();
  return '<header class="import-header"><h1>'+(trips.length?'Your trips':'Your itinerary')+'</h1></header>'+
   (trips.length?'<div class="saved-trips">'+trips.map(t=>'<button class="saved-trip" data-trip="'+esc(t.id)+'"><span><strong>'+esc(t.name)+'</strong><small>'+esc(companionRange(t))+'</small></span>'+cIcon('chevron')+'</button>').join('')+'</div>':'<div class="import-intro">'+cIcon('document')+'<h2>Bring your itinerary</h2><p>Open your itinerary JSON file to get started.</p></div>')+
   '<button class="primary-action" id="chooseFile">'+cIcon('folder')+'Choose from Files</button><input type="file" id="initialFile" accept=".json,application/json" hidden><p class="import-error" id="importError" role="alert"></p>'+
   '<button class="text-action" id="pasteTrip">Paste itinerary JSON</button><button class="restore-link" id="restoreBackup">Restore a backup '+cIcon('chevron')+'</button>'+
   '<button class="text-action" id="backupAll"'+(trips.length?'':' hidden')+'>Back up all data</button><button class="text-action" id="savedTickets" hidden>Saved tickets</button>';
 }
 mount(){
  this.el.querySelectorAll('[data-trip]').forEach(b=>b.onclick=()=>{this.app.store.setActive(b.dataset.trip);this.app.router.go(tripPath(b.dataset.trip,'overview'));});
  const input=this.el.querySelector('#initialFile');
  this.el.querySelector('#chooseFile').onclick=()=>input.click();
  input.onchange=async()=>{try{if(!input.files[0])return;const id=this.app.importTripJSON(await input.files[0].text());this.app.store.setActive(id);this.app.router.go(tripPath(id,'overview'));}catch(e){this.el.querySelector('#importError').textContent=e.message;}finally{input.value='';}};
  this.el.querySelector('#pasteTrip').onclick=()=>this.app.openImport(id=>{if(id){this.app.store.setActive(id);this.app.router.go(tripPath(id,'overview'));}});
  this.el.querySelector('#restoreBackup').onclick=()=>this.app.openRestore();
  const backup=this.el.querySelector('#backupAll');if(backup)backup.onclick=()=>this.app.exportBackup();
  const tickets=this.el.querySelector('#savedTickets');tickets.onclick=()=>this.app.openSavedTickets();
  const refreshTickets=async()=>{try{const rows=await TripTickets.listAll();if(this.el?.isConnected){tickets.hidden=!rows.length;if(backup)backup.hidden=!this.app.store.list().length&&!rows.length;}}catch(_){if(this.el?.isConnected)tickets.hidden=false;}};
  this._ticketShelfCleanup?.();window.addEventListener('trip-tickets-changed',refreshTickets);this._ticketShelfCleanup=()=>window.removeEventListener('trip-tickets-changed',refreshTickets);refreshTickets();
 }
 unmount(){this._ticketShelfCleanup?.();}
}
App.prototype._routes=function(){
 this.router.add('/',()=>new CompanionTripsView(this,{}),0).add('/trips',()=>new CompanionTripsView(this,{}),0)
 .add('/trip/:id/overview',p=>new CompanionTripView(this,p),1).add('/trip/:id/days',p=>new CompanionTripView(this,p),1)
 .add('/trip/:id/day/:n',p=>new CompanionTripView(this,p),1)
 .add('/trip/:id/day/:n/edit',p=>new DayDetailView(this,p),2)
 .add('/trip/:id/summary',p=>new OverviewView(this,p),2)
 .add('/trip/:id/map',p=>new MapView(this,p),1).add('/trip/:id/map/:n',p=>new MapView(this,p),1)
 .add('/trip/:id/currency',p=>new CompactConverterView(this,p),1)
 .add('/trip/:id/spend',p=>new CompanionSpendingView(this,p),1)
 .add('/trip/:id/prep',p=>new PrepView(this,p),2);
};
const originalChrome=App.prototype.applyChrome;
App.prototype.applyChrome=function(view){
 const bar=document.querySelector('#tabbar'),focusedTab=bar?[...bar.querySelectorAll('.tab')].indexOf(document.activeElement):-1;
 originalChrome.call(this,view);
 if(bar){
  const measure=()=>{if(bar.classList.contains('show'))document.documentElement.style.setProperty('--tabbar-footprint',bar.getBoundingClientRect().height+'px');};
  if(!this._tabbarObserver&&typeof ResizeObserver==='function'){this._tabbarObserver=new ResizeObserver(measure);this._tabbarObserver.observe(bar);}
  measure();
 }
 if(focusedTab>=0)bar.querySelectorAll('.tab')[focusedTab]?.focus({preventScroll:true});
 document.body.classList.toggle('companion-chrome',!!view.companion);
 document.title=view.title+' · Itinerary';
};
App.prototype.tabItems=function(id){
 const trip=this.store.get(id),count=trip?.days?.length||0,saved=this.lastDay(id);
 const day=Number.isInteger(saved)&&saved>=0&&saved<count?saved:0;
 return [
  {key:'trip',icon:'list',label:'Trip',path:tripPath(id,'day/'+(day+1))},
  {key:'map',icon:'map',label:'Map',path:tripPath(id,count?'map/'+(day+1):'map')},
  {key:'spend',icon:'wallet',label:'Spending',path:tripPath(id,'spend')},
  {key:'convert',icon:'exchange',label:'Converter',path:tripPath(id,'currency')}
 ];
};
App.prototype._tabs=function(id,active){
 const items=this.tabItems(id),selected=items.some(item=>item.key===active)?active:'trip';
 return items.map(({key,icon,label,path})=>'<a class="tab'+(key===selected?' active':'')+'" data-tab="'+key+'" '+(key===selected?'aria-current="page"':'')+' href="#'+esc(path)+'"><span class="tab-selection">'+(key==='map'?svg(icon):cIcon(icon))+'<span>'+label+'</span></span></a>').join('');
};
App.prototype.start=function(){
 if(!location.hash){
  const id=this.store.activeId();let dest=Storage.get('last_route')||'';
  try{const match=dest.match(/^\/trip\/([^/]+)/);if(match&&!this.store.get(decodeURIComponent(match[1])))dest='';}catch(e){dest='';}
  if(id){
   const t=this.store.get(id),today=t.days.some((d,i)=>window.isoLocal(t.dayDate(i))===window.isoLocal());
   if(today||!dest||dest==='/trips'||dest==='/')dest=tripPath(id,'overview');
  }else dest='/trips';
  history.replaceState(null,'','#'+(dest||'/trips'));
 }
 this.router.resolve();this.fx.refresh();
};
App.prototype.openTripSwitcher=function(){
 const trips=this.store.list(),ui=this.sheet('<h3>Your trips</h3><div class="menu-list">'+trips.map(t=>'<button data-open-trip="'+esc(t.id)+'">'+cIcon('list')+'<span>'+esc(t.name)+'</span>'+cIcon('chevron')+'</button>').join('')+'<button id="switchTickets">'+cIcon('document')+'Saved tickets</button><button id="switchImport">'+cIcon('folder')+'Import another itinerary</button><button id="switchBackup">'+cIcon('document')+'Back up all data</button><button id="switchRestore">'+cIcon('document')+'Restore a backup</button><button id="switchTheme">'+svg('moon')+'Switch appearance</button></div><button class="btn ghost block" id="closeSwitch">Done</button>');
 ui.$('#closeSwitch').onclick=ui.close;
 ui.$('#switchTickets').onclick=()=>{ui.close();this.openSavedTickets();};
 ui.sheet.querySelectorAll('[data-open-trip]').forEach(b=>b.onclick=()=>{ui.close();this.store.setActive(b.dataset.openTrip);this.router.go(tripPath(b.dataset.openTrip,'overview'));});
 ui.$('#switchImport').onclick=()=>{ui.close();this.openImport(id=>{if(id)this.router.go(tripPath(id,'overview'));});};
 ui.$('#switchBackup').onclick=()=>this.exportBackup();
 ui.$('#switchRestore').onclick=()=>{ui.close();this.openRestore();};
 ui.$('#switchTheme').onclick=()=>this.toggleTheme();
};
App.prototype.openEssentials=function(t,day){
 const safeLink=(url,label)=>{url=companionURL(url);return url?'<a class="essential-link" href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(label)+' '+cIcon('arrow')+'</a>':'';};
 const hotels=(t.hotels||[]).map(x=>'<div class="essential-item"><strong>'+esc(x.name)+'</strong><p>'+esc([x.nights,x.loc].filter(Boolean).join(' · '))+'</p>'+safeLink(x.url,'Booking details')+'</div>').join('');
 const bookings=(t.bookings||[]).map(x=>safeLink(x.url,x.label||'Booking')).join('');
 const ui=this.sheet('<div class="sheet-title-row"><h3>Essentials</h3><button class="icon-btn" id="closeEssentials" aria-label="Close">'+cIcon('close')+'</button></div>'+
  (hotels?'<h4>Where you’re staying</h4>'+hotels:'')+(bookings?'<h4>Bookings</h4>'+bookings:'')+
  (typeof t.notes==='string'?'<p>'+esc(t.notes)+'</p>':'')+
  (!hotels&&!bookings&&!t.notes?'<p class="muted">No trip-wide bookings or accommodation were included in this itinerary.</p>':'')+
  '<div class="menu-list essential-tools"><button id="essentialDay">'+cIcon('list')+'Day information & checklist</button><button id="essentialPrep">'+cIcon('document')+'Pre-departure checklist</button><button id="essentialTools">'+cIcon('dots')+'Trip tools</button><button id="essentialTheme">'+svg('moon')+'Switch appearance</button></div>');
 ui.$('#closeEssentials').onclick=ui.close;
 ui.$('#essentialDay').onclick=()=>{ui.close();this.openDayInformation(t,day);};
 ui.$('#essentialPrep').onclick=()=>{ui.close();this.router.go(tripPath(t.id,'prep'));};
 ui.$('#essentialTools').onclick=()=>{ui.close();this.openCompanionTools(t,day);};
 ui.$('#essentialTheme').onclick=()=>this.toggleTheme();
};
App.prototype.openDayInformation=function(t,i){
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
};
App.prototype.openStopDetails=function(t,i,j){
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
App.prototype.openCompanionTools=function(t,i){
 const ui=this.sheet('<h3>Trip tools</h3><div class="menu-list"><button id="toolsManage">'+svg('pencil')+'Edit trip / JSON</button><button id="toolsExport">'+svg('upload')+'Export itinerary JSON</button><button id="toolsBackup">'+cIcon('document')+'Back up all data</button><button id="toolsRestore">'+cIcon('document')+'Restore a backup</button><button id="toolsMap">'+svg('map')+'Map</button><button id="toolsConvert">'+svg('exchange')+'Currency converter</button></div><button class="btn ghost block" id="closeTools">Done</button>');
 ui.$('#closeTools').onclick=ui.close;
 ui.$('#toolsManage').onclick=()=>{ui.close();this.openTripMenu(t);};
 ui.$('#toolsExport').onclick=()=>this.exportTrip(t);
 ui.$('#toolsBackup').onclick=()=>this.exportBackup();
 ui.$('#toolsRestore').onclick=()=>{ui.close();this.openRestore();};
 ui.$('#toolsMap').onclick=()=>{ui.close();this.router.go(tripPath(t.id,'map/'+(i+1)));};
 ui.$('#toolsConvert').onclick=()=>{ui.close();this.router.go(tripPath(t.id,'currency'));};
};
const companionOriginalThemeIcon=App.prototype._syncThemeIcon;
App.prototype._syncThemeIcon=function(){companionOriginalThemeIcon.call(this);companionThemeColor();};
function companionThemeColor(){const m=document.querySelector('#themeColorMeta');if(m)m.content=document.documentElement.dataset.theme==='dark'?'#09090b':'#f5f5f7';}
companionThemeColor();
// Text inputs match :focus-visible after touch too. Navigation focus is explicit.
document.documentElement.dataset.inputModality='pointer';
document.addEventListener('pointerdown',()=>{document.documentElement.dataset.inputModality='pointer';},true);
document.addEventListener('keydown',event=>{
 if(['Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(event.key)) document.documentElement.dataset.inputModality='keyboard';
},true);
let companionKeyboardOpen=false;
function companionViewport(){
 const v=window.visualViewport;
 // Normalize pinch zoom to unzoomed layout pixels. Pinching alone must not
 // become a keyboard inset, and keyboard close must still work while zoomed.
 const zoomed=!!(v && Math.abs(v.scale-1)>.01);
 const layoutHeight=document.documentElement.clientHeight || innerHeight;
 const h=v?v.height*(zoomed?v.scale:1):innerHeight;
 const active=document.activeElement;
 const textEntry=active && active.matches('textarea,select,[contenteditable="true"],input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"])');
 const reduced=layoutHeight-h>80;
 companionKeyboardOpen=!!(v && reduced && (textEntry || companionKeyboardOpen));
 // During pinch, offsetTop is zoom panning rather than keyboard displacement.
 const inset=companionKeyboardOpen?Math.max(0,layoutHeight-h-(zoomed?0:v.offsetTop)):0;
 const style=document.documentElement.style;
 style.setProperty('--layout-viewport-height',layoutHeight+'px');
 style.setProperty('--visual-viewport-height',h+'px');
 style.setProperty('--keyboard-inset',inset+'px');
 style.setProperty('--sheet-safe-bottom',companionKeyboardOpen?'0px':'env(safe-area-inset-bottom)');
 document.documentElement.dataset.keyboardOpen=String(companionKeyboardOpen);
 // Scroll the inner pane only. Scrolling the page here would displace the
 // saved itinerary position and recreate the gap around keyboard accessories.
 if(companionKeyboardOpen && textEntry && active.closest('.sheet-scroll')) requestAnimationFrame(()=>{
  if(document.activeElement!==active || !active.isConnected) return;
  const pane=active.closest('.sheet-scroll'), field=active.getBoundingClientRect(), box=pane.getBoundingClientRect();
  const header=pane.querySelector('.expense-sheet-header,.converter-header');
  const top=box.top+(header?header.getBoundingClientRect().height:0)+8;
  const bottom=box.bottom-52;
  if(field.height>bottom-top || field.top<top) pane.scrollTop+=field.top-top;
  else if(field.bottom>bottom) pane.scrollTop+=field.bottom-bottom;
 });
}
if(window.visualViewport){visualViewport.addEventListener('resize',companionViewport);visualViewport.addEventListener('scroll',companionViewport);}
window.addEventListener('resize',companionViewport);
document.addEventListener('focusin',companionViewport);
document.addEventListener('focusout',()=>queueMicrotask(companionViewport));
companionViewport();
