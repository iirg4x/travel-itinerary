import { validateBackupEnvelope } from './backup-schema.js';
import { AppData } from './storage-repository.js';

/* Private device-local tickets. No attachment references are written into trips. */
'use strict';
const TicketFiles = (() => {
 const LIMITS=Object.freeze({fileBytes:10*1024*1024,totalBytes:50*1024*1024,count:500});
 const MIME=Object.freeze(['application/pdf','image/png','image/jpeg','image/webp']);
 const GENERATION_KEY='tickets_generation_v1';
 const signature=(bytes,offset,values)=>values.every((value,index)=>bytes[offset+index]===value);
 function typeOf(bytes){
  if(bytes.length>=12&&signature(bytes,0,[37,80,68,70,45])&&/^%PDF-(?:1\.[0-7]|2\.0)[\r\n\s]/.test(String.fromCharCode(...bytes.subarray(0,12))))return 'application/pdf';
  if(bytes.length>=33&&signature(bytes,0,[137,80,78,71,13,10,26,10])&&signature(bytes,8,[0,0,0,13,73,72,68,82]))return 'image/png';
  if(bytes.length>=12&&signature(bytes,0,[255,216,255]))return 'image/jpeg';
  if(bytes.length>=20&&signature(bytes,0,[82,73,70,70])&&signature(bytes,8,[87,69,66,80])&&['VP8 ','VP8L','VP8X'].includes(String.fromCharCode(...bytes.subarray(12,16))))return 'image/webp';
  return '';
 }
 function filename(value,type){
  let name=typeof value==='string'?value.split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g,'').trim():'';
  name=name.replace(/^\.+/,'').slice(0,120)||'Ticket';
  const extension={'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[type];
  const existing=name.match(/\.([^.]+)$/);
  if(!existing||!(type==='image/jpeg'?/^jpe?g$/i:new RegExp('^'+extension+'$','i')).test(existing[1]))name=name.replace(/\.[^.]+$/,'')+'.'+extension;
  return name;
 }
 function validateBytes(bytes,declaredType=''){
  if(!(bytes instanceof Uint8Array)||!bytes.byteLength)throw Error('Choose a non-empty PDF or image.');
  if(bytes.byteLength>LIMITS.fileBytes)throw Error('Each ticket must be 10 MiB or smaller.');
  const type=typeOf(bytes),declared=String(declaredType||'').toLowerCase().split(';')[0].trim().replace(/^image\/jpg$/,'image/jpeg');
  if(!type||declared&&!MIME.includes(declared)||declared&&declared!==type)throw Error('Choose a PDF, PNG, JPEG or WebP file with a matching file type.');
  return type;
 }
 async function digest(bytes){
  if(!globalThis.crypto?.subtle)throw Error('Secure file checks are unavailable in this browser.');
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(value=>value.toString(16).padStart(2,'0')).join('');
 }
 async function inspect(file){
  if(!file||typeof file.arrayBuffer!=='function'||!Number.isSafeInteger(file.size)||file.size<=0)throw Error('Choose a non-empty PDF or image.');
  if(file.size>LIMITS.fileBytes)throw Error('Each ticket must be 10 MiB or smaller.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(bytes.byteLength!==file.size)throw Error('The selected file could not be read completely.');
  const type=validateBytes(bytes,file.type),sha256=await digest(bytes);
  return {name:filename(file.name,type),type,size:bytes.byteLength,sha256,blob:new Blob([bytes],{type})};
 }
 function encode(bytes){let binary='';for(let offset=0;offset<bytes.length;offset+=8192)binary+=String.fromCharCode(...bytes.subarray(offset,offset+8192));return btoa(binary);}
 function decode(value){
  if(typeof value!=='string'||!value||value.length>4*Math.ceil(LIMITS.fileBytes/3)||value.length%4||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))throw Error('A ticket contains invalid or oversized file data.');
  const binary=atob(value),bytes=Uint8Array.from(binary,char=>char.charCodeAt(0));
  if(encode(bytes)!==value)throw Error('A ticket contains invalid file data.');return bytes;
 }
 const nonempty=value=>typeof value==='string'&&value.length>0&&value.length<=2048;
 function metadata(record){
  if(!record||typeof record!=='object'||Array.isArray(record)||typeof record.id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(record.id)||!nonempty(record.tripId)||!nonempty(record.stopId)||!MIME.includes(record.type)||!Number.isSafeInteger(record.size)||record.size<=0||record.size>LIMITS.fileBytes||typeof record.name!=='string'||!record.name.trim()||record.name.length>200||typeof record.sha256!=='string'||!/^[a-f0-9]{64}$/.test(record.sha256)||typeof record.addedAt!=='string'||!Number.isFinite(Date.parse(record.addedAt)))throw Error('A ticket has invalid saved metadata.');
  return {id:record.id,tripId:record.tripId,stopId:record.stopId,name:filename(record.name,record.type),type:record.type,size:record.size,sha256:record.sha256,addedAt:new Date(record.addedAt).toISOString(),...(record.scope==='trip'?{scope:'trip'}:{})};
 }
 async function validateBackup(raw,validateStorage){
  let value;try{value=typeof raw==='string'?JSON.parse(raw):raw;}catch(_){throw Error('Choose a valid itinerary backup JSON file.');}
  if(!value||value.format!=='travel-itinerary-backup'||![1,2].includes(value.version)||!value.storage||typeof value.storage!=='object'||Array.isArray(value.storage))throw Error('Choose a full itinerary backup.');
  let storage={...value.storage};delete storage[GENERATION_KEY];
  storage=validateStorage({format:value.format,version:1,storage})||storage;
  if(value.version===1){if(value.tickets!=null)throw Error('This backup has an unsupported ticket format.');return {version:1,storage,tickets:[]};}
  if(!Array.isArray(value.tickets)||value.tickets.length>LIMITS.count)throw Error('This backup contains too many or invalid tickets.');
  const ids=new Set();let total=0;const tickets=[];
  const infos=value.tickets.map(source=>{const info=metadata(source);if(ids.has(info.id))throw Error('This backup contains duplicate tickets.');ids.add(info.id);total+=info.size;return info;});
  if(total>LIMITS.totalBytes)throw Error('Tickets in one backup must total 50 MiB or less.');
  for(let index=0;index<value.tickets.length;index++){
   const source=value.tickets[index],info=infos[index],bytes=decode(source.base64);if(bytes.byteLength!==info.size||validateBytes(bytes,info.type)!==info.type)throw Error('A ticket does not match its saved file data.');
   if(await digest(bytes)!==info.sha256)throw Error('A ticket is damaged or does not match its saved checksum.');
   tickets.push({...info,blob:new Blob([bytes],{type:info.type})});
  }
  return {version:2,storage,tickets};
 }
 return Object.freeze({LIMITS,MIME,GENERATION_KEY,typeOf,filename,validateBytes,inspect,digest,encode,decode,metadata,validateBackup});
})();

