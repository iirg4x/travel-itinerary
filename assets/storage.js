class Storage {
  static get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  static set(k,v){ try{ localStorage.setItem(k,v); }catch(e){ throw new Error('Could not save on this device. Check available storage and try again.'); } }
  static getJSON(k,fb){ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):fb; }catch(e){ return fb; } }
  static setJSON(k,v){ Storage.set(k, JSON.stringify(v)); }
}

export { Storage };
