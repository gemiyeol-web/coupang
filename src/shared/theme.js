
function bindDeskTheme(host){
 const root=document.documentElement;
   const icons={
    sync:'<rect x="2" y="3" width="20" height="14" rx="2.7"/><path d="M12 17v4m-4 0h8"/>',
    light:'<circle cx="12" cy="12" r="4.2"/><path d="M12 1.5v2M12 20.5v2M1.5 12h2m17 0h2M4.5 4.5l1.4 1.4m12.2 12.2 1.4 1.4m0-15-1.4 1.4M5.9 18.1l-1.4 1.4"/>',
    dark:'<path d="M20.8 14.2A9.5 9.5 0 0 1 9.7 3a9.2 9.2 0 1 0 11.1 11.2Z"/>'
  };
  const labels={sync:'런처 또는 시스템 테마 연동',light:'라이트 모드',dark:'다크 모드'};
     host.setAttribute('role','group');
    host.setAttribute('aria-label','화면 모드');
    host.classList.add('ld-theme');
    host.removeAttribute('title');
 for(const pref of Object.keys(icons)){
   const b=host.querySelector('[data-theme-pref='+pref+']');

         b.title=labels[pref];
      b.setAttribute('aria-label',b.title);
      b.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[pref]+'</svg>';
    }
     const sync=()=>{
      const pref=root.dataset.zalnetPref || 'sync';
      for (const b of host.querySelectorAll('button')) {
        const selected=b.dataset.themePref===pref;
        b.classList.toggle('is-active',selected);
        b.setAttribute('aria-pressed',String(selected));
      }
    };
    new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-zalnet-pref']});
    sync();
    host.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      const keys=Array.from(host.querySelectorAll('button'));
      const k=(keys.indexOf(document.activeElement)+(/Left|Up/.test(e.key)?2:1))%3;
      keys[k].focus();keys[k].click();
    });
   const tracks=new Map();
  const resize=new ResizeObserver(entries=>{
    for(const {target} of entries) tracks.get(target)?.schedule();
  });
  function bind(node,key,selector,kind,selected) {
    if(!node || tracks.has(node)) return;
    node.dataset.lens=kind;
    let frame=0;
    let last='';
    const align=()=>{
      frame=0;
      if(!node.isConnected || !node.offsetWidth) return;
      const target=[...node.children].find(el=>el.matches(selector)&&el.offsetWidth&&!el.disabled&&selected(el));
      if(!target){
        node.removeAttribute('data-shine');
        return;
      }
      const values=[target.offsetLeft,target.offsetTop,target.offsetWidth,target.offsetHeight];
      const signature=values.join();
      node.setAttribute('data-shine','');
      if(last===signature) return;
      last=signature;
      ['x','y','w','h'].forEach((axis,i)=>node.style.setProperty('--lens-'+axis,values[i]+'px'));
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(align)};
    tracks.set(node,{align:schedule,schedule});
    node.addEventListener('click',schedule);
    resize.observe(node);
    align();
  }
 bind(host,'theme','button','theme',b=>b.getAttribute('aria-pressed')==='true');
 new MutationObserver(tracks.get(host).schedule).observe(host,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
}
