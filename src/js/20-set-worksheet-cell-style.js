function setWorksheetCellStyle(ws, r, c, style, numberFormat) {
  const addr = XLSX.utils.encode_cell({ r, c });
  const cell = ws[addr] || { t: 's', v: '' };
  ws[addr] = { ...cell, s: style };
  if (numberFormat) ws[addr].z = numberFormat;
 }
 function styleDeliveryWorksheet(ws, centerTotals, rowMode, maxProdRow, sumQtyRow, sumFinRow, sumVatRow, shipRow, centerEndCol = 29) {
  const sumStartCol = centerEndCol + 1;
  const lastColIdx = sumStartCol + 6;
  const colQtyLetter = XLSX.utils.encode_col(sumStartCol);
  const border = {
   top: { style: 'thin', color: { rgb: 'D7DEE8' } },
   bottom: { style: 'thin', color: { rgb: 'D7DEE8' } },
   left: { style: 'thin', color: { rgb: 'E2E8F0' } },
   right: { style: 'thin', color: { rgb: 'E2E8F0' } }
  };
  const headerStyle = {
   fill: { patternType: 'solid', fgColor: { rgb: '1F4E78' } },
   font: { name: '맑은 고딕', sz: 10, bold: true, color: { rgb: 'FFFFFF' } },
   alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
   border
  };
  const bodyBase = {
   font: { name: '맑은 고딕', sz: 10, color: { rgb: '1E293B' } },
   alignment: { vertical: 'center' },
   border
  };
  const qtyFormat = '#,##0;[Red]-#,##0;"–"';
  const moneyFormat = '#,##0;[Red]-#,##0;"–"';
  const cols = ws['!cols'] || [];
  for (let c = 0; c <= lastColIdx; c++) {
   if (!cols[c]) cols[c] = {};
   if (c >= 3 && c <= centerEndCol && rowMode === 'active') {
    const active = Object.values(centerTotals || {}).some(st => st && st.col === c && Number(st.qtySum || 0) > 0);
    cols[c].hidden = !active;
    if (active && !cols[c].wch) cols[c].wch = 12;
   }
   if ((c === 0 || c === 1) && !cols[c].wch) cols[c].wch = 14;
   if (c === 2 && !cols[c].wch) cols[c].wch = 38;
   if (c >= sumStartCol && !cols[c].wch) cols[c].wch = 16;
  }
  ws['!cols'] = cols;
  ws['!rows'] = ws['!rows'] || [];
  ws['!rows'][0] = { ...(ws['!rows'][0] || {}), hpt: 30 };
  for (let c = 0; c <= lastColIdx; c++) setWorksheetCellStyle(ws, 0, c, headerStyle);
  for (let r = 1; r <= maxProdRow; r++) {
   const excelRow = r + 1;
   const qtyCell = ws[`${colQtyLetter}${excelRow}`];
   const qty = Number(qtyCell && qtyCell.v || 0);
   const hasOrder = Number.isFinite(qty) && qty > 0;
   if (rowMode === 'active') {
    ws['!rows'][r] = { ...(ws['!rows'][r] || {}), hpt: 22, hidden: !hasOrder };
   } else {
    ws['!rows'][r] = { ...(ws['!rows'][r] || {}), hpt: 22 };
   }
   const fill = r % 2 === 0 ? 'F8FAFC' : 'FFFFFF';
   const rowStyle = { ...bodyBase, fill: { patternType: 'solid', fgColor: { rgb: fill } } };
   for (let c = 0; c <= lastColIdx; c++) {
    let fmt = null;
    if (c === 0 || c === 1 || (c >= sumStartCol + 2 && c <= sumStartCol + 5)) fmt = moneyFormat;
    else if ((c >= 3 && c <= sumStartCol) || c === sumStartCol + 1) fmt = qtyFormat;
    else if (c === lastColIdx) fmt = '0.0%';
    setWorksheetCellStyle(ws, r, c, rowStyle, fmt);
   }
  }
  const summaryStyles = [
   [sumQtyRow - 1, 'DBEAFE', '1E3A8A'],
   [sumFinRow - 1, 'DCFCE7', '166534'],
   [sumVatRow - 1, 'BFDBFE', '1E3A8A'],
   [shipRow - 1, 'FEF3C7', '92400E']
  ];
  summaryStyles.forEach(([r, fill, color]) => {
   const style = {
    fill: { patternType: 'solid', fgColor: { rgb: fill } },
    font: { name: '맑은 고딕', sz: 10, bold: true, color: { rgb: color } },
    alignment: { vertical: 'center' },
    border
   };
   for (let c = 0; c <= lastColIdx; c++) {
    const fmt = c === lastColIdx ? '0.0%' : ((c >= sumStartCol && c <= sumStartCol + 5) ? moneyFormat : qtyFormat);
    setWorksheetCellStyle(ws, r, c, style, fmt);
   }
   ws['!rows'][r] = { ...(ws['!rows'][r] || {}), hpt: 23 };
  });
  if (ws['!ref']) {
   const range = XLSX.utils.decode_range(ws['!ref']);
   range.e.r = Math.min(range.e.r, shipRow - 1);
   range.e.c = Math.max(range.e.c, lastColIdx);
   ws['!ref'] = XLSX.utils.encode_range(range);
  }
 }
 function formatCenterItemsWorksheet(ws, rowCount) {
  const border = {
   top: { style: 'thin', color: { rgb: 'D7DEE8' } },
   bottom: { style: 'thin', color: { rgb: 'D7DEE8' } },
   left: { style: 'thin', color: { rgb: 'E2E8F0' } },
   right: { style: 'thin', color: { rgb: 'E2E8F0' } }
  };
  const header = {
   fill: { patternType: 'solid', fgColor: { rgb: '1F4E78' } },
   font: { name: '맑은 고딕', sz: 10, bold: true, color: { rgb: 'FFFFFF' } },
   alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
   border
  };
  for (let c = 0; c < 24; c++) setWorksheetCellStyle(ws, 0, c, header);
  ws['!rows'] = ws['!rows'] || [];
  ws['!rows'][0] = { ...(ws['!rows'][0] || {}), hpt: 30 };
  for (let r = 1; r <= rowCount; r++) {
   const fill = r % 2 === 0 ? 'F8FAFC' : 'FFFFFF';
   const style = {
    fill: { patternType: 'solid', fgColor: { rgb: fill } },
    font: { name: '맑은 고딕', sz: 10, color: { rgb: '1E293B' } },
    alignment: { vertical: 'center', wrapText: true },
    border
   };
   for (let c = 0; c < 24; c++) {
    let fmt = null;
    if (c === 2 || (c >= 8 && c <= 9) || (c >= 12 && c <= 13)) fmt = '#,##0';
    if (c === 10 || c === 11) fmt = '#,##0"원"';
    setWorksheetCellStyle(ws, r, c, style, fmt);
   }
   ws['!rows'] = ws['!rows'] || [];
   ws['!rows'][r] = { ...(ws['!rows'][r] || {}), hpt: 22 };
  }
 }
 function processFiles(opts = {}) {
 if(historyPreviewRecord){
  if(historyPreviewRecord.rows)return renderConversion(historyPreviewRecord.rows,{sourceRecord:historyPreviewRecord.rec},historyPreviewRecord);
  return;
 }
 if (!listWb && uploadedListRows.length === 0) return;
 let listRows = uploadedListRows;
 if (!listRows || listRows.length === 0) {
  const listSheet = listWb.Sheets[listWb.SheetNames[0]];
  listRows = XLSX.utils.sheet_to_json(listSheet, { defval: "" });
  uploadedListRows = listRows;
 }
 return renderConversion(listRows,opts,null);
 }
 function renderConversion(listRows,opts,preview){
 const sourceDate=preview ? preview.rec.date : activeLoadedLedgerDate;
 const boxOverrides=preview ? {} : centerActualBoxOverrides;
 const settled=!preview && isCurrentOrderStockSettled;
 const scope=preview?'history':'conv';
 const registerDetail=(title,html,meta)=>registerPopupData(title,html,meta,scope);
 const readRemark=preview ? (center,name)=>preview.notes.get(JSON.stringify([center,name])) || '' : getCenterItemRemark;
 const onlyListCenters = document.getElementById('chkOnlyListCenters').checked;
 const rowMode = document.getElementById('selRowMode').value;
 const vatMode = getVatDisplayMode();
 const targetSheetName = document.getElementById('sheetNameInput').value.trim() || "납품자료";
 if (!opts.preserveCenterPopup) { unpinAndHidePopup(); }
 clearPopupRegistryByScope(scope);
 const activeCenters = new Set();
 listRows.forEach(row => {
  const center = String(row['물류센터'] || "").trim();
  const confirmedQty = Number(row['확정수량'] || 0);
  if (confirmedQty > 0 && center) activeCenters.add(center);
 });
 const listActiveCenters = [...activeCenters];
 let wbOut = null;
 let ws = null;
 let maxProdRow = 215;
 const isStandaloneMode = !!preview || !templateWb;
 if (!isStandaloneMode) {
  wbOut = XLSX.read(XLSX.write(templateWb, { bookType: 'xlsx', type: 'array' }), { type: 'array', cellFormula: true, cellStyles: true });
  const origSheetName = wbOut.SheetNames[0];
  ws = wbOut.Sheets[origSheetName];
  if (targetSheetName !== origSheetName) {
  wbOut.SheetNames[0] = targetSheetName;
  wbOut.Sheets[targetSheetName] = ws;
  delete wbOut.Sheets[origSheetName];
  }
  maxProdRow = 215;
 } else {
  const built = buildStandaloneWorkbook(targetSheetName, listRows, listActiveCenters, rowMode);
  wbOut = built.wb;
  ws = wbOut.Sheets[targetSheetName];
  maxProdRow = Math.max(built.maxProductRowIdx, 1);
 }
 const centerEndCol = isStandaloneMode ? Math.max(29, 3 + listActiveCenters.length - 1) : 29;
 const sumStartCol = centerEndCol + 1;
 const lastColIdx = sumStartCol + 6;
 const cCenterEnd = XLSX.utils.encode_col(centerEndCol);
 const cQty = XLSX.utils.encode_col(sumStartCol);
 const cBox = XLSX.utils.encode_col(sumStartCol + 1);
 const cRevSup = XLSX.utils.encode_col(sumStartCol + 2);
 const cRevVat = XLSX.utils.encode_col(sumStartCol + 3);
 const cCost = XLSX.utils.encode_col(sumStartCol + 4);
 const cProfit = XLSX.utils.encode_col(sumStartCol + 5);
 const cMargin = XLSX.utils.encode_col(sumStartCol + 6);
 const centerColMap = {};
 const emptyCenterCols = [];
 if (onlyListCenters || isStandaloneMode) {
  for (let c = 3; c <= centerEndCol; c++) {
  const addr = XLSX.utils.encode_cell({ r: 0, c: c });
  if (ws[addr]) ws[addr].v = "";
  delete ws[addr];
  }
  listActiveCenters.forEach((centerName, idx) => {
  const cIdx = 3 + idx;
  if (cIdx <= centerEndCol) {
   centerColMap[centerName] = cIdx;
   ws[XLSX.utils.encode_cell({ r: 0, c: cIdx })] = { t: 's', v: centerName };
  }
  });
  for (let c = 3 + listActiveCenters.length; c <= centerEndCol; c++) { emptyCenterCols.push(c); }
 } else {
  for (let c = 3; c <= centerEndCol; c++) {
  const cell = ws[XLSX.utils.encode_cell({ r: 0, c: c })];
  const val = cell && cell.v ? String(cell.v).trim() : "";
  if (val) { centerColMap[val] = c; } else { emptyCenterCols.push(c); }
  }
 }
 for (let r = 1; r <= maxProdRow; r++) {
  for (let c = 3; c <= centerEndCol; c++) {
  delete ws[XLSX.utils.encode_cell({ r: r, c: c })];
  }
 }
 if (!isStandaloneMode && ws['!ref']) {
  const range = XLSX.utils.decode_range(ws['!ref']);
  for (let r = 220; r <= range.e.r; r++) {
  for (let c = 0; c <= range.e.c; c++) {
   delete ws[XLSX.utils.encode_cell({ r: r, c: c })];
  }
  }
 }
 const productRowMap = {};
 const rowMeta = {};
 let lastUsedProductRow = 0;
 for (let r = 1; r <= maxProdRow; r++) {
  const nameCell = ws[XLSX.utils.encode_cell({ r, c: 2 })];
  const costCell = ws[XLSX.utils.encode_cell({ r, c: 0 })];
  const priceCell = ws[XLSX.utils.encode_cell({ r, c: 1 })];
  const pname = nameCell && nameCell.v ? String(nameCell.v).trim() : "";
  if (pname) {
  lastUsedProductRow = r;
  if (productRowMap[pname] === undefined) { productRowMap[pname] = r; }
  const mItem = findMasterItem("", pname);
  const tplCost = costCell && costCell.v ? Number(costCell.v) : 0;
  const tplPrice = priceCell && priceCell.v ? Number(priceCell.v) : 0;
  const finalCost = (mItem && Number(mItem.cost) > 0) ? Number(mItem.cost) : tplCost;
  const finalPrice = (mItem && Number(mItem.price) > 0) ? Number(mItem.price) : tplPrice;
  if (finalCost > 0) ws[XLSX.utils.encode_cell({ r: r, c: 0 })] = { t: 'n', v: finalCost };
  if (finalPrice > 0) ws[XLSX.utils.encode_cell({ r: r, c: 1 })] = { t: 'n', v: finalPrice };
  rowMeta[r] = {
   name: pname,
   cost: finalCost,
   price: finalPrice,
   skuId: mItem ? mItem.skuId : "",
   boxQty: mItem && mItem.boxQty ? Number(mItem.boxQty) : 1
  };
  }
 }
 let totalListConfirmed = 0;
 let confirmedRowCount = 0;
 const unmatchedProducts = [];
 const mappedGrid = {};
 const mappedPoMap = {};

 const mappedProductNamesSet = new Set();












 listRows.forEach(row => {
  const skuId = String(row['SKU 번호'] || row['SKU ID'] || "").trim();
  const skuName = String(row['SKU 이름'] || row['상품명'] || "").trim();
  const center = String(row['물류센터'] || "").trim();
  const confirmedQty = Number(row['확정수량'] || 0);
  const listPriceRaw = String(row['납품단가'] || row['단가'] || row['매입가'] || "0").replace(/,/g, '').trim();
  const listPrice = isNaN(Number(listPriceRaw)) ? 0 : Number(listPriceRaw);
  const rowFallbackCost = row.__unitCost !== undefined ? Number(row.__unitCost) : 0;
  const rowFallbackPrice = row.__unitPrice !== undefined ? Number(row.__unitPrice) : listPrice;
  const rowFallbackBoxQty = row.__boxQty !== undefined ? Math.max(1, Number(row.__boxQty)) : 1;
  if (confirmedQty > 0 && skuName && center) {
  totalListConfirmed += confirmedQty;
  confirmedRowCount++;
  let cIdx = centerColMap[center];
  if (cIdx === undefined && emptyCenterCols.length > 0) {
   cIdx = emptyCenterCols.shift();
   centerColMap[center] = cIdx;
   ws[XLSX.utils.encode_cell({ r: 0, c: cIdx })] = { t: 's', v: center };
  }
  let rIdx = productRowMap[skuName];
  if (rIdx === undefined) {
   const noSpace = skuName.replace(/\s+/g, '');
   const foundKey = Object.keys(productRowMap).find(k => k.replace(/\s+/g, '') === noSpace);
   if (foundKey !== undefined) rIdx = productRowMap[foundKey];
  }
  const mItem = findMasterItem(skuId, skuName);
  if (rIdx === undefined && mItem) {
   if (productRowMap[mItem.name] !== undefined) { rIdx = productRowMap[mItem.name]; }
  }
  if (rIdx === undefined && (isStandaloneMode || lastUsedProductRow < maxProdRow)) {
   lastUsedProductRow++;
   if (lastUsedProductRow > maxProdRow) maxProdRow = lastUsedProductRow;
   rIdx = lastUsedProductRow;
   const newName = mItem ? mItem.name : skuName;
   const newCost = (mItem && mItem.cost > 0) ? Number(mItem.cost) : rowFallbackCost;
   const newPrice = (mItem && mItem.price > 0) ? Number(mItem.price) : rowFallbackPrice;
   const newBoxQty = (mItem && mItem.boxQty) ? Number(mItem.boxQty) : rowFallbackBoxQty;
   ws[XLSX.utils.encode_cell({ r: rIdx, c: 0 })] = { t: 'n', v: newCost };
   ws[XLSX.utils.encode_cell({ r: rIdx, c: 1 })] = { t: 'n', v: newPrice };
   ws[XLSX.utils.encode_cell({ r: rIdx, c: 2 })] = { t: 's', v: newName };
   productRowMap[skuName] = rIdx;
   rowMeta[rIdx] = {
   name: newName,
   cost: newCost,
   price: newPrice,
   skuId: mItem ? mItem.skuId : skuId,
   boxQty: newBoxQty
   };
  }
  if (rIdx !== undefined && cIdx !== undefined) {
   if (rowMeta[rIdx]) {
   if (mItem) {
    rowMeta[rIdx].skuId = mItem.skuId || skuId;
    rowMeta[rIdx].boxQty = mItem.boxQty || rowFallbackBoxQty;
   } else {
    if (!rowMeta[rIdx].skuId) rowMeta[rIdx].skuId = skuId;
    if (!rowMeta[rIdx].boxQty || rowMeta[rIdx].boxQty === 1) rowMeta[rIdx].boxQty = rowFallbackBoxQty;
   }
   if(preview)rowMeta[rIdx].boxQty=rowFallbackBoxQty;
   const restorePrice=sourceDate && row.__unitPrice!==undefined;
   const bestPrice = restorePrice ? rowFallbackPrice : (mItem && mItem.price > 0) ? mItem.price : rowFallbackPrice;
   if (restorePrice || (rowMeta[rIdx].price === 0 && bestPrice > 0)) {
    rowMeta[rIdx].price = bestPrice;
    ws[XLSX.utils.encode_cell({ r: rIdx, c: 1 })] = { t: 'n', v: bestPrice };
   }
   const restoreCost=sourceDate && row.__unitCost!==undefined;
   const bestCost = restoreCost ? rowFallbackCost : (mItem && mItem.cost > 0) ? mItem.cost : rowFallbackCost;
   if (restoreCost || (rowMeta[rIdx].cost === 0 && bestCost > 0)) {
    rowMeta[rIdx].cost = bestCost;
    ws[XLSX.utils.encode_cell({ r: rIdx, c: 0 })] = { t: 'n', v: bestCost };
   }
   mappedProductNamesSet.add(rowMeta[rIdx].name);
   }
   mappedProductNamesSet.add(skuName);
   const key = `${rIdx}_${cIdx}`;
   mappedGrid[key] = (mappedGrid[key] || 0) + confirmedQty;

   const rowPo = extractRowPoNumber(row);
   if (rowPo && rowPo !== '-') {
    if (!mappedPoMap[key]) mappedPoMap[key] = [];
    String(rowPo).split(/[,/]+/).map(s => s.trim()).filter(s => s && s !== '-').forEach(p => {
    if (!mappedPoMap[key].includes(p)) mappedPoMap[key].push(p);
    });
   }
  } else {
   unmatchedProducts.push({ skuId, skuName, center, confirmedQty, reason: cIdx === undefined ? '센터 열 한도(27개) 초과' : '양식에 미등록 품목' });
  }
  }
 });
 let totalMappedQty = 0;
 const rowCentersDetail = {};
 const centerTotals = {};
 listActiveCenters.forEach(cname => {
  if (centerColMap[cname] !== undefined) {
  centerTotals[cname] = {
   skuCount: 0,
   qtySum: 0,
   stockDeductSum: 0,
   boxesExactSum: 0,
   boxesCeilSum: 0,
   revSupplySum: 0,
   revVatSum: 0,
   profitSupplySum: 0,
   profitVatSum: 0,
   col: centerColMap[cname],
   items: []
  };
  }
 });
 const centersByColumn = new Map();
 for (const [name, col] of Object.entries(centerColMap)) {
  if (!centersByColumn.has(col)) centersByColumn.set(col, name);
 }
 Object.entries(mappedGrid).forEach(([key, qty]) => {
  const [rStr, cStr] = key.split('_');
  const r = Number(rStr);
  const c = Number(cStr);
  const addr = XLSX.utils.encode_cell({ r: r, c: c });
  ws[addr] = { t: 'n', v: qty };
  totalMappedQty += qty;
  const cname = centersByColumn.get(c);
  const meta = rowMeta[r] || { name: '', skuId: '', boxQty: 1, cost: 0, price: 0 };
  const boxCap = Math.max(1, Number(meta.boxQty || 1));
  const boxesExact = qty / boxCap;
  const boxesCeil = Math.ceil(qty / boxCap);
  const stockDeductQty = calcProductStockDeductQty(meta.skuId, meta.name, qty);
  const remark = readRemark(cname, meta.name);
  const hasShippableStock = true;
  const poNumber = (mappedPoMap[key] && mappedPoMap[key].length > 0) ? mappedPoMap[key].join(', ') : '-';
  const itemFin = calcRowFinancials(qty, meta.cost, meta.price);
  if (!rowCentersDetail[r]) rowCentersDetail[r] = [];
  rowCentersDetail[r].push({
  center: cname,
  poNumber: poNumber,
  hasShippableStock: hasShippableStock,
  qty: qty,
  stockDeductQty: stockDeductQty,
  unitPrice: Number(meta.price || 0),
  boxCap: boxCap,
  boxesExact: boxesExact,
  boxesCeil: boxesCeil,
  revSupply: itemFin.revSupply,
  revVat: itemFin.revVat,
  remark: remark
  });
  if (cname && centerTotals[cname]) {
  centerTotals[cname].skuCount += 1;
  centerTotals[cname].qtySum += qty;
  centerTotals[cname].stockDeductSum += stockDeductQty;
  centerTotals[cname].boxesExactSum += boxesExact;
  centerTotals[cname].boxesCeilSum += boxesCeil;
  centerTotals[cname].revSupplySum += itemFin.revSupply;
  centerTotals[cname].revVatSum += itemFin.revVat;
  centerTotals[cname].profitSupplySum += itemFin.profitSupply;
  centerTotals[cname].profitVatSum += itemFin.profitVat;
  centerTotals[cname].items.push({
   poNumber: poNumber,
   hasShippableStock: hasShippableStock,
   skuId: meta.skuId || '',
   name: meta.name,
   qty: qty,
   stockDeductQty: stockDeductQty,
   unitPrice: Number(meta.price || 0),
   boxCap: boxCap,
   boxesExact: boxesExact,
   boxesCeil: boxesCeil,
   revSupply: itemFin.revSupply,
   revVat: itemFin.revVat,
   remark: remark
  });
  }
 });
 const lastDataExcelRow = maxProdRow + 1;
 const sumQtyRow = isStandaloneMode ? (lastDataExcelRow + 2) : 217;
 const sumFinRow = isStandaloneMode ? (lastDataExcelRow + 3) : 218;
 const sumVatRow = isStandaloneMode ? (lastDataExcelRow + 4) : 219;
 const shipRow   = isStandaloneMode ? (lastDataExcelRow + 5) : 220;
 if (isStandaloneMode) {
  ws[`C${sumQtyRow}`] = { t: 's', v: '센터별 합계수량' };
  ws[`C${sumFinRow}`] = { t: 's', v: '금액 합계 (VAT별도·공급가)' };
  ws[`C${sumVatRow}`] = { t: 's', v: '총 합계 (VAT포함·납품가기준)' };
  ws[`C${shipRow}`]   = { t: 's', v: '물류센터 출고구분' };
 }
 Object.entries(centerTotals).forEach(([cname, stat]) => {
  stat.autoBoxesCeilSum = stat.boxesCeilSum;
  stat.hasManualBoxOverride = false;
  if (boxOverrides && boxOverrides[cname] !== undefined && boxOverrides[cname] !== null && String(boxOverrides[cname]).trim() !== '') {
  const manualBx = Math.max(0, Math.round(Number(boxOverrides[cname])));
  if (!isNaN(manualBx)) {
   stat.boxesCeilSum = manualBx;
   stat.hasManualBoxOverride = true;
  }
  }
  const colLetter = XLSX.utils.encode_col(stat.col);
  ws[`${colLetter}${sumQtyRow}`] = { t: 'n', f: `SUM(${colLetter}2:${colLetter}${lastDataExcelRow})`, v: stat.qtySum };
  const shipInfo = classifyCenterShipping(cname, stat.boxesCeilSum, stat.boxesExactSum, Boolean(stat.hasManualBoxOverride));
  ws[`${colLetter}${shipRow}`] = { t: 's', v: `${shipInfo.type} (${stat.boxesCeilSum}박스)` };
 });
 let totalRevSupply = 0;
 let totalRevVat = 0;
 let totalCostSupply = 0;
 let totalCostVat = 0;
 let activeSkuCount = 0;
 let grandTotalBoxesCeil = 0;
 const detailTableRows = [];
 for (let r = 1; r <= maxProdRow; r++) {
  const excelRow = r + 1;
  const details = rowCentersDetail[r] || [];
  const rowQty = details.reduce((acc, x) => acc + x.qty, 0);
  const rowBoxesCeil = details.reduce((acc, x) => acc + x.boxesCeil, 0);
  const meta = rowMeta[r] || { name: "", cost: 0, price: 0, skuId: "", boxQty: 1 };
  const fin = calcRowFinancials(rowQty, meta.cost, meta.price);
  ws[`${cQty}${excelRow}`] = { t: 'n', f: `SUM(D${excelRow}:${cCenterEnd}${excelRow})`, v: rowQty };
  if (isStandaloneMode) {
  ws[`${cBox}${excelRow}`] = { t: 'n', v: rowBoxesCeil };
  }
  ws[`${cRevSup}${excelRow}`] = { t: 'n', f: `ROUND((${cQty}${excelRow}*B${excelRow})/1.1,0)`, v: fin.revSupply };
  ws[`${cRevVat}${excelRow}`] = { t: 'n', f: `${cQty}${excelRow}*B${excelRow}`, v: fin.revVat };
  ws[`${cCost}${excelRow}`] = { t: 'n', f: `${cQty}${excelRow}*A${excelRow}`, v: fin.costSupply };
  ws[`${cProfit}${excelRow}`] = { t: 'n', f: `${cRevSup}${excelRow}-${cCost}${excelRow}`, v: fin.profitSupply };
  ws[`${cMargin}${excelRow}`] = { t: 'n', f: `IFERROR(${cProfit}${excelRow}/${cRevSup}${excelRow},"")`, v: fin.revSupply > 0 ? fin.profitSupply / fin.revSupply : "" };
  if (rowQty > 0) {
  activeSkuCount++;
  totalRevSupply += fin.revSupply;
  totalRevVat += fin.revVat;
  totalCostSupply += fin.costSupply;
  totalCostVat += fin.costVat;
  grandTotalBoxesCeil += rowBoxesCeil;
  detailTableRows.push({
   excelRow,
   skuId: meta.skuId || '-',
   name: meta.name,
   boxQty: meta.boxQty || 1,
   cost: meta.cost,
   price: meta.price,
   details,
   rowQty,
   rowBoxesCeil,
   revSupply: fin.revSupply,
   revVat: fin.revVat,
   costSupply: fin.costSupply,
   costVat: fin.costVat,
   profitSupply: fin.profitSupply,
   profitVat: fin.profitVat
  });
  }
 }
 if (Object.values(centerTotals).some(st => st.hasManualBoxOverride)) { grandTotalBoxesCeil = Object.values(centerTotals).reduce((acc, st) => acc + (st.qtySum > 0 ? st.boxesCeilSum : 0), 0); }
 const totalProfitSupply = totalRevSupply - totalCostSupply;
 const totalProfitVat = totalRevVat - totalCostVat;
 ws[`${cQty}${sumQtyRow}`] = { t: 'n', f: `SUM(${cQty}2:${cQty}${lastDataExcelRow})`, v: totalMappedQty };
 if (isStandaloneMode) {
  ws[`${cBox}${sumQtyRow}`] = { t: 'n', f: `SUM(${cBox}2:${cBox}${lastDataExcelRow})`, v: grandTotalBoxesCeil };
 }
 ws[`${cRevSup}${sumFinRow}`] = { t: 'n', f: `SUM(${cRevSup}2:${cRevSup}${lastDataExcelRow})`, v: totalRevSupply };
 ws[`${cRevVat}${sumFinRow}`] = { t: 'n', f: `SUM(${cRevVat}2:${cRevVat}${lastDataExcelRow})`, v: totalRevVat };
 ws[`${cCost}${sumFinRow}`] = { t: 'n', f: `SUM(${cCost}2:${cCost}${lastDataExcelRow})`, v: totalCostSupply };
 ws[`${cProfit}${sumFinRow}`] = { t: 'n', f: `SUM(${cProfit}2:${cProfit}${lastDataExcelRow})`, v: totalProfitSupply };
 ws[`${cMargin}${sumFinRow}`] = { t: 'n', f: `IFERROR(${cProfit}${sumFinRow}/${cRevSup}${sumFinRow},0)`, v: totalRevSupply > 0 ? totalProfitSupply / totalRevSupply : 0 };
 ws[`${cRevSup}${sumVatRow}`] = { t: 'n', f: `SUM(${cRevVat}2:${cRevVat}${lastDataExcelRow})`, v: totalRevVat };
 ws[`${cCost}${sumVatRow}`] = { t: 'n', f: `ROUND(${cCost}${sumFinRow}*1.1,0)`, v: totalCostVat };
 ws[`${cProfit}${sumVatRow}`] = { t: 'n', f: `${cRevSup}${sumVatRow}-${cCost}${sumVatRow}`, v: totalProfitVat };
 ws[`${cMargin}${sumVatRow}`] = { t: 'n', f: `IFERROR(${cProfit}${sumVatRow}/${cRevSup}${sumVatRow},0)`, v: totalRevVat > 0 ? totalProfitVat / totalRevVat : 0 };
 ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: shipRow + 2, c: lastColIdx } });
 styleDeliveryWorksheet(ws, centerTotals, rowMode, maxProdRow, sumQtyRow, sumFinRow, sumVatRow, shipRow, centerEndCol);
 if(!preview){
  currentRunDateRecords = computeDateRecordsFromRows(listRows, mappedProductNamesSet);
  if (!opts.skipLedgerUpsert && document.getElementById('chkAutoSaveDateLedger').checked) { upsertLedgerRecords(currentRunDateRecords); } else {
   renderAllDateTables();
  }
 }
 const centerProfitLabel = vatMode === 'vat' ? '센터 예상수익(VAT포함)' : '센터 예상수익(VAT별도)';
 const centerProfit = stat => vatMode === 'vat' ? stat.profitVatSum : stat.profitSupplySum;
 const includeRaw = document.getElementById('chkIncludeRaw').checked;
 const centerSummaryExport = [];
 let milkrunCenterCount = 0;
 let shipmentCenterCount = 0;
 Object.entries(centerTotals).forEach(([cname, stat]) => {
  if (stat.qtySum > 0) {
  const shipInfo = classifyCenterShipping(cname, stat.boxesCeilSum, stat.boxesExactSum, Boolean(stat.hasManualBoxOverride));
  if (shipInfo.type === '밀크런') milkrunCenterCount++;
  else shipmentCenterCount++;
  if (!includeRaw) return;
  const remarksSummary = stat.items
   .filter(i => i.remark)
   .map(i => `${i.name}: ${i.remark}`)
   .join(' / ');
  centerSummaryExport.push({
   '물류센터': cname,
   '출고구분': shipInfo.type,
   '판별기준': shipInfo.reason,
   '납품 SKU 수': stat.skuCount,
   '납품 총수량(개)': stat.qtySum,
   '실제 재고차감 수량(개)': stat.stockDeductSum !== undefined ? stat.stockDeductSum : stat.items.reduce((acc, i) => acc + calcProductStockDeductQty(i.skuId, i.name, i.qty), 0),
   '납품가(VAT포함)': stat.items.length === 1 ? resolveItemUnitPrice(stat.items[0].skuId, stat.items[0].name, stat.items[0].unitPrice, stat.items[0].qty, stat.items[0].revVat) : (stat.qtySum > 0 ? Math.round((stat.revVatSum || 0) / stat.qtySum) : 0),
   '매출(VAT포함)': stat.revVatSum || 0,
   '환산 박스수(소수점)': Number(stat.boxesExactSum.toFixed(2)),
   '실제 출고 박스수(올림합계)': stat.boxesCeilSum,
   '예상 매출(VAT별도)': stat.revSupplySum || 0,
   '예상 매출(VAT포함)': stat.revVatSum || 0,
   [centerProfitLabel]: centerProfit(stat),
   '품목별 박스 내역': stat.items.map(i => `[발주:${i.poNumber || '-'}] ${i.name}: 납품 ${i.qty}개(재고차감 ${i.stockDeductQty !== undefined ? i.stockDeductQty : calcProductStockDeductQty(i.skuId, i.name, i.qty)}개 / 단가 ${formatNum(resolveItemUnitPrice(i.skuId, i.name, i.unitPrice, i.qty, i.revVat))}원 / 매출 ${formatNum(Math.round(i.qty * resolveItemUnitPrice(i.skuId, i.name, i.unitPrice, i.qty, i.revVat)))}원 / ${i.boxesCeil}박스)${i.remark ? ` [비고: ${i.remark}]` : ''}`).join(' / '),
   '특이건 비고(메모)': remarksSummary
  });
  }
 });
 if (document.getElementById('chkIncludeRaw').checked) {
  const shipSheet = XLSX.utils.json_to_sheet(centerSummaryExport);
  if (wbOut.SheetNames.includes('물류센터별_출고구분')) { wbOut.Sheets['물류센터별_출고구분'] = shipSheet; } else {
  XLSX.utils.book_append_sheet(wbOut, shipSheet, '물류센터별_출고구분');
  }
  const dateExcelRows = buildDateSubtotalExcelRows(
  preview ? [preview.rec] : dateLedgerRecords.length > 0 ? dateLedgerRecords : currentRunDateRecords
  );
  const dateSheet = XLSX.utils.json_to_sheet(dateExcelRows);
  if (wbOut.SheetNames.includes('연월일별_실적소계')) { wbOut.Sheets['연월일별_실적소계'] = dateSheet; } else {
  XLSX.utils.book_append_sheet(wbOut, dateSheet, '연월일별_실적소계');
  }
  const rawTitle=preview?'실적_조회자료':'LIST_원본';
  const rawSheetCopy = XLSX.utils.json_to_sheet(listRows);
  if (wbOut.SheetNames.includes(rawTitle)) { wbOut.Sheets[rawTitle] = rawSheetCopy; } else {
  XLSX.utils.book_append_sheet(wbOut, rawSheetCopy, rawTitle);
  }
 }
 const filename=`납품자료_${targetSheetName}_자동완성.xlsx`;
 if(preview){preview.workbook=wbOut;preview.filename=filename;}
 else {outputWb=wbOut;outputFilename=filename;}
 document.getElementById('btnDownload').disabled = false;
 const displayOrderCount = (opts.sourceRecord && opts.sourceRecord.orderCount) ? opts.sourceRecord.orderCount : confirmedRowCount;
 document.getElementById('resultSection').style.display = 'block';
    document.querySelector('.cp-order-panel').hidden=false;
    document.getElementById('dropList').hidden=true;
 document.getElementById('kpiMappedQty').textContent = `${formatNum(totalMappedQty)}개 (${formatNum(grandTotalBoxesCeil)}박스)`;
 document.getElementById('kpiTotalBoxes').textContent = `확정 발주 ${displayOrderCount}건 · SKU ${activeSkuCount}종 · 센터 ${listActiveCenters.length}곳`;
 document.getElementById('kpiShippingSplit').textContent = `밀크런 ${milkrunCenterCount} / 택배 ${shipmentCenterCount}`;
 document.getElementById('kpiShippingSub').textContent = `전체 ${listActiveCenters.length}개 센터`;
 const deductions = {};
 if(!preview)currentOrderDeductionByCode=deductions;
 let unlinkedSkuCount = 0;
 let ignoredSkuCount = 0;
 const packRemainderWarnings = [];
 const blockedCenterViolations = [];
 const registerCodeDeduction = (codeUpper, resolvedCode, inv, skuId, skuName, orderQty, ratio, reqExact, reqCeil, slotLabel) => {
  if (!codeUpper) return;
  if (!deductions[codeUpper]) {
  deductions[codeUpper] = {
   itemCode: resolvedCode,
   invItem: inv,
   reqQtyExact: 0,
   reqQtyCeil: 0,
   skus: []
  };
  }
  deductions[codeUpper].reqQtyExact += reqExact;
  deductions[codeUpper].reqQtyCeil += reqCeil;
  deductions[codeUpper].skus.push({
  skuId: skuId,
  name: slotLabel ? `${skuName} (${slotLabel})` : skuName,
  orderQty: orderQty,
  mult: ratio.mult,
  div: ratio.div,
  reqQtyExact: reqExact,
  reqQtyCeil: reqCeil
  });
 };
 detailTableRows.forEach(item => {
  const mItem = findMasterItem(item.skuId === '-' ? '' : item.skuId, item.name);
  if (mItem) normalizeMasterBundleData(mItem);
  const noStockManage = Boolean(mItem && mItem.noStockManage);
  const rawComponents = getAllSkuComponents(mItem, item.name);
  const isBundle = rawComponents.length >= 2;
  const blockedStr = getEffectiveBlockedCentersStr(mItem, item.name, rawComponents[0] ? rawComponents[0].itemCode : '');
  const blockedList = parseBlockedCentersList(blockedStr);
  item.blockedStr = blockedStr;
  item.blockedList = blockedList;
  item.violatedCenters = [];
  item.details.forEach(det => {
  const isBlocked = isCenterBlockedForProduct(det.center, blockedList);
  det.isBlocked = isBlocked;
  if (isBlocked) {
   item.violatedCenters.push(det.center);
   blockedCenterViolations.push({
   skuId: item.skuId,
   name: item.name,
   center: det.center,
   qty: det.qty,
   boxesCeil: det.boxesCeil,
   blockedRule: blockedStr
   });
  }
  if (centerTotals[det.center] && Array.isArray(centerTotals[det.center].items)) {
   centerTotals[det.center].items.forEach(cit => {
   if (cit.name === item.name) {
    cit.isBlocked = isBlocked;
    cit.blockedRule = blockedStr;
   }
   });
  }
  });
  item.noStockManage = noStockManage;
  item.isBundle = isBundle;
  if (noStockManage) {
  ignoredSkuCount++;
  item.bundleComponents = rawComponents.map(c => ({
   ...c,
   codeUpper: '',
   invItem: null,
   reqStockExact: 0,
   reqStockCeil: 0,
   hasRemainder: false
  }));
  return;
  }
  let anyLinkedCode = false;
  item.bundleComponents = rawComponents.map((comp, cIdx) => {
  const slotNum = comp.slotNum;
  const slotIgnored = Boolean(comp.noStockManage);
  if (slotIgnored) {
   return {
   ...comp,
   noStockManage: true,
   codeUpper: '',
   invItem: null,
   stockMult: comp.ratio ? comp.ratio.mult : 1,
   stockDiv: comp.ratio ? comp.ratio.div : 1,
   ratioReason: '개별 재고관리 제외',
   reqStockExact: 0,
   reqStockCeil: 0,
   hasRemainder: false
   };
  }
  const inv = comp.invItem;
  const resolvedCode = comp.itemCode;
  const codeUpper = resolvedCode ? resolvedCode.toUpperCase() : '';
  if (inv && mItem) {
   if (comp.isPrimary && !mItem.itemCode) {
   mItem.itemCode = inv.itemCode;
   if (!mItem.internalName) mItem.internalName = inv.itemName;
   } else if (!comp.isPrimary && mItem.bundleExtras[comp.extraIdx] && !mItem.bundleExtras[comp.extraIdx].itemCode) {
   mItem.bundleExtras[comp.extraIdx].itemCode = inv.itemCode;
   if (!mItem.bundleExtras[comp.extraIdx].internalName) mItem.bundleExtras[comp.extraIdx].internalName = inv.itemName;
   }
  }
  const ratio = comp.ratio;
  const reqExact = (item.rowQty * ratio.mult) / ratio.div;
  const reqCeil = Math.ceil(reqExact - 1e-9);
  const hasRemainder = Math.abs(reqExact - Math.round(reqExact)) > 1e-6;
  if (hasRemainder) {
   packRemainderWarnings.push({
   name: isBundle ? `${item.name} [코드${slotNum}]` : item.name,
   rowQty: item.rowQty,
   mult: ratio.mult,
   div: ratio.div,
   reqExact: Number(reqExact.toFixed(2)),
   reqCeil: reqCeil
   });
  }
  if (codeUpper) {
   anyLinkedCode = true;
   registerCodeDeduction(
   codeUpper,
   resolvedCode,
   inv,
   item.skuId,
   item.name,
   item.rowQty,
   ratio,
   reqExact,
   reqCeil,
   isBundle ? `코드${slotNum}` : ''
   );
  }
  return {
   ...comp,
   itemCode: resolvedCode,
   codeUpper,
   invItem: inv,
   stockMult: ratio.mult,
   stockDiv: ratio.div,
   ratioReason: ratio.reason,
   reqStockExact: reqExact,
   reqStockCeil: reqCeil,
   hasRemainder
  };
  });
  if (!anyLinkedCode) { unlinkedSkuCount++; }
 });
 const shortageSummaryList = [];
 const ventaPurchaseList = [];
 let matchedCodeCount = 0;
 Object.values(deductions).forEach(group => {
  if (group.invItem) {
  matchedCodeCount++;
  const avail = getEffectiveAvailStock(group.invItem);
  const ventaAvail = getEffectiveVentaStock(group.invItem);
  const remain = avail - group.reqQtyCeil;
  const ventaNeedQty = remain < 0 ? Math.min(ventaAvail, Math.abs(remain)) : 0;
  const finalShortQty = Math.max(0, group.reqQtyCeil - (avail + ventaAvail));
  group.availStock = avail;
  group.ventaAvailStock = ventaAvail;
  group.remainStock = remain;
  group.ventaNeededQty = ventaNeedQty;
  group.finalShortQty = finalShortQty;
  group.needsVentaPurchase = !settled && (ventaNeedQty > 0 && finalShortQty === 0);
  group.isShortage = !settled && (finalShortQty > 0);
  if (group.needsVentaPurchase) { ventaPurchaseList.push(group); }
  if (group.isShortage) { shortageSummaryList.push(group); }
  } else {
  unlinkedSkuCount += group.skus.length;
  }
 });
 // 품목 탭은 switchTab에서 열 때 다시 그린다.
 if (document.getElementById('masterTab').classList.contains('active')) renderMasterTable();
 if (document.getElementById('chkIncludeRaw').checked) {
  const stockAuditRows = [];
  detailTableRows.forEach(item => {
  const unitPriceVal = resolveItemUnitPrice(item.skuId, item.name, item.price, item.rowQty, item.revVat);
  const salesVatVal = Math.round(Number(item.rowQty || 0) * unitPriceVal);
  if (item.noStockManage) {
   stockAuditRows.push({
   'SKU ID': item.skuId,
   '쿠팡 상품명': item.name,
   '출고불가센터': item.blockedStr || '-',
   '세트구분': '기본',
   '매칭 품목코드': (item.bundleComponents[0] && item.bundleComponents[0].itemCode) || '-',
   '창고 품명': '재고관리 안함',
   '쿠팡 발주수량': item.rowQty,
   '실제 재고차감 수량(개)': 0,
   '납품가(VAT포함)': unitPriceVal,
   '매출(VAT포함)': salesVatVal,
   '세트배수(×)': '-',
   '재고포장단위(÷)': '-',
   '개별 재고차감수량': 0,
   '동일품목코드 합산차감': 0,
   '잘넷 가용재고': '-',
   '벤타 재고': '-',
   '벤타 매입필요': 0,
   '출고후 잔여재고': '-',
   '과부족 판정': '재고관리 제외'
   });
   return;
  }
  const compList = item.bundleComponents || [];
  const compCount = compList.length;
  compList.forEach((comp, compIdx) => {
   const grp = comp.codeUpper ? deductions[comp.codeUpper] : null;
   const inv = comp.invItem;
   const avail = inv ? getEffectiveAvailStock(inv) : '';
   const ventaAvail = inv ? getEffectiveVentaStock(inv) : '';
   const totalCodeReq = grp ? grp.reqQtyCeil : comp.reqStockCeil;
   const remain = inv ? (avail - totalCodeReq) : '';
   const ventaNeed = inv && remain < 0 ? Math.min(ventaAvail, Math.abs(remain)) : 0;
   const finalShort = inv ? Math.max(0, totalCodeReq - (avail + ventaAvail)) : 0;
   const { splitUnitPrice, splitSalesVat } = calcSplitComponentPriceAndSales(unitPriceVal, item.rowQty, compIdx, compCount);
   stockAuditRows.push({
   'SKU ID': item.skuId,
   '쿠팡 상품명': item.name,
   '출고불가센터': item.blockedStr || '-',
   '세트구분': item.isBundle ? `품목코드${comp.slotNum}(세트)` : '단일품목',
   '매칭 품목코드': comp.itemCode || '미연결',
   '창고 품명': inv ? inv.itemName : '미연결',
   '쿠팡 발주수량': item.rowQty,
   '실제 재고차감 수량(개)': comp.reqStockCeil,
   '납품가(VAT포함)': splitUnitPrice,
   '매출(VAT포함)': splitSalesVat,
   '세트배수(×)': comp.stockMult,
   '재고포장단위(÷)': comp.stockDiv,
   '개별 재고차감수량': comp.reqStockCeil,
   '동일품목코드 합산차감': totalCodeReq,
   '잘넷 가용재고': avail,
   '벤타 재고': ventaAvail,
   '벤타 매입필요': ventaNeed,
   '출고후 잔여재고': remain,
   '과부족 판정': !inv ? '재고 미등록' : (finalShort > 0 ? `재고부족 (-${finalShort}개)` : (ventaNeed > 0 ? `벤타매입 ${ventaNeed}개` : ((avail <= 0 && ventaAvail <= 0) ? '품절' : '자체출고 가능')))
   });
  });
  });
  const stockSheet = XLSX.utils.json_to_sheet(stockAuditRows);
  if (wbOut.SheetNames.includes('품목코드별_재고과부족')) { wbOut.Sheets['품목코드별_재고과부족'] = stockSheet; } else {
  XLSX.utils.book_append_sheet(wbOut, stockSheet, '품목코드별_재고과부족');
  }
 }
 const kpiStockEl = document.getElementById('kpiStockShortage');
 const kpiStockSubEl = document.getElementById('kpiStockSub');
 if (kpiStockEl && kpiStockSubEl) {
  if (settled) {
  kpiStockEl.style.color = '#0369a1';
  kpiStockEl.textContent = `출고 완료`;
  kpiStockSubEl.textContent = `최신 재고 반영 완료 · 재고 대조 제외`;
  } else if (shortageSummaryList.length > 0) {
  kpiStockEl.style.color = 'var(--danger)';
  kpiStockEl.textContent = `🚨 부족 ${shortageSummaryList.length}종`;
  kpiStockSubEl.textContent = `벤타매입 ${ventaPurchaseList.length}종 · 연동 ${matchedCodeCount}종 · 제외 ${ignoredSkuCount}종`;
  } else if (ventaPurchaseList.length > 0) {
  kpiStockEl.style.color = 'var(--warning)';
  kpiStockEl.textContent = `🟡 벤타매입 ${ventaPurchaseList.length}종`;
  kpiStockSubEl.textContent = `부족 0종 · 연동 ${matchedCodeCount}종 · 제외 ${ignoredSkuCount}종`;
  } else if (matchedCodeCount > 0 || ignoredSkuCount > 0) {
  kpiStockEl.style.color = 'var(--success)';
  kpiStockEl.textContent = `✅ 자체출고 (정상)`;
  kpiStockSubEl.textContent = `연동 ${matchedCodeCount}종 · 제외 ${ignoredSkuCount}종 · 미연결 ${unlinkedSkuCount}종`;
  } else {
  kpiStockEl.style.color = 'var(--warning)';
  kpiStockEl.textContent = `품목코드 입력필요`;
  kpiStockSubEl.textContent = `마스터 탭에서 품목코드를 연결하세요`;
  }
 }
 const shownRevenue = vatMode==='vat'?totalRevVat:totalRevSupply;
 const shownProfit = vatMode==='vat'?totalProfitVat:totalProfitSupply;
 const totalMargin = shownRevenue>0 ? (shownProfit*100/shownRevenue).toFixed(1) : "0.0";
 const vatTag=vatMode==='vat'?'VAT 포함':'VAT 별도';
 document.getElementById('kpiRevLabel').innerHTML='예상 매출 <em>'+vatTag+'</em>';
 document.getElementById('kpiProfitLabel').innerHTML='예상 수익 <em>'+vatTag+'</em>';
 document.getElementById('converterTab').dataset.tax=vatMode;
 if (vatMode === 'vat') {
  document.getElementById('kpiRevenue').textContent = formatNum(totalRevVat) + "원";
  document.getElementById('kpiRevenueVat').textContent = `VAT별도(공급가): ${formatNum(totalRevSupply)}원`;
  document.getElementById('kpiProfit').textContent = formatNum(totalProfitVat) + "원";
  document.getElementById('kpiMargin').textContent = `수익률 ${totalMargin}% · VAT별도 ${formatNum(totalProfitSupply)}원`;
  document.getElementById('thProdProfit').textContent = '수익(VAT포함 기준)';
 } else {
  document.getElementById('kpiRevenue').textContent = formatNum(totalRevSupply) + "원";
  document.getElementById('kpiRevenueVat').textContent = `VAT포함: ${formatNum(totalRevVat)}원`;
  document.getElementById('kpiProfit').textContent = formatNum(totalProfitSupply) + "원";
  document.getElementById('kpiMargin').textContent = `수익률 ${totalMargin}% · VAT포함 ${formatNum(totalProfitVat)}원`;
  document.getElementById('thProdProfit').textContent = '예상 수익(VAT별도)';
 }
 const alertEl = document.getElementById('alertContainer');
 const source = sourceDate
  ? escapeHtml(sourceDate) + ' 실적'
  : (isStandaloneMode ? '표준 양식' : '업로드 양식');
 const settledAction = preview
  ? '<button type="button" class="btn-outline btn-sm" onclick="exportHistoryPreview()">과거 실적 엑셀</button><button type="button" class="btn-primary btn-sm" onclick="closeHistoryPreview()">현재 발주 작업으로 돌아가기</button>'
  : settled
  ? '<button type="button" class="btn-outline btn-sm" onclick="toggleCurrentOrderStockSettled(false)">다시 재고 대조</button>'
  : '<button type="button" class="btn-outline btn-sm" onclick="toggleCurrentOrderStockSettled(true)">출고 완료로 처리</button>';
 let alertHtml = `<div class="cp-verification">
  <b>${source}</b>
  ${preview ? '<strong>읽기 전용</strong><span>재고는 현재 기준</span>' : unmatchedProducts.length ? '' : '<strong>전체 품목 일치</strong>'}
  <span>확정 ${formatNum(preview?.rec.confirmedQty ?? totalListConfirmed)}개</span>
  <details><summary>물류센터 ${listActiveCenters.length}곳</summary>${listActiveCenters.map(name => escapeHtml(name)).join(', ')}</details>
  ${settled ? '<span>출고 완료 · 재고 대조 및 벤타 매입 제외</span>' : ''}
  ${preview || settled || !unmatchedProducts.length ? settledAction : ''}
 </div>`;
 if (!preview && hasLegacySettlementMatch(listRows)) {
  alertHtml += '<div class="alert-box alert-warn"><b>이전 버전 출고완료 기록 확인 필요</b> · 과거 기록에 발주번호가 없어 현재 발주와 같은 건인지 확정할 수 없습니다. 실제 출고 여부를 확인한 뒤 출고완료 처리 또는 재고 대조를 진행하세요.</div>';
 }
 if (unmatchedProducts.length) {
  const listHtml = unmatchedProducts.map(u => `<li><b>${escapeHtml(u.skuName)}</b> (SKU: ${escapeHtml(u.skuId)} / ${escapeHtml(u.center)} 센터: ${u.confirmedQty}개${u.reason ? ' · ' + escapeHtml(u.reason) : ''})</li>`).join('');
  alertHtml += `<div class="alert-box alert-warn"><b>미매칭 ${unmatchedProducts.length}건</b> · 납품 양식에서 제외된 품목입니다.<ul style="margin:6px 0 0 20px">${listHtml}</ul></div>`;
 }
 if (!preview && blockedCenterViolations.length > 0) {
  const vioItemsHtml = blockedCenterViolations.map(v => {
  const jsCenter = jsArg(v.center);
  const jsName = jsArg(v.name);
  const jsSku = jsArg(v.skuId);
  return `<li style="margin-bottom:4px;">
   <b>[${escapeHtml(v.name)}]</b> (SKU: ${escapeHtml(v.skuId)}) → 출고불가 지정 센터인 <b style="color:#dc2626; text-decoration:underline;">[${escapeHtml(v.center)}]</b> 센터에 <b>${formatNum(v.qty)}개 (${formatNum(v.boxesCeil)}박스)</b> 발주가 포함되어 있습니다!
   <button type="button" class="btn-danger" style="padding:2px 8px; font-size:11px; margin-left:6px;"
   onclick="deleteCenterItemFromPopup(${jsCenter}, ${jsName}, ${jsSku})">🚫 ${escapeHtml(v.center)} 출고 제외(0개)</button>
  </li>`;
  }).join('');
  alertHtml += `<div class="alert-box alert-danger" style="border-width:2px;">
  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
   <b>🚫 출고불가 물류센터 발주 감지 경보 (${blockedCenterViolations.length}건): 출고 제한된 물류센터에 발주 수량이 잡혀 있습니다!</b>
   <div style="display:flex; gap:6px; flex-wrap:wrap;">
   <button type="button" class="btn-danger" onclick="removeAllBlockedCenterOrders()">🚫 출고불가 센터 발주수량 일괄 제외(0개 처리)</button>
   <button type="button" class="btn-outline btn-sm" onclick="document.getElementById('masterSearchInput').value=''; document.getElementById('masterFilterMode').value='BLOCKED_RULE'; switchTab('masterTab', document.querySelectorAll('.tab-btn')[2]); renderMasterTable();">출고불가 센터 설정 보기</button>
   </div>
  </div>
  <ul style="margin-top:8px; margin-left:20px; line-height:1.65;">${vioItemsHtml}</ul>
  </div>`;
 }
 if(!preview)latestVentaPurchaseList = ventaPurchaseList;
 if (!preview && ventaPurchaseList.length > 0) {
  const ventaItemsHtml = ventaPurchaseList.map(g => {
  const skuDesc = g.skus.map(s => `${escapeHtml(s.name)}(발주 ${formatNum(s.orderQty)}개 ×${s.mult}÷${s.div} → 차감 ${formatNum(s.reqQtyCeil)}개)`).join(', ');
  return `<li><b>[${escapeHtml(g.itemCode)}] ${escapeHtml(g.invItem.itemName)}</b>: 잘넷 새상품 <b>${formatNum(g.availStock)}개</b> / 필요 출고 <b>${formatNum(g.reqQtyCeil)}개</b> → <b style="color:#b45309; text-decoration:underline;">벤타코리아 매입 ${formatNum(g.ventaNeededQty)}개 필요</b> (벤타 재고 ${formatNum(g.ventaAvailStock)}개 보유) <span style="font-size:12px; color:#78350f;">(${skuDesc})</span></li>`;
  }).join('');
  alertHtml += `<div class="alert-box alert-warn" style="border-width:1.5px;">
  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
   <b>🟡 벤타코리아 매입 필요 안내 (${ventaPurchaseList.length}개 품목코드): 잘넷 재고 부족분을 벤타코리아 재고에서 매입해 납품 가능합니다!</b>
   <div style="display:flex; gap:6px; flex-wrap:wrap;">
    <button type="button" class="btn-success btn-sm" onclick="exportVentaPurchaseToExcel()">벤타 매입 발주서 엑셀</button>
    <button type="button" class="btn-outline btn-sm" style="border-color:#d97706; color:#92400e;" onclick="jumpToVentaPurchaseInMaster()">🟡 벤타 매입 품목만 보기</button>
   </div>
  </div>
  <ul style="margin-top:6px; margin-left:20px; line-height:1.6;">${ventaItemsHtml}</ul>
  </div>`;
 }
 if (!preview && shortageSummaryList.length > 0) {
  const shortItemsHtml = shortageSummaryList.map(g => {
  const skuDesc = g.skus.map(s => `${escapeHtml(s.name)}(발주 ${formatNum(s.orderQty)}개 ×${s.mult}÷${s.div} → 차감 ${formatNum(s.reqQtyCeil)}개)`).join(', ');
  return `<li><b>[${escapeHtml(g.itemCode)}] ${escapeHtml(g.invItem.itemName)}</b>: 잘넷 <b>${formatNum(g.availStock)}개</b> + 벤타 재고 <b>${formatNum(g.ventaAvailStock)}개</b> (총 ${formatNum(g.availStock + g.ventaAvailStock)}개) / 필요 출고 <b>${formatNum(g.reqQtyCeil)}개</b> → <b style="color:#dc2626; text-decoration:underline;">합산해도 ${formatNum(g.finalShortQty)}개 부족!</b> <span style="font-size:12px; color:#7f1d1d;">(${skuDesc})</span></li>`;
  }).join('');
  alertHtml += `<div class="alert-box alert-danger">
  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
   <b>🚨 창고 재고 부족 경보 (${shortageSummaryList.length}개 품목코드 재고 부족): 잘넷 + 벤타코리아 재고를 합산해도 납품 수량보다 부족합니다!</b>
   <button type="button" class="btn-danger" onclick="jumpToShortageInMaster()">🚨 부족 품목만 마스터·재고탭에서 보기</button>
  </div>
  <ul style="margin-top:6px; margin-left:20px; line-height:1.6;">${shortItemsHtml}</ul>
  </div>`;
 }
 if (!preview && packRemainderWarnings.length > 0) {
  const remHtml = packRemainderWarnings.map(w =>
  `<li><b>${escapeHtml(w.name)}</b>: 발주 ${formatNum(w.rowQty)}개 × ${w.mult} ÷ 포장단위 ${w.div} = <b>${w.reqExact}팩</b> (포장단위 배수로 나누어떨어지지 않아 올림 <b>${w.reqCeil}팩</b>으로 계산됨)</li>`
  ).join('');
  alertHtml += `<div class="alert-box alert-warn">
  <b>⚠️ 포장단위(÷) 단수 발생 안내 (${packRemainderWarnings.length}건):</b> 발주수량이 재고 포장단위로 딱 나누어떨어지지 않는 품목이 있습니다.<ul style="margin-top:5px; margin-left:20px;">${remHtml}</ul>
  </div>`;
 }
 alertEl.innerHTML = alertHtml;
 if(preview)preview.totals=centerTotals;
 else latestCenterTotals = centerTotals;
 document.getElementById('thCenterProfit').textContent = centerProfitLabel;
 const centerTbody = document.querySelector('#centerSummaryTable tbody');
 centerTbody.innerHTML = '';
 let preservedCenterPopKey = null;
 Object.entries(centerTotals).forEach(([cname, stat]) => {
  if (stat.qtySum > 0) {
  const shipInfo = classifyCenterShipping(cname, stat.boxesCeilSum, stat.boxesExactSum, Boolean(stat.hasManualBoxOverride));
  const jsArg = value => escapeHtml(JSON.stringify(String(value ?? '')));
  const jsSafeCenter = jsArg(cname);
  const profit = centerProfit(stat);
  const blockedInCenterCount = stat.items.filter(i => i.isBlocked).length;
  const popupTableHtml = () => {
  const popupRowsHtml = stat.items.map((it, idx) => {
   const jsSafeProd = jsArg(it.name);
   const jsSafeSku = jsArg(it.skuId);
   const curRemark = readRemark(cname, it.name);
   const blockedBadge = it.isBlocked
   ? `<span class="blocked-center-pill" style="margin-left:6px;" title="마스터에 설정된 출고불가 센터(${escapeHtml(it.blockedRule)})에 해당합니다">🚫 출고불가 센터 품목!</span>`
   : '';
   return `
   <tr class="${it.isBlocked ? 'row-blocked-violation' : ''}">
    <td>${idx + 1}</td>
    <td><span style="font-weight:700; color:#334155;">${escapeHtml(it.poNumber || '-')}</span></td>
    <td><b>${escapeHtml(it.name)}</b>${blockedBadge}</td>
    <td>
    <input type="text" class="popup-inline-note" placeholder="특이건 메모 입력..."
     value="${escapeHtml(curRemark)}"
     ${preview?'readonly':`onchange="updateCenterItemRemark(${jsSafeCenter}, ${jsSafeProd}, this.value)"`} />
    </td>
    <td class="num">
    <input type="number" class="popup-inline-input" min="0" value="${it.qty}"
     title="납품수량을 수정하면 전체 박스수·재고차감·매출이 즉시 재계산됩니다 (0 입력 시 삭제)"
     ${preview?'readonly':`onchange="updateCenterItemQtyFromPopup(${jsSafeCenter}, ${jsSafeProd}, ${jsSafeSku}, this.value)"`} />
    </td>
    <td class="num">
    <input type="number" class="popup-inline-input" style="width:62px;" min="1" value="${it.boxCap}"
     title="박스 입수량 수정"
     ${preview?'readonly':`onchange="updateCenterItemBoxCapFromPopup(${jsSafeCenter}, ${jsSafeProd}, ${jsSafeSku}, this.value)"`} />
    </td>
    <td class="num">${it.boxesExact.toFixed(1)}박스</td>
    <td class="num"><b style="color:var(--primary);">${formatNum(it.boxesCeil)}박스</b></td>
    <td class="num">
    <b>${formatNum(it.revSupply || 0)}원</b>
    <div style="font-size:11px; color:var(--muted);">VAT포함 ${formatNum(it.revVat || 0)}원</div>
    </td>
    <td>
    ${preview?'—':`<button type="button" class="btn-danger" style="padding:4px 8px; font-size:11.5px;"
     onclick="deleteCenterItemFromPopup(${jsSafeCenter}, ${jsSafeProd}, ${jsSafeSku})">삭제</button>`}
    </td>
   </tr>
   `;
  }).join('');
  return `
   <div style="padding:10px 16px; background:#eff6ff; border-bottom:1px solid #bfdbfe; font-size:12.5px; color:#1e3a8a; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
   <div>
    <span>${preview?'과거 납품 실적 · 읽기 전용':'💡 <b>발주번호·품목별 매출</b> 확인 및 <b>비고·납품수량·박스입수</b> 수정/삭제가 가능합니다.'}</span>
    <span style="margin-left:10px; background:#dbeafe; padding:3px 9px; border-radius:6px; font-weight:800; color:#1e40af;">
    💰 ${escapeHtml(cname)} 매출합계: VAT별도 ${formatNum(stat.revSupplySum || 0)}원 (VAT포함 ${formatNum(stat.revVatSum || 0)}원)
    </span>
   </div>
   <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
    <span style="font-weight:700;">출고판정: ${escapeHtml(shipInfo.label)}</span>
    <span style="display:inline-flex; align-items:center; gap:4px; background:#ffffff; border:1px solid #93c5fd; padding:2px 8px; border-radius:6px;">
    <b style="font-size:12px; color:#1e40af;">실출고 박스:</b>
    <input type="number" class="popup-inline-input" style="width:62px;" min="0" value="${stat.boxesCeilSum}"
     title="실출고 박스수량을 입력하면 밀크런/쉽먼트 판정이 즉시 변경됩니다"
     ${preview?'readonly':`onchange="applyCenterActualBoxOverride(${jsSafeCenter}, this.value, true)"`} />
    <span style="font-size:11.5px; color:var(--muted);">박스</span>
    ${stat.hasManualBoxOverride ? `<button type="button" class="btn-reset-override" onclick="resetCenterActualBoxOverride(${jsSafeCenter}, event, true)" title="자동계산(${formatNum(stat.autoBoxesCeilSum)}박스)으로 복원">↺자동(${formatNum(stat.autoBoxesCeilSum)})</button>` : ''}
    </span>
   </div>
   </div>
   <table class="popup-table">
   <thead>
    <tr>
    <th>No.</th>
    <th>발주번호</th>
    <th>상품명</th>
    <th>비고 (특이건 메모)</th>
    <th class="num">납품수량 (수정)</th>
    <th class="num">박스입수</th>
    <th class="num">환산박스</th>
    <th class="num">출고박스</th>
    <th class="num">매출(VAT별도/포함)</th>
    <th>관리</th>
    </tr>
   </thead>
   <tbody>${popupRowsHtml}</tbody>
   </table>
  `;
  };
  const popKey = registerDetail(
   `📦 [${cname} 센터] 품목별 박스 내역 · 발주번호 · 매출 (${stat.skuCount}종 / ${formatNum(stat.qtySum)}개 / ${formatNum(stat.boxesCeilSum)}박스 / 매출 ${formatNum(stat.revSupplySum || 0)}원)`,
   popupTableHtml,
   { centerName: cname }
  );
  if (opts.preserveCenterPopup && opts.preserveCenterPopup === cname) { preservedCenterPopKey = popKey; }
  const firstItem = stat.items[0];
  const remarkCount = stat.items.filter(i => Boolean(readRemark(cname, i.name))).length;
  const remarkBadgeHtml = remarkCount > 0 ? `<span class="note-pill">📝메모 ${remarkCount}</span>` : '';
  const blockedCenterWarnHtml = blockedInCenterCount > 0
   ? `<span class="blocked-center-pill" style="margin-left:6px;">🚫 출고불가 ${blockedInCenterCount}건</span>`
   : '';
  const previewLabel = stat.items.length === 1
   ? `${firstItem.name} (${firstItem.qty}개 / ${firstItem.boxesCeil}박스)`
   : `${firstItem.name} 외 ${stat.items.length - 1}건`;
  const domKey = getCenterDomKey(cname);
  const centerSearchHay = `${cname} ${shipInfo.label} ${stat.items.map(i => `${i.poNumber || ''} ${i.skuId || ''} ${i.name || ''} ${readRemark(cname, i.name) || ''}`).join(' ')}`;
  const tr = document.createElement('tr');
  if (blockedInCenterCount > 0) tr.className = 'row-blocked-violation';
  tr.setAttribute('data-search-hay', centerSearchHay);
  tr.innerHTML = `
   <td><b style="font-size:14px;">${escapeHtml(cname)}</b>${blockedCenterWarnHtml}</td>
   <td>
   ${preview?`<span class="pop-badge blue ${shipInfo.badgeClass}">${shipInfo.label}</span>`:`   <div class="ship-type-cell-wrap" id="shipDisplay_${domKey}">
    <span class="${shipInfo.badgeClass} clickable-ship-badge"
     onclick="openCenterBoxOverrideInput(${jsSafeCenter}, event)"
     title="클릭하여 실출고 박스수량 입력 (${escapeHtml(shipInfo.reason)})">${shipInfo.label}</span>
   </div>
   <div class="ship-inline-editor" id="shipEditor_${domKey}" onclick="event.stopPropagation()">
    <span style="font-size:11.5px; font-weight:800; color:var(--primary);">실출고:</span>
    <input type="number" id="shipBoxInput_${domKey}" class="ship-box-override-input" min="0" value="${stat.boxesCeilSum}"
     title="실출고 박스수량을 입력하면 10박스 이상은 밀크런, 9박스 이하는 쉽먼트(택배)로 자동 변경됩니다"
     onkeydown="if(event.key==='Enter'){ event.preventDefault(); applyCenterActualBoxOverride(${jsSafeCenter}, this.value, false); } else if(event.key==='Escape'){ cancelCenterBoxOverrideInput(${jsSafeCenter}, event); }" />
    <span style="font-size:11.5px; color:var(--muted); font-weight:700;">박스</span>
    <button type="button" class="btn-primary btn-xs" onclick="applyCenterActualBoxOverride(${jsSafeCenter}, document.getElementById('shipBoxInput_${domKey}').value, false)">적용</button>
    ${stat.hasManualBoxOverride ? `<button type="button" class="btn-outline btn-xs" onclick="resetCenterActualBoxOverride(${jsSafeCenter}, event, false)" title="자동계산(${formatNum(stat.autoBoxesCeilSum)}박스)으로 복원">자동(${formatNum(stat.autoBoxesCeilSum)})</button>` : ''}
    <button type="button" class="btn-outline btn-xs" onclick="cancelCenterBoxOverrideInput(${jsSafeCenter}, event)">취소</button>
   </div>`}
   </td>
   <td class="num">${formatNum(stat.skuCount)}종</td>
   <td class="num"><b>${formatNum(stat.qtySum)}개</b></td>
   <td class="num" ${preview?'':`style="cursor:pointer;" onclick="openCenterBoxOverrideInput(${jsSafeCenter}, event)" title="클릭하여 실출고 박스수량 직접 입력"`}>
   <b style="color:${stat.hasManualBoxOverride ? 'var(--accent)' : 'var(--primary)'}; font-size:14px; text-decoration:underline; text-underline-offset:3px;">${formatNum(stat.boxesCeilSum)}박스</b>
   ${stat.hasManualBoxOverride ? `<div style="font-size:11px; color:var(--muted);">자동 ${formatNum(stat.autoBoxesCeilSum)}박스</div>` : ''}
   </td>
   <td class="num"><b>${formatNum(stat.revSupplySum || 0)}원</b></td>
   <td class="num" style="color:var(--muted);">${formatNum(stat.revVatSum || 0)}원</td>
   <td class="num" style="white-space:nowrap"><b style="color:var(--${profit < 0 ? 'danger' : profit > 0 ? 'success' : 'muted'})">${formatNum(profit)}원</b></td>
   <td class="hover-pop-cell"
    onclick="showHoverPopup(event, \'${popKey}\', true)">
   <div class="pop-trigger-wrap">
    <span class="pop-badge">${stat.items.length}종 ${preview?'상세':'수정·메모'}</span>
    <span class="pop-preview-text">${escapeHtml(previewLabel)}</span>
    ${remarkBadgeHtml}
   </div>
   </td>
  `;
  centerTbody.appendChild(tr);
  }
 });
 if (opts.preserveCenterPopup) {
  if (preservedCenterPopKey) {
  popupPinnedKey = preservedCenterPopKey;
  const data = popupDataRegistry[preservedCenterPopKey];
  const popup = document.getElementById('floatingHoverPopup');
  if (data && popup) {
   document.getElementById('popupTitleText').textContent = data.title;
   document.getElementById('popupBodyContent').innerHTML = data.tableHtml;
   popup.style.display = 'flex';
  }
  } else {
  unpinAndHidePopup();
  }
 }
 const prodTbody = document.querySelector('#productDetailTable tbody');
 prodTbody.innerHTML = '';
 detailTableRows.forEach(item => {
  const prodUnitPrice = resolveItemUnitPrice(item.skuId, item.name, item.price, item.rowQty, item.revVat);
  const prodCenterExcelRows = item.details.map((d, idx) => {
  const dUnitPrice = resolveItemUnitPrice(item.skuId, item.name, d.unitPrice || prodUnitPrice, d.qty, d.revVat);
  const dSalesVat = Math.round(Number(d.qty || 0) * dUnitPrice);
  return {
  'No': idx + 1,
  '발주번호': d.poNumber || '-',
  'SKU ID': item.skuId || '-',
  '상품명': item.name,
  '물류센터': d.center,
  '납품수량(개)': d.qty,
  '실제 재고차감 수량(개)': d.stockDeductQty !== undefined ? d.stockDeductQty : calcProductStockDeductQty(item.skuId, item.name, d.qty),
  '납품가(VAT포함)': dUnitPrice,
  '매출(VAT포함)': dSalesVat,
  '박스입수(개)': d.boxCap,
  '환산박스': Number(d.boxesExact.toFixed(2)),
  '출고박스(박스)': d.boxesCeil,
  '센터별 매출(VAT별도)': d.revSupply || 0,
  '비고(특이건 메모)': readRemark(d.center, item.name) || ''
  };
  });
  const popupTableHtml = () => {
  const popupRowsHtml = item.details.map((d, idx) => {
  const rem = readRemark(d.center, item.name);
  const blkPill = d.isBlocked ? `<span class="blocked-center-pill" style="margin-left:5px;">🚫 출고불가 센터!</span>` : '';
  const jsSafeDcenter = jsArg(d.center);
  const jsSafePname = jsArg(item.name);
  const dDeductQty = d.stockDeductQty !== undefined ? d.stockDeductQty : calcProductStockDeductQty(item.skuId, item.name, d.qty);
  const dUnitPrice = resolveItemUnitPrice(item.skuId, item.name, d.unitPrice || prodUnitPrice, d.qty, d.revVat);
  const dSalesVat = Math.round(Number(d.qty || 0) * dUnitPrice);
  return `
   <tr class="${d.isBlocked ? 'row-blocked-violation' : ''}">
   <td>${idx + 1}</td>
   <td><span style="font-weight:700; color:#334155;">${escapeHtml(d.poNumber || '-')}</span></td>
   <td><b>${escapeHtml(d.center)}</b>${blkPill}</td>
   <td>
    <input type="text" class="popup-inline-note" placeholder="특이건 메모 입력..."
    value="${escapeHtml(rem)}"
    ${preview?'readonly':`onchange="updateCenterItemRemark(${jsSafeDcenter}, ${jsSafePname}, this.value)"`} />
   </td>
   <td class="num"><b>${formatNum(d.qty)}개</b></td>
   <td class="num"><b style="color:var(--primary);">${formatNum(dDeductQty)}개</b></td>
   <td class="num">${formatNum(dUnitPrice)}원</td>
   <td class="num"><b>${formatNum(dSalesVat)}원</b></td>
   <td class="num">${formatNum(d.boxCap)}개</td>
   <td class="num">${d.boxesExact.toFixed(1)}박스</td>
   <td class="num"><b style="color:var(--accent);">${formatNum(d.boxesCeil)}박스</b></td>
   <td class="num"><b>${formatNum(d.revSupply || 0)}원</b></td>
   </tr>
  `;
  }).join('');
  return `
  <div style="padding:10px 16px; background:#eff6ff; border-bottom:1px solid #bfdbfe; font-size:12.5px; color:#1e3a8a; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
   <div>
   <b>🚚 [${escapeHtml(item.name)}]</b> 센터별 납품수량 상세 (총 <b>${item.details.length}곳</b> · 합계 <b>${formatNum(item.rowQty)}개</b> / <b>${formatNum(item.rowBoxesCeil)}박스</b> · 매출(VAT포함) <b>${formatNum(Math.round(item.rowQty * prodUnitPrice))}원</b>)
   </div>
  </div>
  <table class="popup-table">
   <thead>
   <tr>
    <th>No.</th>
    <th>발주번호</th>
    <th>물류센터</th>
    <th>비고 (특이건 메모)</th>
    <th class="num">납품수량</th>
    <th class="num">실제 재고차감 수량</th>
    <th class="num">납품가(VAT포함)</th>
    <th class="num">매출(VAT포함)</th>
    <th class="num">박스입수</th>
    <th class="num">환산박스</th>
    <th class="num">출고박스</th>
    <th class="num">센터별 매출(VAT별도)</th>
   </tr>
   </thead>
   <tbody>${popupRowsHtml}</tbody>
  </table>
  `;
  };
  const popKey = registerDetail(
  `🚚 [${item.name}] 센터별 납품수량 상세 (총 ${item.details.length}곳 / ${formatNum(item.rowQty)}개 / ${formatNum(item.rowBoxesCeil)}박스)`,
  popupTableHtml,
  {
   sheetName: '상품별_센터납품내역',
   fileName: `쿠팡_센터별납품상세_${sanitizeExcelFileName(item.name)}_${formatLocalTodayYmd()}.xlsx`,
   sheets: [
   {
    name: '상품별_센터납품내역',
    rows: prodCenterExcelRows,
    cols: [{ wch: 6 }, { wch: 16 }, { wch: 14 }, { wch: 42 }, { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 18 }, { wch: 24 }]
   }
   ]
  }
  );
  const firstDet = item.details[0];
  const previewCenterStr = item.details.length === 1
  ? `${firstDet.center}: ${firstDet.qty}개(${firstDet.boxesCeil}박스)`
  : `${firstDet.center}: ${firstDet.qty}개(${firstDet.boxesCeil}박스) 외 ${item.details.length - 1}곳`;
  const displayProfit = vatMode === 'vat' ? item.profitVat : item.profitSupply;
  const itemRevenue = vatMode==='vat'?item.revVat:item.revSupply;
  const itemMargin = itemRevenue > 0 ? ((displayProfit / itemRevenue) * 100).toFixed(1) : '0.0';
  const compDetails = (item.bundleComponents || []).map(comp => {
  const slotIgnored = Boolean(item.noStockManage || comp.noStockManage);
  const grp = (!slotIgnored && comp.codeUpper) ? deductions[comp.codeUpper] : null;
  const inv = slotIgnored ? null : comp.invItem;
  const totalCodeReq = slotIgnored ? 0 : (grp ? grp.reqQtyCeil : comp.reqStockCeil);
  const availStock = inv ? getEffectiveAvailStock(inv) : 0;
  const ventaAvailStock = inv ? getEffectiveVentaStock(inv) : 0;
  const remainStock = inv ? (availStock - totalCodeReq) : 0;
  const ventaNeededQty = (!slotIgnored && inv && remainStock < 0) ? Math.min(ventaAvailStock, Math.abs(remainStock)) : 0;
  const finalShortQty = (!slotIgnored && inv) ? Math.max(0, totalCodeReq - (availStock + ventaAvailStock)) : 0;
  const needsVentaPurchase = Boolean(!slotIgnored && inv && ventaNeededQty > 0 && finalShortQty === 0);
  const isShortage = Boolean(!slotIgnored && inv && finalShortQty > 0);
  const exactStr = slotIgnored
   ? '재고관리 제외'
   : (comp.hasRemainder
    ? `${comp.reqStockExact.toFixed(2)}개 → 올림 ${formatNum(comp.reqStockCeil)}개`
    : `${formatNum(comp.reqStockCeil)}개`);
  return {
   ...comp,
   slotIgnored,
   grp,
   inv,
   totalCodeReq,
   availStock,
   ventaAvailStock,
   remainStock,
   ventaNeededQty,
   finalShortQty,
   needsVentaPurchase,
   isShortage,
   exactStr
  };
  });
  const isShortage = !settled && compDetails.some(c => c.isShortage);
  const hasBlockedViolation = item.violatedCenters && item.violatedCenters.length > 0;
  const formulaText = item.noStockManage
  ? `재고관리 제외 설정된 품목입니다.`
  : compDetails.map(c => `코드${c.slotNum}(${c.itemCode || '미연결'}): 발주 ${formatNum(item.rowQty)}개 × ${c.stockMult} ÷ ${c.stockDiv} = ${c.exactStr}`).join(' | ');
  let stockPopKey = '';
  if (!item.noStockManage) {
  const compCount = compDetails.length;
  const componentRowsHtml = compDetails.map((c, cIdx) => {
   const slotBadgeCls = c.slotNum === 1 ? 'primary' : (c.slotNum === 2 ? 'secondary' : 'tertiary');
   const slotLabel = item.isBundle ? `<span class="bundle-tag ${slotBadgeCls}">세트 ${c.slotNum}</span>` : `<span class="bundle-tag primary">단품</span>`;
   const compProdName = (c.inv && c.inv.itemName)
   ? c.inv.itemName
   : (c.internalName || (c.slotNum === 1 ? item.name : `${item.name} (세트구성 ${c.slotNum})`));
   const otherSkusNote = (c.grp && c.grp.skus && c.grp.skus.length > 1)
   ? `<div style="font-size:11px; color:var(--muted); margin-top:2px;">※ 동일 품목코드 전체 합산차감: <b>${formatNum(c.totalCodeReq)}개</b> (${c.grp.skus.length}개 SKU 합산)</div>`
   : '';
   const availAndRemainHtml = c.inv
   ? `잘넷 <b>${formatNum(c.availStock)}개</b> · 벤타 <b>${formatNum(c.ventaAvailStock)}개</b> → ${settled ? '<span style="color:#0369a1; font-weight:700;">출고완료</span>' : (c.finalShortQty > 0 ? `<b style="color:var(--danger);">합산부족 -${formatNum(c.finalShortQty)}개</b>` : (c.ventaNeededQty > 0 ? `<b style="color:var(--warning);">벤타매입 ${formatNum(c.ventaNeededQty)}개</b>` : `<b style="color:var(--success);">잔여 ${formatNum(c.remainStock)}개</b>`))}`
   : `<span style="color:var(--warning); font-weight:700;">재고 미등록</span>`;
   const { splitUnitPrice, splitSalesVat } = calcSplitComponentPriceAndSales(prodUnitPrice, item.rowQty, cIdx, compCount);
   return `
   <tr class="${c.isShortage ? 'row-shortage' : ''}">
    <td><b>No.${cIdx + 1}</b> ${slotLabel}</td>
    <td><b>${escapeHtml(c.itemCode || '미입력')}</b></td>
    <td>
    <b style="color:${c.slotNum === 1 ? 'var(--primary)' : 'var(--purple)'}; font-size:13.5px;">${escapeHtml(compProdName)}</b>
    <div style="font-size:11.5px; color:var(--muted);">쿠팡 SKU(${escapeHtml(item.skuId)}): ${escapeHtml(item.name)}</div>
    ${otherSkusNote}
    </td>
    <td class="num">${formatNum(item.rowQty)}개</td>
    <td class="num">×${c.stockMult} ÷${c.stockDiv}</td>
    <td class="num">
    <b style="color:${c.isShortage ? 'var(--danger)' : 'var(--primary)'}; font-size:13.5px;">${formatNum(c.reqStockCeil)}개</b>
    ${c.hasRemainder ? `<div style="font-size:11px;color:var(--warning);">(${c.reqStockExact.toFixed(2)} 올림)</div>` : ''}
    </td>
    <td class="num">${formatNum(splitUnitPrice)}원${compCount > 1 ? `<div style="font-size:10.5px; color:var(--muted);">(세트 ${formatNum(prodUnitPrice)}원의 1/${compCount})</div>` : ''}</td>
    <td class="num"><b>${formatNum(splitSalesVat)}원</b></td>
    <td class="num">${availAndRemainHtml}</td>
   </tr>
   `;
  }).join('');
  const stockPopupExcelRows = compDetails.map((c, cIdx) => {
   const compProdName = (c.inv && c.inv.itemName)
   ? c.inv.itemName
   : (c.internalName || (c.slotNum === 1 ? item.name : `${item.name} (세트구성 ${c.slotNum})`));
   const { splitUnitPrice, splitSalesVat } = calcSplitComponentPriceAndSales(prodUnitPrice, item.rowQty, cIdx, compCount);
   return {
   'No': cIdx + 1,
   '구분': item.isBundle ? `세트 ${c.slotNum}` : '단품',
   'SKU ID': item.skuId || '-',
   '쿠팡 상품명': item.name,
   '품목코드': c.itemCode || '미입력',
   '세트 구성 품명(창고품명)': compProdName,
   '납품수량(개)': item.rowQty,
   '환산비율': `×${c.stockMult} ÷${c.stockDiv}`,
   '실제 재고차감 수량(개)': c.reqStockCeil,
   '납품가(VAT포함)': splitUnitPrice,
   '매출(VAT포함)': splitSalesVat,
   '잘넷 가용재고(개)': c.inv ? c.availStock : '재고 미등록',
   '벤타 재고(개)': c.inv ? c.ventaAvailStock : '-',
   '벤타 매입필요(개)': c.inv ? c.ventaNeededQty : 0,
   '출고후 잔여재고(개)': c.inv ? c.remainStock : '-'
   };
  });
  const formulaHeaderBlocks = compDetails.map((c, cIdx) => {
   const compProdName = (c.inv && c.inv.itemName)
   ? c.inv.itemName
   : (c.internalName || (c.slotNum === 1 ? item.name : `${item.name} (세트구성 ${c.slotNum})`));
   return `
   <div style="${cIdx > 0 ? 'margin-top:6px; padding-top:6px; border-top:1px dashed #cbd5e1;' : ''}">
    <div><b>📐 ${item.isBundle ? `[No.${cIdx + 1} · 세트 코드${c.slotNum}] ` : ''}재고환산 공식 (${escapeHtml(compProdName)}):</b> 쿠팡 발주수량 <b>${formatNum(item.rowQty)}개</b> × 세트배수 <b>${c.stockMult}</b> ÷ 포장단위 <b>${c.stockDiv}</b> = <b style="color:${c.slotNum === 1 ? 'var(--accent)' : 'var(--purple)'};">${c.exactStr}</b></div>
    <div><b>🏭 ${item.isBundle ? `[No.${cIdx + 1} · 세트 코드${c.slotNum}] ` : ''}매칭 창고재고:</b> ${c.inv ? `[${escapeHtml(c.itemCode)}] <b>${escapeHtml(c.inv.itemName)}</b> · 잘넷 <b>${formatNum(c.availStock)}개</b> · 벤타 재고 <b>${formatNum(c.ventaAvailStock)}개</b> · 총 차감 <b>${formatNum(c.totalCodeReq)}개</b> → ${c.finalShortQty > 0 ? `<b style="color:var(--danger);">합산부족 -${formatNum(c.finalShortQty)}개</b>` : (c.ventaNeededQty > 0 ? `<b style="color:var(--warning);">벤타매입 ${formatNum(c.ventaNeededQty)}개 필요</b>` : `<b style="color:var(--success);">자체출고 잔여 ${formatNum(c.remainStock)}개</b>`)}` : `<span style="color:var(--warning);">코드${c.slotNum} 재고 미등록 (${escapeHtml(c.itemCode || '미입력')} · ${escapeHtml(compProdName)})</span>`}</div>
   </div>
   `;
  }).join('');
  const stockPopupHtml = `
   <div style="padding:12px 16px; background:#f8fafc; border-bottom:1px solid #e2e8f0; font-size:13px; line-height:1.6; display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
   <div style="flex:1; min-width:260px;">${formulaHeaderBlocks}</div>
   </div>
   <table class="popup-table">
   <thead>
    <tr>
    <th>No. (구분)</th>
    <th>품목코드</th>
    <th>세트 구성 품명 (창고품명)</th>
    <th class="num">쿠팡 발주수량</th>
    <th class="num">환산비율(×세트÷포장)</th>
    <th class="num">실제 재고차감</th>
    <th class="num">납품가(VAT포함)</th>
    <th class="num">매출(VAT포함)</th>
    <th class="num">가용재고 / 출고후 잔여</th>
    </tr>
   </thead>
   <tbody>${componentRowsHtml}</tbody>
   </table>
  `;
  stockPopKey = registerDetail(
   `📐 [${item.name}] ${item.isBundle ? `세트 구성(${compDetails.length}종) ` : ''}재고환산 공식 & 가용재고 차감 상세`,
   stockPopupHtml,
   {
   fileName: `쿠팡_재고환산상세_${sanitizeExcelFileName(item.name)}_${formatLocalTodayYmd()}.xlsx`,
   sheets: [
    {
    name: '재고환산_차감상세',
    rows: stockPopupExcelRows,
    cols: [{ wch: 6 }, { wch: 10 }, { wch: 14 }, { wch: 40 }, { wch: 16 }, { wch: 30 }, { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }]
    }
   ]
   }
  );
  }
  const stockHoverAttrs = stockPopKey
  ? `onclick="showHoverPopup(event, \'${stockPopKey}\', true)"`
  : '';
  const buildProdStatusBadge = (slotTag, slotIgnored, invObj, itemCodeStr, isShort, needsVenta, ventaNeedQty, finalShortQty, remainSt, availSt, ventaAvailSt) => {
  const pfx = slotTag ? `<b>[${slotTag}]</b> ` : '';
  if (slotIgnored) {
   return `<span class="badge-stock-ignored">${pfx}🚫 재고관리 안함</span>`;
  }
  if (invObj) {
   if (settled) {
   return `<span class="badge-stock-ok" style="background:#e0f2fe; color:#0369a1; border-color:#7dd3fc;">${pfx}✅ 출고완료 (현재고: 잘넷 ${formatNum(availSt)} · 벤타 ${formatNum(ventaAvailSt)})</span>`;
   } else if (availSt <= 0 && ventaAvailSt <= 0) {
   return `<span class="badge-stock-short" style="background:#fee2e2; color:#b91c1c; border:1.5px solid #f87171;">${pfx}🚫 품절 (0개)</span>`;
   } else if (isShort) {
   return `<span class="badge-stock-short">${pfx}🚨 부족 -${formatNum(finalShortQty)}개 (잘넷 ${formatNum(availSt)} + 벤타 ${formatNum(ventaAvailSt)})</span>`;
   } else if (needsVenta) {
   return `<span class="badge-stock-warn">${pfx}🟡 벤타 매입 ${formatNum(ventaNeedQty)}개 필요 (잘넷 ${formatNum(availSt)} / 벤타 ${formatNum(ventaAvailSt)})</span>`;
   } else if (remainSt <= Math.max(5, Number(invObj.safeStock || 0))) {
   return `<span class="badge-stock-warn">${pfx}⚠️ 임박 (잘넷잔여 ${formatNum(remainSt)} / 가용 ${formatNum(availSt)})</span>`;
   } else {
   return `<span class="badge-stock-ok">${pfx}✅ 자체출고 (잔여 ${formatNum(remainSt)} / 가용 ${formatNum(availSt)})</span>`;
   }
  } else if (itemCodeStr) {
   return `<span class="badge-stock-warn">${pfx}⚠️ 재고 미등록</span>`;
  }
  return `<span class="badge-stock-unlinked">${pfx}❓ 재고 미등록</span>`;
  };
  let stockStatusHtml = '';
  if (item.noStockManage) { stockStatusHtml = `<span class="badge-stock-ignored">🚫 재고관리 안함</span>`; } else if (item.isBundle) {
  stockStatusHtml = `
   <div class="bundle-stack">
   ${compDetails.map(c => `<div>${buildProdStatusBadge(`코드${c.slotNum}`, c.slotIgnored, c.inv, c.itemCode, c.isShortage, c.needsVentaPurchase, c.ventaNeededQty, c.finalShortQty, c.remainStock, c.availStock, c.ventaAvailStock)}</div>`).join('')}
   </div>
  `;
  } else {
  const c1 = compDetails[0];
  stockStatusHtml = buildProdStatusBadge('', c1.slotIgnored, c1.inv, c1.itemCode, c1.isShortage, c1.needsVentaPurchase, c1.ventaNeededQty, c1.finalShortQty, c1.remainStock, c1.availStock, c1.ventaAvailStock);
  }
  const getTagCls = (slotNum) => slotNum === 1 ? 'primary' : (slotNum === 2 ? 'secondary' : 'tertiary');
  const deductCellContent = item.noStockManage
  ? `<span style="color:var(--muted); font-size:12px;" title="${escapeHtml(formulaText)}">- (관리안함)</span>`
  : (item.isBundle
   ? `<div class="bundle-stack" style="align-items:flex-end;" title="${escapeHtml(formulaText)}">
    ${compDetails.map(c => c.slotIgnored
     ? `<span class="stock-hover-target"><span class="bundle-tag ${getTagCls(c.slotNum)}">${c.slotNum}</span> <span style="font-size:11.5px; color:var(--muted);">- (관리안함)</span></span>`
     : `<span class="stock-hover-target"><span class="bundle-tag ${getTagCls(c.slotNum)}">${c.slotNum}</span> <b style="color:${c.isShortage ? 'var(--danger)' : (c.slotNum === 1 ? 'var(--primary)' : 'var(--purple)')};">${formatNum(c.reqStockCeil)}개</b></span>`
    ).join('')}
    </div>`
   : `<span class="stock-hover-target" title="${escapeHtml(formulaText)}"><b style="color:${isShortage ? 'var(--danger)' : 'var(--primary)'}; font-size:13.5px;">${formatNum(compDetails[0].reqStockCeil)}개</b></span>`);
  const blockedProdPill = hasBlockedViolation
  ? `<div style="margin-top:3px;"><span class="blocked-center-pill">🚫 출고불가 센터 발주 포함: ${escapeHtml(item.violatedCenters.join(', '))}</span></div>`
  : (item.blockedList && item.blockedList.length > 0
   ? `<div style="margin-top:2px;"><span style="font-size:11px; color:var(--muted);">출고불가 설정: ${escapeHtml(item.blockedList.join(', '))} (이상없음)</span></div>`
   : '');
  const tr = document.createElement('tr');
  if (hasBlockedViolation) tr.className = 'row-blocked-violation';
  else if (isShortage) tr.className = 'row-shortage';
  const jsSafeSku = jsArg(item.skuId);
  const jsSafeName = jsArg(item.name);
  const curProdRemark = preview ? [...new Set(item.details.map(d=>readRemark(d.center,item.name)).filter(Boolean))].join(' / ') : getProductRemark(item.name, item.skuId);
  const prodSearchHay = `${item.skuId || ''} ${item.name || ''} ${curProdRemark || ''} ${item.details.map(d => `${d.center} ${d.poNumber || ''}`).join(' ')} ${compDetails.map(c => `${c.itemCode || ''} ${c.internalName || ''}`).join(' ')}`;
  tr.setAttribute('data-search-hay', prodSearchHay);
  tr.innerHTML = `
  <td>
   ${escapeHtml(item.skuId)}
   ${item.isBundle ? `<div style="margin-top:2px;"><span class="bundle-tag secondary">${compDetails.length}종 세트</span></div>` : ''}
  </td>
  <td class="sticky-prod-col">
   <span class="clickable-prod-link" onclick="jumpToMasterProduct(${jsSafeSku}, ${jsSafeName}, ${item.boxQty || 1}, ${item.cost || 0}, ${item.price || 0})">${escapeHtml(item.name)}</span>
   ${blockedProdPill}
  </td>
  <td class="hover-pop-cell"
   onclick="showHoverPopup(event, \'${popKey}\', true)">
   <div class="pop-trigger-wrap">
   <span class="pop-badge blue">${item.details.length}개 센터</span>
   <span class="pop-preview-text">${escapeHtml(previewCenterStr)}</span>
   ${hasBlockedViolation ? `<span class="blocked-center-pill">🚫 ${escapeHtml(item.violatedCenters.join(','))}</span>` : ''}
   </div>
  </td>
  <td class="num"><b>${formatNum(item.rowQty)}개</b></td>
  <td class="num hover-pop-cell" ${stockHoverAttrs}>${deductCellContent}</td>
  <td>${stockStatusHtml}</td>
  <td class="num"><b style="color:var(--accent);">${formatNum(item.rowBoxesCeil)}박스</b></td>
  <td class="num"><b>${formatNum(item.revSupply)}원</b></td>
  <td class="num" style="color:var(--muted);">${formatNum(item.revVat)}원</td>
  <td class="num"><b style="color:var(--success);">${formatNum(displayProfit)}원</b> <span style="font-size:11.5px; color:var(--muted);">(${itemMargin}%)</span></td>
  <td>
   ${preview?escapeHtml(curProdRemark||'—'):`<input type="text" class="inline-input-remark" placeholder="비고 입력..."
   value="${escapeHtml(curProdRemark)}"
   title="비고를 입력하면 품목별 박스 내역 팝업의 비고 란과 즉시 연동됩니다"
   onchange="updateProductRemarkFromList(${jsSafeName}, ${jsSafeSku}, this.value)" />`}
  </td>
  `;
  prodTbody.appendChild(tr);
 });
 filterCenterSummaryTable();
 filterProdDetailTable();
 }
 