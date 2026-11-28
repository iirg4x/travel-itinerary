/* Place hierarchy is a read-only view of the canonical chronological timeline.
   Inferred labels never rewrite imported stops, IDs, coordinates or progress. */
'use strict';
const ItineraryModel = (() => {
 const text = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
 const key = value => text(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('en').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const same = (a,b) => !!key(a) && key(a) === key(b);
 const own = (value,name) => !!value && Object.prototype.hasOwnProperty.call(value,name);
 const object = value => value && typeof value==='object' && !Array.isArray(value) ? value : {};
 const first = (...values) => values.map(text).find(Boolean)||'';
 const contains = (value,phrase) => (' '+key(value)+' ').includes(' '+key(phrase)+' ');
 function coordinates(stop) {
  if (!stop || !Number.isFinite(stop.lat) || !Number.isFinite(stop.lon)) return null;
  return stop.lat >= -90 && stop.lat <= 90 && stop.lon >= -180 && stop.lon <= 180 ? [stop.lat, stop.lon] : null;
 }
 function safeURL(value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value.trim())) return '';
  try { const url = new URL(value.trim()); return /^https?:$/.test(url.protocol) ? url.href : ''; } catch (e) { return ''; }
 }
 function directions(stop) {
  if (!stop) return '';
  const explicit = safeURL(stop.directionsUrl) || safeURL(stop.mapUrl);
  if (explicit) return explicit;
  const query = text(stop.placeQuery), point = coordinates(stop);
  return query || point ? 'https://www.google.com/maps/search/' + encodeURIComponent(query || point.join(',')) : '';
 }
 // Public geographic relationships, not itinerary templates or stop sequences.
 // Switzerland Tourism: /en-ch/destinations/montreux-riviera/,
 // /en-ch/experiences/trains-in-the-swiss-riviera-region/ and
 // /en-ch/experiences/stroll-through-the-vineyards/ on myswitzerland.com.
 // Chillon/Veytaux: montreuxriviera.com/en/P742/chillon-castle.
 const regions = [
  {area:'Lavaux',places:[['Chexbres'],['Rivaz'],['Epesses'],['Saint-Saphorin','St-Saphorin']],names:['Lavaux']},
  {area:'Swiss Riviera',places:[['Vevey'],['Montreux'],['Veytaux','Chillon','Château de Chillon'],['Mont-Pèlerin','Mont Pelerin'],['Blonay'],['Caux'],['Les Pléiades'],['Rochers-de-Naye']],names:['Swiss Riviera','Montreux Riviera']}
 ];
 function swissContext(stop,context) {
  const day=context.day||{},trip=context.trip||{},location=object(stop.location);
  // Explicit foreign country suffixes contradict a broader trip/day hint.
  // This bounded conflict guard is not a geocoder or a worldwide place catalog.
  const foreignSuffix=/\b(?:usa|united states(?: of america)?|uk|united kingdom|uae|united arab emirates|oman|france|italy|germany|austria|liechtenstein|canada)\s*$/;
  if([text(stop.location),location.name,location.address,stop.placeQuery].some(value=>foreignSuffix.test(key(value))))return false;
  const localCountry=first(stop.country,location.country,day.country);
  if(localCountry&&!/^(?:switzerland|suisse|schweiz|svizzera|ch|che)$/.test(key(localCountry)))return false;
  if(localCountry&&!coordinates(stop))return true;
  const point=coordinates(stop);
  // A name match is still required. Coordinates only reject a namesake far
  // from this catalog; they are never used as an invented place or boundary.
  if(point)return point[0]>=46 && point[0]<=47.2 && point[1]>=5.8 && point[1]<=7.5;
  const fields=[stop.country,location.country,day.country,trip.country,trip.name,day.title,day.town,stop.placeQuery];
  if(fields.some(value=>/\b(switzerland|suisse|schweiz|svizzera|swiss riviera|montreux riviera|lake geneva riviera|lavaux)\b/.test(key(value))))return true;
  return regions.some(region=>region.places.some(place=>place.some(alias=>same(day.town,alias))));
 }
 function knownPlace(stop,context) {
  if(!swissContext(stop,context))return null;
  const query=first(text(stop.location),object(stop.location).name,stop.placeQuery);
  // A concrete saved place takes precedence over incidental route wording in
  // the activity title. Unlocated alternatives can share a region, not a town.
  const value=query||text(stop.label), matches=[];
  const alternatives=value.split(query?/\s*(?:\/|\bor\b)\s*/i:/\s*(?:\/|\bor\b|\band\b|&|\bto\b|\btowards?\b|\bvia\b|→|\+)\s*/i).filter(text);
  // An unresolved alternative cannot be silently discarded just because the
  // other town is in this small catalog. Keep the original choice visible.
  if(alternatives.length>1&&alternatives.some(part=>!regions.some(region=>region.names.some(alias=>contains(part,alias))||region.places.some(place=>place.some(alias=>contains(part,alias))))))return null;
  for(const region of regions){
   const places=region.places.filter(place=>place.some(alias=>contains(value,alias)));
   if(places.length||region.names.some(alias=>contains(value,alias)))matches.push({area:region.area,subarea:places.length===1?places[0][0]:'',source:'place'});
  }
  return matches.length===1?matches[0]:null;
 }
 function airportName(stop) {
  const value=first(text(stop.location),object(stop.location).name,stop.placeQuery);
  const match=value.match(/^(.+?\b(?:international\s+)?airport)\b/i);
  if(!match||key(match[1]).split(' ').length<2||/^(?:at|near|from|to|arrival|pickup|pick up)\b/i.test(match[1]))return '';
  return text(match[1]);
 }
 function metadata(stop, context = {}) {
  stop=stop||{};const location=object(stop.location);
  const area=own(stop,'area')?text(stop.area):first(stop.mainArea,stop.region,location.area,location.mainArea,location.region);
  const subarea=own(stop,'subarea')?text(stop.subarea):first(stop.subArea,location.subarea,location.subArea,stop.neighborhood,stop.neighbourhood,location.neighborhood,location.neighbourhood);
  const town=first(stop.city,stop.town,location.city,location.town);
  if(own(stop,'area')||area){
   const derived=area&&!own(stop,'subarea')&&!subarea&&!town?knownPlace(stop,context):null;
   return {area,subarea:subarea||(!own(stop,'subarea')?(town||(derived&&same(derived.area,area)?derived.subarea:'')):''),source:area?'explicit':''};
  }
  if(town)return {area:town,subarea,source:'explicit'};
  const inferred=knownPlace(stop,context),airport=airportName(stop);
  const value=inferred||(airport?{area:airport,subarea:'',source:'place'}:{area:'',subarea:'',source:''});
  return {...value,subarea:own(stop,'subarea')?text(stop.subarea):(subarea||value.subarea)};
 }
 const generic = new Set('the of and at in on to from near for via a an airport international terminal arrivals departures viewpoint view point waterfall waterfalls valley lake mount mountain mountainroad road bridge station bus train car rental pickup parking entrance exit north south east west upper lower main central national park lunch dinner breakfast picnic hotel resort restaurant stop walk route day trip town city village center centre break rest scenic sightseeing old new'.split(' '));
 const useful = words => words.length>=2 && words.some(word=>word.length>=4&&!generic.has(word)) && !words.some(word=>/\d/.test(word));
 function placeWords(stop) {return key(first(text(stop.location),object(stop.location).name,stop.placeQuery)).split(' ').filter(Boolean);}
 function dayAnchor(day) {
  // Only a named leading place in the source title, not the day's base town.
  let name=text(day.title).split(/\s*(?:[—–→|+:]|\s+-\s+)\s*/)[0];
  name=name.replace(/\s+(?:waterfalls?|viewpoints?|highlands?|loop|route|walk|day|trip)$/i,'').trim();
  const words=key(name).split(' ');return useful(words)?{name,words}:null;
 }
 function anchorMatches(stop,anchor) {
  const value=first(text(stop.location),object(stop.location).name,stop.placeQuery,stop.label);
  if(contains(value,anchor.name))return true;
  // A geographic generic can be omitted by the source (e.g. "River Cedar"
  // followed by "Cedar falls"); require the source day's distinctive name.
  if(/^(?:wadi|jabal|mount|mountain|lake|river|valley)$/.test(anchor.words[0])){
   const name=anchor.words.slice(1).join(' ');return name.length>=5 && contains(value,name);
  }
  return false;
 }
 function projectDay(day, trip) {
  day=day||{};const stops=Array.isArray(day.timeline)?day.timeline:[],context={day,trip};
  const projected=stops.map(stop=>metadata(stop,context)),anchor=dayAnchor(day);
  // Source-named places may span several consecutive activities, including a
  // meal explicitly naming that place. An unnamed meal never inherits it.
  if(anchor){
   const matching=stops.map((stop,index)=>!own(stop,'area')&&!projected[index].area&&anchorMatches(stop,anchor));
   for(let i=0;i<stops.length;){if(!matching[i]){i++;continue;}let end=i+1;while(matching[end])end++;if(end-i>=2)for(let n=i;n<end;n++)projected[n]={...projected[n],area:anchor.name,source:'day-place'};i=end;}
  }
  // A shared prefix is evidence only for adjacent concrete saved places.
  // Do not collect a later return or fill gaps with unnamed transport/meals.
  for(let i=0;i<stops.length-1;i++){
   if(own(stops[i],'area')||projected[i].area)continue;
   let words=placeWords(stops[i]),end=i+1;
   while(end<stops.length&&!own(stops[end],'area')&&!projected[end].area){
    const next=placeWords(stops[end]);let n=0;while(n<words.length&&words[n]===next[n])n++;const common=words.slice(0,n);
    if(!useful(common))break;words=common;end++;
   }
   if(end-i<2)continue;
   const original=first(text(stops[i].location),object(stops[i].location).name,stops[i].placeQuery);
   const tokens=[...original.matchAll(/[\p{L}\p{N}]+/gu)],last=tokens[words.length-1];
   const area=text(original.slice(0,last.index+last[0].length));
   for(let n=i;n<end;n++)projected[n]={...projected[n],area,source:'shared-place'};
   i=end-1;
  }
  stops.forEach((stop,index)=>{
   if(!index||own(stop,'area')||projected[index].area||first(text(stop.location),object(stop.location).name,object(stop.location).address,stop.placeQuery)||safeURL(stop.directionsUrl)||safeURL(stop.mapUrl)||coordinates(stop))return;
   const previous=stops[index-1],airport=airportName(previous),label=text(stop.label);
   const pickup=label.split(/[—–;]/)[0];
   // An unlocated pickup immediately after an airport arrival, followed by an
   // explicit departure, stays with that arrival. Never infer new coordinates.
   if(airport&&/\b(?:land|arriv\w*|customs)\b/i.test(previous.label||'')&&/^pick\s*up\b/i.test(pickup)&&!(/\b(?:at|from|in|near)\b/i.test(pickup))&&/\b(?:head|drive|depart|leave)\b/i.test(label.slice(pickup.length)))projected[index]={...projected[index],area:airport,source:'arrival-context'};
  });
  return projected;
 }
 function groupDay(day,trip) {
  const groups=[],stops=day&&Array.isArray(day.timeline)?day.timeline:[],projected=projectDay(day,trip);
  stops.forEach((stop,index)=>{
   const {area,subarea,source}=projected[index],entry={stop,index};let group=groups[groups.length-1];
   if(!group||key(group.area)!==key(area)){group={area,source,entries:[],subgroups:[]};groups.push(group);}
   group.entries.push(entry);let subgroup=group.subgroups[group.subgroups.length-1];
   if(!subgroup||key(subgroup.subarea)!==key(subarea)){subgroup={subarea,entries:[]};group.subgroups.push(subgroup);}subgroup.entries.push(entry);
  });
  return groups;
 }
 function locationLabel(stop, context = {}) {
  const value=first(text(stop&&stop.location),object(stop&&stop.location).address,stop&&stop.placeQuery),label=key(stop&&stop.label);
  // Numbers generally carry useful address/entrance information, even when a
  // query begins with the POI name. Never hide that extra detail.
  if(!value||/\d/.test(value))return value;
  const normalized=key(value);
  const detailWords='entrance exit parking level floor platform terminal reception desk access address road street avenue lane door'.split(' ');
  if(detailWords.some(word=>contains(value,word)&&!contains(stop&&stop.label,word)))return value;
  if(label&&(contains(value,stop.label)||contains(stop.label,value)))return '';
  if([context.area,context.subarea].some(name=>same(value,name)))return '';
  const ignored=new Set('the of de du des le la les switzerland suisse schweiz svizzera oman'.split(' '));
  const contextWords=key([context.area,context.subarea].join(' ')).split(' '),labelWords=label.replace(/\bchateau\b/g,'castle').split(' ');
  const remaining=normalized.replace(/\bchateau\b/g,'castle').split(' ').filter(word=>!ignored.has(word)&&!contextWords.includes(word));
  return remaining.length&&remaining.every(word=>labelWords.includes(word))?'':value;
 }
 function heading(label, entries, parent = '') {
  return !text(label)||same(label,parent)||(entries.length===1&&same(label,entries[0].stop.label))?'':text(label);
 }
 function nextContext(stop,trip={}) {
  trip=trip||{};
  const info=object(stop&&stop.stopInfo);
  for(const [label,value] of [['Parking',info.parking],['Hours',info.hours],['Note',stop&&stop.note],['Tip',info.tip],['Duration',info.duration]])if(text(value)&&!same(value,stop&&stop.label))return {label,value:text(value)};
  // The historical "chf" amount key follows the trip's declared base currency,
  // matching the established details/export semantics for legacy fee objects.
  const fee=typeof info.fee==='number'?info.fee:object(info.fee).chf,currency=text(trip.baseCurrency);
  if(typeof fee==='number'&&Number.isFinite(fee)&&fee>=0&&/^[A-Z]{3}$/.test(currency))return {label:'Entry',value:fee===0?'Free':currency+' '+fee.toLocaleString('en',{maximumFractionDigits:2})};
  return null;
 }
 const zoneFormats=new Map();
 function zoneFormat(zone) {
  if(!text(zone))return null;
  if(!zoneFormats.has(zone))try{zoneFormats.set(zone,new Intl.DateTimeFormat('en-GB-u-ca-gregory-nu-latn',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}));}catch(error){return null;}
  return zoneFormats.get(zone);
 }
 function zoneParts(instant,zone) {
  const format=zoneFormat(zone);if(!format||!Number.isFinite(instant))return null;
  const parts=Object.fromEntries(format.formatToParts(new Date(instant)).map(part=>[part.type,part.value]));
  return {date:parts.year+'-'+parts.month+'-'+parts.day,time:parts.hour+':'+parts.minute};
 }
 function dateStamp(value) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return null;
  const stamp=Date.parse(value+'T00:00:00Z');return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value?stamp:null;
 }
 function wallInstant(date,clock,zone) {
  const base=dateStamp(date),match=/^(\d{1,2}):([0-5]\d)$/.exec(text(clock));
  if(base===null||!match||+match[1]>23||!zoneFormat(zone))return null;
  const time=match[1].padStart(2,'0')+':'+match[2],nominal=base+(+match[1]*60+ +match[2])*60000,offsets=new Set();
  // Sample both sides of a possible offset change, then accept exactly one
  // instant matching the supplied wall clock. DST gaps/duplicates stay unknown.
  for(let day=-2;day<=2;day++){
   const probe=nominal+day*86400000,parts=zoneParts(probe,zone);
   const offset=Date.parse(parts.date+'T'+parts.time+':00Z')-probe;if(Number.isFinite(offset))offsets.add(offset);
  }
  const matches=[...offsets].map(offset=>nominal-offset).filter(instant=>{const parts=zoneParts(instant,zone);return parts&&parts.date===date&&parts.time===time;});
  return matches.length===1?matches[0]:null;
 }
 function incomingLeg(day,trip={},index) {
  trip=trip||{};
  const stops=day&&Array.isArray(day.timeline)?day.timeline:[],stop=stops[index],previous=stops[index-1];
  if(!Number.isInteger(index)||!stop||!previous)return null;
  const minutes=stop.incomingTravelMinutes;
  if(typeof minutes!=='number'||!Number.isSafeInteger(minutes)||minutes<0)return null;
  if(own(stop,'incomingTravelFromStopId')&&(!text(stop.incomingTravelFromStopId)||stop.incomingTravelFromStopId!==previous._visitId))return null;
  const hours=Math.floor(minutes/60),remainder=minutes%60,duration=hours?hours+' h'+(remainder?' '+remainder+' min':''):minutes+' min';
  const result={minutes,duration,label:'Est. '+duration,leaveBy:null};
  const arrivalZone=first(stop.timeZone,day.timeZone,trip.timeZone),originZone=first(previous.timeZone,day.timeZone,trip.timeZone);
  if(!zoneFormat(arrivalZone)||!zoneFormat(originZone))return result;
  let date=text(day.date);
  if(!date){const firstDay=dateStamp(trip.startDate),dayIndex=Array.isArray(trip.days)?trip.days.indexOf(day):-1;if(firstDay!==null&&dayIndex>=0)date=new Date(firstDay+dayIndex*86400000).toISOString().slice(0,10);}
  const arrival=wallInstant(date,stop.time,arrivalZone);if(arrival===null)return result;
  const departure=arrival-minutes*60000;
  if(!Number.isFinite(departure)||Math.abs(departure)>8640000000000000)return result;
  const local=zoneParts(departure,originZone);if(local)result.leaveBy={...local,timeZone:originZone};
  return result;
 }
 return Object.freeze({metadata,coordinates,directions,projectDay,groupDay,locationLabel,heading,nextContext,incomingLeg});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=ItineraryModel;
