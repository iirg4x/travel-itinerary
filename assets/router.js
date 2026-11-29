import { AppMotion } from './motion.js';
import { TabMotion } from './navigation-motion.js';
import { direction, windowDirection } from './navigation-policy.js';
import { OverlayScroll } from './overlay-scroll.js';
import { Storage } from './storage.js';
import { h } from './ui-primitives.js';

class View {
  constructor(app, params){ this.app = app; this.params = params || {}; this.title = 'Travel'; this.showBack = false; this.tab = null; this.level = 0; }
  build(){ const v = h('<section class="view"></section>'); v.innerHTML = this.render(); this.el = v; return v; }
  render(){ return ''; }
  mount(){}
  unmount(){}
}

/* Retain the outgoing paint until the next route is visibly in place. */
class Router {
  constructor(app){
    this.app = app; this.routes = []; this.current = null;
    this._scrollPositions = new Map();
    // The router owns reading positions; native history restoration would race
    // it and can attribute the destination's position to the outgoing screen.
    if(typeof history !== 'undefined' && 'scrollRestoration' in history) history.scrollRestoration='manual';
    window.addEventListener('hashchange', ()=>this.resolve());
    // Record navigation and selected controls in the tap itself.
    // Back/forward and externally supplied hashes still use hashchange.
    if(document.addEventListener) document.addEventListener('click', event=>{
      if(event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link=event.target.closest && event.target.closest('a[href^="#/"]');
      if(!link || link.target || link.hasAttribute('download')) return;
      event.preventDefault(); this.go(link.getAttribute('href').slice(1));
    });
  }
  add(pattern, factory, level){
    const keys = [];
    const rx = new RegExp('^' + pattern.replace(/:[^/]+/g, m => { keys.push(m.slice(1)); return '([^/]+)'; }) + '$');
    this.routes.push({ rx, keys, factory, level: level||0 });
    return this;
  }
  admitNavigation(){
    const sheet=this.app._activeSheet?.sheet;
    if(sheet?.dataset.dismissLocked==='true')return false;
    if(sheet?.dataset.dirty==='true'){
      if(!confirm('Discard your unsaved changes?'))return false;
      delete sheet.dataset.dirty;
    }
    return true;
  }
  go(path, opts){
    if(!opts?.admitted&&!this.admitNavigation())return false;
    if(('#'+path) !== location.hash) history.pushState(null, '', '#'+path);
    this.resolve(opts);return true;
  }
  resolve(opts){
    const locked=this.app._activeSheet;
    if(locked?.sheet?.dataset.dismissLocked==='true'){
      // Back/hash changes must not write last_route or expose the old dataset
      // during a confirmed multi-store restore. Keep its current modal route.
      if(location.hash!==locked.returnRoute)history.replaceState(null,'',locked.returnRoute||'#/trips');
      return;
    }
    // Match the encoded path first: decoding the whole path turns an ID's %2F
    // into a route separator and double-decodes literal percent signs.
    const path = location.hash.replace(/^#/, '') || '/';
    if(path!==this._renderPath&&!opts?.admitted&&!this.admitNavigation()){
      history.replaceState(null,'','#'+(this._renderPath||'/trips'));return;
    }
    if(!this.app._activeSheet&&!this.app._closingSheet)try{this.app.store?.refreshFromStorage?.();}catch(error){console.warn(error.message);}
    let match = null, params = {}, def = null;
    for(const r of this.routes){
      const m = path.match(r.rx);
      if(m){
        try { r.keys.forEach((k,i)=>params[k] = decodeURIComponent(m[i+1])); }
        catch(e){ location.hash = '/trips'; return; }
        def = r; match = true; break;
      }
    }
    if(!match){ location.hash = '/trips'; return; }
    const view = def.factory(params);
    view.level = def.level;
    // Remember the current location so a cold app launch can restore it.
    try{ Storage.set('last_route', path); }catch(e){}
    this._render(view, 'none', opts);
  }
  _selectionFeedback(view, path, preserveDayPaint=false){
    // Selection responds to the tap before content fades. Keep the surrounding
    // chrome/layout in place until the invisible route commit.
    const bar=document.getElementById('tabbar');
    if(view.tab && this.current?.tab && bar?.classList.contains('show')){
      const focused=[...bar.querySelectorAll('.tab')].indexOf(document.activeElement);
      bar.innerHTML=this.app._tabs(view.params.id||this.app.store.activeId(),view.tab,view);
      if(focused>=0)bar.querySelectorAll('.tab')[focused]?.focus({preventScroll:true});
    }
    if(!preserveDayPaint&&this.current?.trip?.id===view.trip?.id && Number.isInteger(view.idx)){
      this.current.el?.querySelectorAll('[data-day]').forEach(button=>{
        const selected=Number(button.dataset.day)===view.idx;
        button.classList.toggle('selected',selected);
        button.setAttribute('aria-current',selected?'date':'false');
      });
    }
  }
  finishTransition(){AppMotion.finishFade(document.getElementById('outlet'));}
  async whenTransitionEnds(){
    let pending;do{pending=this._transitionPromise;await pending;}while(pending!==this._transitionPromise);
    await AppMotion.whenFadeEnds(document.getElementById('outlet'));
    if(typeof TabMotion!=='undefined')await TabMotion.whenEnds();
  }
  _render(view, dir, opts){
    const prevY=typeof OverlayScroll!=='undefined'?OverlayScroll.position().y:window.scrollY,path=location.hash.slice(1);
    const tabDirection=direction(this.current,view);
    const dayCurtain=!opts?.instant&&this.current?.tab==='trip'&&view.tab==='trip'&&this.current.trip?.id===view.trip?.id
      &&this.current.idx!==view.idx&&view.revealDay;
    const focusDay=opts?.resetScroll&&document.activeElement?.dataset?.day;
    const key=view.companion&&view.tab==='trip'&&view.trip
      ? 'trip:'+view.trip.id+':day:'+view.idx:path;
    if(this._scrollKey)this._scrollPositions.set(this._scrollKey,prevY);
    const target=opts?.resetScroll?0:opts?.keepScroll?prevY:(this._scrollPositions.get(key)||0);
    const outlet=document.getElementById('outlet');
    const revision=this._navigationRevision=(this._navigationRevision||0)+1;
    const mapDay=opts?.mapDay&&!opts?.instant&&this.current?.tab==='map'&&view.tab==='map'&&this.current.trip?.id===view.trip?.id;
    const dayPaint=new Map(),oldView=this.current?.el;
    if(dayCurtain||mapDay){
      const strip=oldView?.querySelector('.day-selector');
      view.dayStripStart=strip?.scrollLeft;
      if(!AppMotion.reduced())strip?.querySelectorAll('.selected,[data-day-painting],[data-day="'+(mapDay?view.focus:view.idx)+'"]').forEach(tile=>{
        const {backgroundColor,color}=getComputedStyle(tile);dayPaint.set(tile.dataset.day,{backgroundColor,color});
      });
    }
    this._selectionFeedback(view,path,!!(dayCurtain||mapDay));
    const commit=()=>{
      if(revision!==this._navigationRevision)return;
      if(this.current?.unmount)try{this.current.unmount();}catch(e){}
      const node=view.build();outlet.replaceChildren(node);
      this.current=view;this._scrollKey=key;this._renderPath=path;
      this.app.applyChrome(view);
      try{view.mount();}catch(e){console.error(e);}
      for(const [index,from] of dayPaint){
        const tile=node.querySelector('[data-day="'+index+'"]');
        if(!tile?.animate)continue;
        const {backgroundColor,color}=getComputedStyle(tile);
        if(backgroundColor===from.backgroundColor&&color===from.color)continue;
        tile.dataset.dayPainting='true';
        tile.animate([from,{backgroundColor,color}],{duration:300,easing:AppMotion.easing}).finished.catch(()=>{}).then(()=>delete tile.dataset.dayPainting);
      }
      if(focusDay!==undefined&&focusDay!==false)node.querySelector('[data-day="'+focusDay+'"]')?.focus({preventScroll:true});
      window.scrollTo({top:target,left:0,behavior:'instant'});
    };
    const change=()=>{
      if(revision!==this._navigationRevision)return;
      if(this._renderPath===path&&AppMotion.isFading(outlet)&&!opts?.instant)return AppMotion.whenFadeEnds(outlet);
      if(dayCurtain){
        TabMotion.finish();
        let curtain;
        const oldTimeline=oldView?.querySelector('.companion-timeline:not(:empty),.companion-empty-day');
        const top=oldTimeline?.getBoundingClientRect().top??window.innerHeight;
        const paint=AppMotion.fadeDay(outlet,oldView,top,()=>{commit();curtain=view.revealDay();});
        return Promise.all([paint,curtain]);
      }
      if(mapDay){
        TabMotion.finish();
        const top=oldView?.querySelector('.map-stage')?.getBoundingClientRect().top??window.innerHeight;
        return AppMotion.fadeDay(outlet,oldView,top,commit);
      }
      if(opts?.tabGesture&&typeof TabMotion!=='undefined')return TabMotion.commit(opts.tabGesture,outlet,commit);
      if(this.current&&!opts?.instant&&(tabDirection||opts?.tabReselect)&&typeof TabMotion!=='undefined')return TabMotion.slide(outlet,commit,tabDirection||-1);
      if(this.current&&this._renderPath!==path&&!opts?.instant&&typeof TabMotion!=='undefined')return TabMotion.slide(outlet,commit,windowDirection(this.current,view));
      if(this.current&&this._renderPath!==path&&!opts?.instant)return AppMotion.fadeSwap(outlet,commit);
      AppMotion.cancelFade(outlet);commit();
    };
    // Menu actions often call close() immediately before routing. Keep its
    // real exit alive, including when another destination interrupts it.
    const sheet=this.app._activeSheet||this.app._closingSheet;
    const leavingSheet=sheet&&(!opts?.instant||this._renderPath!==path);
    this._transitionPromise=leavingSheet
      ? Promise.resolve(sheet.close({forNavigation:true,restoreFocus:false})).then(change)
      : Promise.resolve(change());
  }

}

export { Router, View };
