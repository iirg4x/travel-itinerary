import { isoLocal } from './dates.js';
import { View } from './router.js';
import { AppData } from './storage-repository.js';
import { TripTickets } from './tickets.js';
import { cIcon, companionURL, tripPath } from './trip-presenters.js';
import { esc, toast, uid } from './ui-primitives.js';

const EssentialsModel=Object.freeze({
 text(value){return typeof value==='string'||typeof value==='number'?String(value).trim():'';},
 day(app,trip){
  const days=Array.isArray(trip?.days)?trip.days:[],saved=app.lastDay(trip?.id);
  if(!days.length)return null;
  if(Number.isInteger(saved)&&saved>=0&&saved<days.length)return saved;
  const today=isoLocal(),index=days.findIndex((day,i)=>isoLocal(trip.dayDate(i))===today);
  return index>=0?index:0;
 },
 records(items,kind){
  if(!Array.isArray(items))return [];
  return items.filter(item=>item&&typeof item==='object'&&!Array.isArray(item)).map(item=>({
   title:this.text(kind==='stay'?item.name:item.label)||this.text(kind==='stay'?item.loc:'')||(kind==='stay'?'Accommodation':'Booking'),
   detail:kind==='stay'?[this.text(item.nights),this.text(item.loc)].filter(Boolean).join(' · '):this.text(item.detail||item.note),
   url:companionURL(item.url),kind
  }));
 },
 custom(trip,kind){
  const rows=trip?.quickAccess?.[kind];
  if(!Array.isArray(rows))return [];
  return rows.filter(row=>row&&typeof row.id==='string'&&row.id&&this.text(row.title)).map(row=>({
   id:row.id,title:this.text(row.title),detail:this.text(row.detail),url:kind==='bookings'?companionURL(row.url):'',kind
  }));
 },
 featured(day,tickets){
  const stops=Array.isArray(day?.timeline)?day.timeline:[];
  for(const stop of stops){
   const ticket=stop._visitId&&tickets.find(file=>file.scope!=='trip'&&file.stopId===stop._visitId);
   if(ticket)return {title:this.text(stop.label)||ticket.name,detail:'Saved ticket',ticket};
  }
  for(const stop of stops){
   const link=stop.bookLink,url=companionURL(link?.url),label=this.text(link?.label);
   if(url&&(/\b(ticket|tickets|pass)\b/i.test(label)||/\.pdf(?:[?#]|$)/i.test(url))){
    return {title:this.text(stop.label)||label||'Ticket',detail:label||'Ticket link',url};
   }
  }
  return null;
 },
 icon(title,kind){
  if(kind==='stay'||/\b(hotel|accommodation)\b/i.test(title))return 'bed';
  if(/\b(rental|car hire)\b/i.test(title))return 'car';
  if(/\b(insurance|policy)\b/i.test(title))return 'insurance';
  return kind==='file'?'document':'ticketStub';
 }
});

class CompanionEssentialsView extends View{
 constructor(app,params){
  super(app,params);this.trip=app.store.get(params.id);this.title='Essentials';this.companion=true;
  this.idx=this.trip?EssentialsModel.day(app,this.trip):null;
  this.files=app._tripTicketRecords?.get(params.id)||[];
 }
 build(){const el=super.build();el.classList.add('companion-view','essentials-view');return el;}
 daySummary(){
  if(this.idx===null)return '';
  const date=this.trip.dayDate(this.idx);
  return 'Day '+(this.idx+1)+(Number.isNaN(date.getTime())?'':' · '+date.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}));
 }
 panel(title,body){
  const sheet=this.app.sheet('<div class="sheet-title-row"><h3>'+esc(title)+'</h3><button type="button" class="icon-btn" id="hubClose" aria-label="Close">'+cIcon('close')+'</button></div>'+body);
  sheet.$('#hubClose').onclick=sheet.close;
  return sheet;
 }
 items(){
  const t=this.trip;
  return [...EssentialsModel.records(t.hotels,'stay'),...EssentialsModel.records(t.bookings,'booking'),
   ...EssentialsModel.custom(t,'bookings'),...this.files.map(file=>({kind:'file',title:file.name,detail:file.scope==='trip'?'Saved document':'Saved ticket',file}))];
 }
 notes(){
  const rows=EssentialsModel.custom(this.trip,'notes'),legacy=EssentialsModel.text(this.trip.notes);
  return legacy?[...rows,{title:'Trip notes',detail:legacy}]:rows;
 }
 featureHTML(feature){
  const inside=cIcon('ticketStub')+'<span class="hub-copy"><strong>'+esc(feature.title)+'</strong><small>'+esc(feature.detail)+'</small></span><span class="hub-open-label">'+(feature.ticket?'Open ticket':'Open link')+' '+cIcon('arrow')+'</span>';
  return feature.ticket?'<button type="button" class="hub-feature hub-surface" data-hub-file="'+esc(feature.ticket.id)+'">'+inside+'</button>':
   '<a class="hub-feature hub-surface" href="'+esc(feature.url)+'" target="_blank" rel="noopener">'+inside+'</a>';
 }
 content(){
  const feature=EssentialsModel.featured(this.trip.days[this.idx],this.files);
  const items=this.items().filter(item=>!item.file||item.file.id!==feature?.ticket?.id),notes=this.notes();
  this.visibleItems=items;this.visibleNotes=notes;
  const row=(item,index)=>'<button type="button" class="hub-row" data-hub-item="'+index+'">'+cIcon(EssentialsModel.icon(item.title,item.kind))+'<span class="hub-copy"><strong>'+esc(item.title)+'</strong>'+(item.detail?'<small>'+esc(item.detail)+'</small>':'')+'</span>'+cIcon('chevron')+'</button>';
  return (feature?this.featureHTML(feature):'')+
   (items.length?'<section class="hub-saved"><h2>Saved</h2><div class="hub-surface">'+items.map(row).join('')+'</div></section>':'')+
   (notes.length?'<section class="hub-notes" aria-label="Pinned notes">'+notes.map((item,i)=>{
    const inside=cIcon('pin')+'<span class="hub-copy"><small>Pinned note</small><strong>'+esc(item.title)+'</strong><span class="hub-note-text">'+esc(item.detail)+'</span></span>';
    return item.id?'<button type="button" class="hub-note hub-surface" data-hub-note="'+i+'">'+inside+cIcon('chevron')+'</button>':'<article class="hub-note hub-surface">'+inside+'</article>';
   }).join('')+'</section>':'');
 }
 render(){
  if(!this.trip)return this.app.notFound();
  const back=tripPath(this.trip.id,'day/'+((this.idx??0)+1));
  return '<h1 class="sr-only">Essentials</h1><div class="hub-top"><a class="hub-back" href="#'+esc(back)+'">'+cIcon('chevron')+'Trip</a><span>'+esc(this.daySummary())+'</span><button type="button" id="hubAdd" aria-haspopup="dialog">'+cIcon('plus')+'Add</button></div><div id="hubContent">'+this.content()+'</div>';
 }
 paint(){
  const target=this.el.querySelector('#hubContent');
  const html=this.content();if(html!==this._content){target.innerHTML=html;this._content=html;}
 }
 async refreshFiles(){
  const token=this._refreshToken=(this._refreshToken||0)+1;
  try{
   const files=await TripTickets.list({tripId:this.trip.id});
   if(this._refreshToken!==token||this.app.router.current!==this||!this.el.isConnected)return;
   this.files=files;this.trip=this.app.store.get(this.trip.id)||this.trip;this.paint();
  }catch{}
 }
 mount(){
  if(!this.trip)return;
  this._content=this.el.querySelector('#hubContent').innerHTML;
  this.el.onclick=event=>{
   const button=event.target.closest('button');if(!button)return;
   if(button.id==='hubAdd'){this.openAdd();return;}
   if(button.dataset.hubFile){const file=this.files.find(item=>item.id===button.dataset.hubFile);if(file)this.app.openTicketFile(file);return;}
   if(button.hasAttribute('data-hub-item')){const item=this.visibleItems[Number(button.dataset.hubItem)];if(item)this.openItem(item);return;}
   if(button.hasAttribute('data-hub-note')){const note=this.visibleNotes[Number(button.dataset.hubNote)];if(note)this.openEditor('notes',note);}
  };
  this._changed=()=>this.refreshFiles();
  window.addEventListener('trip-tickets-changed',this._changed);this.refreshFiles();
 }
 unmount(){
  this._refreshToken=(this._refreshToken||0)+1;
  if(this._changed)window.removeEventListener('trip-tickets-changed',this._changed);
 }
 openItem(item){
  if(item.file){this.app.openTicketFile(item.file);return;}
  if(item.kind==='bookings'&&item.id){this.openEditor('bookings',item);return;}
  this.panel(item.title,(item.detail?'<p class="hub-detail">'+esc(item.detail)+'</p>':'')+
   (item.url?'<a class="btn block" href="'+esc(item.url)+'" target="_blank" rel="noopener">Open booking '+cIcon('arrow')+'</a>':''));
 }
 openAdd(){
  const ui=this.panel('Add to Essentials','<div class="menu-list">'+
   '<button type="button" id="hubAddDocument">'+cIcon('document')+'Attach document</button>'+
   '<button type="button" id="hubAddBooking">'+cIcon('ticketStub')+'Save booking</button>'+
   '<button type="button" id="hubAddNote">'+cIcon('pin')+'Write a note</button></div>');
  ui.$('#hubAddDocument').onclick=()=>this.openAttach();
  ui.$('#hubAddBooking').onclick=()=>this.openEditor('bookings');
  ui.$('#hubAddNote').onclick=()=>this.openEditor('notes');
 }
 openAttach(){
  const day=this.idx,stops=this.trip.days[day]?.timeline||[];
  const ui=this.panel('Attach document','<div class="form-row"><label>Link to</label><select id="hubFileStop"><option value="">Whole trip</option>'+
   stops.map((stop,i)=>'<option value="'+i+'">Day '+(day+1)+' · '+esc(stop.label||'Stop')+'</option>').join('')+
   '</select></div><p class="hint">PDF or image, up to 10 MiB. Saved on this device.</p><input type="file" id="hubFile" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp" hidden>'+
   '<p class="form-error" id="hubFileError" role="alert"></p><button type="button" class="btn block" id="hubChoose">Choose from Files</button>');
  ui.sheet.dataset.autosave='true';
  const file=ui.$('#hubFile'),choose=ui.$('#hubChoose');
  choose.onclick=()=>file.click();
  file.onchange=async()=>{
   const selected=file.files?.[0];if(!selected)return;
   choose.disabled=true;ui.$('#hubFileError').textContent='';
   try{
    const stop=ui.$('#hubFileStop').value;
    if(stop==='')await TripTickets.addDocument(this.app,this.trip.id,selected);
    else{
     const current=this.app.store.get(this.trip.id)?.days?.[day]?.timeline?.[Number(stop)];
     if(current!==stops[Number(stop)])throw Error('The itinerary changed. Reopen Attach document and choose the stop again.');
     await TripTickets.add(this.app,this.trip.id,day,Number(stop),selected);
    }
    if(ui.isCurrent()){ui.close();toast('Document saved');}
   }catch(error){if(ui.isCurrent())ui.$('#hubFileError').textContent=error.message||'Could not save the document.';}
   finally{choose.disabled=false;file.value='';}
  };
 }
 openEditor(kind,item=null){
  const note=kind==='notes',title=note?(item?'Edit note':'Write a note'):(item?'Saved booking':'Save booking');
  const url=item?.url||'';
  const ui=this.panel(title,'<form id="hubEditor"><div class="form-row"><label>Title</label><input id="hubTitle" required maxlength="120" autocomplete="off" value="'+esc(item?.title||'')+'"></div>'+
   '<div class="form-row"><label>'+(note?'Note':'Details')+'</label><textarea id="hubDetail" rows="4" maxlength="8000" '+(note?'required':'')+'>'+esc(item?.detail||'')+'</textarea></div>'+
   (!note?'<div class="form-row"><label>Booking link (optional)</label><input id="hubURL" type="url" autocomplete="off" autocapitalize="off" value="'+esc(url)+'"></div>':'')+
   '<p class="form-error" id="hubEditorError" role="alert"></p><div class="sheet-actions">'+
   (url?'<a href="'+esc(url)+'" class="btn ghost" target="_blank" rel="noopener">Open booking</a>':'')+
   '<button type="submit" class="btn">Save</button></div>'+
   (item?'<button type="button" id="hubDelete" class="btn ghost">Delete '+(note?'note':'booking')+'</button>':'')+'</form>');
  const fail=error=>{if(ui.isCurrent())ui.$('#hubEditorError').textContent=error.message;};
  const change=(entry,remove=false)=>Promise.resolve(AppData.writeModal(ui,()=>{try{
   const raw=this.app.store.trips[this.trip.id];if(!raw)throw Error('This trip no longer exists.');
   const extra=raw.quickAccess&&typeof raw.quickAccess==='object'&&!Array.isArray(raw.quickAccess)?raw.quickAccess:{};
   const rows=Array.isArray(extra[kind])?extra[kind].slice():[];
   const index=item?rows.findIndex(row=>row?.id===item.id):-1;
   if(item&&index<0)throw Error('This item changed. Reopen it and try again.');
   if(remove)rows.splice(index,1);
   else if(item)rows[index]={...rows[index],...entry};
   else rows.push({...entry,id:uid()});
   this.app.store.update(raw.id,{...raw,quickAccess:{...extra,[kind]:rows}});
   this.trip=this.app.store.get(raw.id);this.paint();ui.close();toast(remove?'Removed':'Saved');
  }catch(error){fail(error);}})).catch(fail);
  ui.$('#hubEditor').onsubmit=event=>{
   event.preventDefault();
   const title=ui.$('#hubTitle').value.trim(),detail=ui.$('#hubDetail').value.trim(),entered=ui.$('#hubURL')?.value.trim()||'',target=companionURL(entered);
   if(!title||note&&!detail){fail(Error(note?'Enter a title and note.':'Enter a title.'));return;}
   if(entered&&!target){fail(Error('Use an http or https booking link.'));return;}
   change({title,detail,url:target});
  };
  if(item)ui.$('#hubDelete').onclick=()=>{if(confirm('Delete “'+item.title+'”?'))change(null,true);};
 }
}

export { CompanionEssentialsView, EssentialsModel };
