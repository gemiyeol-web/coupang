
function installDeskLens(rail,selector){
 const lens=document.createElement('div');
 lens.className='flow-lens';lens.innerHTML='<span></span>';
 lens.setAttribute('aria-hidden','true');rail.append(lens);
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let flight,glint,layout,selected;
  const translate=(x,y,sx=1,sy=1)=>'translate3d('+x+'px,'+y+'px,0) scale('+sx+','+sy+')';
 function positionLens(animate=false){
   const target=selected;
   if(!target||!target.offsetWidth)return;
   const area=rail.getBoundingClientRect(), r=target.getBoundingClientRect();
   const clipped=false;
   const prior=lens.getBoundingClientRect();
   const travel=animate&&prior.width&&!lens.hidden&&!reduce.matches&&lens.animate;
   lens.hidden=clipped;
   const x=r.left-area.left-rail.clientLeft+rail.scrollLeft,
         y=r.top-area.top-rail.clientTop+rail.scrollTop;
   const dx=prior.left-r.left+(prior.width-r.width)/2;
   const dy=prior.top-r.top+(prior.height-r.height)/2;
   const end=translate(x,y);
   flight?.cancel(); glint?.cancel();
   Object.assign(lens.style,{width:r.width+'px',height:r.height+'px',transform:end});
   if(!travel||clipped||Math.abs(dy)<1)return;
   const duration=420;
   const frame=(offsetY,sx,sy,offset)=>({
     transform:translate(x,y+offsetY,sx,sy),offset,easing:'cubic-bezier(.29,.14,.22,1)'
   });
   flight=lens.animate([
     frame(dy,1,1,0),
     frame(dy*.4,.96,1.19,.38),
     frame(-Math.sign(dy)*Math.min(Math.abs(dy)*.07,5),1.018,.94,.72),
     frame(0,1,1,1)
   ],{duration});
   glint=lens.firstChild.animate([{transform:'translateX(-110%)',opacity:0},{opacity:.95,offset:.46},{transform:'translateX(105%)',opacity:0}],{duration:duration+70,easing:'ease-out'});
 }
 function fit(){
   cancelAnimationFrame(layout);
   layout=requestAnimationFrame(()=>positionLens());
 }
 function update(){
   const next=rail.querySelector(selector);
   if(!next||next===selected)return;
   const animate=!!selected;
   selected=next;
   positionLens(animate);
 }
 update();
 new MutationObserver(update).observe(rail,{attributes:true,subtree:true,attributeFilter:['class','aria-current']});
 const observer=new ResizeObserver(()=>{if(!flight||flight.playState!=='running')fit()});
 observer.observe(rail);
 rail.querySelectorAll('.care-bottom,.cp-bottom,#consultFilters').forEach(el=>observer.observe(el));
 rail.addEventListener('transitionend',e=>{if(e.propertyName==='width')fit()});
 window.addEventListener('resize',fit);
 document.fonts.ready.then(fit);
}
