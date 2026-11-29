/* Data compatibility and transfer utilities. Existing localStorage keys remain authoritative. */
'use strict';

ICONS.folder = ICONS.folder || '<path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/><path d="M3 9h18"/>';

const AppData = {
  format: 'travel-itinerary-backup',
  version: 1,
  pendingWrites:0,
  write(work) {
    // A read/write IDB transaction coordinates contexts even on WebKit
    // installations without Web Locks. Keep the independent coordinator
    // alive while transfer jobs stage their own ticket transactions.
    if(typeof indexedDB==='undefined') {
      const locks=typeof navigator!=='undefined'?navigator.locks:null;
      if(!locks?.request)return work();
      this.pendingWrites++;
      return locks.request('travel-itinerary-tickets',{mode:'exclusive'},work)
        .finally(()=>{this.pendingWrites--;});
    }
    this.pendingWrites++;
    if(!this.writeDb)this.writeDb=new Promise((resolve,reject)=>{
      const request=indexedDB.open('travel-itinerary-write-lock',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('lock');
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(Error('Close other itinerary windows and try saving again.'));
    }).catch(error=>{this.writeDb=null;throw error;});
    return this.writeDb.then(db=>new Promise((resolve,reject)=>{
      const tx=db.transaction('lock','readwrite'),store=tx.objectStore('lock');
      let started=false,done=false,failed=false,value;
      tx.oncomplete=()=>failed?reject(value):resolve(value);
      tx.onabort=()=>reject(value||tx.error||Error('Could not coordinate saved data.'));
      function tick(){
        const request=store.get('window-write');
        request.onsuccess=()=>{
          if(!started){
            started=true;
            try{
              const result=work();
              if(result&&typeof result.then==='function'){
                result.then(result=>{value=result;done=true;},error=>{failed=true;value=error;done=true;});
              }else{value=result;done=true;}
            }catch(error){failed=true;value=error;done=true;}
          }
          if(!done)tick();
        };
      }
      tick();
    })).finally(()=>{this.pendingWrites--;});
  },
  writeModal(ui,work){return this.write(()=>ui.isCurrent?.()===false?undefined:work());},
  owns(key) {
    return /^(trips_v1|retired_trip_ids_v1|active_trip|last_route|theme|fx_cache|expenses_.+|prep_.+|chk_.+|lastday_.+|conv_from_.+|conv_to_.+|visited_.+)$/.test(key);
  },
  snapshot() {
    const values = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (this.owns(key)) values[key] = localStorage.getItem(key);
    }
    return values;
  },
  commit(values, replaceAll = false, removeKeys = []) {
    if (Object.keys(values).some(key => !this.owns(key)) || removeKeys.some(key => !this.owns(key))) throw new Error('Unsupported app storage key.');
    const before = this.snapshot();
    try {
      if (replaceAll) Object.keys(before).forEach(key => { if (!(key in values)) localStorage.removeItem(key); });
      removeKeys.forEach(key => localStorage.removeItem(key));
      Object.entries(values).forEach(([key, value]) => localStorage.setItem(key, value));
    } catch (error) {
      try {
        Object.keys(this.snapshot()).forEach(key => { if (!(key in before)) localStorage.removeItem(key); });
        Object.entries(before).forEach(([key, value]) => localStorage.setItem(key, value));
      } catch (rollbackError) {
        throw new Error('Restore failed and the previous data could not be fully restored. Keep your backup file and retry when device storage is available.');
      }
      throw new Error('Could not save on this device. Your previous saved data is unchanged. Check available storage and try again.');
    }
  },
  tripSnapshot() {
    const raw=localStorage.getItem('trips_v1'), trips=JSON.parse(raw||'{}');
    if(!trips||typeof trips!=='object'||Array.isArray(trips))throw Error('Saved trips could not be read. Export a backup before trying again.');
    return {raw,trips};
  },
  retiredTripIds() {
    const ids=JSON.parse(localStorage.getItem('retired_trip_ids_v1')||'[]');
    if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'))throw Error('Saved trip identities could not be read.');
    return new Set(ids);
  },
  adoptTrips(store,trips) {
    store.trips=trips;
    store._savedTripBaseline=JSON.stringify(trips);
  },
  checkTrip(snapshot, id, store) {
    const baseline=store._savedTripBaseline?JSON.parse(store._savedTripBaseline):store.trips;
    const expected=baseline[id];
    if(!Object.hasOwn(snapshot.trips,id)||JSON.stringify(snapshot.trips[id])!==JSON.stringify(expected))
      throw Error('This trip changed in another window. Your draft is still here. Reopen the trip before saving again.');
  },
  publishTrips(store,snapshot,trips,values={},removals=[]) {
    if(localStorage.getItem('trips_v1')!==snapshot.raw)throw Error('Trips changed in another window. Try again.');
    this.commit({...values,trips_v1:JSON.stringify(trips)},false,removals);
    this.adoptTrips(store,trips);
  },
  tripKeys(trips,id) {
    const exact=['expenses_','lastday_','conv_from_','conv_to_','visited_'].map(prefix=>prefix+id);
    const belongs=(key,prefix)=>key.startsWith(prefix+id+'_')&&!Object.keys(trips).some(other=>other!==id&&other.startsWith(id+'_')&&key.startsWith(prefix+other+'_'));
    return Object.keys(this.snapshot()).filter(key=>exact.includes(key)||belongs(key,'chk_')||belongs(key,'prep_'));
  },
  expenseIds(records) {
    const reserved=new Set(records.map(item=>item?.id).filter(id=>typeof id==='string'&&id.trim()));
    const used=new Set();
    return records.map((item,index)=>{
      let id=item?.id;
      if(typeof id==='string'&&id.trim()&&!used.has(id)){used.add(id);return item;}
      id='legacy-expense-'+(index+1);
      while(reserved.has(id)||used.has(id))id+='-';
      used.add(id);return {...item,id};
    });
  },
  prepIds(sections) {
    const reserved=new Set(sections.flatMap(section=>(section.items||[]).map(item=>item.id).filter(Boolean))),used=new Set();
    return sections.map((section,si)=>({...section,items:(section.items||[]).map((item,ii)=>{
      let id=item.id;
      if(typeof id==='string'&&id.trim()&&!used.has(id)){used.add(id);return item;}
      id='prep-'+(si+1)+'-'+(ii+1);
      while(reserved.has(id)||used.has(id))id+='-';
      used.add(id);return {...item,id};
    })}));
  },
  validateBackup(raw) {
    const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!value || value.format !== this.format || value.version !== this.version || !value.storage || typeof value.storage !== 'object' || Array.isArray(value.storage)) {
      throw new Error('Choose a full itinerary backup. A trip-only JSON file belongs in Import itinerary.');
    }
    const storage = { ...value.storage };
    for (const [key, entry] of Object.entries(storage)) {
      if (!this.owns(key) || typeof entry !== 'string') throw new Error('This backup contains an unsupported storage entry.');
      if(key==='retired_trip_ids_v1'){
        const ids=JSON.parse(entry);
        if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!id.trim()))throw Error('Invalid retired trip identities.');
      }
      if (key === 'trips_v1' || key === 'fx_cache' || /^(expenses_|chk_|visited_)/.test(key)) {
        if (!entry && key !== 'trips_v1') continue; // Legacy deletion leaves an empty expense value.
        let parsed;
        try { parsed = JSON.parse(entry); } catch (error) { throw new Error('This backup contains invalid saved data: ' + key); }
        if (key === 'trips_v1') {
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid trips in backup.');
          for (const [id, trip] of Object.entries(parsed)) {
            this.validateSavedTrip(id, trip);
          }
        } else if (/^(expenses_|chk_)/.test(key)) {
          if (!Array.isArray(parsed)) throw new Error('Invalid list in backup: ' + key);
          if (/^expenses_/.test(key) && parsed.some(item => !item || typeof item !== 'object' || Array.isArray(item) || typeof item.cur !== 'string' || !item.cur.trim() || !['string', 'number'].includes(typeof item.amt) || !Number.isFinite(Number(item.amt)))) throw new Error('Invalid expense in backup: ' + key);
          if (/^expenses_/.test(key)) {
            const repaired=this.expenseIds(parsed);
            if(repaired.some((item,index)=>item!==parsed[index]))storage[key]=JSON.stringify(repaired);
          }
          if (/^chk_/.test(key) && parsed.some(index => !Number.isInteger(index) || index < 0)) throw new Error('Invalid checklist progress in backup: ' + key);
        } else if (/^visited_/.test(key) && (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))) throw new Error('Invalid visited status in backup.');
      }
    }
    if (!Object.prototype.hasOwnProperty.call(storage, 'trips_v1')) throw new Error('This backup does not contain saved trips.');
    return storage;
  },
  validateSavedTrip(id, trip) {
    const object = value => value && typeof value === 'object' && !Array.isArray(value);
    const list = (owner, field, objects = false) => {
      if (owner[field] == null) return;
      if (!Array.isArray(owner[field]) || (objects && owner[field].some(value => !object(value)))) throw new Error('Invalid ' + field + ' in backup.');
    };
    if (['__proto__', 'prototype', 'constructor'].includes(id) || !object(trip) || trip.id !== id || !Array.isArray(trip.days) || typeof trip.name !== 'string' || !trip.name.trim()) throw new Error('Invalid trip in backup.');
    // Validate with the import rules but keep every original raw storage value.
    const validator = Object.create(TripStore.prototype);
    validator.trips = {};
    validator.normalizeTrip(trip);
    list(trip, 'tags');
    ['hotels', 'bookings', 'prep'].forEach(field => list(trip, field, true));
    (trip.prep || []).forEach(section => list(section, 'items', true));
    trip.days.forEach(day => {
      ['tags', 'checklist'].forEach(field => list(day, field));
      list(day, 'costs', true);
      (day.timeline || []).forEach(stop => {
        if (stop.bookLink != null && !object(stop.bookLink)) throw new Error('Invalid booking in backup.');
        if (stop.stopInfo != null && !object(stop.stopInfo)) throw new Error('Invalid stop information in backup.');
        if (stop._visitId != null && typeof stop._visitId !== 'string') throw new Error('Invalid visit identity in backup.');
      });
    });
  }
};

