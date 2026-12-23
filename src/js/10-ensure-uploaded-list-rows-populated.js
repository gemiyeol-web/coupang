function ensureUploadedListRowsPopulated() {
 if ((!uploadedListRows || uploadedListRows.length === 0) && listWb) {
  const listSheet = listWb.Sheets[listWb.SheetNames[0]];
  uploadedListRows = XLSX.utils.sheet_to_json(listSheet, { defval: "" });
 }
 }
 function matchesRowCenterAndProduct(row, centerName, prodName, skuId) {
 const rCenter = String(row['물류센터'] || "").trim();
 if (rCenter !== String(centerName || "").trim()) return false;
 const rSkuId = String(row['SKU 번호'] || row['SKU ID'] || "").trim();
 const rSkuName = String(row['SKU 이름'] || row['상품명'] || "").trim();
 const mItem = findMasterItem(rSkuId, rSkuName);
 const canonical = mItem ? mItem.name : rSkuName;
 if (skuId && skuId !== '-' && rSkuId && rSkuId === String(skuId).trim()) return true;
 if (canonical === prodName || rSkuName === prodName) return true;
 if (canonical.replace(/\s+/g, '') === String(prodName || '').replace(/\s+/g, '')) return true;
 return false;
 }
 function updateCenterItemRemark(centerName, prodName, remarkVal) {
 const k = getCenterRemarkKey(centerName, prodName);
 const val = String(remarkVal || '').trim();
 if (val) { centerItemRemarks[k] = val; } else {
  delete centerItemRemarks[k];
 }
 const mItem = findMasterItem('', prodName);
 const canonicalName = (mItem && mItem.name) ? String(mItem.name).trim() : String(prodName || '').trim();
 if (val) {
  productRemarks[canonicalName] = val;
  if (mItem) {
  mItem.remark = val;
  saveMasterItems();
  }
 } else {
  const suffix = `__${canonicalName}`;
  const remainingNotes = [];
  Object.entries(centerItemRemarks || {}).forEach(([ck, cv]) => {
  if (ck !== k && ck.endsWith(suffix) && String(cv || '').trim() !== '') { remainingNotes.push(String(cv).trim()); }
  });
  const nextProdRem = remainingNotes.length > 0 ? remainingNotes[0] : '';
  if (nextProdRem) productRemarks[canonicalName] = nextProdRem;
  else delete productRemarks[canonicalName];
  if (mItem) {
  mItem.remark = nextProdRem;
  saveMasterItems();
  }
 }
 saveCenterItemRemarks();
 ensureUploadedListRowsPopulated();
 uploadedListRows.forEach(row => {
  if (matchesRowCenterAndProduct(row, centerName, prodName, '')) { row['비고'] = val; }
 });
 processFiles({ skipLedgerUpsert: false, preserveCenterPopup: centerName });
 renderMasterTable();
 showToast(val ? `📝 [${centerName} · ${prodName}] 비고가 저장되어 리스트와 연동되었습니다.` : `📝 [${centerName} · ${prodName}] 비고가 삭제되었습니다.`);
 }
 function updateCenterItemQtyFromPopup(centerName, prodName, skuId, rawNewQty) {
 const newQty = Math.round(Number(rawNewQty));
 if (isNaN(newQty) || newQty < 0) {
  showToast('⚠️ 유효한 납품수량(0 이상 숫자)을 입력해 주세요.');
  return;
 }
 if (newQty === 0) {
  deleteCenterItemFromPopup(centerName, prodName, skuId);
  return;
 }
 ensureUploadedListRowsPopulated();
 let matchedRows = uploadedListRows.filter(row => matchesRowCenterAndProduct(row, centerName, prodName, skuId));
 if (matchedRows.length > 0) {
  const combinedPos = [];
  matchedRows.forEach(r => {
  const p = extractRowPoNumber(r);
  if (p && p !== '-' && !combinedPos.includes(p)) combinedPos.push(p);
  });
  if (combinedPos.length > 0) {
  matchedRows[0]['발주번호'] = combinedPos.join(', ');
  matchedRows[0].__poNumber = combinedPos.join(', ');
  }
  matchedRows[0]['확정수량'] = newQty;
  for (let i = 1; i < matchedRows.length; i++) {
  matchedRows[i]['확정수량'] = 0;
  }
 }
 processFiles({ skipLedgerUpsert: false, preserveCenterPopup: centerName });
 showToast(`✅ [${centerName}] ${prodName} 납품수량이 ${formatNum(newQty)}개로 수정되었습니다.`);
 }
 function updateCenterItemBoxCapFromPopup(centerName, prodName, skuId, rawBoxCap) {
 const newCap = Math.max(1, Math.round(Number(rawBoxCap || 1)));
 const mItem = findMasterItem(skuId === '-' ? '' : skuId, prodName);
 if (mItem) {
  mItem.boxQty = newCap;
  mItem.innerQty = newCap;
  saveMasterItems();
 }
 ensureUploadedListRowsPopulated();
 uploadedListRows.forEach(row => {
  if (matchesRowCenterAndProduct(row, centerName, prodName, skuId)) { row.__boxQty = newCap; }
 });
 processFiles({ skipLedgerUpsert: false, preserveCenterPopup: centerName });
 renderMasterTable();
 showToast(`📦 [${prodName}] 박스 입수량이 ${formatNum(newCap)}개로 수정되어 박스수가 재계산되었습니다.`);
 }
 function deleteCenterItemFromPopup(centerName, prodName, skuId) {
 showConfirmModal(
  '센터 납품 품목 삭제',
  `[${centerName} 센터]에서 [${prodName}] 품목 납품 내역을 삭제(0개 처리)하시겠습니까?`,
  () => {
  ensureUploadedListRowsPopulated();
  uploadedListRows.forEach(row => {
   if (matchesRowCenterAndProduct(row, centerName, prodName, skuId)) { row['확정수량'] = 0; }
  });
  const remKey = getCenterRemarkKey(centerName, prodName);
  delete centerItemRemarks[remKey];
  saveCenterItemRemarks();
  processFiles({ skipLedgerUpsert: false, preserveCenterPopup: centerName });
  showToast(`🗑️ [${centerName}] ${prodName} 납품 내역이 삭제되었습니다.`);
  }
 );
 }
 function saveInventoryItems() {
 safeSetStorage('jalnet_coupang_inventory_v1', JSON.stringify(inventoryItems));
 markLocalStateUpdated();
 updateInventoryBadge();
 renderInventoryDatalist();
 }
 function updateInventoryBadge() {
 const el = document.getElementById('inventoryCountBadge');
 if (el) el.textContent = inventoryItems.length;
 }
 function renderInventoryDatalist() {
 const dl = document.getElementById('inventoryCodeDatalist');
 if (!dl) return;
 dl.innerHTML = inventoryItems.map(inv =>
  `<option value="${escapeHtml(inv.itemCode)}">${escapeHtml(inv.itemName)} (가용재고: ${getEffectiveAvailStock(inv)}개)</option>`
 ).join('');
 }
 function getEffectiveAvailStock(invItem) {
 if (!invItem) return 0;
 const clampNeg = document.getElementById('chkClampNegativeStock')
  ? document.getElementById('chkClampNegativeStock').checked
  : true;
 const rawStock = Number(invItem.stock || 0);
 const pending = Math.max(0, Number(invItem.pendingQty || 0));
 const rawAvail = rawStock - pending;
 return clampNeg ? Math.max(0, rawAvail) : rawAvail;
 }
 function getEffectiveVentaStock(invItem) {
 if (!invItem) return 0;
 const clampNeg = document.getElementById('chkClampNegativeStock')
  ? document.getElementById('chkClampNegativeStock').checked
  : true;
 const rawVenta = Number(invItem.ventaStock || 0);
 return clampNeg ? Math.max(0, rawVenta) : rawVenta;
 }
 function findInventoryItem(itemCode, internalName, coupangName) {
 if (itemCode) {
  const normCode = String(itemCode).trim().toUpperCase();
  const byCode = inventoryItems.find(inv => String(inv.itemCode || '').trim().toUpperCase() === normCode);
  if (byCode) return byCode;
 }
 if (internalName) {
  const normInt = String(internalName).replace(/\s+/g, '').toLowerCase();
  if (normInt) {
  const byInt = inventoryItems.find(inv => String(inv.itemName || '').replace(/\s+/g, '').toLowerCase() === normInt);
  if (byInt) return byInt;
  }
 }
 if (coupangName) {
  const normCp = String(coupangName).replace(/\s+/g, '').toLowerCase();
  const exactMatch = inventoryItems.find(inv => {
  const iname = String(inv.itemName || '').replace(/\s+/g, '').toLowerCase();
  return iname && iname === normCp;
  });
  if (exactMatch) return exactMatch;
 }
 return null;
 }
 function inferDefaultRatio(skuName, itemCode, invItem) {
 const combined = `${skuName || ''} ${invItem ? invItem.itemName : ''} ${itemCode || ''}`;
 const codeUpper = String(itemCode || (invItem ? invItem.itemCode : '') || '').trim().toUpperCase();
 if (combined.includes('화이트아이싱') || codeUpper === '2-0004-00007' || codeUpper === '2-0603-01236') {
  return { mult: 2, div: 1, reason: '화이트아이싱 2개1세트 (×2 출고)' };
 }
 if (combined.includes('머핀컵') || combined.includes('머핀유산지')) {
  return { mult: 1, div: 3, reason: '머핀컵 3개입 포장기준 (÷3 차감)' };
 }
 return { mult: 1, div: 1, reason: '기본 1:1 차감' };
 }
 function inferDefaultBlockedCenters(skuName, itemCode, internalName) {
 const combined = `${skuName || ''} ${internalName || ''} ${itemCode || ''}`;
 const codeUpper = String(itemCode || '').trim().toUpperCase();
 if (combined.includes('화이트아이싱') || codeUpper === '2-0004-00007' || codeUpper === '2-0603-01236') { return '안산2'; }
 return '';
 }
 function getEffectiveBlockedCentersStr(mItem, skuName, itemCode) {
 if (mItem) {
  if (mItem.blockedCentersCustomized) { return String(mItem.blockedCenters || '').trim(); }
  if (mItem.blockedCenters && String(mItem.blockedCenters).trim() !== '') { return String(mItem.blockedCenters).trim(); }
 }
 return inferDefaultBlockedCenters(
  skuName || (mItem ? mItem.name : ''),
  itemCode || (mItem ? mItem.itemCode : ''),
  mItem ? mItem.internalName : ''
 );
 }
 function parseBlockedCentersList(blockedStr) {
 if (!blockedStr) return [];
 return String(blockedStr)
  .split(/[,/;|\s]+/)
  .map(s => s.trim())
  .filter(Boolean);
 }
 function normalizeMasterBlockedCenters(mItem) {
 if (!mItem || typeof mItem !== 'object') return mItem;
 const effStr = getEffectiveBlockedCentersStr(mItem, mItem.name, mItem.itemCode);
 if (!Array.isArray(mItem.blockedCenterSlots)) {
  const parsed = parseBlockedCentersList(effStr);
  mItem.blockedCenterSlots = parsed.length > 0 ? [...parsed] : [''];
 } else if (mItem.blockedCenterSlots.length === 0) {
  mItem.blockedCenterSlots = [''];
 }
 const nonEmpty = mItem.blockedCenterSlots.map(s => String(s || '').trim()).filter(Boolean);
 if (mItem.blockedCentersCustomized || nonEmpty.length > 0) { mItem.blockedCenters = nonEmpty.join(', '); }
 return mItem;
 }
 function addBlockedCenterSlot(idx) {
 const item = masterItems[idx];
 if (!item) return;
 normalizeMasterBlockedCenters(item);
 item.blockedCenterSlots.push('');
 item.blockedCentersCustomized = true;
 saveMasterItems();
 renderMasterTable();
 showToast(`🚫 [${item.name}] ${item.blockedCenterSlots.length}번째 출고불가 센터 입력란이 추가되었습니다.`);
 }
 function updateBlockedCenterSlot(idx, slotIdx, val) {
 const item = masterItems[idx];
 if (!item) return;
 normalizeMasterBlockedCenters(item);
 const splitList = parseBlockedCentersList(val);
 if (splitList.length > 1) { item.blockedCenterSlots.splice(slotIdx, 1, ...splitList); } else {
  item.blockedCenterSlots[slotIdx] = splitList[0] || '';
 }
 item.blockedCentersCustomized = true;
 item.blockedCenters = item.blockedCenterSlots.map(s => String(s || '').trim()).filter(Boolean).join(', ');
 saveMasterItems();
 if (listWb || uploadedListRows.length > 0) processFiles({ skipLedgerUpsert: true });
 renderMasterTable();
 showToast(item.blockedCenters
  ? `🚫 [${item.name}] 출고불가 센터가 [${item.blockedCenters}](으)로 설정되었습니다.`
  : `✅ [${item.name}] 출고불가 센터 제한이 해제되었습니다.`);
 }
 function removeBlockedCenterSlot(idx, slotIdx) {
 const item = masterItems[idx];
 if (!item) return;
 normalizeMasterBlockedCenters(item);
 if (item.blockedCenterSlots.length > 1) { item.blockedCenterSlots.splice(slotIdx, 1); } else {
  item.blockedCenterSlots[0] = '';
 }
 item.blockedCentersCustomized = true;
 item.blockedCenters = item.blockedCenterSlots.map(s => String(s || '').trim()).filter(Boolean).join(', ');
 saveMasterItems();
 if (listWb || uploadedListRows.length > 0) processFiles({ skipLedgerUpsert: true });
 renderMasterTable();
 showToast(`🗑️ [${item.name}] ${slotIdx + 1}번째 출고불가 센터가 삭제되었습니다.`);
 }
 let newFormBlockedCenterExtras = [];
 