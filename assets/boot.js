
const app = new App();
window.__app = app;
app.start();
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
