'use strict';
// Match the status bar and the app canvas before the stylesheets paint.
(function(){
  const root=document.documentElement;
  const system=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
  let saved;
  try{saved=localStorage.getItem('theme');}catch{}
  const theme=saved==='dark'||saved==='light'?saved:system;
  root.dataset.theme=theme;
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||
    (/Mac/.test(navigator.platform||'')&&navigator.maxTouchPoints>1);
  if(ios)root.dataset.ios='true';
  document.getElementById('themeColorMeta').content=theme==='dark'?'#09090b':'#f5f5f7';
})();
