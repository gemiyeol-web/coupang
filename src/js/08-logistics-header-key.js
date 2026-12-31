function logisticsHeaderKey(v){return String(v||'').normalize('NFKC').toLowerCase().replace(/[\s_().-]/g,'');}
function handleLogisticsInfoExcelUpload(e) {
 const file=e.target.files&&e.target.files[0];if(!file)return;const reader=new FileReader();
 reader.onerror=()=>{e.target.value='';showToast('⚠️ 엑셀 파일을 읽지 못했습니다.');};
 reader.onload=ev=>{try{
  const wb=XLSX.read(new Uint8Array(ev.target.result),{type:'array'}),ws=wb.Sheets[wb.SheetNames[0]];if(!ws)throw Error('sheet');
  const rows=XLSX.utils.sheet_to_json(ws,{defval:'',raw:false});if(!rows.length)throw Error('empty');
  const aliases={'점포':['점포','물류센터','센터'],'점포명(고객명)':['점포명(고객명)','점포명','고객명'],'전화번호1':['전화번호1','전화1','연락처1'],'전화번호2':['전화번호2','전화2','연락처2'],'우편번호':['우편번호','우편'],'주소':['주소','배송주소'],'E-mail':['e-mail','email','이메일'],'비고':['비고','메모','특이사항']};
  const keys=Object.keys(rows[0]),map={};Object.entries(aliases).forEach(([f,n])=>{const k=keys.find(x=>n.map(logisticsHeaderKey).includes(logisticsHeaderKey(x)));if(k)map[f]=k;});
  if(!map['점포'])throw Error('header');const next=rows.map(x=>{const o={};LOGISTICS_INFO_FIELDS.forEach(f=>o[f]=map[f]?String(x[map[f]]||'').trim():'');return o;}).filter(x=>x['점포']);
  if(!next.length)throw Error('rows');const unique=new Map();next.forEach(x=>unique.set(normalizeLogisticsStoreKey(x['점포']),x));const clean=[...unique.values()];e.target.value='';
  showConfirmModal('물류정보 엑셀 업로드','파일에서 '+clean.length+'개 점포 정보를 확인했습니다. 현재 '+logisticsInfoRecords.length+'개 목록을 전체 교체할까요?',()=>{logisticsInfoRecords=clean;saveLogisticsInfoRecords();renderLogisticsInfoTable();showToast('✅ '+clean.length+'개 점포 정보를 업로드했습니다.');});
 }catch(err){e.target.value='';showToast('⚠️ 엑셀의 [점포] 열과 자료를 확인해 주세요. 기존 목록은 유지했습니다.');}};
 reader.readAsArrayBuffer(file);
}
function logisticsInfoSheet(headersOnly) {
 const headers=['점포','점포명(고객명)','전화번호1','전화번호2','우편번호','주소','E-mail',' ','비고'];
 const rows=headersOnly?[headers]:[headers,...logisticsInfoRecords.map(r=>[r['점포'],r['점포명(고객명)'],r['전화번호1'],r['전화번호2'],r['우편번호'],r['주소'],r['E-mail'],'',r['비고']])];
 const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:16},{wch:24},{wch:18},{wch:18},{wch:12},{wch:42},{wch:28},{wch:3},{wch:30}];return ws;
}
async function downloadLogisticsInfoTemplate(){const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,logisticsInfoSheet(true),'쿠팡물류정보_양식');await saveWorkbookFile(wb,'쿠팡물류정보_업로드양식.xlsx','📄 쿠팡물류정보 업로드 양식 저장 완료!');}
async function exportLogisticsInfoToExcel(){if(!logisticsInfoRecords.length){showToast('⚠️ 다운로드할 물류정보가 없습니다.');return;}const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,logisticsInfoSheet(false),'쿠팡물류정보');await saveWorkbookFile(wb,'쿠팡물류정보.xlsx','💾 쿠팡물류정보 엑셀 저장 완료!');}
function getCenterOrderNumbers(stat){const seen=new Set(),out=[];(stat.items||[]).forEach(it=>String(it.poNumber||'').split(/[,/]+/).map(x=>x.trim()).filter(x=>x&&x!=='-').forEach(x=>{if(!seen.has(x)){seen.add(x);out.push(x);}}));return out.join('/');}

