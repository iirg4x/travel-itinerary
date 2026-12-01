import { openTripSync } from './trip-sync-ui.js';
import { AppData } from './storage-repository.js';
import { Storage } from './storage.js';
import { cIcon } from './trip-presenters.js';
import { esc, svg, toast } from './ui-primitives.js';

const text=value=>typeof value==='string'||typeof value==='number'?String(value).trim():'';
function preparation(trip){
 const sections=(Array.isArray(trip?.prep)?trip.prep:[]).filter(section=>section&&typeof section==='object').map(section=>({
  title:text(section.title)||'Checklist',
  items:(Array.isArray(section.items)?section.items:[]).filter(item=>item&&typeof item==='object'&&text(item.text)).map(item=>({
   id:typeof item.id==='string'||typeof item.id==='number'?String(item.id):null,text:text(item.text),hint:text(item.hint)
  }))
 })).filter(section=>section.items.length);
 return AppData.prepIds(sections);
}
function utilitySheet(app,title,body,options){
 const ui=app.sheet('<div class="sheet-title-row"><h3>'+esc(title)+'</h3><button type="button" class="icon-btn" id="utilityClose" aria-label="Close">'+cIcon('close')+'</button></div>'+body,options);
 ui.$('#utilityClose').onclick=ui.close;
 return ui;
}
function openTripPreparation(app,trip){
 if(!trip)return;
 const sections=preparation(trip),items=sections.flatMap(section=>section.items),tracked=items.filter(item=>item.id!==null);
 const checked=item=>Storage.get('prep_'+trip.id+'_'+item.id)==='1';
 const progress=tracked.length?'<p class="trip-prep-progress" id="tripPrepProgress" aria-live="polite">'+tracked.filter(checked).length+' of '+tracked.length+' checked</p>':'';
 const content=sections.map(section=>'<div class="trip-prep-section"><h4>'+esc(section.title)+'</h4>'+section.items.map(item=>{
  const label='<span>'+esc(item.text)+(item.hint?'<small>'+esc(item.hint)+'</small>':'')+'</span>';
  return item.id===null?'<p>'+label+'</p>':'<label class="trip-prep-check"><input type="checkbox" data-trip-prep="'+esc(item.id)+'"'+(checked(item)?' checked':'')+'>'+label+'</label>';
 }).join('')+'</div>').join('');
 const sheet=utilitySheet(app,'Trip preparation',progress+(content||'<p class="hint">No pre-departure list was included.</p>'));
 sheet.sheet.dataset.autosave='true';
 const inputs=[...sheet.sheet.querySelectorAll('[data-trip-prep]')];
 inputs.forEach(input=>input.onchange=()=>{
  try{
   Storage.set('prep_'+trip.id+'_'+input.dataset.tripPrep,input.checked?'1':'0');
   inputs.forEach(other=>{if(other.dataset.tripPrep===input.dataset.tripPrep)other.checked=input.checked;});
   const detail=sheet.$('#tripPrepProgress');if(detail)detail.textContent=inputs.filter(item=>item.checked).length+' of '+inputs.length+' checked';
  }catch(error){input.checked=!input.checked;toast(error.message);}
 });
 return sheet;
}
function openAppSettings(app){
 const theme=()=>document.documentElement.getAttribute('data-theme')==='light'?'Light':'Dark',current=theme();
 const sheet=utilitySheet(app,'App settings','<h4>Appearance</h4><div class="menu-list">'+['Light','Dark'].map(name=>
  '<button type="button" data-app-theme="'+name+'" aria-pressed="'+String(name===current)+'">'+svg(name==='Light'?'sun':'moon')+name+(name===current?' '+cIcon('check'):'')+'</button>').join('')+'</div>'+(app.sync?'<h4>Data</h4><div class="menu-list"><button type="button" id="openTripSync">'+cIcon('archive')+'Sync across phones</button></div>':''));
 const cloud=sheet.$('#openTripSync');
 if(cloud)cloud.onclick=()=>openTripSync(app.sync,body=>utilitySheet(app,'Sync your trips',body,{variant:'sync'}));
 sheet.sheet.querySelectorAll('[data-app-theme]').forEach(button=>button.onclick=()=>{
  if(theme()!==button.dataset.appTheme)app.toggleTheme();
  sheet.close();
 });
 return sheet;
}
export { openAppSettings, openTripPreparation, preparation, utilitySheet };
