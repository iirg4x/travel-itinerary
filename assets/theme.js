function syncThemeColor(){
 const meta=document.querySelector('#themeColorMeta');
 if(meta)meta.content=document.documentElement.dataset.theme==='dark'?'#09090b':'#f5f5f7';
}

export { syncThemeColor };
