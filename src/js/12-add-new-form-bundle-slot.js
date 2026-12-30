function addNewFormBundleSlot() {
 newFormBundleSeq++;
 newFormBundleSlots.push({
  id: newFormBundleSeq,
  itemCode: '',
  internalName: '',
  stockMult: 1,
  stockDiv: 1,
  availStock: ''
 });
 renderNewFormBundleSlots();
 }
 function removeNewFormBundleSlot(slotId) {
 newFormBundleSlots = newFormBundleSlots.filter(s => s.id !== slotId);
 renderNewFormBundleSlots();
 }
 function updateNewExtraSlotProp(slotId, prop, val) {
 const target = newFormBundleSlots.find(s => s.id === slotId);
 if (target) target[prop] = val;
 }
 function onNewExtraSlotCodeInput(slotId, val) {
 const target = newFormBundleSlots.find(s => s.id === slotId);
 if (!target) return;
 const code = String(val || '').trim();
 target.itemCode = code;
 if (!code) return;
 const sel = document.getElementById('newNoStockManage');
 if (sel && sel.value === 'true') sel.value = 'false';
 const inv = findInventoryItem(code, '', '');
 if (inv) {
  if (!target.internalName) {
  target.internalName = inv.itemName || '';
  const nameEl = document.getElementById(`newExtraName_${slotId}`);
  if (nameEl) nameEl.value = target.internalName;
  }
  target.availStock = String(getEffectiveAvailStock(inv));
  const availEl = document.getElementById(`newExtraAvail_${slotId}`);
  if (availEl) availEl.value = target.availStock;
  const inferred = inferDefaultRatio(document.getElementById('newProdName').value, code, inv);
  target.stockMult = inferred.mult;
  target.stockDiv = inferred.div;
  const multEl = document.getElementById(`newExtraMult_${slotId}`);
  const divEl = document.getElementById(`newExtraDiv_${slotId}`);
  if (multEl) multEl.value = inferred.mult;
  if (divEl) divEl.value = inferred.div;
 }
 }
 function onNewAvailStockInput(val) {
 const raw = String(val === undefined || val === null ? '' : val).trim();
 if (raw !== '' && !isNaN(Number(raw))) {
  const sel = document.getElementById('newNoStockManage');
  if (sel && sel.value === 'true') { sel.value = 'false'; }
 }
 }
 function onNewItemCodeInput(val) {
 const code = String(val || '').trim();
 if (!code) return;
 const sel = document.getElementById('newNoStockManage');
 if (sel && sel.value === 'true') { sel.value = 'false'; }
 const inv = findInventoryItem(code, '', '');
 if (inv) {
  const intNameEl = document.getElementById('newInternalName');
  if (intNameEl && !intNameEl.value.trim()) { intNameEl.value = inv.itemName || ''; }
  const availEl = document.getElementById('newAvailStock');
  if (availEl) { availEl.value = getEffectiveAvailStock(inv); }
  const inferred = inferDefaultRatio(document.getElementById('newProdName').value, code, inv);
  if (document.getElementById('newStockMult')) document.getElementById('newStockMult').value = inferred.mult;
  if (document.getElementById('newStockDiv')) document.getElementById('newStockDiv').value = inferred.div;
  const blkEl = document.getElementById('newBlockedCenters');
  if (blkEl && !blkEl.value.trim()) {
  const defBlk = inferDefaultBlockedCenters(document.getElementById('newProdName').value, code, inv.itemName);
  if (defBlk) blkEl.value = defBlk;
  }
 }
 }
 function onNewItemCode2Input(val) {
 const code = String(val || '').trim();
 if (!code) return;
 const sel = document.getElementById('newNoStockManage');
 if (sel && sel.value === 'true') { sel.value = 'false'; }
 const inv = findInventoryItem(code, '', '');
 if (inv) {
  const intName2El = document.getElementById('newInternalName2');
  if (intName2El && !intName2El.value.trim()) { intName2El.value = inv.itemName || ''; }
  const avail2El = document.getElementById('newAvailStock2');
  if (avail2El) { avail2El.value = getEffectiveAvailStock(inv); }
  const inferred = inferDefaultRatio(document.getElementById('newProdName').value, code, inv);
  if (document.getElementById('newStockMult2')) document.getElementById('newStockMult2').value = inferred.mult;
  if (document.getElementById('newStockDiv2')) document.getElementById('newStockDiv2').value = inferred.div;
 }
 }
 function applyRatioPreset(idx, presetVal, slot = 1) {
 if (!masterItems[idx] || !presetVal) return;
 normalizeMasterBundleData(masterItems[idx]);
 const [mStr, dStr] = presetVal.split('_');
 const mVal = Math.max(1, Number(mStr || 1));
 const dVal = Math.max(1, Number(dStr || 1));
 if (slot >= 2) {
  const ex = masterItems[idx].bundleExtras[slot - 2];
  if (ex) {
  ex.stockMult = mVal;
  ex.stockDiv = dVal;
  ex.ratioCustomized = true;
  }
 } else {
  masterItems[idx].stockMult = mVal;
  masterItems[idx].stockDiv = dVal;
  masterItems[idx].ratioCustomized = true;
 }
 normalizeMasterBundleData(masterItems[idx]);
 saveMasterItems();
 renderMasterTable();
 if (listWb || uploadedListRows.length > 0) processFiles({ skipLedgerUpsert: true });
 showToast(`✅ [${masterItems[idx].name}] (코드${slot}) 환산비율이 ×${mVal} ÷${dVal}(으)로 설정되었습니다.`);
 }
 function hasValidSkuId(skuId) {
 const s = String(skuId === undefined || skuId === null ? '' : skuId).trim();
 return Boolean(s && s !== '-' && s !== '미입력' && s.toLowerCase() !== 'null' && s.toLowerCase() !== 'undefined');
 }
 function isComponentStockLocked(mItem, slotNum = 1, itemCode = "") {
 if (!mItem) return false;
 normalizeMasterBundleData(mItem);
 if (slotNum === 1) {
  if (mItem.stockLockedCustomized) return Boolean(mItem.stockLocked);
  if (mItem.stockLocked !== undefined) return Boolean(mItem.stockLocked);
  const combined = `${mItem.name || ""} ${mItem.internalName || ""} ${mItem.itemCode || itemCode || ""}`.toLowerCase();
  return combined.includes("아이싱") || String(mItem.itemCode || itemCode || "").trim().toUpperCase() === "2-0004-00007";
 } else {
  const extra = mItem.bundleExtras[slotNum - 2];
  if (!extra) return false;
  if (extra.stockLockedCustomized) return Boolean(extra.stockLocked);
  if (extra.stockLocked !== undefined) return Boolean(extra.stockLocked);
  const combined = `${mItem.name || ""} ${extra.internalName || ""} ${extra.itemCode || itemCode || ""}`.toLowerCase();
  return combined.includes("아이싱") || String(extra.itemCode || itemCode || "").trim().toUpperCase() === "2-0004-00007";
 }
 }
 function toggleStockLock(idx, slotNum = 1) {
 const item = masterItems[idx];
 if (!item) return;
 normalizeMasterBundleData(item);
 let isLocked = false;
 if (slotNum === 1) {
  const cur = isComponentStockLocked(item, 1, item.itemCode);
  item.stockLockedCustomized = true;
  item.stockLocked = !cur;
  isLocked = item.stockLocked;
 } else {
  const extra = item.bundleExtras[slotNum - 2];
  if (extra) {
  const cur = isComponentStockLocked(item, slotNum, extra.itemCode);
  extra.stockLockedCustomized = true;
  extra.stockLocked = !cur;
  isLocked = extra.stockLocked;
  }
 }
 saveMasterItems();
 renderMasterTable();
 const label = isLocked ? "🔒 재고 잠금 (엑셀 업로드 시 기초재고 유지)" : "🔓 재고 연동 (엑셀 업로드 시 최신재고 자동갱신)";
 showToast(`${label}: [${item.name}] (코드${slotNum}) 설정이 변경되었습니다.`);
 }
 function toggleStockManage(idx, slotNum = 0) {
 const item = masterItems[idx];
 if (!item) return;
 normalizeMasterBundleData(item);
 if (slotNum === 1) {
  item.noStockManageSlot1 = !Boolean(item.noStockManageSlot1);
  normalizeMasterBundleData(item);
  saveMasterItems();
  if (listWb || uploadedListRows.length > 0) processFiles({ skipLedgerUpsert: true });
  renderMasterTable();
  const stLabel = item.noStockManageSlot1 ? '🚫 재고관리 안함(제외)' : '✅ 재고관리 켜짐';
  showToast(`${stLabel}: [${item.name}] (코드1) 설정이 변경되었습니다.`);
  return;
 } else if (slotNum >= 2) {
  const ex = item.bundleExtras[slotNum - 2];
  if (ex) {
  ex.noStockManage = !Boolean(ex.noStockManage);
  normalizeMasterBundleData(item);
  saveMasterItems();
  if (listWb || uploadedListRows.length > 0) processFiles({ skipLedgerUpsert: true });
  renderMasterTable();
  const stLabel = ex.noStockManage ? '🚫 재고관리 안함(제외)' : '✅ 재고관리 켜짐';
  showToast(`${stLabel}: [${item.name}] (코드${slotNum}) 설정이 변경되었습니다.`);
  return;
  }
 }
 const nextState = !Boolean(item.noStockManage);
 item.noStockManage = nextState;
 item.noStockManageSlot1 = nextState;
 item.bundleExtras.forEach(ex => { if (ex) ex.noStockManage = nextState; });
 normalizeMasterBundleData(item);
 saveMasterItems();
 if (listWb || uploadedListRows.length > 0) processFiles({ skipLedgerUpsert: true });
 renderMasterTable();
 const statusLabel = item.noStockManage ? '🚫 재고관리 안함(제외)' : '✅ 재고관리 사용';
 showToast(`${statusLabel}: [${item.name}] 품목 설정이 변경되었습니다.`);
 }
