// Keep independent edits on separate documents. Baselines deliberately omit
// device settings, ticket bytes, and anything not visible in the trip itself.
const has=(object,key)=>Object.hasOwn(object,key);
const parse=(value,fallback)=>{try{return JSON.parse(value)??fallback;}catch{return fallback;}};
const kinds=new Set(['trip','expense','stop']);
const safe=value=>typeof value==='string'&&value.length>0&&value.length<=180&&!/[\/\u0000-\u001f]/u.test(value)&&!['__proto__','constructor','prototype'].includes(value);
function recordId(kind,tripId,key){
  return [kind,tripId,key].map(encodeURIComponent).join('|');
}
function put(out,kind,tripId,key,value){
  if(!safe(tripId)||!safe(key))throw Error('A trip record has an unsupported identifier.');
  out.set(recordId(kind,tripId,key),{kind,tripId,key,payload:JSON.stringify(value)});
}
function tripRecords(storage,expenseIds){
  const trips=parse(storage.trips_v1,{});
  const records=new Map();
  for(const [id,trip] of Object.entries(trips)){
    if(!trip||trip.id!==id||!Array.isArray(trip.days))throw Error('Saved trip data is invalid.');
    put(records,'trip',id,id,trip);
    const expenses=parse(storage['expenses_'+id],[]);
    if(!Array.isArray(expenses))throw Error('Saved expenses are invalid.');
    for(const row of expenseIds(expenses))put(records,'expense',id,row.id,row);
    for(const [key,done] of Object.entries(parse(storage['visited_'+id],{})))if(typeof done==='boolean')put(records,'stop',id,key,done);
  }
  return records;
}
function decodeRemote(id,record){
  if(!record||!kinds.has(record.kind)||!safe(record.tripId)||!safe(record.key)||recordId(record.kind,record.tripId,record.key)!==id||
    typeof record.payload!=='string')throw Error('A cloud record has an invalid format.');
  const data=JSON.parse(record.payload);
  const valid=record.kind==='trip'?record.key===record.tripId&&data?.id===record.tripId&&Array.isArray(data.days)&&
    typeof data.name==='string'&&typeof data.startDate==='string'&&typeof data.endDate==='string':
    record.kind==='expense'?data?.id===record.key&&typeof data==='object':typeof data==='boolean';
  if(!valid)throw Error('A cloud record contains invalid trip data.');
  return {kind:record.kind,tripId:record.tripId,key:record.key,payload:record.payload};
}
const same=(a,b)=>a?.payload===b?.payload;
// Older clients generated random IDs on first use. Only align two such
// assignments if the old stop had no ID, the plans are otherwise identical,
// and neither ID could belong to a different stop or an older progress row.
function alignFirstVisits(base,local,remote){
  let aligned=local;
  for(const [id,left] of local){
    const old=base.get(id),right=remote.get(id);
    if(left.kind!=='trip'||!old||!right||same(left,right)||same(old,left)||same(old,right))continue;
    const trip=JSON.parse(left.payload),before=JSON.parse(old.payload),other=JSON.parse(right.payload);
    const stops=t=>t.days.flatMap(day=>day.timeline||[]);
    const a=stops(trip),b=stops(other),previous=stops(before);
    if(a.length!==b.length||a.length!==previous.length)continue;
    const ids=rows=>rows.map(s=>s._visitId).filter(Boolean);
    const localKeys=ids(a),remoteKeys=ids(b),existing=new Set(ids(previous));
    if(localKeys.length!==new Set(localKeys).size||remoteKeys.length!==new Set(remoteKeys).size)continue;
    const renames=new Map(),visitId=key=>recordId('stop',left.tripId,key);
    for(let i=0;i<a.length;i++){
      const from=a[i]._visitId,to=b[i]._visitId;
      if(from===to||!safe(from)||!safe(to)||previous[i]._visitId||existing.has(from)||existing.has(to))continue;
      if(localKeys.includes(to)||remoteKeys.includes(from)||base.has(visitId(from))||base.has(visitId(to))||
        local.has(visitId(to))||remote.has(visitId(from)))continue;
      renames.set(from,to);a[i]._visitId=to;
    }
    if(!renames.size)continue;
    for(const stop of a)if(renames.has(stop.incomingTravelFromStopId))stop.incomingTravelFromStopId=renames.get(stop.incomingTravelFromStopId);
    if(JSON.stringify(trip)!==right.payload)continue;
    if(aligned===local)aligned=new Map(local);
    aligned.set(id,right);
    for(const [from,to] of renames){
      const row=local.get(visitId(from));
      if(!row)continue;
      aligned.delete(visitId(from));
      aligned.set(visitId(to),{...row,key:to});
    }
  }
  return aligned;
}
// First-time imports and two offline check-offs can assign identities to
// different stops on otherwise identical plans. Keep both assignments rather
// than turning routine visit status into a competing itinerary edit.
function mergeStopIdentities(left,right){
  if(left?.kind!=='trip'||right?.kind!=='trip')return null;
  const l=JSON.parse(left.payload),r=JSON.parse(right.payload),byPosition=trip=>
    trip.days.flatMap(day=>Array.isArray(day.timeline)?day.timeline:[]);
  const a=byPosition(l),b=byPosition(r);
  if(a.length!==b.length)return null;
  const ids=new Set(),keep=[];
  for(let i=0;i<a.length;i++){
    const local=a[i]._visitId,cloud=b[i]._visitId;
    if(local&&cloud&&local!==cloud)return null;
    const identity=local||cloud;
    if(identity&&ids.has(identity))return null;
    if(identity)ids.add(identity);
    keep.push(identity);
    delete a[i]._visitId;delete b[i]._visitId;
  }
  if(JSON.stringify(l)!==JSON.stringify(r))return null;
  a.forEach((stop,i)=>{if(keep[i])stop._visitId=keep[i];});
  return {...left,payload:JSON.stringify(l)};
}

