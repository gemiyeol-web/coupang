function escapeHtml(str) {
 return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
 }
 function jsArg(value) {
 return escapeHtml(JSON.stringify(String(value === undefined || value === null ? '' : value)));
 }
 function syncMasterSalePriceSilently(idx, rawVal) {
 if (!masterItems[idx]) return;
 const n = Number(rawVal || 0);
 masterItems[idx].salePrice = isNaN(n) || n < 0 ? 0 : n;
 saveMasterItems();
 }
 function updateMasterField(idx, field, value) {
 if (!masterItems[idx]) return;
 normalizeMasterBundleData(masterItems[idx]);
 if ((field === 'boxQty' || field === 'stockMult' || field === 'stockDiv' || field === 'stockMult2' || field === 'stockDiv2') && (!value || value < 1)) { value = 1; }
 masterItems[idx][field] = value;
 if (field === 'blockedCenters') { masterItems[idx].blockedCentersCustomized = true; }
 if (field === 'stockMult' || field === 'stockDiv') { masterItems[idx].ratioCustomized = true; }
 let autoTurnedOn = false;
 if (field === 'itemCode') {
  if (value && (masterItems[idx].noStockManageSlot1 || masterItems[idx].noStockManage)) {
  masterItems[idx].noStockManageSlot1 = false;
  masterItems[idx].noStockManage = false;
  autoTurnedOn = true;
  }
  const inv = findInventoryItem(value, '', '');
  if (inv) {
  if (!masterItems[idx].internalName) masterItems[idx].internalName = inv.itemName;
  if (!masterItems[idx].ratioCustomized) {
   const inferred = inferDefaultRatio(masterItems[idx].name, value, inv);
   masterItems[idx].stockMult = inferred.mult;
   masterItems[idx].stockDiv = inferred.div;
  }
  }
 }
 if (field === 'itemCode2' || field === 'internalName2' || field === 'stockMult2' || field === 'stockDiv2') {
  if (masterItems[idx].bundleExtras.length === 0) {
  masterItems[idx].bundleExtras.push({ itemCode: '', internalName: '', stockMult: 1, stockDiv: 1, ratioCustomized: false });
  }
  const mapKey = { itemCode2: 'itemCode', internalName2: 'internalName', stockMult2: 'stockMult', stockDiv2: 'stockDiv' }[field];
  updateBundleExtraField(idx, 0, mapKey, value);
  return;
 }
 saveMasterItems();
 if (listWb || uploadedListRows.length > 0) processFiles({ skipLedgerUpsert: true });
 renderMasterTable();
 const fieldLabelMap = {
  name: '쿠팡 상품명',
  blockedCenters: '출고불가 센터',
  itemCode: '품목코드 1',
  internalName: '품명 1',
  stockMult: '세트배수1(×)',
  stockDiv: '포장단위1(÷)',
  boxQty: '박스 입수량',
  cost: '입고가',
  price: '납품가',
  salePrice: '쿠팡 판매가(VAT포함)'
 };
 const label = fieldLabelMap[field] || '품목 정보';
 if (autoTurnedOn) {
  showToast(`✅ [${masterItems[idx].name}] ${label} 연동 및 [재고관리 켜짐]으로 자동 전환되었습니다.`);
 } else {
  showToast(`✅ [${masterItems[idx].name}]의 ${label} 정보가 수정되었습니다.`);
 }
 }
 function addNewMasterItem() {
 const skuId = document.getElementById('newSkuId').value.trim();
 const name = document.getElementById('newProdName').value.trim();
 const barcode = document.getElementById('newBarcode').value.trim();
 const firstBlocked = document.getElementById('newBlockedCenters') ? document.getElementById('newBlockedCenters').value.trim() : '';
 const allBlockedInputs = [firstBlocked, ...newFormBlockedCenterExtras].map(s => String(s || '').trim()).filter(Boolean);
 const rawBlocked = allBlockedInputs.join(', ');
 const newProdRemark = document.getElementById('newProdRemark') ? document.getElementById('newProdRemark').value.trim() : '';
 const rawAvailInput = document.getElementById('newAvailStock') ? String(document.getElementById('newAvailStock').value).trim() : '';
 const hasExplicitStockInput = rawAvailInput !== '' && !isNaN(Number(rawAvailInput));
 const availStockVal = hasExplicitStockInput ? Math.round(Number(rawAvailInput)) : 0;
 const itemCode = document.getElementById('newItemCode') ? document.getElementById('newItemCode').value.trim() : '';
 const internalName = document.getElementById('newInternalName') ? document.getElementById('newInternalName').value.trim() : '';
 const stockMult = document.getElementById('newStockMult') ? Math.max(1, Number(document.getElementById('newStockMult').value || 1)) : 1;
 const stockDiv = document.getElementById('newStockDiv') ? Math.max(1, Number(document.getElementById('newStockDiv').value || 1)) : 1;
 const boxQty = Math.max(1, Number(document.getElementById('newBoxQty').value || 1));
 const cost = Number(document.getElementById('newCost').value || 0);
 const price = Number(document.getElementById('newPrice').value || 0);
 const salePrice = document.getElementById('newSalePrice') ? Number(document.getElementById('newSalePrice').value || 0) : 0;
 const itemCode2 = document.getElementById('newItemCode2') ? document.getElementById('newItemCode2').value.trim() : '';
 const internalName2 = document.getElementById('newInternalName2') ? document.getElementById('newInternalName2').value.trim() : '';
 const stockMult2 = document.getElementById('newStockMult2') ? Math.max(1, Number(document.getElementById('newStockMult2').value || 1)) : 1;
 const stockDiv2 = document.getElementById('newStockDiv2') ? Math.max(1, Number(document.getElementById('newStockDiv2').value || 1)) : 1;
 const rawAvail2 = document.getElementById('newAvailStock2') ? String(document.getElementById('newAvailStock2').value).trim() : '';
 const combinedFormSlots = [];
 if (itemCode2 || internalName2 || rawAvail2 !== '') {
  combinedFormSlots.push({
  itemCode: itemCode2,
  internalName: internalName2,
  stockMult: stockMult2,
  stockDiv: stockDiv2,
  availStock: rawAvail2
  });
 }
 newFormBundleSlots.forEach(s => {
  if (s.itemCode || s.internalName || String(s.availStock).trim() !== '') { combinedFormSlots.push(s); }
 });
 const validExtras = combinedFormSlots;
 let noStockManage = document.getElementById('newNoStockManage') ? (document.getElementById('newNoStockManage').value === 'true') : false;
 if (hasExplicitStockInput || itemCode || validExtras.length > 0) { noStockManage = false; }
 if (!hasValidSkuId(skuId)) {
  showToast('⚠️ SKU ID를 입력해 주세요. (SKU ID가 없는 제품은 테이블에서 제외됩니다)');
  return;
 }
 if (!name) {
  showToast('⚠️ 쿠팡 상품명을 입력해 주세요.');
  return;
 }
 if (!noStockManage && (itemCode || hasExplicitStockInput)) {
  const resolvedCode = itemCode || `SKU-${skuId}`;
  const existingInv = findInventoryItem(resolvedCode, '', '');
  if (existingInv) {
  if (hasExplicitStockInput) {
   existingInv.stock = availStockVal;
   existingInv.availStock = availStockVal;
  }
  } else {
  inventoryItems.unshift({
   warehouse: '광주물류센터',
   itemCode: resolvedCode,
   itemName: internalName || name,
   spec: barcode,
   location: '',
   safeStock: 0,
   stock: availStockVal,
   pendingQty: 0,
   availStock: availStockVal
  });
  }
 }
 const bundleExtras = [];
 validExtras.forEach((slot, sIdx) => {
  const slotNum = sIdx + 2;
  const rawAv = String(slot.availStock === undefined || slot.availStock === null ? '' : slot.availStock).trim();
  const hasAv = rawAv !== '' && !isNaN(Number(rawAv));
  const avVal = hasAv ? Math.round(Number(rawAv)) : 0;
  const resolvedExCode = (slot.itemCode || '').trim() || (hasAv ? `SKU-${skuId}-${slotNum}` : '');
  if (!noStockManage && (resolvedExCode || hasAv)) {
  const exInv = findInventoryItem(resolvedExCode, '', '');
  if (exInv) {
   if (hasAv) {
   exInv.stock = avVal;
   exInv.availStock = avVal;
   }
  } else if (resolvedExCode) {
   inventoryItems.unshift({
   warehouse: '광주물류센터',
   itemCode: resolvedExCode,
   itemName: slot.internalName || `${name} (구성${slotNum})`,
   spec: barcode,
   location: '',
   safeStock: 0,
   stock: avVal,
   pendingQty: 0,
   availStock: avVal
   });
  }
  }
  bundleExtras.push({
  itemCode: resolvedExCode,
  internalName: (slot.internalName || '').trim(),
  stockMult: Math.max(1, Number(slot.stockMult || 1)),
  stockDiv: Math.max(1, Number(slot.stockDiv || 1)),
  ratioCustomized: (Number(slot.stockMult || 1) !== 1 || Number(slot.stockDiv || 1) !== 1)
  });
 });
 saveInventoryItems();
 const defBlocked = inferDefaultBlockedCenters(name, itemCode, internalName);
 const finalBlocked = rawBlocked || defBlocked;
 if (newProdRemark) {
  productRemarks[name] = newProdRemark;
  saveCenterItemRemarks();
 }
 const newEntry = normalizeMasterBlockedCenters(normalizeMasterBundleData({
  skuId,
  name,
  barcode,
  remark: newProdRemark,
  blockedCenters: finalBlocked,
  blockedCenterSlots: parseBlockedCentersList(finalBlocked),
  blockedCentersCustomized: Boolean(rawBlocked),
  itemCode: itemCode || (hasExplicitStockInput ? `SKU-${skuId}` : ''),
  internalName,
  stockMult,
  stockDiv,
  ratioCustomized: (stockMult !== 1 || stockDiv !== 1),
  bundleExtras,
  cost,
  price,
  salePrice,
  boxQty,
  innerQty: boxQty,
  noStockManage
 }));
 masterItems.unshift(newEntry);
 saveMasterItems();
 if (listWb || uploadedListRows.length > 0) processFiles({ skipLedgerUpsert: true });
 renderMasterTable();
 document.getElementById('newSkuId').value = '';
 document.getElementById('newProdName').value = '';
 document.getElementById('newBarcode').value = '';
 if (document.getElementById('newBlockedCenters')) document.getElementById('newBlockedCenters').value = '';
 if (document.getElementById('newProdRemark')) document.getElementById('newProdRemark').value = '';
 newFormBlockedCenterExtras = [];
 renderNewFormBlockedCenterSlots();
 if (document.getElementById('newNoStockManage')) document.getElementById('newNoStockManage').value = 'false';
 if (document.getElementById('newItemCode')) document.getElementById('newItemCode').value = '';
 if (document.getElementById('newInternalName')) document.getElementById('newInternalName').value = '';
 if (document.getElementById('newStockMult')) document.getElementById('newStockMult').value = '1';
 if (document.getElementById('newStockDiv')) document.getElementById('newStockDiv').value = '1';
 if (document.getElementById('newAvailStock')) document.getElementById('newAvailStock').value = '';
 if (document.getElementById('newItemCode2')) document.getElementById('newItemCode2').value = '';
 if (document.getElementById('newInternalName2')) document.getElementById('newInternalName2').value = '';
 if (document.getElementById('newStockMult2')) document.getElementById('newStockMult2').value = '1';
 if (document.getElementById('newStockDiv2')) document.getElementById('newStockDiv2').value = '1';
 if (document.getElementById('newAvailStock2')) document.getElementById('newAvailStock2').value = '';
 if (document.getElementById('newSalePrice')) document.getElementById('newSalePrice').value = '0';
 newFormBundleSlots = [];
 renderNewFormBundleSlots();
 showToast(`✅ [${name}] (SKU: ${skuId}${bundleExtras.length > 0 ? ` · ${bundleExtras.length + 1}종 세트` : ''}) 품목이 추가되었습니다.`);
 }
 