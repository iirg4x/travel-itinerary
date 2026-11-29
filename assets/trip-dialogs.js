import { openTripPreparation } from './trip-utilities.js';
import { AppData } from './storage-repository.js';
import { esc, svg, toast } from './ui-primitives.js';

function app_openTripForm(trip, onDone, onCancel){
    const editing=!!trip;
    const d = trip ? this.store.trips[trip.id] : { name:'', tagline:'', startDate:'', endDate:'', travelers:2, baseCurrency:'CHF', homeCurrency:'AED', budget:0 };
    const ui=this.sheet(`
      <h3>${editing?'Edit trip':'New itinerary'}</h3>
      <div class="form-row"><label>Name</label><input id="tfName" value="${esc(d.name)}" placeholder="e.g. Japan Spring 2026" autocomplete="off"></div>
      <div class="form-row"><label>Tagline</label><input id="tfTag" value="${esc(d.tagline||'')}" placeholder="e.g. Cherry blossoms + temples" autocomplete="off"></div>
      <div class="form-grid">
        <div class="form-row"><label>Start date</label><input id="tfStart" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/yyyy" value="${esc(this.isoToDDMM(d.startDate))}" autocomplete="off"></div>
        <div class="form-row"><label>End date</label><input id="tfEnd" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/yyyy" value="${esc(this.isoToDDMM(d.endDate))}" autocomplete="off"></div>
      </div>
      <div class="form-grid">
        <div class="form-row"><label>Travellers</label><input id="tfTrav" type="number" min="1" value="${esc(d.travelers||1)}"></div>
        <div class="form-row"><label>Budget (${esc(d.homeCurrency||'AED')})</label><input id="tfBudget" type="number" min="0" value="${esc(d.budget||0)}"></div>
      </div>
      <div class="form-grid">
        <div class="form-row"><label>Spending currency</label><select id="tfBase">${this.currencyOptions(d.baseCurrency||'CHF')}</select></div>
        <div class="form-row"><label>Home currency</label><select id="tfHome">${this.currencyOptions(d.homeCurrency||'AED')}</select></div>
      </div>
      ${editing?'':'<div class="hint">A blank day will be created for each date in the range — you can edit them afterwards.</div>'}
      <div class="sheet-actions"><button class="btn ghost block" id="tfCancel">Cancel</button><button class="btn block" id="tfSave">${editing?'Save changes':'Create trip'}</button></div>`);
    ui.$('#tfCancel').addEventListener('click', ()=>{ ui.close(); if(onCancel) onCancel(); });
    // Auto-insert slashes so the field reads dd/mm/yyyy as you type.
    const maskDate=(el)=>el.addEventListener('input', ()=>{
      const v=el.value.replace(/[^\d]/g,'').slice(0,8);
      el.value = v.length>=5 ? v.slice(0,2)+'/'+v.slice(2,4)+'/'+v.slice(4)
               : v.length>=3 ? v.slice(0,2)+'/'+v.slice(2) : v;
    });
    maskDate(ui.$('#tfStart')); maskDate(ui.$('#tfEnd'));
    ui.$('#tfSave').addEventListener('click', ()=>AppData.write(()=>{
      const meta={
        name:ui.$('#tfName').value.trim(),
        tagline:ui.$('#tfTag').value.trim(),
        startDate:this.ddmmToISO(ui.$('#tfStart').value),
        endDate:this.ddmmToISO(ui.$('#tfEnd').value),
        travelers:ui.$('#tfTrav').value,
        budget:ui.$('#tfBudget').value,
        baseCurrency:ui.$('#tfBase').value,
        homeCurrency:ui.$('#tfHome').value
      };
      if(!meta.name){ toast('Give your trip a name'); return; }
      if(!/^\d{4}-\d{2}-\d{2}$/.test(meta.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(meta.endDate)){ toast('Enter dates as dd/mm/yyyy'); return; }
      if(meta.endDate < meta.startDate){ toast('End date is before start'); return; }
      try{
        if(editing){
          const next=Object.assign({}, d, this.store.normalizeTrip(Object.assign({}, d, meta, { id:trip.id, days:d.days })));
          next.id = trip.id; // keep the same id so expenses/checklist/routes stay linked (normalizeTrip can re-slug)
          this.store.update(trip.id, next);
          ui.close(); toast('Trip updated'); onDone && onDone(trip.id);
        } else {
          const t=this.store.blankTrip(meta);
          const id=this.store.add(t); t.id=id; this.store.setActive(id);
          ui.close(); toast('Trip created'); onDone && onDone(t.id);
        }
      }catch(e){ toast(e.message||'Could not save'); }
    }));
    if (ui.focus) ui.focus('#tfName');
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
