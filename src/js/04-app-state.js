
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
 let masterStockColsCollapsed = false;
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
 function showToast(message,type){
 const raw=String(message??'').trim()
 if(!raw||!document.body)return
 const kind=({danger:'error',error:'error',warn:'warning',warning:'warning',success:'success'})[type]||
 (/^(❌|🚫)|실패|오류|하지 못했/.test(raw)?'error':/^⚠|없습니다|해 주세요|해주세요/.test(raw)?'warning':/^✅|완료|되었습니다|했습니다|복사됨/.test(raw)?'success':'info')
 const msg=raw.replace(/^(?:✅|❌|⚠|ℹ|🚫|✔|📋|📂|💾|🎉|⏳|🔄|📥|📤|📝|📁|❗)\uFE0F?\s*/u,'')||raw
 let host=document.getElementById('zd-notices')
 if(!host?.shadowRoot){
  host?.remove()
  host=document.createElement('div')
  host.id='zd-notices'
  const root=host.attachShadow({mode:'open'})
  root.innerHTML=`<style>
   :host{all:initial!important;position:fixed!important;inset:auto 0 var(--notice-bottom,20px)!important;margin:auto!important;width:min(460px,calc(100vw - 32px))!important;height:auto!important;overflow:visible!important;pointer-events:none!important;z-index:2147483647!important;display:grid!important;gap:8px!important;justify-items:center!important;font:600 14px/1.5 Pretendard,"Malgun Gothic",sans-serif!important}
   .note{display:flex;align-items:center;gap:10px;box-sizing:border-box;max-width:100%;min-width:0;padding:11px 18px 11px 12px;border-radius:23px;background:linear-gradient(145deg,#fffffff2,#eff7ffce);border:1px solid #ffffffef;box-shadow:inset 0 1px 1px #fff9,0 6px 22px #122b5326,0 1px 4px #162f5715;backdrop-filter:blur(22px) saturate(155%);color:#172941;--tone:#245fcc;animation:appear .23s cubic-bezier(.2,.8,.25,1) both}
   .success{--tone:#07805d}.warning{--tone:#aa5900}.error{--tone:#c82d49}
   :host([data-night]) .note{background:linear-gradient(145deg,#273b55ef,#111e32df);border-color:#dceaff45;box-shadow:inset 0 1px 1px #fff2,0 6px 24px #0004;color:#f5faff;--tone:#8ebaff}
   :host([data-night]) .success{--tone:#63e3b4}:host([data-night]) .warning{--tone:#ffcd76}:host([data-night]) .error{--tone:#ff95a6}
   svg{flex:none;width:18px;height:18px;padding:4px;color:var(--tone);background:color-mix(in srgb,currentColor 12%,transparent);border-radius:50%}
   span{min-width:0;overflow-wrap:anywhere;word-break:keep-all;white-space:pre-line;max-height:22vh;overflow:auto;pointer-events:auto;user-select:text}
   .out{animation:appear .16s ease-in reverse both}
   @keyframes appear{from{opacity:0;transform:translateY(8px) scale(.97)}to{opacity:1;transform:none}}
   @media(prefers-reduced-motion:reduce){.note{animation:none}}
  </style>`
  document.body.append(host)
  const place=()=>{
   const html=document.documentElement,bar=document.getElementById('zalnet-utility-footer')
   const h=bar?.offsetHeight?Math.max(0,innerHeight-bar.getBoundingClientRect().top):parseFloat(getComputedStyle(html).paddingBottom)||0
   host.style.setProperty('--notice-bottom',h+20+'px')
   host.toggleAttribute('data-night',!!document.querySelector('html:is(.theme-dark,.dark,.zalnet-dark,[data-theme="dark"]),body:is(.theme-dark,.dark,.zalnet-dark,[data-theme="dark"])'))
  }
  const ro=new ResizeObserver(place),mo=new MutationObserver(place)
  ro.observe(document.documentElement)
  const footer=document.getElementById('zalnet-utility-footer')
  if(footer)ro.observe(footer)
  for(const el of [document.documentElement,document.body])mo.observe(el,{attributes:true,attributeFilter:['class','data-theme']})
  window.addEventListener('resize',place)
  host.dispose=()=>{ro.disconnect();mo.disconnect();window.removeEventListener('resize',place);host.remove()}
  place()
 }
 const root=host.shadowRoot
 if(host.showPopover){
  host.popover='manual'
  if(host.matches(':popover-open'))host.hidePopover()
  host.showPopover()
 }
 const note=document.createElement('div')
 note.className='note '+kind
 note.setAttribute('role',kind==='error'?'alert':'status')
 const path={success:'M5 12l5 5L20 7',warning:'M12 7v6m0 4v.1',info:'M12 11v6m0-10v.1',error:'M7 7l10 10M7 17 17 7'}[kind]
 note.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg><span></span>`
 note.lastChild.textContent=msg
 for(const old of root.querySelectorAll('.note'))if(old.textContent===msg)old.remove()
 root.append(note)
 while(root.childElementCount>4||root.childElementCount>2&&host.offsetHeight>innerHeight*.55)root.children[1].remove()
 let timer
 const start=()=>{timer=setTimeout(()=>{
   note.classList.add('out')
   setTimeout(()=>{note.remove();if(!root.querySelector('.note'))host.dispose()},170)
 },Math.min(12000,Math.max(kind==='error'?5000:3200,msg.length*75)))}
 note.onmouseenter=()=>clearTimeout(timer)
 note.onmouseleave=start
 start()
}

 let confirmResolver = null;
 