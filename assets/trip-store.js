import { isoLocal } from './dates.js';
import { coordinatePair } from './map-locations.js';
import { AppData } from './storage-repository.js';
import { Storage } from './storage.js';

class Trip {
  constructor(data){
    // Keep the stored JSON intact for export, including extension fields. A
    // derived property or method must never be overwritten by those fields.
    for(const key of Object.keys(data)){
      if(!(key in Trip.prototype))this[key]=data[key];
    }
    this.days = this.days || [];
  }
  get dayCount(){ return this.days.length; }
  get start(){ return new Date(this.startDate + 'T00:00:00'); }
  get end(){ return new Date(this.endDate + 'T00:00:00'); }
  dayDate(i){ const explicit = this.days[i] && this.days[i].date; if(explicit && /^\d{4}-\d{2}-\d{2}$/.test(explicit)){ const d = new Date(explicit+'T00:00:00'); if(Number.isFinite(d.getTime())) return d; } const d = new Date(this.start); d.setDate(d.getDate()+i); return d; }
  get todayIndex(){ const t = new Date(); t.setHours(0,0,0,0); return Math.round((t - this.start)/86400000); }
  get phase(){
    const ti = this.todayIndex;
    if(ti < 0) return { state:'before', n:Math.abs(ti) };
    if(ti < this.dayCount) return { state:'during', n:ti };
    return { state:'after' };
  }
}

