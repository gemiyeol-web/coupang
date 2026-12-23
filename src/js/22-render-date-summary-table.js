function renderDateSummaryTable(tableId, rawRecords, showManageCol) {
 const tbody = document.querySelector(`#${tableId} tbody`);
 if (!tbody) return;
 tbody.innerHTML = '';
 clearPopupRegistryByScope('date');
 const vatMode = getVatDisplayMode();
 const thProfitEl = document.getElementById('thDateProfit');
 if (thProfitEl) {
  thProfitEl.textContent = vatMode === 'vat'
  ? '예상 수익 (VAT포함 기준 · 수익률)'
  : '예상 수익 (VAT별도/수익률)';
 }
 const filtered = filterDateRecords(rawRecords);
 renderDateSummaryDashboard(filtered, vatMode);
 const colSpan = showManageCol ? 10 : 9;
 if (filtered.length === 0) {
  tbody.innerHTML = `
  <tr>
   <td colspan="${colSpan}" style="text-align:center; padding:26px; color:var(--muted);">
   표시할 연/월/일별 납품 실적 데이터가 없습니다. [자동 변환기 실행] 또는 [📂 발주 LIST 여러 파일 일괄 등록]을 통해 집계해 주세요.
   </td>
  </tr>
  `;
  return;
 }
 const groupMode = document.getElementById('tabGroupMode').value;
 const showMonthSub = document.getElementById('tabChkMonthSub').checked;
 const showYearSub = document.getElementById('tabChkYearSub').checked;
 const yearsMap = {};
 const grandTotal = createEmptyAccum();
 grandTotal.items = [];
 filtered.forEach(rec => {
  const y = rec.date.slice(0, 4);
  const m = rec.date.slice(5, 7);
  const d = rec.date;
  if (!yearsMap[y]) yearsMap[y] = { accum: createEmptyAccum(), months: {}, items: [] };
  if (!yearsMap[y].months[m]) yearsMap[y].months[m] = { accum: createEmptyAccum(), days: {}, items: [] };
  if (!yearsMap[y].months[m].days[d]) yearsMap[y].months[m].days[d] = { accum: createEmptyAccum(), items: [] };
  addRecordToAccum(yearsMap[y].accum, rec);
  addRecordToAccum(yearsMap[y].months[m].accum, rec);
  addRecordToAccum(yearsMap[y].months[m].days[d].accum, rec);
  addRecordToAccum(grandTotal, rec);
  yearsMap[y].items.push(rec);
  yearsMap[y].months[m].items.push(rec);
  yearsMap[y].months[m].days[d].items.push(rec);
  grandTotal.items.push(rec);
 });
 const formatMargin = (profit, rev) => rev > 0 ? ((profit / rev) * 100).toFixed(1) + '%' : '0.0%';
 Object.keys(yearsMap).sort().forEach(y => {
  const yObj = yearsMap[y];
  Object.keys(yObj.months).sort().forEach(m => {
  const mObj = yObj.months[m];
  Object.keys(mObj.days).sort().forEach(d => {
   const dObj = mObj.days[d];
   if (groupMode === 'detail_with_subtotals' || groupMode === 'daily_only') {
   dObj.items.forEach(rec => {
    const revSupply = Number(rec.revenue || 0);
    const revVat = rec.revenueVat !== undefined ? Number(rec.revenueVat) : Math.round(revSupply * 1.1);
    const profitSupply = Number(rec.profit || 0);
    const profitVat = rec.profitVat !== undefined ? Number(rec.profitVat) : Math.round(profitSupply * 1.1);
    const shownProfit = vatMode === 'vat' ? profitVat : profitSupply;
    let popCellHtml = `<span style="color:var(--muted); font-size:12px;">${escapeHtml(rec.label || '직접입력')}</span>`;
    if (rec.itemsSummary && rec.itemsSummary.length > 0) {
    const dailyCenterDeductMap = {};
    const dailyCenterSalesVatMap = {};
    rec.itemsSummary.forEach(s => {
     const sRevSupply = Number(s.rev || 0);
     const sRevVat = s.revVat !== undefined ? Number(s.revVat) : Math.round(sRevSupply * 1.1);
     const sUnitPrice = resolveItemUnitPrice(s.skuId, s.name, s.unitPrice, s.qty, sRevVat);
     if (s.byCenter && typeof s.byCenter === 'object') {
     Object.entries(s.byCenter).forEach(([cName, cQty]) => {
      const qVal = Number(cQty || 0);
      dailyCenterDeductMap[cName] = (dailyCenterDeductMap[cName] || 0) + calcProductStockDeductQty(s.skuId, s.name, qVal);
      dailyCenterSalesVatMap[cName] = (dailyCenterSalesVatMap[cName] || 0) + Math.round(qVal * sUnitPrice);
     });
     }
    });
    const centerBadges = (rec.centersSummary || []).map(c => {
     const cDeduct = c.stockDeductQty !== undefined ? Number(c.stockDeductQty) : (dailyCenterDeductMap[c.center] !== undefined ? dailyCenterDeductMap[c.center] : Number(c.qty || 0));
     return `${escapeHtml(c.center)}(납품 ${formatNum(c.qty)}개 / 재고차감 ${formatNum(cDeduct)}개 / ${c.boxes}박스)`;
    }).join(', ');
    const skuRowsHtml = rec.itemsSummary.map((s, idx) => {
     const sRevSupply = Number(s.rev || 0);
     const sRevVat = s.revVat !== undefined ? Number(s.revVat) : Math.round(sRevSupply * 1.1);
     const sUnitPrice = resolveItemUnitPrice(s.skuId, s.name, s.unitPrice, s.qty, sRevVat);
     const sSalesVat = sUnitPrice > 0 ? Math.round(Number(s.qty || 0) * sUnitPrice) : sRevVat;
     const sProfSupply = Number(s.profit || 0);
     const sProfVat = s.profitVat !== undefined ? Number(s.profitVat) : Math.round(sProfSupply * 1.1);
     const sProfShown = vatMode === 'vat' ? sProfVat : sProfSupply;
     const sDeductQty = s.stockDeductQty !== undefined ? Number(s.stockDeductQty) : calcProductStockDeductQty(s.skuId, s.name, s.qty);
     return `
     <tr>
      <td>${idx + 1}</td>
      <td><b>${escapeHtml(s.name)}</b></td>
      <td class="num"><b>${formatNum(s.qty)}개</b></td>
      <td class="num"><b style="color:var(--primary);">${formatNum(sDeductQty)}개</b></td>
      <td class="num">${formatNum(sUnitPrice)}원</td>
      <td class="num"><b>${formatNum(sSalesVat)}원</b></td>
      <td class="num"><b style="color:var(--accent);">${formatNum(s.boxes)}박스</b></td>
      <td class="num">${formatNum(sRevSupply)}원</td>
      <td class="num"><b style="color:var(--success);">${formatNum(sProfShown)}원</b></td>
     </tr>
     `;
    }).join('');
    const popHtml = `
     <div style="padding:11px 16px; background:#f8fafc; border-bottom:1px solid #e2e8f0; font-size:13px; line-height:1.5; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
     <div style="flex:1; min-width:240px;"><b>🚚 납품 물류센터(${rec.centerCount || 0}곳):</b> ${centerBadges || '-'}</div>
     <div style="display:flex; gap:6px; flex-wrap:wrap;">
      <button type="button" class="btn-primary btn-sm" onclick="loadDateRecordToConverter('${rec.date}')">이 날짜 자동 변환기로 불러오기</button>
     </div>
     </div>
     <table class="popup-table">
     <thead>
      <tr>
      <th>No.</th>
      <th>상품명</th>
      <th class="num">납품수량(반영수량)</th>
      <th class="num">실제 재고차감 수량</th>
      <th class="num">납품가(VAT포함)</th>
      <th class="num">매출(VAT포함)</th>
      <th class="num">박스수</th>
      <th class="num">매출(공급가)</th>
      <th class="num">예상수익(${vatMode === 'vat' ? 'VAT포함' : 'VAT별도'})</th>
      </tr>
     </thead>
     <tbody>${skuRowsHtml}</tbody>
     </table>
    `;
    const dailyExcelSkus = rec.itemsSummary.map((s, idx) => {
     const sRevSupply = Number(s.rev || 0);
     const sRevVat = s.revVat !== undefined ? Number(s.revVat) : Math.round(sRevSupply * 1.1);
     const sUnitPrice = resolveItemUnitPrice(s.skuId, s.name, s.unitPrice, s.qty, sRevVat);
     const sSalesVat = sUnitPrice > 0 ? Math.round(Number(s.qty || 0) * sUnitPrice) : sRevVat;
     const sProfSupply = Number(s.profit || 0);
     const sProfVat = s.profitVat !== undefined ? Number(s.profitVat) : Math.round(sProfSupply * 1.1);
     const sDeductQty = s.stockDeductQty !== undefined ? Number(s.stockDeductQty) : calcProductStockDeductQty(s.skuId, s.name, s.qty);
     return {
     '납품일자': rec.date,
     'No': idx + 1,
     'SKU ID': s.skuId || '-',
     '상품명': s.name,
     '납품수량(개)': Number(s.qty || 0),
     '실제 재고차감 수량(개)': sDeductQty,
     '납품가(VAT포함)': sUnitPrice,
     '매출(VAT포함)': sSalesVat,
     '박스수(박스)': Number(s.boxes || 0),
     '매출(공급가)': sRevSupply,
     '예상수익(VAT별도)': sProfSupply,
     '예상수익(VAT포함)': sProfVat
     };
    });
    const dailyExcelCenters = (rec.centersSummary || []).map((c, idx) => {
     const cQty = Number(c.qty || 0);
     const cDeduct = c.stockDeductQty !== undefined ? Number(c.stockDeductQty) : (dailyCenterDeductMap[c.center] !== undefined ? dailyCenterDeductMap[c.center] : cQty);
     const cSalesVat = dailyCenterSalesVatMap[c.center] !== undefined ? dailyCenterSalesVatMap[c.center] : 0;
     const cAvgPrice = cQty > 0 && cSalesVat > 0 ? Math.round(cSalesVat / cQty) : 0;
     return {
     '납품일자': rec.date,
     'No': idx + 1,
     '물류센터': c.center,
     '납품수량(개)': cQty,
     '실제 재고차감 수량(개)': cDeduct,
     '납품가(VAT포함)': cAvgPrice,
     '매출(VAT포함)': cSalesVat,
     '출고박스(박스)': Number(c.boxes || 0)
     };
    });
    const popKey = registerPopupData(
     `📅 [${rec.date}] 일자별 품목·센터 상세 내역 (SKU ${rec.skuCount}종 / 센터 ${rec.centerCount}곳 / 발주 ${formatNum(rec.orderCount)}건)`,
     popHtml,
     {
     fileName: `쿠팡_${rec.date}_품목및센터상세.xlsx`,
     sheets: [
      { name: '품목별_상세내역', rows: dailyExcelSkus, cols: [{ wch: 13 }, { wch: 6 }, { wch: 14 }, { wch: 42 }, { wch: 14 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 16 }] },
      { name: '물류센터별_내역', rows: dailyExcelCenters, cols: [{ wch: 13 }, { wch: 6 }, { wch: 16 }, { wch: 15 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 15 }] }
     ]
     },
     'date'
    );
    popCellHtml = `
     <div class="pop-trigger-wrap"
      onclick="showHoverPopup(event, \'${popKey}\', true)">
     <span class="pop-badge purple">${rec.skuCount}종·${rec.centerCount}센터</span>
     <span class="pop-preview-text">발주 ${formatNum(rec.orderCount)}건</span>
     </div>
    `;
    }
    const tr = document.createElement('tr');
    tr.innerHTML = `
    <td><b>${y}년</b></td>
    <td><b>${Number(m)}월</b></td>
    <td>
     <span class="clickable-date-link" onclick="loadDateRecordToConverter('${rec.date}')" title="클릭하면 [${rec.date}] 납품자료를 자동 변환기 실행 탭에 다시 표시합니다">
     📅 ${rec.date} ↗
     </span>
    </td>
    <td class="hover-pop-cell">${popCellHtml}</td>
    <td class="num"><b>${formatNum(rec.confirmedQty)}개</b></td>
    <td class="num"><b>${formatNum(rec.mappedQty)}개</b> <span style="font-size:11.5px; color:var(--accent);">(${formatNum(rec.totalBoxes)}박스)</span></td>
    <td class="num"><b>${formatNum(revSupply)}원</b></td>
    <td class="num" style="color:var(--muted);">${formatNum(revVat)}원</td>
    <td class="num"><b style="color:var(--success);">${formatNum(shownProfit)}원</b> <span style="font-size:11.5px; color:var(--muted);">(${formatMargin(profitSupply, revSupply)})</span></td>
    ${showManageCol ? `<td>
     <div style="display:flex; gap:5px;">
     <button class="btn-outline btn-sm" style="padding:4px 8px; font-size:11.5px;" onclick="loadDateRecordToConverter('${rec.date}')" title="자동 변환기 실행 탭에 이 날짜 자료를 불러옵니다">불러오기</button>
     <button class="btn-danger" onclick="deleteDateRecord('${rec.date}')">삭제</button>
     </div>
    </td>` : ''}
    `;
    tbody.appendChild(tr);
   });
   }
  });
  if ((groupMode === 'detail_with_subtotals' && showMonthSub) || groupMode === 'monthly_only') {
   const ma = mObj.accum;
   const maProfit = vatMode === 'vat' ? ma.profitVat : ma.profit;
   const monthPop = buildAggregatedDateRecordPopup(
   `📆 [${y}년 ${Number(m)}월 월별 소계] 품목·센터 누적 상세 내역 (총 ${ma.daysCount}일 / 발주 ${formatNum(ma.orderCount)}건)`,
   `${y}년 ${Number(m)}월 소계`,
   mObj.items,
   vatMode
   );
   const monthPopHtml = monthPop ? `
   <div class="pop-trigger-wrap"
    onclick="showHoverPopup(event, \'${monthPop.popKey}\', true)">
    <span class="pop-badge purple">${monthPop.skusCount}종·${monthPop.centersCount}센터</span>
    <span class="pop-preview-text">총 ${ma.daysCount}일 / 발주 ${formatNum(ma.orderCount)}건</span>
   </div>
   ` : `<span style="font-size:12px; color:var(--muted);">총 ${ma.daysCount}일 납품 (발주 ${formatNum(ma.orderCount)}건)</span>`;
   const trMonth = document.createElement('tr');
   trMonth.className = 'subtotal-month';
   trMonth.innerHTML = `
   <td>${y}년</td>
   <td>${Number(m)}월</td>
   <td>📆 [월별 소계] ${y}년 ${Number(m)}월</td>
   <td class="hover-pop-cell">${monthPopHtml}</td>
   <td class="num">${formatNum(ma.confirmedQty)}개</td>
   <td class="num">${formatNum(ma.mappedQty)}개 (${formatNum(ma.totalBoxes)}박스)</td>
   <td class="num">${formatNum(ma.revenue)}원</td>
   <td class="num">${formatNum(ma.revenueVat)}원</td>
   <td class="num">${formatNum(maProfit)}원 (${formatMargin(ma.profit, ma.revenue)})</td>
   ${showManageCol ? `<td>-</td>` : ''}
   `;
   tbody.appendChild(trMonth);
  }
  });
  if ((groupMode === 'detail_with_subtotals' && showYearSub) || groupMode === 'monthly_only' || groupMode === 'yearly_only') {
  const ya = yObj.accum;
  const yaProfit = vatMode === 'vat' ? ya.profitVat : ya.profit;
  const yearPop = buildAggregatedDateRecordPopup(
   `📊 [${y}년 연도별 소계] 품목·센터 누적 상세 내역 (총 ${ya.daysCount}일 / 발주 ${formatNum(ya.orderCount)}건)`,
   `${y}년 연간 소계`,
   yObj.items,
   vatMode
  );
  const yearPopHtml = yearPop ? `
   <div class="pop-trigger-wrap"
    onclick="showHoverPopup(event, \'${yearPop.popKey}\', true)">
   <span class="pop-badge purple">${yearPop.skusCount}종·${yearPop.centersCount}센터</span>
   <span class="pop-preview-text">총 ${Object.keys(yObj.months).length}개월·${ya.daysCount}일 / 발주 ${formatNum(ya.orderCount)}건</span>
   </div>
  ` : `<span style="font-size:12px; color:var(--muted);">총 ${Object.keys(yObj.months).length}개월 / ${ya.daysCount}일 (발주 ${formatNum(ya.orderCount)}건)</span>`;
  const trYear = document.createElement('tr');
  trYear.className = 'subtotal-year';
  trYear.innerHTML = `
   <td>${y}년</td>
   <td>전체</td>
   <td>📊 [연도별 소계] ${y}년 연간 합계</td>
   <td class="hover-pop-cell">${yearPopHtml}</td>
   <td class="num">${formatNum(ya.confirmedQty)}개</td>
   <td class="num">${formatNum(ya.mappedQty)}개 (${formatNum(ya.totalBoxes)}박스)</td>
   <td class="num">${formatNum(ya.revenue)}원</td>
   <td class="num">${formatNum(ya.revenueVat)}원</td>
   <td class="num">${formatNum(yaProfit)}원 (${formatMargin(ya.profit, ya.revenue)})</td>
   ${showManageCol ? `<td>-</td>` : ''}
  `;
  tbody.appendChild(trYear);
  }
 });
 const grandProfit = vatMode === 'vat' ? grandTotal.profitVat : grandTotal.profit;
 const grandPop = buildAggregatedDateRecordPopup(
  `🏆 [전체 총계] 품목·센터 누적 상세 내역 (총 ${grandTotal.daysCount}일 / 발주 ${formatNum(grandTotal.orderCount)}건)`,
  `전체 총계`,
  grandTotal.items,
  vatMode
 );
 const grandPopHtml = grandPop ? `
  <div class="pop-trigger-wrap"
   onclick="showHoverPopup(event, \'${grandPop.popKey}\', true)">
  <span class="pop-badge purple">${grandPop.skusCount}종·${grandPop.centersCount}센터</span>
  <span class="pop-preview-text">총 ${grandTotal.daysCount}일 / 발주 ${formatNum(grandTotal.orderCount)}건</span>
  </div>
 ` : `<span style="font-size:12px; color:var(--muted);">총 ${grandTotal.daysCount}일 납품 합계 (발주 ${formatNum(grandTotal.orderCount)}건)</span>`;
 const trGrand = document.createElement('tr');
 trGrand.className = 'grand-total-row';
 trGrand.innerHTML = `
  <td>총계</td>
  <td>전체</td>
  <td>🏆 [전체 총계 (Grand Total)]</td>
  <td class="hover-pop-cell">${grandPopHtml}</td>
  <td class="num">${formatNum(grandTotal.confirmedQty)}개</td>
  <td class="num">${formatNum(grandTotal.mappedQty)}개 (${formatNum(grandTotal.totalBoxes)}박스)</td>
  <td class="num">${formatNum(grandTotal.revenue)}원</td>
  <td class="num">${formatNum(grandTotal.revenueVat)}원</td>
  <td class="num">${formatNum(grandProfit)}원 (${formatMargin(grandTotal.profit, grandTotal.revenue)})</td>
  ${showManageCol ? `<td>-</td>` : ''}
 `;
 tbody.appendChild(trGrand);
 }
 