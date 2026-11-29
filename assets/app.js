import { CompanionTripView, app__tabs, app_applyChrome, app_openCompanionTools, app_openDayInformation, app_openEssentials, app_openStopDetails, app_tabItems } from './companion.js';
import { CompactConverterView, app_openCurrencyConverter } from './currency-converter.js';
import { app_applyBackupStorage, app_deleteDayWithProgress, app_deleteStop, app_importTripJSON, app_openImport, app_replaceDayJSON } from './data.js';
import { app_openDayShare } from './day-sharing.js';
import { CompanionEssentialsView } from './essentials.js';
import { FX } from './exchange-rates.js';
import { app_openExpenseSheet } from './expense-editor.js';
import { MapView } from './map-view.js';
import { TabMotion } from './navigation-motion.js';
import { Router } from './router.js';
import { app_sheet } from './sheet-dialog.js';
import { app_exportSpendPDF } from './spending-report.js';
import { CompanionSpendingView, app_resetSpendingOverview } from './spending.js';
import { AppData } from './storage-repository.js';
import { Storage } from './storage.js';
import { TabNavigation } from './tab-navigation.js';
import { syncThemeColor } from './theme.js';
import { app_exportBackup, app_openDeleteTrip, app_openRestore, app_restoreBackup } from './ticket-transfer.js';
import { app_addStopTicket, app_attachTicketDetails, app_mountTripTickets, app_openSavedTickets, app_openStopTickets, app_openTicketFile, app_renderStopTicket, app_unmountTripTickets } from './ticket-ui.js';
import { app_openDayJsonEditor, app_openJsonEditor, app_openTripForm, app_openTripMenu } from './trip-dialogs.js';
import { app_openDayForm, app_openGroupStops, app_openMoveStop, app_openNewTripEditor, app_openStopForm, app_refreshDayRoute } from './trip-editor.js';
import { TripLibraryModel, TripLibraryView, app_openTripSwitcher } from './trip-library.js';
import { DayDetailView, OverviewView } from './trip-secondary-views.js';
import { TripStore } from './trip-store.js';
import { $, CURRENCY_GROUPS, MO, WD, esc, svg, toast } from './ui-primitives.js';

