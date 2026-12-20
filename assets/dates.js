function isoLocal(d){
  d = d || new Date();
  const y = d.getFullYear(),
        m = String(d.getMonth() + 1).padStart(2, '0'),
        day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
};

// Use calendar dates instead of elapsed local hours across DST boundaries.
function tripDatePlan(trip,start,end,keep=false){
  const first=Date.parse(start+'T00:00:00Z'),last=Date.parse(end+'T00:00:00Z');
  const count=1+(last-first)/86400000;
  if(!Number.isInteger(count)||count<1||!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end))return null;
  const old=trip.days||[],date=(day,i)=>new Date(Date.parse(day+'T00:00:00Z')+i*86400000).toISOString().slice(0,10);
  const removed=keep?[]:old.slice(count);
  return {
    count:keep?old.length:count,removed,
    stops:removed.reduce((n,day)=>n+(day.timeline?.length||0),0),
    days:()=>keep?old.map((d,i)=>({...d,date:d.date||date(trip.startDate,i)})):
      Array.from({length:count},(_,i)=>({...old[i]||{title:'New day',timeline:[],tags:[]},date:date(start,i)}))
  };
}

export { isoLocal, tripDatePlan };
