import { AppMotion } from './motion.js';
import { OverlayScroll } from './overlay-scroll.js';
import { CATS, esc, fmtMoney, h, svg, toast } from './ui-primitives.js';

function app_exportSpendPDF(trip){
    const exp=this.expensesFor(trip.id).slice().sort(this._expCmp);
    if(!exp.length){ toast('No expenses to export'); return; }
    const hc=trip.homeCurrency;
    const spent=this.spentHome(trip,exp), budget=trip.budget||0;
    const sums={}; exp.forEach(e=>{ const v=this.fx.convert(e.amt,e.cur,hc)||0; sums[e.cat]=(sums[e.cat]||0)+v; });
    const catRows=Object.keys(sums).sort((a,b)=>sums[b]-sums[a]).map(c=>{
      const l=(CATS[c]||CATS.other);
      return `<tr><td>${esc(l.label)}</td><td class="r">${esc(fmtMoney(sums[c],hc))}</td></tr>`;
    }).join('');
    const rows=exp.map(e=>{
      const l=(CATS[e.cat]||CATS.other);
      const home=this.fx.convert(e.amt,e.cur,hc);
      const orig=e.cur===hc?'':esc(fmtMoney(e.amt,e.cur));
      return `<tr><td>${esc(this.fmtDateShort(e.date))}</td><td>${esc(l.label)}</td><td>${esc(e.note||'')}</td><td class="r">${orig}</td><td class="r">${esc(fmtMoney(home,hc))}</td></tr>`;
    }).join('');
    const today=this.ddmmyyyy(new Date());
    const report=`<div class="pdf-doc">
      <h1>${esc(trip.name)}</h1>
      <p class="sub">${esc(this.fmtRange(trip))} · Spending report</p>
      <div class="tot">${esc(fmtMoney(spent,hc))}</div>
      <div class="meta">Total spent${budget?` · ${esc(fmtMoney(Math.max(0,budget-spent),hc))} of ${esc(fmtMoney(budget,hc))} remaining`:''} · ${exp.length} item${exp.length===1?'':'s'} · generated ${esc(today)}</div>
      <h2>By category</h2>
      <table><tbody>${catRows}</tbody></table>
      <h2>All expenses</h2>
      <table>
        <thead><tr><th>Date</th><th>Category</th><th>Note</th><th class="r">Paid</th><th class="r">${esc(hc)}</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><td colspan="4">Total</td><td class="r">${esc(fmtMoney(spent,hc))}</td></tr></tfoot>
      </table></div>`;
    // Render the report inside the app as a full-screen overlay with a Back button,
    // so the user is never stranded (a popup window has no in-app way back, especially
    // in a standalone PWA). The toolbar's Save button triggers the browser print dialog.
    const overlay=h('<div class="pdf-overlay" role="dialog" aria-modal="true" aria-labelledby="pdfTitle"></div>');
    const reportTrigger=document.activeElement;
    overlay.innerHTML=`
      <div class="pdf-bar">
        <button class="appbar-btn" id="pdfBack" aria-label="Back">‹</button>
        <span class="pdf-title" id="pdfTitle">Spending report</span>
        <button class="pdf-print" id="pdfPrint">${svg('file')} Save as PDF</button>
      </div>
      <div class="pdf-scroll">${report}</div>`;
    overlay.style.animation='none';
    // Options may have called close() in this same handler. Keep its painted
    // surface still until the full-screen report has slid over it.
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
        const target=previous?.returnFocus || reportTrigger;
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

export { app_exportSpendPDF };
