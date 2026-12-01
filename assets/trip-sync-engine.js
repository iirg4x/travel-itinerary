import { decodeRemote, reconcile, resolveConflictingTrips, toStorage, tripRecords } from './trip-sync-model.js';
import { AppData } from './storage-repository.js';

const baselineKey='itinerary_sync_baseline_v1';
const noChanges=(a,b)=>a.size===b.size&&[...a].every(([id,value])=>value.payload===b.get(id)?.payload);
const ownerMismatch=()=>Error('This device is linked to a different sync account. Your local data has not been sent.');

function baseline(uid){
  const old=JSON.parse(localStorage.getItem(baselineKey)||'null');
  if(!old)return new Map();
  if(old.uid!==uid)throw ownerMismatch();
  return new Map(old.records.map(([id,record])=>[id,decodeRemote(id,record)]));
}

// Read the current local/remote state, reconcile and only then publish. The
// separate local apply step rechecks data edited while the request was running.
async function syncTripData(uid,backend,active,onApplied,{onConflict=()=>{},choice}={}){
  const initial=baseline(uid);
  const local=tripRecords(AppData.snapshot(),AppData.expenseIds);
  const cloud=await backend.read();
  if(!active())return 'stopped';
  let plan=reconcile(initial,local,cloud.records);
  if(plan.conflicts.length){
    const conflict={marker:cloud.marker,local,cloud:cloud.records,
      tripIds:[...new Set(plan.conflicts.map(row=>(row.local||row.cloud).tripId))]};
    if(!choice||choice.marker!==cloud.marker||!noChanges(choice.local,local)||!noChanges(choice.cloud,cloud.records)){
      onConflict(conflict);return 'conflict';
    }
    plan=resolveConflictingTrips(plan,local,cloud.records,choice.side);
  }
  // Keep the old capture until both writes succeed. If local storage fails,
  // the next pass still has the old cloud comparison point and both versions.
  if(plan.uploads.size&&!(await backend.write(cloud.marker,plan.uploads)))return 'retry';
  if(!active())return 'stopped';
  return AppData.write(()=>{
    if(!active())return 'stopped';
    const saved=baseline(uid);
    if(!noChanges(saved,initial))return 'retry';
    const old=AppData.snapshot(),current=tripRecords(old,AppData.expenseIds);
    const result=reconcile(local,current,plan.merged);
    if(result.conflicts.length)return 'retry';
    const changed=!noChanges(current,result.merged);
    const {data,removals}=changed?toStorage(result.merged,old):{data:{},removals:[]};
    // Write the baseline before committing local records so failing quota
    // checks cannot leave a remote edit looking like an unsent local edit.
    const previous=localStorage.getItem(baselineKey);
    if(!noChanges(initial,plan.merged)){
      localStorage.setItem(baselineKey,JSON.stringify({uid,records:[...plan.merged]}));
    }else if(previous===null){
      localStorage.setItem(baselineKey,JSON.stringify({uid,records:[]}));
    }
    try{if(changed)AppData.commit(data,false,removals);}
    catch(error){
      if(previous===null)localStorage.removeItem(baselineKey);else localStorage.setItem(baselineKey,previous);
      throw error;
    }
    if(changed)onApplied();
    return result.uploads.size?'retry':'synced';
  });
}
export { baseline, syncTripData };
