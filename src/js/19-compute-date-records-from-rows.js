function computeDateRecordsFromRows(listRows, mappedProductSet) {
  const fallbackDate = document.getElementById('defaultDateInput').value || formatLocalTodayYmd();
 const byDate = {};
 listRows.forEach(row => {
  const skuId = String(row['SKU 번호'] || row['SKU ID'] || "").trim();
  const skuName = String(row['SKU 이름'] || row['상품명'] || "").trim();
  const center = String(row['물류센터'] || "").trim();
  const confirmedQty = Number(row['확정수량'] || 0);
  if (confirmedQty <= 0 || !skuName || !center) return;
  const dStr = extractRowDate(row, row.__resolvedDate || fallbackDate);
  if (!byDate[dStr]) {
  byDate[dStr] = {
   date: dStr,
   orderCount: 0,
   confirmedQty: 0,
   mappedQty: 0,
   skuMap: {},
   centerMap: {}
  };
  }
  const bucket = byDate[dStr];
  bucket.orderCount += 1;
  bucket.confirmedQty += confirmedQty;
  const mItem = findMasterItem(skuId, skuName);
  const listPriceRaw = String(row['납품단가'] || row['단가'] || row['매입가'] || "0").replace(/,/g, '').trim();
  const listPrice = isNaN(Number(listPriceRaw)) ? 0 : Number(listPriceRaw);
  const canonicalName = mItem ? mItem.name : skuName;
  const resolvedSkuId = (mItem && mItem.skuId) ? mItem.skuId : skuId;
  const cost = deliveryDialog.active && row.__unitCost!=null ? Number(row.__unitCost) : (mItem && mItem.cost > 0) ? Number(mItem.cost) : Number(row.__unitCost || 0);
  const price = deliveryDialog.active && row.__unitPrice!=null ? Number(row.__unitPrice) : (mItem && mItem.price > 0) ? Number(mItem.price) : (listPrice > 0 ? listPrice : Number(row.__unitPrice || 0));
  const boxQty = (mItem && mItem.boxQty) ? Math.max(1, Number(mItem.boxQty)) : Math.max(1, Number(row.__boxQty || 1));
  const isMapped = !mappedProductSet || mappedProductSet.has(canonicalName) || mappedProductSet.has(skuName);
  const appliedQty = isMapped ? confirmedQty : 0;
  bucket.mappedQty += appliedQty;
  if (!bucket.skuMap[canonicalName]) {
  bucket.skuMap[canonicalName] = {
   skuId: resolvedSkuId,
   name: canonicalName,
   qty: 0,
   boxQty,
   cost,
   price,
   byCenter: {},
   poByCenter: {},
   poRowsByCenter: {}
  };
  }
  bucket.skuMap[canonicalName].qty += appliedQty;
  bucket.skuMap[canonicalName].byCenter[center] = (bucket.skuMap[canonicalName].byCenter[center] || 0) + appliedQty;
  const rowPo = extractRowPoNumber(row);
  if (appliedQty > 0) {
  if (!bucket.skuMap[canonicalName].poByCenter[center]) { bucket.skuMap[canonicalName].poByCenter[center] = []; }
  if (rowPo && rowPo !== '-') {
   String(rowPo).split(/[,/]+/).map(s => s.trim()).filter(s => s && s !== '-').forEach(p => {
   if (!bucket.skuMap[canonicalName].poByCenter[center].includes(p)) { bucket.skuMap[canonicalName].poByCenter[center].push(p); }
   });
  }
  if (!bucket.skuMap[canonicalName].poRowsByCenter[center]) { bucket.skuMap[canonicalName].poRowsByCenter[center] = []; }
  bucket.skuMap[canonicalName].poRowsByCenter[center].push({
   poNumber: rowPo || '',
   qty: appliedQty,
   remark: String(row['비고'] || '').trim()
  });
  }
  if (!bucket.centerMap[center]) {
  bucket.centerMap[center] = { center, qty: 0, boxes: 0 };
  }
  bucket.centerMap[center].qty += appliedQty;
 });
 if(!deliveryDialog.active)recordRowsIntoPoHistory(listRows, fallbackDate);
 const records = Object.values(byDate).map(b => {
  let revenueSupply = 0;
  let revenueVat = 0;
  let costSupply = 0;
  let costVat = 0;
  let totalBoxes = 0;
  let totalStockDeductQty = 0;
  const centerDeductMap = {};
  const itemsSummary = [];
  Object.values(b.skuMap).forEach(s => {
  const fin = calcRowFinancials(s.qty, s.cost, s.price);
  let itemBoxes = 0;
  let itemDeductQty = 0;
  Object.entries(s.byCenter).forEach(([cName, cQty]) => {
   const bx = Math.ceil(cQty / s.boxQty);
   const cDeduct = calcProductStockDeductQty(s.skuId, s.name, cQty);
   itemBoxes += bx;
   itemDeductQty += cDeduct;
   if (b.centerMap[cName]) {
   b.centerMap[cName].boxes += bx;
   b.centerMap[cName].stockDeductQty = (b.centerMap[cName].stockDeductQty || 0) + cDeduct;
   }
   centerDeductMap[cName] = (centerDeductMap[cName] || 0) + cDeduct;
  });
  if (itemDeductQty === 0 && s.qty > 0) {
   itemDeductQty = calcProductStockDeductQty(s.skuId, s.name, s.qty);
  }
  revenueSupply += fin.revSupply;
  revenueVat += fin.revVat;
  costSupply += fin.costSupply;
  costVat += fin.costVat;
  totalBoxes += itemBoxes;
  totalStockDeductQty += itemDeductQty;
  itemsSummary.push({
   skuId: s.skuId || '',
   name: s.name,
   boxQty: s.boxQty,
   unitCost: s.cost,
   unitPrice: s.price,
   byCenter: { ...s.byCenter },
   poByCenter: { ...(s.poByCenter || {}) },
   poRowsByCenter: { ...(s.poRowsByCenter || {}) },
   qty: s.qty,
   stockDeductQty: itemDeductQty,
   boxes: itemBoxes,
   rev: fin.revSupply,
   revVat: fin.revVat,
   cost: fin.costSupply,
   costVat: fin.costVat,
   profit: fin.profitSupply,
   profitVat: fin.profitVat
  });
  });
  const centersSummary = Object.values(b.centerMap).map(c => ({
  ...c,
  stockDeductQty: c.stockDeductQty !== undefined ? c.stockDeductQty : (centerDeductMap[c.center] || c.qty || 0)
  }));
  return {
  id: 'date_' + b.date,
  vatFixedVersion: 2,
  date: b.date,
  label: '발주 LIST 자동집계',
  orderCount: b.orderCount,
  skuCount: itemsSummary.length,
  centerCount: centersSummary.length,
  confirmedQty: b.confirmedQty,
  mappedQty: b.mappedQty,
  stockDeductQty: totalStockDeductQty,
  totalBoxes: totalBoxes,
  revenue: revenueSupply,
  revenueVat: revenueVat,
  cost: costSupply,
  costVat: costVat,
  profit: revenueSupply - costSupply,
  profitVat: revenueVat - costVat,
  itemsSummary,
  centersSummary
  };
 });
 records.sort((a, b) => a.date.localeCompare(b.date));
 return records;
 }
 function upsertLedgerRecords(newRecords) {
 newRecords.forEach(rawRec => {
  const rec = normalizeDateRecord(rawRec);
  const idx = dateLedgerRecords.findIndex(r => r.date === rec.date);
  if (idx >= 0) {
  const prevRec = dateLedgerRecords[idx];
  if (prevRec && Array.isArray(prevRec.itemsSummary) && Array.isArray(rec.itemsSummary)) {
   rec.itemsSummary.forEach(newIt => {
   const oldIt = prevRec.itemsSummary.find(o => (newIt.skuId && o.skuId === newIt.skuId) || o.name === newIt.name);
   if (!oldIt) return;
   if (!newIt.poByCenter) newIt.poByCenter = {};
   if (!newIt.poRowsByCenter) newIt.poRowsByCenter = {};
   if (oldIt.poByCenter) {
    Object.keys(oldIt.poByCenter).forEach(cName => {
    if ((!newIt.poByCenter[cName] || newIt.poByCenter[cName].length === 0) &&
     Array.isArray(oldIt.poByCenter[cName]) && oldIt.poByCenter[cName].length > 0) {
     newIt.poByCenter[cName] = [...oldIt.poByCenter[cName]];
    }
    });
   }
   if (oldIt.poRowsByCenter) {
    Object.keys(oldIt.poRowsByCenter).forEach(cName => {
    if ((!newIt.poRowsByCenter[cName] || newIt.poRowsByCenter[cName].length === 0) &&
     Array.isArray(oldIt.poRowsByCenter[cName]) && oldIt.poRowsByCenter[cName].length > 0) {
     newIt.poRowsByCenter[cName] = oldIt.poRowsByCenter[cName].map(r => ({ ...r }));
    }
    });
   }
   });
  }
  dateLedgerRecords[idx] = rec;
  } else {
  dateLedgerRecords.push(rec);
  }
 });
 backfillDateLedgerPoFromHistory();
 dateLedgerRecords.sort((a, b) => a.date.localeCompare(b.date));
 saveDateLedger();
 }
 function resolveSavedPoForDateCenterItem(dateStr, centerName, itemObj) {
 if (itemObj && itemObj.poByCenter && itemObj.poByCenter[centerName]) {
  const p = itemObj.poByCenter[centerName];
  if (Array.isArray(p) && p.length > 0) return p.join(', ');
  if (typeof p === 'string' && p.trim() !== '') return p.trim();
 }
 const k1 = getPoHistoryKey(dateStr, centerName, itemObj ? itemObj.name : '');
 if (poHistoryByDate[k1] && poHistoryByDate[k1].length > 0) { return poHistoryByDate[k1].join(', '); }
 if (itemObj && itemObj.skuId) {
  const k2 = getPoHistoryKey(dateStr, centerName, itemObj.skuId);
  if (poHistoryByDate[k2] && poHistoryByDate[k2].length > 0) { return poHistoryByDate[k2].join(', '); }
 }
 return '';
 }
 function loadDateRecordToConverter(dateStr, inDialog=false) {
 if (!dateStr) return;
 if(!inDialog)backfillDateLedgerPoFromHistory();
 const found = dateLedgerRecords.find(r => r.date === dateStr) ||
       currentRunDateRecords.find(r => r.date === dateStr);
 if (!found) {
  showToast(`⚠️ [${dateStr}] 일자의 납품 데이터를 찾을 수 없습니다.`);
  return;
 }
 const rec = normalizeDateRecord(found);
 unpinAndHidePopup();
 const syntheticRows = [];
 const items = Array.isArray(rec.itemsSummary) ? rec.itemsSummary : [];
 const centers = Array.isArray(rec.centersSummary) ? rec.centersSummary : [];
 if (items.length > 0) {
  const hasByCenter = items.some(it => it.byCenter && Object.keys(it.byCenter).length > 0);
  if (hasByCenter) {
  items.forEach(it => {
   const mItem = findMasterItem(it.skuId || '', it.name);
   const skuId = it.skuId || (mItem ? mItem.skuId : '');
   const revVat = it.revVat !== undefined ? Number(it.revVat) : Math.round(Number(it.rev || 0) * 1.1);
   const costSupply = it.cost !== undefined ? Number(it.cost) : Math.max(0, Number(it.rev || 0) - Number(it.profit || 0));
   const unitPrice = it.unitPrice !== undefined ? Number(it.unitPrice) : (it.qty > 0 ? Math.round(revVat / it.qty) : (mItem ? mItem.price : 0));
   const unitCost = it.unitCost !== undefined ? Number(it.unitCost) : (it.qty > 0 ? Math.round(costSupply / it.qty) : (mItem ? mItem.cost : 0));
   const boxQty = it.boxQty || (mItem && mItem.boxQty ? Number(mItem.boxQty) : (it.boxes > 0 && it.qty > 0 ? Math.max(1, Math.round(it.qty / it.boxes)) : 1));
   Object.entries(it.byCenter || {}).forEach(([cName, cQty]) => {
   if (Number(cQty) > 0) {
    const resolvedPoStr = resolveSavedPoForDateCenterItem(rec.date, cName, it);
    const savedPoRows = (it.poRowsByCenter && Array.isArray(it.poRowsByCenter[cName])) ? it.poRowsByCenter[cName] : [];
    const sumSavedPoQty = savedPoRows.reduce((acc, r) => acc + Number(r.qty || 0), 0);
    const curRem = getCenterItemRemark(cName, it.name);
    if (savedPoRows.length > 1 && sumSavedPoQty === Number(cQty)) {
    savedPoRows.forEach(pRow => {
     if (Number(pRow.qty || 0) > 0) {
     const rowPoVal = pRow.poNumber || resolvedPoStr || '';
     syntheticRows.push({
      '발주번호': rowPoVal,
      'SKU 번호': skuId,
      'SKU 이름': it.name,
      '물류센터': cName,
      '확정수량': Number(pRow.qty),
      '납품단가': unitPrice,
      '입고예정일': rec.date,
      '비고': pRow.remark || curRem || '',
      __poNumber: rowPoVal,
      __resolvedDate: rec.date,
      __unitCost: unitCost,
      __unitPrice: unitPrice,
      __boxQty: boxQty
     });
     }
    });
    } else {
    const singlePoVal = resolvedPoStr || (savedPoRows[0] && savedPoRows[0].poNumber) || '';
    syntheticRows.push({
     '발주번호': singlePoVal,
     'SKU 번호': skuId,
     'SKU 이름': it.name,
     '물류센터': cName,
     '확정수량': Number(cQty),
     '납품단가': unitPrice,
     '입고예정일': rec.date,
     '비고': curRem || (savedPoRows[0] && savedPoRows[0].remark) || '',
     __poNumber: singlePoVal,
     __resolvedDate: rec.date,
     __unitCost: unitCost,
     __unitPrice: unitPrice,
     __boxQty: boxQty
    });
    }
   }
   });
  });
  } else {
  const centerBuckets = centers.length > 0
   ? centers.map(c => ({ center: c.center, rem: Number(c.qty || 0) }))
   : [{ center: '물류센터(통합)', rem: Infinity }];
  items.forEach(it => {
   const mItem = findMasterItem(it.skuId || '', it.name);
   const skuId = it.skuId || (mItem ? mItem.skuId : '');
   const revVat = it.revVat !== undefined ? Number(it.revVat) : Math.round(Number(it.rev || 0) * 1.1);
   const costSupply = it.cost !== undefined ? Number(it.cost) : Math.max(0, Number(it.rev || 0) - Number(it.profit || 0));
   const unitPrice = it.unitPrice !== undefined ? Number(it.unitPrice) : (it.qty > 0 ? Math.round(revVat / it.qty) : (mItem ? mItem.price : 0));
   const unitCost = it.unitCost !== undefined ? Number(it.unitCost) : (it.qty > 0 ? Math.round(costSupply / it.qty) : (mItem ? mItem.cost : 0));
   const boxQty = it.boxQty || (mItem && mItem.boxQty ? Number(mItem.boxQty) : (it.boxes > 0 && it.qty > 0 ? Math.max(1, Math.round(it.qty / it.boxes)) : 1));
   let remItemQty = Number(it.qty || 0);
   for (const cb of centerBuckets) {
   if (remItemQty <= 0) break;
   if (cb.rem <= 0) continue;
   const take = Math.min(remItemQty, cb.rem);
   if (take > 0) {
    cb.rem -= take;
    remItemQty -= take;
    const fbPo = resolveSavedPoForDateCenterItem(rec.date, cb.center, it);
    syntheticRows.push({
    '발주번호': fbPo,
    __poNumber: fbPo,
    'SKU 번호': skuId,
    'SKU 이름': it.name,
    '물류센터': cb.center,
    '확정수량': take,
    '납품단가': unitPrice,
    '입고예정일': rec.date,
    __resolvedDate: rec.date,
    __unitCost: unitCost,
    __unitPrice: unitPrice,
    __boxQty: boxQty
    });
   }
   }
   if (remItemQty > 0) {
   const fallbackCenter = centerBuckets[0] ? centerBuckets[0].center : '물류센터(통합)';
   syntheticRows.push({
    'SKU 번호': skuId,
    'SKU 이름': it.name,
    '물류센터': fallbackCenter,
    '확정수량': remItemQty,
    '납품단가': unitPrice,
    '입고예정일': rec.date,
    __resolvedDate: rec.date,
    __unitCost: unitCost,
    __unitPrice: unitPrice,
    __boxQty: boxQty
   });
   }
  });
  }
 } else {
  const qty = Number(rec.mappedQty || rec.confirmedQty || 1);
  const revVat = rec.revenueVat !== undefined ? Number(rec.revenueVat) : Math.round(Number(rec.revenue || 0) * 1.1);
  const costSupply = rec.cost !== undefined ? Number(rec.cost) : Math.max(0, Number(rec.revenue || 0) - Number(rec.profit || 0));
  const unitPrice = qty > 0 ? Math.round(revVat / qty) : 0;
  const unitCost = qty > 0 ? Math.round(costSupply / qty) : 0;
  const boxQty = rec.totalBoxes > 0 && qty > 0 ? Math.max(1, Math.round(qty / rec.totalBoxes)) : 1;
  syntheticRows.push({
  'SKU 번호': '-',
  'SKU 이름': rec.label || `${rec.date} 수동입력 실적`,
  '물류센터': '수동입력(통합)',
  '확정수량': qty,
  '납품단가': unitPrice,
  '입고예정일': rec.date,
  __resolvedDate: rec.date,
  __unitCost: unitCost,
  __unitPrice: unitPrice,
  __boxQty: boxQty
  });
 }
 listWb = null;
 uploadedListRows = syntheticRows;
 uploadedListFileNames = [`${rec.date}_실적장부복원`];
 activeLoadedLedgerDate = rec.date;
 centerActualBoxOverrides = {};
 isCurrentOrderStockSettled = true;
 if(!inDialog){saveCenterActualBoxOverrides();markOrderRowsSettled(syntheticRows,true)}
 document.getElementById('defaultDateInput').value = rec.date;
 const m = rec.date.match(/(\d{4})-(\d{2})-(\d{2})/);
 if (m) { document.getElementById('sheetNameInput').value = m[2] + m[3]; }
 const dropEl = document.getElementById('dropList');
 const statusEl = document.getElementById('statusList');
 if (!inDialog && dropEl && statusEl) {
  dropEl.classList.add('loaded');
  statusEl.style.color = 'var(--success)';
  statusEl.textContent = `✅ [${rec.date}] 연/월/일 실적에서 불러옴 (확정수량 ${formatNum(rec.confirmedQty)}개 · ${rec.skuCount || 1}종)`;
 }

 if(!inDialog)switchTab('converterTab', document.querySelectorAll('.tab-btn')[0]);
 processFiles({ skipLedgerUpsert: true, sourceRecord: rec });
 if(inDialog)return;
 window.scrollTo({ top: 0, behavior: 'smooth' });
 showToast(`📂 [${rec.date}] 일자 납품자료를 자동 변환기 실행 탭에 불러왔습니다.`);
 }
 