class App {
  constructor(){
    this.store = new TripStore();
    this.fx = new FX();
    this.router = new Router(this);
    this._routes();
    this._chrome();
  }
  _routes(){
    // One live route table; old bookmarks remain explicit aliases.
    const routes = [
      ['/', TripLibraryView, 0], ['/trips', TripLibraryView, 0],
      ['/trip/:id/overview', CompanionTripView, 1], ['/trip/:id/days', CompanionTripView, 1],
      ['/trip/:id/day/:n', CompanionTripView, 1], ['/trip/:id/day/:n/edit', DayDetailView, 2],
      ['/trip/:id/summary', OverviewView, 2],
      ['/trip/:id/map', MapView, 1], ['/trip/:id/map/:n', MapView, 1],
      ['/trip/:id/currency', CompactConverterView, 1], ['/trip/:id/spend', CompanionSpendingView, 1],
      ['/trip/:id/essentials', CompanionEssentialsView, 1], ['/trip/:id/prep', CompanionEssentialsView, 1, {section:'prep'}]
    ];
    routes.forEach(([path, ViewType, level, params])=>{
      this.router.add(path, values=>new ViewType(this, params?{...values,...params}:values), level);
    });
  }
  _chrome(){
    const back=$('#backBtn'), theme=$('#themeBtn');
    back.addEventListener('click', ()=>{ if(this._back) this.router.go(this._back); else history.back(); });
    theme.addEventListener('click', ()=>this.toggleTheme());
    this._syncThemeIcon();
  }
  start(){
    const landing=TripLibraryModel.launch(location.hash);
    if(landing!==location.hash)history.replaceState(null,'',landing);
    this.router.resolve();
    this.fx.refresh();
    if(typeof TabNavigation!=='undefined')TabNavigation.install(this);
  }
  setBaseChrome(view){
    $('#appTitle').textContent = view.title || 'Travel';
    const back=$('#backBtn');
    back.style.visibility = view.showBack ? 'visible' : 'hidden';
    this._back = view.showBack ? (view.back || null) : null;
    // tab bar
    const bar=$('#tabbar');
    const library=typeof view.renderActionBar==='function';
    bar.classList.toggle('library-actionbar',library);
    bar.setAttribute('aria-label',library?'Trip library actions':'Main navigation');
    if(view.tab||library){
      const id = view.params.id || this.store.activeId();
      bar.innerHTML = library?view.renderActionBar():this._tabs(id, view.tab, view);
      if(typeof TabMotion!=='undefined')TabMotion.setBarVisible(true,{immediate:!this.router._chromeMounted});else bar.classList.add('show');
    } else {
      if(typeof TabMotion!=='undefined')TabMotion.setBarVisible(false,{immediate:!this.router._chromeMounted});else {bar.classList.remove('show');bar.innerHTML='';}
    }
    this.router._chromeMounted=true;
    this._syncThemeIcon();
  }
  toggleTheme(){
    const cur=document.documentElement.getAttribute('data-theme')||'light';
    const next=cur==='dark'?'light':'dark';
    document.documentElement.setAttribute('data-theme',next);
    Storage.set('theme',next);
    const meta=$('#themeColorMeta'); if(meta) meta.setAttribute('content', next==='dark'?'#09090b':'#f5f5f7');
    this._syncThemeIcon();
  }
  _syncThemeIcon(){ syncThemeColor(); const b=$('#themeBtn'); if(b) b.innerHTML = (document.documentElement.getAttribute('data-theme')==='dark') ? svg('sun') : svg('moon'); }

