import { Storage } from './storage.js';
import { CURRENCIES, FX_FALLBACK } from './ui-primitives.js';

class FX {
  static freshForMs = 36 * 60 * 60 * 1000; // The free feed updates daily; allow 12 hours of slack.
  static requestTimeoutMs = 6000;
  static timestamp(value, now = Date.now()) {
    return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= now + 5 * 60 * 1000 ? value : null;
  }
  constructor(){
    this.rates = { ...FX_FALLBACK };
    this.rateSources = Object.fromEntries(Object.keys(FX_FALLBACK).map(code=>[code,'fallback']));
    this.rateMeta = Object.create(null);
    this.live = false; this.status = 'fallback'; this.fetchedAt = null;
    const cache = Storage.getJSON('fx_cache', null);
    if(cache && cache.rates && typeof cache.rates==='object' && !Array.isArray(cache.rates)){
      const estimated = new Set(Array.isArray(cache.estimatedRates) ? cache.estimatedRates : []);
      const legacyFetched = FX.timestamp(cache.at);
      for(const [code,value] of Object.entries(cache.rates)){
        if(code==='CHF'||!CURRENCIES.includes(code)||!Number.isFinite(value)||value<=0)continue;
        this.rates[code]=value;
        if(estimated.has(code)){this.rateSources[code]='fallback';continue;}
        const meta=cache.rateMeta?.[code];
        this.rateSources[code]='saved';
        this.rateMeta[code]={quotedAt:FX.timestamp(meta?.quotedAt),fetchedAt:FX.timestamp(meta?.fetchedAt)||legacyFetched};
      }
      this.fetchedAt=Object.values(this.rateMeta).reduce((latest,meta)=>Math.max(latest,meta.fetchedAt||0),0)||null;
      if(Object.keys(this.rateMeta).length)this.status='saved';
    }
    this.rates.CHF=1;
    window.__fxRate = this.rates.AED || 4.67;
  }
  describePair(from,to,{online=typeof navigator==='undefined'||navigator.onLine!==false,now=Date.now()}={}){
    if(from===to)return {source:'same',quotedAt:null,fetchedAt:null};
    if(this.convert(1,from,to)===null)return {source:'unavailable',quotedAt:null,fetchedAt:null};
    const codes=[...new Set([from,to])].filter(code=>code!=='CHF');
    const sources=codes.map(code=>{
      const source=this.rateSources[code]||'fallback', quotedAt=this.rateMeta[code]?.quotedAt;
      return source==='live' && (!online || (quotedAt && now-quotedAt>FX.freshForMs))?'saved':source;
    });
    const source=sources.includes('fallback')?'fallback':sources.includes('saved')?'saved':'live';
    const oldest=field=>{
      const values=codes.map(code=>this.rateMeta[code]?.[field]);
      return source!=='fallback'&&values.length&&values.every(value=>FX.timestamp(value,now))?Math.min(...values):null;
    };
    return {source,quotedAt:oldest('quotedAt'),fetchedAt:oldest('fetchedAt')};
  }
  pairLabel(from,to,now=Date.now()){
    const pair=this.describePair(from,to,{now});
    if(pair.source==='same')return 'Same currency';
    if(pair.source==='unavailable')return 'Rate unavailable';
    if(pair.source==='fallback')return 'Estimate · Built-in rate';
    const source=pair.source==='live'?'Live rate':'Saved rate';
    const at=pair.quotedAt||pair.fetchedAt;
    if(!at)return source+' · Date unknown';
    const minutes=Math.max(0,Math.floor((now-at)/60000));
    const age=minutes<1?'just now':minutes<60?minutes+' min ago':minutes<1440?
      Math.floor(minutes/60)+' hr ago':Math.floor(minutes/1440)+(minutes<2880?' day ago':' days ago');
    return source+' · '+(pair.quotedAt?'Quoted ':'Fetched ')+age;
  }
  // Automatic requests share the existing daily table. A fresh AED quote
  // says nothing about EUR if a partial response omitted EUR.
  refresh({codes,force=false}={}){
    if(this._refreshing)return this._refreshing;
    if(codes&&!force){
      const now=Date.now(),needed=[...new Set(codes)].filter(c=>c&&c!=='CHF');
      const missing=needed.filter(code=>{
        const at=this.rateMeta[code]?.quotedAt;
        return !at||now-at>FX.freshForMs;
      });
      if(!missing.length)return Promise.resolve(false);
      if(typeof navigator!=='undefined'&&navigator.onLine===false)return Promise.resolve(this._markSaved());
      this._attempts??=new Map();
      if(missing.every(code=>now-(this._attempts.get(code)??-Infinity)<60000))return Promise.resolve(false);
      missing.forEach(code=>this._attempts.set(code,now));
    }
    if(!this._refreshing)this._refreshing=this._requestRates().finally(()=>{this._refreshing=null;});
    return this._refreshing;
  }
  _markSaved(){
    Object.keys(this.rateSources).forEach(code=>{if(this.rateSources[code]==='live')this.rateSources[code]='saved';});
    this.live=false;
    this.status=Object.values(this.rateSources).includes('saved')?'saved':'fallback';
    return false;
  }
  async _requestRates(){
    if(typeof navigator!=='undefined'&&navigator.onLine===false)return this._markSaved();
    const controller=typeof AbortController==='function'?new AbortController():null;
    let timer;
    try {
      const request=async()=>{
        const response=await fetch('https://open.er-api.com/v6/latest/CHF',controller?{signal:controller.signal}:undefined);
        if(response.ok===false||response.headers?.get('X-Itinerary-Cache')==='saved')throw new Error('Fresh rates unavailable');
        return response.json();
      };
      const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller?.abort();reject(new Error('Rate request timed out'));},FX.requestTimeoutMs);});
      const payload=await Promise.race([request(),deadline]);
      if(!payload||payload.result==='error'||(payload.base_code&&payload.base_code!=='CHF')||!payload.rates||typeof payload.rates!=='object'||Array.isArray(payload.rates))return this._markSaved();
      const now=Date.now();
      const quotedAt=FX.timestamp(typeof payload.time_last_update_unix==='number'?payload.time_last_update_unix*1000:null,now);
      const fresh=quotedAt!==null&&now-quotedAt<=FX.freshForMs;
      const currencies=CURRENCIES.filter(code=>code!=='CHF'&&Number.isFinite(payload.rates[code])&&payload.rates[code]>0);
      let applied=false;
      for(const code of currencies){
        const previous=this.rateMeta[code];
        if(previous?.quotedAt && (!quotedAt||quotedAt<previous.quotedAt))continue;
        this.rates[code]=payload.rates[code];
        this.rateSources[code]=fresh?'live':'saved';
        this.rateMeta[code]={quotedAt,fetchedAt:now};
        applied=true;
      }
      if(!applied){this._markSaved();return false;}
      // A partial table does not give omitted currencies today's quote or retrieval times.
      for(const code of Object.keys(this.rateSources)){
        if(this.rateSources[code]==='live'&&now-this.rateMeta[code]?.quotedAt>FX.freshForMs)this.rateSources[code]='saved';
      }
      this.live=Object.values(this.rateSources).includes('live');
      this.status=this.live?'live':'saved';
      this.fetchedAt=now;
      window.__fxRate=this.rates.AED||4.67;
      const estimatedRates=Object.keys(this.rateSources).filter(code=>this.rateSources[code]==='fallback');
      // A transient storage failure must not discard verified in-memory quotes.
      try{Storage.setJSON('fx_cache',{rates:this.rates,at:this.fetchedAt,estimatedRates,rateMeta:this.rateMeta});}catch(_){}
      return true;
    } catch(_){return this._markSaved();}
    finally{clearTimeout(timer);}
  }
  convert(amt, from, to){
    const r = this.rates;
    amt=Number(amt);
    if(!Number.isFinite(amt)) return null;
    if(from===to) return amt;
    if(!Number.isFinite(r[from]) || !Number.isFinite(r[to]) || r[from]<=0 || r[to]<=0) return null;
    const chf = from==='CHF' ? amt : amt / r[from];
    return to==='CHF' ? chf : chf * r[to];
  }
}

export { FX };
