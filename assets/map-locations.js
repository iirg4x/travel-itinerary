import { swissPlace } from './swiss-places.js';

function mapNumber(value){
  if(typeof value==='number')return value;
  if(typeof value==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim()))return Number(value);
  return NaN;
}
function coordinatePair(lat,lon){
  const a=mapNumber(lat),b=mapNumber(lon);
  return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180?[a,b]:null;
}
function pairText(value){
  const parts=typeof value==='string'?value.trim().split(/\s*,\s*/):[];
  return parts.length===2?coordinatePair(...parts):null;
}
function normalizeName(value){
  return typeof value==='string'?value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim():'';
}
function coordinatesInLink(value){
  if(typeof value!=='string')return null;
  try{
    const url=new URL(value),host=url.hostname,params=url.searchParams;
    if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return null;
    if(['google.com','www.google.com','maps.google.com','www.google.ch','maps.google.ch'].includes(host)){
      if(/^\/maps\/dir(?:\/|$)/.test(url.pathname)){
        const legs=url.pathname.split('/').filter(Boolean);
        return pairText(params.get('destination'))||(legs.length===4?pairText(decodeURIComponent(legs[3])):null);
      }
      if(/^\/maps\/(?:search|place)(?:\/|$)/.test(url.pathname)||host.startsWith('maps.google.')){
        const item=url.pathname.split('/').filter(Boolean);
        return pairText(params.get('query'))||pairText(params.get('q'))||(item.length===3?pairText(decodeURIComponent(item[2])):null);
      }
    }
    if(host==='maps.apple.com')return pairText(params.get('daddr'))||pairText(params.get('coordinate'));
    if(host==='openstreetmap.org'||host==='www.openstreetmap.org')return coordinatePair(params.get('mlat'),params.get('mlon'));
  }catch{}
  return null;
}
function storedPoint(item){
  if(!item)return null;
  return coordinatePair(item.lat,item.lon)||coordinatePair(item.latitude,item.longitude);
}
function explicitPoint(stop){
  return storedPoint(stop)||storedPoint(stop.location)||coordinatesInLink(stop.directionsUrl)||coordinatesInLink(stop.mapUrl);
}
function swissContext(value){
  return /(?:^| )(?:ch|swiss|switzerland|suisse|schweiz|svizzera|liechtenstein)(?: |$)/.test(normalizeName(value));
}
function localName(value,inSwissContext){
  const name=normalizeName(value);
  if(!name||(!inSwissContext&&!swissContext(name)))return null;
  // A trip can cross borders. Never apply the Swiss catalog to a place
  // explicitly qualified by a different country.
  if(/\b(?:france|italy|italia|germany|deutschland|austria|osterreich|usa|united states|canada|uae|oman|uk)\b/.test(name))return null;
  return swissPlace(name.replace(/\b(?:ch|switzerland|suisse|schweiz|svizzera|liechtenstein)\b/g,' ').replace(/\s+/g,' ').trim());
}
function resolveMapLocations(day={},trip={}){
  const stops=Array.isArray(day?.timeline)?day.timeline:[];
  const inSwissContext=[trip.country,trip.name,day?.country].some(swissContext);
  const saved=stops.map(stop=>stop?explicitPoint(stop):null);
  const byPlace=new Map();
  stops.forEach((stop,i)=>{
    const name=normalizeName(stop?.placeQuery),point=saved[i];
    if(!name||!point)return;
    if(!byPlace.has(name))byPlace.set(name,point);
    else if(byPlace.get(name)?.join(',')!==point.join(','))byPlace.set(name,null);
  });
  const pins=stops.map((stop,i)=>{
    if(saved[i])return {point:saved[i],source:'saved'};
    const query=normalizeName(stop?.placeQuery);
    if(query&&byPlace.has(query)){
      const point=byPlace.get(query);
      return point?{point,source:'same-place'}:{point:null,source:null};
    }
    const label=typeof stop?.label==='string'?stop.label.split(/\s+[—–|]\s+|\s+-\s+/)[0]:'';
    const place=typeof stop?.location==='string'?stop.location:stop?.location?.name;
    const hit=localName(stop?.placeQuery||place||label,inSwissContext);
    return hit?{point:hit.point,source:'recognized',placeName:hit.name}:{point:null,source:null};
  });
  const center=storedPoint(day)||localName(day?.town,inSwissContext)?.point||null;
  return {pins,center};
}
export { coordinatePair, coordinatesInLink, pairText, resolveMapLocations };
