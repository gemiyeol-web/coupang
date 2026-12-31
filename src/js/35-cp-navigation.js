
(()=>{
 const root=document.documentElement,by=id=>document.getElementById(id);
 const tabs=['converterTab','dateSummaryTab','masterTab','logisticsInfoTab','centerSalesTab'];
 const labels=['발주서 변환','납품 실적','품목 · 재고','물류센터','센터별 매출'];
 const descriptions=['발주 리스트를 불러와 센터별 납품자료를 만드세요.','납품일을 누르면 현재 작업과 분리된 과거 실적을 발주서 변환 탭에서 조회합니다.','납품 품목과 창고 재고를 연결해 관리합니다.','센터별 주소와 입고 정보를 관리합니다.','저장된 납품 실적 기준 예상 매출과 수익입니다.'];
 const icons=['M4 8h16l-4-4m4 12H4l4 4','M4 4v16h16M9 15v-4m5 4V6m5 9V9','M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M8 4.5l9 5','M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0','M4 15v5h16v-5M12 16V3m-5 5 5-5 5 5','M4 15v5h16v-5M12 3v13m-5-5 5 5 5-5','M3 6h7l2 3h9v11H3z','M4 6h16M4 12h16M4 18h16','M8 6l-6 6 6 6m8-12 6 6-6 6m-2-15-4 18',
 'M5 2h10l4 4v16H5zM14 2v6h5M8 12h8M8 16h6','M3 21V8l9-5 9 5v13H3zM7 21V11h10v10M7 15h10','M6 6l12 12M18 6 6 18',
 'M4 7h16M4 17h16M8 4v6m8 4v6','M3 4h18v13H3zM12 17v4m-4 0h8',
 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
 'M21 14A9 9 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z','M14 6l-6 6 6 6','M10 6l6 6-6 6','M3 4v16h18M6 14l5-5 4 3 6-7m-5 0h5v5'];
 const add=(p,t,x='')=>{const el=document.createElement(t);el.textContent=x;p.append(el);return el};
 function mount(){
 const box=document.querySelector('body>.container')||by('converterTab')?.parentElement;
 const original=tabs.map(id=>document.querySelector('.nav-tabs .tab-btn[onclick*="'+id+'"]')||document.querySelectorAll('.nav-tabs .tab-btn')[tabs.indexOf(id)]);
 if(!box||original.some(x=>!x))return;
 by('cp-settings')?.remove();by('cp-rail')?.remove();by('cp-heading')?.remove();
 const rail=add(document.body,'aside');rail.id='cp-rail';rail.setAttribute('aria-label','쿠팡데스크 메뉴');
 const heading=document.createElement('div');heading.id='cp-heading';box.prepend(heading);
 const caption=add(heading,'div'),title=add(caption,'h2'),desc=add(caption,'p'),primary=add(heading,'button');
 caption.className='cp-caption';
 function button(parent,name,icon,fn){
 const b=add(parent,'button');b.type='button';b.title=name;b.setAttribute('aria-label',name);
 b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[icon]+'"/></svg>';
 add(b,'span',name);b.onclick=fn;return b}
 const brand=add(rail,'div');brand.className='cp-brand';add(add(brand,'b','Coupang'),'span','Desk');
 let railMotionTimer;
 const fold=button(brand,'사이드바 접기 / 펼치기',7,()=>{
   root.classList.add('cp-rail-moving');
   clearTimeout(railMotionTimer);
   railMotionTimer=setTimeout(()=>root.classList.remove('cp-rail-moving'),340);
   void rail.offsetWidth;
   size(!root.classList.contains('cp-mini'));try{localStorage.setItem('cp.rail.mini',root.classList.contains('cp-mini')?'1':'0')}catch{}});
 fold.querySelector('span').remove();
 function syncMenuTitles(){
   for(const b of rail.querySelectorAll('nav>button,.cp-admin>button')){
     if(root.classList.contains('cp-mini'))b.title=b.getAttribute('aria-label');
     else b.removeAttribute('title');
   }
 }
 function size(mini){root.classList.toggle('cp-mini',mini);syncMenuTitles();fold.setAttribute('aria-expanded',String(!mini))}
 let mini=innerWidth<1050;try{mini=innerWidth<750||(localStorage.getItem('cp.rail.mini')??String(+mini))==='1'}catch{}size(mini);
 const go=i=>{original[i].click();if(innerWidth<750)size(true);window.scrollTo(0,0)};
 const count=(b,id)=>{
   const src=by(id);if(!src)return;
   const out=add(b,'output');
   const update=()=>{out.textContent=src.textContent.trim()+(id==="inventoryCountBadge"?"종":id==="logisticsInfoCountBadge"?"곳":"")};
   update();new MutationObserver(update).observe(src,{childList:true,subtree:true,characterData:true});
 };
 add(rail,'small','워크스페이스');
 const pages=add(rail,'nav');pages.setAttribute('aria-label','워크스페이스');
 const menu=labels.slice(0,3).map((label,i)=>button(pages,label,i,()=>go(i)));
 count(menu[1],'dateRecordCountBadge');count(menu[2],'masterCountBadge');
 const bottom=add(rail,'div');bottom.className='cp-bottom';
 const info=add(bottom,'div');info.className='cp-info';
 add(info,'small','업무 현황');
 for(const [name,id] of [['재고 등록 품목','inventoryCountBadge'],['등록 물류센터','logisticsInfoCountBadge']]){
   const row=add(info,'div',name);count(row,id);
 }
 add(bottom,'small','파일 업로드');
 const uploads=add(bottom,'div');uploads.className='cp-files';
 const files=[['발주 리스트',0,'fileList',4],['납품 양식',0,'fileTemplate',9],['실적 일괄',1,'batchListInput',1],['품목 마스터',2,'fileMasterTabInput',2],['창고 재고',2,'fileInventoryTabInput',10],['센터 정보',3,'logisticsInfoExcelInput',3]];
 files.forEach(([name,index,id,icon])=>{
   const b=button(uploads,name,icon,()=>{go(index);by(id).click()});
   b.title=name+' 파일 업로드'+(index===3?' (기존 목록 전체 교체)':'');b.setAttribute('aria-label',b.title);
   if (index !== 0) return;
   const isList = id === 'fileList';
   const status = by(isList ? 'statusList' : 'statusTemplate');
   const hint = name + ' · 클릭 또는 파일 끌어놓기';
   const showStatus = () => { b.title = status.textContent || hint; };
   new MutationObserver(showStatus).observe(status, {childList:true, subtree:true});
   showStatus();
   b.addEventListener('dragover', event => {
     event.preventDefault();
     b.classList.add('dragover');
   });
   b.addEventListener('dragleave', () => b.classList.remove('dragover'));
   b.addEventListener('drop', event => {
     event.preventDefault();
     b.classList.remove('dragover');
     const files = event.dataTransfer.files;
     if (!files.length) return;
     go(index);
     if (isList) handleListFiles(files, status, by('dropList'));
     else handleFile(files[0], status, by('dropTemplate'), 'template');
   });
 });
const pasteStock=button(uploads,'재고 표 붙여넣기',10,()=>{go(2);openSheetPaste('inventory')});
pasteStock.dataset.paste='inventory';pasteStock.style.gridColumn='1 / -1';
pasteStock.querySelector('path').setAttribute('d','M9 5H6a2 2 0 0 0-2 2v13h16V7a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8 12h8M8 16h6');
 const admin=add(bottom,'div');admin.className='cp-admin';
 menu.push(button(admin,'물류센터 관리',3,()=>go(3)));
 menu[4]=button(pages,labels[4],18,()=>go(4));
 menu[2].before(menu[4]);
 const dialog=add(document.body,'dialog');dialog.id='cp-settings';dialog.setAttribute('aria-labelledby','cp-settings-title');
 const bar=add(dialog,'div');bar.className='cp-setting-head';add(bar,'h2','설정').id='cp-settings-title';
 button(bar,'닫기',11,()=>dialog.close());
 const pref=add(dialog,'div');pref.className='cp-option';
 const lbl=add(pref,'label','최종 수정일');lbl.htmlFor='cp-ref-date';
 const date=add(pref,'input');date.type='date';date.id=lbl.htmlFor;date.onchange=()=>{const input=by('headerRefDateInput');input.value=date.value;input.dispatchEvent(new Event('change',{bubbles:true}))};
 const palette=add(dialog,'div');palette.className='cp-option';const colorLabel=add(palette,'label','배경 색상');colorLabel.htmlFor='cp-wall';
 const wall=add(palette,'select');wall.id=colorLabel.htmlFor;wall.add(new Option('런처와 연동','sync'));wall.add(new Option('화이트 & 블루','whiteBlue'));
 const setWall=()=>root.classList.toggle('cp-white-blue',wall.value==='whiteBlue');
 try{wall.value=localStorage.getItem('cp.wallpaper')==='whiteBlue'?'whiteBlue':'sync'}catch{}setWall();
 wall.onchange=()=>{setWall();try{localStorage.setItem('cp.wallpaper',wall.value)}catch{}};

 add(dialog,'small','발주서 변환');
 const prefs=by('cp-convert-prefs');
 dialog.append(prefs);prefs.hidden=false;
 add(dialog,'small','데이터 관리');
 button(dialog,'통합 백업',5,()=>{dialog.close();exportFullBackup()});
 button(dialog,'데이터 불러오기',6,()=>{dialog.close();by('backupFileInput').click()});
 button(dialog,'HTML 저장',8,()=>{dialog.close();exportSelfContainedHtml()});
 button(dialog,'버전과 업데이트 내역',9,()=>{dialog.close();openVersionNotesModal()});
 button(admin,'설정',12,()=>{date.value=by('headerRefDateInput')?.value||'';dialog.showModal()});
 dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}};
 const resetRow=add(dialog,'div');resetRow.className='cp-option';
 add(resetRow,'strong','납품 실적 전체');
 const clear=add(resetRow,'button','데이터 초기화');
 clear.type='button';clear.dataset.deskReset='data';clear.title='모든 기간의 납품 실적 삭제';
 clear.onclick=()=>{dialog.close();clearAllDateRecords()};
 const converterSummary={key:'cp.converter.summary'};
 converterSummary.closed=safeGetStorage(converterSummary.key)==='hide';
 const summaries={
   1:{node:by('dateSummaryDashboard'),key:'cp.delivery.summary'},
   4:{node:by('cs-summary'),key:'cp.center.summary'}
 };
 let currentSummary;
 for(const state of Object.values(summaries)){
   state.node.hidden=state.closed=safeGetStorage(state.key)==='hide';
 }
 const toggle=button(heading,'요약 카드',1,()=>{
   const state=currentSummary;
   if(!state)return;
   state.closed=!state.closed;
   safeSetStorage(state.key,state.closed?'hide':'show');
   syncSummary(state);
   animateSummary(state);
 });
 toggle.id='cp-summary-toggle';
 primary.before(toggle);
 // The live and historical layouts swap DOM nodes. Resolve the visible cards on each swap.
 function converterCards(){
   const state=converterSummary;
   const node=by('cp-archive-kpis') || (!document.querySelector('#converterTab .cp-order-panel').hidden && by('cp-convert-kpis'));
   if(state.node!==node){
     state.motion?.cancel();
     state.motion=null;
     state.node=node;
     if(node)node.hidden=state.closed;
   }
   return node ? state : null;
 }
 function syncSummary(state){
   currentSummary=state;
   toggle.hidden=!state;
   toggle.style.setProperty('display',state?'inline-flex':'none','important');
   if(!state)return;
   toggle.setAttribute('aria-controls',state.node.id);
   toggle.setAttribute('aria-expanded',String(!state.closed));
   toggle.title=state.closed?'요약 카드 펼치기':'요약 카드 숨기기';
 }
 function animateSummary(state){
   const {node,closed}=state;
   if(state.motion){state.motion.reverse();return}
   node.hidden=false;
   const shell=node.parentElement;
   if(!node.offsetHeight || !shell.animate || matchMedia('(prefers-reduced-motion: reduce)').matches){
     node.hidden=closed;return;
   }
   const h=shell.offsetHeight;
   const motion=shell.animate([
     {height:'0px',opacity:0,transform:'translateY(-6px) scale(.92,.55)',overflow:'clip'},
     {height:h*.78+'px',opacity:.75,transform:'translateY(-2px) scale(1.008,.94)',overflow:'clip',offset:.62},
     {height:h+'px',opacity:1,transform:'none',overflow:'clip'}
   ],{duration:340,direction:closed?'reverse':'normal',easing:'cubic-bezier(.35,0,.25,1)'});
   state.motion=motion;
   motion.oncancel=motion.onfinish=()=>{if(state.motion===motion){node.hidden=state.closed;state.motion=null}};
 }
 const themes=add(bottom,'div');themes.className='cp-themes';themes.setAttribute('role','group');themes.setAttribute('aria-label','테마');
 for(const [pref,name,icon] of [['sync','런처와 연동',13],['light','라이트',14],['dark','다크',15]]){
   const item=button(themes,name,icon,()=>window.setZalnetAppThemePref(pref));
   item.className='zalnet-theme-opt';item.dataset.themePref=pref;
   item.setAttribute('aria-pressed',String((root.dataset.zalnetPref||'sync')===pref));
 }
 function fit(){
   let top=0,bot=0,footerOverlay=false;
   try{
     const frame=window.frameElement,outer=frame?.ownerDocument;
     if(frame&&outer){
       const bounds=frame.getBoundingClientRect(),scale=bounds.height/Math.max(1,innerHeight);
       const head=outer.getElementById('top-header')?.getBoundingClientRect(),foot=outer.getElementById('zalnet-utility-footer')?.getBoundingClientRect();
       root.classList.toggle('cp-desktop-host',Boolean(head||foot));
       const split=frame.parentElement?.classList.contains('z-v50-split-active');
       root.classList.toggle('cp-under-launcher',Boolean(head?.height&&!split));

       if(scale>0&&head?.height)top=Math.min(90,Math.max(0,(head.bottom-bounds.top)/scale));
       if(scale>0&&foot?.height)bot=Math.min(70,Math.max(0,(bounds.bottom-foot.top)/scale));
       footerOverlay=bot>0&&!split;
     }
   }catch{}
   if(!root.classList.contains('desk-insets')){root.style.setProperty('--cp-top',Math.ceil(top)+'px');root.style.setProperty('--cp-bottom',Math.ceil(bot)+'px');}
   root.classList.toggle('cp-under-footer',footerOverlay);
 }
 window.addEventListener('resize',fit);window.addEventListener('load',fit);fit();requestAnimationFrame(fit);setTimeout(fit,400);
 try{if(window.frameElement)new ResizeObserver(fit).observe(window.frameElement)}catch{}
 const arrows=add(heading,'div');arrows.className='cp-arrows';heading.prepend(arrows);
 let history=[],pos=-1;
 const back=button(arrows,'이전 화면',16,()=>{if(pos>0)go(history[--pos])});
 const next=button(arrows,'다음 화면',17,()=>{if(pos+1<history.length)go(history[++pos])});
  function sync(){
 const i=tabs.findIndex(id=>by(id)?.classList.contains('active'));if(i<0)return;
 if(history[pos]!==i){history.splice(pos+1);history.push(i);pos=history.length-1}
 back.disabled=pos<=0;next.disabled=pos>=history.length-1;
 menu.forEach((b,j)=>{if(i===j)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 title.textContent=labels[i];desc.textContent=descriptions[i];
 if(i===0 && root.classList.contains('cp-ready'))renderRecentDeliveries();
 syncSummary(i===0?converterCards():summaries[i]);
 const archive=i===0 && by('converterTab').classList.contains('cp-history-conversion');
 primary.hidden=i===0&&!archive;
 primary.style.setProperty('display',primary.hidden?'none':'inline-flex','important');
 if(archive){
   desc.textContent='납품 실적 조회';
   primary.textContent=outputWb?'작업으로 돌아가기':'업로드 화면으로';
   primary.onclick=closeHistoryPreview;
   return;
 }
 primary.textContent=['발주 리스트 열기','실적 엑셀 다운로드','품목 엑셀 다운로드','센터 엑셀 다운로드','매출 엑셀 다운로드'][i];
 primary.onclick=()=>[()=>by('fileList').click(),()=>exportDateSummaryToExcel(),()=>exportMasterToExcel(),()=>exportLogisticsInfoToExcel(),()=>centerSales.download()][i]();
 }
 const observer=new MutationObserver(sync);tabs.forEach(id=>observer.observe(by(id),{attributes:true,attributeFilter:['class']}));
 // Loading a file also changes the toolbar without switching tabs.
 observer.observe(document.querySelector('#converterTab .cp-order-panel'),{attributes:true,attributeFilter:['hidden']});
 sync();root.classList.add('cp-ready');
 if(by('centerSalesTab').classList.contains('active'))centerSales.refresh();
 syncMenuTitles();
 bindDeskTheme(themes);
 installDeskLens(rail,'button[aria-current=page]');
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
