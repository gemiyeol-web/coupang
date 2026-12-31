// Regression: run functions from the generated entry point, with isolated data/DOM/storage.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('coupangdesk.html', 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)].map(m=>m[1]);
const script = scripts.find(s=>s.includes('function loadDateRecordToConverter(') && s.includes('function computeOrderRowsSignature('));
assert(script, 'Entry point contains both history and settlement implementations');
function slice(start, end){const i=script.indexOf(start);assert(i>=0,start);const j=script.indexOf(end,i+start.length);assert(j>i,end);return script.slice(i,j);}

// Exact source ranges that do not execute app initialization.
const parts = [
 slice('function saveSettledOrderSignatures()', 'function toggleCurrentOrderStockSettled('),
 slice('function normalizeDateRecord(rec)', 'function toggleCollapsibleForm('),
 slice('function normalizeDateString(rawVal, fallbackDate)', 'function setupDropzone('),
 slice('function escapeHtml(str)', 'function jsArg('),
 slice('function switchTab(tabId, btnEl)', 'function registerPopupData('),
 slice('var historyPreviewRecord = null;', 'function setWorksheetCellStyle(')
];
class Element {
  constructor(active=false) {
    const classes=new Set(active?['active']:[]);
    this.classList={add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)};
    this.hidden=false; this.value=''; this.innerHTML=''; this.style={};
  }
  replaceChildren(){this.innerHTML='';}
}
const ids=['converterTab','dateSummaryTab','masterTab','logisticsInfoTab','centerSalesTab','historyPreviewPanel','defaultDateInput','sheetNameInput','statusList','dropList'];
const els=Object.fromEntries(ids.map(id=>[id,new Element(id==='dateSummaryTab')]));els.historyPreviewPanel.hidden=true;els.defaultDateInput.value='2026-12-30';els.sheetNameInput.value='current';els.statusList.innerHTML='current.xlsx';
const tabs=ids.slice(0,5).map(x=>els[x]), buttons=tabs.map((_,i)=>new Element(i===1));
const old={ '발주번호':'PO-A','SKU 번호':'S1','SKU 이름':'item','물류센터':'C1','확정수량':9,'입고예정일':'2026-12-30' };
const current={...old,'발주번호':'PO-B'};
const liveWorkbook={type:'current'}, liveOutput={type:'output'}, overrides={C1:8}, deduction={C1:9}, records=[{date:'2026-12-30',vatFixedVersion:2,revenue:900,revenueVat:990,profit:400,profitVat:440,confirmedQty:9,mappedQty:9,totalBoxes:3,centerCount:1,itemsSummary:[{skuId:'S1',name:'item',qty:9,boxes:3,rev:900,revVat:990,profit:400,byCenter:{C1:9},poRowsByCenter:{C1:[{poNumber:'PO-A',qty:9,remark:'<old>'}]}}],centersSummary:[{center:'C1',qty:9,boxes:3}]}];
const writes=[], saves=[], calls=[];
const context=vm.createContext({
 document:{getElementById:id=>els[id],querySelectorAll:s=>s==='.tab-btn'?buttons:tabs},
 window:{scrollTo(){}}, formatNum:n=>String(Math.round(n||0)), formatLocalTodayYmd:()=> '2026-12-30',
 findMasterItem:()=>null, safeSetStorage:(key,val)=>writes.push([key,val]),
 renderAllDateTables:()=>calls.push('renderAllDateTables'),renderMasterTable:()=>calls.push('renderMasterTable'),renderLogisticsInfoTable:()=>calls.push('renderLogisticsInfoTable'),
 showToast:()=>{},unpinAndHidePopup:()=>{}, listWb:liveWorkbook,outputWb:liveOutput,
 uploadedListRows:[current],uploadedListFileNames:['current.xlsx'],centerActualBoxOverrides:overrides,
 currentOrderDeductionByCode:deduction,currentRunDateRecords:[{date:'2026-12-31'}],dateLedgerRecords:records,
 isCurrentOrderStockSettled:false,settledOrderSignatures:[],activeLoadedLedgerDate:null,
 XLSX:{utils:{book_new:()=>[],book_append_sheet:(wb,sh,n)=>wb.push({sh,n}),json_to_sheet:rows=>rows}},
 saveWorkbookFile:(wb,name)=>saves.push({wb,name}), old, current,
 // A historical click must not run conversion, write box overrides or backfill mutable records.
 processFiles:()=>{throw Error('history ran live processFiles')},saveCenterActualBoxOverrides:()=>{throw Error('history saved overrides')},backfillDateLedgerPoFromHistory:()=>{throw Error('history wrote ledger')},
});
vm.runInContext(parts.join('\n'),context);
const run=s=>vm.runInContext(s,context);
const before=JSON.stringify(context.dateLedgerRecords);
els.historyPreviewPanel.hidden=true;
run("loadDateRecordToConverter('2026-12-30')");
assert.equal(els.converterTab.classList.contains('active'),true);
assert.equal(els.converterTab.classList.contains('cp-history-preview'),true);
assert.equal(els.historyPreviewPanel.hidden,false);
assert.match(els.historyPreviewPanel.innerHTML,/PO-A/);
assert.match(els.historyPreviewPanel.innerHTML,/&lt;old&gt;/);
assert.doesNotMatch(els.historyPreviewPanel.innerHTML,/PO-B/);
assert.equal(context.listWb,liveWorkbook);
assert.equal(context.outputWb,liveOutput);
assert.equal(context.uploadedListRows[0],current);
assert.equal(context.centerActualBoxOverrides,overrides);
assert.equal(context.currentOrderDeductionByCode,deduction);
assert.equal(context.currentRunDateRecords[0].date,'2026-12-31');
assert.equal(els.sheetNameInput.value,'current');
assert.equal(els.statusList.innerHTML,'current.xlsx');
assert.equal(context.isCurrentOrderStockSettled,false);
assert.equal(context.activeLoadedLedgerDate,null);
assert.equal(JSON.stringify(context.dateLedgerRecords),before);
assert.equal(writes.length,0);
assert.equal(run('isOrderRowsSettled([current])'),false);
run("loadDateRecordToConverter('2026-12-30')");
assert.equal(writes.length,0);
run('exportHistoryPreview()');
assert.equal(saves.length,1);
assert.equal(saves[0].name,'쿠팡_2026-12-30_과거실적.xlsx');
assert.equal(saves[0].wb.length,4);
assert.equal(context.outputWb,liveOutput);
run('closeHistoryPreview()');
assert.equal(els.historyPreviewPanel.hidden,true);
assert.equal(els.converterTab.classList.contains('cp-history-preview'),false);
assert.equal(els.historyPreviewPanel.innerHTML,'');
run("loadDateRecordToConverter('2026-12-30'); switchTab('masterTab');");
assert.equal(els.masterTab.classList.contains('active'),true);
assert.equal(els.historyPreviewPanel.hidden,true);
run("switchTab('centerSalesTab'); switchTab('converterTab');");
assert.equal(els.historyPreviewPanel.hidden,false);
assert.match(els.historyPreviewPanel.innerHTML,/PO-A/);
assert.equal(context.outputWb,liveOutput);
run('closeHistoryPreview()');
assert.equal(els.historyPreviewPanel.hidden,true);
assert.equal(context.uploadedListRows[0],current);
assert.equal(writes.length,0);
assert.notEqual(run('computeOrderRowsSignature([old])'),run('computeOrderRowsSignature([current])'));
run('markOrderRowsSettled([old],true)');
assert.equal(run('isOrderRowsSettled([old])'),true);
assert.equal(run('isOrderRowsSettled([current])'),false);
run('markOrderRowsSettled([current],true)');
assert.equal(run('isOrderRowsSettled([current])'),true);
run('markOrderRowsSettled([old],false)');
assert.equal(run('isOrderRowsSettled([current])'),true);
assert.equal(run('isOrderRowsSettled([old])'),false);
run('settledOrderSignatures=[computeLegacyOrderRowsSignature([old])]');
assert.equal(run('hasLegacySettlementMatch([current])'),true);
assert.equal(run('isOrderRowsSettled([current])'),false);
assert.equal(run('computeOrderRowsSignature([old,current])'),run('computeOrderRowsSignature([current,old])'));
run("markOrderRowsSettled([{...current, '발주번호':''}], true)");
assert.equal(run("isOrderRowsSettled([{...current, '발주번호':''}])"),false);
assert.equal(run("computeOrderRowsSignature([old,{...current, '발주번호':'-'}])"),'');
console.log('PASS: historical open/return/navigation/export preserves active workbook, overrides, output and storage; PO-specific settlement and legacy ambiguity tested.');

