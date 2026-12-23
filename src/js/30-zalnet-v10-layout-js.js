
(function(){
  function setImp(e,p,v){if(e&&e.style&&(e.style.getPropertyValue(p)!==v||e.style.getPropertyPriority(p)!=='important'))e.style.setProperty(p,v,'important');}
  function sync(){
    const px=(window.innerWidth||1440)>=768?'24px':'16px';
    const de=document.documentElement;
    if(document.body)document.body.setAttribute('data-z-v10-app','coupang');
    de.style.setProperty('--z-v10-px',px);
    de.style.setProperty('--z-v995-maxw','1800px');
    de.style.setProperty('--z-v995-px',px);
    de.style.setProperty('--z-v995-ctrl-h','34px');
    de.style.setProperty('--z-v911-hdr-btn-h','34px');
    const shell=document.getElementById('zalnet-fullbleed-header-shell');
    const inner=document.getElementById('z-v995-hdr-inner');
    if(!shell||!inner)return;
    shell.setAttribute('data-z-v10-outer','1');
    if(inner.querySelector('h1,.zalnet-branded-title')&&inner.parentElement!==shell)shell.insertBefore(inner,shell.firstChild);
    shell.querySelectorAll('header[data-z-v995-shell]').forEach(function(h){if(h!==shell){h.removeAttribute('data-z-v995-shell');setImp(h,'min-height','0px');setImp(h,'padding','0px');}});
    setImp(inner,'display','flex');setImp(inner,'visibility','visible');setImp(inner,'opacity','1');
    setImp(inner,'max-width','1800px');setImp(inner,'padding-left',px);setImp(inner,'padding-right',px);setImp(inner,'gap','10px');
    if(inner.parentElement===shell){
      Array.from(shell.children).forEach(function(c){
        if(c===inner||c.id==='zalnet-side-logo-dock'||c.contains(inner)){c.removeAttribute('data-z-v10-empty-wrap');return;}
        if(!c.querySelector('h1,.zalnet-branded-title,.tab-btn,button,input,select'))c.setAttribute('data-z-v10-empty-wrap','1');
        else{c.removeAttribute('data-z-v10-empty-wrap');if(c.style.getPropertyValue('display')==='none')c.style.removeProperty('display');}
      });
    }
    setImp(shell,'height','112px');setImp(shell,'min-height','112px');setImp(shell,'max-height','112px');
    setImp(shell,'padding-top','10px');setImp(shell,'padding-bottom','10px');setImp(shell,'padding-left','0px');setImp(shell,'padding-right','0px');
    const rt=document.getElementById('z-v995-row-top'),rb=document.getElementById('z-v995-row-tabs');
    if(rt){setImp(rt,'height','44px');setImp(rt,'min-height','44px');setImp(rt,'max-height','44px');setImp(rt,'margin','0px');setImp(rt,'padding','0px');}
    if(rb){setImp(rb,'height','38px');setImp(rb,'min-height','38px');setImp(rb,'max-height','38px');setImp(rb,'margin','0px');setImp(rb,'padding','0px');}
  }
  window.__zalnetV10Sync=sync;
  function boot(){sync();[80,260,650,1200].forEach(function(t){setTimeout(sync,t);});window.addEventListener('resize',sync);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
