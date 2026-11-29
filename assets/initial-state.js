'use strict';
// Local-date formatter (YYYY-MM-DD) — avoids the UTC shift of toISOString()
// that rolled trip dates back a day in positive-offset timezones (e.g. Dubai).
window.isoLocal = function(d){
  d = d || new Date();
  const y = d.getFullYear(),
        m = String(d.getMonth() + 1).padStart(2, '0'),
        day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
};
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
