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
  const range=companionRange(trip),count=trip.days?.length||0;
  return [range,count?count+' '+(count===1?'day':'days'):''].filter(Boolean).join(' · ');
 }
});

class TripLibraryView extends View {
 constructor(app,p){super(app,p);this.title='Your trips';this.companion=true;}
 build(){const el=super.build();el.classList.add('companion-view','trip-library-view');return el;}
 render(){
  const trips=this.app.store.list();
  return '<header class="trip-library-header"><h1>Your trips</h1><div class="trip-library-header-actions"><button class="library-icon-button" id="libraryNew" aria-label="New trip">'+cIcon('plus')+'</button><button class="library-icon-button" id="libraryOptions" aria-label="Trip library options">'+cIcon('dots')+'</button></div></header>'+
   (trips.length?'<ul class="trip-library-list">'+trips.map(t=>'<li><a class="library-trip" data-trip="'+esc(t.id)+'" href="#'+esc(TripLibraryModel.path(this.app,t))+'"><span class="library-trip-copy"><strong>'+esc(t.name||'Untitled trip')+'</strong><span>'+esc(TripLibraryModel.metadata(t))+'</span></span>'+cIcon('chevron')+'</a></li>').join('')+'</ul>':'<section class="trip-library-empty"><div aria-hidden="true">'+cIcon('folder')+'</div><h2>Start with your itinerary</h2><p>Open a trip file, or create your first trip.</p></section>')+
   '<div class="trip-library-import"><button class="library-import-button" id="chooseFile">'+cIcon('folder')+'<span>'+(trips.length?'Import itinerary':'Choose from Files')+'</span></button><input type="file" id="initialFile" accept=".json,application/json" hidden><p class="import-error" id="importError" role="alert"></p><button class="library-text-button" id="pasteTrip">Paste itinerary JSON</button></div>'+
   '<footer class="trip-library-footer"><button class="library-text-button" id="restoreBackup">Restore a backup</button></footer>';
 }
 open(id){const trip=this.app.store.get(id);if(trip)this.app.router.go(TripLibraryModel.path(this.app,trip));}
 mount(){
  this.el.querySelector('#libraryNew').onclick=()=>this.app.openTripForm(null,id=>this.open(id));
  this.el.querySelector('#libraryOptions').onclick=()=>this.app.openTripLibraryOptions();
  const input=this.el.querySelector('#initialFile'),button=this.el.querySelector('#chooseFile');
  button.onclick=()=>input.click();
  input.onchange=async()=>{
   if(!input.files?.[0])return;
   const file=input.files[0];button.disabled=true;this.el.querySelector('#importError').textContent='';
   try{const raw=await file.text(),id=await AppData.write(()=>this.app.importTripJSON(raw));if(this.app.router.current===this)this.open(id);}
   catch(error){if(this.el.isConnected)this.el.querySelector('#importError').textContent=error.message||'Could not import this itinerary.';}
   finally{input.value='';button.disabled=false;}
  };
  this.el.querySelector('#pasteTrip').onclick=()=>this.app.openImport(id=>{if(id)this.open(id);});
  this.el.querySelector('#restoreBackup').onclick=()=>this.app.openRestore();
 }
}

function app_openTripSwitcher(){return this.router.go('/trips');};
function app_openTripLibraryOptions(){
 const hasTrips=this.store.list().length>0;
 const ui=this.sheet('<div class="sheet-title-row"><h3>Trip library</h3><button class="icon-btn" id="libraryClose" aria-label="Close">'+cIcon('close')+'</button></div><div class="menu-list">'+
  '<button id="backupAll">'+cIcon('document')+'<span>Back up all data</span></button><button id="savedTickets">'+cIcon('ticket')+'<span>Saved tickets</span></button><button id="libraryTheme">'+svg('moon')+'<span>Switch appearance</span></button></div>');
 ui.$('#libraryClose').onclick=ui.close;
 ui.$('#backupAll').onclick=()=>this.exportBackup();
 ui.$('#savedTickets').onclick=()=>{ui.close();this.openSavedTickets();};
 ui.$('#libraryTheme').onclick=()=>{ui.close();this.toggleTheme();};
 if(!hasTrips)ui.$('#backupAll').setAttribute('aria-description','Includes any saved tickets on this device.');
};

export { TripLibraryModel, TripLibraryView, app_openTripLibraryOptions, app_openTripSwitcher };