// Editing an archived center is explicit and isolated from the current shipment.
context.markLocalStateUpdated=()=>{};
run("loadDateRecordToConverter('2026-12-30')");
run("historyPreviewRecord.totals={C1:{autoBoxesCeilSum:3}}");
const saveBoxes=value=>run("saveHistoryBoxes(historyPreviewRecord,'C1',"+value+")");
assert.equal(saveBoxes(11),true);
assert.equal(context.dateLedgerRecords[0].totalBoxes,11);
assert.equal(JSON.parse(writes.at(-1)[1])[0].centersSummary[0].actualBoxes,11);
assert.equal(run("historyPreviewRecord.boxes.C1"),11);
assert.equal(overrides.C1,8);
assert.equal(saveBoxes(null),true);
assert.equal(context.dateLedgerRecords[0].totalBoxes,3);
assert.equal(run("historyPreviewRecord.boxes.C1"),undefined);
context.safeSetStorage=()=>false;
assert.equal(saveBoxes(5),false);
assert.equal(context.dateLedgerRecords[0].totalBoxes,3);
assert.equal(context.outputWb,liveOutput);
assert.equal(context.centerActualBoxOverrides.C1,8);
console.log('PASS: archived center override, reset and failed write preserve live state.');

context.safeSetStorage=()=>true;
context.currentRunDateRecords=JSON.parse(JSON.stringify(context.dateLedgerRecords));
const po=context.currentRunDateRecords[0].itemsSummary[0].poRowsByCenter.C1[0];
po.poNumber='PO-B';
assert.equal(run("updateLiveLedgerBoxes('C1',5,3)"),false);
assert.equal(context.dateLedgerRecords[0].totalBoxes,3);
po.poNumber='PO-A';
assert.equal(run("updateLiveLedgerBoxes('C1',5,3)"),true);
assert.equal(context.dateLedgerRecords[0].totalBoxes,5);
assert.equal(context.dateLedgerRecords[0].itemsSummary[0].poRowsByCenter.C1[0].poNumber,'PO-A');
assert.equal(run("updateLiveLedgerBoxes('C1',null,3)"),true);
assert.equal(context.dateLedgerRecords[0].totalBoxes,3);
console.log('PASS: active box edit never replaces another PO on the same day.');
