import { openTripPreparation } from './trip-utilities.js';
import { AppData } from './storage-repository.js';
import { openSpendingChoiceDrawer, spendingCurrencyChoices } from './spending.js';
import { cIcon } from './trip-presenters.js';
import { esc, svg, toast } from './ui-primitives.js';

const tripFormDay = new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric'});
const tripFormMoney = new Intl.NumberFormat('en-US',{maximumFractionDigits:20});
function tripFormDate(value){
  const date=new Date(value+'T12:00:00');
  return Number.isFinite(date.getTime())?tripFormDay.format(date):'Choose date';
}

function app_openTripForm(trip, onDone, onCancel){
  const editing=!!trip;
  const d=trip?this.store.trips[trip.id]:{name:'',startDate:'',endDate:'',baseCurrency:'CHF',homeCurrency:'AED',budget:0};
  const originalHome=d.homeCurrency||'AED',originalBudget=Number(d.budget)||0;
  let home=originalHome,base=d.baseCurrency||'CHF';
  const dateTile=(id,label,value)=>`<label class="trip-detail-tile trip-detail-date"><span class="trip-detail-label">${label}</span><span class="trip-detail-value" aria-hidden="true" data-date-print>${esc(tripFormDate(value))}</span>${svg('calendar')}<input id="${id}" type="date" value="${esc(value)}" aria-label="${label}" required></label>`;
  const currencyTile=(id,label,value)=>`<button type="button" class="trip-detail-tile trip-detail-currency" id="${id}" aria-haspopup="dialog" aria-label="${label}: ${esc(value)}"><span class="trip-detail-label">${label}</span><span class="trip-detail-value" data-currency-print>${esc(value)}</span>${cIcon('down')}</button>`;
  const ui=this.sheet(`<form class="trip-detail-form" novalidate>
    <header class="trip-detail-header"><h3>${editing?'Edit trip':'New itinerary'}</h3><button type="button" id="tfCancel">Cancel</button></header>
    <div class="trip-detail-grid">
      <label class="trip-detail-tile"><span class="trip-detail-label">Name</span><input id="tfName" class="trip-detail-value" value="${esc(d.name)}" placeholder="Trip name" autocomplete="off" required></label>
      <label class="trip-detail-tile"><span class="trip-detail-label">Budget</span><span class="trip-detail-budget"><span id="tfBudgetCode" aria-hidden="true">${esc(home)}</span><input id="tfBudget" class="trip-detail-value" type="text" inputmode="decimal" aria-label="Budget in ${esc(home)}" value="${esc(tripFormMoney.format(originalBudget))}" autocomplete="off"></span></label>
      ${dateTile('tfStart','Start date',d.startDate)}
      ${dateTile('tfEnd','End date',d.endDate)}
      ${currencyTile('tfBase','Spending currency',base)}
      ${currencyTile('tfHome','Home currency',home)}
    </div>
    <label class="trip-budget-confirm" hidden><input id="tfBudgetConfirm" type="checkbox"><span id="tfBudgetConfirmText"></span></label>
    <p class="trip-detail-error" role="alert" hidden></p>
    <button type="submit" class="btn block" id="tfSave">${editing?'Save changes':'Create trip'}</button>
  </form>`);
  ui.sheet.classList.add('trip-detail-sheet');
  const budget=ui.$('#tfBudget'),approval=ui.$('#tfBudgetConfirm'),error=ui.$('.trip-detail-error');
  const readBudget=()=>{
    const raw=budget.value.trim().replace(/,/g,'');
    return !raw?0:/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)?Number(raw):NaN;
  };
  const requiresApproval=()=>editing&&home!==originalHome&&originalBudget>0&&readBudget()===originalBudget;
  function showBudgetUnit(){
    ui.$('#tfBudgetCode').textContent=home;
    budget.setAttribute('aria-label','Budget in '+home);
    ui.$('.trip-budget-confirm').hidden=!requiresApproval();
    ui.$('#tfBudgetConfirmText').textContent='Keep '+tripFormMoney.format(originalBudget)+' as '+home+' without converting it.';
  }
  budget.onblur=()=>{const n=readBudget();if(Number.isFinite(n))budget.value=tripFormMoney.format(n);};
  budget.oninput=()=>{approval.checked=false;showBudgetUnit();};
  for(const id of ['tfStart','tfEnd']){
    const date=ui.$('#'+id);
    date.onchange=()=>{date.parentElement.querySelector('[data-date-print]').textContent=tripFormDate(date.value);};
  }
  function bindCurrency(id,label,get,set){
    const trigger=ui.$('#'+id);
    trigger.onclick=()=>openSpendingChoiceDrawer(this,trigger,label,spendingCurrencyChoices(get(),base,home),get(),(value,changed)=>{
      if(!changed||!ui.isCurrent())return;
      set(value);ui.sheet.dataset.dirty='true';
      trigger.setAttribute('aria-label',label+': '+value);
      trigger.querySelector('[data-currency-print]').textContent=value;
    },{parent:ui});
  }
  bindCurrency.call(this,'tfBase','Spending currency',()=>base,value=>{base=value;});
  bindCurrency.call(this,'tfHome','Home currency',()=>home,value=>{home=value;approval.checked=false;showBudgetUnit();});
  showBudgetUnit();
  ui.$('#tfCancel').onclick=()=>{ui.close();if(onCancel)onCancel();};
  const fail=message=>{error.textContent=message;error.hidden=false;};
  ui.$('.trip-detail-form').onsubmit=event=>{
    event.preventDefault();
    return AppData.write(()=>{
      if(!ui.isCurrent())return;
      error.hidden=true;
      const meta={
        name:ui.$('#tfName').value.trim(),startDate:ui.$('#tfStart').value,endDate:ui.$('#tfEnd').value,
        budget:readBudget(),baseCurrency:base,homeCurrency:home
      };
      if(!meta.name)return fail('Give your trip a name.');
      if(!meta.startDate||!meta.endDate)return fail('Choose a start and end date.');
      if(meta.endDate<meta.startDate)return fail('End date is before start date.');
      if(!Number.isFinite(meta.budget))return fail('Enter a valid budget.');
      if(requiresApproval()&&!approval.checked)return fail('Enter a new budget or confirm the amount in '+home+'.');
      try{
        if(editing){
          const next=Object.assign({},d,this.store.normalizeTrip({...d,...meta,id:trip.id,days:d.days}),{id:trip.id});
          this.store.update(trip.id,next);
          ui.close();toast('Trip updated');onDone?.(trip.id);
        }else{
          const next=this.store.blankTrip({...meta,travelers:2});
          const id=this.store.add(next);next.id=id;this.store.setActive(id);
          ui.close();toast('Trip created');onDone?.(id);
        }
      }catch(e){fail(e.message||'Could not save the trip.');}
    });
  };
}

  /* ── Per-trip action menu (edit / export / activate / delete) ── */
