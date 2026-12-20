import { isoLocal } from './dates.js';
import { FX } from './exchange-rates.js';
import { AppData } from './storage-repository.js';
import { Storage } from './storage.js';
import { Trip, TripStore, provisionTrip } from './trip-store.js';
import { svg, toast } from './ui-primitives.js';

/* Data compatibility and transfer utilities. Existing localStorage keys remain authoritative. */
'use strict';

function app_deleteDayWithProgress(tripId, index) {
  const original = this.store.trips[tripId];
  if (!original || !Number.isInteger(index) || !original.days[index]) throw new Error('Day not found.');
  const calendar = new Trip(original);
  const next = { ...original, days: original.days.map((day, i) => ({ ...day, date: day.date || isoLocal(calendar.dayDate(i)) })) };
  next.days.splice(index, 1);
  const snapshot=AppData.tripSnapshot();AppData.checkTrip(snapshot,tripId,this.store);
  const trips = { ...snapshot.trips, [tripId]: next };
  const writes = {}, removals = [];
  for (let i = index; i < original.days.length; i++) {
    const key = 'chk_' + tripId + '_' + i;
    const source = i + 1 < original.days.length ? Storage.get('chk_' + tripId + '_' + (i + 1)) : null;
    if (source == null) removals.push(key); else writes[key] = source;
  }
  const remap = value => Math.max(0, Math.min(next.days.length - 1, value > index ? value - 1 : value));
  const selected = this.lastDay(tripId);
  const remapped = selected == null || !Number.isFinite(selected) ? null : remap(selected);
  if (remapped != null) writes['lastday_' + tripId] = String(remapped);
  const route = Storage.get('last_route');
  const match = route && route.match(/^\/trip\/([^/]+)\/day\/(\d+)(\/edit)?$/);
  if (match) {
    let routeId; try { routeId = decodeURIComponent(match[1]); } catch (_) {}
    if (routeId === tripId) writes.last_route = '/trip/' + encodeURIComponent(tripId) + '/day/' + (remap(Number(match[2]) - 1) + 1) + (match[3] || '');
  }
  AppData.publishTrips(this.store,snapshot,trips,writes,removals);
  if (!this._sessionLastDays) this._sessionLastDays = new Map();
  this._sessionLastDays.set(tripId, remapped);
  return remapped;
};

function app_deleteStop(tripId, dayIndex, stopIndex) {
  const trip = JSON.parse(JSON.stringify(this.store.trips[tripId]));
  const day = trip.days[dayIndex];
  if (!day || !day.timeline[stopIndex]) throw new Error('Stop not found.');
  const before = day.timeline.slice();
  day.timeline.splice(stopIndex, 1);
  this.refreshDayRoute(day, before);
  this.store.update(tripId, trip);
};

function app_importTripJSON(raw) {
  const obj = typeof raw === 'string' ? this._parseImport(raw) : raw;
  if (obj && obj.format === AppData.format) throw new Error('Use Restore a backup for this file.');
  const inputs = Array.isArray(obj) ? obj : [obj];
  if (!inputs.length) throw new Error('No itineraries found.');
  const stage = Object.create(TripStore.prototype);
  const snapshot=AppData.tripSnapshot();
  stage.trips = { ...snapshot.trips };
  let lastId;
  inputs.forEach(input => {
    const trip = provisionTrip(stage,input);
    stage.trips[trip.id] = trip;
    lastId = trip.id;
  });
  AppData.publishTrips(this.store,snapshot,stage.trips,{active_trip:lastId});
  this.store._sessionActive = lastId;
  return lastId;
};

/* In-memory activation is separate from persistent publication so ticket
   restores can commit their staged generation once, then activate that state. */
function app_applyBackupStorage(storage) {
  AppData.adoptTrips(this.store,JSON.parse(storage.trips_v1));
  this.store._sessionActive = null;
  this._sessionLastDays = new Map();
  this._converterStates?.clear();
  this._converterDefaultTo?.clear();
  this._spendingStates?.clear();
  // Reading positions belong to the previous data, not the restored backup.
  if (this.router) {
    this.router._scrollPositions?.clear();
    this.router._scrollKey = null;
    this.router._renderPath = null;
  }
  this.fx = new FX();
  const theme = storage.theme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
  this._syncThemeIcon();
  return this.store.activeId();
};

