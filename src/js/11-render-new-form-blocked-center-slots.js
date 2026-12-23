function renderNewFormBlockedCenterSlots() {
 const wrap = document.getElementById('newBlockedCentersExtraWrap');
 if (!wrap) return;
 if (newFormBlockedCenterExtras.length === 0) {
  wrap.style.display = 'none';
  wrap.innerHTML = '';
  return;
 }
 wrap.style.display = 'flex';
 wrap.innerHTML = newFormBlockedCenterExtras.map((val, bIdx) => `
  <div style="display:flex; gap:4px; align-items:center;">
  <input type="text" placeholder="센터입력" value="${escapeHtml(val)}"
   style="border-color:#fca5a5; background:#fff1f2; padding:5px 8px; border-radius:6px; font-size:12.5px; width:100%;"
   oninput="newFormBlockedCenterExtras[${bIdx}] = this.value" />
  <button type="button" class="btn-bundle-remove" style="padding:5px 8px;" onclick="removeNewFormBlockedCenterSlot(${bIdx})" title="삭제">✕</button>
  </div>
 `).join('');
 }
 function addNewFormBlockedCenterSlot() {
 newFormBlockedCenterExtras.push('');
 renderNewFormBlockedCenterSlots();
 }
 function removeNewFormBlockedCenterSlot(bIdx) {
 newFormBlockedCenterExtras.splice(bIdx, 1);
 renderNewFormBlockedCenterSlots();
 }
 function normalizeCenterToken(cStr) {
 return String(cStr || '')
  .trim()
  .toUpperCase()
  .replace(/\s+/g, '')
  .replace(/물류센터$|센터$/g, '');
 }
 function isCenterBlockedForProduct(centerName, blockedList) {
 if (!centerName || !Array.isArray(blockedList) || blockedList.length === 0) return false;
 const normTarget = normalizeCenterToken(centerName);
 if (!normTarget) return false;
 return blockedList.some(b => {
  const normBlocked = normalizeCenterToken(b);
  return normBlocked && (normTarget === normBlocked);
 });
 }
 function removeAllBlockedCenterOrders() {
 ensureUploadedListRowsPopulated();
 let removedRowCount = 0;
 let removedQtySum = 0;
 uploadedListRows.forEach(row => {
  const center = String(row['물류센터'] || "").trim();
  const confirmedQty = Number(row['확정수량'] || 0);
  if (confirmedQty <= 0 || !center) return;
  const skuId = String(row['SKU 번호'] || row['SKU ID'] || "").trim();
  const skuName = String(row['SKU 이름'] || row['상품명'] || "").trim();
  const mItem = findMasterItem(skuId, skuName);
  const blockedStr = getEffectiveBlockedCentersStr(mItem, skuName, mItem ? mItem.itemCode : '');
  const blockedList = parseBlockedCentersList(blockedStr);
  if (isCenterBlockedForProduct(center, blockedList)) {
  removedRowCount++;
  removedQtySum += confirmedQty;
  row['확정수량'] = 0;
  }
 });
 if (removedRowCount > 0) {
  processFiles({ skipLedgerUpsert: false });
  showToast(`🚫 출고불가 센터 발주 ${removedRowCount}건 (총 ${formatNum(removedQtySum)}개)이 일괄 제외(0개 처리)되었습니다.`);
 } else {
  showToast('ℹ️ 제외할 출고불가 센터 발주 내역이 없습니다.');
 }
 }
 function normalizeMasterBundleData(mItem) {
 if (!mItem || typeof mItem !== 'object') return mItem;
 const hadBundleArray = Array.isArray(mItem.bundleExtras);
 if (!hadBundleArray) { mItem.bundleExtras = []; }
 if (!hadBundleArray && mItem.bundleExtras.length === 0 && (
  mItem.hasSecondCode ||
  (mItem.itemCode2 && String(mItem.itemCode2).trim() !== '') ||
  (mItem.internalName2 && String(mItem.internalName2).trim() !== '')
 )) {
  mItem.bundleExtras.push({
  itemCode: String(mItem.itemCode2 || '').trim(),
  internalName: String(mItem.internalName2 || '').trim(),
  stockMult: Math.max(1, Number(mItem.stockMult2 || 1)),
  stockDiv: Math.max(1, Number(mItem.stockDiv2 || 1)),
  ratioCustomized: Boolean(mItem.ratio2Customized)
  });
 }
 if (mItem.noStockManageSlot1 === undefined) { mItem.noStockManageSlot1 = Boolean(mItem.noStockManage); }
 mItem.bundleExtras.forEach(ex => {
  if (ex && ex.noStockManage === undefined) { ex.noStockManage = Boolean(mItem.noStockManage); }
 });
 const allSlotsIgnored = Boolean(mItem.noStockManageSlot1) && mItem.bundleExtras.every(ex => Boolean(ex && ex.noStockManage));
 mItem.noStockManage = allSlotsIgnored;
 if (mItem.bundleExtras.length > 0) {
  mItem.hasSecondCode = true;
  mItem.itemCode2 = mItem.bundleExtras[0].itemCode || '';
  mItem.internalName2 = mItem.bundleExtras[0].internalName || '';
  mItem.stockMult2 = Math.max(1, Number(mItem.bundleExtras[0].stockMult || 1));
  mItem.stockDiv2 = Math.max(1, Number(mItem.bundleExtras[0].stockDiv || 1));
  mItem.ratio2Customized = Boolean(mItem.bundleExtras[0].ratioCustomized);
 } else {
  mItem.hasSecondCode = false;
  mItem.itemCode2 = '';
  mItem.internalName2 = '';
  mItem.stockMult2 = 1;
  mItem.stockDiv2 = 1;
  mItem.ratio2Customized = false;
 }
 return mItem;
 }
 function getEffectiveRatio(mItem, skuName, itemCode, invItem, slot = 1) {
 if (slot >= 2 && mItem) {
  normalizeMasterBundleData(mItem);
  const extra = mItem.bundleExtras[slot - 2];
  if (extra && (extra.stockMult !== undefined || extra.stockDiv !== undefined)) {
  const m = Math.max(1, Number(extra.stockMult || 1));
  const d = Math.max(1, Number(extra.stockDiv || 1));
  if (extra.ratioCustomized || m !== 1 || d !== 1) {
   return { mult: m, div: d, reason: m === 1 && d === 1 ? `1:1 기본(코드${slot})` : `세트코드${slot} 설정 (×${m} ÷${d})` };
  }
  }
  return inferDefaultRatio(skuName, itemCode, invItem);
 }
 if (mItem && (mItem.stockMult !== undefined || mItem.stockDiv !== undefined)) {
  const m = Math.max(1, Number(mItem.stockMult || 1));
  const d = Math.max(1, Number(mItem.stockDiv || 1));
  if (mItem.ratioCustomized || m !== 1 || d !== 1) {
  return { mult: m, div: d, reason: m === 1 && d === 1 ? '1:1 기본' : `사용자 설정 (×${m} ÷${d})` };
  }
 }
 return inferDefaultRatio(skuName, itemCode, invItem);
 }
 function getAllSkuComponents(mItem, fallbackName) {
 if (!mItem) {
  const inv = findInventoryItem('', '', fallbackName || '');
  const ratio = inferDefaultRatio(fallbackName || '', inv ? inv.itemCode : '', inv);
  return [{
  slotNum: 1,
  isPrimary: true,
  extraIdx: -1,
  itemCode: inv ? inv.itemCode : '',
  internalName: inv ? inv.itemName : '',
  invItem: inv,
  ratio
  }];
 }
 normalizeMasterBundleData(mItem);
 const inv1 = findInventoryItem(mItem.itemCode, mItem.internalName, mItem.name || fallbackName);
 const code1 = (mItem.itemCode || (inv1 ? inv1.itemCode : '')).trim();
 const ratio1 = getEffectiveRatio(mItem, mItem.name || fallbackName, code1, inv1, 1);
 const list = [{
  slotNum: 1,
  isPrimary: true,
  extraIdx: -1,
  itemCode: code1,
  internalName: mItem.internalName || (inv1 ? inv1.itemName : ''),
  invItem: inv1,
  ratio: ratio1,
  noStockManage: Boolean(mItem.noStockManageSlot1)
 }];
 mItem.bundleExtras.forEach((ex, eIdx) => {
  const slotNum = eIdx + 2;
  const invEx = findInventoryItem(ex.itemCode, ex.internalName, '');
  const codeEx = (ex.itemCode || (invEx ? invEx.itemCode : '')).trim();
  const extraNameForRatio = ex.internalName || (invEx ? invEx.itemName : '');
  const ratioEx = getEffectiveRatio(mItem, extraNameForRatio, codeEx, invEx, slotNum);
  list.push({
  slotNum,
  isPrimary: false,
  extraIdx: eIdx,
  itemCode: codeEx,
  internalName: ex.internalName || (invEx ? invEx.itemName : ''),
  invItem: invEx,
  ratio: ratioEx,
  noStockManage: Boolean(ex && ex.noStockManage)
  });
 });
 return list;
 }
 function addBundleComponent(idx) {
 const item = masterItems[idx];
 if (!item) return;
 normalizeMasterBundleData(item);
 item.bundleExtras.push({
  itemCode: '',
  internalName: '',
  stockMult: 1,
  stockDiv: 1,
  ratioCustomized: false,
  noStockManage: false
 });
 normalizeMasterBundleData(item);
 saveMasterItems();
 renderMasterTable();
 const nextSlotNum = item.bundleExtras.length + 1;
 showToast(`🔗 [${item.name}] ${nextSlotNum}번째 세트 품목코드 입력란이 추가되었습니다.`);
 }
 function removeBundleComponent(idx, extraIdx = 0) {
 const item = masterItems[idx];
 if (!item) return;
 normalizeMasterBundleData(item);
 if (extraIdx >= 0 && extraIdx < item.bundleExtras.length) { item.bundleExtras.splice(extraIdx, 1); }
 if (item.bundleExtras.length === 0) {
  item.hasSecondCode = false;
  item.itemCode2 = '';
  item.internalName2 = '';
  item.stockMult2 = 1;
  item.stockDiv2 = 1;
  item.ratio2Customized = false;
 }
 normalizeMasterBundleData(item);
 saveMasterItems();
 if (listWb || uploadedListRows.length > 0) processFiles({ skipLedgerUpsert: true });
 renderMasterTable();
 showToast(`🗑️ [${item.name}]의 ${extraIdx + 2}번째 세트 품목코드가 삭제되었습니다.`);
 }
 function updateBundleExtraField(idx, extraIdx, field, value) {
 const item = masterItems[idx];
 if (!item) return;
 normalizeMasterBundleData(item);
 const ex = item.bundleExtras[extraIdx];
 if (!ex) return;
 if ((field === 'stockMult' || field === 'stockDiv') && (!value || value < 1)) { value = 1; }
 ex[field] = value;
 if (field === 'stockMult' || field === 'stockDiv') { ex.ratioCustomized = true; }
 let autoTurnedOn = false;
 if (field === 'itemCode') {
  if (value && (ex.noStockManage || item.noStockManage)) {
  ex.noStockManage = false;
  item.noStockManage = false;
  autoTurnedOn = true;
  }
  const inv = findInventoryItem(value, '', '');
  if (inv) {
  if (!ex.internalName) ex.internalName = inv.itemName;
  if (!ex.ratioCustomized) {
   const inferred = inferDefaultRatio(item.name, value, inv);
   ex.stockMult = inferred.mult;
   ex.stockDiv = inferred.div;
  }
  }
 }
 normalizeMasterBundleData(item);
 saveMasterItems();
 if (listWb || uploadedListRows.length > 0) processFiles({ skipLedgerUpsert: true });
 renderMasterTable();
 const slotNum = extraIdx + 2;
 if (autoTurnedOn) {
  showToast(`✅ [${item.name}] (세트코드${slotNum}) 연동 및 [재고관리 켜짐]으로 자동 전환되었습니다.`);
 } else {
  showToast(`✅ [${item.name}]의 세트코드${slotNum} 정보가 수정되었습니다.`);
 }
 }
 let newFormBundleSlots = [];
 let newFormBundleSeq = 1;
 function renderNewFormBundleSlots() {
 const container = document.getElementById('newBundleSlotsContainer');
 if (!container) return;
 if (newFormBundleSlots.length === 0) {
  container.style.display = 'none';
  container.innerHTML = '';
  return;
 }
 container.style.display = 'flex';
 container.innerHTML = newFormBundleSlots.map((slot, sIdx) => {
  const slotNum = sIdx + 3;
  return `
  <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap:10px; align-items:end; background:#f3e8ff; padding:10px 12px; border-radius:8px; border:1px solid #d8b4fe;">
   <div class="form-group">
   <label style="color:#6d28d9;">🔗 세트 품목코드 ${slotNum}</label>
   <input type="text" list="inventoryCodeDatalist" placeholder="${slotNum}번째 품목코드 입력" value="${escapeHtml(slot.itemCode)}"
    oninput="onNewExtraSlotCodeInput(${slot.id}, this.value)" />
   </div>
   <div class="form-group">
   <label style="color:#6d28d9;">품명 ${slotNum} (내부 관리명)</label>
   <input type="text" id="newExtraName_${slot.id}" placeholder="${slotNum}번째 내부품명" value="${escapeHtml(slot.internalName)}"
    oninput="updateNewExtraSlotProp(${slot.id}, 'internalName', this.value)" />
   </div>
   <div class="form-group">
   <label style="color:#6d28d9;">세트배수${slotNum}(×) / 포장${slotNum}(÷)</label>
   <div style="display:flex; gap:4px;">
    <input type="number" id="newExtraMult_${slot.id}" value="${slot.stockMult}" min="1"
    oninput="updateNewExtraSlotProp(${slot.id}, 'stockMult', Number(this.value || 1))" />
    <input type="number" id="newExtraDiv_${slot.id}" value="${slot.stockDiv}" min="1"
    oninput="updateNewExtraSlotProp(${slot.id}, 'stockDiv', Number(this.value || 1))" />
   </div>
   </div>
   <div class="form-group">
   <label style="color:#6d28d9;">현재 가용재고 ${slotNum} (개)</label>
   <input type="number" id="newExtraAvail_${slot.id}" placeholder="선택: ${slotNum}번째 재고" value="${escapeHtml(slot.availStock)}"
    oninput="updateNewExtraSlotProp(${slot.id}, 'availStock', this.value); onNewAvailStockInput(this.value);" />
   </div>
   <div>
   <button type="button" class="btn-danger" style="width:100%; padding:7px 10px;" onclick="removeNewFormBundleSlot(${slot.id})">✕ 세트 ${slotNum} 삭제</button>
   </div>
  </div>
  `;
 }).join('');
 }
 