  /* helpers */
  ddmmyyyy(d){ const p=n=>String(n).padStart(2,'0'); return `${p(d.getDate())}/${p(d.getMonth()+1)}/${d.getFullYear()}`; }
  isoToDDMM(iso){ const m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; }
  ddmmToISO(s){ const m=String(s||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if(!m) return '';
    const dd=+m[1], mm=+m[2], yy=+m[3]; if(mm<1||mm>12||dd<1||dd>31) return '';
    const dt=new Date(yy,mm-1,dd); if(dt.getFullYear()!==yy||dt.getMonth()!==mm-1||dt.getDate()!==dd) return '';
    const p=n=>String(n).padStart(2,'0'); return `${yy}-${p(mm)}-${p(dd)}`; }
  fmtRange(t){ return `${this.ddmmyyyy(t.start)} – ${this.ddmmyyyy(t.end)}`; }
  dateLabel(t,i){ const d=t.dayDate(i); return `${WD[d.getDay()]} ${this.ddmmyyyy(d)}`; }
  fmtDateShort(iso){ const m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${+m[3]} ${MO[+m[2]-1]}` : ''; }
  /* The date a new expense should default to: today, clamped into the trip range. */
  defaultExpenseDate(trip){
    const t=new Date(); t.setHours(0,0,0,0);
    const p=n=>String(n).padStart(2,'0');
    const iso=`${t.getFullYear()}-${p(t.getMonth()+1)}-${p(t.getDate())}`;
    if(trip && trip.startDate && trip.endDate){
      if(iso < trip.startDate) return trip.startDate;
      if(iso > trip.endDate) return trip.endDate;
    }
    return iso;
  }
  notFound(){ return `<div class="empty"><div class="e-ico">${svg('help')}</div><h3>Not found</h3><p><a class="link" href="#/trips">Back to itineraries</a></p></div>`; }
  emptyDays(t){ return `<div class="empty"><div class="e-ico">${svg('calendar')}</div><h3>No days yet</h3></div>`; }
  currencyOptions(sel){
    return CURRENCY_GROUPS.map(g=>`<optgroup label="${esc(g.label)}">`+
      g.items.map(c=>`<option value="${c}"${c===sel?' selected':''}>${c}</option>`).join('')+`</optgroup>`).join('');
  }
  lastDay(id){ if(this._sessionLastDays && this._sessionLastDays.has(id)) return this._sessionLastDays.get(id); const v=Storage.get('lastday_'+id); return (v===''||v==null) ? null : parseInt(v,10); }
  setLastDay(id, idx){ if(!this._sessionLastDays) this._sessionLastDays=new Map(); this._sessionLastDays.set(id,idx); try{ Storage.set('lastday_'+id, String(idx)); return true; }catch(e){ return false; } }
  clearLastDay(id){ if(!this._sessionLastDays) this._sessionLastDays=new Map(); this._sessionLastDays.set(id,null); try{ Storage.set('lastday_'+id, ''); return true; }catch(e){ return false; } }
  expensesFor(id){ const records=Storage.getJSON('expenses_'+id, []);return Array.isArray(records)?AppData.expenseIds(records.filter(item=>item&&typeof item==='object'&&!Array.isArray(item))):[]; }
  saveExpenses(id,arr){ Storage.setJSON('expenses_'+id, arr); }
  spentHome(trip, exp){ return (exp||[]).reduce((a,e)=>a + (this.fx.convert(e.amt, e.cur, trip.homeCurrency)||0), 0); }
  loadLeaflet(){
    if(window.L&&this._leafletStylesReady)return Promise.resolve(window.L);
    if(this._leafletP)return this._leafletP;
    const assets=[];
    const load=(tag,url)=>new Promise((resolve,reject)=>{
      const node=document.createElement(tag);assets.push(node);let timer;
      const done=error=>{clearTimeout(timer);node.onload=node.onerror=null;error?reject(error):resolve();};
      node.onload=()=>{if(tag==='link')this._leafletStylesReady=true;done();};node.onerror=()=>done(new Error('Map assets unavailable'));
      if(tag==='link'){node.rel='stylesheet';node.href=url;}else node.src=url;
      timer=setTimeout(()=>done(new Error('Map loading timed out')),12000);document.head.appendChild(node);
    });
    this._leafletP=Promise.all([load('link','./assets/vendor/leaflet/leaflet.css'),window.L?Promise.resolve():load('script','./assets/vendor/leaflet/leaflet.js')])
      .then(()=>{if(!window.L)throw new Error('Map assets unavailable');return window.L;})
      .catch(error=>{assets.forEach(node=>node.remove());this._leafletStylesReady=false;this._leafletP=null;throw error;});
    return this._leafletP;
  }

  _expCmp(a,b){ const da=a.date||'', db=b.date||''; if(da!==db) return db<da?-1:1; return (b.ts||0)-(a.ts||0); }

  /* ── Export / Import ── */
  download(filename, text){
    const blob=new Blob([text],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a'); a.href=url; a.download=filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url), 1000);
  }
  exportTrip(trip){
    const data=this.store.trips[trip.id]; if(!data) return;
    this.download((trip.id||'trip')+'.json', JSON.stringify(data,null,2));
    toast('Exported '+trip.name);
  }
  /* Copy text to clipboard, with a legacy fallback for non-secure contexts. */
  copyText(text){
    if(navigator.clipboard && navigator.clipboard.writeText){
      return navigator.clipboard.writeText(text).catch(()=>this._copyFallback(text));
    }
    return this._copyFallback(text);
  }
  _copyFallback(text){
    return new Promise((res,rej)=>{
      try{
        const ta=document.createElement('textarea'); ta.value=text;
        ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta);
        ta.focus(); ta.select(); document.execCommand('copy'); ta.remove(); res();
      }catch(e){ rej(e); }
    });
  }
  /* Parse pasted JSON, tolerating ```json fences and surrounding prose. */
  _parseImport(raw){
    let s = String(raw).trim();
    const fence = s.match(/```(?:json|jsonc)?\s*([\s\S]*?)```/i);
    if(fence) s = fence[1].trim();
    try{ return JSON.parse(s); }catch(e){}
    // Fall back: slice from the first opening brace/bracket to the last closing one.
    const fObj = s.indexOf('{'), fArr = s.indexOf('[');
    let start, close;
    if(fArr!==-1 && (fObj===-1 || fArr<fObj)){ start=fArr; close=']'; }
    else { start=fObj; close='}'; }
    if(start===-1) throw new Error("That isn't valid JSON");
    const end = s.lastIndexOf(close);
    if(end>start){ try{ return JSON.parse(s.slice(start, end+1)); }catch(e){} }
    throw new Error("That isn't valid JSON");
  }
  _tabs(...args){return app__tabs.apply(this,args);}
  addStopTicket(...args){return app_addStopTicket.apply(this,args);}
  applyBackupStorage(...args){return app_applyBackupStorage.apply(this,args);}
  applyChrome(...args){return app_applyChrome.apply(this,args);}
  attachTicketDetails(...args){return app_attachTicketDetails.apply(this,args);}
  deleteDayWithProgress(...args){return app_deleteDayWithProgress.apply(this,args);}
  deleteStop(...args){return app_deleteStop.apply(this,args);}
  exportBackup(...args){return app_exportBackup.apply(this,args);}
  exportSpendPDF(...args){return app_exportSpendPDF.apply(this,args);}
  importTripJSON(...args){return app_importTripJSON.apply(this,args);}
  mountTripTickets(...args){return app_mountTripTickets.apply(this,args);}
  openCompanionTools(...args){return app_openCompanionTools.apply(this,args);}
  openCurrencyConverter(...args){return app_openCurrencyConverter.apply(this,args);}
  openDayForm(...args){return app_openDayForm.apply(this,args);}
  openDayInformation(...args){return app_openDayInformation.apply(this,args);}
  openDayJsonEditor(...args){return app_openDayJsonEditor.apply(this,args);}
  openDayShare(...args){return app_openDayShare.apply(this,args);}
  openDeleteTrip(...args){return app_openDeleteTrip.apply(this,args);}
  openEssentials(...args){return app_openEssentials.apply(this,args);}
  openExpenseSheet(...args){return app_openExpenseSheet.apply(this,args);}
  openGroupStops(...args){return app_openGroupStops.apply(this,args);}
  openImport(...args){return app_openImport.apply(this,args);}
  openJsonEditor(...args){return app_openJsonEditor.apply(this,args);}
  openMoveStop(...args){return app_openMoveStop.apply(this,args);}
  openNewTripEditor(...args){return app_openNewTripEditor.apply(this,args);}
  openRestore(...args){return app_openRestore.apply(this,args);}
  openSavedTickets(...args){return app_openSavedTickets.apply(this,args);}
  openStopDetails(...args){return app_openStopDetails.apply(this,args);}
  openStopForm(...args){return app_openStopForm.apply(this,args);}
  openStopTickets(...args){return app_openStopTickets.apply(this,args);}
  openTicketFile(...args){return app_openTicketFile.apply(this,args);}
  openTripForm(...args){return app_openTripForm.apply(this,args);}
  openTripMenu(...args){return app_openTripMenu.apply(this,args);}
  openTripSwitcher(...args){return app_openTripSwitcher.apply(this,args);}
  refreshDayRoute(...args){return app_refreshDayRoute.apply(this,args);}
  renderStopTicket(...args){return app_renderStopTicket.apply(this,args);}
  replaceDayJSON(...args){return app_replaceDayJSON.apply(this,args);}
  resetSpendingOverview(...args){return app_resetSpendingOverview.apply(this,args);}
  restoreBackup(...args){return app_restoreBackup.apply(this,args);}
  sheet(...args){return app_sheet.apply(this,args);}
  tabItems(...args){return app_tabItems.apply(this,args);}
  unmountTripTickets(...args){return app_unmountTripTickets.apply(this,args);}
}

export { App };
