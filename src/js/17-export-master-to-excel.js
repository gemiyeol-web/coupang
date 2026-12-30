async function exportMasterToExcel() {
 const validItems = masterItems.filter(m => m && hasValidSkuId(m.skuId));
 if (validItems.length === 0) {
  showToast('⚠️ 다운로드할 품목 데이터가 없습니다.');
  return;
 }
 const exportRows = [];
 validItems.forEach(item => {
  normalizeMasterBundleData(item);
  const components = getAllSkuComponents(item, item.name);
  const compCount = components.length;
  const blockedStr = getEffectiveBlockedCentersStr(item, item.name, components[0] ? components[0].itemCode : '');
  const prodRemark = getProductRemark(item.name, item.skuId) || '';
  components.forEach((comp, compIdx) => {
  const slotIgnored = Boolean(item.noStockManage || comp.noStockManage);
  const isLocked = isComponentStockLocked(item, comp.slotNum, comp.itemCode);
  const codeUpper = String(comp.itemCode || '').trim().toUpperCase();
  const avail = (!slotIgnored && comp.invItem) ? getEffectiveAvailStock(comp.invItem) : 0;
  const ventaAvail = (!slotIgnored && comp.invItem) ? getEffectiveVentaStock(comp.invItem) : 0;
  const deductGroup = (!slotIgnored && !isCurrentOrderStockSettled && codeUpper) ? currentOrderDeductionByCode[codeUpper] : null;
  const reqCeil = deductGroup ? (deductGroup.reqQtyCeil || 0) : 0;
  const remain = avail - reqCeil;
  const ventaNeedQty = (!slotIgnored && comp.invItem && reqCeil > 0 && remain < 0) ? Math.min(ventaAvail, Math.abs(remain)) : 0;
  const isShortage = Boolean(!slotIgnored && comp.invItem && reqCeil > 0 && (avail + ventaAvail) < reqCeil);
  const { splitUnitPrice: splitPrice } = calcSplitComponentPriceAndSales(item.price || 0, 1, compIdx, compCount);
  const { splitUnitPrice: splitCost } = calcSplitComponentPriceAndSales(item.cost || 0, 1, compIdx, compCount);
  const compMargin = calcUnitMarginInfo(splitCost, splitPrice);
  exportRows.push({
   'SKU ID': item.skuId,
   '상품명': item.name,
   '개당 마진액(VAT별도)': compMargin.marginSupply,
   '마진율(%)': compMargin.marginRateNum,
   '바코드': item.barcode,
   '재고관리여부': slotIgnored ? '안함' : '관리',
   '재고고정여부': isLocked ? '고정' : '연동',
   '품목코드': comp.itemCode || '',
   '품명': comp.internalName || (comp.invItem ? comp.invItem.itemName : '') || '',
   '쿠팡세트배수': comp.ratio.mult,
   '재고포장단위': comp.ratio.div,
   '현재 가용재고(잘넷)': slotIgnored ? '-' : (comp.invItem ? avail : '재고 미등록'),
   '벤타 재고': slotIgnored ? '-' : (comp.invItem ? ventaAvail : '-'),
   '벤타 매입필요': slotIgnored ? '-' : ventaNeedQty,
   '이번발주 차감수량': slotIgnored ? '-' : reqCeil,
   '출고후 잔여재고(잘넷)': slotIgnored ? '-' : (comp.invItem ? remain : '-'),
   '재고 과부족 판정': slotIgnored ? '재고관리 안함' : (!comp.invItem ? '재고 미등록' : (isShortage ? '재고부족' : (ventaNeedQty > 0 ? `벤타매입 ${ventaNeedQty}개` : (avail <= 0 && ventaAvail <= 0 ? '품절' : '정상')))),
   'Box 내 총수량': item.boxQty || 1,
   '입고가': splitCost,
   '납품가': splitPrice,
   '납품가(VAT별도 환산)': compMargin.supplyPrice,
   '쿠팡 판매가(VAT포함)': item.salePrice || 0,
   '비고': prodRemark,
   '출고불가센터': blockedStr || ''
  });
  });
 });
 const ws = XLSX.utils.json_to_sheet(exportRows);
 const wb = XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(wb, ws, '마스터_및_재고통합');
 await saveWorkbookFile(wb, `쿠팡납품마스터_및_재고통합_${formatLocalTodayYmd()}.xlsx`, `💾 마스터·재고 통합 엑셀 (${validItems.length}종) 저장 완료!`);
 }
 function normalizeDateString(rawVal, fallbackDate) {
 if (rawVal !== undefined && rawVal !== null && rawVal !== "") {
  if (typeof rawVal === 'number' && rawVal > 35000 && rawVal < 65000) {
  const utcDays = Math.floor(rawVal - 25569);
  const d = new Date(utcDays * 86400 * 1000);
    if (!isNaN(d.getTime())) { return d.toISOString().slice(0, 10); }
  }
  const s = String(rawVal).trim();
  let m = s.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) {
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  }
  m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) {
  return `${m[1]}-${m[2]}-${m[3]}`;
  }
 }
  return fallbackDate || document.getElementById('defaultDateInput').value || formatLocalTodayYmd();
 }
 function extractRowPoNumber(row) {
 if (!row || typeof row !== 'object') return '';
 const candidates = [
  row['발주번호'], row['발주 번호'], row['PO번호'], row['PO 번호'],
  row['발주ID'], row['PO_ID'], row['PO'], row['주문번호'], row.__poNumber
 ];
 for (const c of candidates) {
  if (c !== undefined && c !== null && String(c).trim() !== '') { return String(c).trim(); }
 }
 for (const k of Object.keys(row)) {
  const nk = String(k).replace(/\s+/g, '').toUpperCase();
  if ((nk.includes('발주번호') || nk === 'PO번호' || nk === 'PONO' || nk === 'PONUMBER') && String(row[k]).trim() !== '') { return String(row[k]).trim(); }
 }
 return '';
 }
 function extractRowDate(row, fallbackDate) {
 const candidates = [
  row['입고예정일'],
  row['납품예정일'],
  row['발주일'],
  row['발주일자'],
  row['일자'],
  row['납품일']
 ];
 for (const c of candidates) {
  if (c !== undefined && c !== null && String(c).trim() !== "") { return normalizeDateString(c, fallbackDate); }
 }
  return fallbackDate || document.getElementById('defaultDateInput').value || formatLocalTodayYmd();
 }
 function setupDropzone(dropId, inputId, statusId, type) {
 const dropEl = document.getElementById(dropId);
 const inputEl = document.getElementById(inputId);
 const statusEl = document.getElementById(statusId);
 ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(evt => {
  dropEl.addEventListener(evt, e => { e.preventDefault(); e.stopPropagation(); });
 });
 ['dragenter', 'dragover'].forEach(evt => {
  dropEl.addEventListener(evt, () => dropEl.classList.add('dragover'));
 });
 ['dragleave', 'drop'].forEach(evt => {
  dropEl.addEventListener(evt, () => dropEl.classList.remove('dragover'));
 });
 dropEl.addEventListener('drop', e => {
  const files = e.dataTransfer.files;
  if (files && files.length > 0) {
  if (type === 'list') handleListFiles(files, statusEl, dropEl);
  else handleFile(files[0], statusEl, dropEl, type);
  }
 });
 inputEl.addEventListener('change', e => {
  const files = e.target.files;
  if (files && files.length > 0) {
  if (type === 'list') handleListFiles(files, statusEl, dropEl);
  else handleFile(files[0], statusEl, dropEl, type);
  }
  e.target.value = '';
 });
 }
 let listUploadSequence=0;
  async function handleListFiles(fileList, statusEl, dropEl) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  closeHistoryPreview();
  const sequence=++listUploadSequence;
  const uploadDate=document.getElementById('defaultDateInput').value || formatLocalTodayYmd();
  document.getElementById('btnDownload').disabled=true;
  statusEl.style.color = 'var(--accent)';
  statusEl.textContent = `⏳ ${files.length}개 파일을 확인하고 있습니다...`;
  try {
   const results = await Promise.all(files.map(file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`${file.name}: 파일을 읽지 못했습니다.`));
    reader.onload = e => {
     try {
      const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array', cellFormula: true, cellStyles: true });
      const firstSheetName = wb.SheetNames[0];
      if (!firstSheetName || !wb.Sheets[firstSheetName]) throw new Error('첫 번째 시트를 찾을 수 없습니다.');
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[firstSheetName], { defval: '' });
      if (!rows.length) throw new Error('발주 행이 없습니다.');
      const keys = Object.keys(rows[0]);
      if (!keys.includes('물류센터') || !keys.includes('확정수량')) throw new Error('필수 열(물류센터, 확정수량)을 찾을 수 없습니다.');
      if (!keys.some(k => ['SKU 이름', '상품명', 'SKU 번호', 'SKU ID'].includes(k))) throw new Error('상품 식별 열(SKU 이름, 상품명, SKU 번호, SKU ID)을 찾을 수 없습니다.');
      const validRows = [];
      const invalidRows = [];
      rows.forEach((r, i) => {
       const centerVal = String(r['물류센터'] || '').trim();
       const skuVal = String(r['SKU 이름'] || r['상품명'] || r['SKU 번호'] || r['SKU ID'] || '').trim();
       const rawQty = String(r['확정수량'] ?? '').replace(/,/g, '').trim();
       if ((!centerVal && !skuVal) || centerVal === '합계' || centerVal === '총계' || skuVal === '합계' || skuVal === '총계') return;
       if (!centerVal) return;
       const qty = rawQty === '' ? 0 : Number(rawQty);
       if (!Number.isFinite(qty) || qty < 0) {
        invalidRows.push(i + 2);
        return;
       }
       r['확정수량'] = qty;
       validRows.push(r);
      });
      if (invalidRows.length) throw new Error(`확정수량이 잘못된 행이 ${invalidRows.length}개 있습니다. 행: ${invalidRows.slice(0, 8).join(', ')}${invalidRows.length > 8 ? ' 외' : ''}`);
      if (!validRows.length) throw new Error('유효한 발주 행이 없습니다.');
      let fallbackDate = uploadDate;
      const dateMatch = file.name.match(/(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})/);
      if (dateMatch) fallbackDate = `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`;
      validRows.forEach(r => {
       r.__resolvedDate = extractRowDate(r, fallbackDate);
       r.__sourceFile = file.name;
      });
      resolve({ file, wb, rows: validRows });
     } catch (err) { reject(new Error(`${file.name}: ${err.message || '파일 형식을 확인해 주세요.'}`)); }
    };
    reader.readAsArrayBuffer(file);
   })));
   const mergedRows = [];
   if(sequence!==listUploadSequence)return;
   if(historyPreviewRecord)closeHistoryPreview();
   let firstDetectedDate = null;
   results.forEach(({ file, rows }) => rows.forEach(r => {
    if (!firstDetectedDate && r.__resolvedDate) firstDetectedDate = r.__resolvedDate;
    if (r['비고']) {
     const cName = String(r['물류센터'] || '').trim();
     const sName = String(r['SKU 이름'] || r['상품명'] || '').trim();
     const sId = String(r['SKU 번호'] || r['SKU ID'] || '').trim();
     const mItem = findMasterItem(sId, sName);
     const canonical = mItem ? mItem.name : sName;
     if (cName && canonical) {
      const rNote = String(r['비고']).trim();
      centerItemRemarks[getCenterRemarkKey(cName, canonical)] = rNote;
      if (rNote) productRemarks[canonical] = rNote;
     }
    }
    mergedRows.push(r);
   }));
   listWb = results[0].wb;
   uploadedListRows = mergedRows;
   uploadedListFileNames = results.map(x => x.file.name);
   activeLoadedLedgerDate = null;
   centerActualBoxOverrides = {};
   saveCenterActualBoxOverrides();
   isCurrentOrderStockSettled = isOrderRowsSettled(mergedRows);
   lastInventoryDeductionUndo = null;
   const undoButton = document.getElementById('btnUndoInventoryDeduction');
   if (undoButton) undoButton.disabled = true;
   saveCenterItemRemarks();
   if (firstDetectedDate) {
    document.getElementById('defaultDateInput').value = firstDetectedDate;
    const m = firstDetectedDate.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m) document.getElementById('sheetNameInput').value = m[2] + m[3];
   }
   dropEl.classList.add('loaded');
   statusEl.style.color = 'var(--success)';
   statusEl.textContent = files.length === 1 ? `✅ ${files[0].name} (${mergedRows.length}행)` : `✅ ${files.length}개 발주 LIST 로드 완료 (총 ${mergedRows.length}행)`;
   showToast(statusEl.textContent);
   processFiles({skipLedgerUpsert:false});
  } catch (err) {
   if(sequence!==listUploadSequence)return;
   document.getElementById('btnDownload').disabled=true;
   statusEl.style.color = 'var(--danger)';
   statusEl.textContent = `❌ ${err.message || '발주 파일을 불러오지 못했습니다.'}`;
   showToast(statusEl.textContent);
  }
  }
 