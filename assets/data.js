/* Data compatibility and transfer utilities. Existing localStorage keys remain authoritative. */
'use strict';

ICONS.folder = ICONS.folder || '<path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/><path d="M3 9h18"/>';

const AppData = {
  format: 'travel-itinerary-backup',
  version: 1,
  owns(key) {
    return /^(trips_v1|active_trip|last_route|theme|fx_cache|expenses_.+|prep_.+|chk_.+|lastday_.+|conv_from_.+|conv_to_.+|visited_.+)$/.test(key);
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
  validateBackup(raw) {
    const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!value || value.format !== this.format || value.version !== this.version || !value.storage || typeof value.storage !== 'object' || Array.isArray(value.storage)) {
      throw new Error('Choose a full itinerary backup. A trip-only JSON file belongs in Import itinerary.');
    }
    const storage = value.storage;
    for (const [key, entry] of Object.entries(storage)) {
      if (!this.owns(key) || typeof entry !== 'string') throw new Error('This backup contains an unsupported storage entry.');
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
  return merged;
};

/* Publish staged trip edits only after all persistent writes succeed. */
TripStore.prototype.add = function (obj) {
  const trip = this.normalizeTrip(obj);
  const trips = { ...this.trips, [trip.id]: trip };
  AppData.commit({ trips_v1: JSON.stringify(trips) });
  this.trips = trips;
  return trip.id;
};
TripStore.prototype.update = function (id, obj) {
  if (!this.trips[id]) throw new Error('Trip not found.');
  const trips = { ...this.trips, [id]: { ...obj, id } };
  AppData.commit({ trips_v1: JSON.stringify(trips) });
  this.trips = trips;
};
TripStore.prototype.remove = function (id) {
  if (!this.trips[id]) return;
  const trips = { ...this.trips };
  delete trips[id];
  const writes = { trips_v1: JSON.stringify(trips), ['expenses_' + id]: '' };
  if (Storage.get('active_trip') === id) writes.active_trip = Object.keys(trips)[0] || '';
  AppData.commit(writes);
  this.trips = trips;
  if (this._sessionActive === id) this._sessionActive = Object.keys(trips)[0] || null;
};

App.prototype.deleteDayWithProgress = function (tripId, index) {
  const original = this.store.trips[tripId];
  if (!original || !Number.isInteger(index) || !original.days[index]) throw new Error('Day not found.');
  const next = { ...original, days: original.days.slice() };
  next.days.splice(index, 1);
  const trips = { ...this.store.trips, [tripId]: next };
  const writes = { trips_v1: JSON.stringify(trips) }, removals = [];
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
  AppData.commit(writes, false, removals);
  this.store.trips = trips;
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
  stage.trips = { ...this.store.trips };
  let lastId;
  inputs.forEach(input => {
    const trip = stage.normalizeTrip(input);
    stage.trips[trip.id] = trip;
    lastId = trip.id;
  });
  AppData.commit({ trips_v1: JSON.stringify(stage.trips), active_trip: lastId });
  this.store.trips = stage.trips;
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
  this.store.trips = JSON.parse(storage.trips_v1);
  this.store._sessionActive = null;
  this._sessionLastDays = new Map();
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
  ui.$('#impGo').addEventListener('click', () => {
    try {
      if (!ui.$('#impText').value.trim()) throw new Error('Choose a file or paste itinerary JSON.');
      const id = this.importTripJSON(ui.$('#impText').value);
      ui.close(); toast('Itinerary imported');
      if (onDone) onDone(id); else this.router.go('/trip/' + encodeURIComponent(id) + '/overview');
    } catch (error) { ui.$('#impError').textContent = error.message || 'Import failed.'; }
  });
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
  day.timeline.forEach(stop => {
    if (!stop._visitId) {
      const old = oldStops.find(value => value.time === stop.time && value.label === stop.label && (value.placeQuery || '') === (stop.placeQuery || ''));
      if (old && old._visitId) stop._visitId = old._visitId;
    }
  });
  const next = { ...original, days: original.days.slice() };
  next.days[index] = day;
  const trips = { ...this.store.trips, [tripId]: next };
  const key = 'chk_' + tripId + '_' + index;
  const existing = Storage.get(key);
  const writes = { trips_v1: JSON.stringify(trips) };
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
  AppData.commit(writes);
  this.store.trips = trips;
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
  const app = this;
  const previous = app._activeSheet;
  const pending = app._pendingSheetFocus;
  const handoff = previous || (pending && pending.returnRoute === location.hash ? pending : null);
  const previousFocus = handoff ? handoff.returnFocus : document.activeElement;
  const previousFocusId = handoff ? handoff.returnFocusId : (previousFocus && previousFocus.id);
  const previousFocusKey = handoff ? handoff.returnFocusKey : ['data-expense-id', 'data-details', 'data-visit'].map(attribute => ({ attribute, value: previousFocus && previousFocus.getAttribute && previousFocus.getAttribute(attribute) })).find(key => key.value != null);
  const returnRoute = handoff ? handoff.returnRoute : location.hash;
  const focusToken = {};
  app._sheetFocusToken = focusToken;
  app._pendingSheetFocus = null;
  const backdropOpacity = previous && previous.back.isConnected ? getComputedStyle(previous.back).opacity : '0';
  if (previous) previous.close({ immediate: true, restoreFocus: false, keepScrollLock: true });

  const back = h('<div class="sheet-backdrop"></div>');
  const sheet = h('<div class="sheet" role="dialog" aria-modal="true" tabindex="-1"><div class="sheet-grip"></div>' + innerHTML + '</div>');
  const heading = sheet.querySelector('h1,h2,h3');
  if (heading) { heading.id = heading.id || 'sheet-title-' + uid(); sheet.setAttribute('aria-labelledby', heading.id); }
  else sheet.setAttribute('aria-label', 'Trip details');
  sheet.querySelectorAll('.form-row').forEach(row => {
    const label = row.querySelector('label');
    const field = row.querySelector('input,select,textarea');
    if (label && field) { field.id = field.id || 'field-' + uid(); label.htmlFor = field.id; }
  });

  let phase = 'opening', animations = [];
  let resolveClosed;
  const closed = new Promise(resolve => { resolveClosed = resolve; });
  const isCurrent = () => app._activeSheet === ui && phase !== 'closing' && phase !== 'closed' && sheet.isConnected;
  const focus = selector => {
    if (!isCurrent()) return false;
    const target = typeof selector === 'string' ? sheet.querySelector(selector) : (selector || sheet);
    if (!target || !sheet.contains(target) || typeof target.focus !== 'function') return false;
    target.focus({ preventScroll: true });
    return true;
  };
  const cancelMotion = () => { animations.forEach(animation => animation.cancel()); animations = []; };
  const animate = (sheetFrames, backdropFrames) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || typeof sheet.animate !== 'function') return null;
    const timing = { duration: 180, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' };
    animations = [sheet.animate(sheetFrames, timing), back.animate(backdropFrames, timing)];
    return Promise.all(animations.map(animation => animation.finished.catch(() => {})));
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
    cancelMotion();
    removeListeners();
    back.remove(); sheet.remove();
    if (app._activeSheet === ui) {
      app._activeSheet = null;
      if (!options.keepScrollLock) document.body.classList.remove('no-scroll');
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
    resolveClosed();
  };
  const close = options => {
    // Event handlers may pass a MouseEvent; only named lifecycle options matter.
    options = options && typeof options === 'object' ? options : {};
    if (phase === 'closed') return closed;
    if (options.immediate) { finish(options); return closed; }
    if (phase === 'closing') return closed;
    const sheetStyle = getComputedStyle(sheet), backStyle = getComputedStyle(back);
    const fromSheet = { opacity: sheetStyle.opacity, transform: sheetStyle.transform };
    const fromBackdrop = { opacity: backStyle.opacity };
    phase = 'closing';
    cancelMotion();
    delete sheet.dataset.dirty;
    sheet.classList.add('closing'); back.classList.add('closing');
    sheet.inert = true;
    removeListeners();
    const motion = animate([fromSheet, { opacity: 0, transform: 'translateY(24px)' }], [fromBackdrop, { opacity: 0 }]);
    if (motion) motion.then(() => { if (phase === 'closing') finish(options); });
    else finish(options);
    return closed;
  };
  const requestClose = () => { if (sheet.dataset.dirty !== 'true' || confirm('Discard your unsaved changes?')) close(); };
  const pop = () => close({ immediate: true, restoreFocus: false });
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
  const ui = { back, sheet, close, requestClose, focus, isCurrent, closed, returnFocus: previousFocus, returnFocusId: previousFocusId, returnFocusKey: previousFocusKey, returnRoute, $: selector => sheet.querySelector(selector) };
  app._activeSheet = ui;
  sheet.addEventListener('input', markDirty);
  sheet.addEventListener('change', markDirty);
  back.addEventListener('click', requestClose);
  document.addEventListener('keydown', keydown);
  window.addEventListener('popstate', pop);
  document.body.append(back, sheet);
  document.body.classList.add('no-scroll');
  focus();
  // A menu-to-editor handoff is one continuous sheet surface. Fading a
  // replacement from zero would briefly expose the page between the two.
  const motion = handoff ? null : animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'translateY(0)' }], [{ opacity: backdropOpacity }, { opacity: 1 }]);
  if (motion) motion.then(() => { if (phase === 'opening' && app._activeSheet === ui) { phase = 'open'; cancelMotion(); } });
  else phase = 'open';
  return ui;
};
window.__hasUnsavedEdits = () => !!document.querySelector('.sheet[data-dirty="true"]');
