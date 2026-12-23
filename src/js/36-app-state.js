
(()=>{
  const root=document.documentElement;
  function syncInsets(){
    const hosted=!!document.getElementById('z-v70-child-pad');
    root.classList.toggle('desk-insets',hosted);
    if(!hosted)return;
    const style=getComputedStyle(root);
    root.style.setProperty('--cp-top',style.paddingTop,'important');
    root.style.setProperty('--cp-bottom',style.paddingBottom,'important');
  }
  new MutationObserver(syncInsets).observe(document.head,{childList:true,subtree:true,characterData:true});
  window.addEventListener('resize',syncInsets);
  window.addEventListener('load',syncInsets);
  syncInsets();
})();
