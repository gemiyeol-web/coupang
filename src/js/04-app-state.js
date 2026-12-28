
 let masterItems = [];
 let inventoryItems = [];
 let logisticsInfoRecords = [];
 let currentOrderDeductionByCode = {};
 let isCurrentOrderStockSettled = false;
 let settledOrderSignatures = (() => {
  try {
   const parsed = JSON.parse(safeGetStorage('jalnet_coupang_settled_orders_v1') || '[]');
   if (Array.isArray(parsed)) return parsed.filter(x => typeof x === 'string');
  } catch (e) {}
  return [];
 })();
 let highlightedMasterSku = null;
   let lastDeductedSignature = null;
   let deductedOrderSignatures = (() => {
    try {
     const parsed = JSON.parse(safeGetStorage('jalnet_coupang_deduction_history_v1') || '[]');
     if (Array.isArray(parsed)) return parsed.filter(x => typeof x === 'string');
     if (typeof parsed === 'string' && parsed) return [parsed];
    } catch (e) {}
    const legacy = safeGetStorage('jalnet_coupang_last_deduction_signature_v1');
    return legacy ? [legacy] : [];
   })();
  let lastInventoryDeductionUndo = null;
 let templateWb = null;
 let listWb = null;
 let uploadedListRows = [];
 let uploadedListFileNames = [];
 let outputWb = null;
 let outputFilename = "납품자료_자동완성.xlsx";
 let centerItemRemarks = {};
 let productRemarks = {};
 let centerActualBoxOverrides = {};
 let poHistoryByDate = {};

 let referenceLastModifiedDate = '';
 let dateLedgerRecords = [];
 let currentRunDateRecords = [];
 let activeLoadedLedgerDate = null;
 const popupDataRegistry = {};
 let popupSeq = 0;
 let popupPinnedKey = null;
 function clearPopupRegistryByScope(scope) {
 Object.keys(popupDataRegistry).forEach(k => {
  if (k !== popupPinnedKey && popupDataRegistry[k] && popupDataRegistry[k].scope === scope) { delete popupDataRegistry[k]; }
 });
 }
 function calcRowFinancials(qty, costExVat, priceIncVat) {
 const q = Number(qty || 0);
 const cost = Number(costExVat || 0);
 const price = Number(priceIncVat || 0);
 const revVat = Math.round(q * price);
 const revSupply = Math.round(revVat / 1.1);
 const costSupply = Math.round(q * cost);
 const costVat = Math.round(costSupply * 1.1);
 const profitSupply = revSupply - costSupply;
 const profitVat = revVat - costVat;
 return {
  revSupply,
  revVat,
  costSupply,
  costVat,
  profitSupply,
  profitVat
 };
 }
 // v5.5 개당 마진 및 마진율 계산 함수 (VAT별도 공급가 통일 환산 기준)
 function calcUnitMarginInfo(costExVat, priceIncVat) {
 const cost = Math.round(Number(costExVat || 0));
 const price = Math.round(Number(priceIncVat || 0));
 if (price <= 0 && cost <= 0) {
  return {
   hasData: false,
   supplyPrice: 0,
   costSupply: 0,
   marginSupply: 0,
   marginRateNum: 0,
   marginRateStr: '0.0',
   marginVat: 0,
   badgeClass: 'badge-margin-none',
   label: '단가 미입력',
   tooltip: '입고가(VAT별도) 또는 납품가(VAT포함)가 아직 입력되지 않았습니다.'
  };
 }
 const supplyPrice = Math.round(price / 1.1);
 const marginSupply = supplyPrice - cost;
 const marginRateNum = supplyPrice > 0 ? ((marginSupply / supplyPrice) * 100) : 0;
 const marginRateStr = supplyPrice > 0 ? marginRateNum.toFixed(1) : '0.0';
 const costVat = Math.round(cost * 1.1);
 const marginVat = price - costVat;
 const sign = marginSupply > 0 ? '+' : '';
 const signVat = marginVat > 0 ? '+' : '';
 let badgeClass = 'badge-margin-mid';
 if (price <= 0 || marginSupply <= 0) {
  badgeClass = 'badge-margin-loss';
 } else if (marginRateNum >= 20) {
  badgeClass = 'badge-margin-good';
 } else if (marginRateNum >= 10) {
  badgeClass = 'badge-margin-mid';
 } else {
  badgeClass = 'badge-margin-low';
 }
 const label = `${sign}${formatNum(marginSupply)}원 (${marginRateStr}%)`;
 const tooltip = `공급가(VAT별도): ${formatNum(supplyPrice)}원 [납품가 ${formatNum(price)}원÷1.1] - 원가(VAT별도): ${formatNum(cost)}원 = 마진 ${sign}${formatNum(marginSupply)}원 (${marginRateStr}%) (VAT포함 환산 시 ${signVat}${formatNum(marginVat)}원)`;
 return {
  hasData: true,
  supplyPrice,
  costSupply: cost,
  marginSupply,
  marginRateNum: Number(marginRateStr),
  marginRateStr,
  marginVat,
  badgeClass,
  label,
  tooltip
 };
 }
 function getVatDisplayMode() {
 const el = document.getElementById('selVatDisplayMode');
 return el ? el.value : 'supply';
 }
 function onVatDisplayModeChange() {
 if (listWb || uploadedListRows.length > 0) processFiles({skipLedgerUpsert:true});
 else renderAllDateTables();
 }
 function syncManualVatInputs(changedType) {
 const supplyEl = document.getElementById('manualRevInput');
 const vatEl = document.getElementById('manualRevVatInput');
 if (!supplyEl || !vatEl) return;
 if (changedType === 'supply') {
  const supplyVal = Number(supplyEl.value || 0);
  vatEl.value = Math.round(supplyVal * 1.1);
 } else {
  const vatVal = Number(vatEl.value || 0);
  supplyEl.value = Math.round(vatVal / 1.1);
 }
 }
 function normalizeDateRecord(rec) {
 if (!rec || typeof rec !== 'object') return rec;
 if (rec.vatFixedVersion === 2 && rec.revenueVat !== undefined) { return rec; }
 const rawRevVat = rec.revenueVat !== undefined ? Number(rec.revenueVat) : Math.round(Number(rec.revenue || 0));
 const rawRevSupply = rec.revenueVat !== undefined ? Math.round(Number(rec.revenue || 0)) : Math.round(rawRevVat / 1.1);
 const rawCostSupply = rec.cost !== undefined
  ? Math.round(Number(rec.cost || 0))
  : Math.max(0, rawRevVat - Math.round(Number(rec.profit || 0)));
 const rawCostVat = Math.round(rawCostSupply * 1.1);
 const itemsSummary = Array.isArray(rec.itemsSummary)
  ? rec.itemsSummary.map(s => {
   if (s.revVat !== undefined) return s;
   const sRevVat = Math.round(Number(s.rev || 0));
   const sRevSupply = Math.round(sRevVat / 1.1);
   const sCostSupply = Math.max(0, sRevVat - Math.round(Number(s.profit || 0)));
   const sCostVat = Math.round(sCostSupply * 1.1);
   return {
   ...s,
   rev: sRevSupply,
   revVat: sRevVat,
   cost: sCostSupply,
   costVat: sCostVat,
   profit: sRevSupply - sCostSupply,
   profitVat: sRevVat - sCostVat
   };
  })
  : [];
 let finalRevSupply = rawRevSupply;
 let finalRevVat = rawRevVat;
 let finalCostSupply = rawCostSupply;
 let finalCostVat = rawCostVat;
 if (itemsSummary.length > 0 && rec.revenueVat === undefined) {
  finalRevSupply = itemsSummary.reduce((acc, i) => acc + i.rev, 0);
  finalRevVat = itemsSummary.reduce((acc, i) => acc + i.revVat, 0);
  finalCostSupply = itemsSummary.reduce((acc, i) => acc + (i.cost || 0), 0);
  finalCostVat = itemsSummary.reduce((acc, i) => acc + (i.costVat || 0), 0);
 }
 return {
  ...rec,
  vatFixedVersion: 2,
  revenue: finalRevSupply,
  revenueVat: finalRevVat,
  cost: finalCostSupply,
  costVat: finalCostVat,
  profit: finalRevSupply - finalCostSupply,
  profitVat: finalRevVat - finalCostVat,
  itemsSummary
 };
 }
 function toggleCollapsibleForm(formId, btnEl, openText, closeText) {
 const formEl = document.getElementById(formId);
 if (!formEl) return;
 const isOpen = formEl.classList.toggle('open');
 if (btnEl) { btnEl.textContent = isOpen ? closeText : openText; }
 }
 {{shared:toast.js}}

 let confirmResolver = null;
 