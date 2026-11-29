import { View } from './router.js';
import { Storage } from './storage.js';
import { $, esc, fmtMoney, gmaps, svg, toast } from './ui-primitives.js';

class OverviewView extends View {
  constructor(app,p){ super(app,p); this.trip = app.store.get(p.id); this.title = this.trip ? this.trip.name : 'Trip'; this.tab='overview'; this.showBack=true; this.back='/trips'; }
  render(){
    const t = this.trip; if(!t) return this.app.notFound();
    const ph = t.phase;
    let badge;
    if(ph.state==='before') badge = `<div class="count-badge"><div class="cb-num">${ph.n}</div><div class="cb-lbl">${ph.n===1?'day to go':'days to go'}</div></div>`;
    else if(ph.state==='during') badge = `<div class="count-badge live"><div class="cb-num">${ph.n+1}</div><div class="cb-lbl">of ${t.dayCount}</div></div>`;
    else badge = `<div class="count-badge"><div class="cb-num">✓</div><div class="cb-lbl">complete</div></div>`;
    const pills = (t.tags || ['🏔 Alps + Lakes']);
    const heroPills = [`<span class="chip">${svg('calendar')} ${t.dayCount} days</span>`,`<span class="chip">${svg('users')} ${t.travelers||1} travellers</span>`,`<span class="chip">${esc(t.tagline||'Trip')}</span>`].join('');

    // budget
    const exp = this.app.expensesFor(t.id);
    const spent = this.app.spentHome(t, exp);
    const budget = t.budget || 0;
    const pct = budget ? Math.min(100, Math.round(spent/budget*100)) : 0;
    const budgetCard = budget ? `
      <div class="card pad" style="margin-top:14px">
        <div class="row between"><div class="eyebrow">Budget</div><div class="muted" style="font-size:12px">${pct}% used</div></div>
        <div class="row between" style="margin:6px 0 9px"><strong style="font-size:20px;font-family:var(--font-ui);color:var(--navy-text)">${fmtMoney(spent,t.homeCurrency)}</strong><span class="muted" style="font-size:13px">of ${fmtMoney(budget,t.homeCurrency)}</span></div>
        <div class="meter"><i style="width:${pct}%"></i></div>
      </div>` : '';

    // up next
    let nextIdx = ph.state==='before' ? 0 : ph.state==='during' ? ph.n : -1;
    let nextCard = '';
    if(nextIdx >= 0 && t.days[nextIdx]){
      const d = t.days[nextIdx];
      nextCard = `<div class="section-head"><h2>${ph.state==='during'?'Today':'Up next'}</h2><a class="link" href="#/trip/${esc(t.id)}/days">All days ›</a></div>
        <a class="day-row" href="#/trip/${esc(t.id)}/day/${nextIdx+1}">
          <div class="day-num">${nextIdx+1}</div>
          <div class="dr-body"><div class="dr-date">${this.app.dateLabel(t,nextIdx)}</div><div class="dr-title">${esc(d.title)}</div>
          <div class="dr-tags">${(d.tags||[]).slice(0,3).map(x=>`<span>${esc(x)}</span>`).join('')}</div></div>
          <div class="dr-chev">›</div></a>`;
    }

    // Pre-Departure entry — kept because it isn't in the bottom tab bar (the old
    // 'Plan' tile grid duplicated tabs we already have, so it was dropped).
    const base = `#/trip/${esc(t.id)}`;
    const prep = (Array.isArray(t.prep) && t.prep.length) ? `<div class="section-head"><h2>Before you go</h2></div>
      <div class="tiles"><a class="tile" style="grid-column:1/-1" href="${base}/prep"><div class="tile-ico">${svg('briefcase')}</div><div class="tile-title">Pre-Departure</div><div class="tile-sub">Packing &amp; documents checklist</div></a></div>` : '';

    // hotels + book-in-advance chips, both driven by the trip's own data
    let extras = '';
    const hotels = Array.isArray(t.hotels) ? t.hotels : [];
    if(hotels.length){
      extras += `<div class="section-head"><h2>Your Hotels</h2></div><div class="stagger" style="display:grid;gap:10px">` +
        hotels.map(ho=>`<div class="card pad">${ho.nights?`<div class="eyebrow">${esc(ho.nights)}</div>`:''}
          <div style="font-family:var(--font-ui);font-size:20px;font-weight:600;color:var(--navy-text);margin-top:2px">${esc(ho.name)}</div>
          ${ho.loc?`<div class="muted" style="font-size:13px">${esc(ho.loc)}</div>`:''}
          ${ho.url?`<a class="btn ghost" style="margin-top:10px" href="${esc(ho.url)}" target="_blank" rel="noopener">Book / View</a>`:''}</div>`).join('') + `</div>`;
    }
    const bookings = Array.isArray(t.bookings) ? t.bookings : [];
    if(bookings.length){
      extras += `<div class="section-head"><h2>Book in Advance</h2></div><div class="book-grid stagger">` +
        bookings.map(b=>`<a class="book-card" href="${esc(b.url)}" target="_blank" rel="noopener">
          <div class="bk-ic">${esc(b.ico||'🎟')}</div>
          <div class="bk-body"><div class="bk-label">${esc(b.label)}</div><div class="bk-sub">Book ↗</div></div></a>`).join('') + `</div>`;
    }

    return `<div class="hero-card view-anim-fade">
        <div class="hero-top">
          <div class="hero-head">
            <div class="eyebrow">${ph.state==='after'?'Trip complete':ph.state==='during'?'On trip now':'Upcoming trip'}</div>
            <h1>${esc(t.name)}</h1>
          </div>
          ${badge}
        </div>
        <div class="hero-sub">${this.app.fmtRange(t)}</div>
        <div class="hero-pills">${heroPills}</div>
      </div>
      ${nextCard}
      ${budgetCard}
      ${prep}
      ${extras}`;
  }
}

