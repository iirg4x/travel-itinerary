function syncThemeColor(){
 const root=document.documentElement,meta=document.querySelector('#themeColorMeta');
 if(!meta)return;
 const edge=root.dataset.ios==='true'&&typeof matchMedia==='function'&&matchMedia('(max-width:700px)').matches&&document.querySelector('.sheet[data-edge-painted]');
 meta.content=edge?getComputedStyle(edge).backgroundColor:root.dataset.theme==='dark'?'#09090b':'#f5f5f7';
}

export { syncThemeColor };
