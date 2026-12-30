function showConfirmModal(title, message, onConfirm) {
 document.getElementById('confirmModalTitle').textContent = title;
 document.getElementById('confirmModalMessage').textContent = message;
 confirmResolver = onConfirm;
 document.getElementById('confirmModal').style.display = 'flex';
 }
 function closeConfirmModal(confirmed) {
 document.getElementById('confirmModal').style.display = 'none';
 if (confirmed && typeof confirmResolver === 'function') { confirmResolver(); }
 confirmResolver = null;
 }
 function openVersionNotesModal() {
 const m = document.getElementById('versionNotesModal');
 if (m) m.style.display = 'flex';
 }
 function closeVersionNotesModal() {
 const m = document.getElementById('versionNotesModal');
 if (m) m.style.display = 'none';
 }
  function safeGetStorage(key) {
 try {
  return localStorage.getItem(key);
 } catch (e) {
  return null;
 }
 }
 function safeSetStorage(key, val) {
 try {
  localStorage.setItem(key, val);
   return true;
  } catch (e) {
   if (!safeSetStorage.warningShown) {
    safeSetStorage.warningShown = true;
    if (document.body) showToast('⚠️ 브라우저 저장에 실패했습니다. 통합 백업을 내려받아 보관해 주세요.');
   }
   return false;
  }
 }
 function formatLocalTodayYmd() {
 const d = new Date();
 const y = d.getFullYear();
 const m = String(d.getMonth() + 1).padStart(2, '0');
 const day = String(d.getDate()).padStart(2, '0');
 return `${y}-${m}-${day}`;
 }
  function formatLocalDateYmd(date) {
  if (!(date instanceof Date) || isNaN(date.getTime())) return formatLocalTodayYmd();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
 function syncHeaderRefDateUI() {
 const inp = document.getElementById('headerRefDateInput');
 if (!referenceLastModifiedDate) { referenceLastModifiedDate = safeGetStorage('jalnet_coupang_ref_date_v51') || formatLocalTodayYmd(); }
 if (inp) inp.value = referenceLastModifiedDate;
 }
 function onHeaderRefDateChange(val) {
 const clean = String(val || '').trim() || formatLocalTodayYmd();
 referenceLastModifiedDate = clean;
 safeSetStorage('jalnet_coupang_ref_date_v51', clean);
 safeSetStorage('jalnet_coupang_last_updated_ts', String(Date.now()));
 showToast(`📅 최종수정일이 [${clean}](으)로 변경되었습니다.`);
 }
 function markLocalStateUpdated() {
 safeSetStorage('jalnet_coupang_last_updated_ts', String(Date.now()));
 referenceLastModifiedDate = formatLocalTodayYmd();
 safeSetStorage('jalnet_coupang_ref_date_v51', referenceLastModifiedDate);
 syncHeaderRefDateUI();
 }
 function filterTableByHay(inpId, btnId, rowSel, matches = null) {
 const inp = document.getElementById(inpId), clearBtn = document.getElementById(btnId);
 const q = (inp ? inp.value : '').trim().toLowerCase();
 if (clearBtn) clearBtn.style.display = q ? 'inline-flex' : 'none';
 let visible=0;
 document.querySelectorAll(rowSel).forEach(tr => {
  if(matches && !matches(tr)){tr.style.display="none";return;}
  const hay = (tr.getAttribute('data-search-hay') || tr.textContent || '').toLowerCase();
  const show=!q || hay.includes(q);
  if(show)visible++;
  tr.style.display = show ? '' : 'none';
 });
 return visible;
 }
 function clearTableSearchInput(inpId, filterFn) {
 const inp = document.getElementById(inpId);
 if (inp) { inp.value = ''; inp.focus(); }
 filterFn();
 }
 function filterCenterSummaryTable() { filterTableByHay('centerSummarySearchInput', 'btnClearCenterSummarySearch', '#centerSummaryTable tbody tr'); }
 function clearCenterSummarySearch() { clearTableSearchInput('centerSummarySearchInput', filterCenterSummaryTable); }
 function filterProdDetailTable() {
  const only=document.getElementById('cp-short-only')?.getAttribute('aria-pressed')==='true';
  let count=0;
  const visible=filterTableByHay('prodDetailSearchInput','btnClearProdDetailSearch','#productDetailTable>tbody>tr',tr=>{
   const shortage=tr.hasAttribute('data-shortage');
   if(shortage)count++;
   return !only||shortage;
  });
  const badge=document.querySelector('#cp-short-only span');
  if(badge)badge.textContent=count;
  const empty=document.getElementById('cp-short-empty');
  if(empty){
   empty.hidden=!only||visible>0;
   empty.textContent=empty.hidden?'':count?'검색 조건에 맞는 부족 상품이 없습니다.':'재고 부족으로 판정된 상품이 없습니다.';
  }
 }
 function clearProdDetailSearch() { clearTableSearchInput('prodDetailSearchInput', filterProdDetailTable); }
 function saveCenterItemRemarks() {
 safeSetStorage('jalnet_coupang_center_remarks_v5', JSON.stringify(centerItemRemarks || {}));
 safeSetStorage('jalnet_coupang_product_remarks_v5', JSON.stringify(productRemarks || {}));
 markLocalStateUpdated();
 }
 function saveCenterActualBoxOverrides() {
 safeSetStorage('jalnet_coupang_center_box_overrides_v52', JSON.stringify(centerActualBoxOverrides || {}));
 markLocalStateUpdated();
 }
 function savePoHistoryByDate() {
 safeSetStorage('jalnet_coupang_po_history_v51', JSON.stringify(poHistoryByDate || {}));
 }
 function getPoHistoryKey(dateStr, centerName, keyToken) {
 return `${String(dateStr || '').trim()}__${String(centerName || '').trim()}__${String(keyToken || '').trim()}`;
 }
 function recordRowsIntoPoHistory(rows, fallbackDate = '') {
 if (!Array.isArray(rows) || rows.length === 0) return;
 let changed = false;
 rows.forEach(row => {
  const confirmedQty = Number(row['확정수량'] || 0);
  const center = String(row['물류센터'] || '').trim();
  const skuId = String(row['SKU 번호'] || row['SKU ID'] || '').trim();
  const skuName = String(row['SKU 이름'] || row['상품명'] || '').trim();
  const rowPo = extractRowPoNumber(row);
  if (confirmedQty <= 0 || !center || !skuName || !rowPo || rowPo === '-') return;
  const dStr = extractRowDate(row, row.__resolvedDate || fallbackDate);
  if (!dStr) return;
  const mItem = findMasterItem(skuId, skuName);
  const canonicalName = mItem ? mItem.name : skuName;
  const resolvedSku = (mItem && mItem.skuId) ? String(mItem.skuId).trim() : skuId;
  const poParts = String(rowPo).split(/[,/]+/).map(s => s.trim()).filter(s => s && s !== '-');
  if (poParts.length === 0) return;
  [canonicalName, skuName, resolvedSku].filter(Boolean).forEach(tok => {
  const hk = getPoHistoryKey(dStr, center, tok);
  if (!Array.isArray(poHistoryByDate[hk])) poHistoryByDate[hk] = [];
  poParts.forEach(p => {
   if (!poHistoryByDate[hk].includes(p)) {
   poHistoryByDate[hk].push(p);
   changed = true;
   }
  });
  });
 });
 if (changed) savePoHistoryByDate();
 }
 function backfillDateLedgerPoFromHistory() {
 if (!Array.isArray(dateLedgerRecords) || dateLedgerRecords.length === 0) return;
 let updated = false;
 dateLedgerRecords.forEach(rec => {
  if (!rec || !Array.isArray(rec.itemsSummary)) return;
  rec.itemsSummary.forEach(it => {
  if (!it.poByCenter || typeof it.poByCenter !== 'object') it.poByCenter = {};
  Object.keys(it.byCenter || {}).forEach(cName => {
   if (Array.isArray(it.poRowsByCenter?.[cName])) return;
   const existingPos = it.poByCenter[cName];
   if (Array.isArray(existingPos) && existingPos.length > 0) return;
   const k1 = getPoHistoryKey(rec.date, cName, it.name);
   const k2 = it.skuId ? getPoHistoryKey(rec.date, cName, it.skuId) : '';
   const foundPos = (poHistoryByDate[k1] && poHistoryByDate[k1].length > 0)
   ? poHistoryByDate[k1]
   : (k2 && poHistoryByDate[k2] && poHistoryByDate[k2].length > 0 ? poHistoryByDate[k2] : null);
   if (foundPos && foundPos.length > 0) {
   it.poByCenter[cName] = [...foundPos];
   updated = true;
   }
  });
  });
 });
 if (updated) { safeSetStorage('jalnet_coupang_date_records_v1', JSON.stringify(dateLedgerRecords)); }
 }
 function saveSettledOrderSignatures() {
  settledOrderSignatures = Array.from(new Set((settledOrderSignatures || []).filter(x => typeof x === 'string' && x))).slice(-500);
  safeSetStorage('jalnet_coupang_settled_orders_v1', JSON.stringify(settledOrderSignatures));
 }
 function computeLegacyOrderRowsSignature(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return '';
  const fallbackDate = (document.getElementById('defaultDateInput') && document.getElementById('defaultDateInput').value) || formatLocalTodayYmd();
  const aggMap = {};
  rows.forEach(row => {
   const confirmedQty = Number(row['확정수량'] || 0);
   const center = String(row['물류센터'] || '').trim();
   const skuId = String(row['SKU 번호'] || row['SKU ID'] || '').trim();
   const skuName = String(row['SKU 이름'] || row['상품명'] || '').trim();
   if (confirmedQty <= 0 || !center || !skuName) return;
   const dStr = extractRowDate(row, row.__resolvedDate || fallbackDate);
   const mItem = findMasterItem(skuId, skuName);
   const canonicalName = mItem ? String(mItem.name || '').trim() : skuName;
   const key = `${dStr}|${center}|${canonicalName}`;
   aggMap[key] = (aggMap[key] || 0) + confirmedQty;
  });
  const entries = Object.entries(aggMap)
   .filter(([, q]) => q > 0)
   .sort((a, b) => a[0].localeCompare(b[0]))
   .map(([k, q]) => `${k}=${q}`);
  return entries.length > 0 ? entries.join(';') : '';
 }
 // v2 signatures include PO identity. Do not assume a legacy date/center/item/qty
 // signature proves the same order has shipped.
 function computeOrderRowsSignature(rows) {
  if (!Array.isArray(rows) || !rows.length) return '';
  const fallbackDate = document.getElementById('defaultDateInput')?.value || formatLocalTodayYmd();
  const grouped = new Map();
  for (const row of rows) {
   const qty = Number(row['확정수량'] || 0);
   const center = String(row['물류센터'] || '').trim();
   const skuId = String(row['SKU 번호'] || row['SKU ID'] || '').trim();
   const name = String(row['SKU 이름'] || row['상품명'] || '').trim();
   if (!(qty > 0)) continue;
   if (!Number.isFinite(qty) || !center || (!name && !skuId)) return '';
   const date = extractRowDate(row, row.__resolvedDate || fallbackDate);
   const po = [...new Set(extractRowPoNumber(row).split(/[,/]+/).map(v=>v.trim()).filter(v=>v && v !== '-'))].sort();
   if (!po.length) return '';
   const item = findMasterItem(skuId, name);
   const itemKey = (skuId === '-' ? '' : skuId) || String(item?.skuId || '').trim() || String(item?.name || name).trim();
   const key = JSON.stringify([date, center, itemKey, po]);
   grouped.set(key, (grouped.get(key) || 0) + qty);
  }
  return grouped.size ? 'po:v2:' + JSON.stringify([...grouped.entries()].sort((a,b)=>a[0].localeCompare(b[0]))) : '';
 }
 function hasLegacySettlementMatch(rows) {
  const legacy = computeLegacyOrderRowsSignature(rows);
  return Boolean(legacy && settledOrderSignatures.includes(legacy) && !isOrderRowsSettled(rows));
 }
 function markOrderRowsSettled(rows, settled = true) {
  const sig = computeOrderRowsSignature(rows);
  if (!sig) return;
  if (settled) {
   if (!settledOrderSignatures.includes(sig)) {
    settledOrderSignatures.push(sig);
   }
  } else {
   settledOrderSignatures = settledOrderSignatures.filter(x => x !== sig);
  }
  saveSettledOrderSignatures();
 }
 function isOrderRowsSettled(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return false;
  const sig = computeOrderRowsSignature(rows);
  return Boolean(sig && settledOrderSignatures.includes(sig));
 }
 function toggleCurrentOrderStockSettled(nextVal) {
  isCurrentOrderStockSettled = (typeof nextVal === 'boolean') ? nextVal : !isCurrentOrderStockSettled;
  if (Array.isArray(uploadedListRows) && uploadedListRows.length > 0) {
   markOrderRowsSettled(uploadedListRows, isCurrentOrderStockSettled);
  }
  if (listWb || uploadedListRows.length > 0) {
   processFiles({ skipLedgerUpsert: true });
  } else {
   renderMasterTable();
  }
  showToast(isCurrentOrderStockSettled
   ? '✅ 현재 발주건을 [출고(납품) 완료] 처리하여 재고 대조에서 제외했습니다.'
   : '🔄 현재 발주건의 창고 재고 대조 및 벤타 매입 계산을 다시 활성화했습니다.');
 }
 function buildCurrentStatePayload() {
 return {
  version: "6.1",
  savedAt: Date.now(),
  referenceLastModifiedDate: referenceLastModifiedDate || formatLocalTodayYmd(),
  exportedAt: new Date().toISOString(),
  masterItems: masterItems || [],
  inventoryItems: inventoryItems || [],
  dateLedgerRecords: dateLedgerRecords || [],
  logisticsInfoRecords: logisticsInfoRecords || [],
  centerItemRemarks: centerItemRemarks || {},
  productRemarks: productRemarks || {},
  centerActualBoxOverrides: centerActualBoxOverrides || {},
  poHistoryByDate: poHistoryByDate || {},
   deductedOrderSignatures: deductedOrderSignatures || [],
   settledOrderSignatures: settledOrderSignatures || [],
  currentSession: {
  settlementVersion: 2,
  settledSignature: isCurrentOrderStockSettled ? computeOrderRowsSignature(uploadedListRows) : '',
  uploadedListRows: uploadedListRows || [],
  uploadedListFileNames: uploadedListFileNames || [],
  activeLoadedLedgerDate: activeLoadedLedgerDate || null,
  isCurrentOrderStockSettled: Boolean(isCurrentOrderStockSettled),
  options: {
   sheetName: historyPreviewRecord?.fields?.sheetNameInput ?? (document.getElementById('sheetNameInput') ? document.getElementById('sheetNameInput').value : '납품자료'),
   defaultDate: historyPreviewRecord?.fields?.defaultDateInput ?? (document.getElementById('defaultDateInput') ? document.getElementById('defaultDateInput').value : ''),
   rowMode: historyPreviewRecord?.fields?.selRowMode ?? (document.getElementById('selRowMode') ? document.getElementById('selRowMode').value : 'active'),
   vatDisplayMode: historyPreviewRecord?.fields?.selVatDisplayMode ?? (document.getElementById('selVatDisplayMode') ? document.getElementById('selVatDisplayMode').value : 'supply'),
   onlyListCenters: document.getElementById('chkOnlyListCenters') ? document.getElementById('chkOnlyListCenters').checked : true,
   autoSaveDateLedger: document.getElementById('chkAutoSaveDateLedger') ? document.getElementById('chkAutoSaveDateLedger').checked : true,
   includeRaw: document.getElementById('chkIncludeRaw') ? document.getElementById('chkIncludeRaw').checked : true
  }
  }
 };
 }
 