/* Days list */
class DayDetailView extends View {
  constructor(app,p){ super(app,p); this.trip = app.store.get(p.id); this.idx = (parseInt(p.n,10)||1) - 1; this.title='Day '+(this.idx+1); this.tab='days'; this.showBack=true; this.back='/trip/'+p.id+'/days'; this.edit=false;
    if(this.trip && this.trip.days[this.idx]) app.setLastDay(p.id, this.idx); }
  render(){
    const t = this.trip; if(!t || !t.days[this.idx]) return this.app.notFound();
    const i = this.idx, d = t.days[i], ed = this.edit;
    const tl = d.timeline.map((s,j)=>{
      const label = s.placeQuery ? `<a class="dest" href="${gmaps(s.placeQuery)}" target="_blank" rel="noopener">${esc(s.label)}</a>` : esc(s.label);
      const note = s.note ? `<div class="tl-note">${esc(s.note)}</div>` : '';
      const book = s.bookLink ? `<a class="booknow" href="${esc(s.bookLink.url)}" target="_blank" rel="noopener">${svg('ticket')} ${esc(s.bookLink.label)}</a>` : '';
      const editBtns = ed ? `<div class="stop-edit"><button class="mini-btn" data-edit-stop="${j}">Edit</button><button class="mini-btn del" data-del-stop="${j}">Delete</button></div>` : '';
      return `<div class="tl-item ${esc(s.kind||'normal')}">
        <div class="tl-time">${esc(s.time||'')}</div><div class="tl-dot"></div>
        <div class="tl-body"><div class="tl-label">${label}</div>${note}${book}${this._pills(s.stopInfo)}${editBtns}</div></div>`;
    }).join('');
    const addStop = ed ? `<button class="add-stop-btn" id="addStopBtn">＋ Add stop</button>` : '';

    // cost row — shown when the day declares a `costs` array (per-person amounts in baseCurrency)
    let cost = '';
    if(Array.isArray(d.costs)){
      const items = d.costs;
      const cur = t.baseCurrency || 'CHF';
      const ppl = t.travelers || 1;
      if(items.length){
        const total = items.reduce((a,x)=>a + (Number(x.c)||0)*ppl, 0);
        const home = this.app.fx.convert(total, cur, t.homeCurrency);
        const homeStr = (home!=null && t.homeCurrency && t.homeCurrency!==cur) ? ` <span class="muted" style="font-weight:400;font-size:11px">≈ ${Math.round(home)} ${esc(t.homeCurrency)}</span>` : '';
        cost = `<div class="block"><h4>Day cost · ${ppl} ${ppl===1?'person':'people'}</h4><div class="cost-row"><span class="cost-bits">${items.map(x=>esc(x.n)).join(' · ')}</span><strong>${esc(cur)} ${total.toFixed(0)}${homeStr}</strong></div></div>`;
      } else {
        cost = `<div class="block"><h4>Day cost</h4><div class="cost-row"><span class="cost-bits">No paid attractions today</span><strong>—</strong></div></div>`;
      }
    }

    // checklist
    let check = '';
    const checklist = Array.isArray(d.checklist) ? d.checklist : [];
    if(checklist.length){
      const saved = Storage.getJSON('chk_'+t.id+'_'+i, []);
      check = `<div class="block"><h4>Checklist</h4><div id="dayChecklist">` +
        checklist.map((c,k)=>`<label class="check-row${saved.includes(k)?' done':''}" data-k="${k}"><input type="checkbox" ${saved.includes(k)?'checked':''}><span class="ct">${esc(c)}</span></label>`).join('') +
        `</div><div class="muted" style="font-size:10.5px;margin-top:6px">Saved on this device only</div></div>`;
    }

    const driveBtn = d.routeMapUrl ? `<a class="btn" href="${esc(d.routeMapUrl)}" target="_blank" rel="noopener">${svg('compass')} Driving route</a>` : '';
    const hasGeo = d.timeline.some(s=>typeof s.lat==='number' && typeof s.lon==='number');
    const stopsBtn = hasGeo ? `<a class="btn ghost" href="#/trip/${esc(t.id)}/map/${i+1}">${svg('map')} This day's stops</a>` : '';
    const route = (driveBtn||stopsBtn) ? `<div class="btn-row">${driveBtn}${stopsBtn}</div>` : '';

    // prev/next
    const prev = i>0 ? `<a href="#/trip/${esc(t.id)}/day/${i}"><div class="nav-card"><div class="nc-lbl">‹ Day ${i}</div><div class="nc-title">${esc(t.days[i-1].title)}</div></div></a>` : '<span style="flex:1"></span>';
    const next = i<t.dayCount-1 ? `<a href="#/trip/${esc(t.id)}/day/${i+2}"><div class="nav-card next"><div class="nc-lbl">Day ${i+2} ›</div><div class="nc-title">${esc(t.days[i+1].title)}</div></div></a>` : '<span style="flex:1"></span>';

    const editToolbar = ed ? `<div class="edit-toolbar">
        <button class="btn sm" id="editDayBtn">${svg('pencil')} Edit day details</button>
        <button class="btn sm" id="dayJsonBtn">${svg('code')} Edit JSON</button>
        <button class="btn sm danger" id="delDayBtn">${svg('trash')} Delete day</button>
      </div>` : '';

    return `<div class="detail-head">
        <div class="row between">
          <div class="eyebrow">${this.app.dateLabel(t,i)} · Day ${i+1} of ${t.dayCount}</div>
          <button class="icon-btn${ed?' primary':''}" id="editToggle" aria-label="${ed?'Done editing':'Edit day'}" title="${ed?'Done':'Edit day'}">${svg('pencil')}</button>
        </div>
        <h1>${esc(d.title)}</h1>
        <div class="detail-tags">${(d.tags||[]).map(x=>`<span class="chip">${esc(x)}</span>`).join('')}</div>
      </div>
      ${editToolbar}
      ${route}
      <div class="timeline">${tl}</div>
      ${addStop}
      ${cost}${check}
      <div class="detail-nav">${prev}${next}</div>`;
  }
  _rerender(){ this.el.innerHTML = this.render(); this.mount(); }
  _pills(p){
    if(!p) return '';
    const out=[];
    if(p.parking) out.push(`<div class="info-line parking"><span class="ico">${svg('parking')}</span><span>${esc(p.parking)}</span></div>`);
    if(p.fee!==undefined){
      const cur = (this.trip && this.trip.baseCurrency) || 'CHF';
      if(p.fee===0) out.push(`<div class="info-line fee free"><span class="ico">${svg('coin')}</span><span>Free</span></div>`);
      else if(typeof p.fee==='object') out.push(`<div class="info-line fee"><span class="ico">${svg('coin')}</span><span><strong>${cur} ${p.fee.chf}</strong> · ${esc(p.fee.note)}</span></div>`);
      else out.push(`<div class="info-line fee"><span class="ico">${svg('coin')}</span><span><strong>${cur} ${p.fee}</strong></span></div>`);
    }
    if(p.duration) out.push(`<div class="info-line"><span class="ico">${svg('clock')}</span><span>${esc(p.duration)}</span></div>`);
    if(p.hours) out.push(`<div class="info-line"><span class="ico">${svg('clock')}</span><span>${esc(p.hours)}</span></div>`);
    if(p.tip) out.push(`<div class="info-line tip"><span class="ico">${svg('bulb')}</span><span>${esc(p.tip)}</span></div>`);
    return out.length ? `<div class="stop-info">${out.join('')}</div>` : '';
  }
  mount(){
    const box = $('#dayChecklist', this.el);
    if(box) box.addEventListener('change', e=>{
      const row = e.target.closest('.check-row'); if(!row) return;
      const k = +row.dataset.k, key = 'chk_'+this.trip.id+'_'+this.idx;
      const saved = Storage.getJSON(key, []);
      if(e.target.checked){ if(!saved.includes(k)) saved.push(k); row.classList.add('done'); }
      else { const x=saved.indexOf(k); if(x>=0) saved.splice(x,1); row.classList.remove('done'); }
      Storage.setJSON(key, saved);
    });
    // edit-mode controls
    const toggle=$('#editToggle',this.el);
    toggle && toggle.addEventListener('click', ()=>{ this.edit=!this.edit; this._rerender(); });
    if(!this.edit) return;
    const t=this.trip;
    const editDay=$('#editDayBtn',this.el);
    editDay && editDay.addEventListener('click', ()=>this.app.openDayForm(t, this.idx, res=>{
      if(res==='deleted'){ this.app.router.go('/trip/'+t.id+'/days'); return; }
      this.trip=this.app.store.get(t.id); this._rerender();
    }));
    const dayJson=$('#dayJsonBtn',this.el);
    dayJson && dayJson.addEventListener('click', ()=>this.app.openDayJsonEditor(t, this.idx, ()=>{
      this.trip=this.app.store.get(t.id); this._rerender();
    }));
    const delDay=$('#delDayBtn',this.el);
    delDay && delDay.addEventListener('click', ()=>{
      if(!confirm('Delete day '+(this.idx+1)+'?')) return;
      try { this.app.deleteDayWithProgress(t.id, this.idx); } catch(e){ toast(e.message || 'Could not delete day'); return; }
      toast('Day deleted'); this.app.router.go('/trip/'+t.id+'/days');
    });
    const addStop=$('#addStopBtn',this.el);
    addStop && addStop.addEventListener('click', ()=>this.app.openStopForm(t, this.idx, null, ()=>{ this.trip=this.app.store.get(t.id); this._rerender(); }));
    // delegated stop edit/delete — attach to the persistent element once
    if(!this._delegated){
      this._delegated=true;
      this.el.addEventListener('click', e=>{
        if(!this.edit) return;
        const tt=this.trip;
        const ed=e.target.closest('[data-edit-stop]');
        if(ed){ this.app.openStopForm(tt, this.idx, +ed.dataset.editStop, ()=>{ this.trip=this.app.store.get(tt.id); this._rerender(); }); return; }
        const dl=e.target.closest('[data-del-stop]');
        if(dl){ if(!confirm('Delete this stop?')) return;
          try { this.app.deleteStop(tt.id, this.idx, +dl.dataset.delStop); } catch(e){ toast(e.message || 'Could not delete stop'); return; }
          toast('Stop deleted'); this.trip=this.app.store.get(tt.id); this._rerender(); }
      });
    }
  }
}

/* Map */

export { DayDetailView, OverviewView };
