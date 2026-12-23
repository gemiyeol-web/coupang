function resolveItemUnitPrice(skuId, prodName, fallbackUnitPrice = 0, fallbackQty = 0, fallbackRevVat = 0) {
 const fb = Number(fallbackUnitPrice || 0);
 if (fb > 0) return Math.round(fb);
 const mItem = findMasterItem(skuId === '-' ? '' : skuId, prodName);
 if (mItem && Number(mItem.price || 0) > 0) return Math.round(Number(mItem.price));
 const q = Number(fallbackQty || 0);
 const rv = Number(fallbackRevVat || 0);
 if (q > 0 && rv > 0) return Math.round(rv / q);
 return 0;
 }
 function calcSplitComponentPriceAndSales(totalUnitPrice, orderQty, compIdx, totalCompCount) {
 const n = Math.max(1, Number(totalCompCount || 1));
 const uPrice = Math.round(Number(totalUnitPrice || 0));
 const q = Number(orderQty || 0);
 const totalSalesVat = Math.round(q * uPrice);
 if (n <= 1) {
  return { splitUnitPrice: uPrice, splitSalesVat: totalSalesVat };
 }
 const baseUnitPrice = Math.floor(uPrice / n);
 const isLast = (compIdx === n - 1);
 const splitUnitPrice = isLast ? (uPrice - baseUnitPrice * (n - 1)) : baseUnitPrice;
 const splitSalesVat = isLast
  ? (totalSalesVat - Math.round(q * baseUnitPrice) * (n - 1))
  : Math.round(q * splitUnitPrice);
 return { splitUnitPrice, splitSalesVat };
 }
 const CENTER_EXPORT_COLS = [{ wch: 14 }, { wch: 18 }, { wch: 7 }, { wch: 16 }, { wch: 14 }, { wch: 42 }, { wch: 16 }, { wch: 28 }, { wch: 14 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 26 }, { wch: 14 }, { wch: 24 }, { wch: 18 }, { wch: 18 }, { wch: 12 }, { wch: 42 }, { wch: 28 }, { wch: 3 }, { wch: 30 }];
 function appendCenterItemsExcelRows(cname, stat, targetRows) {
 const shipInfo = classifyCenterShipping(cname, stat.boxesCeilSum, stat.boxesExactSum, Boolean(stat.hasManualBoxOverride));
 const logisticsInfo = findLogisticsInfoByCenter(cname) || {};
 const centerOrderNumbers = getCenterOrderNumbers(stat);
 let rowNo = 1;
 stat.items.forEach(it => {
  const curRemark = getCenterItemRemark(cname, it.name) || it.remark || '';
  const unitPrice = resolveItemUnitPrice(it.skuId, it.name, it.unitPrice, it.qty, it.revVat);
  const comps = resolveItemComponentsForExcel(it.skuId, it.name);
  const compCount = comps.length;
  comps.forEach((comp, compIdx) => {
  const validPo = centerOrderNumbers || ((it.poNumber && it.poNumber !== '-') ? it.poNumber : '-');
  const deductQty = calcComponentStockDeductQty(it.qty, comp);
  const { splitUnitPrice, splitSalesVat } = calcSplitComponentPriceAndSales(unitPrice, it.qty, compIdx, compCount);
  targetRows.push({
   '물류센터': cname, '출고구분': shipInfo.type, 'No': rowNo++, '발주번호': validPo,
   'SKU ID': it.skuId || '-', '상품명': compIdx === 0 ? it.name : '', '품목코드': comp.itemCode, '품명': comp.internalName,
   '납품수량(개)': it.qty, '실제 재고차감 수량(개)': deductQty, '납품가(VAT포함)': splitUnitPrice, '매출(VAT포함)': splitSalesVat,
   '박스입수량(개)': it.boxCap, '출고박스(올림)': it.boxesCeil, '비고(특이건 메모)': curRemark,
   '점포': logisticsInfo['점포'] || cname, '점포명(고객명)': logisticsInfo['점포명(고객명)'] || '', '전화번호1': logisticsInfo['전화번호1'] || '', '전화번호2': logisticsInfo['전화번호2'] || '', '우편번호': logisticsInfo['우편번호'] || '', '주소': logisticsInfo['주소'] || '', 'E-mail': logisticsInfo['E-mail'] || '', ' ': '', '비고': logisticsInfo['비고'] || ''
  });
  });
 });
 }
 async function exportSingleCenterItemsToExcel(centerName) {
 const stat = latestCenterTotals && latestCenterTotals[centerName];
 if (!stat || !Array.isArray(stat.items) || stat.items.length === 0) {
  showToast(`⚠️ [${centerName}] 센터의 품목 내역 데이터가 없습니다.`);
  return;
 }
 const sheetNameInputVal = (document.getElementById('sheetNameInput') ? document.getElementById('sheetNameInput').value.trim() : '') || formatLocalTodayYmd();
 const rows = [];
 appendCenterItemsExcelRows(centerName, stat, rows);
 const ws = XLSX.utils.json_to_sheet(rows);
 ws['!cols'] = CENTER_EXPORT_COLS;
 formatCenterItemsWorksheet(ws, rows.length);
 const wb = XLSX.utils.book_new();
 const safeSheetName = String(`${centerName}_품목별박스`).replace(/[\\/?*\[\]:]/g, '').slice(0, 31) || '품목별박스내역';
 XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
 await saveWorkbookFile(wb, `쿠팡_${centerName}_품목별출고박스_${sheetNameInputVal}.xlsx`, `📥 [${centerName} 센터] 품목 수량 및 출고박스 엑셀 저장 완료!`);
 }
 async function exportAllCenterItemsToExcel() {
 const centerNames = Object.keys(latestCenterTotals || {}).filter(c => latestCenterTotals[c] && latestCenterTotals[c].qtySum > 0);
 if (centerNames.length === 0) {
  showToast('⚠️ 다운로드할 물류센터 품목 내역이 없습니다. 사이드바에서 발주 리스트를 업로드해 주세요.');
  return;
 }
 const sheetNameInputVal = (document.getElementById('sheetNameInput') ? document.getElementById('sheetNameInput').value.trim() : '') || formatLocalTodayYmd();
 const allRows = [];
 centerNames.forEach(cname => appendCenterItemsExcelRows(cname, latestCenterTotals[cname], allRows));
 const ws = XLSX.utils.json_to_sheet(allRows);
 ws['!cols'] = CENTER_EXPORT_COLS;
 formatCenterItemsWorksheet(ws, allRows.length);
 const wb = XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(wb, ws, '전체센터_품목별출고박스');
 await saveWorkbookFile(wb, `쿠팡_전체물류센터_품목별출고박스_${sheetNameInputVal}.xlsx`, `📥 전체 ${centerNames.length}개 물류센터 품목·출고박스 엑셀 저장 완료!`);
 }
 async function exportVentaPurchaseToExcel() {
 if (!Array.isArray(latestVentaPurchaseList) || latestVentaPurchaseList.length === 0) {
  showToast('ℹ️ 현재 벤타코리아 매입이 필요한 품목이 없습니다.');
  return;
 }
 const sheetNameInputVal = (document.getElementById('sheetNameInput') ? document.getElementById('sheetNameInput').value.trim() : '') || formatLocalTodayYmd();
 let sumReq = 0, sumBuy = 0, sumAmtEx = 0, sumAmtInc = 0;
 const rows = latestVentaPurchaseList.map((g, idx) => {
  const firstSku = g.skus && g.skus[0];
  const mItem = firstSku ? findMasterItem(firstSku.skuId, firstSku.name) : null;
  const comps = mItem ? getAllSkuComponents(mItem, mItem.name) : [];
  const compCount = Math.max(1, comps.length);
  const compIdx = Math.max(0, comps.findIndex(c => String(c.itemCode || '').trim().toUpperCase() === String(g.itemCode || '').trim().toUpperCase()));
  const unitCostEx = mItem ? calcSplitComponentPriceAndSales(mItem.cost || 0, 1, compIdx, compCount).splitUnitPrice : 0;
  const buyQty = Number(g.ventaNeededQty || 0);
  const amtEx = Math.round(buyQty * unitCostEx);
  const amtInc = Math.round(amtEx * 1.1);
  sumReq += Number(g.reqQtyCeil || 0);
  sumBuy += buyQty;
  sumAmtEx += amtEx;
  sumAmtInc += amtInc;
  return {
   'No': idx + 1,
   '품목코드': g.itemCode || '',
   '품명': (g.invItem && g.invItem.itemName) || '',
   '필요 출고수량(개)': Number(g.reqQtyCeil || 0),
   '잘넷 가용재고(개)': Number(g.availStock || 0),
   '벤타 재고(개)': Number(g.ventaAvailStock || 0),
   '벤타 매입필요 수량(개)': buyQty,
   '입고가(VAT별도)': unitCostEx,
   '매입합계(VAT별도)': amtEx,
   '매입합계(VAT포함)': amtInc,
   '관련 쿠팡 발주 SKU': (g.skus || []).map(s => `${s.name}(발주 ${s.orderQty}→차감 ${s.reqQtyCeil})`).join(' / ')
  };
 });
 rows.push({
  'No': '합계',
  '품목코드': `${latestVentaPurchaseList.length}종`,
  '품명': '',
  '필요 출고수량(개)': sumReq,
  '잘넷 가용재고(개)': '',
  '벤타 재고(개)': '',
  '벤타 매입필요 수량(개)': sumBuy,
  '입고가(VAT별도)': '',
  '매입합계(VAT별도)': sumAmtEx,
  '매입합계(VAT포함)': sumAmtInc,
  '관련 쿠팡 발주 SKU': ''
 });
 const ws = XLSX.utils.json_to_sheet(rows);
 ws['!cols'] = [{ wch: 7 }, { wch: 16 }, { wch: 30 }, { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 18 }, { wch: 15 }, { wch: 17 }, { wch: 17 }, { wch: 44 }];
 const wb = XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(wb, ws, '벤타매입발주서');
 await saveWorkbookFile(wb, `쿠팡_벤타코리아_매입발주서_${sheetNameInputVal}.xlsx`, `🟡 벤타코리아 매입 발주서 (${latestVentaPurchaseList.length}종 · 총 ${formatNum(sumBuy)}개) 저장 완료!`);
 }
 async function exportShipmentWaybillExcel() {
 const shipCenters = Object.entries(latestCenterTotals || {}).filter(([cname, stat]) => {
  if (!stat || stat.qtySum <= 0) return false;
  const info = classifyCenterShipping(cname, stat.boxesCeilSum, stat.boxesExactSum, Boolean(stat.hasManualBoxOverride));
  return info.type === '쉽먼트(택배)';
 });
 if (shipCenters.length === 0) {
  showToast('ℹ️ 현재 쉽먼트(택배, 9박스 이하)로 판정된 물류센터가 없습니다.');
  return;
 }
 const sheetNameInputVal = (document.getElementById('sheetNameInput') ? document.getElementById('sheetNameInput').value.trim() : '') || formatLocalTodayYmd();
 const rows = shipCenters.map(([cname, stat], idx) => {
  const logi = findLogisticsInfoByCenter(cname) || {};
  const poStr = getCenterOrderNumbers(stat);
  const itemSummary = (stat.items || []).map(it => `${it.name}(${it.qty}개/${it.boxesCeil}박스)`).join(' / ');
  const remarkSummary = (stat.items || []).map(it => getCenterItemRemark(cname, it.name)).filter(Boolean).join(' / ');
  return {
   'No': idx + 1,
   '물류센터(점포)': cname,
   '받는분(점포명)': logi['점포명(고객명)'] || cname,
   '전화번호1': logi['전화번호1'] || '',
   '전화번호2': logi['전화번호2'] || '',
   '우편번호': logi['우편번호'] || '',
   '배송주소': logi['주소'] || '',
   '출고박스수': stat.boxesCeilSum,
   '총납품수량(개)': stat.qtySum,
   '발주번호': poStr || '-',
   '품목내역': itemSummary,
   '물류비고': logi['비고'] || '',
   '특이건메모': remarkSummary
  };
 });
 const ws = XLSX.utils.json_to_sheet(rows);
 ws['!cols'] = [{ wch: 6 }, { wch: 14 }, { wch: 24 }, { wch: 16 }, { wch: 16 }, { wch: 10 }, { wch: 42 }, { wch: 12 }, { wch: 14 }, { wch: 20 }, { wch: 46 }, { wch: 22 }, { wch: 24 }];
 const wb = XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(wb, ws, '쉽먼트_송장양식');
 await saveWorkbookFile(wb, `쿠팡_쉽먼트_택배송장양식_${sheetNameInputVal}.xlsx`, `📦 쉽먼트(택배) ${shipCenters.length}개 센터 송장용 엑셀 저장 완료!`);
 }
 function getCenterRemarkKey(centerName, prodName) {
 return `${String(centerName || '').trim()}__${String(prodName || '').trim()}`;
 }
 function getProductRemark(prodName, skuId = '') {
 const cleanName = String(prodName || '').trim();
 const mItem = findMasterItem(skuId, cleanName);
 if (mItem && mItem.remark !== undefined && String(mItem.remark).trim() !== '') { return String(mItem.remark).trim(); }
 if (cleanName && productRemarks[cleanName]) { return String(productRemarks[cleanName]).trim(); }
 const suffix = `__${cleanName}`;
 const centerNotes = [];
 Object.entries(centerItemRemarks || {}).forEach(([k, v]) => {
  if (k.endsWith(suffix) && String(v || '').trim() !== '') {
  const val = String(v).trim();
  if (!centerNotes.includes(val)) centerNotes.push(val);
  }
 });
 if (centerNotes.length > 0) { return centerNotes.join(' / '); }
 return '';
 }
 function getCenterItemRemark(centerName, prodName) {
 const k = getCenterRemarkKey(centerName, prodName);
 if (centerItemRemarks[k] !== undefined && String(centerItemRemarks[k]).trim() !== '') { return String(centerItemRemarks[k]).trim(); }
 return getProductRemark(prodName, '');
 }
 function updateProductRemarkFromList(prodName, skuId, remarkVal, masterIdx = -1) {
 const val = String(remarkVal || '').trim();
 let mItem = (masterIdx >= 0 && masterItems[masterIdx]) ? masterItems[masterIdx] : findMasterItem(skuId, prodName);
 const canonicalName = (mItem && mItem.name) ? String(mItem.name).trim() : String(prodName || '').trim();
 if (mItem) {
  mItem.remark = val;
  saveMasterItems();
 }
 if (canonicalName) {
  if (val) productRemarks[canonicalName] = val;
  else delete productRemarks[canonicalName];
 }
 if (prodName && prodName !== canonicalName) {
  if (val) productRemarks[prodName] = val;
  else delete productRemarks[prodName];
 }
 const suffix1 = `__${canonicalName}`;
 const suffix2 = `__${String(prodName || '').trim()}`;
 Object.keys(centerItemRemarks || {}).forEach(k => {
  if (k.endsWith(suffix1) || k.endsWith(suffix2)) {
  if (val) centerItemRemarks[k] = val;
  else delete centerItemRemarks[k];
  }
 });
 ensureUploadedListRowsPopulated();
 uploadedListRows.forEach(row => {
  const rSkuId = String(row['SKU 번호'] || row['SKU ID'] || "").trim();
  const rSkuName = String(row['SKU 이름'] || row['상품명'] || "").trim();
  const rCenter = String(row['물류센터'] || "").trim();
  const rMaster = findMasterItem(rSkuId, rSkuName);
  const rCanon = rMaster ? rMaster.name : rSkuName;
  if ((skuId && skuId !== '-' && rSkuId === String(skuId).trim()) ||
   rCanon === canonicalName || rSkuName === prodName) {
  row['비고'] = val;
  if (rCenter) {
   const ck = getCenterRemarkKey(rCenter, rCanon);
   if (val) centerItemRemarks[ck] = val;
   else delete centerItemRemarks[ck];
  }
  }
 });
 saveCenterItemRemarks();
 if (listWb || uploadedListRows.length > 0) {
  processFiles({ skipLedgerUpsert: false });
 }
 renderMasterTable();
 showToast(val ? `📝 [${canonicalName}] 제품 비고가 저장되어 센터별 팝업과 연동되었습니다.` : `📝 [${canonicalName}] 제품 비고가 삭제되었습니다.`);
 }
 