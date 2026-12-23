function addManualDateRecord() {
 const dateStr = document.getElementById('manualDateInput').value;
 const memo = document.getElementById('manualMemoInput').value.trim() || '수동 입력';
 const confirmedQty = Number(document.getElementById('manualConfirmedQty').value || 0);
 const mappedQty = Number(document.getElementById('manualMappedQty').value || 0);
 const totalBoxes = Number(document.getElementById('manualBoxesQty').value || 0);
 const revenueSupply = Math.round(Number(document.getElementById('manualRevInput').value || 0));
 const revenueVatInput = Number(document.getElementById('manualRevVatInput').value || 0);
 const revenueVat = revenueVatInput > 0 ? Math.round(revenueVatInput) : Math.round(revenueSupply * 1.1);
 const profitSupply = Math.round(Number(document.getElementById('manualProfitInput').value || 0));
 const costSupply = revenueSupply - profitSupply;
 const costVat = Math.round(costSupply * 1.1);
 const profitVat = revenueVat - costVat;
 if (!dateStr) {
  showToast('⚠️ 납품일자(연-월-일)를 선택해 주세요.');
  return;
 }
 const rec = {
  id: 'date_' + dateStr,
  vatFixedVersion: 2,
  date: dateStr,
  label: memo,
  orderCount: 1,
  skuCount: 0,
  centerCount: 0,
  confirmedQty,
  mappedQty,
  totalBoxes,
  revenue: revenueSupply,
  revenueVat: revenueVat,
  cost: costSupply,
  costVat: costVat,
  profit: profitSupply,
  profitVat: profitVat,
  itemsSummary: [],
  centersSummary: []
 };
 upsertLedgerRecords([rec]);
 showToast(`✅ [${dateStr}] 일자별 실적이 저장되었습니다.`);
 }
 function deleteDateRecord(dateStr) {
 showConfirmModal('일자별 실적 삭제', `[${dateStr}] 일자의 납품 실적 기록을 삭제하시겠습니까?`, () => {
  dateLedgerRecords = dateLedgerRecords.filter(r => r.date !== dateStr);
  saveDateLedger();
  showToast(`🗑️ [${dateStr}] 기록이 삭제되었습니다.`);
 });
 }
 function clearAllDateRecords() {
 showConfirmModal('전체 이력 초기화', '저장된 모든 연/월/일별 누적 실적 데이터를 초기화하시겠습니까?', () => {
  dateLedgerRecords = [];
  currentRunDateRecords = [];
  saveDateLedger();
  showToast('🗑️ 연/월/일별 누적 기록이 초기화되었습니다.');
 });
 }
 function handleBatchListUpload(e) {
 const files = Array.from(e.target.files || []);
 if (!files.length) return;
 let mergedRows = [];
 let settled = 0;
 const failures = [];
 const finishOne = () => {
  settled++;
  if (settled !== files.length) return;
  e.target.value = '';
  if (failures.length > 0) {
   showToast(`⚠️ ${failures.length}개 파일을 읽지 못했습니다. 실적은 저장하지 않았습니다. 파일 형식을 확인해 주세요.`);
   return;
  }
  const recs = computeDateRecordsFromRows(mergedRows, null);
  const overlapDates = recs.map(r => r.date).filter(d => dateLedgerRecords.some(ex => ex.date === d));
  if (overlapDates.length > 0) {
   showConfirmModal(
    '기존 실적 일자 덮어쓰기 확인',
    `이미 등록된 납품일자(${overlapDates.slice(0, 6).join(', ')}${overlapDates.length > 6 ? ' 외' : ''})가 포함되어 있습니다.\n\n총 ${recs.length}일치 실적을 새 파일 기준으로 반영(기존 동일 일자 교체)하시겠습니까?`,
    () => {
     upsertLedgerRecords(recs);
     showToast(`✅ ${files.length}개 파일에서 총 ${recs.length}일치 실적이 집계·저장되었습니다.`);
    }
   );
  } else {
   upsertLedgerRecords(recs);
   showToast(`✅ ${files.length}개 파일에서 총 ${recs.length}일치 실적이 집계·저장되었습니다.`);
  }
 };
 files.forEach(file => {
  const reader = new FileReader();
  reader.onerror = () => {
   failures.push(true);
   finishOne();
  };
  reader.onload = function(evt) {
   try {
    const data = new Uint8Array(evt.target.result);
    const wb = XLSX.read(data, { type: 'array' });
    const sheetName = wb.SheetNames && wb.SheetNames[0];
    const ws = sheetName && wb.Sheets[sheetName];
    if (!ws) throw new Error('첫 번째 시트를 찾을 수 없습니다.');
    const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });
    if (!rows.length) throw new Error('발주 행이 없습니다.');
    const keys = Object.keys(rows[0]);
    if (!keys.includes('물류센터') || !keys.includes('확정수량')) throw new Error('필수 열(물류센터, 확정수량)을 찾을 수 없습니다.');
    let fileFallbackDate = document.getElementById('defaultDateInput').value || formatLocalTodayYmd();
    const fnMatchFull = file.name.match(/(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})/);
    if (fnMatchFull) {
     fileFallbackDate = `${fnMatchFull[1]}-${fnMatchFull[2]}-${fnMatchFull[3]}`;
    }
    let validInFile = 0;
    rows.forEach(r => {
     const centerVal = String(r['물류센터'] || '').trim();
     const skuVal = String(r['SKU 이름'] || r['상품명'] || r['SKU 번호'] || r['SKU ID'] || '').trim();
     const rawQty = String(r['확정수량'] === undefined || r['확정수량'] === null ? '' : r['확정수량']).replace(/,/g, '').trim();
     if ((!centerVal && !skuVal) || centerVal === '합계' || centerVal === '총계' || skuVal === '합계' || skuVal === '총계' || !centerVal) return;
     const qty = rawQty === '' ? 0 : Number(rawQty);
     if (!Number.isFinite(qty) || qty < 0) throw new Error('확정수량 숫자 오류');
     r['확정수량'] = qty;
     r.__resolvedDate = extractRowDate(r, fileFallbackDate);
     mergedRows.push(r);
     validInFile++;
    });
    if (!validInFile) throw new Error('유효한 발주 행이 없습니다.');
   } catch (err) {
    failures.push(true);
   }
   finishOne();
  };
  try {
   reader.readAsArrayBuffer(file);
  } catch (err) {
   failures.push(true);
   finishOne();
  }
 });
 }
 function buildDateSubtotalExcelRows(records) {
 const filtered = filterDateRecords(records);
 const rowsOut = [];
 const yearsMap = {};
 const grand = createEmptyAccum();
 filtered.forEach(rec => {
  const y = rec.date.slice(0, 4);
  const m = rec.date.slice(5, 7);
  const d = rec.date;
  if (!yearsMap[y]) yearsMap[y] = { accum: createEmptyAccum(), months: {} };
  if (!yearsMap[y].months[m]) yearsMap[y].months[m] = { accum: createEmptyAccum(), days: {} };
  if (!yearsMap[y].months[m].days[d]) yearsMap[y].months[m].days[d] = { accum: createEmptyAccum(), items: [] };
  addRecordToAccum(yearsMap[y].accum, rec);
  addRecordToAccum(yearsMap[y].months[m].accum, rec);
  addRecordToAccum(yearsMap[y].months[m].days[d].accum, rec);
  addRecordToAccum(grand, rec);
  yearsMap[y].months[m].days[d].items.push(rec);
 });
 const showMonthSub = document.getElementById('tabChkMonthSub').checked;
 const showYearSub = document.getElementById('tabChkYearSub').checked;
 Object.keys(yearsMap).sort().forEach(y => {
  const yObj = yearsMap[y];
  Object.keys(yObj.months).sort().forEach(m => {
  const mObj = yObj.months[m];
  Object.keys(mObj.days).sort().forEach(d => {
   const dObj = mObj.days[d];
   dObj.items.forEach(rec => {
   const revSupply = Number(rec.revenue || 0);
   const revVat = rec.revenueVat !== undefined ? Number(rec.revenueVat) : Math.round(revSupply * 1.1);
   const profitSupply = Number(rec.profit || 0);
   const profitVat = rec.profitVat !== undefined ? Number(rec.profitVat) : Math.round(profitSupply * 1.1);
   const deductQty = getRecordStockDeductQty(rec);
   const avgUnitPrice = rec.mappedQty > 0 ? Math.round(revVat / rec.mappedQty) : 0;
   rowsOut.push({
    '구분': '일별상세',
    '연도': `${y}년`,
    '월': `${Number(m)}월`,
    '납품일자': rec.date,
    '발주건수': rec.orderCount,
    '확정수량(개)': rec.confirmedQty,
    '납품자료 반영 수량(개)': rec.mappedQty,
    '실제 재고차감 수량(개)': deductQty,
    '납품가(VAT포함)': avgUnitPrice,
    '매출(VAT포함)': revVat,
    '출고 박스수': rec.totalBoxes,
    '예상 매출합계(VAT별도)': revSupply,
    '예상 수익(VAT별도)': profitSupply,
    '예상 수익(VAT포함)': profitVat,
    '예상 수익률(%)': revSupply > 0 ? Number(((profitSupply / revSupply) * 100).toFixed(1)) : 0
   });
   });
  });
  if (showMonthSub) {
   const ma = mObj.accum;
   const maUnitPrice = ma.mappedQty > 0 ? Math.round(ma.revenueVat / ma.mappedQty) : 0;
   rowsOut.push({
   '구분': '[월별 소계]',
   '연도': `${y}년`,
   '월': `${Number(m)}월`,
   '납품일자': `${y}년 ${Number(m)}월 소계 (${ma.daysCount}일)`,
   '발주건수': ma.orderCount,
   '확정수량(개)': ma.confirmedQty,
   '납품자료 반영 수량(개)': ma.mappedQty,
   '실제 재고차감 수량(개)': ma.stockDeductQty,
   '납품가(VAT포함)': maUnitPrice,
   '매출(VAT포함)': ma.revenueVat,
   '출고 박스수': ma.totalBoxes,
   '예상 매출합계(VAT별도)': ma.revenue,
   '예상 수익(VAT별도)': ma.profit,
   '예상 수익(VAT포함)': ma.profitVat,
   '예상 수익률(%)': ma.revenue > 0 ? Number(((ma.profit / ma.revenue) * 100).toFixed(1)) : 0
   });
  }
  });
  if (showYearSub) {
  const ya = yObj.accum;
  const yaUnitPrice = ya.mappedQty > 0 ? Math.round(ya.revenueVat / ya.mappedQty) : 0;
  rowsOut.push({
   '구분': '[연도별 소계]',
   '연도': `${y}년`,
   '월': '전체',
   '납품일자': `${y}년 연간 소계 (${ya.daysCount}일)`,
   '발주건수': ya.orderCount,
   '확정수량(개)': ya.confirmedQty,
   '납품자료 반영 수량(개)': ya.mappedQty,
   '실제 재고차감 수량(개)': ya.stockDeductQty,
   '납품가(VAT포함)': yaUnitPrice,
   '매출(VAT포함)': ya.revenueVat,
   '출고 박스수': ya.totalBoxes,
   '예상 매출합계(VAT별도)': ya.revenue,
   '예상 수익(VAT별도)': ya.profit,
   '예상 수익(VAT포함)': ya.profitVat,
   '예상 수익률(%)': ya.revenue > 0 ? Number(((ya.profit / ya.revenue) * 100).toFixed(1)) : 0
  });
  }
 });
 const grandUnitPrice = grand.mappedQty > 0 ? Math.round(grand.revenueVat / grand.mappedQty) : 0;
 rowsOut.push({
  '구분': '[전체 총계]',
  '연도': '전체',
  '월': '전체',
  '납품일자': `전체 총계 (${grand.daysCount}일)`,
  '발주건수': grand.orderCount,
  '확정수량(개)': grand.confirmedQty,
  '납품자료 반영 수량(개)': grand.mappedQty,
  '실제 재고차감 수량(개)': grand.stockDeductQty,
  '납품가(VAT포함)': grandUnitPrice,
  '매출(VAT포함)': grand.revenueVat,
  '출고 박스수': grand.totalBoxes,
  '예상 매출합계(VAT별도)': grand.revenue,
  '예상 수익(VAT별도)': grand.profit,
  '예상 수익(VAT포함)': grand.profitVat,
  '예상 수익률(%)': grand.revenue > 0 ? Number(((grand.profit / grand.revenue) * 100).toFixed(1)) : 0
 });
 return rowsOut;
 }
 async function exportDateSummaryToExcel() {
 const source = dateLedgerRecords.length > 0 ? dateLedgerRecords : currentRunDateRecords;
 if (!source || source.length === 0) {
  showToast('⚠️ 다운로드할 연/월/일별 실적 데이터가 없습니다.');
  return;
 }
 const rows = buildDateSubtotalExcelRows(source);
 const ws = XLSX.utils.json_to_sheet(rows);
 ws['!cols'] = [
  { wch: 14 }, { wch: 10 }, { wch: 8 }, { wch: 26 },
  { wch: 10 }, { wch: 14 }, { wch: 20 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 12 },
  { wch: 22 }, { wch: 18 }, { wch: 18 }, { wch: 14 }
 ];
 const wb = XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(wb, ws, '연월일별_실적소계');
 await saveWorkbookFile(wb, '쿠팡_연월일별_납품실적_및_소계.xlsx', '💾 연/월/일별 납품 실적 및 소계 엑셀 저장 완료!');
 }
 async function downloadResult() {
 if (!outputWb) return;
 await saveWorkbookFile(outputWb, outputFilename, `💾 [${outputFilename}] 저장 완료!`);
 }
 window.addEventListener('DOMContentLoaded', initMasterItems);
 