const centerSales = (() => {
 const by = id => document.getElementById('cs-'+id);
 const year=by('year'), month=by('month'), search=by('search'), report=by('report');
 const modes=document.querySelectorAll('[data-sales-vat] button');
 let vat=false, selected, rows=[], visible=[], period='', periodSales=0;
 const label = r => r.center || '센터 미지정';
 const ratio = (n,total) => total ? n/total : 0;
 const percent = n => (n*100).toFixed(1)+'%';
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
   const records=dateLedgerRecords.filter(r=>r?.date && (!year.value||r.date.startsWith(year.value))&&(!month.value||r.date.slice(5,7)===month.value));
   period=year.selectedOptions[0].text+' '+month.selectedOptions[0].text;
   modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(vat))));
   rows=aggregateCenterSales(records,vat);
   periodSales=totals(rows).sales;
   render();
 }
 function render(){
   const term=search.value.trim().toLowerCase();
   visible=rows.filter(r=>label(r).toLowerCase().includes(term));
   if(!visible.length){
     const message=!dateLedgerRecords.length ? '사이드바의 실적 일괄에서 발주 파일을 불러오거나 납품 실적을 저장해 주세요.' :
       rows.length ? '물류센터 이름을 다시 확인해 주세요.' : '다른 납품 연도나 월을 선택해 주세요.';
     report.innerHTML=`<div class="cs-empty cs-glass"><strong>조회된 매출 내역이 없습니다</strong>${message}</div>`;
     return;
   }
   const total=totals(visible);
   const missing=visible.some(r=>!r.center);
   const card=(name,value)=>`<div class="cs-glass"><span>${name}</span><strong>${value}</strong></div>`;
   report.innerHTML=`<div class="cs-stats">
     ${card('예상 매출',money(total.sales))}${card('예상 수익',money(total.profit))}
     ${card('수익률',total.sales ? percent(total.profit/total.sales) : '—')}${card('납품 수량',formatNum(total.qty)+'개')}
   </div>
   <div class="cs-layout">
     <section class="cs-glass">
       <div class="cs-heading"><strong>센터별 매출 순위</strong><span>${visible.length-Number(missing)}개 센터 · 매출순</span></div>
       <div class="cs-scroll">
         <div class="cs-line cs-head"><span>물류센터</span><span>기간 매출 비중</span><span>납품 수량</span><span>예상 매출</span><span>예상 수익</span></div>
         ${visible.map((r,i)=>{
           const share=ratio(r.sales,periodSales);
           return `<button type="button" class="cs-line" data-rank="${i}">
             <span><small>${i+1}</small>${escapeHtml(label(r))}</span>
             <span><i><i style="width:${Math.max(0,Math.min(100,100*share))}%"></i></i>${percent(share)}</span>
             <span>${formatNum(r.qty)}개</span><b>${money(r.sales)}</b>
             <span class="${r.profit<0?'cs-loss':''}">${money(r.profit)}</span></button>`;
         }).join('')}
       </div>
     </section>
     <section class="cs-glass" id="cs-detail" aria-live="polite"></section>
   </div>
   <div class="cs-note">매출 비중은 조회 기간 전체 매출 기준입니다. 저장된 품목별 금액을 센터별 납품 수량에 따라 나눠 계산합니다. ${missing?'센터를 확인할 수 없는 실적은 센터 미지정에 포함됩니다.':''}</div>`;
   select(visible.find(r=>r.center===selected) || visible[0]);
 }
 function select(row){
   selected=row.center;
   for(const b of report.querySelectorAll('[data-rank]')) b.setAttribute('aria-pressed',String(visible[b.dataset.rank]===row));
   const line=(name,r)=>`<div class="cs-entry"><span>${escapeHtml(name)}</span><span>${formatNum(r.qty)}개</span><b>${money(r.sales)}</b></div>`;
   by('detail').innerHTML=`<div class="cs-heading"><strong>${escapeHtml(label(row))}</strong><span>납품 ${row.days.size}일</span></div>
     <div class="cs-focus">${money(row.sales)} <span>수익률 ${row.sales ? percent(row.profit/row.sales) : '—'}</span></div>
     <strong>품목별 매출</strong><div class="cs-items">${products(row).map(p=>line(p.name,p)).join('')}</div>
     <strong>납품일별 매출</strong><div class="cs-items">${days(row).map(([date,r])=>line(date,r)).join('')}</div>`;
 }
 year.onchange=month.onchange=update;
 search.oninput=render;
 modes.forEach((b,i)=>b.onclick=()=>{vat=!!i;update()});
 by('reset').onclick=()=>{search.value=year.value=month.value='';vat=false;selected=undefined;update()};
 report.onclick=e=>{
   const b=e.target.closest('[data-rank]');
   if(b) select(visible[b.dataset.rank]);
 };
 async function download(){
   if(!visible.length) return showToast('다운로드할 매출 내역이 없습니다.');
   try {
     const wb=XLSX.utils.book_new(), total=totals(visible);
     const basis=vat?'VAT 포함':'VAT 별도';
     function sheet(title,headers,data,widths){
       const ws=XLSX.utils.aoa_to_sheet([[period,basis,search.value.trim()],headers,...data]);
       ws['!cols']=widths.map(wch=>({wch}));
       XLSX.utils.book_append_sheet(wb,ws,title);
     }
     const metrics=['납품 수량','예상 매출(원)','예상 수익(원)'];
     const values=r=>[r.qty,r.sales,r.profit];
     const summary=r=>[...values(r),percent(ratio(r.sales,periodSales)),r.sales?percent(r.profit/r.sales):'—'];
     sheet('센터별 매출',['물류센터',...metrics,'기간 매출 비중','수익률'],
       [...visible.map(r=>[label(r),...summary(r)]),['합계',...summary(total)]],[24,16,19,19,18,14]);
     sheet('품목별 매출',['물류센터','SKU','상품명',...metrics],
       visible.flatMap(r=>products(r).map(p=>[label(r),p.sku,p.name,...values(p)])),[24,18,50,16,19,19]);
     sheet('납품일별 매출',['물류센터','납품일',...metrics],
       visible.flatMap(r=>days(r).map(([d,v])=>[label(r),d,...values(v)])),[24,16,16,19,19]);
     await saveWorkbookFile(wb,`쿠팡_센터별매출_${period}_${basis}.xlsx`,'센터별 매출 엑셀 저장 완료');
   } catch(e){showToast('매출 엑셀 저장 실패 · '+e.message)}
 }
 return {refresh,download};
})();
