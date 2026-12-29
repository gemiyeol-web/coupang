
(function() {
const EMOJI_LEAD_RE = /^(\s*(?:[\u{1F300}-\u{1FAFF}\u2600-\u27BF][\uFE0F\u200D]?)+)\s*/u;
const TAB_TEXT_RE = /자동\s*변환기|실적\s*&\s*소계|납품\s*리스트|쿠팡물류정보/;
function cleanLabel(str) {
return String(str || '')
.replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, ' ')
.replace(/\s+/g, ' ')
.trim();
}
function alignMenuTabs() {
const candidates = document.querySelectorAll('button[onclick*="switchTab"], [role="tab"], nav button, header button, button');
for (let i = 0; i < candidates.length; i++) {
const btn = candidates[i];
if (btn.closest('table, [id*="modal" i], [role="dialog"]')) continue;
const txt = (btn.textContent || '').replace(/\s+/g, ' ').trim();
if (!txt || txt.length > 55) continue;
const isTab = (btn.getAttribute('onclick') || '').indexOf('switchTab') !== -1 ||
btn.getAttribute('role') === 'tab' ||
TAB_TEXT_RE.test(txt);
if (!isTab) continue;
btn.setAttribute('data-z-v71-tab', '1');
if (!btn.querySelector('.z-v71-tab-label')) {
const nodes = Array.from(btn.childNodes);
const iconNodes = [];
const labelNodes = [];
let seenLabel = false;
for (let n = 0; n < nodes.length; n++) {
const node = nodes[n];
if (!seenLabel && node.nodeType === 1) {
const tag = node.tagName;
const nodeTxt = (node.textContent || '').trim();
if (tag === 'I' || tag === 'SVG' || (nodeTxt.length > 0 && cleanLabel(nodeTxt) === '')) {
iconNodes.push(node);
continue;
}
}
if (!seenLabel && node.nodeType === 3) {
const raw = node.nodeValue || '';
if (!raw.trim()) continue;
const m = raw.match(EMOJI_LEAD_RE);
if (m) {
const iconSpan = document.createElement('span');
iconSpan.className = 'z-v71-tab-icon';
iconSpan.textContent = m[1].trim();
iconNodes.push(iconSpan);
const rest = raw.slice(m[0].length);
if (rest) labelNodes.push(document.createTextNode(rest));
seenLabel = true;
continue;
}
}
seenLabel = true;
labelNodes.push(node);
}
if (labelNodes.length > 0) {
const labelSpan = document.createElement('span');
labelSpan.className = 'z-v71-tab-label';
labelNodes.forEach((ln) => labelSpan.appendChild(ln));
while (btn.firstChild) btn.removeChild(btn.firstChild);
if (iconNodes.length > 0) {
const icoWrap = document.createElement('span');
icoWrap.className = 'z-v71-tab-icon';
iconNodes.forEach((ic) => icoWrap.appendChild(ic));
btn.appendChild(icoWrap);
}
btn.appendChild(labelSpan);
}
}
const labelEl = btn.querySelector('.z-v71-tab-label') || btn;
labelEl.querySelectorAll('span, strong, b, em').forEach((sp) => {
const cls = String(sp.className || '');
if (/\b(?:bg-|badge|pill)\b/.test(cls)) return;
sp.setAttribute('data-z-v71-num', '1');
});
}
}
function runAll() {
alignMenuTabs();
}
let timer = null;
function scheduleRun(delay) {
clearTimeout(timer);
timer = setTimeout(runAll, delay || 60);
}
function initV71() {
runAll();
setTimeout(runAll,220);
setTimeout(runAll, 650);
if (typeof MutationObserver !== 'undefined' && document.body) {
new MutationObserver((mutations) => {
for (let i = 0; i < mutations.length; i++) {
/* __Z_V71_SKIP_TBODY__ */ const __mt = mutations[i].target; if (__mt && (__mt.tagName === "TBODY" || (__mt.closest && __mt.closest("tbody")))) continue;
if (mutations[i].addedNodes && mutations[i].addedNodes.length > 0) {
scheduleRun(70);
break;
}
}
}).observe(document.body, { childList: true, subtree: true });
}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initV71);
else initV71();
})();