function switchTab(tabId, btnEl) {
 // Visiting another menu must not restore the suspended live workbook.
 unpinAndHidePopup();
 if(historyPreviewRecord)document.getElementById('historyPreviewPanel').hidden=tabId!=='converterTab';
 document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
 document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
 const targetEl = document.getElementById(tabId);
 if (targetEl) targetEl.classList.add('active');
 if (btnEl) { btnEl.classList.add('active'); } else {
  const tabMap = { converterTab: 0, dateSummaryTab: 1, masterTab: 2, logisticsInfoTab: 3, centerSalesTab: 4 };
  const idx = tabMap[tabId] !== undefined ? tabMap[tabId] : 0;
  const btns = document.querySelectorAll('.tab-btn');
  if (btns[idx]) btns[idx].classList.add('active');
 }
 if (tabId === 'dateSummaryTab' || tabId === 'centerSalesTab') renderAllDateTables();
 if (tabId === 'masterTab') { renderMasterTable(); }
 if (tabId === 'logisticsInfoTab') { renderLogisticsInfoTable(); }
 }
 function registerPopupData(title, tableHtml, meta = null, scope = 'conv') {
 popupSeq++;
 const key = 'pop_' + popupSeq;
 // 상세 표는 처음 열거나 내보낼 때만 생성하고 같은 변환 내에서 재사용한다.
 popupDataRegistry[key] = { title, meta, scope, get tableHtml() {
  if (typeof tableHtml === 'function') tableHtml = tableHtml();
  return tableHtml;
 } };
 return key;
 }
 function showHoverPopup(evt, key, pinOnClick = true) {
 if (evt) { evt.stopPropagation(); }
 const data = popupDataRegistry[key];
 if (!data) return;
 const popup = document.getElementById('floatingHoverPopup');
 if (popupPinnedKey === key && popup && popup.style.display === 'flex') {
  unpinAndHidePopup();
  return;
 }
 const shade=document.getElementById('cp-item-shade');
 shade.hidden=!data.meta?.centerName;
 popupPinnedKey = key;
 document.getElementById('popupTitleText').textContent = data.title;
 document.getElementById('popupBodyContent').innerHTML = data.tableHtml;
 popup.style.display = 'flex';
 positionHoverPopup(evt);
 if(!shade.hidden)popup.querySelector('.popup-close-hint').focus({preventScroll:true});
 }
 function positionHoverPopup(evt) {
 const popup = document.getElementById('floatingHoverPopup');
 if (!popup) return;
 popup.style.left = '50%';
 popup.style.top = '50%';
 popup.style.transform = 'translate(-50%, -50%)';
 }
 function unpinAndHidePopup() {
 popupPinnedKey = null;
 const popup = document.getElementById('floatingHoverPopup');
 if (popup) popup.style.display = 'none';
 document.getElementById('cp-item-shade').hidden=true;
 }
 function sanitizeExcelFileName(raw) {
 return String(raw || '팝업상세내역')
  .replace(/^[📦🚚📐📅📆📊🏆🔍✨\s]+/g, '')
  .replace(/\s*\([^)]*\)\s*$/g, '')
  .replace(/[\\/?*\[\]:<>"|]+/g, '_')
  .replace(/\s+/g, '_')
  .replace(/_+/g, '_')
  .replace(/^_|_$/g, '')
  .slice(0, 60) || '팝업상세내역';
 }
 async function exportCurrentPopupToExcel(customKey = null) {
 const key = customKey || popupPinnedKey;
 if (!key || !popupDataRegistry[key]) {
  showToast('⚠️ 다운로드할 팝업 데이터가 없습니다.');
  return;
 }
 const data = popupDataRegistry[key];
 const meta = data.meta || {};
 if (meta.centerName) {
  exportSingleCenterItemsToExcel(meta.centerName);
  return;
 }
 const wb = XLSX.utils.book_new();
 const todayStr = formatLocalTodayYmd();
 const baseFileName = meta.fileName || `쿠팡_${sanitizeExcelFileName(data.title)}_${todayStr}.xlsx`;
 if (Array.isArray(meta.sheets) && meta.sheets.length > 0) {
  meta.sheets.forEach((sh, idx) => {
  if (!sh || !Array.isArray(sh.rows) || sh.rows.length === 0) return;
  const ws = XLSX.utils.json_to_sheet(sh.rows);
  if (sh.cols) ws['!cols'] = sh.cols;
  const safeShName = String(sh.name || `시트${idx + 1}`).replace(/[\\/?*\[\]:]/g, '').slice(0, 31) || `시트${idx + 1}`;
  XLSX.utils.book_append_sheet(wb, ws, safeShName);
  });
  if (wb.SheetNames.length > 0) {
  await saveWorkbookFile(wb, baseFileName, `📥 [${sanitizeExcelFileName(data.title)}] 엑셀 저장 완료!`);
  return;
  }
 }
 const popupBody = document.getElementById('popupBodyContent');
 let tableEl = (popupPinnedKey === key && popupBody) ? popupBody.querySelector('table.popup-table') : null;
 if (!tableEl) {
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = data.tableHtml || '';
  tableEl = tempDiv.querySelector('table.popup-table');
 }
 if (!tableEl) {
  showToast('⚠️ 팝업 내 표 데이터를 찾을 수 없습니다.');
  return;
 }
 const headers = [];
 tableEl.querySelectorAll('thead th').forEach((th, idx) => {
  const hText = String(th.textContent || '').trim() || `컬럼${idx + 1}`;
  if (hText !== '관리') headers.push({ idx, name: hText });
 });
 const rows = [];
 tableEl.querySelectorAll('tbody tr').forEach(tr => {
  const tds = tr.querySelectorAll('td');
  if (!tds || tds.length === 0) return;
  const rowObj = {};
  headers.forEach(h => {
  const td = tds[h.idx];
  if (!td) {
   rowObj[h.name] = '';
   return;
  }
  const inp = td.querySelector('input, select, textarea');
  let rawVal = '';
  if (inp) { rawVal = String(inp.value || '').trim(); } else {
   rawVal = String(td.innerText || td.textContent || '').replace(/\s+/g, ' ').trim();
  }
  const numMatch = rawVal.match(/^-?[\d,]+(\.\d+)?(개|박스|원)?$/);
  if (numMatch && h.name !== '발주번호' && h.name !== 'SKU ID' && h.name !== '품목코드' && h.name !== 'No. (구분)') {
   const numClean = Number(rawVal.replace(/[개박스원,]/g, ''));
   rowObj[h.name] = isNaN(numClean) ? rawVal : numClean;
  } else {
   rowObj[h.name] = rawVal;
  }
  });
  rows.push(rowObj);
 });
 const ws = XLSX.utils.json_to_sheet(rows);
 ws['!cols'] = headers.map(h => ({
  wch: h.name.includes('상품명') || h.name.includes('품명') || h.name.includes('잔여') ? 34 : (h.name.includes('비고') || h.name.includes('센터') ? 20 : 14)
 }));
 const sheetName = sanitizeExcelFileName(meta.sheetName || data.title).slice(0, 31) || '상세내역';
 XLSX.utils.book_append_sheet(wb, ws, sheetName);
 await saveWorkbookFile(wb, baseFileName, `📥 [${sanitizeExcelFileName(data.title)}] 엑셀 저장 완료!`);
 }
 document.addEventListener('mousedown', function(e) {
 const popup = document.getElementById('floatingHoverPopup');
 if (!popup || popup.style.display !== 'flex') return;
 if (popup.contains(e.target)) return;
 if (e.target.closest && (e.target.closest('.hover-pop-cell') || e.target.closest('.pop-trigger-wrap') || e.target.closest('.modal-backdrop'))) { return; }
 unpinAndHidePopup();
 });
 document.addEventListener('keydown', function(e) {
 if (e.key === 'Escape') {
  const confirmEl = document.getElementById('confirmModal');
  if (confirmEl && confirmEl.style.display === 'flex') { closeConfirmModal(false); return; }
  const logEl = document.getElementById('logisticsInfoModal');
  if (logEl && logEl.style.display === 'flex') { closeLogisticsInfoModal(); return; }
  const verEl = document.getElementById('versionNotesModal');
  if (verEl && verEl.style.display === 'flex') { closeVersionNotesModal(); return; }
  const popup = document.getElementById('floatingHoverPopup');
  if (popup && popup.style.display === 'flex') { unpinAndHidePopup(); }
 }
 });
 let latestCenterTotals = {};
 let latestVentaPurchaseList = [];








 function resolveItemComponentsForExcel(skuId, prodName) {
 const mItem = findMasterItem(skuId === '-' ? '' : skuId, prodName);
 const comps = getAllSkuComponents(mItem, prodName);
 if (!comps || comps.length === 0) {
  return [{
   itemCode: '-',
   internalName: '-',
   hasStock: true,
   slotIgnored: Boolean(mItem && mItem.noStockManage),
   ratio: inferDefaultRatio(prodName || '', '', null)
  }];
 }
 return comps.map(c => {
  const slotIgnored = Boolean((mItem && mItem.noStockManage) || c.noStockManage);
  // v5.6: 재고 유무, 고정 여부, 관리 여부와 상관없이 모든 제품의 발주번호가 항상 취합·출력되도록 hasStock = true 고정
  return {
  itemCode: c.itemCode || '-',
  internalName: c.internalName || (c.invItem ? c.invItem.itemName : '') || '-',
  hasStock: true,
  slotIgnored,
  ratio: c.ratio || { mult: 1, div: 1 }
  };
 });
 }
 function calcComponentStockDeductQty(orderQty, comp) {
 const q = Number(orderQty || 0);
 if (q <= 0 || !comp || comp.slotIgnored) return 0;
 const mult = Math.max(1, Number((comp.ratio && comp.ratio.mult) || 1));
 const div = Math.max(1, Number((comp.ratio && comp.ratio.div) || 1));
 return Math.ceil(((q * mult) / div) - 1e-9);
 }
 function calcProductStockDeductQty(skuId, prodName, orderQty) {
 const q = Number(orderQty || 0);
 if (q <= 0) return 0;
 const comps = resolveItemComponentsForExcel(skuId, prodName);
 let totalDeduct = 0;
 comps.forEach(comp => {
  totalDeduct += calcComponentStockDeductQty(q, comp);
 });
 return totalDeduct;
 }
 