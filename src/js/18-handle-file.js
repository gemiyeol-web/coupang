function handleFile(file, statusEl, dropEl, type) {
 if (type === 'template') closeHistoryPreview();
 const reader = new FileReader();
 const showReadError = () => {
  if (statusEl) {
   statusEl.style.color = 'var(--danger)';
   statusEl.textContent = '❌ 파일을 읽거나 처리하지 못했습니다. 엑셀 형식을 확인해 주세요.';
  }
  showToast('⚠️ 엑셀 파일을 읽거나 처리하지 못했습니다. 파일 형식을 확인해 주세요.');
 };
 reader.onerror = showReadError;
 reader.onload = function(e) {
  try {
   const data = new Uint8Array(e.target.result);
   const wb = XLSX.read(data, { type: 'array', cellFormula: true, cellStyles: true });
   if (!wb.SheetNames || !wb.SheetNames[0] || !wb.Sheets[wb.SheetNames[0]]) throw new Error('첫 번째 시트를 찾을 수 없습니다.');
   if (type === 'template') {
    if(historyPreviewRecord)closeHistoryPreview();
    templateWb = wb;
    const firstSheet = wb.SheetNames[0];
    if (document.getElementById('sheetNameInput').value === '납품자료') { document.getElementById('sheetNameInput').value = firstSheet; }
   } else if (type === 'master') {
    parseMasterSheet(wb, file.name);
    return;
   } else if (type === 'inventory') {
    parseInventorySheet(wb, file.name);
    return;
   }
   if (dropEl) dropEl.classList.add('loaded');
   if (statusEl) {
    statusEl.style.color = 'var(--success)';
    statusEl.textContent = '✅ ' + file.name;
    showToast(statusEl.textContent);
   }
   if(type==='template')refreshConversion();
  } catch (err) {
   showReadError();
  }
 };
 try {
  reader.readAsArrayBuffer(file);
 } catch (err) {
  showReadError();
 }
 }
 const conversionKeys=['chkOnlyListCenters','chkAutoSaveDateLedger','chkIncludeRaw'];
 function saveConversionPrefs(){
   safeSetStorage('cp.convert.options',JSON.stringify(Object.fromEntries(conversionKeys.map(id=>[id,document.getElementById(id).checked]))));
 }
 function refreshConversion(){
   if(!historyPreviewRecord?.rows&&!listWb&&!uploadedListRows.length)return;
   document.getElementById('btnDownload').disabled=true;
   processFiles({skipLedgerUpsert:true});
 }
 function syncConversionModes(){
   document.querySelectorAll('[data-choice]').forEach(group=>{
     const select=document.getElementById(group.dataset.choice);
     group.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(select.value===b.value)));
   });
 }
 function setupConversion(){
   let saved={};
   try{saved=JSON.parse(safeGetStorage('cp.convert.options')||'{}')||{}}catch{}
   for(const id of conversionKeys){
     const input=document.getElementById(id);
     if(typeof saved[id]==='boolean')input.checked=saved[id];
     input.addEventListener('change',()=>{
       saveConversionPrefs();
       if(id!=='chkAutoSaveDateLedger')refreshConversion();
     });
   }
   for(const id of ['sheetNameInput','defaultDateInput'])document.getElementById(id).addEventListener('change',refreshConversion);
   const labels={active:'발주 확정 품목',all:'전체 마스터 품목',supply:'VAT 별도',vat:'VAT 포함'};
   const paths={active:'M3 12l6 6L21 5',all:'M4 6h16M4 12h16M4 18h16',supply:'M5 12h14',vat:'M5 12h14M12 5v14'};
   document.querySelectorAll('[data-choice]').forEach(group=>{
     const select=document.getElementById(group.dataset.choice);
     group.replaceChildren();
     for(const option of select.options){
       const b=document.createElement('button');
       b.type='button';b.value=option.value;b.title=option.textContent;
       b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[b.value]+'"/></svg>'+labels[b.value];
       b.onclick=()=>{
         if(select.value===b.value)return;
         select.value=b.value;
         syncConversionModes();
         if(select.id==='dailyVat')renderAllDateTables();
         else if(select.id==='selVatDisplayMode')onVatDisplayModeChange();
         else refreshConversion();
       };
       group.append(b);
     }
   });
   syncConversionModes();
 }
 setupConversion();


 setupDropzone('dropTemplate', 'fileTemplate', 'statusTemplate', 'template');
 setupDropzone('dropList', 'fileList', 'statusList', 'list');
 function formatNum(n) {
 return Math.round(n || 0).toLocaleString('ko-KR');
 }
 function findMasterItem(skuId, skuName) {
 if (skuId) {
  const byId = masterItems.find(m => String(m.skuId).trim() === String(skuId).trim());
  if (byId) return byId;
 }
 if (skuName) {
  const normName = String(skuName).trim();
  const byName = masterItems.find(m => String(m.name).trim() === normName);
  if (byName) return byName;
  const noSpace = normName.replace(/\s+/g, '');
  const byNoSpace = masterItems.find(m => String(m.name).replace(/\s+/g, '') === noSpace);
  if (byNoSpace) return byNoSpace;
 }
 return null;
 }
 function classifyCenterShipping(centerName, totalBoxesCeil, totalBoxesExact, hasManualBoxOverride = false) {
 const isRc = centerName.toUpperCase().includes('RC');
 if (isRc && !hasManualBoxOverride) {
  return {
  type: '밀크런',
  badgeClass: 'tag-milk-rc',
  label: '밀크런 (RC센터)',
  reason: `RC 포함 물류센터 (무조건 밀크런 출고)`
  };
 }
 const prefixReason = hasManualBoxOverride ? `실출고 입력 ${totalBoxesCeil}박스` : `총 ${totalBoxesCeil}박스`;
 if (totalBoxesCeil >= 10) {
  return {
  type: '밀크런',
  badgeClass: isRc ? 'tag-milk-rc' : 'tag-milk-box',
  label: '밀크런 · 10박스 이상',
  reason: `${prefixReason} (10박스 이상 밀크런)`
  };
 } else {
  return {
  type: '쉽먼트(택배)',
  badgeClass: 'tag-ship',
  label: '택배 · 9박스 이하',
  reason: `${prefixReason} (9박스 이하 쉽먼트)`
  };
 }
 }
 function getCenterDomKey(centerName) {
 return encodeURIComponent(String(centerName || '').trim()).replace(/[^a-zA-Z0-9_-]/g, '_');
 }
 function openCenterBoxOverrideInput(centerName, evt) {
 if (evt) evt.stopPropagation();
 document.querySelectorAll('.ship-inline-editor').forEach(el => { el.style.display = 'none'; });
 document.querySelectorAll('.ship-type-cell-wrap').forEach(el => { el.style.display = 'inline-flex'; });
 const domKey = getCenterDomKey(centerName);
 const dispEl = document.getElementById(`shipDisplay_${domKey}`);
 const editEl = document.getElementById(`shipEditor_${domKey}`);
 const inpEl = document.getElementById(`shipBoxInput_${domKey}`);
 if (dispEl && editEl) {
  dispEl.style.display = 'none';
  editEl.style.display = 'inline-flex';
  if (inpEl) {
  inpEl.focus();
  inpEl.select();
  }
 }
 }
 function cancelCenterBoxOverrideInput(centerName, evt) {
 if (evt) evt.stopPropagation();
 const domKey = getCenterDomKey(centerName);
 const dispEl = document.getElementById(`shipDisplay_${domKey}`);
 const editEl = document.getElementById(`shipEditor_${domKey}`);
 if (dispEl && editEl) {
  editEl.style.display = 'none';
  dispEl.style.display = 'inline-flex';
 }
 }
 function applyCenterActualBoxOverride(centerName, rawVal, keepPopup = false) {
 const cleanStr = String(rawVal === undefined || rawVal === null ? '' : rawVal).trim();
 if (cleanStr === '') {
  resetCenterActualBoxOverride(centerName);
  return;
 }
 const numVal = Math.round(Number(cleanStr));
 if (isNaN(numVal) || numVal < 0) {
  showToast('⚠️ 실출고 박스수량은 0 이상의 숫자로 입력해 주세요.');
  return;
 }
 centerActualBoxOverrides[centerName] = numVal;
 saveCenterActualBoxOverrides();
 const stat = latestCenterTotals && latestCenterTotals[centerName];
 const shipInfo = classifyCenterShipping(centerName, numVal, stat ? stat.boxesExactSum : numVal, true);
 processFiles({ skipLedgerUpsert: false, preserveCenterPopup: keepPopup ? centerName : null });
 showToast(`📦 [${centerName} 센터] 실출고 박스수량 ${formatNum(numVal)}박스 적용 → [${shipInfo.label}](으)로 변경되었습니다.`);
 }
 function resetCenterActualBoxOverride(centerName, evt, keepPopup = false) {
 if (evt) evt.stopPropagation();
 delete centerActualBoxOverrides[centerName];
 saveCenterActualBoxOverrides();
 processFiles({ skipLedgerUpsert: false, preserveCenterPopup: keepPopup ? centerName : null });
 const stat = latestCenterTotals && latestCenterTotals[centerName];
 const autoBx = stat ? stat.boxesCeilSum : 0;
 const shipInfo = classifyCenterShipping(centerName, autoBx, stat ? stat.boxesExactSum : autoBx, false);
 showToast(`↺ [${centerName} 센터] 자동계산 박스수(${formatNum(autoBx)}박스 · ${shipInfo.label})로 복원되었습니다.`);
 }
 function buildStandaloneWorkbook(sheetName, listRows, listActiveCenters, rowMode) {
 const wb = XLSX.utils.book_new();
 const ws = {};
 const headerStyle = {
  fill: { fgColor: { rgb: "1F4E78" } },
  font: { color: { rgb: "FFFFFF" }, bold: true, name: "맑은 고딕", sz: 10 },
  alignment: { horizontal: "center", vertical: "center" },
  border: {
  top: { style: "thin", color: { rgb: "D1D5DB" } },
  bottom: { style: "thin", color: { rgb: "D1D5DB" } },
  left: { style: "thin", color: { rgb: "D1D5DB" } },
  right: { style: "thin", color: { rgb: "D1D5DB" } }
  }
 };
 const centerHeaderStyle = {
  fill: { fgColor: { rgb: "2B6CB0" } },
  font: { color: { rgb: "FFFFFF" }, bold: true, name: "맑은 고딕", sz: 10 },
  alignment: { horizontal: "center", vertical: "center" },
  border: headerStyle.border
 };
 ws['A1'] = { t: 's', v: '입고가(VAT별도)', s: headerStyle };
 ws['B1'] = { t: 's', v: '납품가(VAT포함)', s: headerStyle };
 ws['C1'] = { t: 's', v: '상품명', s: headerStyle };
 const centerEndCol = Math.max(29, 3 + listActiveCenters.length - 1);
 const sumStartCol = centerEndCol + 1;
 listActiveCenters.forEach((cname, idx) => {
  const cIdx = 3 + idx;
  const addr = XLSX.utils.encode_cell({ r: 0, c: cIdx });
  ws[addr] = { t: 's', v: cname, s: centerHeaderStyle };
 });
 ['총 발주수량', '총 박스수', '매출합계(공급가)', '매출합계(VAT포함)', '매입합계(원가·VAT별도)', '수익금(공급가기준)', '수익률'].forEach((label, offset) => {
  ws[XLSX.utils.encode_cell({ r: 0, c: sumStartCol + offset })] = { t: 's', v: label, s: headerStyle };
 });
 let itemsToPlace = [];
 if (rowMode === 'active' || masterItems.length === 0) {
  const seenNames = new Set();
  listRows.forEach(row => {
  const skuId = String(row['SKU 번호'] || row['SKU ID'] || "").trim();
  const skuName = String(row['SKU 이름'] || row['상품명'] || "").trim();
  const confirmedQty = Number(row['확정수량'] || 0);
  if (confirmedQty > 0 && skuName) {
   const mItem = findMasterItem(skuId, skuName);
   const listPriceRaw = String(row['납품단가'] || row['단가'] || row['매입가'] || "0").replace(/,/g, '').trim();
   const listPrice = isNaN(Number(listPriceRaw)) ? 0 : Number(listPriceRaw);
   const fallbackCost = row.__unitCost !== undefined ? Number(row.__unitCost) : 0;
   const fallbackPrice = row.__unitPrice !== undefined ? Number(row.__unitPrice) : listPrice;
   const canonicalName = mItem ? mItem.name : skuName;
   if (!seenNames.has(canonicalName)) {
   seenNames.add(canonicalName);
   itemsToPlace.push({
    name: canonicalName,
    cost: (mItem && mItem.cost > 0) ? Number(mItem.cost) : fallbackCost,
    price: (mItem && mItem.price > 0) ? Number(mItem.price) : fallbackPrice
   });
   }
  }
  });
 } else {
  const seenNames = new Set();
  masterItems.forEach(m => {
  if (m.name && !seenNames.has(m.name)) {
   seenNames.add(m.name);
   itemsToPlace.push({
   name: m.name,
   cost: Number(m.cost || 0),
   price: Number(m.price || 0)
   });
  }
  });
  listRows.forEach(row => {
  const skuId = String(row['SKU 번호'] || row['SKU ID'] || "").trim();
  const skuName = String(row['SKU 이름'] || row['상품명'] || "").trim();
  const confirmedQty = Number(row['확정수량'] || 0);
  if (confirmedQty > 0 && skuName) {
   const mItem = findMasterItem(skuId, skuName);
   const canonicalName = mItem ? mItem.name : skuName;
   if (!seenNames.has(canonicalName)) {
   seenNames.add(canonicalName);
   itemsToPlace.push({
    name: canonicalName,
    cost: mItem && mItem.cost ? Number(mItem.cost) : (row.__unitCost || 0),
    price: mItem && mItem.price ? Number(mItem.price) : (row.__unitPrice || 0)
   });
   }
  }
  });
 }
 itemsToPlace.forEach((item, idx) => {
  const r = idx + 1;
  ws[XLSX.utils.encode_cell({ r, c: 0 })] = { t: 'n', v: item.cost || 0, z: '#,##0' };
  ws[XLSX.utils.encode_cell({ r, c: 1 })] = { t: 'n', v: item.price || 0, z: '#,##0' };
  ws[XLSX.utils.encode_cell({ r, c: 2 })] = { t: 's', v: item.name };
 });
 const lastRow = Math.max(itemsToPlace.length + 5, 6);
 const lastColIdx = sumStartCol + 6;
 ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: lastRow, c: lastColIdx } });
 const cols = [
  { wch: 14 },
  { wch: 14 },
  { wch: 42 }
 ];
 for (let c = 3; c <= centerEndCol; c++) {
  cols.push({ wch: c < 3 + listActiveCenters.length ? 11 : 6 });
 }
 cols.push(
  { wch: 12 },
  { wch: 11 },
  { wch: 16 },
  { wch: 16 },
  { wch: 18 },
  { wch: 16 },
  { wch: 10 }
 );
 ws['!cols'] = cols;
 XLSX.utils.book_append_sheet(wb, ws, sheetName);
 return { wb, maxProductRowIdx: itemsToPlace.length, centerEndCol };
 }
 