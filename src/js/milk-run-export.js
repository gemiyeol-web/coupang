// One delivery day per sheet. A manual center total belongs to the whole conversion.
function milkRunDays(records, totals) {
 const days = [];
 for (const record of records) {
  const groups = [];
  for (const [center, stat] of Object.entries(totals)) {
   if (!(stat.qtySum > 0)) continue;
   let items = stat.items.filter(i => i.qty > 0);
   let boxes = stat.boxesCeilSum;
   const manual = Boolean(stat.hasManualBoxOverride);
   if (records.length > 1) {
    items = [];
    for (const sku of record.itemsSummary) {
     const qty = sku.byCenter[center];
     if (qty > 0) items.push({name:sku.name, qty, boxesCeil:Math.ceil(qty / sku.boxQty)});
    }
    if (!items.length) continue;
    const dayQty = items.reduce((sum,i) => sum + i.qty, 0);
    if (manual && dayQty !== stat.qtySum) {
     throw new Error(center + '의 수정 박스 수가 여러 납품일에 걸쳐 있습니다. 납품일별로 불러오거나 박스 수를 자동으로 되돌려 주세요.');
    }
    if (!manual) boxes = items.reduce((sum,i) => sum + i.boxesCeil, 0);
   }
   if (!items.length || classifyCenterShipping(center, boxes, stat.boxesExactSum, manual).type !== '밀크런') continue;
   // Put full milk-run loads before mixed small cartons. Preserve input order on ties.
   items.sort((a,b) => Number(b.boxesCeil >= 10) - Number(a.boxesCeil >= 10));
   const peak = items.reduce((max,i) => Math.max(max,i.boxesCeil), 0);
   groups.push({center, items, boxes, manual, peak});
  }
  if (groups.length) days.push({date:record.date, groups:groups.sort((a,b) => b.peak - a.peak)});
 }
 return days;
}

function milkRunSheet({date, groups}) {
 const [,month,day] = date.split('-').map(Number);
 const rows = [[month+'월'+day+'일','물류명','SKU','제품명','납품수량','박스수','총 박스수','높이','파렛트 수']];
 const merges = [], ends = new Set([0]), totals = [];
 const mergedCols = [0,1,6,7,8];
 for (const [index,group] of groups.entries()) {
  const {center, items, boxes, manual} = group;
  const first = rows.length;
  const last = first + items.length - 1;
  ends.add(last);
  if (first < last) {
   for (const c of mergedCols) merges.push({s:{r:first,c},e:{r:last,c}});
  }
  if (!manual) totals.push([first,last]);
  items.forEach(({name,qty,boxesCeil},i) => {
   rows.push(i ? ['','',i+1,name,qty,boxesCeil,'','',''] :
    [index+1,center,1,name,qty,boxesCeil,boxes,'1700미만','']);
  });
 }
 const footer = rows.length;
 rows.push(['RC 재고보충센터로 납품시 1SKU-1파렛트 단위를 준수하여 납품']);
 merges.push({s:{r:footer,c:0},e:{r:footer,c:8}});
 const ws = XLSX.utils.aoa_to_sheet(rows);
 ws['!merges'] = merges;
 ws['!cols'] = [10,8,5.5,51,10,10,10.5,10,10.5].map(width => ({width}));
 ws['!rows'] = rows.map(row => {
  const length = Array.from(row[3] || '').reduce((n,ch) => n + (ch.charCodeAt(0)>255 ? 2 : 1),0);
  return {hpt:17*Math.max(1,Math.ceil(length/55))};
 });
 for (const [first,last] of totals) ws['G'+(first+1)].f = 'SUM(F'+(first+1)+':F'+(last+1)+')';
 const edge = style => ({style,color:{rgb:'000000'}});
 const thin = edge('thin'), thick = edge('medium');
 const red = {rgb:'FF0000'};
 const font = {name:'맑은 고딕',sz:10,color:{rgb:'0F2037'}};
 for (let r=0; r<footer; r++) {
  const top = !r || ends.has(r-1);
  const bottom = ends.has(r);
  for (let c=0; c<9; c++) {
   const merged = mergedCols.includes(c);
   const horizontal = !r || c===1 || c===7 ? 'center' : c===3 ? 'left' : 'right';
   const style = {
    font:r ? font : {...font,bold:true,color:c ? font.color : red},
    alignment:{horizontal,vertical:'center',indent:horizontal==='center'?0:1,wrapText:c===3},
    border:{
     left:c===0 ? thick : thin,right:c===8 ? thick : thin,
     top:top ? thick : merged ? undefined : thin,
     bottom:bottom ? thick : merged ? undefined : thin
    }
   };
   style.fill = {patternType:'solid',fgColor:{rgb:!r && c ? 'DDEBF7' : 'FFFFFF'}};
   setWorksheetCellStyle(ws,r,c,style);
  }
 }
 setWorksheetCellStyle(ws,footer,0,{fill:{patternType:'solid',fgColor:{rgb:'FFFFFF'}},font:{...font,color:red},alignment:{vertical:'center',horizontal:'left'}});
 return ws;
}

async function exportMilkRunExcel() {
 try {
  const days = historyPreviewRecord ? milkRunDays([historyPreviewRecord.rec],historyPreviewRecord.totals || {}) : milkRunDays(currentRunDateRecords, latestCenterTotals || {});
  if (!days.length) return showToast('현재 납품 내역에 밀크런 센터가 없습니다.');
  const wb = XLSX.utils.book_new();
  for (const day of days) XLSX.utils.book_append_sheet(wb, milkRunSheet(day), day.date);
  const range = days.length===1 ? days[0].date : days[0].date+'_'+days[days.length-1].date;
  await saveWorkbookFile(wb, '쿠팡_밀크런_납품내역_'+range+'.xlsx', '밀크런 납품 내역 저장 완료 · 엑셀에서 파렛트 수를 입력해 주세요.');
 } catch (err) {
  showToast(err.message || '밀크런 엑셀을 저장하지 못했습니다.');
 }
}
