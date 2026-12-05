/* Savaitės stalas – dalinimasis: valgiaraščio paveikslėlis, nuorodos į planą / sąrašą / receptą,
 * spausdinamas šaldytuvo meniu su QR kodu, diegimo paraginimas.
 * Viskas vyksta naršyklėje: nėra serverio, paskyrų ar išorinių užklausų. */
(function () {
'use strict';
const APP_URL = 'https://laysiakas.github.io/savaites-stalas/';
const APP_SHORT = 'laysiakas.github.io/savaites-stalas';
const MAX_URL = 6000;
const SIGN = '\n\nSudaryta su nemokama šeimos valgiaraščio planuokle „Savaitės stalas“: ' + APP_URL;
const SHARED_KEY = 'savaites-stalas-shared-v1';
const T = () => window.__stalas;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const base = () => location.hostname === 'laysiakas.github.io' ? APP_URL : location.origin + location.pathname;
const DAYS = ['Pirmadienis', 'Antradienis', 'Trečiadienis', 'Ketvirtadienis', 'Penktadienis', 'Šeštadienis', 'Sekmadienis'];
const MEALS = [['pusryciai', 'Pusryčiai'], ['pietus', 'Pietūs'], ['vakariene', 'Vakarienė'], ['uzkandis', 'Užkandis']];
const MEAL_NAME = Object.fromEntries(MEALS);
const mealRank = m => { const i = MEALS.findIndex(x => x[0] === m); return i < 0 ? 99 : i; };
const CATS = [['darzoves', 'Daržovės ir vaisiai'], ['mesa', 'Mėsa ir žuvis'], ['pieno', 'Pieno produktai'], ['kruopos', 'Kruopos ir makaronai'], ['prieskoniai', 'Prieskoniai ir padažai'], ['kita', 'Kita']];
const toast = t => { try { T().toast(t); } catch (e) { } };
const fmtEur = n => Math.round(n) + ' €';
const recMap = () => { const m = {}; ((T() && T().DB && T().DB.recipes) || []).forEach(r => { m[r.id] = r; }); return m; };

/* ---------- Kodavimas: deflate (jei yra) + base64url ---------- */
function b64u(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64u(str) { const b = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i); return out; }
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
async function pack(text) {
  const raw = new TextEncoder().encode(text);
  if (typeof CompressionStream === 'function') { try { const z = await pipe(raw, new CompressionStream('deflate-raw')); if (z.length < raw.length) return 'z' + b64u(z); } catch (e) { } }
  return 'u' + b64u(raw);
}
async function unpack(s) {
  if (!s || s.length < 2) throw new Error('tuščia');
  const bytes = unb64u(s.slice(1));
  if (s[0] === 'u') return new TextDecoder().decode(bytes);
  if (s[0] === 'z') { if (typeof DecompressionStream !== 'function') throw new Error('nepalaikoma'); return new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate-raw'))); }
  throw new Error('formatas');
}

/* ---------- Duomenys ---------- */
function listItems() { const t = T(); return (t && t.listRows ? t.listRows() : []).map(r => ({ cat: r.cat, name: r.name, qty: r.qty })); }
const catIdx = c => { const i = CATS.findIndex(x => x[0] === c); return i < 0 ? CATS.length - 1 : i; };
const clean = s => String(s == null ? '' : s).replace(/[|\n\r]+/g, ' ').trim();
const encodeList = items => items.map(i => catIdx(i.cat) + '|' + clean(i.name) + '|' + clean(i.qty)).join('\n');
function decodeList(text) {
  return text.split('\n').map(l => { const p = l.split('|'); const c = CATS[Number(p[0])]; return p.length >= 2 && c && p[1] ? { cat: c[0], name: p[1], qty: p[2] || '' } : null; }).filter(Boolean);
}
async function listLink() { const items = listItems(); if (!items.length) return null; return { items, url: base() + '#/sarasas/' + await pack(encodeList(items)) }; }
function planData() {
  const t = T(), S = t && t.S; if (!S || !S.plan || !S.plan.slots) return null;
  const slots = S.plan.slots;
  const days = (S.plan.days || []).slice().sort((a, b) => a - b).filter(d => Object.keys(slots).some(k => k.startsWith(d + ':')));
  const out = { p: Math.round(t.planPrice ? t.planPrice() : 0), d: days, s: {} };
  Object.keys(slots).forEach(k => { if (days.includes(Number(k.split(':')[0]))) out.s[k] = slots[k]; });
  return out;
}
async function planLink() { const d = planData(); if (!d) return null; return base() + '#/planas?s=' + await pack(JSON.stringify(d)); }
const recipeLink = id => base() + '#/receptas/' + encodeURIComponent(id);
function dayRows(d) { // [{day, meals:[{meal, id}]}]
  return d.d.map(day => ({ day, meals: Object.keys(d.s).filter(k => k.startsWith(day + ':')).map(k => ({ meal: k.split(':')[1], id: d.s[k] })).sort((a, b) => mealRank(a.meal) - mealRank(b.meal)) })).filter(r => r.meals.length);
}
const priceText = p => p > 0 ? 'Savaitės valgiaraštis už ~' + fmtEur(p) : 'Savaitės valgiaraštis';

/* ---------- Dalinimosi pagalbinės ---------- */
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { }
  try { const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
}
async function shareLink({ title, text, url }) {
  if (navigator.share) { try { await navigator.share({ title, text, url }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'abort'; } }
  const ok = await copyText((text ? text + '\n' : '') + url);
  toast(ok ? 'Nuoroda nukopijuota' : 'Nepavyko nukopijuoti'); return ok ? 'copied' : 'fail';
}
async function shareListLink() {
  const L = await listLink(); if (!L) { toast('Sąrašas tuščias'); return 'empty'; }
  const n = L.items.length; const what = n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'prekė' : (n % 10 === 0 || (n % 100 >= 11 && n % 100 <= 19)) ? 'prekių' : 'prekės');
  if (L.url.length > MAX_URL) { // per ilga nuoroda – siunčiame paprastą tekstą
    const text = T().listText() + SIGN;
    if (navigator.share) { try { await navigator.share({ title: 'Pirkinių sąrašas', text }); return 'text'; } catch (e) { if (e && e.name === 'AbortError') return 'abort'; } }
    const ok = await copyText(text); toast(ok ? 'Sąrašas nukopijuotas kaip tekstas' : 'Nepavyko nukopijuoti'); return 'text';
  }
  return shareLink({ title: 'Pirkinių sąrašas', text: 'Pirkinių sąrašas (' + what + ') – Savaitės stalas', url: L.url });
}
async function shareListText() {
  const t = T(); const text = t.listText() + SIGN;
  if (navigator.share) { try { await navigator.share({ title: 'Pirkinių sąrašas', text }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'abort'; } }
  const ok = await copyText(text); toast(ok ? 'Nukopijuota' : 'Nepavyko nukopijuoti'); return ok ? 'copied' : 'fail';
}
async function sharePlanLink() {
  const url = await planLink(); if (!url) { toast('Pirmiausia sudarykite planą'); return 'empty'; }
  const price = T().planPrice ? Math.round(T().planPrice()) : 0;
  return shareLink({ title: 'Savaitės valgiaraštis', text: (price > 0 ? 'Mūsų savaitės valgiaraštis už ~' + fmtEur(price) : 'Mūsų savaitės valgiaraštis') + ' – Savaitės stalas', url });
}
function menuText() {
  const d = planData(); if (!d) return '';
  const rm = recMap(); const out = [priceText(d.p), ''];
  dayRows(d).forEach(r => { out.push(DAYS[r.day]); r.meals.forEach(m => out.push('• ' + (MEAL_NAME[m.meal] || '') + ': ' + (rm[m.id] ? rm[m.id].name : 'Patiekalas'))); out.push(''); });
  return out.join('\n').trim() + SIGN;
}
async function shareMenuText() {
  const text = menuText(); if (!text) { toast('Pirmiausia sudarykite planą'); return 'empty'; }
  if (navigator.share) { try { await navigator.share({ title: 'Savaitės valgiaraštis', text }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'abort'; } }
  const ok = await copyText(text); toast(ok ? 'Nukopijuota' : 'Nepavyko nukopijuoti'); return ok ? 'copied' : 'fail';
}
async function shareRecipeLink(id) {
  const r = recMap()[id]; if (!r) return 'empty';
  return shareLink({ title: r.name, text: r.name + ' – receptas Savaitės stalo programėlėje', url: recipeLink(id) });
}

/* ---------- Savaitės meniu paveikslėlis (1080×1350) ---------- */
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "DejaVu Sans", Arial, sans-serif';
const SERIF = 'Georgia, "Noto Serif", "DejaVu Serif", "Times New Roman", serif';
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function fit(c, text, maxW, size, min, weight, fam) {
  fam = fam || SANS; let s = size; c.font = weight + ' ' + s + 'px ' + fam;
  while (c.measureText(text).width > maxW && s > min) { s -= 1; c.font = weight + ' ' + s + 'px ' + fam; }
  if (c.measureText(text).width <= maxW) return text;
  let t = text; while (t.length > 1 && c.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t.trim() + '…';
}
async function makeMenuCanvas() {
  const d = planData(); if (!d) return null;
  try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { }
  const rm = recMap(); const rows = dayRows(d);
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  c.fillStyle = '#f6eee1'; c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, 0, W, 210); g.addColorStop(0, '#a94e2a'); g.addColorStop(1, '#cf7a45');
  c.fillStyle = g; c.fillRect(0, 0, W, 205);
  c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  c.globalAlpha = .88; c.font = '700 24px ' + SANS; c.fillText('SAVAITĖS STALAS', 56, 66); c.globalAlpha = 1;
  c.fillText(fit(c, priceText(d.p), W - 112, 64, 40, '700', SERIF), 56, 142);
  c.globalAlpha = .9; c.font = '500 25px ' + SANS; c.fillText('Apytikslė kaina pagal parduotuvių kainas', 56, 183); c.globalAlpha = 1;
  const top = 228, bottom = 1236, gap = 12, n = Math.max(rows.length, 1);
  const rowH = Math.min(150, (bottom - top - gap * (n - 1)) / n);
  rows.forEach((row, i) => {
    const y = top + i * (rowH + gap);
    c.save(); c.shadowColor = 'rgba(80,50,20,.12)'; c.shadowBlur = 14; c.shadowOffsetY = 3; c.fillStyle = '#fffdf9'; rr(c, 40, y, W - 80, rowH, 22); c.fill(); c.restore();
    c.fillStyle = '#f8e2d3'; rr(c, 40, y, 232, rowH, 22); c.fill(); c.fillRect(200, y, 72, rowH);
    c.fillStyle = '#fffdf9'; c.fillRect(272, y, 2, rowH); c.fillStyle = '#f1e2cf'; c.fillRect(272, y + 14, 2, rowH - 28);
    c.fillStyle = '#96441f'; c.textBaseline = 'middle'; c.font = '700 27px ' + SANS;
    c.fillText(fit(c, DAYS[row.day], 200, 27, 20, '700'), 62, y + rowH / 2);
    const lh = Math.min(42, (rowH - 22) / row.meals.length), y0 = y + rowH / 2 - lh * (row.meals.length - 1) / 2;
    row.meals.forEach((m, j) => {
      const yy = y0 + j * lh, r = rm[m.id];
      c.fillStyle = '#6a5446'; c.font = '600 18px ' + SANS; c.fillText((MEAL_NAME[m.meal] || '').toUpperCase().slice(0, 11), 296, yy + 1);
      c.fillStyle = '#4a2a17'; const txt = fit(c, r ? r.name : 'Patiekalas', W - 40 - 14 - 428, 27, 19, '650'); c.fillText(txt, 428, yy);
    });
  });
  c.textBaseline = 'alphabetic'; c.textAlign = 'center';
  c.fillStyle = '#5e4a3c'; c.font = '500 23px ' + SANS; c.fillText('Nemokama programėlė · be reklamų · be registracijos', W / 2, 1280);
  c.fillStyle = '#96441f'; c.font = '700 30px ' + SANS; c.fillText('Savaitės stalas · ' + APP_SHORT, W / 2, 1322);
  return cv;
}
const toBlob = cv => new Promise(res => cv.toBlob(res, 'image/png'));
async function menuImageBlob() { const cv = await makeMenuCanvas(); return cv ? toBlob(cv) : null; }
async function shareMenuImage() {
  const blob = await menuImageBlob(); if (!blob) { toast('Pirmiausia sudarykite planą'); return 'empty'; }
  const file = new File([blob], 'savaites-valgiarastis.png', { type: 'image/png' });
  const price = T().planPrice ? Math.round(T().planPrice()) : 0;
  const text = (price > 0 ? 'Mūsų savaitės valgiaraštis už ~' + fmtEur(price) : 'Mūsų savaitės valgiaraštis') + '\nSudarykite savo nemokamai: ' + APP_URL;
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) { await navigator.share({ files: [file], title: 'Savaitės valgiaraštis', text }); return 'shared'; }
  } catch (e) { if (e && e.name === 'AbortError') return 'abort'; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'savaites-valgiarastis.png'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000); toast('Paveikslėlis atsisiųstas'); return 'downloaded';
}

/* ---------- Spausdinamas šaldytuvo meniu (A4) + QR ---------- */
let qrSvg = '';
function qrSvgFor(url) {
  if (qrSvg) return qrSvg;
  try {
    const q = window.qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), m = 3; let path = '';
    for (let r = 0; r < n; r++) { let c = 0; while (c < n) { if (q.isDark(r, c)) { let s = c; while (c < n && q.isDark(r, c)) c++; path += 'M' + (s + m) + ' ' + (r + m) + 'h' + (c - s) + 'v1h-' + (c - s) + 'z'; } else c++; } }
    qrSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (n + 2 * m) + ' ' + (n + 2 * m) + '" shape-rendering="crispEdges" role="img" aria-label="QR kodas į Savaitės stalą"><rect width="100%" height="100%" fill="#fff"/><path d="' + path + '" fill="#000"/></svg>';
  } catch (e) { qrSvg = ''; }
  return qrSvg;
}
function fridgeHtml() {
  const d = planData(); if (!d) return '';
  const rm = recMap(), rows = dayRows(d);
  const meals = MEALS.map(m => m[0]).filter(m => rows.some(r => r.meals.some(x => x.meal === m)));
  const cols = '34mm ' + meals.map(() => '1fr').join(' ');
  let cells = '<div class="fr-h"></div>' + meals.map(m => '<div class="fr-h">' + MEAL_NAME[m] + '</div>').join('');
  rows.forEach(r => { cells += '<div class="fr-d">' + DAYS[r.day] + '</div>' + meals.map(m => { const x = r.meals.find(y => y.meal === m); const rc = x && rm[x.id]; return '<div class="fr-c">' + (rc ? esc(rc.name) : '') + '</div>'; }).join(''); });
  return '<div class="fr-top"><div><div class="fr-brand">Savaitės stalas</div><h1>Savaitės valgiaraštis</h1></div>' + (d.p > 0 ? '<div class="fr-price"><span>Apytikslė kaina</span><b>~' + fmtEur(d.p) + '</b></div>' : '') + '</div>'
    + '<div class="fr-grid" style="grid-template-columns:' + cols + ';grid-template-rows:auto repeat(' + rows.length + ',1fr)">' + cells + '</div>'
    + '<div class="fr-foot"><div class="fr-qr">' + qrSvgFor(APP_URL) + '</div><div><b>Susidarykite savo savaitės valgiaraštį nemokamai</b><br>Nuskaitykite kodą arba atidarykite: ' + APP_SHORT + '<br><small>Be reklamų, be registracijos, veikia ir be interneto.</small></div></div><div class="fr-site">Savaitės stalas · ' + APP_SHORT + '</div>';
}
function syncFridge(on) {
  let el = document.getElementById('fridge');
  if (!on) { document.body.classList.remove('fridge-on'); if (el) el.innerHTML = ''; return; }
  if (!el) { el = document.createElement('div'); el.id = 'fridge'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  el.innerHTML = fridgeHtml(); document.body.classList.toggle('fridge-on', !!el.innerHTML);
}

/* ---------- Gautas (tik skaitomas) sąrašas ir planas ---------- */
const cache = new Map();
function ticksLoad(key) { try { const o = JSON.parse(localStorage.getItem(SHARED_KEY) || '{}'); return new Set((o[key] && o[key].t) || []); } catch (e) { return new Set(); } }
function ticksSave(key, set) {
  try { const o = JSON.parse(localStorage.getItem(SHARED_KEY) || '{}'); o[key] = { t: [...set], at: Date.now() };
    const keys = Object.keys(o).sort((a, b) => o[b].at - o[a].at); keys.slice(25).forEach(k => delete o[k]); localStorage.setItem(SHARED_KEY, JSON.stringify(o)); } catch (e) { }
}
const hash32 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const banner = '<a class="sh-banner no-print" href="#/planas"><b>Susidarykite savo savaitės valgiaraštį nemokamai</b><span>Savaitės stalas · be reklamų, be registracijos →</span></a>';
const badLink = '<div class="empty fade"><div class="e">😕</div><h3>Nuoroda neveikia</h3><p>Nepavyko atidaryti bendrinamo turinio. Paprašykite, kad nuorodą atsiųstų iš naujo.</p><a class="btn" href="#/planas">Eiti į programėlę</a></div>';
function listHtml(arg, items) {
  const key = hash32(arg), done = ticksLoad(key);
  let html = banner + '<div class="card fade sh-head"><h2>Su jumis pasidalino pirkinių sąrašu</h2><div class="row between small"><span class="muted">Tik peržiūra: jūsų planas ir nustatymai nekeičiami.</span><b id="sh-left"></b></div></div>';
  CATS.forEach(([cid, cname]) => {
    const rows = items.map((it, i) => ({ it, i })).filter(x => x.it.cat === cid); if (!rows.length) return;
    html += '<div class="cat">' + esc(cname) + '</div>' + rows.map(({ it, i }) => '<label class="sh-item' + (done.has(i) ? ' done' : '') + '"><input type="checkbox" data-sh="tick" data-key="' + key + '" data-i="' + i + '"' + (done.has(i) ? ' checked' : '') + '><span class="grow"><span class="sh-n">' + esc(it.name) + '</span>' + (it.qty ? '<span class="sh-q">' + esc(it.qty) + '</span>' : '') + '</span></label>').join('');
  });
  return html + '<div class="card fade sh-cta"><b>Planuokite savaitę be galvos skausmo</b><p class="small muted">Savaitės stalas sudaro savaitės valgiaraštį ir pirkinių sąrašą jūsų šeimai. Nemokama, be reklamų, be registracijos.</p><a class="btn block" href="#/planas">Pasidaryti savo</a></div>';
}
function planHtml(d) {
  const rm = recMap(); const rows = dayRows(d);
  let html = banner + '<div class="card fade sh-head"><h2>Su jumis pasidalino savaitės valgiaraščiu</h2>' + (d.p > 0 ? '<p class="sh-price">' + esc(priceText(d.p)) + '</p>' : '') + '<p class="small muted" style="margin:0 0 12px">Tai tik peržiūra: kol nepaspausite mygtuko, jūsų planas ir nustatymai nekeičiami.</p><button class="btn block" data-sh="import-plan">Pritaikyti mano šeimai</button><a class="btn plain block" style="margin-top:8px" href="#/planas">Pasidaryti savo</a></div>';
  rows.forEach(r => { html += '<section class="day"><div class="day-h"><h3>' + DAYS[r.day] + '</h3></div>' + r.meals.map(m => { const rc = rm[m.id]; return rc ? '<a class="sh-meal" href="#/receptas/' + encodeURIComponent(m.id) + '"><span class="sh-ml">' + MEAL_NAME[m.meal] + '</span><span class="sh-mn">' + esc(rc.name) + '</span><span class="sh-go">›</span></a>' : '<div class="sh-meal off"><span class="sh-ml">' + (MEAL_NAME[m.meal] || '') + '</span><span class="sh-mn">Receptas nebepasiekiamas</span></div>'; }).join('') + '</section>'; });
  return html + '<div class="card fade sh-cta"><button class="btn block" data-sh="import-plan">Pritaikyti mano šeimai</button><a class="btn plain block" style="margin-top:8px" href="#/planas">Pasidaryti savo</a></div>';
}
function sharedKind(p) { if (p === 'sarasas') return 'list'; if (p === 'planas' && /[?&]s=/.test(location.hash)) return 'plan'; return ''; }
function sharedArg(kind, arg) { if (kind === 'list') return arg; const m = location.hash.match(/[?&]s=([^&]*)/); return m ? decodeURIComponent(m[1]) : ''; }
function buildShared(kind, arg, data) { return kind === 'list' ? listHtml(arg, data) : planHtml(data); }
function view(p, arg) {
  const kind = sharedKind(p); if (!kind) return '';
  const a = sharedArg(kind, arg), ck = kind + ':' + a;
  if (cache.has(ck)) { const v = cache.get(ck); return v.err ? badLink : buildShared(kind, a, v.data); }
  return '<div id="sh-view" data-kind="' + kind + '"><div class="loading">Kraunama…</div></div>';
}
async function resolveShared(el, p, arg) {
  const kind = el.dataset.kind, a = sharedArg(kind, arg), ck = kind + ':' + a; let v;
  try { const txt = await unpack(a); v = { data: kind === 'list' ? decodeList(txt) : JSON.parse(txt) }; if (kind === 'list' ? !v.data.length : !(v.data && Array.isArray(v.data.d) && v.data.s)) v = { err: 1 }; }
  catch (e) { v = { err: 1 }; }
  cache.set(ck, v);
  if (document.body.contains(el)) el.outerHTML = v.err ? badLink : buildShared(kind, a, v.data);
  updateLeft();
}
function updateLeft() { const n = document.querySelectorAll('.sh-item'); const el = document.getElementById('sh-left'); if (el) el.textContent = 'liko nupirkti: ' + [...n].filter(x => !x.querySelector('input').checked).length; }

/* ---------- Diegimo paraginimas ---------- */
let deferred = null, iosActive = false;
const DISMISS_KEY = 'sst_install_dismissed', IOS_KEY = 'sst_ios_hint_seen';
const recentlyDismissed = () => { try { const t = Number(localStorage.getItem(DISMISS_KEY)); return t && Date.now() - t < 30 * 864e5; } catch (e) { return false; } };
const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const isTwa = () => { try { return !!(T() && T().isPlayTwa && T().isPlayTwa()); } catch (e) { return false; } };
const isIosSafari = () => { const ua = navigator.userAgent || ''; const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/.test(ua); };
function installHtml() {
  if (isTwa() || standalone()) return '';
  if (deferred && !recentlyDismissed()) return '<div class="card fade sh-install no-print" id="sh-install"><div class="grow"><b>Įdiegti programėlę</b><div class="small muted">Atidarykite iš pradžios ekrano – veikia ir be interneto.</div></div><button class="btn sm" data-sh="install">Įdiegti</button><button class="xbtn" data-sh="install-x" aria-label="Uždaryti">✕</button></div>';
  let seen = false; try { seen = localStorage.getItem(IOS_KEY) === '1'; } catch (e) { }
  if ((iosActive || !seen) && isIosSafari()) { iosActive = true; try { localStorage.setItem(IOS_KEY, '1'); } catch (e) { }
    return '<div class="card fade sh-install no-print" id="sh-install"><div class="grow"><b>Įdiekite programėlę</b><div class="small muted">Safari naršyklėje spauskite „Bendrinti“ <span aria-hidden="true">⎙</span> → „Pridėti į pradžios ekraną“.</div></div><button class="xbtn" data-sh="install-x" aria-label="Uždaryti">✕</button></div>'; }
  return '';
}
function injectInstall() {
  const old = document.getElementById('sh-install'); if (old) old.remove();
  const h = installHtml(); const app = document.getElementById('app'); if (h && app) app.insertAdjacentHTML('afterbegin', h);
}


/* ---------- Gauto plano perkėlimas („Pritaikyti mano šeimai“) ---------- */
let importNote = false;
function importPlan() {
  const t = T(), S = t.S, a = sharedArg('plan', ''), v = cache.get('plan:' + a);
  if (!v || v.err || !v.data) { toast('Nepavyko perkelti'); return false; }
  const rm = recMap(), d = v.data, slots = {};
  Object.keys(d.s).forEach(k => { if (rm[d.s[k]]) slots[k] = d.s[k]; });
  if (!Object.keys(slots).length) { toast('Receptai nebepasiekiami'); return false; }
  if (S.plan && !confirm('Jūsų dabartinis savaitės planas bus pakeistas gautu. Tęsti?')) return false;
  const days = d.d.filter(x => Object.keys(slots).some(k => k.startsWith(x + ':'))).sort((p, q) => p - q);
  const meals = [...new Set(Object.keys(slots).map(k => k.split(':')[1]))].sort((p, q) => mealRank(p) - mealRank(q));
  S.days = days; S.meals = meals;
  S.plan = { id: t.uid(), slots, days: days.slice(), meals: meals.slice(), sv: t.servings(), created: Date.now(), locks: {} };
  S.ticks = {}; S.hide = {}; S.started = true; S.stale = false; t.save();
  importNote = true; location.hash = '#/planas'; toast('Valgiaraštis perkeltas');
  return true;
}
function importNoteHtml() {
  const hasFam = (T().S.members || []).length > 0;
  return '<div class="card fade sh-note no-print" id="sh-note"><div class="grow"><b>Valgiaraštis perkeltas</b><div class="small muted">' + (hasFam ? 'Porcijas perskaičiavome jūsų šeimai. Netinkami patiekalai pažymėti – pakeiskite juos mygtuku ⇄.' : 'Nurodykite savo šeimą – perskaičiuosime porcijas, o netinkamus patiekalus pažymėsime ir leisime pakeisti.') + '</div>' + (hasFam ? '' : '<a class="btn sm" style="margin-top:8px" href="#/seima">Nurodyti šeimą</a>') + '</div><button class="xbtn" data-sh="note-x" aria-label="Uždaryti">✕</button></div>';
}

/* ---------- Švelnus paraginimas dalintis ---------- */
const LIKE_KEY = 'sst_like_prompt', PLANS_KEY = 'sst_plans_seen';
const LIKE_TEXT = 'Naudoju nemokamą šeimos valgiaraščio planuoklę „Savaitės stalas“: savaitės valgiaraštis, pirkinių sąrašas ir kainos vienoje vietoje. Be reklamų, be registracijos. Išbandykite: ' + APP_URL;
let likeShownThisSession = false;
const likeState = () => { try { return JSON.parse(localStorage.getItem(LIKE_KEY) || '{}'); } catch (e) { return {}; } };
const likeSave = o => { try { localStorage.setItem(LIKE_KEY, JSON.stringify(o)); } catch (e) { } };
function notePlan() {
  const S = T().S; if (!S.plan || !S.plan.id) return 1;
  try { const seen = JSON.parse(localStorage.getItem(PLANS_KEY) || '[]'); if (!seen.includes(S.plan.id)) { seen.push(S.plan.id); localStorage.setItem(PLANS_KEY, JSON.stringify(seen.slice(-10))); } return seen.length; } catch (e) { return 1; }
}
function likeEligible(p) {
  const st = likeState(); if (st.done || (st.shown || 0) >= 2 || likeShownThisSession) return false;
  if (p === 'planas') return notePlan() >= 2;
  if (p === 'pirkiniai') { const items = document.querySelectorAll('#app .item'); return items.length >= 3 && [...items].every(i => i.classList.contains('done') || i.classList.contains('home')) && [...items].some(i => i.classList.contains('done')); }
  return false;
}
function injectLike(p) {
  if (document.getElementById('sh-like') || document.getElementById('sh-install') || !likeEligible(p)) return;
  const app = document.getElementById('app'); if (!app) return;
  likeShownThisSession = true; const st = likeState(); st.shown = (st.shown || 0) + 1; likeSave(st);
  app.insertAdjacentHTML('afterbegin', '<div class="card fade sh-like no-print" id="sh-like"><div class="grow"><b>Patinka? Pasidalinkite su draugais</b><div class="small muted">Vienas paspaudimas – ir draugai gaus nemokamą šeimos valgiaraščio planuoklę.</div><button class="btn sm" style="margin-top:8px" data-sh="like-share">📤 Dalintis</button></div><button class="xbtn" data-sh="like-x" aria-label="Uždaryti">✕</button></div>');
}
async function likeShare() {
  const st = likeState(); st.done = true; likeSave(st); const n = document.getElementById('sh-like'); if (n) n.remove();
  if (navigator.share) { try { await navigator.share({ title: 'Savaitės stalas', text: LIKE_TEXT }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'abort'; } }
  const ok = await copyText(LIKE_TEXT); toast(ok ? 'Nukopijuota' : 'Nepavyko nukopijuoti'); return ok ? 'copied' : 'fail';
}


/* ---------- Anoniminis lankytojų skaičiavimas (GoatCounter, be slapukų) ---------- */
let countedPath = '', countTries = 0;
function countPath() {
  const h = location.hash.replace(/^#\/?/, '').replace(/\?.*$/, ''); const parts = h.split('/');
  if (parts[0] === 'sarasas') return 'sarasas'; // niekada nesiunčiame nuorodos turinio
  return parts.join('/') || 'planas';
}
function countView() {
  try {
    const path = (isTwa() ? '/play' : '') + '/savaites-stalas/' + countPath();
    if (path === countedPath) return;
    const gc = window.goatcounter;
    if (!gc || typeof gc.count !== 'function') { if (countTries++ < 20) setTimeout(countView, 500); return; }
    countedPath = path; gc.count({ path, title: document.title.replace(/\s*–\s*Savaitės stalas$/, '') || 'Savaitės stalas', event: false });
  } catch (e) { }
}

/* ---------- Įterpimas po atvaizdavimo ---------- */
const ownPlanRoute = p => p === 'planas' && !sharedKind(p) && T() && T().S && T().S.plan && T().S.plan.slots;
function after(p, arg) {
  const app = document.getElementById('app'); if (!app) return;
  countView();
  const kind = sharedKind(p);
  const v = document.getElementById('sh-view'); if (v) resolveShared(v, p, arg); else if (kind) updateLeft();
  if (kind) { const t = document.getElementById('title'); if (t && kind === 'list') t.textContent = 'Pirkinių sąrašas'; document.title = (kind === 'list' ? 'Pirkinių sąrašas' : 'Savaitės valgiaraštis') + ' – Savaitės stalas'; }
  const own = ownPlanRoute(p); syncFridge(!!own);
  if (own) {
    // viena „Dalintis“ nuoroda įrankių juostoje (užima senojo „Spausdinti“ mygtuko vietą), kitaip – po savaite
    const pb = app.querySelector('[data-act="print"]');
    if (pb) { pb.removeAttribute('data-act'); pb.dataset.sh = 'open-share'; pb.textContent = '📤 Dalintis'; }
    else { const days = app.querySelectorAll('.day'); const last = days[days.length - 1]; const h = '<div class="no-print sh-below"><button class="btn ghost block" data-sh="open-share">📤 Dalintis</button></div>'; if (last) last.insertAdjacentHTML('afterend', h); else app.insertAdjacentHTML('beforeend', h); }
    notePlan(); injectInstall();
    if (importNote && !document.getElementById('sh-note')) app.insertAdjacentHTML('afterbegin', importNoteHtml());
    injectLike(p);
  } else if (p !== 'planas') importNote = false;
  if (p === 'pirkiniai') {
    const b = app.querySelector('[data-act="share-list"]');
    if (b) { b.removeAttribute('data-act'); b.dataset.sh = 'open-list-share'; b.textContent = '📤 Dalintis'; }
    injectLike(p);
  }
  if (p === 'receptas') {
    const b = app.querySelector('[data-act="add-to-list"]');
    if (b) b.insertAdjacentHTML('afterend', '<button class="btn ghost block no-print" style="margin:8px 0 0" data-sh="recipe-link" data-id="' + esc(b.dataset.id) + '">🔗 Dalintis receptu</button>');
  }
}


/* ---------- „Dalintis“ lapas ---------- */
const OPTS = {
  plan: { title: 'Dalintis savaitės valgiaraščiu', note: 'Dalinamasi tik patiekalais ir kaina – be šeimos narių vardų, amžiaus ar alergijų.', items: [
    ['img', '🖼', 'Paveikslėliu', 'Gražus paveikslėlis Messenger ar Viber žinutei'], ['link', '🔗', 'Nuoroda', 'Atsidaro programėlėje, tik peržiūra'],
    ['text', '📝', 'Tekstu', 'Paprastas tekstas su visa savaite'], ['print', '🖨', 'Spausdinti', 'A4 lapas šaldytuvui su QR kodu']] },
  list: { title: 'Dalintis pirkinių sąrašu', note: 'Nuorodoje yra tik prekių pavadinimai ir kiekiai.', items: [
    ['link', '🔗', 'Nuoroda', 'Gavėjas gali žymėtis nupirktas prekes'], ['text', '📝', 'Tekstu', 'Sąrašas pagal kategorijas paprastu tekstu']] }
};
let sheetKind = '', sheetPrev = null;
function openSheet(kind) {
  closeSheet(); const o = OPTS[kind]; sheetKind = kind; sheetPrev = document.activeElement;
  const el = document.createElement('div'); el.id = 'sh-sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'sh-sheet-t');
  el.innerHTML = '<div class="sh-ov" data-sh="sheet-x"></div><div class="sh-panel"><h2 id="sh-sheet-t">' + o.title + '</h2><p class="small muted">' + o.note + '</p>'
    + o.items.map(i => '<button class="sh-opt" data-sh="opt" data-o="' + kind + '-' + i[0] + '"><span class="sh-oi" aria-hidden="true">' + i[1] + '</span><span class="grow"><b>' + i[2] + '</b><small>' + i[3] + '</small></span></button>').join('')
    + '<button class="btn plain block" data-sh="sheet-x" style="margin-top:6px">Uždaryti</button></div>';
  document.body.appendChild(el); document.body.classList.add('sh-sheet-on');
  const f = el.querySelector('.sh-opt'); if (f) f.focus();
}
function closeSheet() {
  const el = document.getElementById('sh-sheet'); if (!el) return; el.remove(); document.body.classList.remove('sh-sheet-on'); sheetKind = '';
  try { if (sheetPrev && sheetPrev.focus && document.body.contains(sheetPrev)) sheetPrev.focus(); } catch (e) { } sheetPrev = null;
}
function runOption(o) {
  if (o === 'plan-img') shareMenuImage();
  else if (o === 'plan-link') sharePlanLink();
  else if (o === 'plan-text') shareMenuText();
  else if (o === 'plan-print') setTimeout(() => window.print(), 80);
  else if (o === 'list-link') shareListLink();
  else if (o === 'list-text') shareListText();
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetKind) closeSheet(); });
window.addEventListener('hashchange', closeSheet);

/* ---------- Įvykiai ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('[data-sh]'); if (!el) return;
  const k = el.dataset.sh;
  if (k === 'tick') return;
  e.preventDefault();
  if (k === 'open-share') openSheet('plan');
  else if (k === 'open-list-share') openSheet('list');
  else if (k === 'sheet-x') closeSheet();
  else if (k === 'import-plan') importPlan();
  else if (k === 'note-x') { importNote = false; const n = document.getElementById('sh-note'); if (n) n.remove(); }
  else if (k === 'like-share') likeShare();
  else if (k === 'like-x') { const st = likeState(); st.done = true; likeSave(st); const n = document.getElementById('sh-like'); if (n) n.remove(); }
  else if (k === 'opt') { const o = el.dataset.o; closeSheet(); runOption(o); }
  else if (k === 'recipe-link') shareRecipeLink(el.dataset.id);
  else if (k === 'install') { const d = deferred; deferred = null; if (d) { d.prompt(); Promise.resolve(d.userChoice).catch(() => { }); } injectInstall(); }
  else if (k === 'install-x') { try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) { } iosActive = false; const n = document.getElementById('sh-install'); if (n) n.remove(); }
});
document.addEventListener('change', e => {
  const el = e.target; if (!el.matches || !el.matches('input[data-sh="tick"]')) return;
  const set = ticksLoad(el.dataset.key), i = Number(el.dataset.i);
  if (el.checked) set.add(i); else set.delete(i);
  ticksSave(el.dataset.key, set); const lab = el.closest('.sh-item'); if (lab) lab.classList.toggle('done', el.checked); updateLeft();
});
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; const t = T(); if (t && t.S && t.S.plan && document.body.classList.contains('fridge-on') && !document.getElementById('sh-install')) injectInstall(); });
window.addEventListener('appinstalled', () => { deferred = null; iosActive = false; const n = document.getElementById('sh-install'); if (n) n.remove(); });

/* ---------- Stiliai ---------- */
const css = document.createElement('style'); css.textContent = `
#sh-sheet{position:fixed;inset:0;z-index:90}
.sh-ov{position:absolute;inset:0;background:rgba(40,25,15,.42)}
.sh-panel{position:absolute;left:0;right:0;bottom:0;max-width:640px;margin:0 auto;background:var(--bg);border-radius:24px 24px 0 0;padding:18px 18px calc(16px + var(--safe-b));max-height:88vh;overflow:auto;box-shadow:0 -10px 30px rgba(60,30,10,.2);animation:shup .2s ease}
@keyframes shup{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}
.sh-panel h2{margin:0 0 4px;font-size:20px;letter-spacing:-.01em}.sh-panel p{margin:0 0 12px}
.sh-opt{display:flex;align-items:center;gap:14px;width:100%;min-height:62px;text-align:left;border:0;background:var(--card);border-radius:16px;box-shadow:var(--shadow);padding:10px 14px;margin:8px 0;cursor:pointer}
.sh-opt b{display:block;font-size:16px}.sh-opt small{display:block;font-size:13px;color:var(--muted);font-weight:500;line-height:1.3}
.sh-oi{font-size:26px;width:34px;text-align:center;flex:none}
body.sh-sheet-on{overflow:hidden}
.sh-below{margin:14px 0 0}
.sh-note,.sh-like{display:flex;align-items:flex-start;gap:10px;padding:12px 12px 12px 16px}.sh-note{background:var(--green-soft)}.sh-like{background:var(--brand-soft)}
.sh-note .xbtn,.sh-like .xbtn{flex:none;min-width:44px;min-height:44px}
@media (prefers-reduced-motion:reduce){.sh-panel{animation:none}}
.sh-install{display:flex;align-items:center;gap:10px;background:var(--amber-soft);padding:12px 12px 12px 16px}
.sh-install .xbtn{flex:none;min-width:44px;min-height:44px}
.sh-banner{display:block;margin:10px 0 4px;padding:12px 16px;border-radius:16px;background:linear-gradient(140deg,#a94e2a,#cf7a45);color:#fff;box-shadow:0 6px 16px rgba(194,86,43,.25)}
.sh-banner b{display:block;font-size:16px}.sh-banner span{display:block;font-size:13px;opacity:.92;margin-top:2px}
.sh-price{font:700 24px/1.2 Georgia,"Times New Roman",serif;color:var(--brand-d);margin:4px 0 6px}
.sh-item{display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 14px;margin:6px 0;background:var(--card);border-radius:14px;box-shadow:var(--shadow);cursor:pointer}
.sh-item input{width:24px;height:24px;flex:none;accent-color:var(--green)}
.sh-n{display:block;font-weight:650}.sh-q{display:block;font-size:13px;color:var(--muted)}
.sh-item.done .sh-n{text-decoration:line-through;opacity:.55}.sh-item.done .sh-q{opacity:.55}
.sh-meal{display:flex;align-items:center;gap:10px;min-height:52px;padding:10px 14px;margin:6px 0;background:var(--card);border-radius:14px;box-shadow:var(--shadow)}
.sh-ml{flex:none;width:88px;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--muted)}
.sh-mn{flex:1;font-weight:650}.sh-go{color:var(--brand);font-size:22px}.sh-meal.off{opacity:.6}
.sh-head .row{align-items:flex-start;gap:12px}#sh-left{white-space:nowrap}
.sh-cta{text-align:center}.sh-cta p{margin:4px 0 12px}
#fridge{display:none}
@media print{
 #sh-sheet{display:none!important}
 @page{size:A4;margin:11mm}
 body.fridge-on > *:not(#fridge){display:none!important}
 body.fridge-on #fridge{display:flex!important;flex-direction:column;height:274mm;color:#3a2113;font:11pt/1.3 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact;page-break-inside:avoid;break-inside:avoid;overflow:hidden}
 #fridge .fr-top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1.2mm solid #b85a32;padding-bottom:3mm;margin-bottom:4mm}
 #fridge .fr-brand{font-size:10pt;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#96441f}
 #fridge h1{margin:1mm 0 0;font:700 30pt/1.1 Georgia,"Noto Serif","Times New Roman",serif;color:#3a2113}
 #fridge .fr-price{text-align:right}#fridge .fr-price span{display:block;font-size:9pt;color:#5e4a3c}#fridge .fr-price b{font:700 24pt/1 Georgia,"Noto Serif",serif;color:#96441f}
 #fridge .fr-grid{flex:1;min-height:0;display:grid;gap:1.4mm}
 #fridge .fr-h{background:#b85a32;color:#fff;font-weight:700;font-size:10.5pt;padding:2mm 3mm;border-radius:2mm;display:flex;align-items:center}
 #fridge .fr-d{background:#f8e2d3;color:#96441f;font-weight:700;font-size:11pt;padding:0 3mm;border-radius:2mm;display:flex;align-items:center}
 #fridge .fr-c{background:#fbf4ea;font-size:10.5pt;font-weight:600;padding:1.5mm 3mm;border-radius:2mm;display:flex;align-items:center;overflow:hidden}
 #fridge .fr-foot{display:flex;align-items:center;gap:5mm;margin-top:4mm;padding-top:3mm;border-top:.3mm solid #ccb79c;font-size:9.5pt}
 #fridge .fr-qr{width:24mm;height:24mm;flex:none}#fridge .fr-qr svg{width:100%;height:100%;display:block}
 #sh-sheet{display:none!important}
 #fridge .fr-site{text-align:center;font-size:8pt;color:#5e4a3c;margin-top:2.5mm}
 #fridge small{color:#5e4a3c;font-size:8.5pt}
}`;
document.head.appendChild(css);

window.__share = { view, after, pack, unpack, encodeList, decodeList, listLink, planLink, planData, recipeLink, makeMenuCanvas, menuImageBlob, shareMenuImage, shareMenuText, shareListText, importPlan, likeShare, LIKE_TEXT, openSheet, closeSheet, menuText, shareListLink, sharePlanLink, shareRecipeLink, fridgeHtml, APP_URL, MAX_URL, get deferred() { return deferred; } };
})();
