const centerSales = (() => {
 const by = id => document.getElementById('cs-'+id);
 const year=by('year'), month=by('month'), search=by('search'), report=by('report');
 const quick=by('quick');
 let range='all';
 for(const source of document.querySelectorAll('#dateSummaryTab .date-quick-btn')){
   const button=document.createElement('button');
   button.type='button';
   button.className='date-quick-btn';
   button.dataset.range=source.dataset.range;
   button.textContent=source.textContent;
   button.onclick=()=>{range=button.dataset.range;update()};
   quick.append(button);
 }
 const modes=document.querySelectorAll('[data-sales-vat] button');
 let vat=false, rows=[], visible=[], period='', periodSales=0;
 const label = r => r.center || '센터 미지정';
 const ratio = (n,total) => total ? n/total : 0;
 const percent = n => (n*100).toFixed(1)+'%';
 const margin = r => r.sales ? percent(r.profit/r.sales) : '—';
 const basis = () => vat?'VAT 포함':'VAT 별도';
 const money = n => formatNum(n)+'원';
 const products = r => [...r.products.values()].sort((a,b)=>b.sales-a.sales);
 const days = r => [...r.days.entries()].sort(([a],[b])=>b.localeCompare(a));
 const totals = list => list.reduce((s,r)=>({
   qty:s.qty+r.qty, sales:s.sales+r.sales, profit:s.profit+r.profit
 }),{qty:0,sales:0,profit:0});
 month.replaceChildren(new Option('전체 월',''));
 for(let i=1;i<=12;i++) month.add(new Option(i+'월',String(i).padStart(2,'0')));
 function refresh(){
   const previous=year.value;
   year.replaceChildren(new Option('전체 연도',''));
   const years=new Set(dateLedgerRecords.filter(r=>r?.date).map(r=>r.date.slice(0,4)));
   for(const y of [...years].sort().reverse()) year.add(new Option(y+'년',y));
   if(years.has(previous)) year.value=previous;
   update();
 }
 function update(){
   const dates=deliveryPeriod(range);
   if(range){
     const y=dates ? String(dates.start.getFullYear()) : '';
     if(y && ![...year.options].some(o=>o.value===y)) year.add(new Option(y+'년',y));
     year.value=y;
     month.value=dates && range!=='thisYear' ? String(dates.start.getMonth()+1).padStart(2,'0') : '';
   }
   for(const button of quick.children){
     const selected=button.dataset.range===range;
     button.classList.toggle('active',selected);
     button.setAttribute('aria-pressed',String(selected));
   }
   const until=dates && formatLocalDateYmd(dates.end);
   const records=dateLedgerRecords.filter(r=>r?.date && (!until||r.date<=until) && (!year.value||r.date.startsWith(year.value))&&(!month.value||r.date.slice(5,7)===month.value));
   period=dates ? formatLocalDateYmd(dates.start)+" ~ "+until : year.selectedOptions[0].text+' '+month.selectedOptions[0].text;
   modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(vat))));
   rows=aggregateCenterSales(records,vat);
   periodSales=totals(rows).sales;
   render();
 }
 function render(){
   const term=search.value.trim().toLowerCase();
   visible=rows.filter(r=>label(r).toLowerCase().includes(term));
   if(!visible.length){
     by('summary').replaceChildren();
     const message=!dateLedgerRecords.length ? '발주서 변환에서 발주 파일을 불러오거나 납품 실적을 저장해 주세요.' :
       rows.length ? '물류센터 이름을 다시 확인해 주세요.' : '다른 납품 연도나 월을 선택해 주세요.';
     report.innerHTML=`<div class="cs-empty cs-glass"><strong>조회된 매출 내역이 없습니다</strong>${message}</div>`;
     return;
   }
   const total=totals(visible);
   const missing=visible.some(r=>!r.center);
   const scope=term?'검색 결과':'전체';
   const combined=combine(visible);
   by('summary').innerHTML=cards(total,true);
   report.innerHTML=`
   <div class="cs-layout">
     <section class="cs-glass">
       <div class="cs-heading"><strong>센터별 매출 순위</strong><span>${visible.length-Number(missing)}개 센터 · 센터 선택 시 상세 보기</span></div>
       <div class="cs-scroll">
         <div class="cs-line cs-head"><span>물류센터</span><span>기간 매출 비중</span><span>납품 수량</span><span>예상 매출</span><span>예상 수익</span><span>수익률</span></div>
         ${visible.map((r,i)=>{
           const share=ratio(r.sales,periodSales);
           return `<button type="button" class="cs-line" data-rank="${i}" aria-haspopup="dialog">
             <span><small>${i+1}</small>${escapeHtml(label(r))}</span>
             <span><i><i style="width:${Math.max(0,Math.min(100,100*share))}%"></i></i>${percent(share)}</span>
             ${figures(r)}</button>`;
         }).join('')}
         <div class="cs-line cs-total"><span>${scope} 합계</span><span>${percent(ratio(total.sales,periodSales))}</span>${figures(total)}</div>
       </div>
     </section>
     <section class="cs-glass" id="cs-detail">
       <div class="cs-heading"><strong>${scope} 집계</strong><span>납품 ${combined.days.size}일 · ${basis()}</span></div>
       <strong>품목별 매출</strong><div class="cs-items">${products(combined).map(p=>line(p.name,p)).join('')}</div>
       <strong>납품일별 매출</strong><div class="cs-items">${days(combined).map(([date,r])=>line(date,r)).join('')}</div>
     </section>
   </div>
   <div class="cs-note">매출 비중은 조회 기간 전체 매출 기준입니다. 저장된 품목별 금액을 센터별 납품 수량에 따라 나눠 계산합니다. ${missing?'센터를 확인할 수 없는 실적은 센터 미지정에 포함됩니다.':''}</div>`;
 }
 function combine(list){
   const result={days:new Map(),products:new Map()};
   for(const row of list){
     for(const field of ['days','products']){
       for(const [key,r] of row[field]){
         const map=result[field];
         if(!map.has(key)) map.set(key,{...r});
         else {
           const sum=map.get(key);
           sum.qty+=r.qty;
           sum.sales+=r.sales;
           sum.profit+=r.profit;
         }
       }
     }
   }
   return result;
 }
 function line(name,r){
   return `<div class="cs-entry"><span>${escapeHtml(name)}</span><span>${formatNum(r.qty)}개</span><b>${money(r.sales)}</b></div>`;
 }
 function cards(r,contentsOnly=false){
   const card=(name,value)=>`<div class="cs-glass"><span>${name}</span><strong>${value}</strong></div>`;
   const badge=`<em>${basis()}</em>`;
   const content=`
     ${card('예상 매출 '+badge,money(r.sales))}${card('예상 수익 '+badge,money(r.profit))}
     ${card('수익률',margin(r))}${card('납품 수량',formatNum(r.qty)+'개')}
   `;
   return contentsOnly ? content : `<div class="cs-stats">${content}</div>`;
 }
 function figures(r){
   const loss=r.profit<0?'cs-loss':'';
   return `<span>${formatNum(r.qty)}개</span><b>${money(r.sales)}</b>
     <span class="${loss}">${money(r.profit)}</span><span class="${loss}">${margin(r)}</span>`;
 }
 function showCenter(row){
   const dialog=document.createElement('dialog');
   dialog.id='cs-modal';
   dialog.setAttribute('aria-labelledby','cs-title');
   const info=row.center && findLogisticsInfoByCenter(row.center);
   const contacts=info ? ['점포명(고객명)','주소','전화번호1','전화번호2','E-mail','비고']
     .filter(key=>info[key] && info[key]!==row.center).map(key=>`<span><b>${key}</b> ${escapeHtml(info[key])}</span>`).join('') : '';
   dialog.innerHTML=`<div class="cs-heading">
     <div><strong id="cs-title">${escapeHtml(label(row))} · 매출 상세</strong>
       <div class="cs-meta">${escapeHtml(period)} · 납품 ${row.days.size}일 · 기간 매출 비중 ${percent(ratio(row.sales,periodSales))}</div>
     </div>
     <button type="button" id="cs-close" autofocus>닫기</button>
   </div>
   ${contacts?`<div class="cs-contacts">${contacts}</div>`:''}
   ${cards(row)}
   <div class="cs-switch" data-sales-view role="group" aria-label="센터 매출 상세 기준">
     <button type="button">품목별 매출</button><button type="button">납품일별 매출</button>
   </div>
   <div class="cs-scroll" id="cs-breakdown"></div>`;
   report.append(dialog);
   const buttons=dialog.querySelectorAll('[data-sales-view] button');
   const breakdown=by('breakdown');
   function showBreakdown(daily){
     buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(!!i===daily)));
     const data=daily ? days(row) : products(row).map(p=>[p.name,p]);
     breakdown.innerHTML=`<div class="cs-line cs-head"><span>${daily?'납품일':'상품명 · SKU'}</span><span>납품 수량</span><span>예상 매출</span><span>예상 수익</span><span>수익률</span></div>
       ${data.map(([name,r])=>`<div class="cs-line"><span>${escapeHtml(name)}${r.sku?`<small>SKU ${escapeHtml(r.sku)}</small>`:''}</span>${figures(r)}</div>`).join('')}`;
     breakdown.scrollTop=0;
   }
   buttons.forEach((b,i)=>b.onclick=()=>showBreakdown(!!i));
   showBreakdown(false);
   by('close').onclick=()=>dialog.close();
   dialog.onclose=()=>dialog.remove();
   dialog.onclick=e=>{
     if(e.target!==dialog) return;
     const box=dialog.getBoundingClientRect();
     if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) dialog.close();
   };
   dialog.showModal();
 }
 year.onchange=month.onchange=()=>{range=year.value||month.value?'':'all';update()};
 search.oninput=render;
 modes.forEach((b,i)=>b.onclick=()=>{vat=!!i;update()});
 by('reset').onclick=()=>{search.value='';range='all';vat=false;update()};
 report.onclick=e=>{
   const b=e.target.closest('[data-rank]');
   if(b) showCenter(visible[b.dataset.rank]);
 };
 async function download(){
   if(!visible.length) return showToast('다운로드할 매출 내역이 없습니다.');
   try {
     const wb=XLSX.utils.book_new(), total=totals(visible);
     const tax=basis();
     function sheet(title,headers,data,widths){
       const ws=XLSX.utils.aoa_to_sheet([[period,tax,search.value.trim()],headers,...data]);
       ws['!cols']=widths.map(wch=>({wch}));
       XLSX.utils.book_append_sheet(wb,ws,title);
     }
     const metrics=['납품 수량','예상 매출(원)','예상 수익(원)'];
     const values=r=>[r.qty,r.sales,r.profit];
     const summary=r=>[...values(r),percent(ratio(r.sales,periodSales)),margin(r)];
     sheet('센터별 매출',['물류센터',...metrics,'기간 매출 비중','수익률'],
       [...visible.map(r=>[label(r),...summary(r)]),['합계',...summary(total)]],[24,16,19,19,18,14]);
     sheet('품목별 매출',['물류센터','SKU','상품명',...metrics],
       visible.flatMap(r=>products(r).map(p=>[label(r),p.sku,p.name,...values(p)])),[24,18,50,16,19,19]);
     sheet('납품일별 매출',['물류센터','납품일',...metrics],
       visible.flatMap(r=>days(r).map(([d,v])=>[label(r),d,...values(v)])),[24,16,16,19,19]);
     await saveWorkbookFile(wb,`쿠팡_센터별매출_${period}_${tax}.xlsx`,'센터별 매출 엑셀 저장 완료');
   } catch(e){showToast('매출 엑셀 저장 실패 · '+e.message)}
 }
 return {refresh,download};
})();
