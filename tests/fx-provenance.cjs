const {fixtureSource}=require('./helpers/source.cjs');
/* Provider and storage are simulated; these regression tests make no network requests. */
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const original=Date.UTC(2026,10,27,8), hour=3600000;
function setup(initial){
 let now=original, response=null, calls=0;
 const values=new Map(initial?[['fx_cache',JSON.stringify(initial)]]:[]);
 class Clock extends Date { constructor(...args){super(...(args.length?args:[now]));} static now(){return now;} }
 const c=vm.createContext({Date:Clock,console,AbortController,setTimeout,clearTimeout,navigator:{onLine:true},window:{},document:{},localStorage:{getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)},fetch:async(...args)=>{calls++;return response(...args);}});
 for(const file of ['legacy.js','spending-model.js','spending.js','currency-converter.js'])vm.runInContext(fixtureSource(file),c);
 const run=source=>vm.runInContext(source,c);
 run('const fx=new FX();'); const fx=run('fx');
 function provider(rates,quotedAt,extra={}){
  response=async()=>({ok:true,headers:{get:()=>null},json:async()=>({result:'success',base_code:'CHF',rates,...(quotedAt===null?{}:{time_last_update_unix:quotedAt/1000}),...extra})});
 }
 return {fx,run,c,values,provider,advance:ms=>{now+=ms;},setFetch:fn=>response=fn,calls:()=>calls};
}
function plain(value){return JSON.parse(JSON.stringify(value));}
(async()=>{
 const stale=setup();stale.provider({EUR:1.05},original-72*hour);assert(await stale.fx.refresh());
 assert.equal(stale.fx.pairLabel('CHF','EUR'),'Saved rate · Quoted 3 days ago');
 assert.equal(stale.fx.pairLabel('CHF','ZZZ'),'Rate unavailable');
 assert.equal(stale.fx.pairLabel('CHF','CHF'),'Same currency');
 const automatic=setup(),pair={codes:['AED','EUR']};
 automatic.provider({AED:4,EUR:1},original-hour);
 assert.match(automatic.fx.pairLabel('CHF','AED'),/Built-in rate/);
 await automatic.fx.refresh(pair);
 assert.equal(automatic.fx.pairLabel('AED','EUR'),'Live rate · Quoted 1 hr ago');
 for(let i=0;i<6;i++)await automatic.fx.refresh(pair);
 assert.equal(automatic.calls(),1);
 const cached=setup(JSON.parse(automatic.values.get('fx_cache')));
 assert.equal(cached.fx.pairLabel('AED','EUR'),'Saved rate · Quoted 1 hr ago');
 await cached.fx.refresh(pair);assert.equal(cached.calls(),0);
 await automatic.fx.refresh({codes:['AED','JPY']});
 assert.equal(automatic.calls(),2,'missing currency triggers a refresh');
 await automatic.fx.refresh({codes:['AED','JPY']});
 assert.equal(automatic.calls(),2,'avoid repeated calls for a missing quote');
 automatic.advance(37*hour);
 automatic.setFetch(async()=>{throw Error('Offline');});
 await automatic.fx.refresh(pair);assert.equal(automatic.calls(),3);
 assert.match(automatic.fx.pairLabel('AED','EUR'),/^Saved rate/);
 automatic.provider({EUR:2,AED:4},original+37*hour);
 await automatic.fx.refresh({...pair,force:true});
 assert.equal(automatic.calls(),4);
 assert.equal(automatic.fx.convert(100,'EUR','AED'),200);
 assert.equal(stale.fx.rateSources.EUR,'saved');
 assert.deepEqual(plain(stale.fx.describePair('CHF','EUR')), {source:'saved',quotedAt:original-72*hour,fetchedAt:original});
 const missing=setup();missing.provider({AED:4},null);assert(await missing.fx.refresh());
 assert.equal(missing.fx.describePair('CHF','AED').source,'saved');assert.equal(missing.fx.describePair('CHF','AED').quotedAt,null);
 assert.equal(missing.fx.describePair('CHF','AED').fetchedAt,original);
 const future=setup();future.provider({AED:4},original+24*hour);assert(await future.fx.refresh());assert.equal(future.fx.describePair('CHF','AED').source,'saved');
 const mixed=setup();mixed.provider({EUR:1,AED:4},original-hour);assert(await mixed.fx.refresh());
 mixed.advance(12*hour);mixed.provider({AED:5},original+11*hour);assert(await mixed.fx.refresh());
 assert.deepEqual(plain(mixed.fx.describePair('EUR','AED')), {source:'live',quotedAt:original-hour,fetchedAt:original});
 assert.equal(mixed.fx.describePair('EUR','AED',{online:false}).source,'saved');
 mixed.advance(25*hour);assert.equal(mixed.fx.describePair('EUR','AED').source,'saved');
 mixed.provider({EUR:12,AED:100},original-10*hour);assert.equal(await mixed.fx.refresh(),false);
 assert.equal(mixed.fx.rates.EUR,1);assert.equal(mixed.fx.rates.AED,5);
 mixed.provider({EUR:1},original+35*hour,{base_code:'USD'});assert.equal(await mixed.fx.refresh(),false);assert.equal(mixed.fx.rates.EUR,1);
 const reload=setup(JSON.parse(mixed.values.get('fx_cache')));assert.equal(reload.fx.describePair('CHF','EUR').source,'saved');assert.equal(reload.fx.describePair('CHF','EUR').quotedAt,original-hour);
 const old=setup({rates:{CHF:1,AED:4},at:original-hour});assert.deepEqual(plain(old.fx.describePair('CHF','AED')),{source:'saved',quotedAt:null,fetchedAt:original-hour});
 const timeout=setup();timeout.run('FX.requestTimeoutMs=20');let signal;
 timeout.setFetch(async(_url, opts)=>{signal=opts.signal;return {ok:true,json:()=>new Promise(()=>{})};});
 const attempt=timeout.fx.refresh();assert.equal(attempt,timeout.fx.refresh());
 assert.equal(await attempt,false);assert.equal(timeout.calls(),1);assert.equal(signal.aborted,true);
 assert.equal(timeout.fx.describePair('CHF','AED').source,'fallback');assert.equal(timeout.fx.describePair('CHF','ZZZ').source,'unavailable');
 console.log('FX regression coverage passed: stale/missing/future provider times, oldest quote and fetch, offline, partial/newer/older data, pivot mismatch, persistence, legacy cache, timeout and deduplication.');
})().catch(error=>{console.error(error);process.exitCode=1;});
