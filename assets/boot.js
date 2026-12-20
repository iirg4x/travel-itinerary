import { TripSync } from './trip-sync.js';
import { App } from './app.js';
import { AppMotion } from './motion.js';
import { TabMotion } from './navigation-motion.js';
import { OverlayScroll } from './overlay-scroll.js';
import { installUpdates } from './register.js';

function installInputModality(){
 document.documentElement.dataset.inputModality='pointer';
 document.addEventListener('pointerdown',()=>{document.documentElement.dataset.inputModality='pointer';},true);
 document.addEventListener('keydown',event=>{
  if(['Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(event.key))document.documentElement.dataset.inputModality='keyboard';
 },true);
}
// Keep text editing and browser pinch zoom available. Only the map canvas
// owns its own two-finger zoom.
const editable=target=>target?.closest?.('input,textarea,select,[contenteditable="true"]');
document.addEventListener('contextmenu',event=>{
  if(editable(event.target))return;
  if(event.pointerType==='mouse'&&!window.matchMedia('(any-pointer: coarse)').matches)return;
  event.preventDefault();
},true);
installInputModality();
if(window.visualViewport){
 const trackZoom=()=>document.documentElement.toggleAttribute('data-page-zoomed',window.visualViewport.scale>1.01);
 window.visualViewport.addEventListener('resize',trackZoom);
 trackZoom();
}
AppMotion.connectTransitionCapture(TabMotion.capture);
TabMotion.connectInertPolicy(OverlayScroll);
OverlayScroll.installEvents();
const app = new App();
window.__app = app;
app.start();
app.sync=new TripSync(app);
installUpdates();
OverlayScroll.installViewport();

// Tap-away to dismiss: tapping outside a focused field blurs it (hides the
// keyboard / clears the focus ring) instead of leaving it stuck active.
document.addEventListener('pointerdown', e=>{
  const a=document.activeElement;
  if(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) &&
     !e.target.closest('input,textarea,select,label,button,.key,.chip')){
    a.blur();
  }
}, true);

export { app, installInputModality };
