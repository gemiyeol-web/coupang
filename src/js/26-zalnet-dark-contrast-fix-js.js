
(function() {
const IS_DARK_DEFAULT = false;
function isDarkThemeOnPage() {
return document.documentElement.classList.contains('zalnet-dark');
}
function parseCssColor(raw) {
const s = String(raw || '').trim().toLowerCase();
if (!s) return null;
const named = {
black: [0,0,0,1], navy: [0,0,128,1], darkblue: [0,0,139,1], midnightblue: [25,25,112,1],
dimgray: [105,105,105,1], dimgrey: [105,105,105,1], gray: [128,128,128,1], grey: [128,128,128,1],
darkslategray: [47,79,79,1], darkslategrey: [47,79,79,1], white: [255,255,255,1]
};
if (named[s]) return { r: named[s][0], g: named[s][1], b: named[s][2], a: named[s][3] };
if (s[0] === '#') {
const h = s.slice(1);
if (h.length === 3 || h.length === 4) {
return {
r: parseInt(h[0] + h[0], 16), g: parseInt(h[1] + h[1], 16), b: parseInt(h[2] + h[2], 16),
a: h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1
};
}
if (h.length === 6 || h.length === 8) {
return {
r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16),
a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1
};
}
return null;
}
const m = s.match(/rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/);
if (!m) return null;
return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
}
function getLum(c) { return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b; }
function getSat(c) { return Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b); }
function classifyHueTag(c) {
const r = c.r / 255, g = c.g / 255, b = c.b / 255;
const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
if (d === 0) return 'ink';
let h = 0;
if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
else if (max === g) h = ((b - r) / d + 2) * 60;
else h = ((r - g) / d + 4) * 60;
if (h >= 335 || h < 20) return 'rose';
if (h >= 20 && h < 65) return 'amber';
if (h >= 65 && h < 170) return 'green';
if (h >= 170 && h < 225) return 'blue';
if (h >= 225 && h < 262) return 'indigo';
return 'violet';
}
const SKIP_TAGS = new Set(['SCRIPT','STYLE','LINK','META','SVG','PATH','LINE','CIRCLE','RECT','POLYLINE','POLYGON','IMG','CANVAS','BR','HR','OPTION']);
const CONTAINER_TAGS = new Set(['DIV','SECTION','ARTICLE','ASIDE','MAIN','FORM','TABLE','THEAD','TBODY','TFOOT','TR','TD','TH','UL','OL','LI','HEADER','FOOTER','NAV','P','DL','DT','DD']);
function getEffectiveBg(el) {
let cur = el;
for (let i = 0; i < 8 && cur && cur.nodeType === 1; i++) {
const c = parseCssColor(window.getComputedStyle(cur).backgroundColor);
if (c && c.a >= 0.55) return c;
cur = cur.parentElement;
}
return { r: 13, g: 14, b: 16, a: 1 };
}
function clearDarkContrastAttrs() {
document.querySelectorAll('[data-z-cf],[data-z-cb]').forEach((el) => {
el.removeAttribute('data-z-cf');
el.removeAttribute('data-z-cb');
});
}
function checkSingleNode(el) {
if (!el || el.nodeType !== 1 || SKIP_TAGS.has(el.tagName)) return;
if (el.closest('#zalnet-side-logo-dock, .zalnet-app-icon-squircle, .zalnet-theme-switch, .zalnet-logo-modal-backdrop')) return;
const cs = window.getComputedStyle(el);
if (cs.display === 'none' || cs.visibility === 'hidden') return;
if (!IS_DARK_DEFAULT && CONTAINER_TAGS.has(el.tagName) && !el.hasAttribute('data-z-cb')) {
const ownBg = parseCssColor(cs.backgroundColor);
if (ownBg && ownBg.a >= 0.65) {
const bLum = getLum(ownBg), bSat = getSat(ownBg);
if (bSat <= 42 && bLum > 195) el.setAttribute('data-z-cb', bLum >= 242 ? 'surface' : 'subtle');
else if (bSat > 42 && bLum > 212) el.setAttribute('data-z-cb', 'tint');
}
}
if (el.hasAttribute('data-z-cf')) return;
const fg = parseCssColor(cs.color);
if (!fg || fg.a < 0.35) return;
const effBg = getEffectiveBg(el);
const bgLum = getLum(effBg), fgLum = getLum(fg), fgSat = getSat(fg);
if (bgLum < 95 && fgLum < 126) {
el.setAttribute('data-z-cf', fgSat <= 38 ? (fgLum < 80 ? 'ink' : 'sec') : classifyHueTag(fg));
} else if (bgLum > 195 && fgLum > 185) {
el.setAttribute('data-z-cf', 'dark-on-light');
}
}
function enforceDarkTextContrast(root) {
if (!document.body || !isDarkThemeOnPage()) return;
const scope = root && root.nodeType === 1 ? root : document.body;
if (scope !== document.body) checkSingleNode(scope);
const nodes = scope.querySelectorAll('*');
for (let i = 0; i < nodes.length; i++) checkSingleNode(nodes[i]);
}
let fullTimer = null;
let incTimer = null;
const pendingRoots = new Set();
function scheduleFullSync() {
clearTimeout(fullTimer);
pendingRoots.clear();
fullTimer = setTimeout(() => {
if (isDarkThemeOnPage()) {
enforceDarkTextContrast(document.body);
} else {
clearDarkContrastAttrs();
}
}, 120);
}
function scheduleIncrementalSync() {
clearTimeout(incTimer);
incTimer = setTimeout(() => {
if (!isDarkThemeOnPage()) { pendingRoots.clear(); return; }
const list = Array.from(pendingRoots).filter(node=>!pendingRoots.has(node.parentElement));
pendingRoots.clear();
for (let i = 0; i < list.length; i++) {
if (list[i] && list[i].isConnected) enforceDarkTextContrast(list[i]);
}
}, 200);
}
function initContrastWatcher() {
scheduleFullSync();
if (typeof MutationObserver !== 'undefined') {
let dark=isDarkThemeOnPage();
new MutationObserver(() => {
if(dark===isDarkThemeOnPage()) return;
dark=!dark;
scheduleFullSync();
}).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
if (document.body) {
new MutationObserver((mutations) => {
if (!isDarkThemeOnPage()) return;
let added = false;
for (let i = 0; i < mutations.length; i++) {
const nodes = mutations[i].addedNodes;
for (let j = 0; j < nodes.length; j++) {
if (nodes[j].nodeType === 1) {
pendingRoots.add(nodes[j]);
added = true;
}
}
}
if (added) scheduleIncrementalSync();
}).observe(document.body, { childList: true, subtree: true });
}
}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initContrastWatcher);
else initContrastWatcher();
})();
