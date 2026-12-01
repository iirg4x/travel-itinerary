/* Persistent writes, record identity, and cross-window coordination. */
const AppData = {
  format: 'travel-itinerary-backup',
  version: 1,
  pendingWrites:0,
  syncEnabledKey:'itinerary_sync_enabled_v1',
  syncBaselineKey:'itinerary_sync_baseline_v1',
  linkedRestoreMessage:'This app is linked to sync. To inspect or restore a backup, open the app in a separate browser profile where sync has never been turned on.',
  hasSyncLink(){
    return localStorage.getItem(this.syncEnabledKey)!==null||localStorage.getItem(this.syncBaselineKey)!==null;
  },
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
    return /^(trips_v1|tickets_generation_v1|retired_trip_ids_v1|active_trip|last_route|theme|fx_cache|expenses_.+|prep_.+|chk_.+|lastday_.+|conv_from_.+|conv_to_.+|visited_.+)$/.test(key);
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
    // Restore is a replacement, not a set of ordinary device edits. Even if
    // signed out, the saved sync baseline would treat omissions as deletes.
    if(replaceAll&&this.hasSyncLink())throw Error(this.linkedRestoreMessage);
    if (Object.keys(values).some(key => !this.owns(key)) || removeKeys.some(key => !this.owns(key))) throw new Error('Unsupported app storage key.');
    const before = this.snapshot();
    try {
      if (replaceAll) Object.keys(before).forEach(key => { if (!(key in values)) localStorage.removeItem(key); });
      removeKeys.forEach(key => localStorage.removeItem(key));
      Object.entries(values).forEach(([key, value]) => localStorage.setItem(key, value));
      if(replaceAll||Object.keys(values).concat(removeKeys).some(key=>key==='trips_v1'||/^(expenses_|visited_)/.test(key)))
        globalThis.dispatchEvent?.(new Event('itinerary-records-changed'));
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
  }
};

export { AppData };
