/* Savaitės stalas – Kūčių stalas: 12 patiekalų, kiekiai pagal žmonių skaičių ir pirkinių sąrašas.
 * Viskas vyksta naršyklėje. Prisijungia prie app.js per window.__stalas ir kabliukus window.__kucios.view / after. */
(function () {
'use strict';
const APP_URL = 'https://laysiakas.github.io/savaites-stalas/';
const SIGN = '\n\nSudaryta su nemokama šeimos valgiaraščio planuokle „Savaitės stalas“: ' + APP_URL;
const KEY = 'savaites-stalas-kucios-v1';
const T = () => window.__stalas;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (x, d = 0) => new Intl.NumberFormat('lt-LT', { maximumFractionDigits: d }).format(x);
const eur = x => new Intl.NumberFormat('lt-LT', { style: 'currency', currency: 'EUR' }).format(x || 0);
const plw = (n, one, few, many) => { n = Math.abs(Math.round(n)); const l = n % 10, t = n % 100; return l === 1 && t !== 11 ? one : (l === 0 || (t >= 11 && t <= 19)) ? many : few; };

/* Tradicinis 12 patiekalų rinkinys. Receptai paimti iš duomenų pagal id. */
const DISHES = [
  { id: 'silkes-uzkandis', emoji: '🐟', label: 'Silkė su svogūnais' },
  { id: 'silke-su-morkomis', emoji: '🥕' },
  { id: 'silke-pataluose', emoji: '🥗', note: 'Ne griežtai pasninkinis: su majonezu ir kiaušiniais' },
  { id: 'kuciu-vinegretas', emoji: '🟣' },
  { id: 'raugintu-kopustu-salotos', emoji: '🥬' },
  { id: 'kuciu-grybai-su-svogunais', emoji: '🍄' },
  { id: 'kuciu-barsciai-su-ausytemis', emoji: '🍲' },
  { id: 'kepta-zuvis-su-bulvemis', emoji: '🐠', label: 'Kepta žuvis su bulvėmis' },
  { id: 'naminiai-kuciukai', emoji: '🥯' },
  { id: 'aguonu-pienas', emoji: '🥛' },
  { id: 'spanguoliu-kisielius', emoji: '🍒' },
  { id: 'dziovintu-vaisiu-kompotas', emoji: '🍐' }
];
/* Be patiekalų – ruginė duona prie stalo. */
const EXTRAS = [{ id: 'rugins-duona', perPerson: 80, label: 'prie stalo' }];
const CATS = [['darzoves', 'Daržovės ir vaisiai'], ['mesa', 'Žuvis'], ['pieno', 'Pieno produktai'], ['kiausiniai', 'Kiaušiniai'], ['duona', 'Duona'], ['kruopos', 'Miltai, kruopos ir aguonos'], ['konservai', 'Konservai'], ['prieskoniai', 'Aliejus ir prieskoniai'], ['kita', 'Kita']];

/* ---------- Sezonas: 1–26 gruodžio ---------- */
function seasonOn(d) { d = d || new Date(); return d.getMonth() === 11 && d.getDate() >= 1 && d.getDate() <= 26; }

/* ---------- Būsena ---------- */
let K = { people: null, home: {}, skip: {} };
try { const j = JSON.parse(localStorage.getItem(KEY) || '{}'); if (j && typeof j === 'object') K = Object.assign(K, j); } catch (e) { }
if (!K.home || typeof K.home !== 'object') K.home = {};
if (!K.skip || typeof K.skip !== 'object') K.skip = {};
const saveK = () => { try { localStorage.setItem(KEY, JSON.stringify(K)); } catch (e) { } };
const people = () => { const n = Math.round(Number(K.people)); if (n >= 1 && n <= 40) return n; const m = T() && T().S && T().S.members ? T().S.members.length : 0; return m >= 1 ? Math.min(m, 40) : 4; };

/* ---------- Duomenys ---------- */
function dishes() {
  const t = T(); if (!t || !t.DB) return [];
  const byId = {}; t.DB.recipes.forEach(r => { byId[r.id] = r; });
  const f = t.familyFilters();
  return DISHES.map(d => {
    const r = byId[d.id]; if (!r) return null;
    return { d, r, name: d.label || r.name, bad: t.whyNot(r, f) };
  }).filter(Boolean);
}
const catName = id => (CATS.find(c => c[0] === id) || CATS[CATS.length - 1])[1];
const isHome = g => (g.id in K.home) ? !!K.home[g.id] : ((t => t && t.S && t.S.home && (g.id in t.S.home) ? !!t.S.home[g.id] : !!g.pantry)(T()));
function fmtQty(q, unit) {
  if (unit === 'vnt') { const n = Math.ceil(q - 1e-9); return n + ' vnt.'; }
  if (unit === 'ml') return q >= 1000 ? nf(q / 1000, 1) + ' l' : nf(Math.round(q / 5) * 5 || Math.round(q)) + ' ml';
  return q >= 1000 ? nf(q / 1000, 1) + ' kg' : nf(q >= 20 ? Math.round(q / 5) * 5 : Math.round(q * 10) / 10) + ' g';
}
function compute() {
  const t = T(); const n = people(); const ds = dishes();
  const need = new Map();
  ds.forEach(x => { if (K.skip[x.r.id]) return; x.r.items.forEach(it => need.set(it.id, (need.get(it.id) || 0) + it.qty * n)); });
  EXTRAS.forEach(e => { if (t.DB.ings[e.id]) need.set(e.id, (need.get(e.id) || 0) + e.perPerson * n); });
  const rows = [];
  need.forEach((q, id) => {
    const g = t.DB.ings[id]; if (!g) return;
    const packs = Math.max(1, Math.ceil(q / g.packSize - 1e-9));
    rows.push({ g, q, packs, home: isHome(g) });
  });
  const totals = {}; t.STORES.forEach(s => { totals[s.id] = rows.reduce((a, r) => a + (r.home ? 0 : r.packs * (r.g.prices[s.id] || 0)), 0); });
  let store = null;
  try { store = t.activeStore(totals); } catch (e) { }
  if (!store) store = t.STORES.reduce((b, s) => totals[s.id] < totals[b.id] ? s : b, t.STORES[0]);
  return { n, ds, rows, totals, store, total: totals[store.id], pref: !!(t.prefStore && t.prefStore()) };
}
const rowLine = r => 'Pirkti: ' + r.packs + ' × ' + (r.g.packLabel || fmtQty(r.g.packSize, r.g.unit)) + ' · Receptams: ' + fmtQty(r.q, r.g.unit);

/* ---------- Vaizdas ---------- */
function build() {
  const t = T();
  if (!t || !t.ready) return '<div class="loading">Kraunama…</div>';
  const c = compute(); const n = c.n;
  const f = t.familyFilters(); const pills = t.restrPills(f);
  const badList = c.ds.filter(x => x.bad.length && !K.skip[x.r.id]);
  const left = c.rows.filter(r => !r.home);
  const used = c.ds.filter(x => !K.skip[x.r.id]).length;
  let h = '';
  h += `<div class="kc-hero fade"><div class="kc-ic" aria-hidden="true">🕯️</div><div><h2>Kūčių stalas</h2><p>Tradiciškai pasninkinė Kūčių vakarienė – 12 patiekalų be mėsos, pieno ir kiaušinių. Čia rasite visą rinkinį, kiekius pagal žmonių skaičių ir bendrą pirkinių sąrašą.</p></div></div>`;
  h += `<div class="card fade kc-people"><div class="row between"><div><b>Žmonių prie stalo</b><div class="tiny muted" id="kc-pnote">${K.people ? 'Pakeista jūsų' : 'Pagal šeimos dydį nustatymuose'}</div></div>
    <div class="stepper"><button type="button" data-kc="people" data-d="-1" aria-label="Mažiau žmonių">−</button><input class="kc-num" id="kc-n" type="number" inputmode="numeric" min="1" max="40" value="${n}" aria-label="Žmonių skaičius"><button type="button" data-kc="people" data-d="1" aria-label="Daugiau žmonių">+</button></div></div></div>`;
  if (pills.length) {
    h += `<div class="card fade kc-fam ${badList.length ? 'warn' : ''}"><b>Jūsų šeimos apribojimai:</b> <span>${esc(pills.join(', '))}</span>` +
      (badList.length ? `<p class="small" style="margin:8px 0 0">⚠ ${badList.length} ${plw(badList.length, 'patiekalas gali netikti', 'patiekalai gali netikti', 'patiekalų gali netikti')}. Jie pažymėti žemiau – galite juos palikti arba išjungti iš sąrašo.</p>` : '<p class="small" style="margin:8px 0 0">✓ Pažymėti patiekalai jūsų apribojimų neviršija, bet etiketes vis tiek patikrinkite.</p>') + '</div>';
  }
  h += `<h3 class="kc-sec">Patiekalai <span class="muted">(${used} iš ${c.ds.length})</span></h3><ol class="kc-dishes">`;
  c.ds.forEach((x, i) => {
    const r = x.r; const off = !!K.skip[r.id];
    const tags = [];
    if (x.bad.length) tags.push(`<span class="tag bad">⚠ Netinka: ${esc(x.bad.join(', '))}</span>`);
    if (x.d.note) tags.push(`<span class="tag warn">${esc(x.d.note)}</span>`);
    if (!r.allergenVerified) tags.push('<span class="tag warn">Patikrinkite etiketes</span>');
    h += `<li class="kc-dish ${off ? 'off' : ''} ${x.bad.length ? 'bad' : ''}"><a class="kc-open" href="#/receptas/${encodeURIComponent(r.id)}"><span class="kc-no">${i + 1}</span><span class="kc-em" aria-hidden="true">${x.d.emoji}</span><span class="kc-tx"><b>${esc(x.name)}</b><span class="tiny muted">${r.time ? r.time + ' min. · ' : ''}${nf(r.kcal)} kcal porcijai</span>${tags.length ? `<span class="chips kc-tags">${tags.join('')}</span>` : ''}</span></a>
      <button type="button" class="kc-sw ${off ? '' : 'on'} no-print" data-kc="skip" data-id="${esc(r.id)}" role="switch" aria-checked="${off ? 'false' : 'true'}" aria-label="${off ? 'Įtraukti' : 'Išjungti'}: ${esc(x.name)}"><span>${off ? '' : '✓'}</span></button></li>`;
  });
  h += '</ol>';
  h += `<div class="card fade kc-cost"><div class="row between" style="align-items:flex-end"><div><div class="tiny muted">Orientacinė kaina ${n} ${plw(n, 'žmogui', 'žmonėms', 'žmonių')}</div><div class="kc-price">~${eur(c.total)}</div></div><div class="tiny muted" style="text-align:right">${esc(c.store.name)}${c.pref ? '' : ' (pigiausia)'}<br>~${eur(c.total / n)} žmogui</div></div>
    <p class="tiny muted" style="margin:8px 0 0">Skaičiuojamos pilnos pakuotės, be prekių, kurias jau turite namie. Kainos apytikslės, daugiausia įverčiai – parduotuvėje gali skirtis. ${esc(t.priceNote())}</p></div>`;
  h += `<h3 class="kc-sec">Pirkinių sąrašas <span class="muted">(liko ${left.length})</span></h3><p class="small muted" style="margin:0 2px 6px">Pažymėkite „Jau turiu namie“ tai, ką jau turite – į kainą tokios prekės neįskaičiuojamos. Į sąrašą įtraukta ir ruginė duona prie stalo.</p>`;
  CATS.forEach(([cid, cname]) => {
    const list = c.rows.filter(r => r.g.cat === cid).sort((a, b) => a.g.name.localeCompare(b.g.name, 'lt'));
    if (!list.length) return;
    h += `<div class="cat">${esc(cname)}</div>`;
    list.forEach(r => {
      const g = r.g;
      h += `<div class="item kc-item ${r.home ? 'done' : ''}"><button type="button" class="check no-print" data-kc="home" data-id="${esc(g.id)}" role="checkbox" aria-checked="${r.home ? 'true' : 'false'}" aria-label="Jau turiu namie: ${esc(g.name)}">${r.home ? '✓' : ''}</button>
        <span class="kc-box print-only" aria-hidden="true">${r.home ? '✓' : ''}</span>
        <div class="grow"><b>${esc(g.name)}</b><div class="tiny muted">${esc(rowLine(r))}</div></div><div class="kc-ir"><span class="small">${r.home ? '<span class="tag ok">Turiu namie</span>' : eur(r.packs * (g.prices[c.store.id] || 0))}</span></div></div>`;
    });
  });
  h += `<div class="row kc-actions no-print" style="gap:8px;margin:16px 0 0"><button type="button" class="btn grow" data-kc="share">📤 Dalintis</button><button type="button" class="btn ghost grow" data-kc="print">🖨️ Spausdinti</button></div>
   <div class="disc fade" style="margin-top:14px"><span>⚠️</span><div>Alergenus ir sudėtį visada patikrinkite pagal etiketes. Paruoštos prekės (pavyzdžiui, silkės filė, rauginti kopūstai ar agurkai) gali turėti pėdsakų ar priedų, kurių programėlė nežino. Jei alergija sunki, vadovaukitės gydytojo nurodymais.</div></div>
   <p class="kc-foot print-only">Sudaryta su nemokama šeimos valgiaraščio planuokle „Savaitės stalas“: ${APP_URL}</p>`;
  return `<div id="kc-root" class="kc"><div class="kc-printhead print-only"><h2>Kūčių stalas – ${n} ${plw(n, 'žmogui', 'žmonėms', 'žmonių')}</h2></div>${h}</div>`;
}
function textOut() {
  const c = compute(); const n = c.n;
  const out = [`Kūčių stalas (${n} ${plw(n, 'žmogui', 'žmonėms', 'žmonių')})`, '', 'Patiekalai:'];
  c.ds.filter(x => !K.skip[x.r.id]).forEach((x, i) => out.push((i + 1) + '. ' + x.name + (x.d.note ? ' (' + x.d.note.charAt(0).toLowerCase() + x.d.note.slice(1) + ')' : '')));
  out.push('', 'Pirkinių sąrašas (orientacinė kaina ~' + eur(c.total) + '):');
  CATS.forEach(([cid, cname]) => {
    const l = c.rows.filter(r => r.g.cat === cid && !r.home).sort((a, b) => a.g.name.localeCompare(b.g.name, 'lt'));
    if (!l.length) return;
    out.push('', cname + ':');
    l.forEach(r => out.push('☐ ' + r.g.name + ' – ' + r.packs + ' × ' + (r.g.packLabel || fmtQty(r.g.packSize, r.g.unit))));
  });
  return out.join('\n') + SIGN;
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { }
  try { const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
}
async function share() {
  const text = textOut();
  if (navigator.share) { try { await navigator.share({ title: 'Kūčių stalas', text }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'abort'; } }
  const ok = await copyText(text);
  try { T().toast(ok ? 'Nukopijuota' : 'Nepavyko nukopijuoti'); } catch (e) { }
  return ok ? 'copied' : 'fail';
}
function paint() { const el = document.getElementById('kc-root'); if (!el) return; const ae = document.activeElement; const wasNum = ae && ae.id === 'kc-n'; el.outerHTML = build(); if (wasNum) { const n = document.getElementById('kc-n'); if (n) n.focus(); } }
function setPeople(v) { v = Math.round(Number(v)); if (!(v >= 1)) v = 1; if (v > 40) v = 40; K.people = v; saveK(); paint(); }

document.addEventListener('click', e => {
  const el = e.target.closest('[data-kc]'); if (!el) return;
  const a = el.dataset.kc;
  if (a === 'people') { e.preventDefault(); setPeople(people() + Number(el.dataset.d)); }
  else if (a === 'home') { e.preventDefault(); const g = T().DB.ings[el.dataset.id]; if (g) { K.home[g.id] = !isHome(g); saveK(); paint(); } }
  else if (a === 'skip') { e.preventDefault(); const id = el.dataset.id; if (K.skip[id]) delete K.skip[id]; else K.skip[id] = true; saveK(); paint(); }
  else if (a === 'share') { e.preventDefault(); share(); }
  else if (a === 'print') { e.preventDefault(); window.print(); }
});
document.addEventListener('change', e => { if (e.target && e.target.id === 'kc-n') setPeople(e.target.value); });

/* ---------- Sezoninė kortelė plano / pradžios ekrane ---------- */
function injectCard() {
  const old = document.getElementById('kc-card'); if (old) old.remove();
  if (!seasonOn()) return;
  const app = document.getElementById('app'); if (!app) return;
  app.insertAdjacentHTML('afterbegin', `<a class="card fade kc-card no-print" id="kc-card" href="#/kucios"><span class="kc-ic" aria-hidden="true">🕯️</span><span class="grow"><b>Kūčių stalas: 12 patiekalų ir pirkinių sąrašas</b><span class="small muted">Kūčios – gruodžio 24 d.</span></span><span class="kc-go" aria-hidden="true">›</span></a>`);
}

/* ---------- Kabliukai app.js ---------- */
function loadCss() {
  if (document.getElementById('kc-css')) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'kucios.css'; l.id = 'kc-css'; document.head.appendChild(l);
}
loadCss();
function view(p) { return p === 'kucios' ? build() : null; }
function after(p) {
  if (p === 'kucios') { const b = document.getElementById('back'); if (b) b.hidden = false; document.title = 'Kūčių stalas – Savaitės stalas'; }
  else if (p === 'planas') injectCard();
}
window.__kucios = { view, after, seasonOn, build, textOut, DISHES };
})();
