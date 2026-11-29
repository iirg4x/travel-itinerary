import { isoLocal } from './dates.js';
import { AppMotion } from './motion.js';
import { View } from './router.js';
import { AppData } from './storage-repository.js';
import { Storage } from './storage.js';
import { cIcon, companionRange, companionURL } from './trip-presenters.js';
import { esc, svg, toast } from './ui-primitives.js';

/* Trip-wide information and existing device-local utilities, in one destination. */
'use strict';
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
   label:this.text(kind==='stay'?item.name:item.label)||this.text(kind==='stay'?item.loc:'')||(kind==='stay'?'Accommodation':'Booking'),
   meta:kind==='stay'?[this.text(item.nights),this.text(item.loc)].filter(Boolean).join(' · '):'',
   url:companionURL(item.url)
  }));
 },
 preparation(trip){
  const sections=(Array.isArray(trip?.prep)?trip.prep:[]).filter(section=>section&&typeof section==='object').map(section=>({
   title:this.text(section.title)||'Checklist',
   items:(Array.isArray(section.items)?section.items:[]).filter(item=>item&&typeof item==='object'&&this.text(item.text)).map(item=>({
    id:typeof item.id==='string'||typeof item.id==='number'?String(item.id):null,
    text:this.text(item.text),hint:this.text(item.hint)
   }))
  })).filter(section=>section.items.length);
  return typeof AppData!=='undefined'?AppData.prepIds(sections):sections;
 }
});
class CompanionEssentialsView extends View {
 constructor(app,params){
  super(app,params);this.trip=app.store.get(params.id);this.title='Essentials';this.tab='essentials';this.companion=true;this.showBack=false;
  this.idx=this.trip?EssentialsModel.day(app,this.trip):null;
 }
 build(){const el=super.build();el.classList.add('companion-view','essentials-view');return el;}
 action(id,icon,label,detail='',value=''){
  return '<button type="button" class="essentials-action essentials-row" id="'+id+'">'+(icon==='moon'?svg('moon'):cIcon(icon))+'<span class="essentials-row-copy"><strong>'+esc(label)+'</strong>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</span>'+(value?'<span class="essentials-row-value">'+esc(value)+'</span>':'')+cIcon('chevron')+'</button>';
 }
 appearance(){return (document.documentElement.getAttribute('data-theme')||Storage.get('theme'))==='light'?'Light':'Dark';}
 openAppearance(){
  const dark=this.appearance()==='Dark';
  const sheet=this.app.sheet('<div class="sheet-title-row"><h3>Appearance</h3><button class="icon-btn" id="essentialsCloseTheme" aria-label="Close">'+cIcon('close')+'</button></div>'+
   '<div class="menu-list">'+['Light','Dark'].map(name=>'<button type="button" data-essentials-theme="'+name+'" aria-pressed="'+String(name===(dark?'Dark':'Light'))+'">'+svg(name==='Light'?'sun':'moon')+name+(name===(dark?'Dark':'Light')?' '+cIcon('check'):'')+'</button>').join('')+'</div>');
  sheet.$('#essentialsCloseTheme').onclick=sheet.close;
  sheet.sheet.querySelectorAll('[data-essentials-theme]').forEach(button=>button.onclick=()=>{
   const next=button.dataset.essentialsTheme;
   if(this.appearance()!==next)this.app.toggleTheme();
   this.el.querySelector('#essentialsTheme .essentials-row-value').textContent=this.appearance();
   sheet.close();
  });
 }
 records(items){
  return items.map(item=>'<div class="essentials-record">'+(item.url?'<a href="'+esc(item.url)+'" target="_blank" rel="noopener" class="essentials-record-link"><span>'+esc(item.label)+'</span>'+cIcon('arrow')+'</a>':'<strong>'+esc(item.label)+'</strong>')+(item.meta?'<p>'+esc(item.meta)+'</p>':'')+'</div>').join('');
 }
 daySummary(){
  if(this.idx===null)return '';
  const date=this.trip.dayDate(this.idx);
  return Number.isNaN(date.getTime())?'':date.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
 }
 disclosure(key,icon,title,content,open=false,detail=''){
  return '<section class="essentials-disclosure"><button type="button" class="essentials-row essentials-disclosure-toggle" data-disclosure="'+key+'" aria-expanded="'+open+'" aria-controls="essentials-'+key+'">'+cIcon(icon)+'<span class="essentials-row-copy"><strong>'+esc(title)+'</strong></span>'+(detail?'<span class="essentials-row-value">'+esc(detail)+'</span>':'')+'<span class="essentials-row-chevron">'+cIcon(open?'down':'chevron')+'</span></button><div id="essentials-'+key+'" class="essentials-disclosure-content"'+(open?'':' hidden')+'>'+content+'</div></section>';
 }
 render(){
  const t=this.trip;if(!t)return this.app.notFound();
  const stays=EssentialsModel.records(t.hotels,'stay'),bookings=EssentialsModel.records(t.bookings,'booking'),notes=EssentialsModel.text(t.notes),prep=EssentialsModel.preparation(t);
  const preparation=prep.map(section=>'<section class="essentials-prep-section"><h3>'+esc(section.title)+'</h3>'+section.items.map(item=>{
   const checked=item.id!==null&&Storage.get('prep_'+t.id+'_'+item.id)==='1';
   return item.id===null?'<p class="essentials-untracked-item">'+esc(item.text)+(item.hint?'<small>'+esc(item.hint)+'</small>':'')+'</p>':'<label class="essentials-check"><input type="checkbox" data-essential-prep="'+esc(item.id)+'" '+(checked?'checked ':'')+'><span>'+esc(item.text)+(item.hint?'<small>'+esc(item.hint)+'</small>':'')+'</span></label>';
  }).join('')+'</section>').join('');
  const total=prep.reduce((sum,section)=>sum+section.items.filter(item=>item.id!==null).length,0),done=prep.reduce((sum,section)=>sum+section.items.filter(item=>item.id!==null&&Storage.get('prep_'+t.id+'_'+item.id)==='1').length,0);
  const progress=total?'<p class="essentials-prep-progress" id="essentialsPrepProgress" aria-live="polite">'+done+' of '+total+' checked</p>':'';
  const tripDetails=(stays.length?'<section class="essentials-detail"><h3>Where you’re staying</h3>'+this.records(stays)+'</section>':'')+
   (bookings.length?'<section class="essentials-detail"><h3>Bookings</h3>'+this.records(bookings)+'</section>':'')+
   (notes?'<section class="essentials-detail"><h3>Trip notes</h3><p class="essentials-notes">'+esc(notes)+'</p></section>':'');
  return '<h1 class="sr-only">Essentials</h1><header class="essentials-header"><div><h2>'+esc(t.name)+'</h2><p>'+esc(companionRange(t,'month-first'))+'</p></div><button type="button" class="icon-btn" id="essentialsTrips" aria-label="Your trips">'+cIcon('list')+'</button></header>'+
   (this.idx!==null?'<section class="essentials-group essentials-day">'+this.action('essentialsDay','list','Day '+(this.idx+1)+' information',this.daySummary())+'</section>':'')+
   '<section class="essentials-group essentials-utilities" aria-label="Trip utilities">'+this.action('essentialsTickets','ticketStub','Saved tickets')+
   this.disclosure('prep','checklist','Pre-departure checklist',progress+(preparation||'<p class="essentials-empty">No pre-departure list was included.</p>'),this.params.section==='prep')+
   this.disclosure('tools','archive','Trip & data',tripDetails+this.action('essentialsEdit','document','Edit trip / JSON')+this.action('essentialsExport','arrow','Export itinerary JSON')+this.action('essentialsBackup','document','Back up all data')+this.action('essentialsRestore','folder','Restore a backup'))+'</section>'+
   '<section class="essentials-group essentials-settings">'+this.action('essentialsTheme','moon','Appearance','',this.appearance())+'</section>';
 }
 mount(){
  if(!this.trip)return;
  const t=this.trip,$=selector=>this.el.querySelector(selector);
  $('#essentialsTrips').onclick=()=>this.app.openTripSwitcher();
  const day=$('#essentialsDay');if(day)day.onclick=()=>this.app.openDayInformation(t,this.idx);
  $('#essentialsTickets').onclick=()=>this.app.openSavedTickets();
  $('#essentialsEdit').onclick=()=>this.app.openTripMenu(t);
  $('#essentialsExport').onclick=()=>this.app.exportTrip(t);
  $('#essentialsBackup').onclick=()=>this.app.exportBackup();
  $('#essentialsRestore').onclick=()=>this.app.openRestore();
  $('#essentialsTheme').onclick=()=>this.openAppearance();
  this.el.querySelectorAll('[data-disclosure]').forEach(button=>button.onclick=()=>{
   const open=button.getAttribute('aria-expanded')!=='true',panel=$('#'+button.getAttribute('aria-controls'));
   button.setAttribute('aria-expanded',String(open));button.querySelector('.essentials-row-chevron').innerHTML=cIcon(open?'down':'chevron');AppMotion.reveal(panel,open);
  });
  this.el.querySelectorAll('[data-essential-prep]').forEach(input=>input.onchange=()=>{
   try{Storage.set('prep_'+t.id+'_'+input.dataset.essentialPrep,input.checked?'1':'0');
    this.el.querySelectorAll('[data-essential-prep]').forEach(other=>{if(other.dataset.essentialPrep===input.dataset.essentialPrep)other.checked=input.checked;});
    const all=[...this.el.querySelectorAll('[data-essential-prep]')],detail=$('#essentialsPrepProgress');if(detail)detail.textContent=all.filter(item=>item.checked).length+' of '+all.length+' checked';
   }catch(error){input.checked=!input.checked;toast(error.message);}
  });
 }
}

export { CompanionEssentialsView, EssentialsModel };