function app_openImport(onDone) {
  const ui = this.sheet(`<h3>Import itinerary</h3>
    <p class="hint">Open your itinerary JSON file. Existing trips and spending stay on this device.</p>
    <button class="btn block" id="impChoose">${svg('folder')} Choose from Files</button>
    <input id="impFile" type="file" accept="application/json,.json" hidden>
    <p id="impFileName" class="hint" role="status"></p>
    <div class="form-row"><label for="impText">Or paste itinerary JSON</label><textarea id="impText" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="Paste your itinerary here"></textarea></div>
    <p id="impError" class="hint" role="alert"></p>
    <details class="import-help"><summary>JSON format help</summary><button class="btn ghost block" id="impCopyPrompt">${svg('copy')} Copy AI JSON guide</button></details>
    <div class="sheet-actions"><button class="btn ghost block" id="impCancel">Cancel</button><button class="btn block" id="impGo">Import itinerary</button></div>`);
  ui.$('#impChoose').addEventListener('click', () => ui.$('#impFile').click());
  ui.$('#impFile').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      ui.$('#impText').value = await file.text();
      ui.$('#impFileName').textContent = file.name;
      ui.$('#impError').textContent = '';
    } catch (error) { ui.$('#impError').textContent = 'Could not read this file.'; }
  });
  ui.$('#impCopyPrompt').addEventListener('click', () => {
    fetch('./AI_JSON_GUIDE.md').then(response => { if (!response.ok) throw new Error(); return response.text(); })
      .then(text => this.copyText(text)).then(() => toast('JSON guide copied')).catch(() => toast('Could not load the JSON guide'));
  });
  ui.$('#impCancel').addEventListener('click', ui.close);
  ui.$('#impGo').addEventListener('click', () => AppData.writeModal(ui,() => {
    try {
      if (!ui.$('#impText').value.trim()) throw new Error('Choose a file or paste itinerary JSON.');
      const id = this.importTripJSON(ui.$('#impText').value);
      ui.close(); toast('Itinerary imported');
      if (onDone) onDone(id); else this.router.go('/trip/' + encodeURIComponent(id) + '/overview');
    } catch (error) { ui.$('#impError').textContent = error.message || 'Import failed.'; }
  }));
  return ui;
};

// Checkboxes are device-local. Serialize one intent with edits to the plan,
// never a whole stale set of ticks from the currently displayed sheet.
function mountDayChecklist(app,trip,index,root){
  const key='chk_'+trip.id+'_'+index,day=trip.days[index];
  const fields=[...root.querySelectorAll('.check-row input[type="checkbox"]')];
  const read=()=>new Set(Storage.getJSON(key,[]));
  const paint=()=>{
    const saved=read();
    fields.forEach((field,i)=>{
      field.checked=saved.has(i);
      field.closest('.check-row').classList.toggle('done',field.checked);
    });
  };
  const checkDay=()=>{
    const current=AppData.currentTrip(app.store,trip.id);
    if(JSON.stringify(current.days[index])!==JSON.stringify(day))throw Error('This day changed. Reopen the trip before checking an item.');
  };
  fields.forEach((field,i)=>field.onchange=()=>{
    const checked=field.checked;
    return AppData.writeAction(()=>{
      checkDay();
      const saved=read();
      if(checked)saved.add(i);else saved.delete(i);
      Storage.setJSON(key,[...saved].sort((a,b)=>a-b));
      paint();
    },message=>{paint();toast(message);});
  });
  const refresh=event=>{
    if(event.key!==key&&event.key!=='trips_v1'&&event.key!==null)return;
    try{checkDay();paint();}
    catch{
      fields.forEach(field=>field.disabled=true);
      toast('This day changed in another window. Reopen the trip.');
    }
  };
  window.addEventListener('storage',refresh);
  return ()=>window.removeEventListener('storage',refresh);
}

function preserveDayStops(before,day) {
  const oldStops = before.timeline || [];
  // Match unchanged occurrences one-to-one. Two stops can share every visible
  // field or coordinate without sharing their saved visited identity.
  const consumed = new Set(), claimedIds = new Set(day.timeline.map(stop => stop._visitId).filter(Boolean));
  day.timeline.filter(stop => stop._visitId).forEach(stop => {
    const index = oldStops.findIndex((old, i) => !consumed.has(i) && old._visitId === stop._visitId);
    if (index >= 0) consumed.add(index);
  });
  day.timeline.forEach(stop => {
    if (stop._visitId) return;
    const index = oldStops.findIndex((old, i) => !consumed.has(i) && (!old._visitId || !claimedIds.has(old._visitId)) && old.time === stop.time && old.label === stop.label && (old.placeQuery || '') === (stop.placeQuery || ''));
    if (index < 0) return;
    consumed.add(index);
    const old = oldStops[index];
    if (old._visitId) { stop._visitId = old._visitId; claimedIds.add(old._visitId); }
  });
  updateDerivedDayRoute(day,oldStops);
}

// Prefer a supplied identifier, then match unique days across the entire
// replacement. Never transfer a tick solely because two days share an index.
function matchDays(previous,next){
  const pairs=new Map(),used=new Set();
  for(const key of [d=>d.id,d=>d.date&&JSON.stringify([d.date,d.title]),d=>d.title,d=>d.date]){
    const unique=(days,skip)=>{
      const result=new Map();
      days.forEach((day,i)=>{
        const value=key(day);
        if(value&&!skip.has(i))result.set(value,result.has(value)?null:i);
      });
      return result;
    };
    const old=unique(previous,pairs),fresh=unique(next,used);
    for(const [value,i] of old){
      const j=fresh.get(value);
      if(i==null||j==null)continue;
      if(previous[i].id&&next[j].id&&previous[i].id!==next[j].id)continue;
      pairs.set(i,j);used.add(j);
    }
  }
  return pairs;
}

