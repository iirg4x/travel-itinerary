import { cIcon } from './trip-presenters.js';
import { esc, toast } from './ui-primitives.js';

/* Explicit, read-only day sharing. This projection never serializes a trip. */
'use strict';
const DaySharing = (() => {
 const text=value=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim():'';
 function point(lat,lon){return typeof lat==='number'&&typeof lon==='number'&&Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180?[lat,lon]:null;}
 function parsePoint(value){
  if(typeof value!=='string'||!/^\s*[+-]?(?:\d+(?:\.\d+)?|\.\d+)\s*,\s*[+-]?(?:\d+(?:\.\d+)?|\.\d+)\s*$/.test(value))return null;
  const parts=value.split(',').map(Number);return point(parts[0],parts[1]);
 }
 function linkPoint(value){
  if(typeof value!=='string')return null;
  let url;try{url=new URL(value);}catch(_){return null;}
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.port)return null;
  const host=url.hostname.toLowerCase(),path=url.pathname;
  if(host==='maps.apple.com'&&(path==='/'||path==='')){
   // Destination takes precedence over map centre or origin. Never copy a URL.
   const destination=url.searchParams.get('daddr');
   if(destination!==null)return parsePoint(destination);
   return parsePoint(url.searchParams.get('q'))||parsePoint(url.searchParams.get('ll'));
  }
  if(!['google.com','www.google.com','maps.google.com'].includes(host))return null;
  if((host==='maps.google.com'&&path==='/')||/^\/maps\/?$/.test(path))return parsePoint(url.searchParams.get('q'));
  if(/^\/maps\/dir\/?$/.test(path))return parsePoint(url.searchParams.get('destination'));
  if(/^\/maps\/search\/?$/.test(path))return parsePoint(url.searchParams.get('query'));
  const match=path.match(/^\/maps\/search\/([^/]+)\/?$/);
  if(match){try{return parsePoint(decodeURIComponent(match[1]));}catch(_){return null;}}
  return null;
 }
 function directions(stop){
  const coordinates=point(stop.lat,stop.lon)||linkPoint(stop.directionsUrl)||linkPoint(stop.mapUrl);
  return coordinates?'https://www.google.com/maps/search/?api=1&query='+coordinates.join(','):'';
 }
 function time(value){
  const valueText=text(value),clock='(?:(?:[01]?\\d|2[0-3]):[0-5]\\d|(?:0?[1-9]|1[0-2])(?::[0-5]\\d)?\\s*[ap]m)';
  return new RegExp('^'+clock+'(?:\\s*[–—-]\\s*'+clock+')?$','i').test(valueText)?valueText:'';
 }
 function date(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return '';
  const parsed=new Date(value+'T12:00:00Z');return Number.isFinite(+parsed)&&parsed.toISOString().slice(0,10)===value?value:'';
 }
 function snapshot(trip,index){
  if(!Number.isInteger(index)||index<0||!Array.isArray(trip?.days)||!trip.days[index])throw Error('Day not found.');
  const day=trip.days[index];let dayDate=date(day.date);
  if(!dayDate&&date(trip.startDate)){const parsed=new Date(trip.startDate+'T12:00:00Z');parsed.setUTCDate(parsed.getUTCDate()+index);dayDate=parsed.toISOString().slice(0,10);}
  const stops=Object.freeze((Array.isArray(day.timeline)?day.timeline:[]).map((stop,index)=>{
   const source=stop&&typeof stop==='object'?stop:{};
   return Object.freeze({name:text(source.label)||'Stop '+(index+1),time:time(source.time),directions:directions(source)});
  }));
  const heading='Day '+(index+1)+(dayDate?' · '+dayDate:'');
  const lines=stops.map((stop,index)=>(index+1)+'. '+stop.name+(stop.time?' · '+stop.time:'')+(stop.directions?'\n'+stop.directions:''));
  const content=heading+'\n\n'+(lines.length?lines.join('\n\n'):'No stops planned.');
  return Object.freeze({heading,date:dayDate,stops,text:content,filename:'itinerary-day-'+(dayDate||String(index+1))+'.txt'});
 }
 return Object.freeze({snapshot,directions,time});
})();

function app_openDayShare(trip,index){
 let snapshot;try{snapshot=DaySharing.snapshot(trip,index);}catch(error){toast(error.message);return;}
 const hasNativeShare=typeof navigator.share==='function';
 const ui=this.sheet('<div class="sheet-title-row"><h3>Share day</h3><button type="button" class="icon-btn" id="dayShareClose" aria-label="Close share preview">'+cIcon('close')+'</button></div>'+
  '<div class="day-share-preview" aria-label="Day share preview"><p>'+esc(snapshot.heading)+'</p><ol>'+snapshot.stops.map(stop=>'<li><div class="day-share-stop"><strong>'+esc(stop.name)+'</strong>'+(stop.time?'<span>'+esc(stop.time)+'</span>':'')+'</div>'+(stop.directions?'<a href="'+esc(stop.directions)+'" target="_blank" rel="noopener noreferrer">Directions '+cIcon('arrow')+'</a>':'')+'</li>').join('')+'</ol>'+(!snapshot.stops.length?'<p>No stops planned.</p>':'')+'</div>'+
  '<div class="sheet-actions day-share-actions">'+(hasNativeShare?'<button type="button" class="btn" id="dayShareNative">Share</button>':'')+'<button type="button" class="btn ghost" id="dayShareCopy">Copy</button><button type="button" class="btn ghost" id="dayShareSave">Save file</button></div><p class="hint" id="dayShareStatus" role="status" aria-live="polite" hidden></p>');
 ui.sheet.dataset.autosave='true';
 const status=message=>{if(!ui.isCurrent())return;const node=ui.$('#dayShareStatus');node.textContent=message;node.hidden=!message;};
 ui.$('#dayShareClose').onclick=ui.close;
 if(hasNativeShare)ui.$('#dayShareNative').onclick=async event=>{
  const button=event.currentTarget;button.disabled=true;status('');
  try{await navigator.share({title:snapshot.heading,text:snapshot.text});}
  catch(error){if(error?.name!=='AbortError')status('Sharing is unavailable. Use Copy or Save file.');}
  finally{if(ui.isCurrent())button.disabled=false;}
 };
 ui.$('#dayShareCopy').onclick=async()=>{try{await this.copyText(snapshot.text);status('Copied');}catch(_){status('Could not copy. Use Save file.');}};
 ui.$('#dayShareSave').onclick=()=>{
  let url;
  try{
   url=URL.createObjectURL(new Blob([snapshot.text],{type:'text/plain;charset=utf-8'}));
   const link=document.createElement('a');link.href=url;link.download=snapshot.filename;document.body.appendChild(link);link.click();link.remove();
   // Give Safari time to hand the file to its native save surface.
   setTimeout(()=>URL.revokeObjectURL(url),60000);status('File ready');
  }catch(_){if(url)URL.revokeObjectURL(url);status('Could not save. Use Copy.');}
 };
 ui.focus?.('#dayShareClose');
 return ui;
};

export { DaySharing, app_openDayShare };
export default DaySharing;
