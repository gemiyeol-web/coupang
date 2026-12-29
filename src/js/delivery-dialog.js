// Open a saved day in the existing converter without replacing the working order.
const deliveryDialog = (() => {
 const by=id=>document.getElementById(id);
 const converter=by('converterTab');
 const blankResults=by('resultSection').cloneNode(true);
 for(const body of blankResults.querySelectorAll('tbody')) body.replaceChildren();
 let modal=null;
 function open(date){
   if(modal || !dateLedgerRecords.some(r=>r.date===date)) return;
   unpinAndHidePopup();
   const old={listWb,uploadedListRows,uploadedListFileNames,outputWb,outputFilename,
     currentOrderDeductionByCode,isCurrentOrderStockSettled,centerActualBoxOverrides,
     currentRunDateRecords,activeLoadedLedgerDate,latestCenterTotals,latestVentaPurchaseList};
   const oldPopups=Object.entries(popupDataRegistry).filter(([,item])=>item.scope==='conv');
   const values=['sheetNameInput','defaultDateInput','selRowMode','selVatDisplayMode'].map(id=>[id,by(id).value]);
   const previousTax=converter.dataset.tax;
   const oldResults=by('resultSection'),drop=by('dropList'),panel=converter.querySelector('.cp-order-panel');
   const hidden=panel.hidden,disabled=by('btnDownload').disabled,dropHidden=drop.hidden;
   const trigger=document.activeElement, table=by('tabDateSummaryTable').parentElement;
   const scroll=[table.scrollLeft,table.scrollTop],page=[window.scrollX,window.scrollY];
   const dialog=document.createElement('dialog');
   modal=dialog;
   dialog.id='cp-delivery-dialog';
   dialog.setAttribute('aria-labelledby','cp-delivery-title');
   dialog.innerHTML='<div class="cp-day-heading"><strong id="cp-delivery-title">발주서 변환</strong><button type="button" autofocus>닫기</button></div><div class="cp-day-body"></div>';
   dialog.querySelector('strong').textContent=date+' · 발주서 변환';
   document.body.append(dialog);
   const moved=[];
   function move(node,parent){
     const slot=document.createComment('delivery');
     node.replaceWith(slot);
     moved.push([node,slot]);
     parent.append(node);
   }
   oldResults.replaceWith(blankResults.cloneNode(true));
   move(converter,dialog.lastElementChild);
   for(const id of ['floatingHoverPopup','confirmModal']) move(by(id),dialog);
   function relayNotices(){
     const host=by('zd-notices');
     if(host?.parentElement===document.body) move(host,dialog);
   }
   const notices=new MutationObserver(relayNotices);
   notices.observe(document.body,{childList:true});
   relayNotices();
   const nested=()=>by('confirmModal').style.display==='flex'||by('floatingHoverPopup').style.display==='flex';
   dialog.onkeydown=e=>{
     if(e.key==='Escape' && (nested() || e.target.matches('.ship-box-override-input')))e.preventDefault();
   };
   dialog.querySelector('button').onclick=close;
   dialog.oncancel=e=>{e.preventDefault();if(!nested())close()};
   dialog.onclick=e=>{
     if(e.target!==dialog||nested())return;
     const b=dialog.getBoundingClientRect();
     if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close();
   };
   dialog.restore=()=>{
     notices.disconnect();
     unpinAndHidePopup();
     clearPopupRegistryByScope('conv');
     for(const [key,item] of oldPopups)popupDataRegistry[key]=item;
     ({listWb,uploadedListRows,uploadedListFileNames,outputWb,outputFilename,
       currentOrderDeductionByCode,isCurrentOrderStockSettled,centerActualBoxOverrides,
       currentRunDateRecords,activeLoadedLedgerDate,latestCenterTotals,latestVentaPurchaseList}=old);
     for(const [id,value] of values)by(id).value=value;
     syncConversionModes();
     converter.dataset.tax=previousTax||getVatDisplayMode();
     by('resultSection').replaceWith(oldResults);
     panel.hidden=hidden;
     drop.hidden=dropHidden;
     by('btnDownload').disabled=disabled;
     for(const [node,slot] of moved)slot.replaceWith(node);
     dialog.close();
     dialog.remove();
     if(dialog.ledgerChanged){
       renderAllDateTables();
       const dateButton=[...table.querySelectorAll('.clickable-date-link')].find(b=>b.textContent.includes(date));
       dateButton?.focus({preventScroll:true});
     } else trigger?.focus({preventScroll:true});
     table.scrollTo(...scroll);
     window.scrollTo(...page);
   };
   try {
     by('selVatDisplayMode').value=by('dailyVat').value;
     syncConversionModes();
     loadDateRecordToConverter(date,true);
     dialog.showModal();
     dialog.querySelector(".cp-day-body").scrollTop=0;
   } catch(error){
     close();
     showToast('납품자료를 열 수 없습니다. '+error.message,'error');
   }
 }
 function close(){
   if(!modal)return;
   const dialog=modal;
   modal=null;
   dialog.restore();
 }
 return {open,close,markChanged(){if(modal)modal.ledgerChanged=true},get active(){return !!modal}};
})();
