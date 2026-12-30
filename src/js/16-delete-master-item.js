function deleteMasterItem(idx) {
 const target = masterItems[idx];
 if (!target) return;
 showConfirmModal('품목 삭제', `[${target.name}] 품목을 마스터에서 삭제하시겠습니까?`, () => {
  masterItems.splice(idx, 1);
  saveMasterItems();
  renderMasterTable();
  showToast('🗑️ 품목이 삭제되었습니다.');
 });
 }
 function resetMasterToDefault() {
 showConfirmModal('품목 마스터 전체 비우기', '현재 저장된 품목 마스터 리스트를 모두 비우시겠습니까? (다시 엑셀을 업로드할 수 있습니다)', () => {
  masterItems = [];
  saveMasterItems();
  renderMasterTable();
  showToast('🗑️ 품목 마스터 리스트를 비웠습니다.');
 });
 }
 function parseMasterSheet(wb, filename) {
 const ws = wb.Sheets[wb.SheetNames[0]];
 const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });
 if (!rows.length) {
  showToast('⚠️ 엑셀 파일에 데이터가 없습니다.');
  return;
 }
 const parsed = [];
 let skippedNoSkuCount = 0;
 let stockUpdated = false;
 let autoTurnedOnCount = 0;
 const skuRowCounts = {};
 rows.forEach(r => {
  const sId = String(r['SKU ID'] || r['SKU 번호'] || r['SKU_ID'] || "").trim();
  if (hasValidSkuId(sId)) { skuRowCounts[sId] = (skuRowCounts[sId] || 0) + 1; }
 });
 rows.forEach(r => {
  const name = String(r['상품명'] || r['SKU 이름'] || r['쿠팡 상품명'] || r['품명'] || "").trim();
  if (!name) return;
  const skuId = String(r['SKU ID'] || r['SKU 번호'] || r['SKU_ID'] || "").trim();
  if (!hasValidSkuId(skuId)) {
  skippedNoSkuCount++;
  return;
  }
  const isMultiRowSku = (skuRowCounts[skuId] || 0) > 1;
  const existingInParsed = parsed.find(p => String(p.skuId).trim() === skuId);
  const barcode = String(r['바코드'] || "").trim();
  const itemCode = String(r['품목코드'] || r['품목코드1'] || "").trim();
  const internalName = String(r['품명'] || r['품명1'] || r['내부품명'] || "").trim();
  const rawBlockedCol = String(r['출고불가센터'] || r['출고불가 센터'] || r['출고제한센터'] || "").trim();
  const rawRemarkCol = String(r['비고'] || r['제품별 비고'] || r['특이건 메모'] || r['메모'] || "").trim();
  const rawManage = String(r['재고관리'] || r['재고관리여부'] || "").trim();
  let noStockManage = (rawManage === '안함' || rawManage === '제외' || rawManage === 'N' || rawManage === 'false' || r['noStockManage'] === true);
  const rawLockCol = String(r['재고고정여부'] || r['재고고정'] || r['재고잠금'] || "").trim();
  const hasExplicitLockCol = (rawLockCol === '고정' || rawLockCol === '잠금' || rawLockCol === '연동' || rawLockCol === '해제');
  const explicitLockVal = (rawLockCol === '고정' || rawLockCol === '잠금');
  const rawPrice = String(r['납품가'] || r['납품가(VAT포함)'] || r['납품단가'] || r['단가'] || "0").replace(/,/g, '').trim();
  const rawCost = String(r['입고가'] || r['입고가(VAT별도)'] || r['원가'] || "0").replace(/,/g, '').trim();
  const rawSale = String(r['쿠팡 판매가(VAT포함)'] || r['쿠팡판매가'] || r['판매가'] || "").replace(/,/g, '').trim();
  const price = isNaN(Number(rawPrice)) ? 0 : Number(rawPrice);
  const cost = isNaN(Number(rawCost)) ? 0 : Number(rawCost);
  const boxQty = Math.max(1, Number(r['Box 내 총수량'] || r['박스입수량'] || r['입수량'] || 1));
  const cleanCode = itemCode === '미입력' ? '' : itemCode;
  const cleanIntName = internalName === '미입력' ? '' : internalName;
  let inv = findInventoryItem(cleanCode, cleanIntName, name);
  const prevMaster = findMasterItem(skuId, name);
  if (prevMaster) normalizeMasterBundleData(prevMaster);
  const currentSlotNum = existingInParsed ? (existingInParsed.bundleExtras.length + 2) : 1;
  const prevSlotLocked = prevMaster ? isComponentStockLocked(prevMaster, currentSlotNum, cleanCode) : false;
  const slotLocked = hasExplicitLockCol ? explicitLockVal : prevSlotLocked;
  const bundleExtras = [];
  if (!isMultiRowSku && !existingInParsed) {
  for (let slot = 2; slot <= 6; slot++) {
   const cCol = String(r[`품목코드${slot}`] || (slot === 2 ? r['세트품목코드'] : '') || '').trim();
   const nCol = String(r[`품명${slot}`] || (slot === 2 ? r['세트품명'] : '') || '').trim();
   const cleanC = (cCol === '미입력' || cCol === '-') ? '' : cCol;
   const cleanN = (nCol === '미입력' || nCol === '-') ? '' : nCol;
   const prevEx = (prevMaster && prevMaster.bundleExtras && prevMaster.bundleExtras[slot - 2]) ? prevMaster.bundleExtras[slot - 2] : null;
   if (cleanC || cleanN || prevEx) {
   const finalC = cleanC || (prevEx ? prevEx.itemCode : '');
   const invEx = finalC ? findInventoryItem(finalC, cleanN || (prevEx ? prevEx.internalName : ''), '') : null;
   const inferredEx = inferDefaultRatio(name, finalC, invEx);
   const mEx = Math.max(1, Number(r[`세트배수${slot}`] || (prevEx && prevEx.stockMult) || inferredEx.mult || 1));
   const dEx = Math.max(1, Number(r[`포장단위${slot}`] || (prevEx && prevEx.stockDiv) || inferredEx.div || 1));
   if (finalC || cleanN || (prevEx && (prevEx.itemCode || prevEx.internalName))) {
    bundleExtras.push({
    itemCode: finalC || (invEx ? invEx.itemCode : ''),
    internalName: cleanN || (invEx ? invEx.itemName : (prevEx ? prevEx.internalName : '')),
    stockMult: mEx,
    stockDiv: dEx,
    ratioCustomized: Boolean(r[`세트배수${slot}`] || r[`포장단위${slot}`] || (prevEx && prevEx.ratioCustomized)),
    noStockManage: prevEx ? Boolean(prevEx.noStockManage) : false,
    stockLocked: prevEx ? Boolean(prevEx.stockLocked) : undefined,
    stockLockedCustomized: prevEx ? Boolean(prevEx.stockLockedCustomized) : false
    });
   }
   }
  }
  }
  const rawStockCell = r['현재 가용재고(잘넷)'] !== undefined ? r['현재 가용재고(잘넷)'] : (r['현재 가용재고'] !== undefined ? r['현재 가용재고'] : (r['가용재고'] !== undefined ? r['가용재고'] : r['재고']));
  const rawVentaCell = r['벤타 재고'] !== undefined ? r['벤타 재고'] : r['벤타새상품'];
  const hasStockCol = (rawStockCell !== undefined || rawVentaCell !== undefined);
  if (hasStockCol) {
  const rawSt = String(rawStockCell === undefined ? '' : rawStockCell).replace(/,/g, '').trim();
  const rawVt = String(rawVentaCell === undefined ? '' : rawVentaCell).replace(/,/g, '').trim();
  const hasValidSt = (rawSt !== '' && rawSt !== '-' && rawSt !== '재고 미등록' && !isNaN(Number(rawSt)));
  const hasValidVt = (rawVt !== '' && rawVt !== '-' && rawVt !== '재고 미등록' && !isNaN(Number(rawVt)));
  if (hasValidSt || hasValidVt) {
   const stVal = hasValidSt ? Math.round(Number(rawSt)) : (inv ? Number(inv.stock || 0) : 0);
   const vtVal = hasValidVt ? Math.round(Number(rawVt)) : (inv ? Number(inv.ventaStock || 0) : 0);
   if (noStockManage) {
   noStockManage = false;
   autoTurnedOnCount++;
   }
   const targetCode = cleanCode || (inv ? inv.itemCode : `SKU-${skuId}`);
   if (inv) {
   if (!slotLocked) {
    if (hasValidSt) {
     inv.stock = stVal;
     inv.availStock = stVal;
    }
    if (hasValidVt) inv.ventaStock = vtVal;
    stockUpdated = true;
   }
   } else if (targetCode) {
   inv = {
    warehouse: '광주물류센터',
    itemCode: targetCode,
    itemName: cleanIntName || name,
    spec: barcode,
    location: '',
    safeStock: 0,
    stock: stVal,
    ventaStock: vtVal,
    pendingQty: 0,
    availStock: stVal
   };
   inventoryItems.push(inv);
   stockUpdated = true;
   }
  }
  } else if ((inv || bundleExtras.length > 0) && noStockManage) {
  noStockManage = false;
  autoTurnedOnCount++;
  }
  const preservedSalePrice = (rawSale !== '' && !isNaN(Number(rawSale)) && Number(rawSale) > 0)
  ? Number(rawSale)
  : (prevMaster && prevMaster.salePrice ? Number(prevMaster.salePrice) : 0);
  const inferred = inferDefaultRatio(name, cleanCode || (inv ? inv.itemCode : ''), inv);
  const stockMult = Math.max(1, Number(r['쿠팡세트배수'] || r['세트배수'] || r['세트배수1'] || inferred.mult || 1));
  const stockDiv = Math.max(1, Number(r['재고포장단위'] || r['포장단위'] || r['포장단위1'] || inferred.div || 1));
  const defBlocked = inferDefaultBlockedCenters(name, cleanCode || (inv ? inv.itemCode : ''), cleanIntName || (inv ? inv.itemName : ''));
  const finalBlocked = rawBlockedCol !== ''
  ? (rawBlockedCol === '-' || rawBlockedCol === '없음' ? '' : rawBlockedCol)
  : (prevMaster && prevMaster.blockedCentersCustomized ? prevMaster.blockedCenters : defBlocked);
  const finalRemark = rawRemarkCol !== '' ? rawRemarkCol : (prevMaster && prevMaster.remark ? prevMaster.remark : getProductRemark(name, skuId));
  if (finalRemark) { productRemarks[name] = finalRemark; }
  if (existingInParsed) {
  existingInParsed.cost = Math.round(Number(existingInParsed.cost || 0) + cost);
  existingInParsed.price = Math.round(Number(existingInParsed.price || 0) + price);
  const extraCode = cleanCode || (inv ? inv.itemCode : '');
  const extraName = cleanIntName || (inv ? inv.itemName : '');
  if (extraCode || extraName) {
   existingInParsed.bundleExtras.push({
   itemCode: extraCode,
   internalName: extraName,
   stockMult,
   stockDiv,
   ratioCustomized: Boolean(r['쿠팡세트배수'] || r['세트배수'] || r['재고포장단위'] || r['포장단위']),
   noStockManage,
   stockLocked: slotLocked,
   stockLockedCustomized: Boolean(hasExplicitLockCol || (prevMaster && prevMaster.bundleExtras && prevMaster.bundleExtras[currentSlotNum - 2] && prevMaster.bundleExtras[currentSlotNum - 2].stockLockedCustomized))
   });
   normalizeMasterBundleData(existingInParsed);
  }
  } else {
  parsed.push(normalizeMasterBlockedCenters(normalizeMasterBundleData({
   skuId,
   name,
   barcode,
   remark: finalRemark,
   blockedCenters: finalBlocked,
   blockedCenterSlots: parseBlockedCentersList(finalBlocked),
   blockedCentersCustomized: Boolean(rawBlockedCol !== '' || (prevMaster && prevMaster.blockedCentersCustomized)),
   itemCode: cleanCode || (inv ? inv.itemCode : ''),
   internalName: cleanIntName || (inv ? inv.itemName : ''),
   stockMult,
   stockDiv,
   ratioCustomized: Boolean(r['쿠팡세트배수'] || r['세트배수'] || r['재고포장단위'] || r['포장단위']),
   bundleExtras,
   cost,
   price,
   salePrice: preservedSalePrice,
   boxQty,
   innerQty: boxQty,
   noStockManage,
   noStockManageSlot1: noStockManage,
   stockLocked: slotLocked,
   stockLockedCustomized: Boolean(hasExplicitLockCol || (prevMaster && prevMaster.stockLockedCustomized))
  })));
  }
 });
 saveCenterItemRemarks();
 if (stockUpdated) saveInventoryItems();
 if (parsed.length > 0) {
  if(historyPreviewRecord)closeHistoryPreview();
  masterItems = parsed;
  saveMasterItems();
  if (listWb || uploadedListRows.length > 0) processFiles({ skipLedgerUpsert: true });
  renderMasterTable();
  const skipNote = skippedNoSkuCount > 0 ? ` (SKU ID 없는 ${skippedNoSkuCount}건 제외)` : '';
  const autoNote = autoTurnedOnCount > 0 ? ` · 재고입력 ${autoTurnedOnCount}종 자동 재고관리 켜짐` : '';
  showToast(`✅ ${filename} (${parsed.length}종) 마스터 등록 완료!${skipNote}${autoNote}`);
 } else {
  showToast('⚠️ 유효한 [SKU ID]와 [상품명]이 있는 행을 찾을 수 없습니다. (SKU ID 없는 품목은 제외됩니다)');
 }
 }
 function handleMasterExcelUpload(e) {
 const file = e.target.files && e.target.files[0];
 if (!file) return;
 const reader = new FileReader();
 reader.onerror = function() {
  showToast('⚠️ 납품품목 엑셀 파일을 읽지 못했습니다.');
  e.target.value = '';
 };
 reader.onload = function(evt) {
  try {
   const data = new Uint8Array(evt.target.result);
   const wb = XLSX.read(data, { type: 'array' });
   const ws = wb.Sheets[wb.SheetNames[0]];
   const previewRows = ws ? XLSX.utils.sheet_to_json(ws, { defval: "" }) : [];
   const validSkuSet = new Set();
   previewRows.forEach(r => {
    const nm = String(r['상품명'] || r['SKU 이름'] || r['쿠팡 상품명'] || r['품명'] || "").trim();
    const sId = String(r['SKU ID'] || r['SKU 번호'] || r['SKU_ID'] || "").trim();
    if (nm && hasValidSkuId(sId)) validSkuSet.add(sId);
   });
   if (validSkuSet.size === 0) {
    showToast('⚠️ 유효한 [SKU ID]와 [상품명]이 있는 행을 찾을 수 없습니다. 기존 목록을 유지했습니다.');
    return;
   }
   if (masterItems.length > 0) {
    showConfirmModal(
     '납품품목 마스터 엑셀 업로드 확인',
     `파일: ${file.name}\n인식된 SKU: ${validSkuSet.size}종\n\n현재 등록된 마스터 품목 ${masterItems.length}종을 업로드 파일 기준으로 교체합니다. 계속하시겠습니까?`,
     () => parseMasterSheet(wb, file.name)
    );
   } else {
    parseMasterSheet(wb, file.name);
   }
  } catch (err) {
   showToast('⚠️ 납품품목 엑셀 형식을 처리하지 못했습니다. 파일을 확인해 주세요.');
  } finally {
   e.target.value = '';
  }
 };
 reader.readAsArrayBuffer(file);
 }
 