// Match every occurrence, including unchecked ones. Otherwise the second
// "Water" can become the first "Water" when a new task is inserted.
function remapChecks(before,after,checked){
  const indices=(list,text)=>list.flatMap((value,i)=>text===value?[i]:[]);
  const saved=[],ambiguous=[];
  for(const i of checked){
    const text=before[i],old=indices(before,text),next=indices(after,text);
    if(!next.length)continue;
    if(next.length!==old.length){ambiguous.push(text);continue;}
    saved.push(next[old.indexOf(i)]);
  }
  return {saved:saved.sort((a,b)=>a-b),ambiguous};
}

// A pasted stop can precede its original. Prefer a unique match on the
// original day, then a unique match anywhere in a reordered itinerary.
function copiedStopOwners(original,next,pairs,onlyDay,visits){
  const old=new Map(),occurrences=new Map(),owners=new Map();
  original.days.forEach((day,i)=>(day.timeline||[]).forEach(stop=>{
    if(stop._visitId)old.set(stop._visitId,{stop,day:pairs.get(i)});
  }));
  next.days.forEach((day,i)=>(day.timeline||[]).forEach(stop=>{
    const id=stop._visitId;
    if(!id)return;
    if(!occurrences.has(id))occurrences.set(id,[]);
    occurrences.get(id).push({stop,day:i});
  }));
  let ambiguous=false;
  for(const [id,rows] of occurrences){
    if(rows.length<2||onlyDay!=null&&rows.some(row=>row.day!==onlyDay))continue;
    const previous=old.get(id);
    const matching=previous?rows.filter(({stop})=>['label','time','placeQuery','lat','lon'].every(
      field=>(stop[field]??'')===(previous.stop[field]??''))):[];
    const sameDay=matching.filter(row=>row.day===previous.day);
    const match=sameDay.length===1?sameDay[0]:matching.length===1?matching[0]:null;
    if(match)owners.set(id,match.stop);
    else if(Object.hasOwn(visits,id)&&visits[id])ambiguous=true;
  }
  if(ambiguous&&!confirm('Some visited stops share an ID. Keep the visit on the first occurrence of each and leave the other copies unchecked?'))
    throw Error('Changes not saved. Your draft is still here.');
  return owners;
}

function replaceTripPlan(store,id,next,onlyDay){
  const original=store.trips[id],writes={},removals=[];
  const pairs=onlyDay==null?matchDays(original.days,next.days):new Map([[onlyDay,onlyDay]]);
  const key=i=>'chk_'+id+'_'+i;
  let uncertain=0;
  original.days.forEach((day,i)=>{
    if(onlyDay!=null&&i!==onlyDay)return;
    const j=pairs.get(i),target=next.days[j];
    if(target)preserveDayStops(day,target);
    const checked=Storage.getJSON(key(i),[]);
    if(Storage.get(key(i))!=null)removals.push(key(i));
    if(!checked.length)return;
    if(!target){uncertain+=checked.length;return;}
    const {saved,ambiguous}=remapChecks(day.checklist||[],target.checklist||[],checked);
    uncertain+=ambiguous.length;
    if(saved.length)writes[key(j)]=JSON.stringify(saved);
  });
  if(uncertain&&!confirm('Could not match '+uncertain+' checked item(s) to the edited days. Save and clear those checks?'))throw Error('Changes not saved. Your draft is still here.');
  const visits=Storage.getJSON('visited_'+id,{});
  const owners=copiedStopOwners(original,next,pairs,onlyDay,visits);
  AppData.identifyStops(next,{onlyDay,visits,owners});
  store.update(id,next,writes,removals);
}

/* A single-day paste remains separate from whole-trip import. */
function app_replaceDayJSON(tripId, index, obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || !String(obj.title || '').trim()) throw new Error('A day must have a title.');
  const original = this.store.trips[tripId];
  if (!original || !original.days[index]) throw new Error('Day not found.');
  const next = { ...original, days: original.days.slice() };
  next.days[index] = this.store.normalizeTrip({ ...original, days: [obj] },{repairStopIds:false}).days[0];
  replaceTripPlan(this.store,tripId,next,index);
  return index;
};

function updateDerivedDayRoute (day, previousTimeline) {
  const route = timeline => {
    const points = (timeline || []).map(stop => stop.placeQuery).filter(Boolean);
    return points.length >= 2 ? 'https://www.google.com/maps/dir/' + points.map(encodeURIComponent).join('/') : undefined;
  };
  if (!day.routeMapUrl || day.routeMapUrl === route(previousTimeline)) {
    const next = route(day.timeline);
    if (next) day.routeMapUrl = next; else delete day.routeMapUrl;
  }
};

export { app_applyBackupStorage, app_deleteDayWithProgress, app_deleteStop, app_importTripJSON, app_openImport, app_replaceDayJSON, matchDays, mountDayChecklist, remapChecks, replaceTripPlan, updateDerivedDayRoute };
