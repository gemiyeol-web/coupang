
(function(){
  window.__zMasterPage = 1;
  window.__zMasterPageSize = Number(window.localStorage.getItem("coupang_master_page_size_v1") || 50);
  if (![30, 50, 100, 99999].includes(window.__zMasterPageSize)) window.__zMasterPageSize = 50;
  window.__zMasterSearchTimer = null;
  window.setMasterPage = function(p) {
    window.__zMasterPage = Math.max(1, Number(p) || 1);
    if (typeof renderMasterTable === "function") renderMasterTable();
    const wrap = document.querySelector("#masterTab .table-wrap");
    if (wrap) wrap.scrollTop = 0;
  };
  window.setMasterPageSize = function(sz) {
    const n = Number(sz) || 50;
    window.__zMasterPageSize = n;
    window.__zMasterPage = 1;
    try { window.localStorage.setItem("coupang_master_page_size_v1", String(n)); } catch (_) {}
    if (typeof renderMasterTable === "function") renderMasterTable();
  };
  window.renderMasterPagerUI = function(totalRows, curPage, totalPages, startIdx, endIdx) {
    const tbl = document.getElementById("masterTable");
    if (!tbl) return;
    const card = tbl.closest(".table-card") || tbl.parentElement;
    if (!card) return;
    let bar = document.getElementById("masterTablePagerBar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "masterTablePagerBar";
      bar.className = "z-master-pager";
      card.appendChild(bar);
    }
    if (totalRows <= 0) { bar.style.display = "none"; return; }
    bar.style.display = "flex";
    const ps = window.__zMasterPageSize;
    const showFrom = startIdx + 1;
    const showTo = Math.min(totalRows, endIdx);
    bar.innerHTML = `
      <div class="z-master-pager-group">
        <span>표시: <b>${showFrom}~${showTo}</b> / 총 <b>${totalRows}</b>종</span>
        <select class="z-pager-select" onchange="setMasterPageSize(this.value)" title="페이지당 표시 행 수 (50개 권장 · 빠름)">
          <option value="30" ${ps===30?"selected":""}>30개씩</option>
          <option value="50" ${ps===50?"selected":""}>50개씩 (권장)</option>
          <option value="100" ${ps===100?"selected":""}>100개씩</option>
          <option value="99999" ${ps===99999?"selected":""}>전체 보기 (${totalRows})</option>
        </select>
      </div>
      <div class="z-master-pager-group">
        <button type="button" class="z-pager-btn" ${curPage<=1?"disabled":""} onclick="setMasterPage(1)">«</button>
        <button type="button" class="z-pager-btn" ${curPage<=1?"disabled":""} onclick="setMasterPage(${curPage-1})">‹ 이전</button>
        <span style="padding:0 6px; font-weight:700;">${curPage} / ${totalPages}</span>
        <button type="button" class="z-pager-btn" ${curPage>=totalPages?"disabled":""} onclick="setMasterPage(${curPage+1})">다음 ›</button>
        <button type="button" class="z-pager-btn" ${curPage>=totalPages?"disabled":""} onclick="setMasterPage(${totalPages})">»</button>
      </div>`;
  };
  const origSearch = window.onMasterSearchInput;
  if (typeof origSearch === "function") {
    window.onMasterSearchInput = function() {
      highlightedMasterSku = null;
      window.__zMasterPage = 1;
      if (typeof syncSearchClearButtonsVisibility === "function") syncSearchClearButtonsVisibility();
      clearTimeout(window.__zMasterSearchTimer);
      window.__zMasterSearchTimer = setTimeout(() => {
        if (typeof renderMasterTable === "function") renderMasterTable();
      }, 160);
    };
  }
  const filterEl = document.getElementById("masterFilterMode");
  if (filterEl) {
    filterEl.addEventListener("change", () => { window.__zMasterPage = 1; }, true);
  }
})();