// No equal-copy overwrite and no delete/recreate guesses. First-time devices
// import unique local records; a different version of the same record pauses
// both sides rather than silently clobbering either version.
function reconcile(base,local,remote){
  local=alignFirstVisits(base,local,remote);
  const merged=new Map(),uploads=new Map(),conflicts=[];
  for(const id of new Set([...base.keys(),...local.keys(),...remote.keys()])){
    const old=base.get(id),left=local.get(id),right=remote.get(id);
    let result;
    if(same(left,right))result=left;
    else if(!old&&!left)result=right;
    else if(!old&&!right)result=left;
    else if(same(left,old))result=right;
    else if(same(right,old))result=left;
    else {
      result=mergeStopIdentities(left,right);
      if(!result){conflicts.push({id,local:left??null,cloud:right??null});continue;}
    }
    if(result)merged.set(id,result);
    if(!same(result,right))uploads.set(id,result??null);
  }
  for(const [id,item] of merged){
    if(item.kind!=='trip'&&!merged.has(recordId('trip',item.tripId,item.tripId))){
      // A delete on one phone and a new expense on the other is a conflict,
      // not a successful sync that drops the expense from the local view.
      conflicts.push({id,local:local.get(id)??null,cloud:remote.get(id)??null});
    }
  }
  return {merged,uploads,conflicts};
}
function resolveConflictingTrips(plan, local, cloud, side){
  const affected=new Set(plan.conflicts.map(row=>(row.local||row.cloud).tripId));
  const selected=id=>side instanceof Map?side.get(id):side;
  for(const id of affected)if(!['local','cloud'].includes(selected(id)))throw Error('Choose a version for each trip.');
  const merged=new Map([...plan.merged].filter(([,row])=>!affected.has(row.tripId)));
  for(const [version,records] of [['local',local],['cloud',cloud]]){
    for(const [id,row] of records)if(affected.has(row.tripId)&&selected(row.tripId)===version)merged.set(id,row);
  }
  const uploads=new Map();
  for(const id of new Set([...merged.keys(),...cloud.keys()])){
    const item=merged.get(id);
    if(!same(item,cloud.get(id)))uploads.set(id,item??null);
  }
  return {merged,uploads,affected};
}
function toStorage(records,existing){
  const trips=Object.create(null),data={},removals=[];
  const byTrip=new Map();
  for(const [id,record] of records){
    const item=decodeRemote(id,record);
    const value=JSON.parse(item.payload);
    if(item.kind==='trip')trips[item.tripId]=value;
    else{
      if(!byTrip.has(item.tripId))byTrip.set(item.tripId,{expense:[],stop:Object.create(null)});
      const group=byTrip.get(item.tripId);
      if(item.kind==='expense')group.expense.push(value);
      else group.stop[item.key]=value;
    }
  }
  data.trips_v1=JSON.stringify(trips);
  for(const id of Object.keys(trips)){
    const group=byTrip.get(id);
    data['expenses_'+id]=JSON.stringify(group?.expense??[]);
    data['visited_'+id]=JSON.stringify(group?.stop??{});
  }
  for(const key of Object.keys(existing)){
    const match=/^(?:expenses_|visited_)(.+)$/.exec(key);
    if(match&&!has(trips,match[1]))removals.push(key);
  }
  return {data,removals};
}
export { tripRecords, decodeRemote, reconcile, resolveConflictingTrips, toStorage };
