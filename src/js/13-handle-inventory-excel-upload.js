function handleInventoryExcelUpload(e) {
 const file = e.target.files && e.target.files[0];
 if (!file) return;
 const reader = new FileReader();
 reader.onerror = function() {
  showToast('⚠️ 재고 엑셀 파일을 읽지 못했습니다.');
  e.target.value = '';
 };
 reader.onload = function(evt) {
  try {
   const data = new Uint8Array(evt.target.result);
   const wb = XLSX.read(data, { type: 'array' });
   parseInventorySheet(wb, file.name);
  } catch (err) {
   showToast('⚠️ 재고 엑셀 형식을 처리하지 못했습니다. 파일을 확인해 주세요.');
  } finally {
   e.target.value = '';
  }
 };
 reader.readAsArrayBuffer(file);
 }
 function onInventoryOptionChange() {
 if (listWb || uploadedListRows.length > 0) {
  processFiles({ skipLedgerUpsert: true });
 }
 renderMasterTable();
 }
 function clearAllInventoryData() {
 showConfirmModal('창고 재고 정보 전체 초기화', '현재 등록된 모든 창고 재고 수량 정보를 초기화(비우기)하시겠습니까? (납품 품목 마스터 목록은 그대로 유지되며, 재고 정보만 초기화됩니다)', () => {
  inventoryItems = [];
  saveInventoryItems();
  if (listWb || uploadedListRows.length > 0) processFiles({ skipLedgerUpsert: true });
  renderMasterTable();
  showToast('🗑️ 창고 재고 정보가 모두 초기화되었습니다. (새 재고 엑셀 업로드 또는 직접 입력 가능)');
 });
 }
 function syncSearchClearButtonsVisibility() {
 const searchEl = document.getElementById('masterSearchInput');
 const clearBtn = document.getElementById('btnClearMasterSearch');
 const inlineX = document.getElementById('btnInlineClearSearch');
 const filterEl = document.getElementById('masterFilterMode');
 const hasText = Boolean(searchEl && searchEl.value.trim().length > 0);
 const hasFilter = Boolean(filterEl && filterEl.value !== 'ALL');
 if (inlineX) { inlineX.style.display = hasText ? 'inline-flex' : 'none'; }
 if (clearBtn) { clearBtn.style.display = (hasText || hasFilter) ? 'inline-block' : 'none'; }
 }
 function onMasterSearchInput() {
 highlightedMasterSku = null;
 window.__zMasterPage=1;
 syncSearchClearButtonsVisibility();
 clearTimeout(window.__zMasterSearchTimer);
 window.__zMasterSearchTimer=setTimeout(renderMasterTable,160);
 }
 function clearMasterSearchTextOnly() {
 const searchEl = document.getElementById('masterSearchInput');
 if (searchEl) {
  searchEl.value = '';
  searchEl.focus();
 }
 highlightedMasterSku = null;
 syncSearchClearButtonsVisibility();
 renderMasterTable();
 showToast('🧹 검색어가 삭제되었습니다.');
 }
 function clearMasterSearchFilter() {
 const searchEl = document.getElementById('masterSearchInput');
 const filterEl = document.getElementById('masterFilterMode');
 if (searchEl) searchEl.value = '';
 if (filterEl) filterEl.value = 'ALL';
 highlightedMasterSku = null;
 syncSearchClearButtonsVisibility();
 renderMasterTable();
 showToast('🔄 검색어 및 상태 필터가 초기화되었습니다.');
 }
 function jumpToShortageInMaster() {
 const searchEl = document.getElementById('masterSearchInput');
 const filterEl = document.getElementById('masterFilterMode');
 if (searchEl) searchEl.value = '';
 highlightedMasterSku = null;
 if (filterEl) filterEl.value = 'SHORTAGE';
 syncSearchClearButtonsVisibility();
 selectInventoryView(0);
 switchTab('masterTab', document.querySelectorAll('.tab-btn')[2]);
 showToast('🚨 기존 검색 기록을 초기화하고 이번 발주 재고 부족 품목만 표시합니다.');
 }
 function jumpToVentaPurchaseInMaster() {
 const searchEl = document.getElementById('masterSearchInput');
 const filterEl = document.getElementById('masterFilterMode');
 if (searchEl) searchEl.value = '';
 highlightedMasterSku = null;
 if (filterEl) filterEl.value = 'VENTA_PURCHASE';
 syncSearchClearButtonsVisibility();
 selectInventoryView(0);
 switchTab('masterTab', document.querySelectorAll('.tab-btn')[2]);
 showToast('🟡 벤타코리아 매입이 필요한 품목만 표시합니다.');
 }
 function jumpToMasterProduct(skuId, prodName, fallbackBoxQty, fallbackCost, fallbackPrice) {
 unpinAndHidePopup();
 const cleanSku = String(skuId || '').trim();
 const cleanName = String(prodName || '').trim();
 let mItem = findMasterItem(cleanSku, cleanName);
 if (!mItem && hasValidSkuId(cleanSku)) {
  const inv = findInventoryItem('', '', cleanName);
  const inferred = inferDefaultRatio(cleanName, inv ? inv.itemCode : '', inv);
  const defBlocked = inferDefaultBlockedCenters(cleanName, inv ? inv.itemCode : '', inv ? inv.itemName : '');
  mItem = {
  skuId: cleanSku,
  name: cleanName,
  barcode: '',
  itemCode: inv ? inv.itemCode : '',
  internalName: inv ? inv.itemName : '',
  blockedCenters: defBlocked,
  blockedCentersCustomized: false,
  bundleExtras: [],
  cost: Number(fallbackCost || 0),
  price: Number(fallbackPrice || 0),
  boxQty: Math.max(1, Number(fallbackBoxQty || 1)),
  innerQty: Math.max(1, Number(fallbackBoxQty || 1)),
  stockMult: inferred.mult,
  stockDiv: inferred.div,
  noStockManage: false,
  ratioCustomized: false
  };
  masterItems.unshift(mItem);
  saveMasterItems();
 }
 const targetSku = (mItem && hasValidSkuId(mItem.skuId)) ? String(mItem.skuId).trim() : cleanSku;
 highlightedMasterSku = targetSku;
 const filterEl = document.getElementById('masterFilterMode');
 if (filterEl) filterEl.value = 'ALL';
 const searchEl = document.getElementById('masterSearchInput');
 if (searchEl) { searchEl.value = targetSku || cleanName; }
 syncSearchClearButtonsVisibility();
 selectInventoryView(mItem && getAllSkuComponents(mItem, mItem.name).some(c => !c.noStockManage && !c.invItem) ? 4 : 0);
 switchTab('masterTab', document.querySelectorAll('.tab-btn')[2]);
 setTimeout(() => {
  const targetRow = document.querySelector('#masterTable tbody tr.row-highlight-target') ||
       document.querySelector('#masterTable tbody tr');
  if (targetRow) {
  targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const nameInput = targetRow.querySelector('.inline-input-text');
  if (nameInput) {
   nameInput.focus();
   nameInput.select();
  }
  }
 }, 60);
 showToast(`✏️ [${cleanName}] 품목 수정 화면으로 이동했습니다. (검색창 ✕ 버튼으로 즉시 해제 가능)`);
 }
 function deductCurrentOrderFromInventory() {
  if (isCurrentOrderStockSettled) {
   showToast('⛔ 현재 발주건은 이미 출고완료(재고 반영됨) 상태입니다. 중복 차감은 차단했습니다.');
   return;
  }
  const codes = Object.keys(currentOrderDeductionByCode || {});
 if (codes.length === 0) {
  showToast('⚠️ 차감할 발주 매핑 내역이 없습니다. 먼저 [자동 변환기 실행] 탭에서 발주 LIST를 매핑해 주세요.');
  return;
 }
  const lines = codes.map(code => [String(code), Number(currentOrderDeductionByCode[code]?.reqQtyCeil || 0)]).sort((a, b) => a[0].localeCompare(b[0]));
  const orderRefs = [...new Set((uploadedListRows || []).map(r => `${extractRowPoNumber(r)}|${r.__resolvedDate || extractRowDate(r, '')}|${String(r['물류센터'] || '').trim()}`).filter(x => x !== '||'))].sort();
  const sig = JSON.stringify({ lines, orderRefs });
   if (deductedOrderSignatures.includes(sig)) {
   showToast('⛔ 같은 발주 내역을 이미 차감했습니다. 중복 차감은 차단했습니다.');
   return;
  }
  const shortageCount = codes.filter(code => {
   const info = currentOrderDeductionByCode[code];
   const inv = (info && info.invItem) ? info.invItem : findInventoryItem(code, '', '');
   return inv && info && Number(inv.availStock ?? inv.stock ?? 0) < Number(info.reqQtyCeil || 0);
  }).length;
  const legacyWarning = hasLegacySettlementMatch(uploadedListRows) ? "\n\n⚠️ 이전 버전 출고완료 기록과 일치하지만 발주번호가 없어 동일 주문 여부를 확인할 수 없습니다. 실제로 아직 재고에 반영되지 않은 발주인지 확인한 뒤 진행하세요." : "";
  const warnMsg = `현재 발주 ${codes.length}개 품목코드의 출고환산 수량을 재고에서 차감합니다.${legacyWarning}${shortageCount ? `\n\n⚠️ 차감 후 재고가 부족해질 품목코드: ${shortageCount}개` : ''}\n\n계속하시겠습니까?`;
 showConfirmModal('출고수량 가용재고 차감', warnMsg, () => {
  let deductedCount = 0;
   const before = [];
   codes.forEach(code => {
  const info = currentOrderDeductionByCode[code];
  const inv = (info && info.invItem) ? info.invItem : findInventoryItem(code, '', '');
  if (inv && info && info.reqQtyCeil > 0) {
    before.push({ inv, stock: Number(inv.stock || 0), availStock: Number(inv.availStock || 0) });
    inv.stock = Number(inv.stock || 0) - info.reqQtyCeil;
   inv.availStock = inv.stock - Number(inv.pendingQty || 0);
   deductedCount++;
  }
  });
   lastDeductedSignature = sig;
    deductedOrderSignatures = [...deductedOrderSignatures.filter(x => x !== sig), sig].slice(-1000);
    safeSetStorage('jalnet_coupang_deduction_history_v1', JSON.stringify(deductedOrderSignatures));
   lastInventoryDeductionUndo = before;
  isCurrentOrderStockSettled = true;
  markOrderRowsSettled(uploadedListRows, true);
  saveInventoryItems();
  processFiles({ skipLedgerUpsert: true });
  renderMasterTable();
   const undoButton = document.getElementById('btnUndoInventoryDeduction');
   if (undoButton) undoButton.disabled = before.length === 0;
   showToast(`📉 총 ${deductedCount}개 품목코드의 출고수량이 차감되었습니다. 같은 화면에서 방금 차감을 취소할 수 있습니다.`);
 });
 }
  function undoLastInventoryDeduction() {
  if (!Array.isArray(lastInventoryDeductionUndo) || lastInventoryDeductionUndo.length === 0) {
   showToast('취소할 재고 차감 내역이 없습니다.');
   return;
  }
  showConfirmModal('방금 재고 차감 취소', '직전에 실행한 차감만 되돌립니다. 이후 재고를 직접 수정했다면 현재 재고가 덮어써질 수 있습니다. 계속하시겠습니까?', () => {
   lastInventoryDeductionUndo.forEach(entry => {
    entry.inv.stock = entry.stock;
    entry.inv.availStock = entry.availStock;
   });
    lastInventoryDeductionUndo = null;
    const undoneSignature = lastDeductedSignature;
    lastDeductedSignature = null;
    deductedOrderSignatures = deductedOrderSignatures.filter(x => x !== undoneSignature);
    safeSetStorage('jalnet_coupang_deduction_history_v1', JSON.stringify(deductedOrderSignatures));
   isCurrentOrderStockSettled = false;
   markOrderRowsSettled(uploadedListRows, false);
   saveInventoryItems();
   if (listWb || uploadedListRows.length > 0) processFiles({ skipLedgerUpsert: true });
   renderMasterTable();
   const undoButton = document.getElementById('btnUndoInventoryDeduction');
   if (undoButton) undoButton.disabled = true;
   showToast('↩ 직전 재고 차감을 되돌렸습니다.');
  });
  }
 function updateMasterStock(idx, newStockVal, slot = 1) {
 const item = masterItems[idx];
 if (!item) return;
 normalizeMasterBundleData(item);
 const rawStr = String(newStockVal === undefined || newStockVal === null ? '' : newStockVal).trim();
 if (rawStr === '' || isNaN(Number(rawStr))) return;
 const val = Math.round(Number(rawStr));
 let wasIgnored = false;
 if (slot >= 2) {
  const extraIdx = slot - 2;
  while (item.bundleExtras.length <= extraIdx) {
  item.bundleExtras.push({ itemCode: '', internalName: '', stockMult: 1, stockDiv: 1, ratioCustomized: false, noStockManage: false });
  }
  const ex = item.bundleExtras[extraIdx];
  if (ex.noStockManage || item.noStockManage) {
  wasIgnored = true;
  ex.noStockManage = false;
  item.noStockManage = false;
  }
  let invEx = findInventoryItem(ex.itemCode, ex.internalName, '');
  if (invEx) {
  if (!ex.itemCode) ex.itemCode = invEx.itemCode;
  if (!ex.internalName && invEx.itemName) ex.internalName = invEx.itemName;
  invEx.stock = val + Math.max(0, Number(invEx.pendingQty || 0));
  invEx.availStock = val;
  } else {
  const codeEx = (ex.itemCode || '').trim() || `SKU-${item.skuId || (idx + 1)}-${slot}`;
  ex.itemCode = codeEx;
  if (!ex.internalName) ex.internalName = `${item.name} (구성${slot})`;
  invEx = {
   warehouse: '광주물류센터',
   itemCode: codeEx,
   itemName: ex.internalName,
   spec: item.barcode || '',
   location: '',
   safeStock: 0,
   stock: val,
   pendingQty: 0,
   availStock: val
  };
  inventoryItems.push(invEx);
  }
  normalizeMasterBundleData(item);
 } else {
  if (item.noStockManageSlot1 || item.noStockManage) {
  wasIgnored = true;
  item.noStockManageSlot1 = false;
  item.noStockManage = false;
  }
  normalizeMasterBundleData(item);
  let inv = findInventoryItem(item.itemCode, item.internalName, item.name);
  if (inv) {
  if (!item.itemCode) item.itemCode = inv.itemCode;
  if (!item.internalName && inv.itemName) item.internalName = inv.itemName;
  inv.stock = val + Math.max(0, Number(inv.pendingQty || 0));
  inv.availStock = val;
  } else {
  const code = (item.itemCode || '').trim() || `SKU-${item.skuId || (idx + 1)}`;
  item.itemCode = code;
  if (!item.internalName) item.internalName = item.name;
  inv = {
   warehouse: '광주물류센터',
   itemCode: code,
   itemName: item.internalName || item.name,
   spec: item.barcode || '',
   location: '',
   safeStock: 0,
   stock: val,
   pendingQty: 0,
   availStock: val
  };
  inventoryItems.push(inv);
  }
 }
 saveMasterItems();
 saveInventoryItems();
 if (listWb || uploadedListRows.length > 0) processFiles({ skipLedgerUpsert: true });
 renderMasterTable();
 if (wasIgnored) {
  showToast(`✅ [${item.name}] (코드${slot}) 가용재고 ${formatNum(val)}개 입력 및 [재고관리 켜짐]으로 자동 전환되었습니다.`);
 } else {
  showToast(`✅ [${item.name}] (코드${slot}) 현재 가용재고가 ${formatNum(val)}개로 수정되었습니다.`);
 }
 }
 