const TripTickets = (() => {
 const DB_NAME='travel-itinerary-tickets',DB_VERSION=1,STORE='files',GEN=TicketFiles.GENERATION_KEY;
 let database=null,opening=null,queue=Promise.resolve(),pending=0;const preparedBackups=new WeakSet();
 const announce=()=>{if(typeof window!=='undefined'&&typeof Event==='function')window.dispatchEvent(new Event('trip-tickets-changed'));};
 const serial=work=>{
  pending++;
  const guarded=()=>typeof AppData!=='undefined'&&AppData.write?AppData.write(work):typeof navigator!=='undefined'&&navigator.locks?.request?navigator.locks.request('travel-itinerary-tickets',{mode:'exclusive'},work):work();
  const result=queue.then(guarded,guarded);queue=result.catch(()=>{});return result.finally(()=>{pending--;});
 };
 const sameStorage=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(key=>a[key]===b[key]);
 const dayFingerprint=(trip,day)=>JSON.stringify({startDate:trip.startDate,day:Object.fromEntries(Object.entries(day||{}).filter(([key])=>key!=='timeline'))});
 const stopFingerprint=stop=>JSON.stringify(Object.fromEntries(Object.entries(stop||{}).filter(([key])=>key!=='_visitId')));
 function captureStop(app,tripId,dayIndex,stopIndex){
  const trip=app.store.trips[tripId],day=trip?.days?.[dayIndex],stop=day?.timeline?.[stopIndex];
  if(!stop||!Number.isInteger(dayIndex)||!Number.isInteger(stopIndex))throw Error('Stop not found.');
  const stable=typeof stop._visitId==='string'&&stop._visitId&&trip.days.flatMap(day=>day.timeline||[]).filter(item=>item._visitId===stop._visitId).length===1;
  return {tripId,dayIndex,stopIndex,dayContext:dayFingerprint(trip,day),stopId:stable?stop._visitId:null,fingerprint:stopFingerprint(stop),timeline:(day.timeline||[]).map(stopFingerprint)};
 }
 function resolveStop(trips,captured){
  const trip=trips[captured.tripId];if(!trip)throw Error('This trip changed. Reopen Tickets and try again.');
  if(captured.stopId){
   const matches=trip.days.flatMap((day,di)=>(day.timeline||[]).map((stop,si)=>({stop,di,si}))).filter(item=>item.stop._visitId===captured.stopId);
   if(matches.length===1&&stopFingerprint(matches[0].stop)===captured.fingerprint)return {...matches[0],trip};
  }else{
   const day=trip.days[captured.dayIndex],timeline=day?.timeline||[];
   if(dayFingerprint(trip,day)===captured.dayContext&&JSON.stringify(timeline.map(stopFingerprint))===JSON.stringify(captured.timeline)&&timeline[captured.stopIndex])return {trip,stop:timeline[captured.stopIndex],di:captured.dayIndex,si:captured.stopIndex};
  }
  throw Error('This stop changed while preparing the ticket. Reopen Tickets and try again.');
 }
 const id=()=>{if(globalThis.crypto?.randomUUID)return crypto.randomUUID();if(!globalThis.crypto?.getRandomValues)throw Error('Secure local storage is unavailable in this browser.');return [...crypto.getRandomValues(new Uint8Array(20))].map(value=>value.toString(16).padStart(2,'0')).join('');};
 function appData(){if(typeof AppData==='undefined')throw Error('App storage is unavailable.');return AppData;}
 function generation(){return localStorage.getItem(GEN)||'initial';}
 function failure(error){return Error(error?.name==='QuotaExceededError'?'Device storage is full. Export a backup or remove an unneeded ticket, then try again.':'Tickets could not be saved on this device. Your previous tickets are still available.');}
 function open(){
  if(database)return Promise.resolve(database);if(opening)return opening;
  opening=new Promise((resolve,reject)=>{
   if(typeof indexedDB==='undefined'){reject(Error('Offline ticket storage is unavailable in this browser.'));return;}
   let request;try{request=indexedDB.open(DB_NAME,DB_VERSION);}catch(error){reject(failure(error));return;}
   request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE)){const store=db.createObjectStore(STORE,{keyPath:'key'});store.createIndex('generation','generation',{unique:false});}};
   request.onerror=()=>reject(failure(request.error));request.onblocked=()=>reject(Error('Close other itinerary windows and try saving the ticket again.'));
   request.onsuccess=()=>{database=request.result;database.onversionchange=()=>{database.close();database=null;};resolve(database);};
  }).finally(()=>{opening=null;});return opening;
 }
 async function transaction(mode,run){
  const db=await open();return new Promise((resolve,reject)=>{
   let result,tx,abortError;try{tx=db.transaction(STORE,mode);}catch(error){reject(failure(error));return;}
   tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(abortError||failure(tx.error));tx.onerror=()=>{};
   const abort=error=>{abortError=error;try{tx.abort();}catch(_){reject(error);}};
   try{run(tx.objectStore(STORE),value=>{result=value;},tx,abort);}catch(error){try{tx.abort();}catch(_){}reject(error);}
  });
 }
 const all=gen=>transaction('readonly',(store,result)=>{const request=store.index('generation').getAll(gen);request.onsuccess=()=>result(request.result);});
 const publicRecord=record=>Object.freeze(TicketFiles.metadata(record));
 async function read(recordId){if(!localStorage.getItem(GEN))return null;const gen=generation();return transaction('readonly',(store,result)=>{const request=store.get(gen+':'+recordId);request.onsuccess=()=>result(request.result||null);});}
 async function deleteGeneration(gen){if(gen===generation())return;await transaction('readwrite',store=>{const request=store.index('generation').openKeyCursor(gen);request.onsuccess=()=>{const cursor=request.result;if(cursor){store.delete(cursor.primaryKey);cursor.continue();}};});}
 async function list({tripId,stopId}={}){if(!localStorage.getItem(GEN))return [];const rows=await all(generation());return rows.filter(row=>(tripId==null||row.tripId===tripId)&&(stopId==null||row.stopId===stopId)).map(publicRecord).sort((a,b)=>a.addedAt.localeCompare(b.addedAt)||a.id.localeCompare(b.id));}
 async function add(app,tripId,dayIndex,stopIndex,file,tripDocument=false){
  // Capture before file reads or queued work: an index must not silently target
  // another occurrence after an edit in this or another app window.
  const captured=tripDocument?null:captureStop(app,tripId,dayIndex,stopIndex);
  return serial(async()=>{
   const validated=await TicketFiles.inspect(file),{blob,...infoFields}=validated,bytes=await blob.arrayBuffer();
   const info=await transaction('readwrite',(store,result,tx,abort)=>{
    // The first request waits for this store's cross-window write lock. Read
    // localStorage only once that lock is held, including without Web Locks.
    const ready=store.get('__ticket_write_guard__');ready.onsuccess=()=>{
     const gen=generation(),request=store.index('generation').getAll(gen);request.onsuccess=()=>{try{
      if(request.result.length>=TicketFiles.LIMITS.count||request.result.reduce((sum,item)=>sum+item.size,0)+validated.size>TicketFiles.LIMITS.totalBytes)throw Error('Tickets on this device must total 50 MiB or less (up to 500 files).');
      const previousRaw=localStorage.getItem('trips_v1'),trips=JSON.parse(previousRaw||'{}'),writes={};
      let stopId;
      if(captured){
       const {trip,stop}=resolveStop(trips,captured);
       stopId=stop._visitId;
       if(typeof stopId!=='string'||!stopId||trip.days.flatMap(day=>day.timeline||[]).filter(item=>item._visitId===stopId).length!==1){
        const previousId=stopId;stopId=id();stop._visitId=stopId;writes.trips_v1=JSON.stringify(trips);
        const visitKey='visited_'+tripId;let visits;try{visits=JSON.parse(localStorage.getItem(visitKey)||'{}');}catch(_){visits=null;}
        if(previousId&&visits&&typeof visits==='object'&&!Array.isArray(visits)&&Object.hasOwn(visits,previousId)&&visits[previousId])writes[visitKey]=JSON.stringify({...visits,[stopId]:visits[previousId]});
       }
      }else{
       if(!Object.hasOwn(trips,tripId))throw Error('This trip no longer exists.');
       // Keep a non-empty opaque reference for v2 backups opened in older builds.
       stopId=id();
      }
      if(!localStorage.getItem(GEN))writes[GEN]=gen;
      // ArrayBuffer avoids WebKit's separate Blob-file staging path in IDB.
      const record={...infoFields,bytes,id:id(),generation:gen,tripId,stopId,addedAt:new Date().toISOString(),...(tripDocument?{scope:'trip'}:{})};record.key=gen+':'+record.id;const metadata=publicRecord(record),put=store.add(record);
      put.onsuccess=()=>{try{
       if(localStorage.getItem('trips_v1')!==previousRaw||generation()!==gen)throw Error('App data changed while saving the ticket. Reopen Tickets and try again.');
       if(Object.keys(writes).length)appData().commit(writes);result(metadata);
      }catch(error){abort(error);}};
     }catch(error){abort(error);}};
    };
   });
   // Refresh a stale window from persistent truth without discarding another
   // window's unrelated trip edits. No ticket references enter the trip data.
   const latest=JSON.parse(localStorage.getItem('trips_v1')||'{}');
   if(appData().adoptTrips)appData().adoptTrips(app.store,latest);else app.store.trips=latest;
   announce();return info;
  });
 }
 // Stage an attachment purge in a fresh generation, then let the trip
 // deletion switch both the trip collection and ticket pointer together.
 async function deleteTrip(app,tripId,{keepTickets=true}={}){
  return serial(async()=>{
   const data=appData(),before=data.snapshot(),previous=generation();
   if(keepTickets||!localStorage.getItem(GEN)){app.store.remove(tripId);announce();return;}
   const files=await all(previous),remaining=files.filter(file=>file.tripId!==tripId);
   if(files.length===remaining.length){app.store.remove(tripId);announce();return;}
   const next=id();
   await transaction('readwrite',store=>remaining.forEach(file=>store.add({...file,generation:next,key:next+':'+file.id})));
   try{
    if(!sameStorage(data.snapshot(),before))throw Error('Saved data changed. Try deleting the trip again.');
    app.store.remove(tripId,{[GEN]:next});
   }catch(error){await deleteGeneration(next).catch(()=>{});throw error;}
   await deleteGeneration(previous).catch(()=>{});announce();
  });
 }
 async function remove(recordId){return serial(async()=>{const gen=generation();await transaction('readwrite',store=>store.delete(gen+':'+recordId));announce();});}
 async function createObjectURL(recordId){
  const record=await read(recordId);if(!record)throw Error('Ticket not found.');
  if(!(record.bytes instanceof ArrayBuffer)||record.bytes.byteLength!==record.size)throw Error('This ticket could not be read. Restore it from a backup.');
  const blob=new Blob([record.bytes],{type:record.type});
  const url=URL.createObjectURL(blob);let revoked=false;return {record:publicRecord(record),url,revoke(){if(!revoked){URL.revokeObjectURL(url);revoked=true;}}};
 }
 async function exportFile(recordId){return serial(async()=>{const resource=await createObjectURL(recordId);try{const link=document.createElement('a');link.href=resource.url;link.download=resource.record.name;document.body.appendChild(link);link.click();link.remove();setTimeout(resource.revoke,60000);return resource.record;}catch(error){resource.revoke();throw error;}});}
 async function validateBackup(raw){
  if(raw&&typeof raw==='object'&&preparedBackups.has(raw))return raw;
  const result=await TicketFiles.validateBackup(raw,validateBackupEnvelope);
  Object.freeze(result.storage);result.tickets.forEach(ticket=>{Object.freeze(ticket.blob);Object.freeze(ticket);});Object.freeze(result.tickets);Object.freeze(result);preparedBackups.add(result);return result;
 }
 async function exportBackup(app){return serial(async()=>{
  const before=appData().snapshot(),storage={...before},gen=generation();delete storage[GEN];if(!storage.trips_v1)storage.trips_v1=JSON.stringify(app?.store?.trips||{});
  const records=localStorage.getItem(GEN)?await all(gen):[],tickets=[];
  for(const record of records){const info=publicRecord(record),bytes=new Uint8Array(record.bytes);if(TicketFiles.validateBytes(bytes,info.type)!==info.type||bytes.byteLength!==info.size||await TicketFiles.digest(bytes)!==info.sha256)throw Error('A saved ticket could not be verified. Export it separately or remove it before backing up.');tickets.push({...info,base64:TicketFiles.encode(bytes)});}
  if(generation()!==gen||!sameStorage(before,appData().snapshot()))throw Error('App data changed while preparing the backup. Try again.');
  return {format:appData().format,version:2,exportedAt:new Date().toISOString(),storage,tickets};
 });}
 async function restoreBackup(raw){return serial(async()=>{
  const prepared=await validateBackup(raw),data=appData(),before=data.snapshot(),previous=generation();
  // A legacy install with no tickets can still back up and restore when IDB
  // is unavailable. There are no attachment records to publish or replace.
  if(!localStorage.getItem(GEN)&&!prepared.tickets.length){data.commit(prepared.storage,true);announce();return {version:prepared.version,storage:prepared.storage,ticketCount:0};}
  const next=id(),staged=await Promise.all(prepared.tickets.map(async ticket=>{const {blob,...info}=ticket;return {...info,bytes:await blob.arrayBuffer(),generation:next,key:next+':'+ticket.id};}));
  await transaction('readwrite',store=>staged.forEach(ticket=>store.add(ticket)));
  try{
   if(!sameStorage(data.snapshot(),before))throw Error('App data changed while preparing this restore. Try again.');
   data.commit({...prepared.storage,[GEN]:next},true);
  }catch(error){await deleteGeneration(next).catch(()=>{});throw error;}
  // Removal never precedes publication. A failed cleanup only leaves an old,
  // unreachable generation; it cannot damage the restored or previous files.
  await deleteGeneration(previous).catch(()=>{});
  announce();return {version:prepared.version,storage:{...prepared.storage,[GEN]:next},ticketCount:prepared.tickets.length};
 });}
 return Object.freeze({DB_NAME,DB_VERSION,GENERATION_KEY:GEN,LIMITS:TicketFiles.LIMITS,MIME:TicketFiles.MIME,busy:()=>pending>0,open,list,listAll:()=>list(),add,addDocument:(app,tripId,file)=>add(app,tripId,null,null,file,true),remove,deleteTrip,createObjectURL,exportFile,validateBackup,exportBackup,restoreBackup});
})();

export { TicketFiles, TripTickets };