const originalNormalizeTrip = TripStore.prototype.normalizeTrip;
TripStore.prototype.normalizeTrip = function (obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('A trip must be a JSON object.');
  const validDate = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + 'T12:00:00');
    return Number.isFinite(date.getTime()) && window.isoLocal(date) === value;
  };
  if (!validDate(obj.startDate) || !validDate(obj.endDate)) throw new Error('Trip dates must be valid YYYY-MM-DD dates.');
  if (obj.endDate < obj.startDate) throw new Error('End date is before start date.');
  if (['__proto__', 'prototype', 'constructor'].includes(obj.id)) throw new Error('Choose a different trip ID.');
  if (obj.days != null && !Array.isArray(obj.days)) throw new Error('Trip days must be an array.');
  for (const day of obj.days || []) {
    if (!day || typeof day !== 'object' || Array.isArray(day)) throw new Error('Each day must be a JSON object.');
    if (day.date && !validDate(day.date)) throw new Error('A day has an invalid date.');
    if (day.timeline != null && !Array.isArray(day.timeline)) throw new Error('Day timeline must be an array.');
    if ((day.timeline || []).some(stop => !stop || typeof stop !== 'object' || Array.isArray(stop))) throw new Error('Each stop must be a JSON object.');
  }
  const clean = originalNormalizeTrip.call(this, obj);
  const merged = { ...obj, ...clean };
  merged.days = clean.days.map((day, index) => {
    const source = obj.days[index];
    const result = { ...source, ...day };
    result.timeline = day.timeline.map((stop, stopIndex) => {
      const value = { ...source.timeline[stopIndex], ...stop };
      if (value._visitId != null && typeof value._visitId !== 'string') delete value._visitId;
      if (value.bookLink && !/^https?:\/\//i.test(value.bookLink.url || '')) delete value.bookLink;
      return value;
    });
    if (result.routeMapUrl && !/^https?:\/\//i.test(result.routeMapUrl)) delete result.routeMapUrl;
    return result;
  });
  merged.prep=AppData.prepIds(merged.prep||[]);
  return merged;
};

/* Rebase unrelated records on the newest persistent snapshot; never replace a
   trip whose original bytes no longer match the editor's view. */
const originalSlug=TripStore.prototype.slug;
TripStore.prototype.slug=function(name){
  let id=originalSlug.call(this,name),suffix=2,base=id;
  const retired=AppData.retiredTripIds();
  while(retired.has(id)||Object.hasOwn(this.trips,id))id=base+'-'+suffix++;
  return id;
};
function provisionTrip(store,obj){
  const trip=store.normalizeTrip(obj),retired=AppData.retiredTripIds();
  if(retired.has(trip.id)||Object.hasOwn(store.trips,trip.id)||AppData.tripKeys(store.trips,trip.id).length) {
    const base=store.slug(trip.name);let id=base,suffix=2;
    while(retired.has(id)||Object.hasOwn(store.trips,id)||AppData.tripKeys(store.trips,id).length)id=base+'-'+suffix++;
    trip.id=id;
  }
  return trip;
}
TripStore.prototype.refreshFromStorage=function(){
  const snapshot=AppData.tripSnapshot();
  if(snapshot.raw&&snapshot.raw!==this._savedTripBaseline)AppData.adoptTrips(this,snapshot.trips);
};
TripStore.prototype.add = function (obj) {
  const snapshot=AppData.tripSnapshot(),stage=Object.create(TripStore.prototype);
  stage.trips={...snapshot.trips};
  const trip=provisionTrip(stage,obj); stage.trips[trip.id]=trip;
  AppData.publishTrips(this,snapshot,stage.trips); return trip.id;
};
TripStore.prototype.update = function (id, obj) {
  const snapshot=AppData.tripSnapshot();
  AppData.checkTrip(snapshot,id,this);
  AppData.publishTrips(this,snapshot,{...snapshot.trips,[id]:{...obj,id}});
};
TripStore.prototype.remove = function (id,extra={}) {
  if (!Object.hasOwn(this.trips,id)) return;
  const snapshot=AppData.tripSnapshot();
  AppData.checkTrip(snapshot,id,this);
  const trips={...snapshot.trips};delete trips[id];
  const retired=AppData.retiredTripIds();retired.add(id);
  const writes={...extra,retired_trip_ids_v1:JSON.stringify([...retired])};
  if (Storage.get('active_trip')===id) writes.active_trip=Object.keys(trips)[0]||'';
  const route=Storage.get('last_route'),segment=route?.match(/^\/trip\/([^/]+)(?:\/|$)/)?.[1];
  if(segment)try{if(decodeURIComponent(segment)===id)writes.last_route='/trips';}catch(_){}
  AppData.publishTrips(this,snapshot,trips,writes,AppData.tripKeys(snapshot.trips,id));
  if(this._sessionActive===id)this._sessionActive=null;
};

App.prototype.deleteDayWithProgress = function (tripId, index) {
  const original = this.store.trips[tripId];
  if (!original || !Number.isInteger(index) || !original.days[index]) throw new Error('Day not found.');
  const calendar = new Trip(original);
  const next = { ...original, days: original.days.map((day, i) => ({ ...day, date: day.date || window.isoLocal(calendar.dayDate(i)) })) };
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

App.prototype.deleteStop = function (tripId, dayIndex, stopIndex) {
  const trip = JSON.parse(JSON.stringify(this.store.trips[tripId]));
  const day = trip.days[dayIndex];
  if (!day || !day.timeline[stopIndex]) throw new Error('Stop not found.');
  const before = day.timeline.slice();
  day.timeline.splice(stopIndex, 1);
  this.refreshDayRoute(day, before);
  this.store.update(tripId, trip);
};

App.prototype.importTripJSON = function (raw) {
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

App.prototype.exportBackup = function () {
  const storage = AppData.snapshot();
  if (!storage.trips_v1) storage.trips_v1 = JSON.stringify(this.store.trips || {});
  const backup = { format: AppData.format, version: AppData.version, exportedAt: new Date().toISOString(), storage };
  this.download('itinerary-backup-' + window.isoLocal(new Date()) + '.json', JSON.stringify(backup, null, 2));
  toast('Full backup exported');
  return backup;
};

App.prototype.restoreBackup = function (raw) {
  const storage = AppData.validateBackup(raw);
  AppData.commit(storage, true);
  return this.applyBackupStorage(storage);
};

/* In-memory activation is separate from persistent publication so ticket
   restores can commit their staged generation once, then activate that state. */
App.prototype.applyBackupStorage = function (storage) {
  AppData.adoptTrips(this.store,JSON.parse(storage.trips_v1));
  this.store._sessionActive = null;
  this._sessionLastDays = new Map();
  this._converterStates?.clear();
  this._converterDefaultTo?.clear();
  this._tripTicketRecords?.clear();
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

App.prototype.openRestore = function () {
  const ui = this.sheet(`<h3>Restore a backup</h3>
    <p class="hint">Restore your trips, spending and progress together. This replaces this app’s saved data on this device.</p>
    <button class="btn block" id="restoreChoose">${svg('folder')} Choose backup from Files</button>
    <input id="restoreFile" type="file" accept="application/json,.json" hidden>
    <p id="restoreStatus" class="hint" role="status"></p>
    <div class="sheet-actions"><button class="btn ghost block" id="restoreCancel">Cancel</button><button class="btn block" id="restoreGo" disabled>Restore backup</button></div>`);
  let raw = null;
  ui.$('#restoreChoose').addEventListener('click', () => ui.$('#restoreFile').click());
  ui.$('#restoreFile').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    raw = null;
    ui.$('#restoreGo').disabled = true;
    try {
      const text = await file.text();
      const values = AppData.validateBackup(text);
      const count = Object.keys(JSON.parse(values.trips_v1)).length;
      raw = text;
      ui.$('#restoreStatus').textContent = file.name + ' · ' + count + (count === 1 ? ' trip' : ' trips');
      ui.$('#restoreGo').disabled = false;
    } catch (error) { ui.$('#restoreStatus').textContent = error.message || 'Could not read this backup.'; }
  });
  ui.$('#restoreCancel').addEventListener('click', ui.close);
  ui.$('#restoreGo').addEventListener('click', () => {
    if (!raw) return;
    try {
      const id = this.restoreBackup(raw);
      ui.close();
      const destination = Storage.get('last_route') || (id ? '/trip/' + encodeURIComponent(id) + '/overview' : '/trips');
      this.router.go(destination);
      toast('Backup restored');
    } catch (error) { ui.$('#restoreStatus').textContent = error.message || 'Restore failed.'; }
  });
  return ui;
};

App.prototype.openImport = function (onDone) {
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

/* A single-day paste remains separate from whole-trip import. */
App.prototype.replaceDayJSON = function (tripId, index, obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || !String(obj.title || '').trim()) throw new Error('A day must have a title.');
  const original = this.store.trips[tripId];
  if (!original || !original.days[index]) throw new Error('Day not found.');
  const day = this.store.normalizeTrip({ ...original, days: [obj] }).days[0];
  const before = original.days[index];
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
  const next = { ...original, days: original.days.slice() };
  next.days[index] = day;
  const snapshot=AppData.tripSnapshot();AppData.checkTrip(snapshot,tripId,this.store);
  const trips = { ...snapshot.trips, [tripId]: next };
  const key = 'chk_' + tripId + '_' + index;
  const existing = Storage.get(key);
  const writes = {};
  if (existing) {
    const checked = Storage.getJSON(key, []);
    const used = new Set();
    const remapped = checked.map(oldIndex => {
      const text = (before.checklist || [])[oldIndex];
      const newIndex = (day.checklist || []).findIndex((value, i) => value === text && !used.has(i));
      if (newIndex >= 0) used.add(newIndex);
      return newIndex;
    }).filter(i => i >= 0);
    writes[key] = JSON.stringify(remapped);
  }
  AppData.publishTrips(this.store,snapshot,trips,writes);
  return index;
};

App.prototype.refreshDayRoute = function (day, previousTimeline) {
  const route = timeline => {
    const points = (timeline || []).map(stop => stop.placeQuery).filter(Boolean);
    return points.length >= 2 ? 'https://www.google.com/maps/dir/' + points.map(encodeURIComponent).join('/') : undefined;
  };
  if (!day.routeMapUrl || day.routeMapUrl === route(previousTimeline)) {
    const next = route(day.timeline);
    if (next) day.routeMapUrl = next; else delete day.routeMapUrl;
  }
};

/* One sheet owns focus and motion at a time, including during replacement. */
App.prototype.sheet = function (innerHTML) {
  const app=this, invokedFocus=document.activeElement;
  // Let a visible page transition finish; forcing it to its end caused a cut
  // whenever a fast second tap opened a sheet. Callers can still bind immediately.
  const backgroundReady=Promise.all([app.router?.whenTransitionEnds?.(),
    ...[...document.querySelectorAll('.spending-view')].map(element=>AppMotion.whenFadeEnds?.(element))]);
  const previous = app._activeSheet;
  const navigationBarrier=previous?.departingForNavigation ? previous.closed : previous?.navigationBarrier;
  const pending = app._pendingSheetFocus;
  const handoff = (previous && !previous.departingForNavigation ? previous : null) || (pending && pending.returnRoute === location.hash ? pending : null);
  const previousFocus=handoff?handoff.returnFocus:invokedFocus;
  const previousFocusId = handoff ? handoff.returnFocusId : (previousFocus && previousFocus.id);
  const previousFocusKey = handoff ? handoff.returnFocusKey : ['data-expense-id', 'data-details', 'data-visit'].map(attribute => ({ attribute, value: previousFocus && previousFocus.getAttribute && previousFocus.getAttribute(attribute) })).find(key => key.value != null);
  const returnRoute = handoff ? handoff.returnRoute : location.hash;
  const focusToken = {};
  app._sheetFocusToken = focusToken;
  app._pendingSheetFocus = null;
  // Keep every visible predecessor painted during rapid replacements. The next
  // sheet slides over them; a taller predecessor moves only as far as needed to
  // be covered. There is no empty frame or second backdrop between sheets.
  let retained=previous?.retainForReplacement?.({keepBackdrop:true}) || [];

  // Reuse the painted tint during replacement, including an interrupted fade.
  const inheritedBackdrop=retained.length?previous?.handoffBackdrop?.():null;
  const back = inheritedBackdrop || h('<div class="sheet-backdrop"></div>');
  if(!inheritedBackdrop)back.style.opacity='0';
  const sheet = h('<div class="sheet" role="dialog" aria-modal="true" tabindex="-1"><div class="sheet-scroll"><div class="sheet-grip"></div>' + innerHTML + '</div></div>');
  const heading = sheet.querySelector('h1,h2,h3');
  if (heading) { heading.id = heading.id || 'sheet-title-' + uid(); sheet.setAttribute('aria-labelledby', heading.id); }
  else sheet.setAttribute('aria-label', 'Trip details');
  sheet.querySelectorAll('.form-row').forEach(row => {
    const label = row.querySelector('label');
    const field = row.querySelector('input,select,textarea');
    if (label && field) { field.id = field.id || 'field-' + uid(); label.htmlFor = field.id; }
  });

  let phase='opening', animations=[], motionToken=0, navigationExit=false;
  let ownsBackdrop=true,backdropAnimation=null;
  let waiting=true, queuedFocus=null;
  let resolveClosed;
  const ownClosed = new Promise(resolve => { resolveClosed = resolve; });
  // A second rapid route must also wait for the first route's still-visible
  // predecessor, even if this new sheet has not started opening yet.
  const closed = navigationBarrier ? Promise.all([ownClosed,navigationBarrier]).then(()=>{}) : ownClosed;
  const isCurrent = () => app._activeSheet === ui && phase !== 'closing' && phase !== 'closed' && sheet.isConnected;
  const focus = selector => {
    if (!isCurrent()) return false;
    const target = typeof selector === 'string' ? sheet.querySelector(selector) : (selector || sheet);
    if (!target || !sheet.contains(target) || typeof target.focus !== 'function') return false;
    if(waiting){queuedFocus=target;return true;}
    target.focus({ preventScroll: true });
    return true;
  };
  const cancelMotion=()=>{motionToken++;animations.forEach(animation=>animation.cancel());animations=[];};
  const animate=(sheetFrames,duration=AppMotion.duration)=>{
    if(AppMotion.reduced() || typeof sheet.animate!=='function')return null;
    const timing={duration,easing:AppMotion.easing,fill:'both'};
    // The backdrop stays still throughout a sheet slide.
    animations = [sheet.animate(sheetFrames, timing)];
    return Promise.all(animations.map(animation => animation.finished.catch(() => {})));
  };
  const freezeBackdrop=()=>{
    if(!ownsBackdrop)return;
    const opacity=back.isConnected?getComputedStyle(back).opacity:back.style.opacity;
    const animation=backdropAnimation;backdropAnimation=null;
    if(opacity!=='')back.style.opacity=opacity;
    animation?.cancel();
  };
  const tint=(to,duration)=>{
    if(!ownsBackdrop)return null;
    freezeBackdrop();
    const from=Number(back.style.opacity||0);
    if(AppMotion.reduced() || typeof back.animate!=='function' || Math.abs(to-from)<.001){back.style.opacity=String(to);return null;}
    const animation=back.animate([{opacity:from},{opacity:to}],{duration,easing:AppMotion.easing,fill:'both'});
    backdropAnimation=animation;
    return animation.finished.catch(()=>{}).then(()=>{
      if(backdropAnimation!==animation)return;
      back.style.opacity=String(to);backdropAnimation=null;animation.cancel();
    });
  };
  const handoffBackdrop=()=>{
    if(!ownsBackdrop||!back.isConnected)return null;
    freezeBackdrop();ownsBackdrop=false;return back;
  };
  const removeListeners = () => {
    document.removeEventListener('keydown', keydown);
    window.removeEventListener('popstate', pop);
    sheet.removeEventListener('input', markDirty);
    sheet.removeEventListener('change', markDirty);
    back.removeEventListener('click', requestClose);
  };
  const finish = (options = {}) => {
    if (phase === 'closed') return;
    const focused = document.activeElement;
    const mayRestoreFocus = focused === document.body || focused === document.documentElement || sheet.contains(focused);
    phase = 'closed';
    if(app._closingSheet===ui)app._closingSheet=null;
    cancelMotion();
    removeListeners();
    freezeBackdrop();if(ownsBackdrop)back.remove();sheet.remove();
    if(typeof OverlayScroll!=='undefined')OverlayScroll.release(sheet);
    const predecessors=retained;retained=[];
    predecessors.forEach(item=>item.close({immediate:true,restoreFocus:false,keepScrollLock:true}));
    if (app._activeSheet === ui) {
      app._activeSheet = null;
      if (options.restoreFocus !== false && mayRestoreFocus) {
        // Callers may synchronously refresh the current view after close().
        // Resolve its replacement control before the next paint, even when
        // Reduce Motion removes the sheet immediately.
        app._pendingSheetFocus = ui;
        queueMicrotask(() => {
          if (app._pendingSheetFocus === ui) app._pendingSheetFocus = null;
          if (app._sheetFocusToken !== focusToken || app._activeSheet || location.hash !== returnRoute) return;
          const currentFocus = document.activeElement;
          if (currentFocus !== document.body && currentFocus !== document.documentElement) return;
          let target = previousFocus && previousFocus.isConnected && !previousFocus.closest('.sheet') ? previousFocus : null;
          if (!target && previousFocusId) target = document.getElementById(previousFocusId);
          if (!target && previousFocusKey) target = [...document.querySelectorAll('[' + previousFocusKey.attribute + ']')].find(element => element.getAttribute(previousFocusKey.attribute) === previousFocusKey.value);
          if (!target && previousFocusKey && previousFocusKey.attribute === 'data-expense-id') target = document.getElementById('addExpBtn');
          if (!target || target.closest('.sheet')) target = document.querySelector('#tabbar a[aria-current="page"]') || document.querySelector('#outlet');
          if (target && typeof target.focus === 'function') {
            if (target.id === 'outlet' && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
            target.focus({ preventScroll: true });
          }
        });
      }
    }
    if(!options.keepScrollLock && !document.querySelector('.sheet') && !document.querySelector('.pdf-overlay'))document.body.classList.remove('no-scroll');
    resolveClosed();
  };
  const retainForReplacement=({keepBackdrop=false}={})=>{
    // Router owns this exit and is awaiting closed. Retaining it would make a
    // new sheet wait on a route that in turn waits for that retained sheet.
    if(phase==='closed' || navigationExit)return [];
    const predecessors=retained;retained=[];
    if(waiting){finish({restoreFocus:false,keepScrollLock:true});return predecessors;}
    // A caller may have started close() earlier in this same click handler.
    // Freeze its actual painted position instead of finishing/cancelling to zero.
    const transform=getComputedStyle(sheet).transform;
    cancelMotion();sheet.style.transform=transform;
    phase='retained';if(app._closingSheet===ui)app._closingSheet=null;sheet.inert=true;delete sheet.dataset.dirty;
    sheet.classList.remove('closing');removeListeners();freezeBackdrop();if(!keepBackdrop)back.remove();
    return [...predecessors,ui];
  };
  const coverWith=(height,duration)=>{
    if(phase==='closed')return;
    const transform=getComputedStyle(sheet).transform;
    const y=transform==='none'?0:new DOMMatrixReadOnly(transform).m42;
    cancelMotion();sheet.style.transform=transform;
    // Its upper edge ends at or below the incoming edge, so removing it once
    // covered cannot expose a leftover strip of the outgoing form.
    const target=Math.max(y,sheet.offsetHeight-height,0);
    animate([{transform},{transform:'translateY('+target+'px)'}],duration);
  };
  const close = options => {
    // Event handlers may pass a MouseEvent; only named lifecycle options matter.
    options = options && typeof options === 'object' ? options : {};
    if (phase === 'closed') return closed;
    // Confirmed multi-store restore must finish publication before an exit can
    // expose editable old data. Router already awaits this same closed promise.
    if (sheet.dataset.dismissLocked === 'true') return closed;
    if(options.forNavigation)navigationExit=true;
    if(options.immediate){finish(options);return closed;}
    if(phase==='closing')return closed;
    const fromSheet={transform:getComputedStyle(sheet).transform};
    const y=fromSheet.transform==='none'?0:new DOMMatrixReadOnly(fromSheet.transform).m42;
    const remaining=Math.max(0,Math.min(1,1-y/Math.max(1,sheet.offsetHeight)));
    phase = 'closing';app._closingSheet=ui;cancelMotion();delete sheet.dataset.dirty;
    sheet.classList.add('closing');back.classList.add('closing');
    sheet.inert = true;removeListeners();
    const token=motionToken;
    const departures=retained.map(item=>item.close({restoreFocus:false,keepScrollLock:true}));
    const duration=AppMotion.duration*remaining;
    const motion=waiting?null:animate([fromSheet,{transform:'translateY(100%)'}],duration);
    const backdropExit=waiting?null:tint(0,duration);
    if(motion || backdropExit || departures.length)Promise.all([...departures,motion,backdropExit]).then(()=>{if(phase==='closing' && token===motionToken)finish(options);});
    else finish(options);
    return closed;
  };
  const requestClose = () => { if (sheet.dataset.dirty !== 'true' || confirm('Discard your unsaved changes?')) close(); };
  // A changed hash is admitted by Router before it closes this sheet.
  const pop = () => {if(location.hash===returnRoute)requestClose();};
  const markDirty = () => { if (isCurrent() && sheet.dataset.autosave !== 'true') sheet.dataset.dirty = 'true'; };
  const keydown = event => {
    if (!isCurrent()) return;
    if (event.key === 'Escape') { event.preventDefault(); requestClose(); }
    if (event.key === 'Tab') {
      const focusable = [...sheet.querySelectorAll('button:not([disabled]),a[href],input:not([hidden]),textarea,select,summary,[tabindex="0"]')].filter(el => !el.hidden && el.getClientRects().length);
      if (!focusable.length) { event.preventDefault(); focus(); return; }
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === sheet)) { event.preventDefault(); focus(last); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); focus(first); }
    }
  };
  const ui = { back, sheet, close, requestClose, focus, isCurrent, closed, departed:closed, navigationBarrier, get departingForNavigation(){return navigationExit;}, retainForReplacement, handoffBackdrop, coverWith, returnFocus: previousFocus, returnFocusId: previousFocusId, returnFocusKey: previousFocusKey, returnRoute, $: selector => sheet.querySelector(selector) };
  app._activeSheet = ui;
  sheet.addEventListener('input', markDirty);
  sheet.addEventListener('change', markDirty);
  back.addEventListener('click', requestClose);
  document.addEventListener('keydown', keydown);
  window.addEventListener('popstate', pop);
  sheet.style.visibility='hidden';sheet.inert=true;document.body.append(sheet);
  if(typeof OverlayScroll!=='undefined')OverlayScroll.acquire(sheet);
  // A replacement keeps exactly one backdrop throughout its slide.
  if(retained.length)sheet.before(back);
  document.body.classList.add('no-scroll');
  const open=()=>{
    if(phase!=='opening' || app._activeSheet!==ui)return;
    waiting=false;sheet.inert=false;sheet.style.removeProperty('visibility');
    if(!back.isConnected)sheet.before(back);
    focus(queuedFocus||sheet);
    retained.forEach(item=>item.coverWith(sheet.offsetHeight,AppMotion.duration));
    const motion=animate([{transform:'translateY(100%)'},{transform:'translateY(0)'}]);
    const backdropEntry=tint(1,AppMotion.duration);
    const arrived=()=>{
      if(phase!=='opening' || app._activeSheet!==ui)return;
      phase='open';cancelMotion();sheet.style.removeProperty('transform');
      const predecessors=retained;retained=[];
      predecessors.forEach(item=>item.close({immediate:true,restoreFocus:false,keepScrollLock:true}));
    };
    if(motion || backdropEntry)Promise.all([motion,backdropEntry]).then(arrived);else arrived();
  };
  backgroundReady.then(open);
  return ui;
};
window.__hasUnsavedEdits = () => !!document.querySelector('.sheet[data-dirty="true"]');
