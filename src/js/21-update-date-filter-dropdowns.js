function updateDateFilterDropdowns() {
 const years = new Set();
 dateLedgerRecords.forEach(r => {
  if (r.date && r.date.length >= 4) years.add(r.date.slice(0, 4));
 });
 currentRunDateRecords.forEach(r => {
  if (r.date && r.date.length >= 4) years.add(r.date.slice(0, 4));
 });
 const sortedYears = Array.from(years).sort().reverse();
 const sel = document.getElementById('tabYearFilter');
 if (sel) {
  const curVal = sel.value || 'ALL';
  sel.innerHTML = `<option value="ALL">전체 연도</option>` +
  sortedYears.map(y => `<option value="${y}">${y}년</option>`).join('');
  if (sortedYears.includes(curVal)) sel.value = curVal;
 }
 const badge = document.getElementById('dateRecordCountBadge');
 if (badge) badge.textContent = dateLedgerRecords.length;
 }
 function onManualDateFilterChange() {
 document.querySelectorAll('#dateSummaryTab .date-quick-btn').forEach(btn => {
  btn.classList.remove('active');
  btn.setAttribute('aria-pressed', 'false');
 });
 renderAllDateTables();
 }
 function resetDateFilters() {
 document.getElementById('tabYearFilter').value = 'ALL';
 document.getElementById('tabMonthFilter').value = 'ALL';
 document.getElementById('tabStartDate').value = '';
 document.getElementById('tabEndDate').value = '';
 document.querySelectorAll('#dateSummaryTab .date-quick-btn').forEach(btn => {
  const active = btn.dataset.range === 'all';
  btn.classList.toggle('active', active);
  btn.setAttribute('aria-pressed', String(active));
 });
 renderAllDateTables();
 }
 function deliveryPeriod(range) {
 const today = new Date();
 let start;
 let end = today;
 if (range === 'thisMonth') start = new Date(today.getFullYear(), today.getMonth(), 1);
 else if (range === 'lastMonth') {
  start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  end = new Date(today.getFullYear(), today.getMonth(), 0);
 } else if (range === 'thisYear') start = new Date(today.getFullYear(), 0, 1);
 else return;
 return {start,end};
 }
 function setDateQuickRange(range) {
 const startInput = document.getElementById('tabStartDate');
 const endInput = document.getElementById('tabEndDate');
 document.getElementById('tabYearFilter').value = 'ALL';
 document.getElementById('tabMonthFilter').value = 'ALL';
 if (range === 'all') {
  resetDateFilters();
  return;
 }
 const {start,end} = deliveryPeriod(range);
 startInput.value = formatLocalDateYmd(start);
 endInput.value = formatLocalDateYmd(end);
 document.querySelectorAll('#dateSummaryTab .date-quick-btn').forEach(btn => {
  const active = btn.dataset.range === range;
  btn.classList.toggle('active', active);
  btn.setAttribute('aria-pressed', String(active));
 });
 renderAllDateTables();
 }
 function filterDateRecords(records) {
 const yearVal = document.getElementById('tabYearFilter').value || 'ALL';
 const monthVal = document.getElementById('tabMonthFilter').value || 'ALL';
 const startVal = document.getElementById('tabStartDate').value || '';
 const endVal = document.getElementById('tabEndDate').value || '';
 return records.map(normalizeDateRecord).filter(r => {
  if (!r.date) return false;
  const y = r.date.slice(0, 4);
  const m = r.date.slice(5, 7);
  if (yearVal !== 'ALL' && y !== yearVal) return false;
  if (monthVal !== 'ALL' && m !== monthVal) return false;
  if (startVal && r.date < startVal) return false;
  if (endVal && r.date > endVal) return false;
  return true;
 }).sort((a, b) => a.date.localeCompare(b.date));
 }
 function renderRecentDeliveries(){
  const panel=document.getElementById('cp-recent');
  if(!panel||document.getElementById('dropList').hidden||!document.getElementById('converterTab').classList.contains('active'))return;
  const dates=dateLedgerRecords.filter(r=>/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(r.date)).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4);
  if(!dates.length){
   panel.innerHTML='<h3>발주서 변환 순서</h3>'+[
    ['발주 리스트 불러오기','쿠팡에서 받은 PO_SKU_LIST 파일을 선택하세요.'],
    ['상품과 재고 확인','자동 매핑 후 재고가 부족한 상품을 확인하세요.'],
    ['출고 박스 확인','센터별 박스 수를 조정하고 납품자료를 내려받으세요.']
   ].map(([title,desc],i)=>'<div class="cp-step"><b>0'+(i+1)+'</b><div><strong>'+title+'</strong><p>'+desc+'</p></div></div>').join('');
   return;
  }
  const peak=Math.max(1,...dates.map(r=>Number(r.mappedQty)||0));
  panel.innerHTML='<div class="cp-recent-head"><h3>최근 납품 실적</h3><button type="button" onclick="switchTab(&quot;dateSummaryTab&quot;)">전체 보기 ›</button></div>'+
   '<div class="cp-recent-cols"><span>납품일</span><span>센터</span><span>납품 수량</span><span>출고 박스</span></div>';
  for(const r of dates){
   const row=document.createElement('button');
   row.type='button';
   row.className='cp-recent-row';
   row.onclick=()=>loadDateRecordToConverter(r.date);
   const qty=Number(r.mappedQty)||0;
   row.innerHTML='<strong>'+r.date+'</strong><span>'+formatNum(r.centerCount??r.centersSummary?.length??0)+'곳</span><span><i style="width:'+Math.max(0,qty/peak*100)+'%"></i><b>'+formatNum(qty)+'개</b></span><span>'+formatNum(r.totalBoxes||0)+'박스</span><span aria-hidden="true">›</span>';
   panel.append(row);
  }
 }
 function renderAllDateTables() {
 if(document.getElementById('converterTab')?.classList.contains('active'))return renderRecentDeliveries();
 if (document.getElementById('centerSalesTab')?.classList.contains('active')) return centerSales.refresh();
 if (!document.getElementById('dateSummaryTab')?.classList.contains('active')) return;
 renderDateSummaryTable('tabDateSummaryTable', dateLedgerRecords, true);
 }
 function renderDateSummaryDashboard(records, vatMode) {
 const host = document.getElementById('dateSummaryDashboard');
 if (!host) return;
 const totals = createEmptyAccum();
 const dateSet = new Set();
 records.forEach(rec => {
  addRecordToAccum(totals, rec);
  dateSet.add(rec.date);
 });
 const dates = [...dateSet].sort();
 const rangeLabel = dates.length ? (dates[0] === dates[dates.length - 1] ? dates[0] : dates[0] + ' ~ ' + dates[dates.length - 1]) : '선택 기간 데이터 없음';
 const profit = vatMode === 'vat' ? totals.profitVat : totals.profit;
 const revenue = vatMode === 'vat' ? totals.revenueVat : totals.revenue;
 const basis=vatMode==='vat'?'VAT 포함':'VAT 별도';
 const cards=[
  ['납품 기간',escapeHtml(rangeLabel).replaceAll('-', '‑'),formatNum(dates.length)+'일','range'],
  ['발주 건수',formatNum(totals.orderCount)+'건'],
  ['납품 수량',formatNum(totals.mappedQty)+'개','확정 '+formatNum(totals.confirmedQty)+'개'],
  ['예상 매출',formatNum(revenue)+'원',basis,'sales'],
  ['예상 수익 <em>'+basis+'</em>',formatNum(profit)+'원','수익률 '+(revenue?(profit*100/revenue).toFixed(1)+'%':'—'),'profit']
 ];
 host.innerHTML=cards.map(([name,value,detail,cls=''])=>'<div class="cs-glass '+cls+'"><span>'+name+(detail?' <em>'+detail+'</em>':'')+'</span><strong>'+value+'</strong></div>').join('');
 }
 function createEmptyAccum() {
 return {
  daysCount: 0,
  orderCount: 0,
  confirmedQty: 0,
  mappedQty: 0,
  stockDeductQty: 0,
  totalBoxes: 0,
  revenue: 0,
  revenueVat: 0,
  cost: 0,
  costVat: 0,
  profit: 0,
  profitVat: 0
 };
 }
 function getRecordStockDeductQty(rec) {
 if (!rec) return 0;
 if (rec.stockDeductQty !== undefined && Number(rec.stockDeductQty) > 0) {
  return Number(rec.stockDeductQty);
 }
 if (Array.isArray(rec.itemsSummary) && rec.itemsSummary.length > 0) {
  return rec.itemsSummary.reduce((acc, s) => {
  const sDeduct = s.stockDeductQty !== undefined
   ? Number(s.stockDeductQty)
   : calcProductStockDeductQty(s.skuId, s.name, s.qty);
  return acc + sDeduct;
  }, 0);
 }
 return Number(rec.mappedQty || rec.confirmedQty || 0);
 }
 function addRecordToAccum(acc, rec) {
 const revSupply = Number(rec.revenue || 0);
 const revVat = rec.revenueVat !== undefined ? Number(rec.revenueVat) : Math.round(revSupply * 1.1);
 const costSupply = Number(rec.cost || 0);
 const costVat = rec.costVat !== undefined ? Number(rec.costVat) : Math.round(costSupply * 1.1);
 const profitSupply = Number(rec.profit || 0);
 const profitVat = rec.profitVat !== undefined ? Number(rec.profitVat) : (revVat - costVat);
 const deductQty = getRecordStockDeductQty(rec);
 acc.daysCount += 1;
 acc.orderCount += (rec.orderCount || 0);
 acc.confirmedQty += (rec.confirmedQty || 0);
 acc.mappedQty += (rec.mappedQty || 0);
 acc.stockDeductQty += deductQty;
 acc.totalBoxes += (rec.totalBoxes || 0);
 acc.revenue += revSupply;
 acc.revenueVat += revVat;
 acc.cost += costSupply;
 acc.costVat += costVat;
 acc.profit += profitSupply;
 acc.profitVat += profitVat;
 }
 function buildAggregatedDateRecordPopup(title, periodLabel, recordsList, vatMode) {
 if (!recordsList || !Array.isArray(recordsList) || recordsList.length === 0) return null;
 const skuAgg = new Map();
 const centerAgg = new Map();
 let totalOrderCount = 0;
 recordsList.forEach(rec => {
  totalOrderCount += (rec.orderCount || 0);
  const centerDeductInRec = {};
  const centerSalesVatInRec = {};
  (rec.itemsSummary || []).forEach(s => {
  const sName = String(s.name || '').trim();
  const sSku = String(s.skuId || '').trim();
  const sUnitPrice = resolveItemUnitPrice(sSku, sName, s.unitPrice, s.qty, s.revVat !== undefined ? s.revVat : Math.round(Number(s.rev || 0) * 1.1));
  if (s.byCenter && typeof s.byCenter === 'object') {
   Object.entries(s.byCenter).forEach(([cName, cQty]) => {
   const qVal = Number(cQty || 0);
   centerDeductInRec[cName] = (centerDeductInRec[cName] || 0) + calcProductStockDeductQty(sSku, sName, qVal);
   centerSalesVatInRec[cName] = (centerSalesVatInRec[cName] || 0) + Math.round(qVal * sUnitPrice);
   });
  }
  });
  (rec.centersSummary || []).forEach(c => {
  const cName = String(c.center || '').trim();
  if (!cName) return;
  if (!centerAgg.has(cName)) {
   centerAgg.set(cName, { center: cName, qty: 0, stockDeductQty: 0, salesVat: 0, boxes: 0 });
  }
  const cObj = centerAgg.get(cName);
  const cQty = Number(c.qty || 0);
  const cDeduct = c.stockDeductQty !== undefined
   ? Number(c.stockDeductQty)
   : (centerDeductInRec[cName] !== undefined ? centerDeductInRec[cName] : cQty);
  const cSalesVat = centerSalesVatInRec[cName] !== undefined ? centerSalesVatInRec[cName] : 0;
  cObj.qty += cQty;
  cObj.stockDeductQty += cDeduct;
  cObj.salesVat += cSalesVat;
  cObj.boxes += Number(c.boxes || 0);
  });
  (rec.itemsSummary || []).forEach(s => {
  const sName = String(s.name || '').trim();
  const sSku = String(s.skuId || '').trim();
  const aggKey = sSku ? `${sSku}__${sName}` : sName;
  const sQty = Number(s.qty || 0);
  const sRev = Number(s.rev || 0);
  const sRevVat = s.revVat !== undefined ? Number(s.revVat) : Math.round(sRev * 1.1);
  const sUnitPrice = resolveItemUnitPrice(sSku, sName, s.unitPrice, sQty, sRevVat);
  if (!skuAgg.has(aggKey)) {
   skuAgg.set(aggKey, {
   skuId: sSku,
   name: sName,
   unitPrice: sUnitPrice,
   qty: 0,
   stockDeductQty: 0,
   boxes: 0,
   revSupply: 0,
   revVat: 0,
   costSupply: 0,
   costVat: 0,
   profitSupply: 0,
   profitVat: 0
   });
  }
  const item = skuAgg.get(aggKey);
  if (!item.unitPrice && sUnitPrice > 0) item.unitPrice = sUnitPrice;
  const sDeduct = s.stockDeductQty !== undefined
   ? Number(s.stockDeductQty)
   : calcProductStockDeductQty(sSku, sName, sQty);
  const sCost = Number(s.cost || 0);
  const sCostVat = s.costVat !== undefined ? Number(s.costVat) : Math.round(sCost * 1.1);
  const sProf = Number(s.profit || 0);
  const sProfVat = s.profitVat !== undefined ? Number(s.profitVat) : (sRevVat - sCostVat);
  item.qty += sQty;
  item.stockDeductQty += sDeduct;
  item.boxes += Number(s.boxes || 0);
  item.revSupply += sRev;
  item.revVat += (sUnitPrice > 0 ? Math.round(sQty * sUnitPrice) : sRevVat);
  item.costSupply += sCost;
  item.costVat += sCostVat;
  item.profitSupply += sProf;
  item.profitVat += sProfVat;
  });
 });
 const sortedSkus = Array.from(skuAgg.values()).sort((a, b) => b.qty - a.qty || b.revSupply - a.revSupply);
 const sortedCenters = Array.from(centerAgg.values()).sort((a, b) => b.qty - a.qty);
 if (sortedSkus.length === 0) return null;
 const centerBadges = sortedCenters.map(c => `${escapeHtml(c.center)}(납품 ${formatNum(c.qty)}개 / 재고차감 ${formatNum(c.stockDeductQty)}개 / ${formatNum(c.boxes)}박스)`).join(', ');
 const skuRowsHtml = sortedSkus.map((s, idx) => {
  const unitPrice = resolveItemUnitPrice(s.skuId, s.name, s.unitPrice, s.qty, s.revVat);
  const salesVat = unitPrice > 0 ? Math.round(s.qty * unitPrice) : s.revVat;
  const sProfShown = vatMode === 'vat' ? s.profitVat : s.profitSupply;
  const sRevShown = vatMode === 'vat' ? salesVat : s.revSupply;
  const margin = sRevShown > 0 ? ((sProfShown / sRevShown) * 100).toFixed(1) + '%' : '0.0%';
  return `
  <tr>
   <td>${idx + 1}</td>
   <td>
   <b>${escapeHtml(s.name)}</b>
   ${s.skuId ? `<span style="font-size:11px; color:var(--muted); margin-left:6px;">(SKU: ${escapeHtml(s.skuId)})</span>` : ''}
   </td>
   <td class="num"><b>${formatNum(s.qty)}개</b></td>
   <td class="num"><b style="color:var(--primary);">${formatNum(s.stockDeductQty)}개</b></td>
   <td class="num">${formatNum(unitPrice)}원</td>
   <td class="num"><b>${formatNum(salesVat)}원</b></td>
   <td class="num"><b style="color:var(--accent);">${formatNum(s.boxes)}박스</b></td>
   <td class="num">${formatNum(s.revSupply)}원</td>
   <td class="num"><b style="color:var(--success);">${formatNum(sProfShown)}원</b> <span style="font-size:11px; color:var(--muted);">(${margin})</span></td>
  </tr>
  `;
 }).join('');
 const popHtml = `
  <div style="padding:11px 16px; background:#f8fafc; border-bottom:1px solid #e2e8f0; font-size:13px; line-height:1.5; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
  <div style="flex:1; min-width:260px;">
   <div><b>🚚 [${escapeHtml(periodLabel)}] 납품 물류센터 (${sortedCenters.length}곳 누적):</b> ${centerBadges || '-'}</div>
   <div style="margin-top:4px; font-size:12px; color:var(--muted);">※ 해당 기간 총 ${recordsList.length}일치 납품자료의 품목별 및 센터별 합산 내역입니다. (총 ${sortedSkus.length}종 SKU / 발주 ${formatNum(totalOrderCount)}건)</div>
  </div>
  </div>
  <table class="popup-table">
  <thead>
   <tr>
   <th>No.</th>
   <th>상품명</th>
   <th class="num">누적 납품수량</th>
   <th class="num">실제 재고차감 수량</th>
   <th class="num">납품가(VAT포함)</th>
   <th class="num">매출(VAT포함)</th>
   <th class="num">누적 박스수</th>
   <th class="num">매출(공급가)</th>
   <th class="num">예상수익(${vatMode === 'vat' ? 'VAT포함' : 'VAT별도'})</th>
   </tr>
  </thead>
  <tbody>${skuRowsHtml}</tbody>
  </table>
 `;
 const excelSkuRows = sortedSkus.map((s, idx) => {
  const unitPrice = resolveItemUnitPrice(s.skuId, s.name, s.unitPrice, s.qty, s.revVat);
  const salesVat = unitPrice > 0 ? Math.round(s.qty * unitPrice) : s.revVat;
  const sProfShown = vatMode === 'vat' ? s.profitVat : s.profitSupply;
  const sRevShown = vatMode === 'vat' ? salesVat : s.revSupply;
  const margin = sRevShown > 0 ? Number(((sProfShown / sRevShown) * 100).toFixed(1)) : 0;
  return {
  '기간구분': periodLabel,
  'No': idx + 1,
  'SKU ID': s.skuId || '-',
  '상품명': s.name,
  '누적 납품수량(개)': s.qty,
  '실제 재고차감 수량(개)': s.stockDeductQty,
  '납품가(VAT포함)': unitPrice,
  '매출(VAT포함)': salesVat,
  '누적 박스수(박스)': s.boxes,
  '매출합계(VAT별도)': s.revSupply,
  '예상수익(VAT별도)': s.profitSupply,
  '예상수익(VAT포함)': s.profitVat,
  '수익률(%)': margin
  };
 });
 const excelCenterRows = sortedCenters.map((c, idx) => {
  const avgPrice = c.qty > 0 && c.salesVat > 0 ? Math.round(c.salesVat / c.qty) : 0;
  return {
  '기간구분': periodLabel,
  'No': idx + 1,
  '물류센터': c.center,
  '누적 납품수량(개)': c.qty,
  '실제 재고차감 수량(개)': c.stockDeductQty,
  '납품가(VAT포함)': avgPrice,
  '매출(VAT포함)': c.salesVat || 0,
  '누적 출고박스(박스)': c.boxes
  };
 });
 const popKey = registerPopupData(title, popHtml, {
  fileName: `쿠팡_${sanitizeExcelFileName(periodLabel)}_품목및센터상세_${formatLocalTodayYmd()}.xlsx`,
  sheets: [
  { name: '품목별_누적상세', rows: excelSkuRows, cols: [{ wch: 16 }, { wch: 6 }, { wch: 14 }, { wch: 42 }, { wch: 16 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 14 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 11 }] },
  { name: '물류센터별_누적상세', rows: excelCenterRows, cols: [{ wch: 16 }, { wch: 6 }, { wch: 16 }, { wch: 16 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 16 }] }
  ]
 }, 'date');
 return {
  popKey,
  skusCount: sortedSkus.length,
  centersCount: sortedCenters.length,
  orderCount: totalOrderCount
 };
 }
 