function app_openTripMenu(trip){
    const ui=this.sheet(`
      <h3>Trip &amp; data</h3>
      <div class="menu-list">
        <button data-a="prepare"><span class="mi">${svg('calendar')}</span>Trip preparation</button>
        <button data-a="edit"><span class="mi">${svg('pencil')}</span>Edit details</button>
        <button data-a="json"><span class="mi">${svg('code')}</span>Edit JSON</button>
        <button data-a="export"><span class="mi">${svg('upload')}</span>Export JSON</button>
        <button data-a="active"><span class="mi">${svg('star')}</span>Set as active trip</button>
        <button data-a="delete" class="danger"><span class="mi">${svg('trash')}</span>Delete trip</button>
      </div>
      <div class="sheet-actions"><button class="btn ghost block" id="tmCancel">Cancel</button></div>`);
    ui.$('#tmCancel').addEventListener('click', ui.close);
    ui.sheet.querySelector('.menu-list').addEventListener('click', e=>{
      const b=e.target.closest('[data-a]'); if(!b) return;
      const a=b.dataset.a;
      if(a==='prepare'){ openTripPreparation(this,trip); }
      else if(a==='edit'){ ui.close(); this.openTripForm(trip, ()=>this.router.resolve(), ()=>this.openTripMenu(trip)); }
      else if(a==='json'){ ui.close(); this.openJsonEditor(trip, ()=>this.router.resolve(), ()=>this.openTripMenu(trip)); }
      else if(a==='export'){ ui.close(); this.exportTrip(trip); }
      else if(a==='active'){ this.store.setActive(trip.id); ui.close(); toast(trip.name+' is now active'); this.router.resolve(); }
      else if(a==='delete'){
        this.openDeleteTrip(trip);
      }
    });
  }

  /* ── Edit the trip's raw JSON directly ── */
