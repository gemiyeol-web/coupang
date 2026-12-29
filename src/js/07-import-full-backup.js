function importFullBackup(e) {
 const file = e.target.files && e.target.files[0];
 if (!file) return;
 const reader = new FileReader();
 reader.onload = function(evt) {
  try {
  const rawText = String(evt.target.result || '').trim();
  let parsed = null;
  if (file.name.toLowerCase().endsWith('.html') || file.name.toLowerCase().endsWith('.htm') || rawText.startsWith('<!DOCTYPE') || rawText.startsWith('<html')) {
   const match = rawText.match(/<script[^>]*id=["']embeddedStateData["'][^>]*>([\s\S]*?)<\/script>/i);
   if (match && match[1]) { parsed = JSON.parse(match[1]); } else {
   showToast('⚠️ 선택한 HTML 파일에서 저장된 데이터 영역을 찾을 수 없습니다.');
   e.target.value = '';
   return;
   }
  } else {
   parsed = JSON.parse(rawText);
  }
   if (!parsed || (!Array.isArray(parsed.masterItems) && !Array.isArray(parsed.inventoryItems) && !Array.isArray(parsed.dateLedgerRecords) && !Array.isArray(parsed.logisticsInfoRecords))) {
    showToast('⚠️ 복원 파일에 인식 가능한 마스터·재고·실적 데이터가 없습니다.');
    e.target.value = '';
    return;
   }
   const masterCount = Array.isArray(parsed.masterItems) ? parsed.masterItems.length : 0;
   const inventoryCount = Array.isArray(parsed.inventoryItems) ? parsed.inventoryItems.length : 0;
   const ledgerCount = Array.isArray(parsed.dateLedgerRecords) ? parsed.dateLedgerRecords.length : 0;
   const logisticsCount = Array.isArray(parsed.logisticsInfoRecords) ? parsed.logisticsInfoRecords.length : 0;
   const sessionCount = parsed.currentSession && Array.isArray(parsed.currentSession.uploadedListRows) ? parsed.currentSession.uploadedListRows.length : 0;
   const preview = `파일: ${file.name}\n복원 예정: 상품 ${masterCount}종 · 재고 ${inventoryCount}종 · 실적 ${ledgerCount}일 · 물류정보 ${logisticsCount}곳 · 작업 행 ${sessionCount}개\n\n파일에 포함된 상품·재고·실적 데이터는 현재 값을 덮어씁니다. 발주 이력은 기존 데이터와 병합됩니다. 진행할까요?`;
   showConfirmModal('백업 복원 미리보기', preview, () => applyRestoredState(parsed, '백업 파일'));
  } catch (err) {
  showToast('⚠️ 백업/HTML 파일을 읽는 중 오류가 발생했습니다.');
  }
  e.target.value = '';
 };
 reader.readAsText(file, 'utf-8');
 }
 function initMasterItems() {
  const todayStr = formatLocalTodayYmd();
 document.getElementById('defaultDateInput').value = todayStr;
 document.getElementById('manualDateInput').value = todayStr;
 referenceLastModifiedDate = safeGetStorage('jalnet_coupang_ref_date_v51') || todayStr;
 syncHeaderRefDateUI();
 let embeddedState = null;
 const embeddedEl = document.getElementById('embeddedStateData');
 if (embeddedEl && embeddedEl.textContent) {
  try {
  const parsed = JSON.parse(embeddedEl.textContent);
  if (parsed && (
   (Array.isArray(parsed.masterItems) && parsed.masterItems.length > 0) ||
   (Array.isArray(parsed.dateLedgerRecords) && parsed.dateLedgerRecords.length > 0) ||
   (Array.isArray(parsed.logisticsInfoRecords) && parsed.logisticsInfoRecords.length > 0) ||
   (parsed.currentSession && Array.isArray(parsed.currentSession.uploadedListRows) && parsed.currentSession.uploadedListRows.length > 0)
  )) {
   embeddedState = parsed;
  }
  } catch (e) {
  embeddedState = null;
  }
 }
 const localUpdatedTs = Number(safeGetStorage('jalnet_coupang_last_updated_ts') || 0);
 const savedMasterStr = safeGetStorage('jalnet_coupang_master_v3');
 const savedDatesStr = safeGetStorage('jalnet_coupang_date_records_v1');
 const savedLogisticsStr = safeGetStorage('jalnet_coupang_logistics_info_v1');
 if (savedLogisticsStr) { try { const data = JSON.parse(savedLogisticsStr); logisticsInfoRecords = Array.isArray(data) ? data.map(normalizeLogisticsInfoRecord).filter(x => x['점포']) : []; } catch (e) { logisticsInfoRecords = []; } }
 if (!safeGetStorage('jalnet_coupang_builtin_inv_cleared_v51')) {
  safeSetStorage('jalnet_coupang_inventory_v1', '[]');
  safeSetStorage('jalnet_coupang_builtin_inv_cleared_v51', '1');
 }
 const savedInvStr = safeGetStorage('jalnet_coupang_inventory_v1');
 const savedRemarksStr = safeGetStorage('jalnet_coupang_center_remarks_v5');
 const savedProdRemarksStr = safeGetStorage('jalnet_coupang_product_remarks_v5');
 const savedBoxOverridesStr = safeGetStorage('jalnet_coupang_center_box_overrides_v52');
 if (savedBoxOverridesStr) {
  try {
  const parsedBoxOvr = JSON.parse(savedBoxOverridesStr);
  if (parsedBoxOvr && typeof parsedBoxOvr === 'object') centerActualBoxOverrides = parsedBoxOvr;
  } catch (e) {}
 }
 const savedPoHistStr = safeGetStorage('jalnet_coupang_po_history_v51');
 if (savedPoHistStr) {
  try {
  const parsedPoHist = JSON.parse(savedPoHistStr);
  if (parsedPoHist && typeof parsedPoHist === 'object') poHistoryByDate = parsedPoHist;
  } catch (e) {}
 }
 if (savedRemarksStr) {
  try {
  const parsedRem = JSON.parse(savedRemarksStr);
  if (parsedRem && typeof parsedRem === 'object') centerItemRemarks = parsedRem;
  } catch (e) {}
 }
 if (savedProdRemarksStr) {
  try {
  const parsedPRem = JSON.parse(savedProdRemarksStr);
  if (parsedPRem && typeof parsedPRem === 'object') productRemarks = parsedPRem;
  } catch (e) {}
 }
 if (savedInvStr !== null) {
  try {
  const parsedInv = JSON.parse(savedInvStr);
  inventoryItems = Array.isArray(parsedInv)
   ? parsedInv
   : [];
  } catch (e) {
  inventoryItems = [];
  }
 } else {
  inventoryItems = [];
 }
 let hasLocalData = logisticsInfoRecords.length > 0;
 if (savedMasterStr) {
  try {
  const arr = JSON.parse(savedMasterStr);
  if (Array.isArray(arr) && arr.length > 0) hasLocalData = true;
  } catch (e) {}
 }
 if (savedDatesStr) {
  try {
  const arr = JSON.parse(savedDatesStr);
  if (Array.isArray(arr) && arr.length > 0) hasLocalData = true;
  } catch (e) {}
 }
 if (embeddedState && (!hasLocalData || (Number(embeddedState.savedAt || 0) >= localUpdatedTs))) {
  applyRestoredState(embeddedState, 'HTML 내장 데이터');
  return;
 }
 if (savedMasterStr) {
  try {
  const rawMaster = JSON.parse(savedMasterStr);
  masterItems = Array.isArray(rawMaster) ? rawMaster.filter(m => m && hasValidSkuId(m.skuId)) : [];
  safeSetStorage('jalnet_coupang_master_v3', JSON.stringify(masterItems));
  } catch (e) {
  masterItems = [];
  }
 } else {
  masterItems = [];
 }
 if (savedDatesStr) {
  try {
  const rawList = JSON.parse(savedDatesStr);
  dateLedgerRecords = Array.isArray(rawList) ? rawList.map(normalizeDateRecord) : [];
  safeSetStorage('jalnet_coupang_date_records_v1', JSON.stringify(dateLedgerRecords));
  } catch (e) {
  dateLedgerRecords = [];
  }
 }
 updateMasterBadge();
 updateInventoryBadge();
 renderInventoryDatalist();
 updateDateFilterDropdowns();
 updateLogisticsInfoCountBadge();
 }
 function saveMasterItems() {
 safeSetStorage('jalnet_coupang_master_v3', JSON.stringify(masterItems));
 markLocalStateUpdated();
 updateMasterBadge();
 }
 function saveDateLedger() {
 deliveryDialog.markChanged();
 safeSetStorage('jalnet_coupang_date_records_v1', JSON.stringify(dateLedgerRecords));
 markLocalStateUpdated();
 updateDateFilterDropdowns();
 renderAllDateTables();
 }
 function updateMasterBadge() {
 const el = document.getElementById('masterCountBadge');
 if (el) el.textContent = masterItems.length;
 }
 
const LOGISTICS_INFO_FIELDS = ['점포','점포명(고객명)','전화번호1','전화번호2','우편번호','주소','E-mail','비고'];
function normalizeLogisticsInfoRecord(raw) {
 const source = raw && typeof raw === 'object' ? raw : {};
 const out = {}; LOGISTICS_INFO_FIELDS.forEach(k => out[k] = String(source[k] == null ? '' : source[k]).trim()); return out;
}
function normalizeLogisticsStoreKey(v) { return String(v || '').normalize('NFKC').trim().replace(/\s+/g, '').toUpperCase(); }
function findLogisticsInfoByCenter(n) { const k = normalizeLogisticsStoreKey(n); return logisticsInfoRecords.find(x => normalizeLogisticsStoreKey(x['점포']) === k) || null; }
function updateLogisticsInfoCountBadge() { const el=document.getElementById('logisticsInfoCountBadge'); if(el) el.textContent=logisticsInfoRecords.length; }
function saveLogisticsInfoRecords() { logisticsInfoRecords=logisticsInfoRecords.map(normalizeLogisticsInfoRecord).filter(x=>x['점포']); safeSetStorage('jalnet_coupang_logistics_info_v1',JSON.stringify(logisticsInfoRecords)); markLocalStateUpdated(); updateLogisticsInfoCountBadge(); }
function renderLogisticsInfoTable() {
 const tb=document.getElementById('logisticsInfoTableBody'); if(!tb)return; updateLogisticsInfoCountBadge();
 if (!document.getElementById('logisticsInfoTab')?.classList.contains('active')) return;
 if(!logisticsInfoRecords.length){tb.innerHTML='<tr><td colspan="10" style="text-align:center;color:#64748b;padding:24px">등록된 물류정보가 없습니다. 위에서 직접 추가하거나 엑셀로 업로드하세요.</td></tr>';return;}
 tb.innerHTML=logisticsInfoRecords.map((r,i)=>'<tr>'+LOGISTICS_INFO_FIELDS.slice(0,7).map(f=>'<td><input data-logistics-index="'+i+'" data-logistics-field="'+f+'" value="'+escapeHtml(r[f])+'" aria-label="'+f+'"></td>').join('')+'<td></td><td><input data-logistics-index="'+i+'" data-logistics-field="비고" value="'+escapeHtml(r['비고'])+'" aria-label="비고"></td><td><button class="btn-danger" onclick="deleteLogisticsInfoRecord('+i+')">삭제</button></td></tr>').join('');
}
function handleLogisticsInfoTableChange(e) {
 const el=e.target.closest('input[data-logistics-index]'); if(!el)return; const i=Number(el.dataset.logisticsIndex),f=el.dataset.logisticsField,v=el.value.trim();
 if(!Number.isInteger(i)||!logisticsInfoRecords[i]||!LOGISTICS_INFO_FIELDS.includes(f))return;
 if(f==='점포'&&(!v||logisticsInfoRecords.some((x,j)=>j!==i&&normalizeLogisticsStoreKey(x['점포'])===normalizeLogisticsStoreKey(v)))){showToast('⚠️ 점포 값이 비어 있거나 중복됩니다.');renderLogisticsInfoTable();return;}
 logisticsInfoRecords[i][f]=v;saveLogisticsInfoRecords();
}
function openLogisticsInfoModal() { const m=document.getElementById("logisticsInfoModal"); if(m)m.style.display="flex"; const i=document.getElementById("logisticsNewStore"); if(i)i.focus(); }
function closeLogisticsInfoModal() { const m=document.getElementById("logisticsInfoModal"); if(m)m.style.display="none"; }
function addLogisticsInfoRecord() {
 const ids=['logisticsNewStore','logisticsNewCustomer','logisticsNewPhone1','logisticsNewPhone2','logisticsNewPostalCode','logisticsNewAddress','logisticsNewEmail','logisticsNewNote'],v=ids.map(id=>document.getElementById(id).value.trim());
 if(!v[0]){showToast('⚠️ 점포를 입력해 주세요.');return;}
 if(logisticsInfoRecords.some(x=>normalizeLogisticsStoreKey(x['점포'])===normalizeLogisticsStoreKey(v[0]))){showToast('⚠️ 같은 점포가 이미 등록되어 있습니다.');return;}
 const row={};LOGISTICS_INFO_FIELDS.forEach((f,i)=>row[f]=v[i]);logisticsInfoRecords.push(row);saveLogisticsInfoRecords();ids.forEach(id=>document.getElementById(id).value='');closeLogisticsInfoModal();renderLogisticsInfoTable();showToast('✅ 물류정보를 추가했습니다.');
}
function deleteLogisticsInfoRecord(i) { if(!logisticsInfoRecords[i])return;showConfirmModal('물류정보 삭제','['+logisticsInfoRecords[i]['점포']+'] 정보를 삭제하시겠습니까?',()=>{logisticsInfoRecords.splice(i,1);saveLogisticsInfoRecords();renderLogisticsInfoTable();showToast('🗑️ 물류정보를 삭제했습니다.');}); }
