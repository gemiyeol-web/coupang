async function saveFileNativeFirst({
  fileName,
  data,
  isBinary = false,
  description = '파일',
  mimeType = 'application/octet-stream',
  ext = 'txt',
  successMsg = '',
  cancelMsg = '파일 저장을 취소했습니다.'
 }) {
  if (window.zdSaveDownload) return window.zdSaveDownload(fileName,new Blob([data],{type:mimeType}));
  const cleanExt = String(ext || '').replace(/^\./, '').toLowerCase();
  const tauri = window.__TAURI__;
  const tauriDialog = tauri && tauri.dialog;
  const tauriFs = tauri && tauri.fs;
  if (typeof (tauriDialog && tauriDialog.save) === 'function' && tauriFs) {
   let selectedPath = null;
   let dialogOpened = false;
   try {
    selectedPath = await tauriDialog.save({
     defaultPath: fileName,
     filters: [{ name: description, extensions: [cleanExt] }]
    });
    dialogOpened = true;
   } catch (dialogErr) {
    console.warn('Tauri dialog.save fallback:', dialogErr);
   }
   if (dialogOpened) {
    if (!selectedPath) {
     showToast(cancelMsg);
     return 'cancelled';
    }
    try {
     if (isBinary) {
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
      if (typeof tauriFs.writeFile === 'function') await tauriFs.writeFile(selectedPath, bytes);
      else if (typeof tauriFs.writeBinaryFile === 'function') await tauriFs.writeBinaryFile(selectedPath, bytes);
      else throw new Error('Tauri 바이너리 쓰기 API를 찾을 수 없습니다.');
     } else {
      const textContent = String(data === undefined || data === null ? '' : data);
      if (typeof tauriFs.writeTextFile === 'function') await tauriFs.writeTextFile(selectedPath, textContent);
      else if (typeof tauriFs.writeFile === 'function') await tauriFs.writeFile(selectedPath, new TextEncoder().encode(textContent));
      else throw new Error('Tauri 텍스트 쓰기 API를 찾을 수 없습니다.');
     }
     if (successMsg) showToast(successMsg);
     return 'saved';
    } catch (writeErr) {
     console.error('Tauri fs write failed:', writeErr);
     showToast(`⚠️ 파일 저장 실패(Tauri fs 권한 확인 필요): ${writeErr && writeErr.message ? writeErr.message : writeErr}`);
     return 'cancelled';
    }
   }
  }
  const blob = new Blob([data], { type: mimeType });
  if (window.showSaveFilePicker) {
   try {
    const fileHandle = await window.showSaveFilePicker({
     suggestedName: fileName,
     types: [{ description, accept: { [String(mimeType || 'application/octet-stream').split(';')[0].trim() || 'application/octet-stream']: [`.${cleanExt}`] } }]
    });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
    if (successMsg) showToast(successMsg);
    return 'saved';
   } catch (pickerErr) {
    if (pickerErr && pickerErr.name === 'AbortError') {
     showToast(cancelMsg);
     return 'cancelled';
    }
    console.warn('showSaveFilePicker fallback:', pickerErr);
   }
  }
  const blobUrl = URL.createObjectURL(blob);
  const dlAnchor = document.createElement('a');
  dlAnchor.href = blobUrl;
  dlAnchor.download = fileName;
  document.body.appendChild(dlAnchor);
  dlAnchor.click();
  document.body.removeChild(dlAnchor);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  showToast(`📥 [${fileName}] 다운로드를 시작했습니다. 저장 창 또는 다운로드 폴더를 확인하세요.`);
  return 'fallback';
 }
 async function saveWorkbookFile(wb, fileName, successMsg = '') {
  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return await saveFileNativeFirst({
   fileName,
   data: new Uint8Array(wbout),
   isBinary: true,
   description: 'Excel 통합 문서',
   mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
   ext: 'xlsx',
   successMsg,
   cancelMsg: '엑셀 파일 저장을 취소했습니다.'
  });
 }
 async function exportSelfContainedHtml() {
 const payload = buildCurrentStatePayload();
 const safeJson = JSON.stringify(payload).replace(/<\//g, '<\\/');
 const liveScriptEl = document.getElementById('embeddedStateData');
 if (liveScriptEl) { liveScriptEl.textContent = safeJson; }
 const clone = document.documentElement.cloneNode(true);
 const prefs=clone.querySelector('#cp-convert-prefs');
 if(prefs){prefs.hidden=true;clone.querySelector('#converterTab .options').append(prefs)}
 clone.querySelectorAll('[data-choice]').forEach(group=>group.replaceChildren());
 clone.querySelectorAll('#cp-rail,#cp-heading,#cp-settings').forEach(el=>el.remove());
 clone.classList.remove('cp-ready','cp-mini','cp-white-blue');
 const cloneScript = clone.querySelector('#embeddedStateData');
 if (cloneScript) { cloneScript.textContent = safeJson; }


 const cloneModal = clone.querySelector('#confirmModal');
 if (cloneModal) cloneModal.style.display = 'none';
 const cloneVerModal = clone.querySelector('#versionNotesModal');
 if (cloneVerModal) cloneVerModal.style.display = 'none';
 const cloneLogModal = clone.querySelector('#logisticsInfoModal');
 if (cloneLogModal) cloneLogModal.style.display = 'none';
 const clonePopup = clone.querySelector('#floatingHoverPopup');
 if (clonePopup) clonePopup.style.display = 'none';
 clone.querySelector('#cp-item-shade').hidden=true;
 clone.querySelector('#cp-box-dialog').removeAttribute('open');
 const cloneAlert = clone.querySelector('#alertContainer');
 if (cloneAlert) cloneAlert.innerHTML = '';
 clone.querySelector('#cp-recent').replaceChildren();
 clone.querySelector('#cs-report').replaceChildren();
 clone.querySelector('#cs-summary').replaceChildren();
 const cloneDash = clone.querySelector('#dateSummaryDashboard');
 if (cloneDash) cloneDash.innerHTML = '';
 // A saved HTML must bootstrap the live converter, even when exported in history mode.
 const cloneHistory = clone.querySelector('#historyPreviewPanel');
 if(historyPreviewRecord?.live){
  cloneHistory.replaceChildren();
  cloneHistory.after(historyPreviewRecord.live.cloneNode(true));
  clone.querySelector('#converterTab').prepend(cloneHistory);
  clone.querySelector('#defaultDateInput').readOnly=false;
  clone.querySelector('#alertContainer').replaceChildren();
 }
 const cloneRes = clone.querySelector('#resultSection');
 if (cloneHistory) { cloneHistory.hidden = true; cloneHistory.replaceChildren(); }
 clone.querySelector('#converterTab')?.classList.remove('cp-history-preview','cp-history-conversion');
    clone.querySelector('#zd-notices')?.remove();
 if (cloneRes) cloneRes.style.display = 'none';
    clone.querySelector('.cp-order-panel').hidden=true;
    clone.querySelector('#dropList').hidden=false;
    clone.querySelector('#dropList').classList.remove('dragover','loaded');
    clone.querySelector('#statusList').textContent='';
 ['#centerSummaryTable tbody', '#productDetailTable tbody', '#tabDateSummaryTable tbody', '#masterTable tbody', '#logisticsInfoTable tbody'].forEach(sel => {
  const tb = clone.querySelector(sel);
  if (tb) tb.innerHTML = '';
 });
 const fullHtml = '<!DOCTYPE html>\n' + clone.outerHTML;
 const refDay = referenceLastModifiedDate || formatLocalTodayYmd();
 await saveFileNativeFirst({
  fileName: `잘넷_쿠팡납품변환기_v6.13.1_이어하기_${refDay}.html`,
  data: fullHtml,
  isBinary: false,
  description: 'HTML 파일',
  mimeType: 'text/html;charset=utf-8',
  ext: 'html',
  successMsg: `🌐 다른 PC 이어하기용 HTML 저장 완료! (품목 ${masterItems.length}종 · 재고 ${inventoryItems.length}종 · 실적 ${dateLedgerRecords.length}일 포함)`,
  cancelMsg: 'HTML 파일 저장을 취소했습니다.'
 });
 }
 async function exportFullBackup() {
 const backupPayload = buildCurrentStatePayload();
 const today = formatLocalTodayYmd();
 await saveFileNativeFirst({
  fileName: `잘넷_쿠팡납품_통합백업_${today}.json`,
  data: JSON.stringify(backupPayload, null, 2),
  isBinary: false,
  description: 'JSON 백업 파일',
  mimeType: 'application/json;charset=utf-8',
  ext: 'json',
  successMsg: `💾 통합 백업 저장 완료 (품목 ${masterItems.length}종 · 실적 ${dateLedgerRecords.length}일)`,
  cancelMsg: '통합 백업 저장을 취소했습니다.'
 });
 }
 function applyRestoredState(parsed, sourceLabel) {
 closeHistoryPreview();
 if (!parsed || (!Array.isArray(parsed.masterItems) && !Array.isArray(parsed.dateLedgerRecords) && !Array.isArray(parsed.inventoryItems) && !Array.isArray(parsed.logisticsInfoRecords))) {
  showToast('⚠️ 복원할 수 있는 유효한 데이터가 없습니다.');
  return false;
 }
 if (Array.isArray(parsed.masterItems)) {
  masterItems = parsed.masterItems.filter(m => m && hasValidSkuId(m.skuId));
  saveMasterItems();
 }
 if (Array.isArray(parsed.inventoryItems)) {
  inventoryItems = parsed.inventoryItems;
  saveInventoryItems();
 }
 if (Array.isArray(parsed.dateLedgerRecords)) {
  dateLedgerRecords = parsed.dateLedgerRecords.map(normalizeDateRecord);
  saveDateLedger();
 }
 if (Array.isArray(parsed.logisticsInfoRecords)) {
  logisticsInfoRecords = parsed.logisticsInfoRecords.map(normalizeLogisticsInfoRecord).filter(x => x["점포"]);
  saveLogisticsInfoRecords();
 }
 if (parsed.referenceLastModifiedDate) {
  referenceLastModifiedDate = String(parsed.referenceLastModifiedDate).trim();
  safeSetStorage('jalnet_coupang_ref_date_v51', referenceLastModifiedDate);
  syncHeaderRefDateUI();
 }
 if (parsed.productRemarks && typeof parsed.productRemarks === 'object') { productRemarks = parsed.productRemarks; }
 if (parsed.centerItemRemarks && typeof parsed.centerItemRemarks === 'object') {
  centerItemRemarks = parsed.centerItemRemarks;
  saveCenterItemRemarks();
 }
 if (parsed.centerActualBoxOverrides && typeof parsed.centerActualBoxOverrides === 'object') {
  centerActualBoxOverrides = parsed.centerActualBoxOverrides;
  saveCenterActualBoxOverrides();
 }
 if (parsed.poHistoryByDate && typeof parsed.poHistoryByDate === 'object') {
  poHistoryByDate = { ...(poHistoryByDate || {}), ...parsed.poHistoryByDate };
  savePoHistoryByDate();
 }
  if (Array.isArray(parsed.deductedOrderSignatures)) {
   deductedOrderSignatures = parsed.deductedOrderSignatures.filter(x => typeof x === 'string').slice(-1000);
   safeSetStorage('jalnet_coupang_deduction_history_v1', JSON.stringify(deductedOrderSignatures));
   lastDeductedSignature = null;
  }
  if (Array.isArray(parsed.settledOrderSignatures)) {
   settledOrderSignatures = Array.from(new Set([...settledOrderSignatures, ...parsed.settledOrderSignatures.filter(x => typeof x === 'string')])).slice(-500);
   saveSettledOrderSignatures();
  }
 if (parsed.currentSession && typeof parsed.currentSession === 'object') {
  const sess = parsed.currentSession;
  if (sess.options) {
  const opt = sess.options;
  if (opt.sheetName !== undefined && document.getElementById('sheetNameInput')) { document.getElementById('sheetNameInput').value = opt.sheetName; }
  if (opt.defaultDate && document.getElementById('defaultDateInput')) { document.getElementById('defaultDateInput').value = opt.defaultDate; }
  if (opt.rowMode && document.getElementById('selRowMode')) { document.getElementById('selRowMode').value = opt.rowMode; }
  if (opt.vatDisplayMode && document.getElementById('selVatDisplayMode')) { document.getElementById('selVatDisplayMode').value = opt.vatDisplayMode; }
  if (typeof opt.onlyListCenters === 'boolean' && document.getElementById('chkOnlyListCenters')) { document.getElementById('chkOnlyListCenters').checked = opt.onlyListCenters; }
  if (typeof opt.autoSaveDateLedger === 'boolean' && document.getElementById('chkAutoSaveDateLedger')) { document.getElementById('chkAutoSaveDateLedger').checked = opt.autoSaveDateLedger; }
  if (typeof opt.includeRaw === 'boolean' && document.getElementById('chkIncludeRaw')) { document.getElementById('chkIncludeRaw').checked = opt.includeRaw; }
  syncConversionModes();
  saveConversionPrefs();
  }
  if (Array.isArray(sess.uploadedListRows) && sess.uploadedListRows.length > 0) {
  uploadedListRows = sess.uploadedListRows;
  recordRowsIntoPoHistory(uploadedListRows);
  backfillDateLedgerPoFromHistory();
  uploadedListFileNames = Array.isArray(sess.uploadedListFileNames) ? sess.uploadedListFileNames : ['이전_작업_데이터'];
  activeLoadedLedgerDate = sess.activeLoadedLedgerDate || null;
  isCurrentOrderStockSettled = !activeLoadedLedgerDate && (isOrderRowsSettled(uploadedListRows) ||
    (sess.settlementVersion === 2 && sess.isCurrentOrderStockSettled === true && sess.settledSignature === computeOrderRowsSignature(uploadedListRows)));
  // Restoring a session is not an explicit shipment confirmation.
  // Do not create settlement signatures from restored historical rows.
  const dropEl = document.getElementById('dropList');
  const statusEl = document.getElementById('statusList');
  if (dropEl && statusEl) {
   dropEl.classList.add('loaded');
   statusEl.style.color = 'var(--success)';
   statusEl.textContent = activeLoadedLedgerDate
   ? `✅ [${activeLoadedLedgerDate}] 저장된 실적 데이터 복원됨 (${uploadedListRows.length}행)`
   : `✅ 저장된 발주 LIST 복원됨 (${uploadedListFileNames.join(', ')} / ${uploadedListRows.length}행)`;
  }

  processFiles({ skipLedgerUpsert: true });
  }
 }
 if (parsed.referenceLastModifiedDate) {
  referenceLastModifiedDate = String(parsed.referenceLastModifiedDate).trim();
  safeSetStorage('jalnet_coupang_ref_date_v51', referenceLastModifiedDate);
  syncHeaderRefDateUI();
 }
 renderInventoryDatalist();
 renderMasterTable();
 renderAllDateTables();
 renderLogisticsInfoTable();
 if (sourceLabel) {
  showToast(`✅ ${sourceLabel} 복원 완료! (품목 ${masterItems.length}종 · 재고 ${inventoryItems.length}종 · 실적 ${dateLedgerRecords.length}일)`);
 }
 return true;
 }
 