function parseInventorySheet(wb,filename,preview=false){
 const ws = wb.Sheets[wb.SheetNames[0]];
 const aoaRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
 if (!aoaRows.length) {
  showToast("⚠️ 재고 엑셀 파일에 데이터가 없습니다.");
  return;
 }
 const masterCodeSet = new Set();
 masterItems.forEach(m => {
  if (!m) return;
  normalizeMasterBundleData(m);
  const comps = getAllSkuComponents(m, m.name);
  comps.forEach(c => {
  const codeNorm = String(c.itemCode || "").trim().toUpperCase();
  if (codeNorm) masterCodeSet.add(codeNorm);
  });
 });
 if (masterCodeSet.size === 0) {
if(preview)throw Error('먼저 마스터에 품목코드를 등록해 주세요.');
  showToast("⚠️ 납품 리스트(마스터)에 품목코드가 연결된 품목이 없습니다. 먼저 마스터 품목코드를 등록해 주세요.");
  return;
 }
 const lockedCodesMap = new Map();
 masterItems.forEach(m => {
  normalizeMasterBundleData(m);
  const comps = getAllSkuComponents(m, m.name);
  comps.forEach(c => {
  if (isComponentStockLocked(m, c.slotNum, c.itemCode)) {
   const codeNorm = String(c.itemCode || "").trim().toUpperCase();
   if (codeNorm) {
   const existingInv = findInventoryItem(codeNorm, "", "");
   if (existingInv) {
    lockedCodesMap.set(codeNorm, {
    warehouse: existingInv.warehouse || "광주물류센터",
    itemCode: existingInv.itemCode || codeNorm,
    itemName: existingInv.itemName || (c.internalName || m.name),
    spec: existingInv.spec || "",
    location: existingInv.location || "",
    safeStock: existingInv.safeStock || 0,
    stock: Number(existingInv.stock || 0),
    ventaStock: Number(existingInv.ventaStock || 0),
    pendingQty: Number(existingInv.pendingQty || 0),
    availStock: Number(existingInv.availStock !== undefined ? existingInv.availStock : (Number(existingInv.stock || 0) - Number(existingInv.pendingQty || 0)))
    });
   }
   }
  }
  });
 });
 const parseNum = val => {
  const cleaned = String(val === undefined || val === null ? "0" : val).replace(/,/g, "").trim();
  const n = Number(cleaned);
  return isNaN(n) ? 0 : Math.round(n);
 };
 const isVentaZalnetFormat = aoaRows.slice(0, 5).some(row =>
  Array.isArray(row) && row.some(cell => String(cell || "").replace(/\s+/g, "") === "벤타코리아") &&
  row.some(cell => String(cell || "").replace(/\s+/g, "") === "잘넷")
 );
 const extractedByCode = new Map();
 let skippedNotInMasterCount = 0;
 if (isVentaZalnetFormat) {
  let codeCol = 1, nameCol = 2, specCol = 3, ventaNewCol = 5, zalnetNewCol = 10, startRow = 3;
  for (let r = 0; r < Math.min(6, aoaRows.length); r++) {
  const row = aoaRows[r] || [];
  row.forEach((cell, cIdx) => {
   const txt = String(cell || "").replace(/\s+/g, "");
   if (txt === "품목코드") codeCol = cIdx;
   else if (txt === "품명") nameCol = cIdx;
   else if (txt === "규격") specCol = cIdx;
  });
  if (row.some(cell => String(cell || "").replace(/\s+/g, "") === "새상품")) {
   const newCols = [];
   row.forEach((cell, cIdx) => {
   if (String(cell || "").replace(/\s+/g, "") === "새상품") newCols.push(cIdx);
   });
   if (newCols.length >= 2) {
   ventaNewCol = newCols[0];
   zalnetNewCol = newCols[1];
   startRow = r + 1;
   }
  }
  }
  for (let r = startRow; r < aoaRows.length; r++) {
  const row = aoaRows[r] || [];
  const cat = String(row[0] || "").trim();
  const itemCode = String(row[codeCol] || "").trim();
  const itemName = String(row[nameCol] || "").trim();
  const spec = String(row[specCol] || "").trim();
  if (!itemCode || cat.includes("총계") || cat.includes("총 계") || itemCode.includes("총계") || itemCode.includes("총 계")) continue;
  const codeNorm = itemCode.toUpperCase();
  if (!masterCodeSet.has(codeNorm)) {
   skippedNotInMasterCount++;
   continue;
  }
const zalnetNew=preview?sheetNumber(row[zalnetNewCol],(r+1)+'행 잘넷 재고'):parseNum(row[zalnetNewCol]);
const ventaNew=preview?sheetNumber(row[ventaNewCol],(r+1)+'행 벤타 재고'):parseNum(row[ventaNewCol]);
  if (extractedByCode.has(codeNorm)) {
   const prev = extractedByCode.get(codeNorm);
   prev.stock += zalnetNew;
   prev.ventaStock += ventaNew;
  } else {
   extractedByCode.set(codeNorm, {
   warehouse: "잘넷/벤타 통합",
   itemCode,
   itemName,
   spec,
   location: "",
   safeStock: 0,
   stock: zalnetNew,
   ventaStock: ventaNew,
   pendingQty: 0
   });
  }
  }
 } else {
  const rawRows = XLSX.utils.sheet_to_json(ws, { defval: "" });
rawRows.forEach((r,index)=>{
  const norm = {};
  Object.keys(r).forEach(k => {
   norm[String(k).replace(/\s+/g, "")] = r[k];
  });
  const warehouse = String(norm["창고명"] || norm["창고"] || "광주물류센터").trim();
  const itemCode = String(norm["품목코드"] || norm["코드"] || norm["상품코드"] || "").trim();
  const itemName = String(norm["품명"] || norm["상품명"] || norm["품목명"] || "").trim();
  if (!itemCode || warehouse.includes("총계") || warehouse.includes("총 계") || itemCode.includes("총계")) return;
  const codeNorm = itemCode.toUpperCase();
  if (!masterCodeSet.has(codeNorm)) {
   skippedNotInMasterCount++;
   return;
  }
  const spec = String(norm["규격"] || "").trim();
  const location = String(norm["Location"] || norm["로케이션"] || norm["위치"] || "").trim();
  const safeStock = parseNum(norm["안전재고"]);
if(preview){
 sheetNumber(norm['재고']??norm['현재가용재고']??norm['현재고'],(index+2)+'행 재고');
 for(const label of ['벤타새상품','벤타재고','출고요청미처리','미처리','안전재고'])if(norm[label])sheetNumber(norm[label],(index+2)+'행 '+label);
}
  const stock = parseNum(norm["재고"] !== undefined ? norm["재고"] : (norm["현재가용재고"] !== undefined ? norm["현재가용재고"] : norm["현재고"]));
  const ventaStock = parseNum(norm["벤타새상품"] !== undefined ? norm["벤타새상품"] : (norm["벤타재고"] !== undefined ? norm["벤타재고"] : 0));
  const pendingQty = parseNum(norm["출고요청미처리"] || norm["미처리"]);
  extractedByCode.set(codeNorm, {
   warehouse: warehouse || "광주물류센터",
   itemCode,
   itemName,
   spec,
   location,
   safeStock,
   stock,
   ventaStock,
   pendingQty
  });
  });
 }
 const mergedInvMap = new Map();
 inventoryItems.forEach(inv => {
  const cNorm = String(inv.itemCode || "").trim().toUpperCase();
  if (cNorm && masterCodeSet.has(cNorm)) {
  mergedInvMap.set(cNorm, { ...inv });
  }
 });
 let updatedCount = 0;
 let lockedPreservedCount = 0;
 extractedByCode.forEach((info, codeNorm) => {
  if(wb.SheetNames[0]==='잘넷재고_붙여넣기'){
   const prev=mergedInvMap.get(codeNorm);
   if(prev)info={...prev,stock:info.stock};
  }
  if (lockedCodesMap.has(codeNorm)) {
  const lockedInfo = lockedCodesMap.get(codeNorm);
  mergedInvMap.set(codeNorm, {
   ...info,
   stock: lockedInfo.stock,
   ventaStock: lockedInfo.ventaStock !== undefined ? lockedInfo.ventaStock : info.ventaStock,
   pendingQty: lockedInfo.pendingQty,
   availStock: lockedInfo.availStock,
   isStockLocked: true
  });
  lockedPreservedCount++;
  } else {
  mergedInvMap.set(codeNorm, {
   ...info,
   availStock: info.stock - (info.pendingQty || 0)
  });
  updatedCount++;
  }
 });
 lockedCodesMap.forEach((lockedInfo, codeNorm) => {
  if (!mergedInvMap.has(codeNorm)) {
  mergedInvMap.set(codeNorm, {
   ...lockedInfo,
   isStockLocked: true
  });
  lockedPreservedCount++;
  }
 });
if(preview){
 if(!extractedByCode.size)return;
 const settle=!historyPreviewRecord&&document.getElementById('chkInventoryAlreadyDeducted')?.checked&&(listWb||uploadedListRows.length);
 return updatedCount+'종 갱신 · 고정 재고 '+lockedPreservedCount+'종 유지 · 미등록 '+skippedNotInMasterCount+'행 제외'+(settle?' · 현재 발주를 출고 완료로 처리합니다.':'')+(!isVentaZalnetFormat&&!aoaRows[0].some(x=>/벤타/.test(x))?' · 벤타 열이 없어 대상 품목의 벤타 재고는 0으로 반영됩니다.':'');
}
 const parsed = Array.from(mergedInvMap.values());
 if (parsed.length > 0 || extractedByCode.size > 0) {
  const viewingHistory=Boolean(historyPreviewRecord);
  if(viewingHistory)closeHistoryPreview();
  inventoryItems = parsed;
  masterItems = masterItems.filter(m => m && hasValidSkuId(m.skuId));
  let autoEnabledCount = 0;
  masterItems.forEach(m => {
  normalizeMasterBundleData(m);
  let slotTurnedOn = false;
  const matchedInv1 = findInventoryItem(m.itemCode, m.internalName, m.name);
  if (matchedInv1) {
   if (!m.itemCode) m.itemCode = matchedInv1.itemCode;
   if (!m.internalName && matchedInv1.itemName) m.internalName = matchedInv1.itemName;
   if (m.noStockManageSlot1 && !isComponentStockLocked(m, 1, m.itemCode)) {
   m.noStockManageSlot1 = false;
   slotTurnedOn = true;
   }
  }
  m.bundleExtras.forEach((ex, eIdx) => {
   const matchedEx = findInventoryItem(ex.itemCode, ex.internalName, "");
   if (matchedEx) {
   if (!ex.itemCode) ex.itemCode = matchedEx.itemCode;
   if (!ex.internalName && matchedEx.itemName) ex.internalName = matchedEx.itemName;
   if (ex.noStockManage && !isComponentStockLocked(m, eIdx + 2, ex.itemCode)) {
    ex.noStockManage = false;
    slotTurnedOn = true;
   }
   }
  });
  normalizeMasterBundleData(m);
  if (slotTurnedOn) {
   autoEnabledCount++;
  }
  });
  saveMasterItems();
  saveInventoryItems();
  const alreadyDeductedChk = document.getElementById('chkInventoryAlreadyDeducted');
  const shouldSettleCurrent = !viewingHistory && Boolean(alreadyDeductedChk && alreadyDeductedChk.checked && (listWb || uploadedListRows.length > 0));
  if (shouldSettleCurrent) {
  isCurrentOrderStockSettled = true;
  markOrderRowsSettled(uploadedListRows, true);
  }
  if (listWb || uploadedListRows.length > 0) {
  processFiles({ skipLedgerUpsert: true });
  }
  renderMasterTable();
  const autoNote = autoEnabledCount > 0 ? ` · 재고관리 안함 ${autoEnabledCount}종 자동 켜짐 전환` : "";
  const lockNote = lockedPreservedCount > 0 ? ` · 🔒수동 고정 ${lockedPreservedCount}종 유지` : "";
  const skipNote = skippedNotInMasterCount > 0 ? ` (납품 외 품목 ${skippedNotInMasterCount}건 제외)` : "";
  const settledNote = shouldSettleCurrent ? ` · ✅ 현재 발주건 출고완료 처리됨` : "";
  showToast(`✅ ${filename} 업로드 완료! 납품 리스트 품목코드 ${updatedCount}종 재고 업데이트${skipNote}${lockNote}${autoNote}${settledNote}`);
 } else {
  showToast("⚠️ 업로드한 재고 파일에서 납품 리스트(마스터)에 등록된 품목코드를 찾지 못했습니다.");
 }
 }
 