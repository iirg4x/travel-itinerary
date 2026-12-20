import { AppMotion } from './motion.js';
import { OverlayScroll } from './overlay-scroll.js';
import { esc, h, svg, toast } from './ui-primitives.js';
import { SpendingModel } from './spending-model.js';
import { spendingMoney, spendingSummary, spendingRateLabel } from './spending.js';

function spendingDocument(app,trip,exp){
  const hc=trip.homeCurrency, budget=Number(trip.budget)||0;
  const summary=spendingSummary(app,trip,exp,hc);
  const money=(value,code=hc)=>esc(spendingMoney(value,code));
  const total=summary.convertedCount?money(summary.total):'—';
  const rateLabel=spendingRateLabel(app,trip,exp,hc);
  const catRows=Object.values(summary.categories).sort((a,b)=>b.total-a.total).map(category=>{
    const missing=Object.entries(category.unknownOriginalTotals).map(([code,value])=>money(value,code)).join(' + ');
    return `<tr><td>${esc(category.label)}${missing?' · '+missing+' without a rate':''}</td><td class="r">${category.convertedCount?money(category.total):'—'}</td></tr>`;
  }).join('');
  const rows=exp.map(e=>{
    const home=SpendingModel.convertedAmount(e,hc,(amount,from,to)=>app.fx.convert(amount,from,to));
    const orig=e.cur===hc?'':money(e.amt,e.cur);
    return `<tr><td>${esc(app.fmtDateShort(e.date)||'Undated')}</td><td>${esc(SpendingModel.category(e.cat).label)}</td><td>${esc(e.note||'')}</td><td class="r">${orig}</td><td class="r">${money(home)}</td></tr>`;
  }).join('');
  const n=summary.unavailable;
  const balance=n?' · '+n+(n===1?' expense excluded':' expenses excluded')+' because conversion is unavailable.':
    budget?' · '+money(Math.max(0,budget-summary.total))+' of '+money(budget)+' remaining':'';
  return `<div class="pdf-doc">
    <h1>${esc(trip.name)}</h1>
    <p class="sub">${esc(app.fmtRange(trip))} · Spending report</p>
    <div class="tot">${total}</div>
    <div class="meta">${n?'Known total':'Total spent'}${balance} · ${exp.length} item${exp.length===1?'':'s'} · generated ${esc(app.ddmmyyyy(new Date()))}</div>
    ${rateLabel?'<p class="meta">'+esc(rateLabel)+'</p>':''}
    <h2>By category</h2>
    <table><tbody>${catRows}</tbody></table>
    <h2>All expenses</h2>
    <table>
      <thead><tr><th>Date</th><th>Category</th><th>Note</th><th class="r">Paid</th><th class="r">${esc(hc)}</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td colspan="4">${n?'Known total':'Total'}</td><td class="r">${total}</td></tr></tfoot>
    </table></div>`;
}

function app_exportSpendPDF(trip,trigger=document.activeElement){
    const exp=this.expensesFor(trip.id).slice().sort(this._expCmp);
    if(!exp.length){ toast('No expenses to export'); return; }
    const report=spendingDocument(this,trip,exp);
    // Render the report inside the app as a full-screen overlay with a Back button,
    // so the user is never stranded (a popup window has no in-app way back, especially
    // in a standalone PWA). The toolbar's Save button triggers the browser print dialog.
    const overlay=h('<div class="pdf-overlay" role="dialog" aria-modal="true" aria-labelledby="pdfTitle"></div>');
    overlay.innerHTML=`
      <div class="pdf-bar">
        <button class="appbar-btn" id="pdfBack" aria-label="Back">‹</button>
        <span class="pdf-title" id="pdfTitle">Spending report</span>
        <button class="pdf-print" id="pdfPrint">${svg('file')} Save as PDF</button>
      </div>
      <div class="pdf-scroll">${report}</div>`;
    overlay.style.animation='none';
    // Preserve a visible predecessor until the report has slid over it.
    const previous=this._activeSheet;
    let retained=previous?.retainForReplacement?.({keepBackdrop:true}) || [];
    if(this._activeSheet===previous)this._activeSheet=null;
    const backdrop=retained.length?(previous?.handoffBackdrop?.()||h('<div class="sheet-backdrop"></div>')):null;
    if(backdrop)document.body.appendChild(backdrop);
    document.body.appendChild(overlay);
    OverlayScroll.acquire(overlay);
    overlay.querySelector('#pdfBack').focus({preventScroll:true});
    let closed=false,reportMotion=null;
    const release=()=>{
      const predecessors=retained;retained=[];
      predecessors.forEach(item=>item.close({immediate:true,restoreFocus:false,keepScrollLock:true}));
      backdrop?.remove();
    };
    if(!AppMotion.reduced() && overlay.animate){
      reportMotion=overlay.animate([{transform:'translateY(100%)'},{transform:'translateY(0)'}],{duration:AppMotion.duration,easing:AppMotion.easing,fill:'both'});
      reportMotion.finished.then(()=>{if(!closed){reportMotion.cancel();reportMotion=null;release();}},()=>{});
    }else release();
    const cleanup=()=>{
      if(closed) return; closed=true;
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('keydown', onKey);
      overlay.inert=true;
      // Continue every visible surface from its painted position when Back
      // interrupts entrance; neither the report nor its predecessor disappears.
      const from=getComputedStyle(overlay).transform;
      if(reportMotion){reportMotion.cancel();reportMotion=null;}
      const departures=retained.map(item=>item.close({restoreFocus:false,keepScrollLock:true}));
      const done=()=>{
        release();overlay.remove();OverlayScroll.release(overlay);
        const target=previous?.returnFocus || trigger;
        if(!this._activeSheet && target?.isConnected && (!previous || location.hash===previous.returnRoute))target.focus({preventScroll:true});
      };
      if(AppMotion.reduced() || typeof overlay.animate!=='function'){Promise.all(departures).then(done);return;}
      const y=from==='none'?0:new DOMMatrixReadOnly(from).m42;
      const remaining=Math.max(0,Math.min(1,1-y/Math.max(1,overlay.offsetHeight)));
      reportMotion=overlay.animate([{transform:from},{transform:'translateY(100%)'}],{duration:AppMotion.duration*remaining,easing:AppMotion.easing,fill:'both'});
      Promise.all([...departures,reportMotion.finished.catch(()=>{})]).then(done);
    };
    // One history entry guards the overlay so the hardware/browser back gesture closes
    // it (and lands back in the app) instead of leaving the user stranded on the report.
    const onPop=()=>cleanup();
    history.pushState({pdf:1}, '');
    window.addEventListener('popstate', onPop);
    const closeBtn=()=>{ if(history.state && history.state.pdf) history.back(); else cleanup(); };
    const onKey=event=>{
      if(event.key==='Escape'){event.preventDefault();closeBtn();}
      else if(event.key==='Tab'){
        const first=overlay.querySelector('#pdfBack'),last=overlay.querySelector('#pdfPrint');
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
      }
    };
    document.addEventListener('keydown',onKey);
    overlay.querySelector('#pdfBack').addEventListener('click', closeBtn);
    overlay.querySelector('#pdfPrint').addEventListener('click', ()=>{ try{ window.print(); }catch(e){} });
  }
  /* Sort expenses newest first by date, then by entry time. */

export { app_exportSpendPDF, spendingDocument };
