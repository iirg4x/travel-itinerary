import { openAppSettings } from './trip-utilities.js';
import { isoLocal } from './dates.js';
import { View } from './router.js';
import { AppData } from './storage-repository.js';
import { cIcon, companionRange, tripPath } from './trip-presenters.js';
import { esc, svg } from './ui-primitives.js';

/* Your trips is the full app entry point; saved trip context never bypasses it. */
'use strict';
const TripLibraryModel=Object.freeze({
 launch(hash){return !hash||hash==='#'||hash==='#/'?'#/trips':hash;},
 day(app,trip){
  const count=trip?.days?.length||0,saved=app.lastDay(trip.id);
  if(Number.isInteger(saved)&&saved>=0&&saved<count)return saved;
  if(count){const today=isoLocal(),current=trip.days.findIndex((_,i)=>isoLocal(trip.dayDate(i))===today);if(current>=0)return current;}
  return 0;
 },
 path(app,trip){return tripPath(trip.id,'day/'+(this.day(app,trip)+1));},
 metadata(trip){
  const a=trip.start,b=trip.end;
  if(Number.isFinite(+a)&&Number.isFinite(+b)&&a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()!==b.getDate()){
   return a.toLocaleDateString('en-US',{month:'short',day:'numeric'})+' – '+b.getDate()+', '+b.getFullYear();
  }
  return companionRange(trip,'month-first');
 },
 cover(trip){
  const name=[trip.country,trip.name].filter(value=>typeof value==='string').join(' ').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
  const matches=[[/\b(?:switzerland|schweiz|suisse|svizzera|swiss)\b/,'switzerland'],[/\b(?:austria|osterreich|austrian)\b/,'austria'],[/\b(?:japan|japanese|nippon)\b/,'japan']].filter(([pattern])=>pattern.test(name));
  return matches.length===1?matches[0][1]:'default';
 }

});

class TripLibraryView extends View {
 constructor(app,p){super(app,p);this.title='Your Trips';this.companion=true;}
 build(){const el=super.build();el.classList.add('companion-view','trip-library-view');return el;}
 render(){
  const trips=this.app.store.list();
  const unreadable=Object.keys(this.app.store.trips||{}).length-trips.length;
  return '<header class="trip-library-header"><h1>Your Trips</h1><button type="button" class="library-settings" id="librarySettings" aria-label="App settings" aria-haspopup="dialog">'+cIcon('settings')+'</button></header>'+
   (unreadable>0?'<div class="library-recovery" role="status">Some saved trips could not be displayed. Your data is still on this device. <button type="button" id="recoverTrips">Download original trip data</button></div>':'')+
   (trips.length?'<ul class="trip-library-list">'+trips.map(t=>'<li><button type="button" class="library-trip" data-trip="'+esc(t.id)+'">'+
    '<img class="library-cover" src="./assets/trip-covers/'+TripLibraryModel.cover(t)+'.webp" alt="" draggable="false" width="480" height="320" decoding="async">'+
    '<span class="library-trip-copy"><strong>'+esc(t.name||'Untitled trip')+'</strong><span>'+esc(TripLibraryModel.metadata(t))+'</span></span>'+cIcon('chevron')+'</button></li>').join('')+'</ul>':
    '<section class="trip-library-empty"><div aria-hidden="true">'+cIcon('folder')+'</div><h2>Start with your itinerary</h2><p>Import a trip, or create your first one.</p></section>');
 }
 renderActionBar(){
  const actions=[['libraryNew','plus','New trip'],['libraryImport','importFile','Import'],['backupAll','downloadFile','Back up all data']];
  return actions.map(([id,icon,label],index)=>'<button type="button" class="tab library-bar-action'+(index===0?' library-bar-primary':'')+'" id="'+id+'"><span class="tab-selection">'+cIcon(icon)+'<span>'+label+'</span></span></button>').join('');
 }
 open(id){const trip=this.app.store.get(id);if(trip)this.app.router.go(TripLibraryModel.path(this.app,trip));}
 openImportMenu(){
  const ui=this.app.sheet('<div class="sheet-title-row"><h3>Import</h3><button type="button" class="icon-btn" id="libraryClose" aria-label="Close">'+cIcon('close')+'</button></div>'+
   '<div class="menu-list"><button type="button" id="chooseFile">'+cIcon('folder')+'Choose from Files</button>'+
   '<button type="button" id="pasteTrip">'+cIcon('document')+'Paste itinerary JSON</button>'+
   '<button type="button" id="restoreBackup">'+cIcon('downloadFile')+'Restore a backup</button>'+
   '<button type="button" id="openJapanExample">'+svg('map')+'Open Japan example</button></div>'+
   '<input type="file" id="initialFile" accept=".json,application/json" hidden><p class="import-error" id="importError" role="alert"></p>');
  const input=ui.$('#initialFile'),button=ui.$('#chooseFile'),error=ui.$('#importError');
  ui.$('#libraryClose').onclick=ui.close;
  button.onclick=()=>input.click();
  input.onchange=async()=>{
   if(!input.files?.[0])return;
   const file=input.files[0];button.disabled=true;error.textContent='';
   try{
    const raw=await file.text();
    const id=await AppData.writeModal(ui,()=>this.app.importTripJSON(raw));
    if(id&&this.app.router.current===this){ui.close();this.open(id);}
   }catch(reason){if(ui.isCurrent())error.textContent=reason.message||'Could not import this itinerary.';}
   finally{input.value='';button.disabled=false;}
  };
  ui.$('#pasteTrip').onclick=()=>this.app.openImport(id=>{if(id)this.open(id);});
  ui.$('#restoreBackup').onclick=()=>this.app.openRestore();
  const example=ui.$('#openJapanExample');
  example.onclick=async()=>{
   example.disabled=true;error.textContent='';
   try{
    const response=await fetch('./assets/examples/japan-example.json');
    if(!response.ok)throw new Error('Could not load the Japan example.');
    const raw=await response.json();
    const id=await AppData.writeModal(ui,()=>{
     this.app.store.refreshFromStorage();
     const copies=this.app.store.list().filter(trip=>trip.exampleTemplate===raw.exampleTemplate);
     const saved=copies.find(trip=>trip.exampleRevision===raw.exampleRevision);
     // Updated examples are separate copies; never overwrite an earlier plan or its progress.
     return saved?.id||this.app.importTripJSON(copies.length?{...raw,name:raw.name+' (hotel pins)'}:raw);
    });
    if(id&&this.app.router.current===this){ui.close();this.open(id);}
   }catch(reason){if(ui.isCurrent())error.textContent=reason.message||'Could not open the Japan example.';}
   finally{example.disabled=false;}
  };
 }
 mount(){
  const recover=this.el.querySelector('#recoverTrips');
  if(recover)recover.onclick=()=>this.app.download('itinerary-recovery.json',localStorage.getItem('trips_v1'));
  this.el.querySelectorAll('button[data-trip]').forEach(button=>button.onclick=()=>this.open(button.dataset.trip));
  this.el.querySelector('#librarySettings').onclick=()=>openAppSettings(this.app);
  const bar=document.getElementById('tabbar');
  bar.querySelector('#libraryNew').onclick=()=>this.app.openTripForm(null,id=>this.open(id));
  bar.querySelector('#libraryImport').onclick=()=>this.openImportMenu();
  bar.querySelector('#backupAll').onclick=()=>this.app.exportBackup();
 }
}

function app_openTripSwitcher(){return this.router.go('/trips');};
export { TripLibraryModel, TripLibraryView, app_openTripSwitcher };
