import { AppMotion } from './motion.js';
import { OverlayScroll } from './overlay-scroll.js';
import { attachSheetDrag } from './sheet-drag.js';
import { syncThemeColor } from './theme.js';
import { h, uid } from './ui-primitives.js';

/* One sheet owns focus and motion at a time, including during replacement. */
function app_sheet(innerHTML, {variant,parent:requestedParent}={}) {
  const confirmation=variant==='confirm';
  const floating=variant==='sync'||confirmation;
  const app=this, invokedFocus=document.activeElement;
  // Let a visible page transition finish; forcing it to its end caused a cut
  // whenever a fast second tap opened a sheet. Callers can still bind immediately.
  const backgroundReady=Promise.all([app.router?.whenTransitionEnds?.(),
    ...[...document.querySelectorAll('.spending-view')].map(element=>AppMotion.whenFadeEnds?.(element))]);
  const previous = app._activeSheet;
  const parent=requestedParent===previous&&previous?.isCurrent()&&!previous.parent?previous:null;
  const parentFocusToken=parent?app._sheetFocusToken:null;
  const navigationBarrier=previous?.departingForNavigation ? previous.closed : previous?.navigationBarrier;
  const pending = app._pendingSheetFocus;
  const handoff = (previous && !previous.departingForNavigation ? previous : null) || (pending && pending.returnRoute === location.hash ? pending : null);
  const previousFocus=handoff?handoff.returnFocus:invokedFocus;
  const previousFocusId = handoff ? handoff.returnFocusId : (previousFocus && previousFocus.id);
  const previousFocusKey = handoff ? handoff.returnFocusKey : ['data-expense-id', 'data-stop-title', 'data-visit'].map(attribute => ({ attribute, value: previousFocus && previousFocus.getAttribute && previousFocus.getAttribute(attribute) })).find(key => key.value != null);
  const returnRoute = handoff ? handoff.returnRoute : location.hash;
  const focusToken = {};
  app._sheetFocusToken = focusToken;
  app._pendingSheetFocus = null;
  // Keep every visible predecessor painted during rapid replacements. The next
  // sheet slides over them; a taller predecessor moves only as far as needed to
  // be covered. There is no empty frame or second backdrop between sheets.
  let retained=parent?[]:previous?.retainForReplacement?.({keepBackdrop:true}) || [];

  // Reuse the painted tint during replacement, including an interrupted fade.
  const inheritedBackdrop=retained.length?previous?.handoffBackdrop?.():null;
  const back = parent?.back || inheritedBackdrop || h('<div class="sheet-backdrop"></div>');
  if(!parent&&!inheritedBackdrop)back.style.opacity='0';
  const sheet = h('<div class="sheet" role="dialog" aria-modal="true" tabindex="-1"><div class="sheet-handle" aria-hidden="true"><div class="sheet-grip"></div></div><div class="sheet-scroll"><div class="sheet-content">' + innerHTML + '</div></div></div>');
  if(confirmation)sheet.classList.add('sheet--confirm');
  else if(floating)sheet.classList.add('sheet--sync');
  const heading = sheet.querySelector('h1,h2,h3');
  if (heading) { heading.id = heading.id || 'sheet-title-' + uid(); sheet.setAttribute('aria-labelledby', heading.id); }
  else sheet.setAttribute('aria-label', 'Trip details');
  sheet.querySelectorAll('.form-row').forEach(row => {
    const label = row.querySelector('label');
    const field = row.querySelector('input,select,textarea');
    if (label && field) { field.id = field.id || 'field-' + uid(); label.htmlFor = field.id; }
  });

  let phase='opening', animations=[], motionToken=0, navigationExit=false;
  let ownsBackdrop=!parent,backdropAnimation=null;
  const pane=sheet.querySelector('.sheet-scroll'),content=sheet.querySelector('.sheet-content');
  const syncOverflow=()=>{pane.dataset.overflow=String(pane.scrollHeight>pane.clientHeight+1);};
  const overflowObserver=typeof ResizeObserver==='function'?new ResizeObserver(syncOverflow):null;
  let waiting=true, queuedFocus=null, disposeDrag=null;
  let resolveClosed;
  const ownClosed = new Promise(resolve => { resolveClosed = resolve; });
  // A second rapid route must also wait for the first route's still-visible
  // predecessor, even if this new sheet has not started opening yet.
  const closed = navigationBarrier ? Promise.all([ownClosed,navigationBarrier]).then(()=>{}) : ownClosed;
  const isCurrent = () => app._activeSheet === ui && phase !== 'closing' && phase !== 'closed' && sheet.isConnected;
  const focus = selector => {
    if (!isCurrent()) return false;
    const target = typeof selector === 'string' ? sheet.querySelector(selector) : (selector || sheet);
    if (!target || !sheet.contains(target) || typeof target.focus !== 'function') return false;
    if(waiting){queuedFocus=target;return true;}
    target.focus({ preventScroll: true });
    return true;
  };
  const popupRest={transform:'scale(1)',opacity:1};
  const popupAway={transform:'scale(.96)',opacity:0};
  const popupFade=frame=>({transform:frame.transform,opacity:0});
  const paintedFrame=()=>{
    const style=getComputedStyle(sheet);
    return confirmation?{transform:style.transform,opacity:style.opacity}:{transform:style.transform};
  };
  const cancelMotion=()=>{motionToken++;animations.forEach(animation=>animation.cancel());animations=[];};
  const animate=(sheetFrames,duration=AppMotion.duration,easing=AppMotion.easing,{opacityOnly=false}={})=>{
    if((!opacityOnly&&AppMotion.reduced()) || duration<=0 || typeof sheet.animate!=='function')return null;
    const timing={duration,easing,fill:'both'};
    // The backdrop stays still throughout a sheet slide.
    animations = [sheet.animate(sheetFrames, timing)];
    return Promise.all(animations.map(animation => animation.finished.catch(() => {})));
  };
  const freezeBackdrop=()=>{
    if(!ownsBackdrop)return;
    const opacity=back.isConnected?getComputedStyle(back).opacity:back.style.opacity;
    const animation=backdropAnimation;backdropAnimation=null;
    if(opacity!=='')back.style.opacity=opacity;
    animation?.cancel();
  };
  const tint=(to,duration,{opacityOnly=false,easing=AppMotion.easing}={})=>{
    if(!ownsBackdrop)return null;
    freezeBackdrop();
    const from=Number(back.style.opacity||0);
    if((!opacityOnly&&AppMotion.reduced()) || typeof back.animate!=='function' || Math.abs(to-from)<.001){back.style.opacity=String(to);return null;}
    const animation=back.animate([{opacity:from},{opacity:to}],{duration,easing,fill:'both'});
    backdropAnimation=animation;
    return animation.finished.catch(()=>{}).then(()=>{
      if(backdropAnimation!==animation)return;
      back.style.opacity=String(to);backdropAnimation=null;animation.cancel();
    });
  };
  const handoffBackdrop=()=>{
    if(!ownsBackdrop||!back.isConnected)return null;
    freezeBackdrop();ownsBackdrop=false;return back;
  };
  const removeListeners = () => {
    disposeDrag?.();disposeDrag=null;overflowObserver?.disconnect();
    document.removeEventListener('keydown', keydown);
    window.removeEventListener('popstate', pop);
    sheet.removeEventListener('input', markDirty);
    sheet.removeEventListener('change', markDirty);
    back.removeEventListener('click', requestClose);
  };
  const finish = (options = {}) => {
    if (phase === 'closed') return;
    const focused = document.activeElement;
    const mayRestoreFocus = focused === document.body || focused === document.documentElement || sheet.contains(focused);
    phase = 'closed';
    if(app._closingSheet===ui)app._closingSheet=null;
    // Detach an already faded confirmation before releasing its final keyframe.
    if(confirmation)sheet.remove();
    cancelMotion();
    removeListeners();
    freezeBackdrop();if(ownsBackdrop)back.remove();if(!confirmation)sheet.remove();
    syncThemeColor();
    if(typeof OverlayScroll!=='undefined')OverlayScroll.release(sheet);
    const predecessors=retained;retained=[];
    predecessors.forEach(item=>item.close({immediate:true,restoreFocus:false,keepScrollLock:true}));
    if(parent?.sheet.isConnected){
      if(app._activeSheet===ui&&!options.forNavigation){
        app._activeSheet=parent;app._sheetFocusToken=parentFocusToken;
        parent.sheet.inert=false;parent.sheet.removeAttribute('aria-hidden');
        if(mayRestoreFocus)parent.focus(invokedFocus?.isConnected?invokedFocus:parent.sheet);
        resolveClosed();return;
      }
      parent.close({immediate:true,restoreFocus:false,keepScrollLock:true});
    }
    if (app._activeSheet === ui) {
      app._activeSheet = null;
      if(app.sync?.needsRefresh)requestAnimationFrame(()=>app.sync.refresh());
      if (options.restoreFocus !== false && mayRestoreFocus) {
        // Callers may synchronously refresh the current view after close().
        // Resolve its replacement control before the next paint, even when
        // Reduce Motion removes the sheet immediately.
        app._pendingSheetFocus = ui;
        queueMicrotask(() => {
          if (app._pendingSheetFocus === ui) app._pendingSheetFocus = null;
          if (app._sheetFocusToken !== focusToken || app._activeSheet || location.hash !== returnRoute) return;
          const currentFocus = document.activeElement;
          if (currentFocus !== document.body && currentFocus !== document.documentElement) return;
          let target = previousFocus && previousFocus.isConnected && !previousFocus.closest('.sheet') ? previousFocus : null;
          if (!target && previousFocusId) target = document.getElementById(previousFocusId);
          if (!target && previousFocusKey) target = [...document.querySelectorAll('[' + previousFocusKey.attribute + ']')].find(element => element.getAttribute(previousFocusKey.attribute) === previousFocusKey.value);
          if (!target && previousFocusKey && previousFocusKey.attribute === 'data-expense-id') target = document.getElementById('addExpBtn');
          if (!target || target.closest('.sheet')) target = document.querySelector('#tabbar [aria-current="page"]') || document.querySelector('#outlet');
          if (target && typeof target.focus === 'function') {
            if (target.id === 'outlet' && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
            target.focus({ preventScroll: true });
          }
        });
      }
    }
    if(!options.keepScrollLock && !document.querySelector('.sheet') && !document.querySelector('.pdf-overlay'))document.body.classList.remove('no-scroll');
    resolveClosed();
  };
  const retainForReplacement=({keepBackdrop=false}={})=>{
    // Router owns this exit and is awaiting closed. Retaining it would make a
    // new sheet wait on a route that in turn waits for that retained sheet.
    if(phase==='closed' || navigationExit)return [];
    const predecessors=retained;retained=[];
    if(waiting){finish({restoreFocus:false,keepScrollLock:true});return predecessors;}
    // A caller may have started close() earlier in this same click handler.
    // Freeze its actual painted position instead of finishing/cancelling to zero.
    const frame=paintedFrame();
    cancelMotion();Object.assign(sheet.style,frame);
    phase='retained';if(app._closingSheet===ui)app._closingSheet=null;sheet.inert=true;delete sheet.dataset.dirty;
    sheet.classList.remove('closing');removeListeners();freezeBackdrop();if(!keepBackdrop)back.remove();
    return [...predecessors,ui];
  };
  const coverWith=(height,duration,incomingFloating)=>{
    if(phase==='closed')return;
    const frame=paintedFrame();
    cancelMotion();Object.assign(sheet.style,frame);
    if(confirmation){animate([frame,popupFade(frame)],duration,'linear',{opacityOnly:true});return;}
    const {transform}=frame;
    const y=transform==='none'?0:new DOMMatrixReadOnly(transform).m42;
    // Its upper edge ends at or below the incoming edge, so removing it once
    // covered cannot expose a leftover strip of the outgoing form.
    const target=Math.max(y,incomingFloating||floating?slideDistance(y):sheet.offsetHeight-height,0);
    animate([{transform},{transform:'translateY('+target+'px)'}],duration);
  };
  // The foot is deliberately taller than the viewport on iPhone. Only
  // animate the visible distance so the drawer stays on screen through its exit.
  const slideDistance=(translatedY=0)=>{
    const visual=window.visualViewport;
    const bottom=visual&&Math.abs(visual.scale-1)<.01?visual.height+visual.offsetTop:document.documentElement.clientHeight;
    const top=sheet.getBoundingClientRect().top-translatedY;
    return Math.max(0,floating?bottom-top+2:Math.min(sheet.offsetHeight,bottom-top+2));
  };
  const close = options => {
    // Event handlers may pass a MouseEvent; only named lifecycle options matter.
    options = options && typeof options === 'object' ? options : {};
    if (phase === 'closed') return closed;
    // Confirmed multi-store restore must finish publication before an exit can
    // expose editable old data. Router already awaits this same closed promise.
    if (sheet.dataset.dismissLocked === 'true') return closed;
    if(options.forNavigation)navigationExit=true;
    if(options.immediate){finish(options);return closed;}
    if(phase==='closing')return closed;
    const fromSheet=paintedFrame();
    const y=confirmation||fromSheet.transform==='none'?0:new DOMMatrixReadOnly(fromSheet.transform).m42;
    const end=confirmation?0:slideDistance(y);
    const remaining=Math.max(0,1-y/Math.max(1,end));
    phase = 'closing';app._closingSheet=ui;cancelMotion();delete sheet.dataset.dirty;
    sheet.classList.add('closing');if(ownsBackdrop)back.classList.add('closing');
    sheet.inert = true;removeListeners();
    const token=motionToken;
    const departures=retained.map(item=>item.close({restoreFocus:false,keepScrollLock:true}));
    const duration=confirmation?(AppMotion.reduced()?160:280):remaining?Math.max(95,240*remaining):0;
    // Dismissal is opacity only. Even in reduced motion, a short dissolve
    // preserves visual continuity without moving or scaling the popup.
    const exitFrame=confirmation?popupFade(fromSheet):{transform:'translateY('+end+'px)'};
    const motion=waiting?null:animate([fromSheet,exitFrame],duration,confirmation?'linear':'cubic-bezier(.35,0,.68,.8)',{opacityOnly:confirmation});
    const backdropExit=waiting?null:tint(0,duration,confirmation?{opacityOnly:true,easing:'linear'}:undefined);
    if(motion || backdropExit || departures.length)Promise.all([...departures,motion,backdropExit]).then(()=>{if(phase==='closing' && token===motionToken)finish(options);});
    else finish(options);
    return closed;
  };
  const requestClose = () => {
    if(!isCurrent()||sheet.dataset.dismissLocked==='true'||(sheet.dataset.dirty==='true'&&!confirm('Discard your unsaved changes?')))return false;
    close();return true;
  };
  const handle=sheet.querySelector('.sheet-handle');
  if(!floating)disposeDrag=attachSheetDrag(handle,{
    canStart:()=>!waiting&&phase==='open'&&isCurrent()&&sheet.dataset.dismissLocked!=='true',
    start:cancelMotion,
    move:distance=>{sheet.style.transform='translateY('+distance+'px)';},
    release:dismiss=>{
      if(phase!=='open'||!isCurrent())return;
      if(dismiss&&requestClose())return;
      const from=getComputedStyle(sheet).transform;
      sheet.style.removeProperty('transform');
      const restored=animate([{transform:from},{transform:'translateY(0)'}],160),token=motionToken;
      restored?.then(()=>{if(phase==='open'&&token===motionToken)cancelMotion();});
    },
    height:()=>sheet.getBoundingClientRect().height-((parseFloat(getComputedStyle(sheet,'::after').height)||0))
  });
  // A changed hash is admitted by Router before it closes this sheet.
  const pop = () => {if(location.hash===returnRoute)requestClose();};
  const markDirty = () => { if (isCurrent() && sheet.dataset.autosave !== 'true') sheet.dataset.dirty = 'true'; };
  const keydown = event => {
    if (!isCurrent()) return;
    if (event.key === 'Escape') { event.preventDefault(); requestClose(); }
    if (event.key === 'Tab') {
      const focusable = [...sheet.querySelectorAll('button:not([disabled]),a[href],input:not([hidden]),textarea,select,summary,[tabindex="0"]')].filter(el => !el.hidden && el.getClientRects().length);
      if (!focusable.length) { event.preventDefault(); focus(); return; }
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === sheet)) { event.preventDefault(); focus(last); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); focus(first); }
    }
  };
  const ui = { back, sheet, close, requestClose, focus, isCurrent, closed, departed:closed, navigationBarrier, parent, get departingForNavigation(){return navigationExit;}, retainForReplacement, handoffBackdrop, coverWith, returnFocus: previousFocus, returnFocusId: previousFocusId, returnFocusKey: previousFocusKey, returnRoute, $: selector => sheet.querySelector(selector) };
  app._activeSheet = ui;
  if(parent){parent.sheet.inert=true;parent.sheet.setAttribute('aria-hidden','true');}
  sheet.addEventListener('input', markDirty);
  sheet.addEventListener('change', markDirty);
  back.addEventListener('click', requestClose);
  document.addEventListener('keydown', keydown);
  window.addEventListener('popstate', pop);
  sheet.style.visibility='hidden';sheet.inert=true;document.body.append(sheet);
  if(typeof OverlayScroll!=='undefined')OverlayScroll.acquire(sheet);
  // A replacement keeps exactly one backdrop throughout its slide.
  if(retained.length)sheet.before(back);
  document.body.classList.add('no-scroll');
  const open=()=>{
    if(phase!=='opening' || app._activeSheet!==ui)return;
    waiting=false;sheet.inert=false;sheet.style.removeProperty('visibility');
    if(!confirmation)sheet.dataset.edgePainted='true';
    if(!parent)back.classList.toggle('sheet-backdrop--confirm',confirmation);
    syncThemeColor();
    overflowObserver?.observe(pane);overflowObserver?.observe(content);syncOverflow();
    if(!back.isConnected)sheet.before(back);
    focus(queuedFocus||sheet);
    retained.forEach(item=>item.coverWith(sheet.offsetHeight,AppMotion.duration,floating));
    const motion=animate(confirmation?[popupAway,popupRest]:
      [{transform:'translateY('+slideDistance()+'px)'},{transform:'translateY(0)'}]);
    const backdropEntry=tint(1,AppMotion.duration);
    const arrived=()=>{
      if(phase!=='opening')return;
      phase='open';cancelMotion();sheet.style.removeProperty('transform');
      const predecessors=retained;retained=[];
      predecessors.forEach(item=>item.close({immediate:true,restoreFocus:false,keepScrollLock:true}));
    };
    if(motion || backdropEntry)Promise.all([motion,backdropEntry]).then(arrived);else arrived();
  };
  backgroundReady.then(open);
  return ui;
};

export { app_sheet };
