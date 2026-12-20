import { decodeRemote, reconcile, resolveConflictingTrips, toStorage, tripRecords } from './trip-sync-model.js';
import { AppData } from './storage-repository.js';
import { validateSavedTrip } from './backup-schema.js';

const baselineKey=AppData.syncBaselineKey;
const noChanges=(a,b)=>a.size===b.size&&[...a].every(([id,value])=>value.payload===b.get(id)?.payload);
const ownerMismatch=()=>Error('This device is linked to a different sync account. Your local data has not been sent.');

function baseline(uid){
  const old=JSON.parse(localStorage.getItem(baselineKey)||'null');
  if(!old)return {records:new Map()};
  if(old.uid!==uid)throw ownerMismatch();
  const records=new Map(old.records.map(([id,record])=>[id,decodeRemote(id,record)]));
  const marker=typeof old.marker==='string'&&old.marker?old.marker:undefined;
  return {marker,records};
}

// Read the current local/remote state, reconcile and only then publish. The
// separate local apply step rechecks data edited while the request was running.
async function syncTripData(uid,backend,active,onApplied,{onConflict=()=>{},choice}={}){
  const previousState=baseline(uid),initial=previousState.records;
  const local=tripRecords(AppData.snapshot(),AppData.expenseIds);
  const cloud=await backend.read(previousState);
  if(!active())return 'stopped';
  if(cloud.records!==initial)for(const [id,row] of cloud.records){
    if(row.kind==='trip'&&row.payload!==initial.get(id)?.payload)validateSavedTrip(row.tripId,JSON.parse(row.payload));
  }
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
  const revision=plan.uploads.size?await backend.write(cloud.marker,plan.uploads):cloud.marker;
  if(plan.uploads.size&&!revision)return 'retry';
  const marker=typeof revision==='string'&&revision?revision:undefined;
  if(!active())return 'stopped';
  return AppData.write(()=>{
    if(!active())return 'stopped';
    const saved=baseline(uid);
    if(saved.marker!==previousState.marker||!noChanges(saved.records,initial))return 'retry';
    const old=AppData.snapshot(),current=tripRecords(old,AppData.expenseIds);
    const result=reconcile(local,current,plan.merged);
    if(result.conflicts.length)return 'retry';
    const changed=!noChanges(current,result.merged);
    const {data,removals}=changed?toStorage(result.merged,old):{data:{},removals:[]};
    // Write the baseline before committing local records so failing quota
    // checks cannot leave a remote edit looking like an unsent local edit.
    const previous=localStorage.getItem(baselineKey);
    if(previous===null||previousState.marker!==marker||!noChanges(initial,plan.merged)){
      localStorage.setItem(baselineKey,JSON.stringify({uid,marker,records:[...plan.merged]}));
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