/* ─── TripStore: load/seed/persist ─── */
class TripStore {
  constructor(){ this.trips = Storage.getJSON('trips_v1', null) || {}; this._repairIds(); this._savedTripBaseline=JSON.stringify(this.trips); }
  /* One-time repair: a past edit bug could re-slug a trip's `id` so it no longer
     matched its storage key (e.g. key "switzerland" holding id "switzerland-2"),
     which broke routes/expenses/checklist. The key is authoritative, so re-sync
     each trip's `id` back to its key. */
  _repairIds(){
    let dirty = false;
    for(const key of Object.keys(this.trips)){
      const t = this.trips[key];
      if(t && typeof t === 'object' && t.id !== key){ t.id = key; dirty = true; }
    }
    if(dirty) this.save();
  }
  save(){ Storage.setJSON('trips_v1', this.trips); this._savedTripBaseline=JSON.stringify(this.trips); }
  list(){ return Object.keys(this.trips).map(id=>this.get(id)).filter(Boolean); }
  get(id){
    const raw=Object.hasOwn(this.trips,id)&&this.trips[id];
    if(!raw||typeof raw.name!=='string'||!Array.isArray(raw.days)||
       typeof raw.startDate!=='string'||typeof raw.endDate!=='string'||
       raw.days.some(day=>!day||typeof day!=='object'||(day.timeline!=null&&
         (!Array.isArray(day.timeline)||day.timeline.some(stop=>!stop||typeof stop!=='object')))))return null;
    const trip=new Trip(raw);
    return Number.isFinite(+trip.start)&&Number.isFinite(+trip.end)?trip:null;
  }
  activeId(){ const a = this._sessionActive || Storage.get('active_trip'); if(a && this.trips[a]) return a; const f = Object.keys(this.trips)[0]; return f || null; }
  setActive(id){ this._sessionActive=id; try{ Storage.set('active_trip', id); return true; }catch(e){ return false; } }
  baseSlug(name){
    let base = String(name||'trip').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40) || 'trip';
    let id = base, n = 2;
    while(this.trips[id]) id = base + '-' + (n++);
    return id;
  }
  slug(...args){return store_slug.apply(this,args);}
  normalizeTrip(...args){return store_normalizeTrip.apply(this,args);}
  refreshFromStorage(...args){return store_refreshFromStorage.apply(this,args);}
  add(...args){return store_add.apply(this,args);}
  update(...args){return store_update.apply(this,args);}
  remove(...args){return store_remove.apply(this,args);}
  /* Validate + clean an arbitrary object into a storable trip. Throws on bad data. */
  cleanTripSchema(obj){
    if(!obj || typeof obj !== 'object') throw new Error('Not a trip object');
    const isDate = s => typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
    const name = String(obj.name||'').trim();
    if(!name) throw new Error('Trip needs a name');
    if(!isDate(obj.startDate)) throw new Error('startDate must be YYYY-MM-DD');
    if(!isDate(obj.endDate)) throw new Error('endDate must be YYYY-MM-DD');
    let id = (typeof obj.id==='string' && obj.id.trim()) ? obj.id.trim() : '';
    if(!id || (this.trips[id] && this.trips[id] !== obj)) id = this.slug(name);
    const days = Array.isArray(obj.days) ? obj.days.map(d=>{
      const timeline = Array.isArray(d&&d.timeline) ? d.timeline.map(s=>{
        const o = { time:String(s&&s.time||''), label:String(s&&s.label||'') };
        if(s&&s.note) o.note = String(s.note);
        if(s&&s.placeQuery) o.placeQuery = String(s.placeQuery);
        if(s&&s.kind) o.kind = String(s.kind);
        if(s&&s.bookLink && s.bookLink.url) o.bookLink = { label:String(s.bookLink.label||'Book'), url:String(s.bookLink.url) };
        const point=coordinatePair(s?.lat,s?.lon);
        if(point)[o.lat,o.lon]=point;
        const si = (s&&s.stopInfo && typeof s.stopInfo==='object') ? this.cleanStopInfo(s.stopInfo) : undefined;
        if(si) o.stopInfo = si;
        return o;
      }) : [];
      // Auto-build a Google Maps directions link from the stops when none was supplied.
      let routeMapUrl = (d&&typeof d.routeMapUrl==='string' && d.routeMapUrl.trim()) ? d.routeMapUrl.trim() : undefined;
      if(!routeMapUrl){
        const pts = timeline.map(s=>s.placeQuery).filter(Boolean);
        if(pts.length>=2) routeMapUrl = 'https://www.google.com/maps/dir/' + pts.map(encodeURIComponent).join('/');
      }
      const centre=coordinatePair(d?.lat,d?.lon);
      const checklist = Array.isArray(d&&d.checklist) ? d.checklist.map(c=>String(c)).filter(c=>c.trim()) : undefined;
      const costs = Array.isArray(d&&d.costs) ? d.costs.map(x=>({ n:String(x&&x.n||'').trim(), c:Number(x&&x.c)||0 })).filter(x=>x.n) : undefined;
      return {
        title: String(d&&d.title||'Untitled day'),
        date: isDate(d&&d.date) ? d.date : undefined,
        town: (d&&typeof d.town==='string' && d.town.trim()) ? d.town.trim() : undefined,
        lat: centre?.[0],
        lon: centre?.[1],
        tags: Array.isArray(d&&d.tags) ? d.tags.map(String) : [],
        routeMapUrl,
        timeline,
        checklist: (checklist && checklist.length) ? checklist : undefined,
        costs: costs ? costs : undefined
      };
    }) : [];
    const hotels = Array.isArray(obj.hotels) ? obj.hotels.map(h=>({
      nights: String(h&&h.nights||'').trim(),
      name:   String(h&&h.name||'').trim(),
      loc:    String(h&&h.loc||'').trim(),
      url:    (h&&typeof h.url==='string' && /^https?:\/\//i.test(h.url)) ? h.url.trim() : ''
    })).filter(h=>h.name) : [];
    const bookings = Array.isArray(obj.bookings) ? obj.bookings.map(b=>({
      ico:   String(b&&b.ico||'').trim(),
      label: String(b&&b.label||'').trim(),
      url:   (b&&typeof b.url==='string' && /^https?:\/\//i.test(b.url)) ? b.url.trim() : ''
    })).filter(b=>b.label && b.url) : [];
    const prep = Array.isArray(obj.prep) ? obj.prep.map(sec=>({
      title: String(sec&&sec.title||'').trim(),
      items: Array.isArray(sec&&sec.items) ? sec.items.map(it=>({
        id:   String(it&&it.id||'').trim(),
        text: String(it&&it.text||'').trim(),
        hint: String(it&&it.hint||'').trim()
      })).filter(it=>it.text) : []
    })).filter(sec=>sec.title && sec.items.length) : [];
    return {
      id, name,
      tagline: String(obj.tagline||'').trim(),
      startDate: obj.startDate, endDate: obj.endDate,
      travelers: parseInt(obj.travelers,10) || 1,
      baseCurrency: String(obj.baseCurrency||'CHF'),
      homeCurrency: String(obj.homeCurrency||'AED'),
      budget: Number(obj.budget)||0,
      tags: Array.isArray(obj.tags) ? obj.tags.map(String) : [],
      hotels,
      bookings,
      prep,
      days
    };
  }
  /* Keep only meaningful stopInfo pills (matches the AI JSON guide shape). */
  cleanStopInfo(si){
    const o = {};
    if(typeof si.parking==='string' && si.parking.trim()) o.parking = si.parking.trim();
    if(si.fee!==undefined){
      if(typeof si.fee==='number') o.fee = si.fee;
      else if(si.fee && typeof si.fee==='object' && si.fee.chf!=null) o.fee = { chf:Number(si.fee.chf), note:String(si.fee.note||'') };
    }
    if(typeof si.hours==='string' && si.hours.trim()) o.hours = si.hours.trim();
    if(typeof si.duration==='string' && si.duration.trim()) o.duration = si.duration.trim();
    if(typeof si.tip==='string' && si.tip.trim()) o.tip = si.tip.trim();
    return Object.keys(o).length ? o : undefined;
  }
  /* Build an empty trip skeleton with one blank day per date in the range. */
  blankTrip(meta){
    const t = this.normalizeTrip(Object.assign({ days:[] }, meta));
    const start = new Date(t.startDate+'T00:00:00'), end = new Date(t.endDate+'T00:00:00');
    const days = [];
    for(let d=new Date(start); d<=end; d.setDate(d.getDate()+1)){
      days.push({ title:'New day', date: isoLocal ? isoLocal(d) : d.toISOString().slice(0,10), tags:[], timeline:[] });
    }
    if(days.length) t.days = days;
    return t;
  }
}

/* ─── View base class ─── */

function store_normalizeTrip(obj,{repairStopIds=true}={}) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('A trip must be a JSON object.');
  const validDate = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + 'T12:00:00');
    return Number.isFinite(date.getTime()) && isoLocal(date) === value;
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
  const clean = this.cleanTripSchema(obj);
  const merged = { ...obj, ...clean };
  merged.days = clean.days.map((day, index) => {
    const source = obj.days[index];
    const result = { ...source, ...day };
    result.timeline = day.timeline.map((stop, stopIndex) => {
      const value = { ...source.timeline[stopIndex], ...stop };
      if(stop.lat===undefined){delete value.lat;delete value.lon;}
      if (value._visitId != null && typeof value._visitId !== 'string') delete value._visitId;
      if (value.bookLink && !/^https?:\/\//i.test(value.bookLink.url || '')) delete value.bookLink;
      return value;
    });
    if (result.routeMapUrl && !/^https?:\/\//i.test(result.routeMapUrl)) delete result.routeMapUrl;
    return result;
  });
  merged.prep=AppData.prepIds(merged.prep||[]);
  // JSON replacements defer this pass until the original plan and its
  // saved visits are available to disambiguate a pasted stop.
  if(repairStopIds)AppData.identifyStops(merged);
  // Instantiate before any staged import (including a batch) can be committed.
  const candidate=new Trip(merged);
  if(!Number.isFinite(+candidate.start)||!Number.isFinite(+candidate.end))throw Error('Trip dates are invalid.');
  return merged;
};

/* Rebase unrelated records on the newest persistent snapshot; never replace a
   trip whose original bytes no longer match the editor's view. */
function store_slug(name){
  let id=this.baseSlug(name),suffix=2,base=id;
  const retired=AppData.retiredTripIds();
  while(retired.has(id)||Object.hasOwn(this.trips,id))id=base+'-'+suffix++;
  return id;
};
function provisionTrip(store,obj){
  const trip=store.normalizeTrip(obj),retired=AppData.retiredTripIds();
  AppData.identifyStops(trip,{fill:true});
  if(retired.has(trip.id)||Object.hasOwn(store.trips,trip.id)||AppData.tripKeys(store.trips,trip.id).length) {
    const base=store.slug(trip.name);let id=base,suffix=2;
    while(retired.has(id)||Object.hasOwn(store.trips,id)||AppData.tripKeys(store.trips,id).length)id=base+'-'+suffix++;
    trip.id=id;
  }
  return trip;
}
function store_refreshFromStorage(){
  // Navigation checks for other windows' edits on every day and tab change.
  // Skip parsing the full trip library when the stored text still matches.
  if(Storage.get('trips_v1')===this._savedTripBaseline)return;
  const snapshot=AppData.tripSnapshot();
  if(snapshot.raw&&snapshot.raw!==this._savedTripBaseline)AppData.adoptTrips(this,snapshot.trips);
};
function store_add(obj) {
  const snapshot=AppData.tripSnapshot(),stage=Object.create(TripStore.prototype);
  stage.trips={...snapshot.trips};
  const trip=provisionTrip(stage,obj); stage.trips[trip.id]=trip;
  AppData.publishTrips(this,snapshot,stage.trips); return trip.id;
};
function store_update(id, obj, writes={}, removals=[]) {
  const snapshot=AppData.tripSnapshot();
  AppData.checkTrip(snapshot,id,this);
  AppData.publishTrips(this,snapshot,{...snapshot.trips,[id]:{...obj,id}},writes,removals);
};
function store_remove(id,extra={}) {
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

export { Trip, TripStore, provisionTrip, store_add, store_normalizeTrip, store_refreshFromStorage, store_remove, store_slug, store_update };
