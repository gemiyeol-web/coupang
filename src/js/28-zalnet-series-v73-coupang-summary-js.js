
(function() {
let lastDlName = '';
let lastDlAt = 0;
if (typeof HTMLAnchorElement !== 'undefined' && HTMLAnchorElement.prototype && !HTMLAnchorElement.prototype.click.__zalnetV73Guarded) {
const origClick = HTMLAnchorElement.prototype.click;
const guardedClick = function() {
if (this && this.hasAttribute && this.hasAttribute('download')) {
const now = Date.now();
const name = (this.getAttribute('download') || '').trim();
if (name && name === lastDlName && (now - lastDlAt) < 600) {
return;
}
lastDlName = name;
lastDlAt = now;
}
return origClick.apply(this, arguments);
};
guardedClick.__zalnetV73Guarded = true;
HTMLAnchorElement.prototype.click = guardedClick;
}
const expandedMonths = new Set();
let userTouchedAccordion = false;
let isEnhancing = false;
function findSummaryTable() {
const tables = document.querySelectorAll('table');
for (let i = 0; i < tables.length; i++) {
const tbl = tables[i];
const head = tbl.tHead ? (tbl.tHead.textContent || '') : (tbl.textContent || '').slice(0, 300);
if (/일자/.test(head) && /(?:발주건수|확정수량|예상\s*매출)/.test(head)) return tbl;
}
return null;
}
function findYearSelect(table) {
const scope = table.closest('.tab-content, section, main') || document;
const selects = scope.querySelectorAll('select');
for (let i = 0; i < selects.length; i++) {
const sel = selects[i];
const optText = Array.from(sel.options).map((o) => o.textContent || '').join(' ');
if (/20\d{2}년/.test(optText) && !/1월.*12월/.test(optText)) return sel;
}
return null;
}
function pad2(n) { return String(n).padStart(2, '0'); }
function classifyRow(tr) {
const txt = (tr.textContent || '').replace(/\s+/g, ' ').trim();
if (/전체\s*총계|Grand\s*Total/i.test(txt)) return { type: 'grand', tr };
if (/연도별\s*소계|연간\s*합계/.test(txt)) {
const ym = txt.match(/(20\d{2})\s*년/);
return { type: 'year', year: ym ? ym[1] : '0000', tr };
}
if (/월별\s*소계/.test(txt)) {
const m = txt.match(/(20\d{2})\s*년\s*(\d{1,2})\s*월/);
const y = m ? m[1] : '0000';
const mo = m ? pad2(m[2]) : '00';
return { type: 'month', year: y, ym: y + '-' + mo, tr };
}
const dm = txt.match(/(20\d{2})-(\d{2})-(\d{2})/);
if (dm) return { type: 'day', year: dm[1], ym: dm[1] + '-' + dm[2], date: dm[0], tr };
return { type: 'other', tr };
}
function updateChevron(tr, isOpen) {
let chev = tr.querySelector('.z-v73-chev');
if (!chev) {
const cell = tr.cells && tr.cells.length >= 3 ? tr.cells[2] : (tr.cells && tr.cells[0]);
if (cell) {
chev = document.createElement('span');
chev.className = 'z-v73-chev';
cell.insertBefore(chev, cell.firstChild);
}
}
if (chev) chev.textContent = isOpen ? '▾' : '▸';
}
function syncMonthVisibility(tbody) {
if (!tbody) return;
tbody.querySelectorAll('tr.z-v73-month-row').forEach((tr) => {
const ym = tr.getAttribute('data-z-ym');
updateChevron(tr, expandedMonths.has(ym));
});
tbody.querySelectorAll('tr.z-v73-day-row').forEach((tr) => {
const ym = tr.getAttribute('data-z-ym');
const hasMonthHeader = tr.getAttribute('data-z-has-month') === '1';
const shouldHide = hasMonthHeader && !expandedMonths.has(ym);
tr.classList.toggle('z-v73-row-hidden', shouldHide);
tr.style.display = shouldHide ? 'none' : '';
});
}
function bindTbodyDelegation(tbody) {
if (!tbody || tbody.dataset.zV73Delegated === '1') return;
tbody.dataset.zV73Delegated = '1';
tbody.addEventListener('click', function(e) {
const monthRow = e.target && e.target.closest ? e.target.closest('tr.z-v73-month-row') : null;
if (!monthRow || !tbody.contains(monthRow)) return;
const hitBtn = e.target.closest('button, a, input');
if (hitBtn) {
const bTxt = (hitBtn.textContent || '').trim();
if (/팝업|삭제|불러오기|상세/.test(bTxt)) return;
}
const ym = monthRow.getAttribute('data-z-ym');
if (!ym) return;
userTouchedAccordion = true;
if (expandedMonths.has(ym)) expandedMonths.delete(ym);
else expandedMonths.add(ym);
syncMonthVisibility(tbody);
});
}
function renderQuickBar(table, tbody) {
const scrollWrap = table.closest('.overflow-x-auto, .overflow-auto') || table.parentElement;
if (!scrollWrap || !scrollWrap.parentElement) return;
scrollWrap.classList.add('z-v73-table-scroll');
const oldBar = document.getElementById('z-v72-quick-bar');
if (oldBar) oldBar.remove();
let bar = document.getElementById('z-v73-quick-bar');
if (!bar) {
bar = document.createElement('div');
bar.id = 'z-v73-quick-bar';
scrollWrap.parentElement.insertBefore(bar, scrollWrap);
}
const yearSelect = findYearSelect(table);
bar.innerHTML = '';
const leftGroup = document.createElement('div');
leftGroup.className = 'z-v73-btn-group';
if (yearSelect) {
const opts = Array.from(yearSelect.options);
const allOpts = opts.filter((o) => !/20\d{2}/.test(o.textContent || ''));
const yearOpts = opts
.filter((o) => /20\d{2}/.test(o.textContent || ''))
.sort((a, b) => (b.textContent || '').localeCompare(a.textContent || ''));
[...allOpts, ...yearOpts].forEach((opt) => {
const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'z-v73-qbtn' + (yearSelect.value === opt.value ? ' is-active' : '');
btn.textContent = (opt.textContent || '').trim() || '전체';
btn.addEventListener('click', () => {
yearSelect.value = opt.value;
userTouchedAccordion = false;
yearSelect.dispatchEvent(new Event('change', { bubbles: true }));
});
leftGroup.appendChild(btn);
});
}
const rightGroup = document.createElement('div');
rightGroup.className = 'z-v73-btn-group';
const btnExpandAll = document.createElement('button');
btnExpandAll.type = 'button';
btnExpandAll.className = 'z-v73-qbtn';
btnExpandAll.textContent = '▾ 모두 펼치기';
btnExpandAll.addEventListener('click', () => {
userTouchedAccordion = true;
tbody.querySelectorAll('tr.z-v73-month-row').forEach((tr) => {
const ym = tr.getAttribute('data-z-ym');
if (ym) expandedMonths.add(ym);
});
syncMonthVisibility(tbody);
});
const btnCollapseAll = document.createElement('button');
btnCollapseAll.type = 'button';
btnCollapseAll.className = 'z-v73-qbtn';
btnCollapseAll.textContent = '▸ 모두 접기';
btnCollapseAll.addEventListener('click', () => {
userTouchedAccordion = true;
expandedMonths.clear();
syncMonthVisibility(tbody);
});
rightGroup.appendChild(btnExpandAll);
rightGroup.appendChild(btnCollapseAll);
bar.appendChild(leftGroup);
bar.appendChild(rightGroup);
}
function enhanceSummaryTable() {
if (isEnhancing) return;
const table = findSummaryTable();
if (!table || !table.tBodies || !table.tBodies[0]) return;
const tbody = table.tBodies[0];
isEnhancing = true;
try {
const rawRows = Array.from(tbody.querySelectorAll(':scope > tr'));
if (rawRows.length === 0) return;
const parsed = rawRows.map(classifyRow);
const grandRows = [], otherRows = [];
const yearMap = new Map();
function ensureYear(y) {
if (!yearMap.has(y)) yearMap.set(y, { yearRow: null, months: new Map() });
return yearMap.get(y);
}
parsed.forEach((item) => {
if (item.type === 'grand') {
item.tr.classList.add('z-v73-grand-row');
grandRows.push(item.tr);
} else if (item.type === 'year') {
ensureYear(item.year).yearRow = item.tr;
} else if (item.type === 'month') {
const yObj = ensureYear(item.year);
if (!yObj.months.has(item.ym)) yObj.months.set(item.ym, { monthRow: null, days: [] });
yObj.months.get(item.ym).monthRow = item.tr;
} else if (item.type === 'day') {
const yObj = ensureYear(item.year);
if (!yObj.months.has(item.ym)) yObj.months.set(item.ym, { monthRow: null, days: [] });
yObj.months.get(item.ym).days.push(item);
} else {
otherRows.push(item.tr);
}
});
const sortedYears = Array.from(yearMap.keys()).sort((a, b) => b.localeCompare(a));
const allMonthKeysDesc = [];
const frag = document.createDocumentFragment();
sortedYears.forEach((y) => {
const yObj = yearMap.get(y);
const sortedMonths = Array.from(yObj.months.keys()).sort((a, b) => b.localeCompare(a));
sortedMonths.forEach((ym) => {
const mObj = yObj.months.get(ym);
const hasMonthRow = !!mObj.monthRow;
if (hasMonthRow) {
allMonthKeysDesc.push(ym);
mObj.monthRow.classList.add('z-v73-month-row');
mObj.monthRow.setAttribute('data-z-ym', ym);
frag.appendChild(mObj.monthRow);
}
mObj.days.sort((a, b) => b.date.localeCompare(a.date)).forEach((d) => {
d.tr.classList.add('z-v73-day-row');
d.tr.setAttribute('data-z-ym', ym);
d.tr.setAttribute('data-z-has-month', hasMonthRow ? '1' : '0');
frag.appendChild(d.tr);
});
});
if (yObj.yearRow) {
yObj.yearRow.classList.add('z-v73-year-row');
frag.appendChild(yObj.yearRow);
}
});
otherRows.forEach((tr) => frag.appendChild(tr));
grandRows.forEach((tr) => frag.appendChild(tr));
tbody.appendChild(frag);
if (!userTouchedAccordion && allMonthKeysDesc.length > 0) {
expandedMonths.clear();
expandedMonths.add(allMonthKeysDesc[0]);
}
bindTbodyDelegation(tbody);
syncMonthVisibility(tbody);
renderQuickBar(table, tbody);
} finally {
isEnhancing = false;
}
}
function wrapSummaryRender() {
if (typeof window.renderDateSummaryTable === 'function' && !window.renderDateSummaryTable.__zalnetV73Wrapped) {
const orig = window.renderDateSummaryTable;
const wrapped = function() {
const res = orig.apply(this, arguments);
enhanceSummaryTable();
return res;
};
wrapped.__zalnetV73Wrapped = true;
window.renderDateSummaryTable = wrapped;
}
}
function initV73() {
wrapSummaryRender();
enhanceSummaryTable();
setTimeout(() => { wrapSummaryRender(); enhanceSummaryTable(); }, 220);
setTimeout(enhanceSummaryTable, 650);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initV73);
else initV73();
})();
