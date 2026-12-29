
(()=>{
 const groups='[data-choice],[data-sales-vat],[data-sales-view],.date-summary-quickbar';
 const selected='button:is([aria-current="page"],[aria-pressed="true"])';
 const running=new WeakMap();
 document.addEventListener('click',event=>{
   const target=event.target.closest('button');
   const group=target?.closest(groups);
   if(!group||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
   const from=group.querySelector(selected);
   if(!from||target===from)return;
   const start=from.getBoundingClientRect();
   requestAnimationFrame(()=>{
     if(!target.matches(selected)||!target.isConnected)return;
     const end=target.getBoundingClientRect();
     if(!end.width)return;
     running.get(group)?.cancel();
     const drop=document.createElement('div');
     drop.setAttribute('aria-hidden','true');
     drop.style.cssText='position:fixed;pointer-events:none;z-index:60;border-radius:999px;box-sizing:border-box;background:linear-gradient(140deg,#ffffff88,#96ceff55);border:1px solid #ffffffbb;box-shadow:inset 0 1px 3px white,0 3px 12px #2563eb26;';
     Object.assign(drop.style,{left:end.left+'px',top:end.top+'px',width:end.width+'px',height:end.height+'px'});
     (group.closest('dialog')||document.body).append(drop);
     const x=start.left+start.width/2-end.left-end.width/2,y=start.top+start.height/2-end.top-end.height/2;
     const anim=drop.animate([
       {transform:'translate('+x+'px,'+y+'px) scaleX('+start.width/end.width+')',opacity:.7},
       {transform:'translate('+x*.43+'px,'+y*.43+'px) scale('+(Math.abs(x)>Math.abs(y)?'1.2,.91':'.94,1.3')+')',offset:.34,opacity:.85},
       {transform:'translate(0,0) scale(1.04,1.04)',offset:.7,opacity:.65},
       {transform:'scale(1)',opacity:0}
     ],{duration:370,easing:'cubic-bezier(.2,.72,.25,1)'});
     running.set(group,anim);
     anim.onfinish=anim.oncancel=()=>drop.remove();
   });
 },true);
})();
