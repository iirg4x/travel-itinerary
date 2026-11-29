'use strict';
// Apply persisted theme before paint to avoid FOUC
(function(){
  try {
    const t = localStorage.getItem('theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', t);
    if (navigator.standalone === true) document.documentElement.dataset.iosStandalone = "true";
    document.getElementById('themeColorMeta').content = t === 'dark' ? '#09090b' : '#f5f5f7';
  } catch(e){}
})();