function app_openJsonEditor(trip, onDone, onCancel){
    const data=this.store.trips[trip.id]; if(!data){ toast('Trip not found'); return; }
    const ui=this.sheet(`
      <h3>Edit JSON</h3>
      <div class="hint">Edit this itinerary's raw data. The <code>id</code> is kept fixed so your expenses and checklist stay attached. Invalid JSON won't be saved.</div>
      <button class="btn ghost block" id="jeCopy" style="margin-bottom:12px">${svg('copy')} Copy JSON</button>
      <textarea id="jeText" spellcheck="false" autocapitalize="off" autocomplete="off" style="font-family:var(--font-ui);line-height:1.5;min-height:46vh;white-space:pre"></textarea>
      <div class="sheet-actions"><button class="btn ghost block" id="jeCancel">Cancel</button><button class="btn block" id="jeSave">Save changes</button></div>`);
    ui.$('#jeText').value = JSON.stringify(data, null, 2);
    ui.$('#jeCopy').addEventListener('click', ()=> this.copyText(ui.$('#jeText').value).then(()=>toast('JSON copied')).catch(()=>toast('Copy failed')) );
    ui.$('#jeCancel').addEventListener('click', ()=>{ ui.close(); if(onCancel) onCancel(); });
    ui.$('#jeSave').addEventListener('click', ()=>AppData.writeModal(ui,()=>{
      let obj; try{ obj=this._parseImport(ui.$('#jeText').value); }catch(e){ toast(e.message||'That isn\'t valid JSON'); return; }
      if(Array.isArray(obj)) obj=obj[0];
      let normalized; try{ normalized=this.store.normalizeTrip(obj); }catch(e){ toast(e.message||'Could not save'); return; }
      normalized.id = trip.id; // keep editing the same trip so expenses/checklist stay linked
      try { this.store.update(trip.id, normalized); } catch(e){ toast(e.message || 'Could not save'); return; }
      ui.close(); toast('Itinerary updated'); onDone && onDone(trip.id);
    }));
    if (ui.focus) ui.focus('#jeText');
  }

  /* ── Edit a single day's raw JSON directly ── */
function app_openDayJsonEditor(trip, idx, onDone){
    const data=this.store.trips[trip.id];
    if(!data || !data.days || !data.days[idx]){ toast('Day not found'); return; }
    const ui=this.sheet(`
      <h3>Edit day ${idx+1} JSON</h3>
      <div class="hint">Edit just this day's raw data — <code>title</code>, <code>date</code>, <code>tags</code> and <code>timeline</code>. Invalid JSON won't be saved.</div>
      <button class="btn ghost block" id="djCopy" style="margin-bottom:12px">${svg('copy')} Copy JSON</button>
      <textarea id="djText" spellcheck="false" autocapitalize="off" autocomplete="off" style="font-family:var(--font-ui);line-height:1.5;min-height:46vh;white-space:pre"></textarea>
      <div class="sheet-actions"><button class="btn ghost block" id="djCancel">Cancel</button><button class="btn block" id="djSave">Save changes</button></div>`);
    ui.$('#djText').value = JSON.stringify(data.days[idx], null, 2);
    ui.$('#djCopy').addEventListener('click', ()=> this.copyText(ui.$('#djText').value).then(()=>toast('JSON copied')).catch(()=>toast('Copy failed')) );
    ui.$('#djCancel').addEventListener('click', ui.close);
    ui.$('#djSave').addEventListener('click', ()=>AppData.writeModal(ui,()=>{
      try { this.replaceDayJSON(trip.id, idx, this._parseImport(ui.$('#djText').value)); } catch(e){ toast(e.message || 'Could not update this day'); return; }
      ui.close(); toast('Day updated'); onDone && onDone(idx);
    }));
    if (ui.focus) ui.focus('#djText');
  }

  /* ── Add / edit / delete a day ── */

export { app_openDayJsonEditor, app_openJsonEditor, app_openTripForm, app_openTripMenu };
