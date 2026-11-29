import { App } from './app.js';
import { AppMotion } from './motion.js';
import { TabMotion } from './navigation-motion.js';
import { OverlayScroll } from './overlay-scroll.js';
import { installUpdates } from './register.js';
import { TicketUI } from './ticket-ui.js';

function installInputModality(){
 document.documentElement.dataset.inputModality='pointer';
 document.addEventListener('pointerdown',()=>{document.documentElement.dataset.inputModality='pointer';},true);
 document.addEventListener('keydown',event=>{
  if(['Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(event.key))document.documentElement.dataset.inputModality='keyboard';
 },true);
}
installInputModality();
AppMotion.connectTransitionCapture(TabMotion.capture);
TabMotion.connectInertPolicy(OverlayScroll);
OverlayScroll.installEvents();
TicketUI.installTicketLifecycle();
const app = new App();
window.__app = app;
app.start();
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
