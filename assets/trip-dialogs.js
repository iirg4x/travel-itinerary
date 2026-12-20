import { AppData } from './storage-repository.js';
import { replaceTripPlan } from './data.js';
import { tripDatePlan } from './dates.js';
import { SpendingModel } from './spending-model.js';
import { openSpendingChoiceDrawer, spendingCurrencyChoices } from './spending.js';
import { cIcon, tripPath } from './trip-presenters.js';
import { openTripPreparation, preparation } from './trip-utilities.js';
import { Storage } from './storage.js';
import { esc, svg, toast } from './ui-primitives.js';

const tripFormDay = new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric'});
const tripFormMoney = new Intl.NumberFormat('en-US',{useGrouping:false,maximumFractionDigits:20});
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
    <div id="tfPlan" hidden>
      <label class="trip-budget-confirm"><input id="tfKeepDates" type="checkbox">Keep my existing day dates and count</label>
      <p class="hint" id="tfDatePreview" role="status"></p>
      <label class="trip-budget-confirm" hidden><input id="tfTrim" type="checkbox"><span id="tfTrimText"></span></label>
    </div>
    <p class="trip-detail-error" role="alert" hidden></p>
    <button type="submit" class="btn block" id="tfSave">${editing?'Save changes':'Create trip'}</button>
  </form>`);
  ui.sheet.classList.add('trip-detail-sheet');
  const budget=ui.$('#tfBudget'),approval=ui.$('#tfBudgetConfirm'),error=ui.$('.trip-detail-error');
  const readBudget=()=>{
    const raw=budget.value.trim();
    return !raw?0:SpendingModel.parseAmount(raw);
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
  const keepDates=ui.$('#tfKeepDates'),trim=ui.$('#tfTrim');
  const datePlan=()=>{
    const start=ui.$('#tfStart').value,end=ui.$('#tfEnd').value;
    if(!editing||start===d.startDate&&end===d.endDate)return null;
    return tripDatePlan(d,start,end,keepDates.checked);
  };
  function previewPlan(){
    const plan=datePlan();
    trim.checked=false;
    ui.$('#tfPlan').hidden=!plan;
    if(!plan)return;
    ui.$('#tfDatePreview').textContent=(keepDates.checked?'Only the trip heading will change.':
      'Schedule '+plan.count+' consecutive day'+(plan.count===1?'':'s')+' from '+tripFormDate(ui.$('#tfStart').value)+', keeping stops in order.')+' Existing expense dates stay unchanged.';
    trim.parentElement.hidden=!plan.removed.length;
    ui.$('#tfTrimText').textContent='Remove the last '+plan.removed.length+' day(s), including '+plan.stops+' stop(s) and their checklists.';
  }
  keepDates.onchange=previewPlan;
  for(const id of ['tfStart','tfEnd']){
    const date=ui.$('#'+id);
    // WebKit can delay change until focus leaves the field. Show the
    // existing-schedule option before the user's next tap can submit.
    date.oninput=date.onchange=()=>{
      date.parentElement.querySelector('[data-date-print]').textContent=tripFormDate(date.value);
      previewPlan();
    };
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
  ui.$('#tfCancel').onclick=()=>{if(ui.requestClose())onCancel?.();};
  const fail=message=>{error.textContent=message;error.hidden=false;};
  ui.$('.trip-detail-form').onsubmit=event=>{
    event.preventDefault();
    return AppData.writeModal(ui,()=>{
      if(!ui.isCurrent())return;
      error.hidden=true;
      const meta={
        name:ui.$('#tfName').value.trim(),startDate:ui.$('#tfStart').value,endDate:ui.$('#tfEnd').value,
        budget:readBudget(),baseCurrency:base,homeCurrency:home
      };
      if(!meta.name)return fail('Give your trip a name.');
      if(!meta.startDate||!meta.endDate)return fail('Choose a start and end date.');
      if(meta.endDate<meta.startDate)return fail('End date is before start date.');
      if(!Number.isFinite(meta.budget))return fail('Enter a budget without grouping, for example 1234.50.');
      if(requiresApproval()&&!approval.checked)return fail('Enter a new budget or confirm the amount in '+home+'.');
      try{
        if(editing){
          const plan=datePlan();
          if(plan?.removed.length&&!trim.checked)return fail('Confirm removal of the extra days or keep the existing dates.');
          const days=plan?plan.days():d.days;
          const next={...d,...this.store.normalizeTrip({...d,...meta,id:trip.id,days}),id:trip.id};
          const removals=(plan?.removed||[]).map((_,i)=>'chk_'+trip.id+'_'+(days.length+i));
          this.store.update(trip.id,next,{},removals);
          if(plan)this._spendingStates?.delete(trip.id);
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

/* Show planning tools when this itinerary has information for them. */
function app_openTripMenu(trip){
  const tasks=preparation(trip).flatMap(section=>section.items);
  const remaining=tasks.filter(item=>Storage.get('prep_'+trip.id+'_'+item.id)!=='1').length;
  const summary=trip.hotels?.length||trip.bookings?.length||trip.budget;
  const ui=this.sheet(`
    <header class="trip-options-header"><h3>Trip options</h3><button type="button" id="tmCancel">Cancel</button></header>
    <div class="trip-options-actions">
      ${tasks.length?`<button type="button" id="tmPrep">${cIcon('list')}<span>Trip preparation</span><small>${remaining?remaining+' left':'Complete'}</small></button>`:''}
      ${summary?`<button type="button" id="tmSummary">${cIcon('document')}<span>Trip summary</span></button>`:''}
      <button type="button" id="tmEdit">${svg('pencil')}<span>Edit details</span></button>
      <button type="button" id="tmJson">${svg('code')}<span>Trip JSON</span></button>
      <button type="button" id="tmDelete" class="trip-options-delete">${svg('trash')}<span>Delete trip</span></button>
    </div>`);
  ui.sheet.classList.add('trip-options-sheet');
  const returnToOptions=()=>this.openTripMenu(trip);
  const refresh=()=>this.router.resolve();
  ui.$('#tmCancel').onclick=ui.close;
  ui.$('#tmPrep')?.addEventListener('click',()=>openTripPreparation(this,trip));
  ui.$('#tmSummary')?.addEventListener('click',()=>{ui.close();this.router.go(tripPath(trip.id,'summary'));});
  ui.$('#tmEdit').onclick=()=>this.openTripForm(trip,refresh,returnToOptions);
  ui.$('#tmJson').onclick=()=>this.openJsonEditor(trip,refresh,returnToOptions);
  ui.$('#tmDelete').onclick=()=>this.openDeleteTrip(trip);
}

  /* ── Edit the trip's raw JSON directly ── */
function jsonEditorFeedback(ui,selector){
  const input=ui.$(selector),error=ui.$('[role="alert"]');
  input.addEventListener('input',()=>{input.removeAttribute('aria-invalid');error.hidden=true;});
  return message=>{
    error.textContent=message;error.hidden=false;
    input.setAttribute('aria-invalid','true');input.focus();
  };
}
function app_openJsonEditor(trip, onDone, onCancel){
    const data=this.store.trips[trip.id]; if(!data){ toast('Trip not found'); return; }
    const ui=this.sheet(`
      <h3>Edit JSON</h3>
      <div class="hint" id="jeHelp">Copy and export use your current draft. Saving keeps the trip ID so your expenses and checklists stay attached.</div>
      <div class="sheet-actions trip-json-actions">
        <button type="button" class="btn ghost block" id="jeCopy">${svg('copy')} Copy JSON</button>
        <button type="button" class="btn ghost block" id="jeExport">${svg('upload')} Export JSON</button>
      </div>
      <p role="alert" class="trip-detail-error" id="jeError" hidden></p>
      <textarea id="jeText" aria-label="Trip JSON" aria-describedby="jeHelp jeError" spellcheck="false" autocapitalize="off" autocomplete="off" style="font-family:var(--font-ui);line-height:1.5;min-height:46vh;white-space:pre"></textarea>
      <div class="sheet-actions"><button class="btn ghost block" id="jeCancel">Cancel</button><button class="btn block" id="jeSave">Save changes</button></div>`);
    ui.$('#jeText').value = JSON.stringify(data, null, 2);
    const fail=jsonEditorFeedback(ui,'#jeText');
    ui.$('#jeExport').onclick=()=>{
      const draft=ui.$('#jeText').value;
      try{JSON.parse(draft);}catch{return fail('Fix the JSON syntax before exporting. You can still copy your draft.');}
      try{this.download((trip.id||'trip')+'.json',draft);}
      catch{fail('Could not download the draft. Try Copy JSON.');}
    };
    ui.$('#jeCopy').addEventListener('click', ()=> this.copyText(ui.$('#jeText').value).then(()=>toast('JSON copied')).catch(()=>toast('Copy failed')) );
    ui.$('#jeCancel').addEventListener('click', ()=>{if(ui.requestClose())onCancel?.();});
    ui.$('#jeSave').addEventListener('click', ()=>AppData.writeModal(ui,()=>{
      let obj; try{ obj=this._parseImport(ui.$('#jeText').value); }catch(e){ fail(e.message||'Check the JSON syntax.'); return; }
      if(Array.isArray(obj)){
        if(obj.length!==1)return fail('Enter one trip here. To add several trips, use Import in the trip library.');
        obj=obj[0];
      }
      let normalized; try{ normalized=this.store.normalizeTrip(obj,{repairStopIds:false}); }catch(e){ fail(e.message||'Could not save'); return; }
      normalized.id = trip.id; // keep editing the same trip so expenses/checklist stay linked
      try { replaceTripPlan(this.store,trip.id,normalized); } catch(e){ fail(e.message || 'Could not save'); return; }
      ui.close(); toast('Itinerary updated'); onDone && onDone(trip.id);
    }));
    if (ui.focus) ui.focus('#jeExport');
  }

  /* ── Edit a single day's raw JSON directly ── */
function app_openDayJsonEditor(trip, idx, onDone){
    const data=this.store.trips[trip.id];
    if(!data || !data.days || !data.days[idx]){ toast('Day not found'); return; }
    const ui=this.sheet(`
      <h3>Edit day ${idx+1} JSON</h3>
      <div class="hint" id="djHelp">Edit this day’s title, date, tags and timeline. Changes apply only to this day.</div>
      <button class="btn ghost block" id="djCopy" style="margin-bottom:12px">${svg('copy')} Copy JSON</button>
      <p role="alert" class="trip-detail-error" id="djError" hidden></p>
      <textarea id="djText" aria-label="Day JSON" aria-describedby="djHelp djError" spellcheck="false" autocapitalize="off" autocomplete="off" style="font-family:var(--font-ui);line-height:1.5;min-height:46vh;white-space:pre"></textarea>
      <div class="sheet-actions"><button class="btn ghost block" id="djCancel">Cancel</button><button class="btn block" id="djSave">Save changes</button></div>`);
    ui.$('#djText').value = JSON.stringify(data.days[idx], null, 2);
    ui.$('#djCopy').addEventListener('click', ()=> this.copyText(ui.$('#djText').value).then(()=>toast('JSON copied')).catch(()=>toast('Copy failed')) );
    const fail=jsonEditorFeedback(ui,'#djText');
    ui.$('#djCancel').addEventListener('click',ui.requestClose);
    ui.$('#djSave').addEventListener('click', ()=>AppData.writeModal(ui,()=>{
      try { this.replaceDayJSON(trip.id, idx, this._parseImport(ui.$('#djText').value)); } catch(e){ fail(e.message || 'Could not update this day'); return; }
      ui.close(); toast('Day updated'); onDone && onDone(idx);
    }));
    if (ui.focus) ui.focus('#djText');
  }

  /* ── Add / edit / delete a day ── */

export { app_openDayJsonEditor, app_openJsonEditor, app_openTripForm, app_openTripMenu };
