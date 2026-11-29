import { AppData } from './storage-repository.js';
import { TripStore } from './trip-store.js';

/* Validate and repair supported local backup envelopes without writing. */
function validateBackupEnvelope(raw) {
    const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!value || value.format !== AppData.format || value.version !== AppData.version || !value.storage || typeof value.storage !== 'object' || Array.isArray(value.storage)) {
      throw new Error('Choose a full itinerary backup. A trip-only JSON file belongs in Import itinerary.');
    }
    const storage = { ...value.storage };
    for (const [key, entry] of Object.entries(storage)) {
      if (!AppData.owns(key) || typeof entry !== 'string') throw new Error('This backup contains an unsupported storage entry.');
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
            validateSavedTrip(id, trip);
          }
        } else if (/^(expenses_|chk_)/.test(key)) {
          if (!Array.isArray(parsed)) throw new Error('Invalid list in backup: ' + key);
          if (/^expenses_/.test(key) && parsed.some(item => !item || typeof item !== 'object' || Array.isArray(item) || typeof item.cur !== 'string' || !item.cur.trim() || !['string', 'number'].includes(typeof item.amt) || !Number.isFinite(Number(item.amt)))) throw new Error('Invalid expense in backup: ' + key);
          if (/^expenses_/.test(key)) {
            const repaired=AppData.expenseIds(parsed);
            if(repaired.some((item,index)=>item!==parsed[index]))storage[key]=JSON.stringify(repaired);
          }
          if (/^chk_/.test(key) && parsed.some(index => !Number.isInteger(index) || index < 0)) throw new Error('Invalid checklist progress in backup: ' + key);
        } else if (/^visited_/.test(key) && (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))) throw new Error('Invalid visited status in backup.');
      }
    }
    if (!Object.prototype.hasOwnProperty.call(storage, 'trips_v1')) throw new Error('This backup does not contain saved trips.');
    return storage;
}

function validateSavedTrip(id, trip) {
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

export { validateBackupEnvelope, validateSavedTrip };
