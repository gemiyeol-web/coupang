function selectInventoryView(view) {
 const table = document.getElementById('masterTable');
 const tabs = document.querySelector('.inv-views');
 const button = tabs.children[view];
 const prev = tabs.querySelector('[aria-pressed=true]');
 const from = prev.getBoundingClientRect(), to = button.getBoundingClientRect();
 table.dataset.view = view;
 for (const el of tabs.children) el.setAttribute('aria-pressed', el === button);
 table.parentElement.scrollLeft = 0;
 if (prev !== button && to.width && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const dx = from.left - to.left + (from.width - to.width)/2;
  button.animate([
   {transform:'translateX('+dx+'px) scaleX('+from.width/to.width+')'},
   {transform:'translateX('+dx*.36+'px) scale(1.24,.91)',offset:.38},
   {transform:'translateX('+(-Math.sign(dx)*3)+'px) scale(.96,1.04)',offset:.78},
   {transform:'none'}
  ], {duration:360,easing:'cubic-bezier(.22,.72,.36,1)',pseudoElement:'::before'});
 }
}
function setInventoryView(button, view) {
 const table = document.getElementById('masterTable');
 const changed = (table.dataset.view === '4') !== (view === 4);
 selectInventoryView(view);
 if (changed) {
  highlightedMasterSku = null;
  document.getElementById('masterFilterMode').value = 'ALL';
  window.__zMasterPage = 1;
  table.parentElement.scrollTop = 0;
  renderMasterTable();
 }
}
function renderMasterTable() {
 if (!document.getElementById("masterTab")?.classList.contains("active")) return;
 syncSearchClearButtonsVisibility();
 const q = (document.getElementById('masterSearchInput') ? document.getElementById('masterSearchInput').value : "").trim().toLowerCase();
 const filterMode = document.getElementById('masterFilterMode') ? document.getElementById('masterFilterMode').value : 'ALL';
 const tbody = document.querySelector('#masterTable tbody');
 if (!tbody) return;
 clearTimeout(window.__zMasterSearchTimer);
 deskRows.clear(tbody);
 const missingOnly = tbody.closest('table').dataset.view === '4';
 let missingCount = 0;
 let validSkuItemCount = 0;
 let linkedCount = 0;
 let bundleCount = 0;
 let blockedRuleCount = 0;
 let ignoredCount = 0;
 let activeOrderCount = 0;
 let shortageCount = 0;
 let ventaNeedCount = 0;
 const rowsToRender = [];
 masterItems.forEach((item, idx) => {
  if (!hasValidSkuId(item.skuId)) return;
  validSkuItemCount++;
  normalizeMasterBundleData(item);
  const isIgnored = Boolean(item.noStockManage);
  const components = getAllSkuComponents(item, item.name);
  const isBundle = components.length >= 2;
  if (isBundle) bundleCount++;
  normalizeMasterBlockedCenters(item);
  const blockedStr = getEffectiveBlockedCentersStr(item, item.name, components[0].itemCode);
  const blockedList = parseBlockedCentersList(blockedStr);
  if (blockedList.length > 0) blockedRuleCount++;
  const prodRemark = getProductRemark(item.name, item.skuId);
  const compEval = components.map(comp => {
  const slotIgnored = Boolean(comp.noStockManage);
  const inv = comp.invItem;
  const resolvedCode = comp.itemCode;
  const codeUpper = resolvedCode.toUpperCase();
  const hasInv = Boolean(!slotIgnored && inv);
  const avail = inv ? getEffectiveAvailStock(inv) : 0;
  const ventaAvail = inv ? getEffectiveVentaStock(inv) : 0;
  const deductGroup = (!slotIgnored && !isCurrentOrderStockSettled && codeUpper) ? currentOrderDeductionByCode[codeUpper] : null;
  const reqCeil = deductGroup ? (deductGroup.reqQtyCeil || 0) : 0;
  const remain = avail - reqCeil;
  const ventaNeededQty = (hasInv && reqCeil > 0 && remain < 0) ? Math.min(ventaAvail, Math.abs(remain)) : 0;
  const finalShortQty = (hasInv && reqCeil > 0 && (avail + ventaAvail) < reqCeil) ? (reqCeil - (avail + ventaAvail)) : 0;
  const needsVentaPurchase = Boolean(!slotIgnored && hasInv && reqCeil > 0 && remain < 0 && finalShortQty === 0);
  const isShortage = Boolean(!slotIgnored && hasInv && reqCeil > 0 && finalShortQty > 0);
  return {
   ...comp,
   slotIgnored,
   hasInv,
   avail,
   ventaAvail,
   reqCeil,
   remain,
   ventaNeededQty,
   finalShortQty,
   needsVentaPurchase,
   isShortage
  };
  });
  const hasInvAny = compEval.some(c => c.hasInv);
  const reqCeilAny = Math.max(0, ...compEval.map(c => c.reqCeil));
  const isShortage = compEval.some(c => c.isShortage);
  const needsVentaAny = compEval.some(c => c.needsVentaPurchase);
  const anyZeroStock = compEval.some(c => c.hasInv && c.avail <= 0 && c.ventaAvail <= 0);
  if (isIgnored) { ignoredCount++; } else {
  if (hasInvAny) linkedCount++;
  if (reqCeilAny > 0) activeOrderCount++;
  if (needsVentaAny) ventaNeedCount++;
  if (isShortage) shortageCount++;
  }
  const missing = compEval.some(c => !c.slotIgnored && !c.hasInv);
  if (missing) missingCount++;
  if (missing !== missingOnly) return;
  if (filterMode === 'SHORTAGE' && !isShortage) return;
  if (filterMode === 'VENTA_PURCHASE' && !needsVentaAny) return;
  if (filterMode === 'ACTIVE' && reqCeilAny <= 0) return;
  if (filterMode === 'BUNDLE' && !isBundle) return;
  if (filterMode === 'BLOCKED_RULE' && blockedList.length === 0) return;
  if (filterMode === 'MANAGED' && isIgnored) return;
  if (filterMode === 'IGNORED' && !isIgnored) return;
  if (filterMode === 'ZERO_STOCK' && (isIgnored || !anyZeroStock)) return;
  if (q) {
  const compHay = compEval.map(c => `${c.itemCode} ${c.internalName} ${c.invItem ? c.invItem.itemName : ''}`).join(' ');
  const hay = `${item.skuId || ''} ${item.name || ''} ${item.barcode || ''} ${blockedStr} ${prodRemark} ${compHay}`.toLowerCase();
  if (!hay.includes(q)) return;
  }
  rowsToRender.push({
  item,
  idx,
  isIgnored,
  isBundle,
  blockedStr,
  blockedList,
  prodRemark,
  compEval,
  isShortage,
  needsVentaAny
  });
 });
 document.querySelector('.inv-views').children[4].textContent = '미등록 '+missingCount;
 const bannerEl = document.getElementById('masterSummaryBanner');
 if (bannerEl) {
  bannerEl.innerHTML = `<span>전체 <b>${validSkuItemCount}</b></span><span>출고 대상 <b>${activeOrderCount}</b></span><span>벤타 매입 <b>${ventaNeedCount}</b></span><span>재고 부족 <b>${shortageCount}</b></span>`;
  bannerEl.title = `재고 연동 ${linkedCount}종 · 세트 ${bundleCount}종 · 출고 제한 ${blockedRuleCount}종 · 관리 제외 ${ignoredCount}종`;
 }
 if (validSkuItemCount === 0) {
  tbody.innerHTML = `
  <tr>
   <td colspan="16" style="text-align:center; padding:36px 20px; color:var(--muted);">
   <div class="cp-empty"><div style="font-size:14px; font-weight:700; color:var(--text); margin-bottom:8px;">등록된 납품 품목이 없습니다.</div>
   <div style="font-size:12.5px; margin-bottom:14px;">SKU ID가 포함된 품목 리스트를 업로드해 주세요.</div>
   <div style="display:inline-flex; gap:8px; flex-wrap:wrap; justify-content:center;">
    <button type="button" class="btn-primary btn-sm" onclick="document.getElementById('fileMasterTabInput').click()">납품품목 엑셀 업로드</button>
   </div>
   </div></td>
  </tr>
  `;
  if (typeof window.renderMasterPagerUI === "function") window.renderMasterPagerUI(0, 1, 1, 0, 0); return;
 }
 if (rowsToRender.length === 0) {
  tbody.innerHTML = `
  <tr>
   <td colspan="16" style="text-align:center; padding:28px; color:var(--muted);">
   ${missingOnly && !missingCount ? '미등록 품목이 없습니다.' : '조건에 맞는 품목이 없습니다.'}
   <div style="margin-top:8px;">
    <button data-desk-reset="filter" title="검색어·필터 초기화" type="button" class="btn-outline btn-sm" onclick="clearMasterSearchFilter()">필터 초기화</button>
   </div>
   </td>
  </tr>
  `;
  if (typeof window.renderMasterPagerUI === "function") window.renderMasterPagerUI(0, 1, 1, 0, 0); return;
 }
 /* __Z_MASTER_PAGINATED__ */
  const __ps = Number(window.__zMasterPageSize || 50);
  const __totalRows = rowsToRender.length;
  if (highlightedMasterSku) {
    const __hiIdx = rowsToRender.findIndex(r => String(r.item.skuId || "").trim() === String(highlightedMasterSku).trim());
    if (__hiIdx >= 0) window.__zMasterPage = Math.floor(__hiIdx / __ps) + 1;
  }
  const __totalPages = Math.max(1, Math.ceil(__totalRows / __ps));
  const __curPage = Math.min(Math.max(1, Number(window.__zMasterPage || 1)), __totalPages);
  window.__zMasterPage = __curPage;
  const __startIdx = (__curPage - 1) * __ps;
  const __endIdx = Math.min(__totalRows, __startIdx + __ps);
  const __pageRows = rowsToRender.slice(__startIdx, __endIdx);
  deskRows.render(tbody,__pageRows,row => {

  const { item, idx, isIgnored, isBundle, blockedStr, blockedList, prodRemark, compEval, isShortage, needsVentaAny } = row;
  const getTagClass = (slotNum) => slotNum === 1 ? 'primary' : (slotNum === 2 ? 'secondary' : 'tertiary');
  function stockBadge(c) {
   let tone = 'muted', label = '미등록';
   if (c.hasInv) {
    tone = 'green';
    if (c.isShortage) { tone='red'; label='부족 '+formatNum(c.finalShortQty)+'개'; }
    else if (c.needsVentaPurchase) { tone='warn'; label='벤타 매입 '+formatNum(c.ventaNeededQty)+'개'; }
    else if (c.reqCeil > 0) {
     if (c.remain <= 5) tone='warn';
     label=(c.remain <= 5 ? '임박' : '자체 출고')+' · 잔여 '+formatNum(c.remain)+'개';
    } else if (c.avail <= 0) {
     tone=c.ventaAvail>0?'warn':'red';
     label=c.ventaAvail>0?'벤타 보유':'품절';
    } else label='여유';
   }
   return `<span class="inv-state" style="--tone:var(--cp-${tone})" title="이번 발주 차감 ${formatNum(c.reqCeil)}개">${label}</span>`;
  }
  const bSlots = (Array.isArray(item.blockedCenterSlots) && item.blockedCenterSlots.length > 0)
  ? item.blockedCenterSlots
  : (blockedList.length > 0 ? [...blockedList] : ['']);
  const hasMultiBlocked = bSlots.length > 1;
  const blockedSlotsHtml = bSlots.map((bVal, bIdx) => {
  if (bIdx === 0) {
   return `
   <div class="bundle-row">
    ${hasMultiBlocked ? `<span class="bundle-tag danger">1</span>` : ''}
    <input type="text" class="blocked-center-input" placeholder="센터입력" value="${escapeHtml(bVal)}"
    title="출고하면 안 되는 물류센터명을 입력하세요"
    onchange="updateBlockedCenterSlot(${idx}, 0, this.value.trim())" />
    <button type="button" class="btn-blocked-add" onclick="addBlockedCenterSlot(${idx})" title="출고불가 센터 입력란을 추가합니다">+센터추가</button>
   </div>
   `;
  } else {
   return `
   <div class="bundle-row">
    <span class="bundle-tag danger">${bIdx + 1}</span>
    <input type="text" class="blocked-center-input" placeholder="센터입력" value="${escapeHtml(bVal)}"
    title="${bIdx + 1}번째 출고불가 물류센터명을 입력하세요"
    onchange="updateBlockedCenterSlot(${idx}, ${bIdx}, this.value.trim())" />
    <button type="button" class="btn-bundle-remove" onclick="removeBlockedCenterSlot(${idx}, ${bIdx})" title="${bIdx + 1}번째 출고불가 센터 삭제">✕</button>
   </div>
   `;
  }
  }).join('');
  const blockedCellHtml = `
  <div class="bundle-stack">
   ${blockedSlotsHtml}
  </div>
  `;
  const jsSafeItemName = jsArg(item.name);
  const jsSafeItemSku = jsArg(item.skuId);
  const remarkCellHtml = `
  <input type="text" class="inline-input-remark" placeholder="비고 입력..." value="${escapeHtml(prodRemark)}"
   title="제품별 비고를 입력하면 품목별 박스 내역 팝업의 비고 란과 실시간 연동됩니다"
   onchange="updateProductRemarkFromList(${jsSafeItemName}, ${jsSafeItemSku}, this.value, ${idx})" />
  `;
  const codeRowsHtml = compEval.map(c => {
  const tagCls = getTagClass(c.slotNum);
  if (c.isPrimary) {
   return `
   <div class="bundle-row">
    ${isBundle ? `<span class="bundle-tag ${tagCls}">1</span>` : ''}
    <input type="text" class="inline-input-code" list="inventoryCodeDatalist" placeholder="${isIgnored ? '코드입력시 켜짐' : '품목코드 입력'}" value="${escapeHtml(c.itemCode)}"
    onchange="updateMasterField(${idx}, 'itemCode', this.value.trim())" />
    <button type="button" class="btn-bundle-add" onclick="addBundleComponent(${idx})" title="클릭할 때마다 2번째, 3번째, 4번째... 세트 구성 품목코드를 계속 추가합니다" aria-label="세트 추가">＋</button>
   </div>
   `;
  } else {
   return `
   <div class="bundle-row">
    <span class="bundle-tag ${tagCls}">${c.slotNum}</span>
    <input type="text" class="inline-input-code" list="inventoryCodeDatalist" placeholder="품목코드 ${c.slotNum} (세트)" value="${escapeHtml(c.itemCode)}"
    onchange="updateBundleExtraField(${idx}, ${c.extraIdx}, 'itemCode', this.value.trim())" />
    <button type="button" class="btn-bundle-remove" onclick="removeBundleComponent(${idx}, ${c.extraIdx})" title="${c.slotNum}번째 세트 품목코드 삭제">✕</button>
   </div>
   `;
  }
  }).join('');
  const codeCellHtml = `<div class="bundle-stack">${codeRowsHtml}</div>`;
  const nameRowsHtml = compEval.map(c => {
  const tagCls = getTagClass(c.slotNum);
  if (c.isPrimary) {
   return `
   <div class="bundle-row">
    ${isBundle ? `<span class="bundle-tag ${tagCls}">1</span>` : ''}
    <input type="text" class="inline-input-subname" placeholder="품명 입력" value="${escapeHtml(c.internalName)}"
    onchange="updateMasterField(${idx}, 'internalName', this.value.trim())" />
   </div>
   `;
  } else {
   return `
   <div class="bundle-row">
    <span class="bundle-tag ${tagCls}">${c.slotNum}</span>
    <input type="text" class="inline-input-subname" placeholder="품명 ${c.slotNum} 입력" value="${escapeHtml(c.internalName)}"
    onchange="updateBundleExtraField(${idx}, ${c.extraIdx}, 'internalName', this.value.trim())" />
   </div>
   `;
  }
  }).join('');
  const nameCellHtml = `<div class="bundle-stack">${nameRowsHtml}</div>`;
  const ratioRowsHtml = compEval.map(c => {
  const tagCls = getTagClass(c.slotNum);
  const multChangeCall = c.isPrimary
   ? `updateMasterField(${idx}, 'stockMult', Number(this.value))`
   : `updateBundleExtraField(${idx}, ${c.extraIdx}, 'stockMult', Number(this.value))`;
  const divChangeCall = c.isPrimary
   ? `updateMasterField(${idx}, 'stockDiv', Number(this.value))`
   : `updateBundleExtraField(${idx}, ${c.extraIdx}, 'stockDiv', Number(this.value))`;
  return `
   <div class="ratio-wrap" title="품목코드${c.slotNum}: 쿠팡 발주수량 × 세트배수(×) ÷ 재고포장단위(÷)">
   ${isBundle ? `<span class="bundle-tag ${tagCls}">${c.slotNum}</span>` : ''}
   <span>×</span>
   <input type="number" class="ratio-input" min="1" value="${c.ratio.mult}" onchange="${multChangeCall}" />
   <span>÷</span>
   <input type="number" class="ratio-input" min="1" value="${c.ratio.div}" onchange="${divChangeCall}" />
   <select class="preset-select" onchange="applyRatioPreset(${idx}, this.value, ${c.slotNum}); this.value='';">
    <option value="">프리셋</option>
    <option value="1_1">1:1 기본</option>
    <option value="2_1">×2 세트</option>
    <option value="3_1">×3 세트</option>
    <option value="1_3">÷3 포장</option>
    <option value="1_6">÷6 포장</option>
    <option value="6_3">×6÷3</option>
   </select>
   </div>
  `;
  }).join('');
  const ratioCellHtml = `<div class="bundle-stack">${ratioRowsHtml}</div>`;
  const availRowsHtml = compEval.map(c => {
  const colorStyle = c.slotNum === 1 ? 'var(--primary)' : (c.slotNum === 2 ? 'var(--purple)' : '#b45309');
  const isLocked = isComponentStockLocked(item, c.slotNum, c.itemCode);
  const lockBtnHtml = `
   <button type="button" class="btn-lock-toggle ${isLocked ? 'locked' : ''}"
   onclick="toggleStockLock(${idx}, ${c.slotNum})"
   title="${isLocked ? '🔒 재고 고정(잠김): 엑셀 업로드 시 기초재고가 덮어써지지 않고 유지됩니다. (클릭 시 연동)' : '🔓 엑셀 연동 중: 재고 엑셀 업로드 시 수량이 자동 갱신됩니다. (클릭 시 고정)'}">
   ${isLocked ? '고정' : '연동'}
   </button>
  `;
  const inp = c.slotIgnored
   ? `<input type="number" class="inline-input" style="width:68px; font-weight:700; color:var(--muted); background:#f8fafc; border-style:dashed;" value="" placeholder="입력시 켜짐"
    onchange="updateMasterStock(${idx}, this.value, ${c.slotNum})" />`
   : `<input type="number" class="inline-input" style="width:65px; font-weight:700; color:${colorStyle};" value="${c.hasInv ? c.avail : ''}" placeholder="미등록"
    title="품목코드${c.slotNum} 잘넷 가용재고 직접 수정"
    onchange="updateMasterStock(${idx}, this.value, ${c.slotNum})" />`;
  return `<div class="bundle-row">${inp}${lockBtnHtml}</div>`;
  }).join('');
  const ventaRows = compEval.map(c => `<div class="bundle-row inv-venta">${c.hasInv ? formatNum(c.ventaAvail) : '—'}</div>`).join('');
  const availCellHtml = `<div class="bundle-stack" style="align-items:flex-end;">${availRowsHtml}</div>`;
  const badgesHtml = compEval.map(c => {
  return `<div class="bundle-row">
   ${c.slotIgnored ? '<span class="inv-state">관리 제외</span>' : stockBadge(c)}
   <button type="button" class="btn-stock-toggle" onclick="toggleStockManage(${idx}, ${c.slotNum})" title="품목 ${c.slotNum} 재고 관리 전환">${c.slotIgnored ? '관리 켜기' : '관리 제외'}</button>
  </div>`;
  }).join('');
  const judgeCellHtml = `<div class="bundle-stack">${badgesHtml}</div>`;
  const marginInfo = calcUnitMarginInfo(item.cost, item.price);
  const marginCellHtml = `<span class="${marginInfo.badgeClass}" title="${escapeHtml(marginInfo.tooltip)}">${escapeHtml(marginInfo.label)}</span>`;
  const tr = document.createElement('tr');
  const rowClasses = [];
  if (isShortage) rowClasses.push('row-shortage');
  else if (isIgnored) rowClasses.push('row-stock-ignored');
  if (highlightedMasterSku && String(item.skuId).trim() === String(highlightedMasterSku).trim()) { rowClasses.push('row-highlight-target'); }
  if (rowClasses.length > 0) tr.className = rowClasses.join(' ');
  tr.setAttribute('data-sku-id', String(item.skuId || '').trim());
  tr.innerHTML = `
  <td class="sticky-prod-col">
   <input type="text" class="inline-input-text" value="${escapeHtml(item.name)}" title="${escapeHtml(item.name)}"
   onchange="updateMasterField(${idx}, 'name', this.value)" />
   <div class="inv-sku">SKU ${escapeHtml(item.skuId)}${isBundle ? ' · '+compEval.length+'종 세트' : ''}</div>
  </td>
  <td class="inv-code">${codeCellHtml}</td>
  <td class="inv-stock num">${availCellHtml}</td>
  <td class="inv-stock num"><div class="bundle-stack">${ventaRows}</div></td>
  <td class="inv-stock">${judgeCellHtml}</td>
  <td class="num inv-price">${marginCellHtml}</td>

  <td class="num inv-price">
   <input type="number" class="inline-input" min="0" value="${item.cost || 0}"
   onchange="updateMasterField(${idx}, 'cost', Number(this.value))" />
  </td>
  <td class="num inv-price">
   <input type="number" class="inline-input" min="0" value="${item.price || 0}"
   onchange="updateMasterField(${idx}, 'price', Number(this.value))" />
  </td>
  <td class="num inv-price">
   <input type="number" class="inline-input" min="0" value="${item.salePrice || 0}"
   oninput="syncMasterSalePriceSilently(${idx}, this.value)"
   onchange="updateMasterField(${idx}, 'salePrice', Number(this.value))" />
  </td>

  <td class="inv-config">${escapeHtml(item.barcode || '-')}</td>
  <td class="inv-config">${nameCellHtml}</td>
  <td class="inv-config">${ratioCellHtml}</td>
  <td class="num inv-config">
   <input type="number" class="inline-input" style="width:65px;" min="1" value="${item.boxQty || 1}"
   onchange="updateMasterField(${idx}, 'boxQty', Number(this.value))" />
  </td>
  <td class="inv-config">${remarkCellHtml}</td>
  <td class="inv-config">${blockedCellHtml}</td>
  <td class="inv-config">
   <button class="btn-danger" onclick="deleteMasterItem(${idx})">삭제</button>
  </td>
  `;
  return tr;
 },55);
 if (highlightedMasterSku) {
  const i=__pageRows.findIndex(r=>String(r.item.skuId).trim()===String(highlightedMasterSku).trim());
  if(i>=0)deskRows.at(tbody,i);
 }
 if (typeof window.renderMasterPagerUI === "function") window.renderMasterPagerUI(__totalRows, __curPage, __totalPages, __startIdx, __endIdx);
 }
 