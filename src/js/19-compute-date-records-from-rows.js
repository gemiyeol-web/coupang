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
  const cost = activeLoadedLedgerDate === dStr && row.__unitCost!=null ? Number(row.__unitCost) : (mItem && mItem.cost > 0) ? Number(mItem.cost) : Number(row.__unitCost || 0);
  const price = activeLoadedLedgerDate === dStr && row.__unitPrice!=null ? Number(row.__unitPrice) : (mItem && mItem.price > 0) ? Number(mItem.price) : (listPrice > 0 ? listPrice : Number(row.__unitPrice || 0));
  const boxQty = activeLoadedLedgerDate===dStr && row.__boxQty ? Math.max(1, Number(row.__boxQty)) : (mItem && mItem.boxQty) ? Math.max(1, Number(mItem.boxQty)) : Math.max(1, Number(row.__boxQty || 1));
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
 recordRowsIntoPoHistory(listRows, fallbackDate);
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
  // A replacement is a complete day's upload. Never borrow PO rows from the previous file.
  if(historyPreviewRecord?.rec.date===rec.date)closeHistoryPreview();
  dateLedgerRecords[idx] = rec;
  } else {
  dateLedgerRecords.push(rec);
  }
 });
 backfillDateLedgerPoFromHistory();
 dateLedgerRecords.sort((a, b) => a.date.localeCompare(b.date));
 saveDateLedger();
 }
 // Open a saved delivery in the same converter tab, without touching the live conversion.
 var historyPreviewRecord = null;
 // Manual totals belong to one center on one delivery record. SKU box counts remain calculated.
 function setRecordBoxes(rec,center,value,automatic){
  const entry=rec.centersSummary.find(c=>c.center===center);
  if(!entry)return false;
  if(value===null)delete entry.actualBoxes;
  else entry.actualBoxes=value;
  entry.boxes=value??automatic;
  rec.totalBoxes=rec.centersSummary.reduce((sum,c)=>sum+Number(c.boxes||0),0);
  return true;
 }
 // Editing one center must not replace a complete day's order ledger.
 function centerOrderKey(rec,center){
  const parts=[];
  let total=0;
  for(const it of rec.itemsSummary||[]){
   const qty=Number(it.byCenter?.[center]||0);
   if(!qty)continue;
   const lines=it.poRowsByCenter?.[center];
   if(!Array.isArray(lines)||lines.reduce((sum,r)=>sum+Number(r.qty),0)!==qty)return '';
   for(const line of lines){
    const po=String(line.poNumber||'').trim();
    if(!po||po==='-')return '';
    parts.push(JSON.stringify([it.skuId||it.name,po,Number(line.qty)]));
   }
   total+=qty;
  }
  return total>0 && total===Number(rec.centersSummary?.find(c=>c.center===center)?.qty) ? JSON.stringify(parts.sort()) : '';
 }
 function updateLiveLedgerBoxes(center,value,automatic){
  const days=currentRunDateRecords.filter(rec=>rec.centersSummary.some(c=>c.center===center&&c.qty>0));
  if(days.length!==1)return false;
  const day=days[0];
  const saved=dateLedgerRecords.find(rec=>rec.date===day.date);
  if(!saved)return false;
  const key=centerOrderKey(day,center);
  if(!key || key!==centerOrderKey(saved,center))return false;
  return saveRecordBoxes(saved,center,value,automatic)!==null;
 }
 function saveRecordBoxes(source,center,value,automatic){
  const idx=dateLedgerRecords.indexOf(source);
  if(idx<0)return null;
  const next={...source,centersSummary:source.centersSummary?.map(c=>({...c}))};
  if(!next.centersSummary||!setRecordBoxes(next,center,value,automatic))return null;
  const records=dateLedgerRecords.slice();
  records[idx]=next;
  if(!safeSetStorage('jalnet_coupang_date_records_v1',JSON.stringify(records)))return null;
  dateLedgerRecords[idx]=next;
  markLocalStateUpdated();
  return next;
 }
 function saveHistoryBoxes(history,center,value){
  const next=saveRecordBoxes(history.source,center,value,history.totals[center].autoBoxesCeilSum);
  if(!next){showToast('실적을 저장하지 못했습니다. 날짜를 다시 열어 확인해 주세요.');return false}
  Object.assign(history,historyPreviewData(next));
  return true;
 }
 function historyPreviewData(raw) {
  const rec = normalizeDateRecord(JSON.parse(JSON.stringify(raw)));
  const items = Array.isArray(rec.itemsSummary) ? rec.itemsSummary : [];
  const centers = Array.isArray(rec.centersSummary) ? rec.centersSummary : [];
  const summary = [{
   '납품일': rec.date, '확정수량': Number(rec.confirmedQty || 0),
   '납품 반영수량': Number(rec.mappedQty || 0), '박스수(장부)': Number(rec.totalBoxes || 0),
   '매출(VAT별도)': Number(rec.revenue || 0), '매출(VAT포함)': Number(rec.revenueVat || 0),
   '예상 수익(VAT별도)': Number(rec.profit || 0), '예상 수익(VAT포함)': Number(rec.profitVat || 0)
  }];
  const itemRows = items.map(it => ({
   'SKU': it.skuId || '', '상품명': it.name || '', '납품수량': Number(it.qty || 0),
   '박스수(장부)': Number(it.boxes || 0),
   '납품가(VAT포함)': it.unitPrice == null ? (it.qty > 0 ? Math.round(Number(it.revVat || 0) / it.qty) : '') : Number(it.unitPrice),
   '매출(VAT별도)': Number(it.rev || 0), '매출(VAT포함)': Number(it.revVat || 0),
   '예상 수익(VAT별도)': Number(it.profit || 0)
  }));
  const centerRows = centers.map(c => ({
   '물류센터': c.center || '', '납품수량': Number(c.qty || 0), '박스수(장부)': Number(c.boxes || 0)
  }));
  const detailRows = [];
  items.forEach(it => {
   Object.entries(it.byCenter || {}).forEach(([center, qty]) => {
    if (!(Number(qty) > 0)) return;
    const poRows = Array.isArray(it.poRowsByCenter?.[center]) ? it.poRowsByCenter[center].filter(r => Number(r.qty) > 0) : [];
    const exact = poRows.length && poRows.reduce((sum, r) => sum + Number(r.qty), 0) === Number(qty);
    // Do not infer quantity allocation for older records lacking PO-level detail.
    const rows = exact ? poRows : [{poNumber: Array.isArray(it.poByCenter?.[center]) ? it.poByCenter[center].join(', ') : it.poByCenter?.[center] || '', qty, remark: ''}];
    rows.forEach(r => detailRows.push({
     '물류센터': center, 'SKU': it.skuId || '', '상품명': it.name || '',
     '발주번호': r.poNumber || '', '납품수량': Number(r.qty), '비고': r.remark || '',
     '구분': exact ? '발주별' : '센터 합계'
    }));
   });
  });
  const boxes=Object.fromEntries(centers.filter(c=>c.actualBoxes!=null).map(c=>[c.center,c.actualBoxes]));
  return {source:raw,rec,summary,itemRows,centerRows,detailRows,boxes};
 }
 function renderHistoryPreviewTable(title, rows, headers) {
  const numeric = new Set(['납품수량','박스수(장부)','납품가(VAT포함)','매출(VAT별도)','매출(VAT포함)','예상 수익(VAT별도)']);
  return `<div class="table-card"><div class="table-header"><span>${escapeHtml(title)}</span></div><div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map(r=>`<tr>${headers.map(h=>`<td${numeric.has(h)?' class="num"':''}>${typeof r[h] === 'number' ? formatNum(r[h]) : escapeHtml(r[h] ?? '-')}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${headers.length}">장부에 저장된 상세 자료가 없습니다.</td></tr>`}</tbody></table></div></div>`;
 }
 const conversionLayout=document.getElementById('resultSection')?.cloneNode(true);
 // Preserve the live result DOM (including filters and scroll) while reusing the converter renderer.
 function openHistoryConversion(data,tab,panel,live) {
  const {rec,detailRows}=data;
  const itemKey=(sku,name)=>JSON.stringify([String(sku||''),name]);
  const items=new Map(rec.itemsSummary.map(item=>[itemKey(item.skuId,item.name),item]));
  data.notes=new Map();
  data.rows=detailRows.map(d=>{
   const it=items.get(itemKey(d.SKU,d.상품명));
   const name=findMasterItem(d.SKU,d.상품명)?.name || d.상품명;
   const key=JSON.stringify([d.물류센터,name]);
   if(d.비고)data.notes.set(key,[data.notes.get(key),d.비고].filter(Boolean).join(' / '));
   return {'물류센터':d.물류센터,'SKU 번호':d.SKU,'SKU 이름':d.상품명,'확정수량':d.납품수량,
    '입고예정일':rec.date,'발주번호':d.발주번호,'비고':d.비고,
    __unitPrice:it.unitPrice ?? Math.round((it.revVat||0)/it.qty),
    __unitCost:it.unitCost ?? Math.round((it.cost ?? (it.rev||0)-(it.profit||0))/it.qty),
    __boxQty:it.boxQty || 1};
  });
  const by=id=>document.getElementById(id);
  const toolbar=tab.querySelector('.cp-order-panel'),drop=by('dropList'),download=by('btnDownload');
  const fields=['sheetNameInput','defaultDateInput','selRowMode','selVatDisplayMode'];
  data.fields=Object.fromEntries(fields.map(id=>[id,by(id).value]));
  const date=by('defaultDateInput');
  const previous=[toolbar.hidden,drop.hidden,download.disabled,date.readOnly,tab.dataset.tax];
  data.live=live;
  const copy=conversionLayout.cloneNode(true);
  copy.querySelectorAll('.header-search-input').forEach(el=>el.value='');
  copy.querySelector('#centerSummaryTable th:last-child').textContent='품목별 박스 내역';
  const hints=copy.querySelectorAll('.table-header>div:first-child>div');
  hints.forEach(el=>el.hidden=true);
  if(hints[0]){
   hints[0].textContent='출고 구분에서 납품 품목을 확인하고, 출고 박스 숫자에서 해당 날짜의 수량을 수정하세요.';
   hints[0].hidden=false;
  }
  live.replaceWith(panel);
  panel.append(copy);
  data.restore=()=>{
   unpinAndHidePopup();
   clearPopupRegistryByScope('history');
   panel.replaceWith(live);
   tab.prepend(panel);
   tab.classList.remove('cp-history-conversion');
   for(const id of fields)by(id).value=data.fields[id];
   [toolbar.hidden,drop.hidden,download.disabled,date.readOnly]=previous;
   if(previous[4]===undefined)delete tab.dataset.tax;
   else tab.dataset.tax=previous[4];
   syncConversionModes();
  };
  date.value=rec.date;
  date.readOnly=true;
  by('sheetNameInput').value=rec.date.slice(5).replace('-','');
  tab.classList.add('cp-history-conversion');
  renderConversion(data.rows,{sourceRecord:rec},data);
 }
 function closeHistoryPreview() {
  historyPreviewRecord?.restore?.();
  historyPreviewRecord = null;
  const tab = document.getElementById('converterTab');
  const panel = document.getElementById('historyPreviewPanel');
  if (tab) tab.classList.remove('cp-history-preview');
  if (panel) { panel.hidden = true; panel.replaceChildren(); }
 }
 function loadDateRecordToConverter(dateStr) {
  if (!dateStr) return;
  const found = dateLedgerRecords.find(r => r.date === dateStr) || currentRunDateRecords.find(r => r.date === dateStr);
  if (!found) { showToast(`⚠️ [${dateStr}] 일자의 납품 데이터를 찾을 수 없습니다.`); return; }
  const data = historyPreviewData(found);
  const tab = document.getElementById('converterTab');
  const panel = document.getElementById('historyPreviewPanel');
  const rec = data.rec;
  if (!tab || !panel) return;
  closeHistoryPreview();
  switchTab('converterTab', document.querySelectorAll('.tab-btn')[0]);
  historyPreviewRecord = data;
  const live=document.getElementById('resultSection');
  const complete=rec.itemsSummary?.length && rec.itemsSummary.every(it=>
   it.qty>0 && Object.values(it.byCenter||{}).reduce((n,q)=>n+Number(q),0)===Number(it.qty)
   && it.boxQty>0 && (it.unitPrice!=null || it.revVat!=null) && (it.unitCost!=null || it.cost!=null || it.profit!=null));
  if(live && complete && data.detailRows.reduce((n,d)=>n+d.납품수량,0)===Number(rec.mappedQty)){
   try {
    openHistoryConversion(data,tab,panel,live);
    panel.hidden=false;
    tab.classList.add('cp-history-preview');
    window.scrollTo({top:0,behavior:'smooth'});
    return;
   }catch(error){
    console.warn('과거 실적 변환 화면을 열 수 없어 저장 내역을 표시합니다.',error);
    closeHistoryPreview();
    historyPreviewRecord=historyPreviewData(found);
   }
  }
  // Legacy entries without a complete center breakdown can only show saved totals.
  const cards = [
   ['확정 납품수량', formatNum(rec.confirmedQty)+'개', '반영 '+formatNum(rec.mappedQty)+'개'],
   ['출고 박스(장부)', formatNum(rec.totalBoxes)+'박스', formatNum(rec.centerCount)+'개 센터'],
   ['매출 (VAT별도)', formatNum(rec.revenue)+'원', 'VAT포함 '+formatNum(rec.revenueVat)+'원'],
   ['예상 수익 (VAT별도)', formatNum(rec.profit)+'원', 'VAT포함 '+formatNum(rec.profitVat)+'원']
  ];
  panel.innerHTML = `
   <div class="table-card cp-history-header"><div class="table-header"><div><strong>${escapeHtml(rec.date)} 납품 실적 조회</strong><div class="cp-history-note">읽기 전용 · 현재 발주서, 박스 설정, 재고 및 출고완료 상태는 변경되지 않습니다.</div></div>
   <div class="btn-group"><button type="button" class="btn-success" onclick="exportHistoryPreview()">과거 실적 엑셀</button><button type="button" class="btn-primary" onclick="closeHistoryPreview()">현재 발주 작업으로 돌아가기</button></div></div></div>
   <div class="cp-summary-motion"><div class="kpi-grid cp-history-kpis" id="cp-archive-kpis">${cards.map(([label,value,sub])=>`<div class="kpi-card"><div class="label">${label}</div><div class="value">${value}</div><div class="sub">${sub}</div></div>`).join('')}</div></div>
   ${renderHistoryPreviewTable('물류센터별 납품 실적',data.centerRows,['물류센터','납품수량','박스수(장부)'])}
   ${renderHistoryPreviewTable('상품별 납품 실적 및 손익',data.itemRows,['SKU','상품명','납품수량','박스수(장부)','납품가(VAT포함)','매출(VAT별도)','매출(VAT포함)','예상 수익(VAT별도)'])}
   ${renderHistoryPreviewTable('센터별 발주번호 및 품목 상세',data.detailRows,['물류센터','SKU','상품명','발주번호','납품수량','비고','구분'])}
   <p class="cp-history-note">과거 장부에 저장된 수치입니다. 발주번호별 수량이 없는 자료는 센터 합계로 표시하며 실제 출고 여부나 현재 재고를 확정하지 않습니다.</p>`;
  panel.hidden = false;
  tab.classList.add('cp-history-preview');
  window.scrollTo({ top: 0, behavior: 'smooth' });
 }
 async function exportHistoryPreview() {
  const data = historyPreviewRecord;
  if (!data) return;
  const wb = XLSX.utils.book_new();
  [['실적 요약', data.summary], ['센터별 실적', data.centerRows], ['상품별 실적', data.itemRows], ['센터별 발주 상세', data.detailRows]].forEach(([name, rows]) => {
   if (rows.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name);
  });
  return saveWorkbookFile(wb, `쿠팡_${data.rec.date}_과거실적.xlsx`, '과거 실적 엑셀 저장 완료');
 }
