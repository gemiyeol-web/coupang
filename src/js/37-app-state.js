
(()=>{
const by=id=>document.getElementById(id),box=by('sheetPaste'),area=by('spText'),info=by('spInfo'),apply=by('spApply'),cancel=by('spCancel');
let kind,plan,busy=false;
function check(ok,msg){if(!ok)throw new Error(msg)}
function readTable(input){
 const rows=[];let row=[],field='',quoted=false;
 const text=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 for(let i=0;i<=text.length;i++){
  const c=text[i]??'\n';
  if(quoted){
   if(c!=='"')field+=c;
   else if(text[i+1]==='"'){field+='"';i++}
   else quoted=false;
  }else if(c==='"'&&!field)quoted=true;
  else if(c==='\t'||c==='\n'){
   row.push(field.trim());field='';
   if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
  }else field+=c;
 }
 check(!quoted,'셀의 따옴표가 닫히지 않았습니다. 표 전체를 다시 복사해 주세요.');
 check(rows.length>1&&rows.some(r=>r.length>1),'열 제목과 데이터 행을 포함해 엑셀에서 두 열 이상 복사해 주세요.');
 return rows;
}
const clean=v=>String(v??'').replace(/\s/g,'');
function number(v,label,optional=false){
 let s=clean(v).replace(/[₩원]/g,'').replace(/^\((.*)\)$/,'-$1');
 if(s==='-'||(!s&&optional))return 0;
 check(/^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(s),label+' 값을 숫자로 확인해 주세요.');
 const n=Number(s.replace(/,/g,''));check(Number.isFinite(n),label+' 값이 너무 큽니다.');return n;
}





function validDay(s){const d=new Date(s+'T00:00:00Z');return !isNaN(+d)&&d.toISOString().slice(0,10)===s}
window.sheetNumber=(v,label)=>{if(!/^[-+]?(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:[.][0-9]+)?$/.test(String(v).trim())&&v!=="-")throw Error(label+" 값을 숫자로 확인해 주세요.");return number(v,label)};window.sheetValidDay=validDay;
const makeSheet=rows=>XLSX.utils.aoa_to_sheet(rows);
function sharePaste(matrix,kind){
 const inventory=kind==='inventory'||kind==='stock';
 const id='fileInventoryTabInput';
 const wb=XLSX.utils.book_new();
 const name=inventory?('재고'):'납품출고처리현황';
 XLSX.utils.book_append_sheet(wb,makeSheet(matrix),name);
 const arrayBuffer=XLSX.write(wb,{type:'array',bookType:'xlsx',compression:true});
 const size=arrayBuffer.byteLength;
 if(size>35*1024*1024)throw Error('공용 엑셀은 35MB까지 지원합니다.');
 window.parent.postMessage({type:'ZALNET_EXCEL_FILE_CAPTURED',appId:'coupang',
  fileName:(inventory?'재고':'납품출고')+'_붙여넣기.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',size,arrayBuffer,extraFileCount:0,
  descriptor:{inputKey:'id:'+id,id,inputLabel:inventory?'재고 표 붙여넣기':'출고 표 붙여넣기',name:'',explicitSlot:''}
 },'*',[arrayBuffer]);
}
function prepare(kind,rows){

 const h=rows.slice(0,8).findIndex(row=>row.some(v=>/^(품목코드|코드|상품코드)$/.test(clean(v))));
 check(h>=0,'품목코드 열을 포함해 주세요.');
 rows=rows.slice(h);
 const header=rows[0].map(clean);
 const multi=header.includes('벤타코리아')&&header.includes('잘넷');
 if(multi){
  check(header.includes('품목코드')&&header.indexOf('벤타코리아')<header.indexOf('잘넷')&&rows.slice(1,6).some(r=>r.filter(v=>clean(v)==='새상품').length>=2),'벤타코리아와 잘넷의 새상품 열을 포함해 병합 머리글 전체를 복사해 주세요.');
 }else{
  const c=header.findIndex(x=>['재고','현재가용재고','현재고','잘넷재고','잘넷새상품','재고수량','잘넷'].includes(x));
  check(c>=0,'재고 또는 잘넷 재고 열이 필요합니다.');
  rows[0][c]='재고';
  const v=header.findIndex(x=>['벤타','벤타코리아재고'].includes(x));if(v>=0)rows[0][v]='벤타재고';
 }
 const wb={SheetNames:['재고'],Sheets:{재고:makeSheet(rows)}};
 const result=parseInventorySheet(wb,'재고 표 붙여넣기',true);
 check(result,'마스터에 등록된 품목코드와 일치하는 행이 없습니다.');
 return {shared:rows,summary:result,commit:()=>parseInventorySheet(wb,'재고 표 붙여넣기')};
}
const config={"inventory":["창고 재고","품목코드와 재고 열을 복사하세요. 벤타코리아·잘넷 통합표는 새상품까지 머리글을 모두 포함하세요."]};
function reset(){
 plan=null;apply.textContent='표 확인';info.dataset.error='false';info.textContent='표를 확인한 뒤 반영할 수 있습니다.';
}
window.openSheetPaste=key=>{
 kind=key;const [title,hint]=config[key];
 by('spTitle').textContent=title+' · 엑셀 표 붙여넣기';by('spHint').textContent=hint;
 reset();area.value='';box.showModal();area.focus();
};
area.oninput=reset;
cancel.onclick=()=>box.close();
box.oncancel=e=>{if(busy)e.preventDefault()};
box.onclose=()=>{area.value='';plan=null};
box.addEventListener('keydown',e=>e.stopPropagation());
apply.onclick=async()=>{
 if(busy)return;
 try{
  if(!plan){
   plan=prepare(kind,readTable(area.value));
   info.dataset.error='false';info.textContent=plan.summary;apply.textContent='반영하기';return;
  }
  busy=apply.disabled=cancel.disabled=area.readOnly=true;
  const done=plan;
  await done.commit();box.close();
  if(done.shared&&window.parent!==window&&window.__ZALNET_INITIAL_THEME__){
   try{sharePaste(done.shared,kind)}catch(e){showToast('이 앱에는 반영했지만 공용 엑셀 전송 실패 · '+e.message,'warning')}
  }
 }catch(e){reset();info.dataset.error='true';info.textContent=e.message||'표를 처리하지 못했습니다.'}
 finally{busy=apply.disabled=cancel.disabled=area.readOnly=false}
};
})();
