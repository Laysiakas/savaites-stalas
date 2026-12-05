'use strict';
const plw = (n, one, few, many) => { n = Math.abs(Math.round(n)); const l = n % 10, t = n % 100; return l === 1 && t !== 11 ? one : (l === 0 || (t >= 11 && t <= 19)) ? many : few; };
/* Savaitės stalas – v1. Viskas veikia naršyklėje, duomenys saugomi localStorage. */
(function () {
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const money = new Intl.NumberFormat('lt-LT', { style: 'currency', currency: 'EUR' });
const eur = x => money.format(x || 0);
const num = (x, d = 0) => new Intl.NumberFormat('lt-LT', { maximumFractionDigits: d }).format(x);

const PLAY_TWA_KEY = 'sst_play_twa';
const PLAY_TWA_REF = 'android-app://lt.laysiakas.savaitesstalas';
function detectPlayTwa() {
  try {
    if (new URLSearchParams(location.search).get('src') === 'play') {
      sessionStorage.setItem(PLAY_TWA_KEY, '1');
      localStorage.setItem(PLAY_TWA_KEY, '1');
    }
    if (String(document.referrer || '').startsWith(PLAY_TWA_REF)) {
      sessionStorage.setItem(PLAY_TWA_KEY, '1');
      localStorage.setItem(PLAY_TWA_KEY, '1');
    }
  } catch (e) { /* inkognito ar uždrausta saugykla */ }
}
function isPlayTwa() {
  detectPlayTwa();
  try {
    return sessionStorage.getItem(PLAY_TWA_KEY) === '1' || localStorage.getItem(PLAY_TWA_KEY) === '1';
  } catch (e) {
    return false;
  }
}
detectPlayTwa();

const MEALS = [
  { id: 'pusryciai', name: 'Pusryčiai', alias: ['breakfast', 'pusryciai', 'pusryčiai'] },
  { id: 'pietus', name: 'Pietūs', alias: ['lunch', 'pietus', 'pietūs'] },
  { id: 'vakariene', name: 'Vakarienė', alias: ['dinner', 'vakariene', 'vakarienė', 'supper'] },
  { id: 'uzkandis', name: 'Užkandis', alias: ['snack', 'uzkandis', 'užkandis', 'uzkandziai', 'užkandžiai'] }
];
const MEAL_NAME = Object.fromEntries(MEALS.map(m => [m.id, m.name]));
const DAYS = ['Pirmadienis', 'Antradienis', 'Trečiadienis', 'Ketvirtadienis', 'Penktadienis', 'Šeštadienis', 'Sekmadienis'];
const DAYS_SHORT = ['Pr', 'An', 'Tr', 'Kt', 'Pn', 'Št', 'Sk'];
const STORES = [{ id: 'maxima', name: 'Maxima' }, { id: 'lidl', name: 'Lidl' }, { id: 'iki', name: 'Iki' }, { id: 'rimi', name: 'Rimi' }, { id: 'norfa', name: 'Norfa' }];
const ALLERGENS = [
  { id: 'gluten', name: 'Glitimas', free: 'be glitimo', alias: ['gluten', 'gliutenas', 'glitimas', 'kvieciai', 'wheat'] },
  { id: 'milk', name: 'Pienas', free: 'be pieno', alias: ['milk', 'pienas', 'pieno', 'laktoze', 'dairy', 'lactose'] },
  { id: 'egg', name: 'Kiaušiniai', free: 'be kiaušinių', alias: ['egg', 'eggs', 'kiausiniai', 'kiausinis'] },
  { id: 'peanuts', name: 'Žemės riešutai', free: 'be žemės riešutų', alias: ['peanut', 'peanuts', 'zemes riesutai', 'zemes riesutas', 'arachisas'] },
  { id: 'nuts', name: 'Medžių riešutai', free: 'be medžių riešutų', alias: ['nuts', 'nut', 'tree nuts', 'tree nut', 'riesutai', 'riesutas', 'medziu riesutai'] },
  { id: 'fish', name: 'Žuvis', free: 'be žuvies', alias: ['fish', 'zuvis'] },
  { id: 'sesame', name: 'Sezamas', free: 'be sezamo', alias: ['sesame', 'sezamas'] },
  { id: 'soy', name: 'Soja', free: 'be sojos', alias: ['soy', 'soja', 'soya'] },
  { id: 'shellfish', name: 'Vėžiagyviai', free: 'be vėžiagyvių', alias: ['shellfish', 'crustaceans', 'vezegyviai', 'moliuskai', 'molluscs'] },
  { id: 'celery', name: 'Salierai', free: 'be salierų', alias: ['celery', 'salierai'] },
  { id: 'mustard', name: 'Garstyčios', free: 'be garstyčių', alias: ['mustard', 'garstycios'] }
];
const ALG = Object.fromEntries(ALLERGENS.map(a => [a.id, a]));
const ALG_ALIAS = {}; ALLERGENS.forEach(a => a.alias.forEach(x => ALG_ALIAS[norm(x)] = a.id));
const DIETS = [
  { id: 'nopork', name: 'Be kiaulienos', free: 'be kiaulienos' }
];
const GOALS = [{ id: 'none', name: 'Jokio' }, { id: 'lose', name: 'Numesti svorio' }, { id: 'gain', name: 'Auginti raumenis' }];
function CATS_IDS_OK(c) { return ['darzoves', 'pieno', 'kiausiniai', 'mesa', 'duona', 'kruopos', 'konservai', 'prieskoniai', 'kita'].includes(c); }
const CAT_ORDER = ['darzoves', 'mesa', 'pieno', 'kiausiniai', 'duona', 'kruopos', 'konservai', 'prieskoniai', 'kita'];
const CATS = [
  ['kiausiniai', 'Kiaušiniai', /kiausin/],
  ['konservai', 'Konservai', /konservuot|avinzirn|pupeles|kukuruz|alyvuog(?![a-z]* aliej)|tunas/],
  ['duona', 'Duona', /duona|batonas|tortilij/],
  ['prieskoniai', 'Aliejai ir prieskoniai', /aliej|cukrus|pomidoru pasta|prieskon|zolel|kurkum|kumin|aitri.* paprik|imbier|mieles|druska|pipir|kmyn|majoran|mairun|^malta paprika|cinamon|lauro|vanilin|kepimo|actas|garstyc|sultinio|soju padaz/],
  ['darzoves', 'Daržovės ir vaisiai', /agurk(?!ai raug)|bulv(?!iu krakmol)|burok|cesnak|citrin|kopust|krap|mork|paprikos|saldziosios|petraz|grybai|pievagryb|pomidorai$|salier|svogun|rugstyn|zirneliai|obuol|banan|cukinij|spinat|uogos/],
  ['pieno', 'Pieno produktai', /pien|kefyr|griet|sviest|suris|varsk|jogurt|mocarel/],
  ['mesa', 'Mėsa ir žuvis', /kiaul|jaut|vist|sonin|zarn|fars|malta mesa|desrel|silk|upetak|zuv|lasis|menk|krevet/],
  ['kruopos', 'Kruopos ir makaronai', /aviz|grik|ryz|makaron|milt|manu|perlin|dziuves|zirniai|krakmol|lesiai|lakst/],
  ['kita', 'Kita', /.*/]
];
const PANTRY_DEFAULT = /^(druska|malti juodieji pipirai|pipirai|lauro lapai|kmynai|majoranas|mairunas|mairūnas|malta paprika|cinamonas|vanilinis cukrus|kepimo milteliai|actas)$/;
const EMOJI = [[/saltibar/, '🩷'], [/kose|kosė/, '🥣'], [/blyn|varskeciai|lietin|sirnik/, '🥞'], [/omlet|kiausin/, '🍳'], [/sumust/, '🥪'],
  [/sriub|barsc/, '🍲'], [/silk|zuv|upetak|lasis|menk/, '🐟'], [/krevet/, '🍤'], [/koldun|virtin/, '🥟'], [/makaron/, '🍝'], [/cepelin|kugel|bulv/, '🥔'],
  [/vistien/, '🍗'], [/kotlet|maltin|kiaulien|jautien/, '🍖'], [/plov/, '🍛'], [/kopust|balandel/, '🥬'], [/grib|gryb/, '🍄'], [/vedar|desrel/, '🌭'],
  [/zirni|pupel|avinzirn|lesi/, '🫘'], [/apkep/, '🥧'], [/troskin/, '🥘'], [/grik|ryz/, '🍚'], [/tofu/, '🥢'], [/uog|glotn/, '🍓'], [/obuol/, '🍏'], [/banan/, '🍌']];

/* ---------- Saugykla ---------- */
const KEY = 'savaites-stalas-v1';
const defaults = () => ({ started: false, onboarded: false, members: [], budget: 90, prefStore: '', hintSeen: false, meals: ['pusryciai', 'pietus', 'vakariene'], days: [0, 1, 2, 3, 4, 5, 6], plan: null, ticks: {}, home: {}, stale: false, quick: { bf: true, dn: true }, theme: '', favs: [], custom: [], hide: {}, hideFor: '', hideWeek: '' });
let S;
try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = defaults(); }
if (!Array.isArray(S.custom)) S.custom = [];
S.custom = S.custom.filter(c => c && typeof c.name === 'string' && c.name.trim()).map(c => ({ id: String(c.id || Math.random().toString(36).slice(2, 9)), name: c.name.trim().slice(0, 60), qty: String(c.qty || '').slice(0, 30), cat: CATS_IDS_OK(c.cat) ? c.cat : 'kita', done: !!c.done }));
if (!S.hide || typeof S.hide !== 'object') S.hide = {};
if (!['lietuviu', 'italu', 'azijos', 'meksikieciu', 'graiku', 'indu'].includes(S.theme)) S.theme = '';
if (!Array.isArray(S.favs)) S.favs = [];
if (!STORES.some(s => s.id === S.prefStore)) S.prefStore = '';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
const uid = () => Math.random().toString(36).slice(2, 9);

/* ---------- Duomenų adapteris ---------- */
let DB = { ings: {}, recipes: [], source: '', hasMeal: {} };
const pick = (o, keys) => { for (const k of keys) if (o && o[k] != null && o[k] !== '') return o[k]; return undefined; };
const asArr = j => Array.isArray(j) ? j : (j && (j.recipes || j.receptai || j.ingredients || j.ingredientai || j.items || j.data)) || (j && typeof j === 'object' ? Object.entries(j).map(([k, v]) => Object.assign({ id: k }, v)) : []);
function unitInfo(u) {
  const n = norm(u);
  if (['kg', 'kilogramas', 'kilogramai'].includes(n)) return { u: 'g', f: 1000 };
  if (['l', 'litras', 'litrai', 'ltr'].includes(n)) return { u: 'ml', f: 1000 };
  if (['ml', 'mililitrai'].includes(n)) return { u: 'ml', f: 1 };
  if (['vnt', 'vnt.', 'pcs', 'pc', 'piece', 'pieces', 'unit', 'units', 'vienetai', 'skiltele'].includes(n)) return { u: 'vnt', f: 1 };
  if (['dl'].includes(n)) return { u: 'ml', f: 100 };
  return { u: 'g', f: 1 };
}
function parseAllergens(v) {
  const out = new Set();
  const list = Array.isArray(v) ? v : (typeof v === 'string' ? v.split(/[,;]/) : (v && typeof v === 'object' ? Object.keys(v).filter(k => v[k]) : []));
  list.forEach(x => { const id = ALG_ALIAS[norm(x)]; if (id) out.add(id); });
  return out;
}
/* Saugumas: žemės riešutų sviestas ir pan. visada žymimas „žemės riešutai“, net jei duomenyse nurodyta tik „riešutai“. */
function peanutFix(set, n) { if (/zemes riesut|riesutu sviest|arachi|peanut/.test(n)) set.add('peanuts'); return set; }
function meatFrom(text) {
  const t = norm(text); const s = new Set();
  if (/pork|kiaul|sonin|desrel|vedar|zarnel|spirg|kumpi|sonkaul/.test(t)) s.add('pork');
  if (/beef|jaut/.test(t)) s.add('beef');
  if (/poultry|chicken|vist(?!u kiaus)|kalakut|antien|paukst/.test(t)) s.add('chicken');
  if (/fish|zuv|silk|upetak|lasis|menk|tunas|skumbr|merlang/.test(t)) s.add('fish');
  if (/shellfish|krevet|vezegyv|midij/.test(t)) s.add('shellfish');
  if (/meat|malta mesa/.test(t)) s.add('pork');
  return s;
}
const NAME_OVERRIDE = {};
function adaptIngredient(o) {
  const id = String(pick(o, ['id', 'key', 'slug', 'kodas']) || norm(pick(o, ['name_lt', 'name', 'pavadinimas'])).replace(/ /g, '-'));
  const name = NAME_OVERRIDE[id] || String(pick(o, ['name_lt', 'pavadinimas', 'name', 'title']) || id);
  const ui = unitInfo(pick(o, ['unit', 'vienetas', 'matas', 'base_unit']) || 'g');
  let pack = Number(pick(o, ['pack_size', 'packSize', 'pakuote', 'pakuotes_dydis', 'package_size']) || (o.pack && (o.pack.size || o.pack.qty)) || 0);
  if (!(pack > 0)) pack = ui.u === 'vnt' ? 1 : 1000;
  const raw = pick(o, ['prices', 'kainos', 'price']) || {};
  const prices = {}, est = {}, pdates = {};
  STORES.forEach(st => {
    let v = (raw && typeof raw === 'object') ? raw[st.id] : raw;
    if (v == null) v = o[st.id] != null ? o[st.id] : o['price_' + st.id];
    let src = '';
    if (v && typeof v === 'object') { src = String(v.source || ''); const dd = v.checked_date || v.date; if (dd) pdates[st.id] = String(dd).slice(0, 10); v = pick(v, ['eur', 'price', 'kaina', 'value']); }
    v = Number(v);
    /* Tikra kaina – tik kai nurodytas šaltinis, kuris nėra „estimate“. Be šaltinio ar su „estimate“ – įvertis. */
    if (v > 0) { prices[st.id] = v; est[st.id] = !(src && src.toLowerCase() !== 'estimate'); }
  });
  const vals = Object.values(prices);
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  /* Trūkstama parduotuvės kaina užpildoma kitų vidurkiu, bet pažymima kaip įvertis. */
  STORES.forEach(st => { if (!(st.id in prices) && avg) { prices[st.id] = avg; est[st.id] = true; } });
  const odate = String(o.checked_date || o.price_date || '').slice(0, 10);
  const av = o.allergens_verified;
  const n = norm(name + ' ' + id);
  const catRaw = o.category ? norm(o.category) : '';
  let cat = (CATS.find(c => c[0] === catRaw) || CATS.find(c => c[2].test(norm(name))) || CATS[5])[0];
  if (catRaw === 'saldyti' || catRaw === 'konservai') cat = catRaw === 'saldyti' ? 'darzoves' : 'kita';
  return {
    id, name, unit: ui.u, packSize: pack * ui.f, packLabel: o.pack_label || '', prices, est, pdates, odate, priced: avg > 0,
    allergensVerified: (av === true || av === 'true') ? true : (av === false || av === 'false') ? false : null,
    allergens: peanutFix(parseAllergens(pick(o, ['allergens', 'alergenai'])), n),
    checkLabel: o.check_label === true || o.check_label === 'true',
    meat: o.meat ? meatFrom(o.meat) : (o.category ? new Set() : meatFrom(n)),
    kcal: Number(o.kcal) || 0, protein: Number(o.protein) || 0, cat,
    pantry: PANTRY_DEFAULT.test(norm(name))
  };
}
const CUISINES = [
  { id: 'lietuviu', name: 'Lietuviška', emoji: '🇱🇹' },
  { id: 'italu', name: 'Itališka', emoji: '🇮🇹' },
  { id: 'azijos', name: 'Azijietiška', emoji: '🥢' },
  { id: 'meksikieciu', name: 'Meksikietiška', emoji: '🇲🇽' },
  { id: 'graiku', name: 'Graikiška', emoji: '🇬🇷' },
  { id: 'indu', name: 'Indiška', emoji: '🇮🇳' }
];
const CUISINE_IDS = CUISINES.map(c => c.id);
const cuisineName = id => (CUISINES.find(c => c.id === id) || {}).name || '';
const cuisineEmoji = id => (CUISINES.find(c => c.id === id) || {}).emoji || '';
function parseCuisine(raw) {
  const n = norm(raw);
  if (!n || n === 'ivairi' || n === 'ivairus') return '';
  const aliases = {
    italu: 'italu italiska italian italy italijos',
    azijos: 'azijos azijietiska asian azia azijos virtuve',
    meksikieciu: 'meksikieciu meksikietiska mexican meksikos meksika',
    graiku: 'graiku graikiska greek graikijos graikija',
    indu: 'indu indiska indian indijos indija',
    lietuviu: 'lietuviu lietuviska lithuanian lietuvos lietuva'
  };
  return CUISINE_IDS.find(id => id === n || aliases[id].split(' ').includes(n)) || '';
}
/* Atsargi virtuvės atpažinimo taisyklė: tik aiškūs požymiai, kitaip – be žymos. Jei tinka kelios virtuvės, paliekama tuščia. */
function inferCuisine(name, items, ings, tags) {
  const nm = norm(name);
  const parts = [nm, ...(tags || []).map(norm)];
  (items || []).forEach(it => {
    parts.push(norm(it && it.id));
    const g = ings && it && ings[it.id];
    if (g) { parts.push(norm(g.name), norm(g.id)); }
  });
  const all = parts.join(' ');
  const hits = [];
  if (/(pica|lazanij|rizot|spage[ct]|karbonar|carbonar)/.test(nm) || /^(makaron)/.test(nm) || /\bmakaronai su\b/.test(nm)) hits.push('italu');
  if (/\bwok\b/.test(all) || (/\bryz/.test(all) && /soj[ou]s? padaz/.test(all))) hits.push('azijos');
  if (/(tortilij|burit|kesadil|quesadil|burrito|takos\b|nachos|\bnacos\b)/.test(all)) hits.push('meksikieciu');
  if (/graikisk|cacik|tzatziki/.test(all) || /^(fetos|feta)\b/.test(nm) || /\bfetos salot/.test(nm)) hits.push('graiku');
  if (/(^|\b)(karis|kario|kariu|masala|tikka|tandoor)/.test(all)) hits.push('indu');
  if (/(cepelin|saltibars|kugel|vedar|zemaiciu blyn)/.test(all)) hits.push('lietuviu');
  return hits.length === 1 ? hits[0] : '';
}
function adaptRecipe(o, ings, cmap) {
  const id = String(pick(o, ['id', 'slug', 'key']) || uid());
  const name = String(pick(o, ['name_lt', 'pavadinimas', 'name', 'title']) || 'Receptas');
  let mealsRaw = pick(o, ['meals', 'meal', 'valgymas', 'meal_type', 'type']) || [];
  if (!Array.isArray(mealsRaw)) mealsRaw = String(mealsRaw).split(/[,;]/);
  const meals = [...new Set(mealsRaw.map(x => (MEALS.find(m => m.alias.map(norm).includes(norm(x))) || {}).id).filter(Boolean))];
  const servings = Number(pick(o, ['servings', 'porcijos', 'portions'])) || 1;
  const items = [];
  (o.ingredients || o.ingredientai || []).forEach(x => {
    const iid = String(pick(x, ['ingredient_id', 'id', 'ingredientId', 'ingredientas']) || norm(pick(x, ['name', 'name_lt'])).replace(/ /g, '-'));
    let ing = ings[iid];
    if (!ing) { const nm = pick(x, ['name_lt', 'name']); ing = Object.values(ings).find(i => norm(i.name) === norm(nm || iid)); }
    const ui = unitInfo(pick(x, ['unit', 'vienetas']) || (ing ? ing.unit : 'g'));
    let qty = Number(pick(x, ['qty', 'amount', 'kiekis', 'quantity'])) || 0;
    qty = qty * ui.f;
    if (!ing) { const raw = pick(x, ['name_lt', 'name']) || iid.replace(/-/g, ' '); ing = adaptIngredient({ id: iid, name: raw.charAt(0).toUpperCase() + raw.slice(1), unit: ui.u, pack_size: qty || 1, allergens_verified: false }); ings[iid] = ing; }
    items.push({ id: ing.id, qty: qty / servings });
  });
  const allergens = parseAllergens(pick(o, ['allergens', 'alergenai']));
  items.forEach(it => ings[it.id].allergens.forEach(a => allergens.add(a)));
  /* Alergenų duomenų būsena: visi ingredientai patikrinti (allergens_verified) arba, jei lauko nėra, – receptas turi alergenų masyvą. */
  const ingVer = items.map(it => ings[it.id].allergensVerified);
  let allergenVerified;
  if (ingVer.some(v => v === false)) allergenVerified = false;
  else if (typeof o.allergens_verified === 'boolean') allergenVerified = o.allergens_verified;
  else if (ingVer.length && ingVer.every(v => v === true)) allergenVerified = true;
  else allergenVerified = Array.isArray(o.allergens || o.alergenai);
  /* Įvairovei: pagrindinis ingredientas, ankštiniai, pavadinimo šaknys, sezonas. */
  let mainIng = '', mq = 0;
  items.forEach(it => { const g = ings[it.id]; if (g.pantry || g.cat === 'prieskoniai' || /^(pienas|vanduo|aliejus|kvietiniai-miltai|cukrus|druska|sviestas|actas|pipirai)$/.test(g.id)) return; const q = g.unit === 'vnt' ? it.qty * 60 : it.qty; if (q > mq) { mq = q; mainIng = g.id; } });
  const nm0 = norm(name);
  const legume = /^(lesiai|pupeles|zirniai|avinzirniai)$/.test(mainIng) || /\b(lesi|pupel|avinzirn|zirniu)/.test(nm0);
  const nameKey = nm0.split(' ').filter(w => w.length >= 5).map(w => w.slice(0, 5)).filter(k => !/^(sriub|trosk|salot|apkep|kotle|blyna|blyne|sumus|makar|kepta|kepti|virta|virti|skani|greit|namin)$/.test(k));
  const seasonRaw = pick(o, ['season', 'sezonas']);
  const season = (Array.isArray(seasonRaw) ? seasonRaw : String(seasonRaw || '').split(/[,;]/)).map(norm).filter(Boolean);
  const tags = (o.tags || []).map(norm);
  let meat = new Set();
  tags.forEach(t => meatFrom(t.replace('contains ', '')).forEach(m => meat.add(m)));
  items.forEach(it => ings[it.id].meat.forEach(m => meat.add(m)));
  if (tags.includes('vegetarian') || tags.includes('vegan')) meat = new Set();
  if (allergens.has('fish')) meat.add('fish');
  if (allergens.has('shellfish')) meat.add('shellfish');
  /* sausumos mėsa pagal žymas IR ingredientus (nepaisant „vegetariška“ žymos) */
  const land = new Set();
  tags.forEach(t => meatFrom(t.replace('contains ', '')).forEach(m => { if (m === 'pork' || m === 'beef' || m === 'chicken') land.add(m); }));
  items.forEach(it => ings[it.id].meat.forEach(m => { if (m === 'pork' || m === 'beef' || m === 'chicken') land.add(m); }));
  let kcal = Number(pick(o, ['kcal', 'calories', 'kalorijos', 'kcal_per_serving']));
  let protein = Number(pick(o, ['protein_g', 'protein', 'baltymai', 'protein_per_serving']));
  if (!(kcal > 0) || !(protein >= 0) || isNaN(protein)) {
    let k = 0, p = 0;
    items.forEach(it => { const g = ings[it.id]; const f = g.unit === 'vnt' ? it.qty : it.qty / 100; k += f * g.kcal; p += f * g.protein; });
    if (!(kcal > 0)) kcal = Math.round(k); if (!(protein >= 0) || isNaN(protein)) protein = Math.round(p);
  }
  const nn = norm(name);
  const emoji = o.emoji || (EMOJI.find(e => e[0].test(nn)) || [0, '🍽️'])[1];
  const sourceUrl = recipeSourceUrl(pick(o, ['source_url', 'sourceUrl', 'saltinio_url', 'source_inspiration']));
  const prep = posInt(pick(o, ['prep_minutes', 'timeMin', 'time', 'laikas']));
  const cookRaw = pick(o, ['cook_minutes', 'cookMin']);
  const cookMin = (cookRaw === 0 || cookRaw === '0') ? 0 : posInt(cookRaw);
  let total = posInt(pick(o, ['total_minutes', 'totalMin']));
  if (!total) total = (prep && cookMin) ? prep + cookMin : (prep || cookMin || null);
  let cuisine = parseCuisine(pick(o, ['cuisine', 'virtuve', 'cuisine_id']));
  if (!cuisine) cuisine = (o.tags || []).map(parseCuisine).find(Boolean) || '';
  const mapped = parseCuisine((cmap || (typeof DB !== 'undefined' && DB.cuisineMap) || {})[id]);
  const inferred = inferCuisine(name, items, ings, tags);
  const cuisineSource = cuisine ? 'explicit' : (mapped ? 'map' : (inferred ? 'inferred' : ''));
  if (!cuisine) cuisine = mapped || inferred;
  return {
    id, name, emoji, meals, time: total || 0, cookMin, prepMin: prep,
    difficulty: normDifficulty(pick(o, ['difficulty_lt', 'difficulty', 'sudetingumas'])),
    tools: strList(pick(o, ['tools_lt', 'tools', 'irankiai'])), tips: strList(pick(o, ['tips_lt', 'tips', 'patarimai'])),
    items, steps: strList(pick(o, ['steps_lt', 'steps', 'zingsniai', 'instructions'])), kcal: kcal || 0, protein: protein || 0,
    baseServings: servings,
    defaultPool: o.default_pool !== false && o.default_pool !== 'false', allergens, allergenVerified, checkLabel: o.check_label === true || items.some(it => ings[it.id].checkLabel), mainIng, legume, nameKey, season, meat, land, tags, vegan: tags.includes('vegan'), sourceUrl, cuisine, cuisineSource
  };
}
function posInt(v) { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n) : null; }
function strList(v) {
  if (!v) return [];
  const arr = Array.isArray(v) ? v : String(v).split(/\r?\n/);
  return arr.map(x => (typeof x === 'string' || typeof x === 'number') ? String(x).trim() : '').filter(Boolean);
}
const DIFFS = ['Lengva', 'Vidutinė', 'Sudėtinga'];
function normDifficulty(v) { const n = norm(v); return DIFFS.find(d => norm(d) === n) || ''; }
function recipeSourceUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host !== 'lamaistas.lt') return '';
    return u.href;
  } catch (e) { return ''; }
}
function safeHttp(raw) {
  if (!raw || typeof raw !== 'string') return '';
  try {
    const u = new URL(raw.trim());
    return (u.protocol === 'http:' || u.protocol === 'https:') ? u.href : '';
  } catch (e) { return ''; }
}
function imageEntry(id) { const o = (DB.images || {})[id]; return o && typeof o === 'object' ? o : null; }
function imageSrc(id) {
  const o = imageEntry(id); if (!o) return '';
  const f = String(o.file || '').trim().replace(/\\/g, '/');
  if (!f || f.includes('..') || /^(https?:)?\/\//i.test(f) || f.startsWith('/')) return '';
  const base = f.split('/').pop();
  if (!/^[A-Za-z0-9._-]+\.(webp|jpg|jpeg|png)$/i.test(base)) return '';
  if (/^img\/recipes\//i.test(f)) return f;
  if (/^recipes\//i.test(f)) return 'img/' + f;
  return 'img/recipes/' + base;
}
function creditHtml(id) {
  const o = imageEntry(id); if (!o) return '';
  if (o.generated) return '<p class="credit" id="rcredit">Iliustraciją sukūrė „Savaitės stalas“</p>';
  const author = String(o.author || '').trim(), license = String(o.license || '').trim();
  if (!author && !license) return '';
  const src = safeHttp(o.source_url || o.sourceUrl), lic = safeHttp(o.license_url || o.licenseUrl);
  const a = author ? (src ? `<a href="${esc(src)}" target="_blank" rel="noopener noreferrer">${esc(author)}</a>` : esc(author)) : '';
  const l = license ? (lic ? `<a href="${esc(lic)}" target="_blank" rel="noopener noreferrer">${esc(license)}</a>` : esc(license)) : '';
  const body = [a, l].filter(Boolean).join(', ');
  return body ? `<p class="credit" id="rcredit">Nuotr.: ${body}</p>` : '';
}
function thumbHtml(r, cls) {
  const src = imageSrc(r.id);
  if (src) return `<div class="${cls || 'thumb'} has-photo"><img src="${esc(src)}" alt="" width="160" height="120" loading="lazy" data-fallback="${esc(r.emoji)}"></div>`;
  return `<div class="${cls || 'thumb'}">${r.emoji}</div>`;
}
function bindImgFallback() {
  document.querySelectorAll('img[data-fallback]').forEach(img => {
    img.addEventListener('error', () => {
      const wrap = img.parentElement, fb = img.dataset.fallback || '🍽️';
      img.remove();
      if (wrap) { wrap.classList.remove('has-photo'); wrap.textContent = fb; }
    });
  });
}
function safeDataName(f) {
  const n = String(f || '').split(/[/\\]/).pop();
  return /^[A-Za-z0-9._-]+\.json$/.test(n) ? n : '';
}
function mergeById(chunks) {
  const map = {};
  chunks.forEach(chunk => asArr(chunk).forEach(o => {
    const id = String(pick(o, ['id', 'key', 'slug']) || '');
    const key = id || ('_' + Object.keys(map).length);
    map[key] = map[key] ? Object.assign({}, map[key], o) : o;
  }));
  return Object.values(map);
}
async function loadJSON(u) { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); return r.json(); }
function applyPriceOverrides(ings, raw) {
  if (!raw) return 0;
  const blockSrc = String(raw.source || ''), blockDate = String(raw.checked_date || '').slice(0, 10);
  const block = raw.ingredients && typeof raw.ingredients === 'object' && !Array.isArray(raw.ingredients) ? raw.ingredients : raw;
  let n = 0;
  Object.keys(block || {}).forEach(id => {
    const g = ings[id]; if (!g || !block[id] || typeof block[id] !== 'object') return;
    Object.keys(block[id]).forEach(st => {
      const p = block[id][st];
      const eur = p && typeof p === 'object' ? Number(p.eur) : Number(p);
      if (eur > 0) {
        g.prices[st] = eur; g.priced = true; n++;
        const src = String((p && typeof p === 'object' && p.source) || blockSrc || '');
        g.est = g.est || {}; g.pdates = g.pdates || {};
        g.est[st] = !(src && src.toLowerCase() !== 'estimate');
        const dd = (p && typeof p === 'object' && p.checked_date) || blockDate; if (dd) g.pdates[st] = String(dd).slice(0, 10);
      }
    });
  });
  return n;
}
function parseCuisineMap(raw) {
  const map = {};
  const arr = Array.isArray(raw) ? raw
    : (raw && typeof raw === 'object' ? Object.keys(raw).map(id => {
        const v = raw[id];
        return { id, cuisine: v && typeof v === 'object' ? v.cuisine : v };
      }) : []);
  arr.forEach(o => {
    if (!o || typeof o !== 'object') return;
    const id = String(o.id || '');
    const c = parseCuisine(o.cuisine);
    if (id && c) map[id] = c;
  });
  return map;
}
function build(ingRaw, recRaw, cmap) {
  const ings = {};
  asArr(ingRaw).forEach(o => { try { const i = adaptIngredient(o); ings[i.id] = i; } catch (e) { } });
  const recipes = [];
  asArr(recRaw).forEach(o => { try { const r = adaptRecipe(o, ings, cmap); if (r.items.length && r.meals.length) recipes.push(r); } catch (e) { } });
  return { ings, recipes, cuisineMap: cmap || {} };
}
async function loadData() {
  migrateMembers();
  let db = null;
  try {
    let ingFiles = ['ingredients.json'], recFiles = ['recipes.json'], mapFiles = [];
    try {
      const idx = await loadJSON('data/index.json');
      if (idx && typeof idx === 'object') {
        if (Array.isArray(idx.ingredients) && idx.ingredients.length) ingFiles = idx.ingredients;
        if (Array.isArray(idx.recipes) && idx.recipes.length) recFiles = idx.recipes;
        if (Array.isArray(idx.maps)) mapFiles = idx.maps.map(safeDataName).filter(f => f && /^cuisine-map/.test(f));
      }
    } catch (e) { /* nėra manifesto – naudojami pagrindiniai failai */ }
    ingFiles = ingFiles.map(safeDataName).filter(Boolean);
    recFiles = recFiles.map(safeDataName).filter(Boolean);
    if (!ingFiles.length) ingFiles = ['ingredients.json'];
    if (!recFiles.length) recFiles = ['recipes.json'];
    if (!mapFiles.length) mapFiles = ['cuisine-map.json'];
    const [ingChunks, recChunks, mapChunks] = await Promise.all([
      Promise.all(ingFiles.map(f => loadJSON('data/' + f).catch(() => []))),
      Promise.all(recFiles.map(f => loadJSON('data/' + f).catch(() => []))),
      Promise.all(mapFiles.map(f => loadJSON('data/' + f).catch(() => null)))
    ]);
    const cmap = Object.assign({}, ...mapChunks.filter(Boolean).map(parseCuisineMap));
    const i = mergeById(ingChunks), r = mergeById(recChunks);
    db = build(i, r, cmap); db.source = 'pagrindinis';
    if (db.recipes.length < 8) db = null;
  } catch (e) { db = null; }
  if (!db) {
    const [i, r] = await Promise.all([loadJSON('data/placeholder-ingredients.json'), loadJSON('data/placeholder-recipes.json')]);
    db = build(i, r); db.source = 'atsarginis';
  }
  db.hasMeal = {}; MEALS.forEach(m => db.hasMeal[m.id] = db.recipes.some(r => r.meals.includes(m.id)));
  db.images = {};
  try {
    const raw = await loadJSON('data/recipe-images.json');
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) db.images = raw;
  } catch (e) { /* nuotraukų sąrašas neprivalomas */ }
  db.priceOverrides = 0;
  db.basePrices = {};
  Object.keys(db.ings).forEach(id => { db.basePrices[id] = Object.assign({}, db.ings[id].prices); });
  try {
    const raw = await loadJSON('data/price-overrides.json');
    db.priceOverrides = applyPriceOverrides(db.ings, raw);
  } catch (e) { /* kainų pataisos neprivalomos */ }
  DB = db; computePriceDate();
  /* Paliekame naudotojo valgymus net jei šiuo metu nėra tos kategorijos receptų (pvz. laikinai neįsikėlė failas). */
  const mealIds = new Set(MEALS.map(m => m.id));
  S.meals = (S.meals || []).filter(m => mealIds.has(m));
  if (!S.meals.length) S.meals = MEALS.filter(m => DB.hasMeal[m.id]).map(m => m.id).slice(0, 3);
}

/* ---------- Šeima ir filtrai ---------- */
const memberFactor = m => (m.kind === 'vaikas' ? 0.6 : 1) * (m.goal === 'lose' ? 0.85 : m.goal === 'gain' ? 1.2 : 1);
const servings = () => Math.max(0.6, S.members.reduce((a, m) => a + memberFactor(m), 0) || 1);
const LT_ENDINGS = ['iemis', 'iuose', 'iais', 'iems', 'iami', 'iam', 'iai', 'ius', 'iu', 'emis', 'ams', 'ose', 'eis', 'oms', 'ai', 'as', 'is', 'es', 'os', 'us', 'u', 'e'];
/* Greiti pasirinkimai „Nevalgo / nemėgsta“. words – žodžių pradžios (priešdėliai), '*x' – bet kur žodyje.
   Ieškoma tik patiekalo pavadinime, ingredientų pavadinimuose / kodoruose ir žymose (ne gaminimo žingsniuose).
   alias – tik to paties žodžio linksniai (kad įrašytas „svogūnas“ ar „svogūnų“ veiktų kaip mygtukas). */
const DISLIKES = [
  { id: 'pomidorai', name: 'Pomidorai', words: ['pomidor'], alias: ['pomidoras', 'pomidoru'] },
  { id: 'morkos', name: 'Morkos', words: ['mork'], alias: ['morka', 'morku'] },
  { id: 'zuvis', name: 'Žuvis', words: ['zuv', 'silk', 'lasis', 'menk', 'tun', 'upetak', 'skumbr', 'merlang', 'sardin', 'strimel'], alias: ['zuvies', 'zuvys', 'zuvu'], fish: true },
  { id: 'grybai', name: 'Grybai', words: ['*gryb', 'baravyk', 'voveraic', 'ancht'], alias: ['grybas', 'grybu'] },
  { id: 'svogunai', name: 'Svogūnai', words: ['svogun'], alias: ['svogunas', 'svogunu'] },
  { id: 'cesnakai', name: 'Česnakai', words: ['cesnak'], alias: ['cesnakas', 'cesnaku'] },
  { id: 'brokoliai', name: 'Brokoliai', words: ['brokol'], alias: ['brokolis', 'brokoliu'] },
  { id: 'kopustai', name: 'Kopūstai', words: ['kopust'], not: /ziedin/, alias: ['kopustas', 'kopustu'] },
  { id: 'burokeliai', name: 'Burokėliai', words: ['burok'], alias: ['burokelis', 'burokeliu'] },
  { id: 'paprikos', name: 'Paprikos', words: ['paprikos', 'papriku', 'paprikas'], alias: [] },
  { id: 'agurkai', name: 'Agurkai', words: ['agurk'], alias: ['agurkas', 'agurku'] },
  { id: 'kiausiniai', name: 'Kiaušiniai', words: ['kiausin'], allergen: 'egg', alias: ['kiausinis', 'kiausiniu'] },
  { id: 'varske', name: 'Varškė', words: ['varsk'], alias: ['varskes', 'varske'] },
  { id: 'kepenys', name: 'Kepenys', words: ['kepen'], alias: ['kepenu', 'kepenele', 'kepeneles', 'kepenelu'] },
  { id: 'zirniai', name: 'Žirniai / pupelės', words: ['zirn', 'pupel'], alias: ['zirniai ir pupeles', 'zirniai pupeles'] },
  { id: 'astru', name: 'Aštrūs patiekalai', words: ['astr', 'cili', 'chili', 'kajen', 'jalapen', 'harisa', 'sriracha', 'tabasko', 'spicy', 'pikant'], alias: ['astrus', 'astru', 'astrus maistas', 'astrus patiekalas'] }
];
const DISLIKE_BY_ID = Object.fromEntries(DISLIKES.map(d => [d.id, d]));
const DISLIKE_GEN = { pomidorai: 'pomidorų', morkos: 'morkų', zuvis: 'žuvies', grybai: 'grybų', svogunai: 'svogūnų', cesnakai: 'česnakų', brokoliai: 'brokolių', kopustai: 'kopūstų', burokeliai: 'burokėlių', paprikos: 'paprikų', agurkai: 'agurkų', kiausiniai: 'kiaušinių', varske: 'varškės', kepenys: 'kepenų', zirniai: 'žirnių ir pupelių', astru: 'aštrių patiekalų' };
const chipLabel = d => d.name;
/* Terminas atitinka mygtuką tik tada, kai tai tiksliai jo pavadinimas arba to paties žodžio linksnis. */
function chipOfTerm(term) {
  const t = norm(term); if (!t) return null;
  return DISLIKES.find(d => norm(d.name) === t || d.alias.includes(t)) || null;
}
const termKey = t => { const c = chipOfTerm(t); return c ? 'chip:' + c.id : 'txt:' + norm(t); };
function stemsOf(raw) {
  const t = norm(raw); if (!t) return [];
  const out = new Set();
  t.split(' ').filter(Boolean).forEach(part => {
    if (part.length >= 4) out.add(part);
    let s = part;
    for (const end of LT_ENDINGS) {
      if (s.length - end.length >= 4 && s.endsWith(end)) { s = s.slice(0, -end.length); break; }
    }
    if (s.length >= 4) out.add(s);
    if (part.length >= 6) out.add(part.slice(0, 6));
    if (part.length >= 5) out.add(part.slice(0, 5));
  });
  return [...out].filter(x => x.length >= 4);
}
function sameFood(a, b) { return termKey(a) === termKey(b); }
function parseTerms(str) { return String(str || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean); }
function bannedOf(m) { return String((m && (m.banned || m.negali || m.cannotEat || m.bannedFoods || m.nevalgo)) || ''); }
/* Ieškomų tekstų rinkinys: pavadinimas, ingredientai (pavadinimas ir kodas), žymos. */
function recipePool(r) {
  if (!r._pool) {
    const texts = [norm(r.name)];
    (r.items || []).forEach(it => { const g = DB.ings[it.id]; texts.push(norm(g ? g.name : it.id), norm(it.id)); });
    (r.tags || []).forEach(t => texts.push(norm(t)));
    r._pool = texts.filter(Boolean).map(t => ({ t, w: t.split(' ') }));
  }
  return r._pool;
}
function poolHas(r, words, not) {
  return recipePool(r).some(e => {
    if (not && not.test(e.t)) return false;
    return words.some(w => w[0] === '*' ? e.t.includes(w.slice(1)) : e.w.some(x => x.startsWith(w)));
  });
}
function chipHits(d, r) {
  if (d.fish && (r.meat.has('fish') || r.allergens.has('fish'))) return true;
  if (d.allergen && r.allergens.has(d.allergen)) return true;
  return poolHas(r, d.words, d.not);
}
function hasRestrictions() {
  return (S.members || []).some(m => m.meat === 'no' || (m.allergies || []).length || (m.diets || []).length || m.nofish || bannedOf(m).trim());
}
/* Senų duomenų perkėlimas: „Vegetaras“ → „Nevalgo mėsos“ + žuvis; „Be žuvies“ → žuvies mygtukas; „Negali valgyti“ → banned. */
function migrateMembers() {
  let changed = false;
  (S.members || []).forEach(m => {
    const b = bannedOf(m); if (b && m.banned !== b) { m.banned = b; changed = true; }
    if (!Array.isArray(m.diets)) m.diets = [];
    if (!Array.isArray(m.allergies)) m.allergies = [];
    let terms = parseTerms(m.banned);
    const addFish = () => { if (!terms.some(t => termKey(t) === 'chip:zuvis')) terms.push('žuvis'); };
    if (m.diets.includes('veg')) { if (m.meat !== 'yes') m.meat = 'no'; addFish(); changed = true; }
    if (m.diets.includes('nofish')) { addFish(); changed = true; }
    if (m.diets.includes('veg') || m.diets.includes('nofish')) {
      m.diets = m.diets.filter(d => d !== 'veg' && d !== 'nofish');
      m.banned = terms.join(', ');
    }
    if (m.meat !== 'no' && m.meat !== 'yes') { m.meat = 'yes'; changed = true; }
    m.nofish = !!m.nofish;
    if (m.allergies.includes('nuts') && !m._nutsSplit) { if (!m.allergies.includes('peanuts')) m.allergies.push('peanuts'); m._nutsSplit = true; changed = true; }
  });
  if (changed) save();
}
const MEAT_OPTIONS = [
  { id: 'all', name: 'Valgome viską', hint: 'Mėsa, paukštiena ir žuvis lieka plane.' },
  { id: 'nopork', name: 'Valgome, bet be kiaulienos', hint: 'Atmetami patiekalai su kiauliena.' },
  { id: 'pesc', name: 'Nevalgome mėsos, bet valgome žuvį', hint: 'Atmetama mėsa ir paukštiena. Žuvis ir jūros gėrybės lieka plane.' },
  { id: 'veg', name: 'Nevalgome nei mėsos, nei žuvies', hint: 'Atmetama mėsa, paukštiena, žuvis ir jūros gėrybės.' }
];
const MEAT_SHORT = { all: 'valgo viską', nopork: 'be kiaulienos', pesc: 'nevalgo mėsos, valgo žuvį', veg: 'nevalgo nei mėsos, nei žuvies' };
function meatMode(m) {
  const diets = (m && m.diets) || [];
  if (m && (m.meat === 'no' || diets.includes('veg'))) {
    return (m.nofish || diets.includes('nofish') || parseTerms(bannedOf(m)).some(t => termKey(t) === 'chip:zuvis')) ? 'veg' : 'pesc';
  }
  return diets.includes('nopork') ? 'nopork' : 'all';
}
function setMeatMode(m, mode) {
  m.diets = (m.diets || []).filter(d => d !== 'nopork' && d !== 'veg' && d !== 'nofish');
  m.meat = (mode === 'pesc' || mode === 'veg') ? 'no' : 'yes';
  m.nofish = mode === 'veg';
  if (mode === 'nopork') m.diets.push('nopork');
  if (mode === 'pesc') m.banned = parseTerms(bannedOf(m)).filter(t => termKey(t) !== 'chip:zuvis').join(', ');
  return m;
}
function familyFilters() {
  const f = { allergens: new Set(), veg: false, nopork: false, nofish: false, terms: [] };
  S.members.forEach(m => {
    if (m.nofish) f.nofish = true;
    (m.allergies || []).forEach(a => f.allergens.add(a));
    if (m.meat === 'no' || (m.diets || []).includes('veg')) f.veg = true;
    if ((m.diets || []).includes('nopork')) f.nopork = true;
    const terms = parseTerms(bannedOf(m));
    if ((m.diets || []).includes('nofish')) terms.push('žuvis');
    terms.forEach(t => { if (!f.terms.some(z => termKey(z) === termKey(t))) f.terms.push(t); });
  });
  return f;
}
function termHits(term, r) {
  const t = norm(term); if (!t) return false;
  const chip = chipOfTerm(term);
  if (chip) return chipHits(chip, r);
  if (t.length < 4 && !/^(mes|zuv)$/.test(t)) return false;
  if (/kiaul/.test(t) && r.land.has('pork')) return true;
  if (/jaut/.test(t) && r.land.has('beef')) return true;
  if (/vist|paukst/.test(t) && r.land.has('chicken')) return true;
  if (/^mes/.test(t) && r.land.size) return true;
  for (const st of stemsOf(term)) {
    const a = ALG_ALIAS[t] || ALG_ALIAS[st] || (ALLERGENS.find(x => x.alias.some(al => norm(al) === st || (st.length >= 5 && norm(al).startsWith(st)))) || {}).id;
    if (a && r.allergens.has(a)) return true;
  }
  const stems = stemsOf(term);
  return recipePool(r).some(e => stems.some(s => e.w.some(x => x.startsWith(s))));
}
function whyNot(r, f = familyFilters()) {
  const why = [];
  r.allergens.forEach(a => { if (f.allergens.has(a)) why.push(ALG[a].name.toLowerCase()); });
  if (f.veg && r.land.size) why.push('mėsa');
  if (f.nopork && r.land.has('pork')) why.push('kiauliena');
  if (f.nofish && (r.meat.has('fish') || r.meat.has('shellfish') || r.allergens.has('fish') || r.allergens.has('shellfish'))) why.push('žuvis');
  f.terms.forEach(t => { if (termHits(t, r)) why.push(t.toLowerCase()); });
  return why;
}
const fits = (r, f) => whyNot(r, f).length === 0;
/* Kompaktiški aktyvių apribojimų ženkliukai plano viršuje. */
function restrPills(f = familyFilters()) {
  const out = [];
  ALLERGENS.forEach(a => { if (f.allergens.has(a.id)) out.push(a.free.charAt(0).toUpperCase() + a.free.slice(1)); });
  if (f.veg) out.push('Be mėsos'); else if (f.nopork) out.push('Be kiaulienos');
  if (f.nofish) out.push('Be žuvies');
  const dis = f.terms.map(t => t.toLowerCase());
  if (dis.length) out.push('Nemėgsta: ' + dis.join(', '));
  return out;
}
function filterLine(f = familyFilters()) {
  const parts = [];
  ALLERGENS.forEach(a => { if (f.allergens.has(a.id)) parts.push(a.free); });
  if (f.veg) parts.push('be mėsos');
  if (f.nopork && !f.veg) parts.push('be kiaulienos');
  if (f.nofish) parts.push('be žuvies');
  f.terms.forEach(t => { const c = chipOfTerm(t); const x = c && DISLIKE_GEN[c.id] ? 'be ' + DISLIKE_GEN[c.id] : 'be „' + t.toLowerCase() + '“'; if (!parts.includes(x)) parts.push(x); });
  return parts;
}
function seasonOk(r, month) {
  const s = (r && r.season) || []; if (!s.length) return true;
  const mo = month == null ? new Date().getMonth() : month;
  const winter = mo >= 10 || mo <= 2;
  const summerOnly = s.some(x => /vasar|summer/.test(x)) && !s.some(x => /visus|all|year|zim|ruden|pavasar|winter|autumn|spring/.test(x));
  return !(summerOnly && winter);
}
const mealPool = (meal, f) => DB.recipes.filter(r => r.defaultPool !== false && seasonOk(r) && (r.meals.includes(meal) || (meal === 'pietus' && r.meals.includes('vakariene')) || (meal === 'vakariene' && r.meals.includes('pietus'))) && fits(r, f));

/* ---------- Kainos ir pirkiniai ---------- */
const unitAvg = g => { const v = STORES.map(s => g.prices[s.id] || 0); return v.reduce((a, b) => a + b, 0) / v.length / g.packSize; };
const recipeCost = (r, sv) => r.items.reduce((a, it) => a + it.qty * sv * unitAvg(DB.ings[it.id]), 0);
const isHome = g => (g.id in S.home) ? S.home[g.id] : g.pantry;
function needs(slots, sv) {
  const m = new Map();
  for (const rid of slots) { const r = DB.recipes.find(x => x.id === rid); if (!r) continue; for (const it of r.items) m.set(it.id, (m.get(it.id) || 0) + it.qty * sv); }
  return m;
}
function totals(need, skipHome = true) {
  const t = Object.fromEntries(STORES.map(s => [s.id, 0]));
  need.forEach((q, id) => { const g = DB.ings[id]; if (!g || (skipHome && isHome(g))) return; const packs = Math.ceil(q / g.packSize - 1e-9); STORES.forEach(s => t[s.id] += packs * (g.prices[s.id] || 0)); });
  return t;
}
const cheapest = t => STORES.reduce((b, s) => t[s.id] < t[b.id] ? s : b, STORES[0]);
const prefStore = () => STORES.some(s => s.id === S.prefStore) ? S.prefStore : '';
const activeStore = t => { const p = prefStore(); return p ? STORES.find(s => s.id === p) : cheapest(t); };
/* Biudžeto sumai naudojama pasirinkta parduotuvė, o jei nepasirinkta – pigiausia. */
const minTotal = need => { const t = totals(need); const p = prefStore(); return p ? t[p] : Math.min(...Object.values(t)); };
/* Kiek eilučių (nenamų prekių) kainos parduotuvėje yra įverčiai, o ne tikros kainos. */
function estimatedCount(need, storeId) {
  let n = 0, all = 0;
  need.forEach((q, id) => { const g = DB.ings[id]; if (!g || isHome(g)) return; all++; if (!g.est || g.est[storeId] !== false) n++; });
  return { n, all };
}
const MONTHS_GEN = ['sausio', 'vasario', 'kovo', 'balandžio', 'gegužės', 'birželio', 'liepos', 'rugpjūčio', 'rugsėjo', 'spalio', 'lapkričio', 'gruodžio'];
function ltDate(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); if (!m) return ''; return `${m[1]} m. ${MONTHS_GEN[Number(m[2]) - 1]} ${Number(m[3])} d.`; }
function priceNote() {
  const d = DB.priceDate ? ltDate(DB.priceDate) : '';
  return d ? `Kainų duomenų data: ${d}` : 'Kainos apytikslės.';
}
function computePriceDate() {
  let max = '';
  Object.values(DB.ings).forEach(g => { [g.odate, ...Object.values(g.pdates || {})].forEach(d => { if (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d > max) max = d; }); });
  DB.priceDate = max;
}
function cacheRecipes() { const m = {}; DB.recipes.forEach(r => m[r.id] = r); return m; }
let RX = {};

/* ---------- Planuotojas ---------- */
/* Greiti patiekalai: darbo dienų pusryčiai ≤ 15 min, darbo dienų vakarienė ≤ 30 min (tik pirmenybė, ne griežtas reikalavimas). */
const QUICK_LIMITS = { bf: 15, dn: 30 };
function quickLimit(key) {
  const [d, meal] = String(key).split(':'); const q = S.quick || {};
  if (Number(d) > 4) return 0;
  if (meal === 'pusryciai' && q.bf) return QUICK_LIMITS.bf;
  if (meal === 'vakariene' && q.dn) return QUICK_LIMITS.dn;
  return 0;
}
const recipeMinutes = r => r.time || 0;
function quickBonus(r, limit) {
  if (!limit) return 0;
  const m = recipeMinutes(r);
  let b = (m > 0 && m <= limit) ? 3 : (m > 0 ? -0.6 * Math.min(3, (m - limit) / limit) : -1);
  if ((r.tags || []).some(t => norm(t) === 'greita')) b += 0.8;
  return b;
}
function themeOfMeal(meal) {
  const t = S.theme;
  if (!t || (meal !== 'pietus' && meal !== 'vakariene')) return '';
  return t;
}
function themeBonus(r, meal, themedN) {
  const t = themeOfMeal(meal);
  if (!t) return 0;
  const relax = themedN != null && themedN < 3;
  if (r.cuisine === t) return relax ? 1.2 : 3.6;
  return relax ? 0 : -0.25;
}
function scoreRecipe(r, ctx) {
  const { used, chosenIngs, f, goals } = ctx;
  let s = 1 + Math.random() * 0.9;
  if (ctx.limit) s += quickBonus(r, ctx.limit);
  if (ctx.theme) s += themeBonus(r, ctx.meal, ctx.themedN);
  if ((S.favs || []).includes(r.id) && !(used[r.id] > 0)) s += 1.15;
  s -= 2.6 * Math.pow(used[r.id] || 0, 1.4);
  if (ctx.today && ctx.today.has(r.id)) s -= 4;
  if (ctx.native && !r.meals.includes(ctx.meal)) s -= 0.35;
  if (goals.lose) s += goals.lose * Math.max(-1, Math.min(1, (480 - r.kcal) / 280));
  if (goals.gain) s += goals.gain * Math.max(-1, Math.min(1.3, ((r.protein * 4) / Math.max(r.kcal, 1) - 0.16) * 7));
  if (ctx.chosen) {
    if (r.legume && ctx.chosen.filter(x => x.legume).length >= 2) s -= 6;
    if (r.mainIng) s -= 1.2 * ctx.chosen.filter(x => x.id !== r.id && x.mainIng === r.mainIng).length;
    const dup = ctx.chosen.filter(x => x.id !== r.id && x.nameKey && r.nameKey && x.nameKey.some(k => r.nameKey.includes(k))).length;
    s -= Math.min(3.5, dup * 1.75);
  }
  if (ctx.meal === 'vakariene' && r.kcal > 0 && r.kcal < 300) s -= 2.2;
  let shared = 0; r.items.forEach(it => { if (chosenIngs.has(it.id) && !DB.ings[it.id].pantry) shared++; });
  s += Math.min(1, shared * 0.2);
  return s;
}
function goalMix() {
  const n = S.members.length || 1;
  return { lose: S.members.filter(m => m.goal === 'lose').length / n, gain: S.members.filter(m => m.goal === 'gain').length / n };
}
function slotKeys(days = S.days, meals = S.meals) { const k = []; days.slice().sort().forEach(d => MEALS.forEach(m => { if (meals.includes(m.id)) k.push(d + ':' + m.id); })); return k; }
function generate(opts) {
  opts = opts || {};
  /* Kol duomenys neįkelti, plano nesudarome ir neišsaugome (kitaip liktų tuščia savaitė). */
  if (!DB.recipes.length) return ['__loading'];
  RX = cacheRecipes();
  const f = familyFilters(), sv = servings(), goals = goalMix();
  const prevPlan = S.plan;
  const dayOnly = opts.onlyDay != null && !!prevPlan;
  const keys = dayOnly ? slotKeys(prevPlan.days, prevPlan.meals) : slotKeys();
  const slots = {}, used = {}, chosenIngs = new Set(), chosenR = [];
  /* Užrakinti patiekalai (arba kitos dienos, kai perkuriama viena diena) lieka vietoje. */
  const keep = new Set();
  if (prevPlan) Object.keys(prevPlan.slots).forEach(k => {
    if (!keys.includes(k)) return;
    const r = RX[prevPlan.slots[k]]; if (!r) return;
    const wanted = dayOnly ? Number(k.split(':')[0]) !== opts.onlyDay : !!(prevPlan.locks && prevPlan.locks[k]);
    if (wanted && fits(r, f)) keep.add(k);
  });
  keep.forEach(k => { const r = RX[prevPlan.slots[k]]; slots[k] = r.id; used[r.id] = (used[r.id] || 0) + 1; r.items.forEach(it => chosenIngs.add(it.id)); chosenR.push(r); });
  const per = S.budget / Math.max(keys.length, 1);
  const themedN = {};
  [...new Set(keys.map(k => k.split(':')[1]))].forEach(meal => {
    const t = themeOfMeal(meal);
    themedN[meal] = t ? mealPool(meal, f).filter(r => r.cuisine === t).length : 0;
  });
  let missing = [];
  for (const k of keys) {
    if (keep.has(k)) continue;
    const meal = k.split(':')[1];
    const pool = mealPool(meal, f);
    if (!pool.length) { missing.push(meal); continue; }
    const cur = needs(Object.values(slots), sv); const curT = minTotal(cur);
    let best = null, bs = -1e9;
    for (const r of pool) {
      let s = scoreRecipe(r, { used, chosenIngs, f, goals, meal, native: true, chosen: chosenR, limit: quickLimit(k), theme: themeOfMeal(meal), themedN: themedN[meal], today: new Set(Object.entries(slots).filter(([kk]) => kk.split(':')[0] === k.split(':')[0]).map(([, v]) => v)) });
      const n2 = new Map(cur); r.items.forEach(it => n2.set(it.id, (n2.get(it.id) || 0) + it.qty * sv));
      const marg = minTotal(n2) - curT;
      s -= Math.min(2, Math.max(0, marg / per - 1) * 0.9);
      if (s > bs) { bs = s; best = r; }
    }
    slots[k] = best.id; used[best.id] = (used[best.id] || 0) + 1; best.items.forEach(it => chosenIngs.add(it.id)); chosenR.push(best);
  }
  // biudžeto taisymas
  for (let iter = 0; iter < 60; iter++) {
    const total = minTotal(needs(Object.values(slots), sv));
    if (total <= S.budget) break;
    let bestK = null, bestR = null, bestT = total;
    const cnt = {}; Object.values(slots).forEach(id => cnt[id] = (cnt[id] || 0) + 1);
    for (const k of Object.keys(slots)) {
      if (keep.has(k)) continue;
      for (const r of mealPool(k.split(':')[1], f)) {
        if (r.id === slots[k]) continue;
        const trial = Object.assign({}, slots, { [k]: r.id });
        const day = k.split(':')[0]; const sameDay = Object.entries(slots).some(([kk, v]) => kk !== k && kk.split(':')[0] === day && v === r.id);
        const meal = k.split(':')[1];
        const legumeN = Object.entries(trial).filter(([kk, id]) => RX[id] && RX[id].legume).length;
        const t = minTotal(needs(Object.values(trial), sv)) + 1.2 * (cnt[r.id] || 0) + (sameDay ? 3 : 0) + (r.legume && legumeN > 2 ? 6 : 0) - 0.8 * (quickBonus(r, quickLimit(k)) > 1 ? 1 : 0) - 0.8 * (themeBonus(r, meal, themedN[meal]) > 1 ? 1 : 0);
        if (t < bestT - 0.01) { bestT = t; bestK = k; bestR = r.id; }
      }
    }
    if (!bestK) break;
    slots[bestK] = bestR;
  }
  /* Tuščios savaitės niekada neišsaugome. */
  if (!Object.keys(slots).length) return [...new Set(missing)];
  const locks = {};
  if (prevPlan && prevPlan.locks) Object.keys(prevPlan.locks).forEach(k => { if (prevPlan.locks[k] && slots[k] && (dayOnly || keep.has(k))) locks[k] = true; });
  S.plan = { id: dayOnly ? prevPlan.id : uid(), slots, days: dayOnly ? prevPlan.days.slice() : S.days.slice().sort(), meals: dayOnly ? prevPlan.meals.slice() : S.meals.slice(), sv, created: Date.now(), locks };
  if (!dayOnly) { S.ticks = {}; S.hide = {}; }
  S.stale = false; save();
  return [...new Set(missing)];
}
/* Alternatyvos vienam laukeliui: panašūs ingredientai ir mažesnė kainos pokytis – pirma. */
function alternatives(key) {
  const f = familyFilters(), meal = key.split(':')[1];
  const curR = RX[S.plan.slots[key]];
  const curIngs = new Set(curR ? curR.items.map(i => i.id) : []);
  const base = minTotal(needs(Object.values(S.plan.slots), S.plan.sv));
  const others = new Set(Object.entries(S.plan.slots).filter(([k]) => k !== key).map(([, id]) => id));
  return mealPool(meal, f).filter(r => r.id !== S.plan.slots[key]).map(r => {
    const trial = Object.assign({}, S.plan.slots, { [key]: r.id });
    const delta = minTotal(needs(Object.values(trial), S.plan.sv)) - base;
    const shared = r.items.filter(it => curIngs.has(it.id) && !DB.ings[it.id].pantry).length;
    const s = -delta + shared * 0.15 + (curR && curR.cuisine && r.cuisine === curR.cuisine ? 0.3 : 0) - (others.has(r.id) ? 4 : 0) - (r.legume && Object.values(S.plan.slots).filter(id => id !== S.plan.slots[key] && RX[id] && RX[id].legume).length >= 2 ? 3 : 0);
    return { r, delta, s };
  }).sort((a, b) => b.s - a.s);
}

/* ---------- Vaizdai ---------- */
const app = $('#app');
const fmtQty = (q, u) => {
  /* Skaičiuojami vienetai – tik sveiki arba pusė (mažiausiai 1); g / ml – apvalinami iki 1 / 5 / 10. */
  if (u === 'vnt') return num(q >= 2 ? Math.round(q) : Math.max(1, Math.round(q * 2) / 2), 1) + ' vnt.';
  if (q >= 1000) return num(Math.round(q / 50) * 50 / 1000, 2) + (u === 'ml' ? ' l' : ' kg');
  return num(q >= 100 ? Math.round(q / 10) * 10 : q >= 10 ? Math.round(q / 5) * 5 : Math.max(1, Math.round(q)), 0) + ' ' + u;
};
const packText = g => g.packLabel ? g.packLabel.replace(/\bvnt\b(?!\.)/, 'vnt.') : fmtQty(g.packSize, g.unit);
function disclaimer() {
  return `<div class="disc"><span>⚠️</span><div>Tai nėra medicinos konsultacija ir nepakeičia gydytojo ar dietologo patarimo. Alergijos ir mitybos apribojimai padeda parinkti patiekalus, bet ingredientus visada patikrinkite patys. Jei alergija yra sunki, vadovaukitės gydytojo nurodymais.</div></div>`;
}
function mealCard(key, rid, f, opts = {}) {
  const r = RX[rid]; if (!r) return '';
  const meal = key.split(':')[1];
  const bad = whyNot(r, f);
  const cost = recipeCost(r, S.plan.sv);
  const locked = !!(S.plan.locks && S.plan.locks[key]);
  const algNote = (f.allergens.size && !r.allergenVerified) ? '<div class="mf warn">⚠ Alergenų duomenys nepatikrinti</div>' : '';
  return `<div class="meal fade" data-act="open-recipe" data-id="${esc(r.id)}" data-key="${key}" role="link" tabindex="0" aria-label="${esc(r.name)} – atidaryti receptą">
    ${thumbHtml(r)}
    <div class="grow"><div class="mt">${MEAL_NAME[meal]}${locked ? ' · <span title="Užrakinta">🔒 užrakinta</span>' : ''}</div><div class="mn">${esc(r.name)}</div>
    <div class="mx">${num(r.kcal)} kcal · ${num(r.protein)} g baltymų · ~${eur(cost)}</div>
    ${bad.length ? `<div class="mf" style="color:var(--red)">Netinka: ${esc(bad.join(', '))}</div>` : ''}${algNote}
    </div><button class="swap" data-act="slot" data-key="${key}" aria-label="Keisti patiekalą: kiti variantai" title="Keisti patiekalą">⇄</button></div>`;
}
function budgetBar(total, budget) {
  const p = Math.min(100, total / Math.max(budget, 1) * 100);
  return `<div class="bar"><i class="${total > budget ? 'over' : p > 90 ? 'near' : ''}" style="width:${p}%"></i></div>`;
}
function viewStart() {
  const a = S._qa ?? 2, c = S._qc ?? 1;
  const mealChips = MEALS.map(m => DB.hasMeal[m.id] ? `<button class="chip ${S.meals.includes(m.id) ? 'on' : ''}" data-act="qs-meal" data-m="${m.id}">${m.name}</button>` : '').join('');
  const wk = S.days.length === 5 && S.days.every(d => d < 5);
  return `<div class="hero fade"><div class="big">🥘</div><h2>Savaitės valgiaraštis visai šeimai</h2><p>Pasirinkite šeimos dydį ir biudžetą – planą ir pirkinių sąrašą sudarysime akimirksniu.</p></div>
  <div class="card fade">
    <div class="row between"><div><b>Suaugusieji</b></div><div class="stepper"><button data-act="qs" data-k="a" data-d="-1" aria-label="Mažiau">−</button><b>${a}</b><button data-act="qs" data-k="a" data-d="1" aria-label="Daugiau">+</button></div></div>
    <div class="row between" style="margin-top:10px"><div><b>Vaikai</b></div><div class="stepper"><button data-act="qs" data-k="c" data-d="-1" aria-label="Mažiau">−</button><b>${c}</b><button data-act="qs" data-k="c" data-d="1" aria-label="Daugiau">+</button></div></div>
    <label class="f" for="qbudget">Savaitės biudžetas, €</label>
    <input class="input" id="qbudget" type="number" inputmode="decimal" min="10" step="5" value="${S.budget}">
    <label class="f">Kuriuos valgymus planuoti</label><div class="chips">${mealChips}</div>
    <label class="f">Dienos</label><div class="seg"><button class="${!wk ? 'on' : ''}" data-act="qs-days" data-v="all">Visa savaitė</button><button class="${wk ? 'on' : ''}" data-act="qs-days" data-v="work">Darbo dienos</button></div>
    <div style="height:16px"></div>
    <button class="btn block" data-act="qs-go">Sudaryti planą</button>
    <button type="button" class="btn ghost block" style="margin-top:10px" data-act="qs-seima">Alergijos ar ko nevalgote?</button>
    <p class="start-link"><button type="button" class="btn plain sm" data-act="onboard-start">Pritaikyti žingsnis po žingsnio</button></p>
    <p class="small muted" style="margin:12px 2px 0">Alergijas, mitybos apribojimus ir tikslus galėsite nurodyti skiltyje „Šeima“. Jokios registracijos – šeimos duomenys lieka jūsų telefone. Renkama tik anonimiška lankytojų statistika.</p>
  </div>` + disclaimer();
}
/* „Šiandien“: šiandienos vakarienė (arba pietūs), laikas ir nuoroda į receptą. */
function todayCard() {
  if (!S.plan || !S.plan.slots) return '';
  const d = (new Date().getDay() + 6) % 7;
  const key = ['vakariene', 'pietus', 'pusryciai', 'uzkandis'].map(m => d + ':' + m).find(k => S.plan.slots[k]);
  const r = key && RX[S.plan.slots[key]];
  if (r) return `<a class="card today-card fade" id="todaycard" href="#/receptas/${encodeURIComponent(r.id)}"><span class="today-e">${r.emoji}</span><span class="grow"><span class="tiny muted">Šiandien · ${DAYS[d].toLowerCase()} · ${MEAL_NAME[key.split(':')[1]].toLowerCase()}</span><b class="today-n">${esc(r.name)}</b><span class="tiny muted">${r.time ? '⏱ ' + r.time + ' min. · ' : ''}paspauskite receptui</span></span><span class="muted">›</span></a>`;
  return `<div class="card today-card fade" id="todaycard"><span class="grow"><span class="tiny muted">Šiandien · ${DAYS[d].toLowerCase()}</span><b class="today-n">Šiandien plane neturite patiekalų</b></span></div>`;
}
/* Pigesnis planas: bando kelis kartus ir palieka pigiausią. Užrakinti valgiai išlieka. */
function cheaperPlan() {
  const costOf = plan => {
    if (!plan || !plan.slots) return Infinity;
    const tot = totals(needs(Object.values(plan.slots), plan.sv));
    return tot[activeStore(tot).id];
  };
  const start = S.plan ? snapshot() : null;
  if (!S.plan) return start;
  let best = null, bc = costOf(S.plan);
  for (let i = 0; i < 3; i++) {
    const before = S.plan; generate();
    if (S.plan === before) break;
    const c = costOf(S.plan);
    if (c < bc - 0.01) { bc = c; best = JSON.parse(JSON.stringify(S.plan)); }
  }
  if (best) { S.plan = best; save(); }
  else if (start) { S.plan = start.plan; S.ticks = start.ticks || {}; S.hide = start.hide || {}; S.stale = !!start.stale; save(); }
  return start;
}
function viewPlan() {
  if (!S.started || !S.plan) return viewStart();
  RX = cacheRecipes();
  const f = familyFilters();
  const need = needs(Object.values(S.plan.slots), S.plan.sv);
  const t = totals(need); const as = activeStore(t); const tot = t[as.id];
  const est = estimatedCount(need, as.id);
  const nMeals = Object.keys(S.plan.slots).length;
  const theme = S.theme && CUISINES.find(c => c.id === S.theme);
  const restr = restrPills(f);
  let html = '';
  if (theme) html += `<div class="theme-banner fade" id="themebanner">${theme.emoji} ${esc(theme.name)} savaitė</div>`;
  html += `<div class="card fade" id="plancard">
    <div class="row between"><h2 style="margin:0">Savaitės planas <button type="button" class="hint-q" data-act="hint-show" aria-label="Kaip naudotis" title="Kaip naudotis">?</button></h2><span class="tag ${tot > S.budget ? 'warn' : 'ok'}">${tot > S.budget ? 'Viršija biudžetą' : 'Telpa į biudžetą'}</span></div>
    <div class="row between small" style="margin:10px 0 6px"><span>Orientacinė kaina <b>${eur(tot)}</b> (biudžetas ${eur(S.budget)})</span><span class="muted">${esc(as.name)}${prefStore() ? '' : ' · pagal apytiksles kainas'}</span></div>
    ${budgetBar(tot, S.budget)}
    <p class="tiny muted" id="budgetnote" style="margin:8px 0 0">Visai šeimai, visiems savaitės valgiams. Skaičiuojamos pilnos pakuotės, be prekių, kurias jau turite namie.${est.n ? ` Iš jų ~${est.n} ${plw(est.n, 'prekė įvertinta', 'prekės įvertintos', 'prekių įvertintos')}.` : ''}</p>
    <p class="tiny muted" id="portionnote" style="margin:6px 0 0">${portionNote(false)}</p>
    ${restr.length ? `<div class="restr" id="restr"><span class="tiny muted">Taikomi apribojimai:</span> ${restr.map(x => `<span class="tag ok">${esc(x)}</span>`).join(' ')}</div>` : ''}
    <div class="sum" style="margin-top:12px"><div><b>${nMeals}</b><span>${plw(nMeals,'patiekalas','patiekalai','patiekalų')}</span></div><div title="${esc(portionNote().replace(/&amp;/g, '&'))}"><b>${num(S.plan.sv, 1)}</b><span>${Number.isInteger(S.plan.sv) ? plw(S.plan.sv,'porcija','porcijos','porcijų') : 'porcijos'}</span></div><div><b>${S.members.length}</b><span>${plw(S.members.length,'narys','nariai','narių')}</span></div></div>
    <div class="row" style="margin-top:12px;gap:8px"><button class="btn ghost sm grow" data-act="regen">↻ Sudaryti iš naujo</button><a class="btn plain sm grow" href="#/pirkiniai">🛒 Pirkiniai</a><button class="btn plain sm grow no-print" data-act="print">🖨 Spausdinti</button></div>
  </div>`;
  if (!S.hintSeen) html += `<div class="card fade tip-card" id="planhint"><p><b>Kaip naudotis:</b> paspauskite patiekalą – receptas, ⇄ – kitas variantas. Pirkinių sąrašas – mygtukas „Pirkiniai“.</p><p class="tiny">Įsidėkite programėlę į pagrindinį ekraną (naršyklės meniu → „Pridėti į pagrindinį ekraną“). Duomenys saugomi tik šiame telefone, todėl kartais pasidarykite atsarginę kopiją skiltyje „Šeima“.</p><button class="btn ghost sm" data-act="hint-ok">Supratau</button></div>`;
  if (!hasRestrictions()) html += `<div class="card fade hint-card"><p>Ar kas nors šeimoje turi alergijų arba ko nors nevalgo? Nurodykite skiltyje „Šeima“.</p><a class="btn ghost sm" href="#/seima">Eiti į skiltį „Šeima“</a></div>`;
  if (S.stale) html += `<div class="disc" style="background:var(--brand-soft);color:var(--brand-d)"><span>ℹ️</span><div>Šeima ar nustatymai pasikeitė. <a href="#" data-act="regen" style="font-weight:700;text-decoration:underline">Atnaujinti planą</a></div></div>`;
  if (tot > S.budget) { const over = tot - S.budget, up = Math.ceil(tot / 5) * 5; html += `<div class="disc over-note" id="overnote" style="background:var(--amber-soft,#fff4e0);color:#6b4500"><span>💶</span><div>Planas viršija biudžetą ${eur(over)}. Galite pabandyti pigesnį planą arba pakelti biudžetą.<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button type="button" class="btn ghost sm" data-act="cheaper">Ieškoti pigesnio plano</button><button type="button" class="btn ghost sm" data-act="raise-budget" data-v="${up}">Pakelti biudžetą iki ${eur(up)}</button></div></div></div>`; }
  const poolMin = S.plan.meals.length ? Math.min(...S.plan.meals.map(m => mealPool(m, f).length)) : 99;
  if (hasRestrictions() && poolMin > 3 && poolMin < 10) html += `<div class="disc" id="fewnote"><span>🔁</span><div>Su šiais apribojimais receptai gali kartotis.</div></div>`;
  const skipped = S.plan.meals.filter(m => !mealPool(m, f).length);
  const few = S.plan.meals.map(m => [m, mealPool(m, f).length, Object.keys(S.plan.slots).filter(k => k.endsWith(':' + m)).length]).filter(([, n, c]) => n > 0 && n <= 3 && n < c);
  if (few.length) html += `<div class="disc"><span>🔁</span><div>${few.map(([m, n]) => `${MEAL_NAME[m]}: šeimos apribojimus atitinka tik ${n} ${plw(n,'patiekalas','patiekalai','patiekalų')}`).join('; ')}, todėl jie kartojasi. Galite pakeisti apribojimus arba šio valgymo neplanuoti.</div></div>`;
  if (skipped.length) html += `<div class="disc"><span>🍽️</span><div>Tinkamų patiekalų nerasta: ${skipped.map(m => MEAL_NAME[m].toLowerCase()).join(', ')}.</div></div>`;
  html += todayCard();
  html += `<nav class="daybar no-print" id="daybar" aria-label="Pereiti į dieną">${S.plan.days.map(d => `<a href="#/planas" data-act="jump" data-d="${d}" aria-label="${DAYS[d]}">${DAYS_SHORT[d]}</a>`).join('')}</nav><div class="daygrid">`;
  S.plan.days.forEach(d => {
    const keys = Object.keys(S.plan.slots).filter(k => k.startsWith(d + ':'));
    if (!keys.length) return;
    keys.sort((a, b) => MEALS.findIndex(m => m.id === a.split(':')[1]) - MEALS.findIndex(m => m.id === b.split(':')[1]));
    const kc = keys.reduce((a, k) => a + ((RX[S.plan.slots[k]] || {}).kcal || 0), 0);
    const pr = keys.reduce((a, k) => a + ((RX[S.plan.slots[k]] || {}).protein || 0), 0);
    html += `<section class="day" id="day-${d}"><div class="day-h"><h3>${DAYS[d]}</h3><span>Suaugusiajam: ${num(kc)} kcal · ${num(pr)} g baltymų</span></div>${keys.map(k => mealCard(k, S.plan.slots[k], f)).join('')}<button class="btn plain sm regen-day no-print" data-act="regen-day" data-d="${d}">↻ Sudaryti dieną iš naujo</button></section>`;
  });
  html += `</div><p class="tiny muted" style="margin:14px 4px">Kalorijos ir baltymai nurodyti vienai suaugusiojo porcijai. Porcijos šeimai perskaičiuojamos pagal narių skaičių ir tikslus.</p>` + disclaimer();
  return html;
}
/* ---------- Pirkinių sąrašas: savos prekės ---------- */
function guessCat(name) { const n = norm(name); const c = CATS.find(c => c[2].test(n)); return c ? c[0] : 'kita'; }
function addCustom(name, qty, cat) {
  name = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 60); if (!name) return null;
  const it = { id: uid(), name: name.charAt(0).toUpperCase() + name.slice(1), qty: String(qty || '').trim().slice(0, 30), cat: CATS_IDS_OK(cat) ? cat : guessCat(name), done: false };
  S.custom.push(it); save(); return it;
}
function addRecipeToList(rid) {
  RX = cacheRecipes(); const r = RX[rid]; if (!r) return 0;
  const sv = (S.plan && S.plan.sv) || servings();
  const need = S.plan ? needs(Object.values(S.plan.slots), S.plan.sv) : new Map();
  let n = 0;
  r.items.forEach(it => {
    const g = DB.ings[it.id]; if (!g) return;
    const exists = S.custom.some(c => !c.done && norm(c.name) === norm(g.name));
    if (exists || need.has(it.id)) return;
    S.custom.push({ id: uid(), name: g.name, qty: fmtQty(it.qty * sv, g.unit), cat: CATS_IDS_OK(g.cat) ? g.cat : 'kita', done: false }); n++;
  });
  save(); return n;
}
function listRows() {
  const rows = [];
  if (S.plan) { RX = cacheRecipes(); needs(Object.values(S.plan.slots), S.plan.sv).forEach((q, id) => { const g = DB.ings[id]; if (g && !S.ticks[id] && !isHome(g) && !S.hide[id]) { const packs = Math.ceil(q / g.packSize - 1e-9); rows.push({ cat: g.cat, name: g.name, qty: `${fmtQty(q, g.unit)} (${packs} × ${packText(g)})`, t: `${g.name} – ${fmtQty(q, g.unit)} (${packs} × ${packText(g)})` }); } }); }
  S.custom.forEach(c => { if (!c.done) rows.push({ cat: c.cat, name: c.name, qty: c.qty || '', t: c.name + (c.qty ? ' – ' + c.qty : '') }); });
  return rows;
}
function planPrice() { if (!S.plan || !S.plan.slots) return 0; RX = cacheRecipes(); const t = totals(needs(Object.values(S.plan.slots), S.plan.sv)); return t[cheapest(t).id]; }
function listText() {
  const out = ['Pirkinių sąrašas – Savaitės stalas', ''];
  const rows = listRows();
  CAT_ORDER.forEach(cid => { const l = rows.filter(r => r.cat === cid).sort((a, b) => a.t.localeCompare(b.t, 'lt')); if (!l.length) return; out.push(CATS.find(c => c[0] === cid)[1] + ':'); l.forEach(r => out.push('☐ ' + r.t)); out.push(''); });
  if (rows.length === 0) out.push('Sąrašas tuščias.');
  return out.join('\n').trim();
}
async function shareList() {
  const text = listText() + '\n\nSudaryta su nemokama šeimos valgiaraščio planuokle „Savaitės stalas“: https://laysiakas.github.io/savaites-stalas/';
  if (navigator.share) { try { await navigator.share({ title: 'Pirkinių sąrašas', text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast('Nukopijuota'); return; } catch (e) { }
  try { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); toast(ok ? 'Nukopijuota' : 'Nepavyko nukopijuoti'); } catch (e) { toast('Nepavyko nukopijuoti'); }
}
function syncListHide() {
  const pid = (S.plan && S.plan.id) || '';
  const week = (S.days || []).slice().sort().join(',');
  if (S.hideFor !== pid || S.hideWeek !== week) { S.hide = {}; S.hideFor = pid; S.hideWeek = week; }
}
const OPEN_FOR = new Set();
const STAPLE_RX = /aliej|cukrus|milt|pomidoru pasta|druska|pipir|prieskon|actas|kmyn|lauro|majoran|mairun|malta paprika|aitri.* paprik|cinamon|vanilin|kepimo|sultinio|garstyc|soju padaz|krakmol|kurkum|kumin|medus|mieles|zolel/;
function pantryItems() { return Object.values(DB.ings).filter(g => STAPLE_RX.test(norm(g.name))).sort((a, b) => a.name.localeCompare(b.name, 'lt')); }
function pantrySheet() {
  const list = pantryItems();
  openSheet(`<h2>Mano sandėlis</h2>
   <p class="small muted" style="margin:4px 0 12px">Pažymėkite, ką paprastai turite namie. Pažymėtos prekės kiekvieną savaitę automatiškai laikomos „turiu namie“, jų nereikės pirkti ir jos neįskaičiuojamos į kainą.</p>
   <div class="chips" id="pantrylist">${list.map(g => `<button type="button" class="chip ${isHome(g) ? 'on' : ''}" data-act="pantry-toggle" data-id="${esc(g.id)}" aria-pressed="${isHome(g)}">${isHome(g) ? '✓ ' : ''}${esc(g.name)}</button>`).join('')}</div>
   <button class="btn block" style="margin-top:16px" data-act="close">Atlikta</button>`);
}
function viewList() {
  RX = cacheRecipes();
  syncListHide();
  const hasPlan = !!S.plan;
  const need = hasPlan ? needs(Object.values(S.plan.slots), S.plan.sv) : new Map();
  const forMap = new Map();
  if (hasPlan) Object.values(S.plan.slots).forEach(rid => { const r = RX[rid]; if (r) r.items.forEach(it => { if (!forMap.has(it.id)) forMap.set(it.id, new Set()); forMap.get(it.id).add(r.name); }); });
  const t = hasPlan ? totals(need) : {}; const ch = hasPlan ? cheapest(t) : null; const as = hasPlan ? activeStore(t) : null;
  let html = `<form class="card fade addform" id="addform" autocomplete="off"><h2 style="margin-bottom:8px">Pridėti prekę</h2>
   <div class="row" style="gap:8px"><input class="input grow" id="addname" placeholder="pvz., duona" maxlength="60" aria-label="Prekės pavadinimas"><input class="input" id="addqty" placeholder="Kiekis" maxlength="30" style="width:96px" aria-label="Kiekis (nebūtina)"></div>
   <button class="btn block" type="submit" style="margin-top:10px">＋ Pridėti prekę</button></form>`;
  if (hasPlan) {
    html += `<div class="card fade" id="storecmp"><div class="row between"><h2 style="margin:0">Parduotuvių palyginimas</h2><span class="tag warn">orientacinės kainos</span></div>
  <p class="small muted" style="margin:6px 0 4px">Biudžetas ${eur(S.budget)}. Skaičiuojama visai savaitei, pilnomis pakuotėmis. Neįskaičiuoti produktai, kuriuos pažymėjote „Turiu namie“, ir jūsų pačių pridėtos prekės.</p>
  ${STORES.slice().sort((a, b) => t[a.id] - t[b.id]).map(s => { const e = estimatedCount(need, s.id); return `<div class="store ${s.id === ch.id ? 'best' : ''} ${s.id === as.id ? 'mine' : ''}"><div class="sn">${s.name}</div><div>${budgetBar(t[s.id], S.budget)}${e.n ? `<div class="tiny muted">iš jų ~${e.n} ${plw(e.n, 'prekė įvertinta', 'prekės įvertintos', 'prekių įvertintos')}</div>` : '<div class="tiny muted">visos kainos tikros</div>'}</div><div class="sv">${e.n ? '~' : ''}${eur(t[s.id])}</div></div>`; }).join('')}
  <p class="tiny muted" style="margin:8px 0 0" id="pricenote">${esc(priceNote())}. Tikros parduotuvių kainos žinomos tik daliai prekių, kitos – įverčiai. Kainos skiriasi pagal miestą, prekės ženklą ir akcijas.</p></div>`;
  }
  const allGen = [...need.entries()].map(([id, q]) => ({ g: DB.ings[id], q })).filter(x => x.g);
  const hidden = allGen.filter(x => S.hide[x.g.id]);
  const gen = allGen.filter(x => !S.hide[x.g.id]);
  const cus = S.custom;
  const total = gen.length + cus.length;
  if (!total) {
    return html + `<div class="empty fade"><div class="e">🛒</div><h3>Pirkinių sąrašas tuščias</h3><p>Pridėkite prekę aukščiau arba sudarykite savaitės planą.</p><a class="btn" href="#/planas">Į planą</a></div>`;
  }
  const leftLines = gen.filter(x => !S.ticks[x.g.id] && !isHome(x.g));
  const left = leftLines.length + cus.filter(c => !c.done).length;
  const leftSum = hasPlan ? leftLines.reduce((acc, x) => acc + (x.g.priced ? Math.ceil(x.q / x.g.packSize - 1e-9) * x.g.prices[as.id] : 0), 0) : 0;
  const boughtN = gen.filter(x => S.ticks[x.g.id]).length + cus.filter(c => c.done).length;
  html += `<div class="row between" style="margin:18px 4px 0"><b>${total} ${plw(total,'prekė','prekės','prekių')}</b><span class="small muted" id="leftcnt">liko nupirkti: ${left}${hasPlan && leftLines.length ? ` · ~${eur(leftSum)}` : ''}</span></div>
  <div class="row no-print" style="gap:8px;margin:10px 0 0"><button class="btn ghost sm grow" data-act="share-list">📤 Bendrinti</button><button class="btn ghost sm grow" data-act="clear-bought" ${boughtN ? '' : 'disabled'}>Pašalinti nupirktas prekes</button><button class="btn ghost sm grow" data-act="print">🖨 Spausdinti</button></div>
  <div class="row no-print" style="gap:8px;margin:8px 0 0"><button class="btn ghost sm grow" data-act="pantry">🧂 Mano sandėlis</button></div>
  ${hidden.length ? `<p class="tiny" style="margin:8px 4px 0"><button class="btn plain sm" data-act="toggle-hidden" id="showhidden">${S._showHidden ? 'Nerodyti paslėptų' : 'Rodyti paslėptas'} (${hidden.length})</button></p>` : ''}`;
  CAT_ORDER.forEach(cid => {
    const cname = CATS.find(c => c[0] === cid)[1];
    const list = gen.filter(x => x.g.cat === cid).sort((a, b) => a.g.name.localeCompare(b.g.name, 'lt'));
    const clist = cus.filter(c => c.cat === cid);
    if (!list.length && !clist.length) return;
    html += `<div class="cat">${cname}</div>`;
    clist.forEach(c => {
      html += `<div class="item custom ${c.done ? 'done' : ''}" data-cid="${esc(c.id)}">
        <button class="check" data-act="ctick" data-id="${esc(c.id)}" aria-label="Pažymėti kaip nupirktą">${c.done ? '✓' : ''}</button>
        <div class="grow"><div class="iname">${esc(c.name)}</div>${c.qty ? `<div class="iq">${esc(c.qty)}</div>` : ''}<div class="ifor">Jūsų prekė · neįskaičiuota į sąmatą</div></div>
        <div class="iright"><button class="xbtn" data-act="cdel" data-id="${esc(c.id)}" aria-label="Pašalinti prekę">✕</button></div></div>`;
    });
    list.forEach(({ g, q }) => {
      const packs = Math.ceil(q / g.packSize - 1e-9);
      const home = isHome(g), done = !!S.ticks[g.id];
      const fr = [...(forMap.get(g.id) || [])];
      const open = OPEN_FOR.has(g.id);
      const forTxt = fr.length > 3
        ? (open ? `${esc(fr.join(' · '))} <button type="button" class="morefor" data-act="more-for" data-id="${esc(g.id)}" aria-expanded="true">mažiau</button>`
          : `${esc(fr.slice(0, 3).join(' · '))} <button type="button" class="morefor" data-act="more-for" data-id="${esc(g.id)}" aria-expanded="false">ir dar ${fr.length - 3}</button>`)
        : esc(fr.join(' · '));
      const pr = g.priced ? (g.est && g.est[as.id] ? '~' : '') + eur(packs * g.prices[as.id]) : '–';
      html += `<div class="item ${done ? 'done' : ''} ${home ? 'home' : ''}">
        <button class="check" data-act="tick" data-id="${esc(g.id)}" aria-label="Pažymėti kaip nupirktą: ${esc(g.name)}" aria-pressed="${done}">${done ? '✓' : ''}</button>
        <div class="grow main"><div class="iname">${esc(g.name)}</div>
        <div class="iq">Pirkti: ${packs} × ${esc(packText(g))} · Receptams: ${fmtQty(q, g.unit)}</div>
        <div class="ifor">${forTxt}</div></div>
        <div class="iright">${home
          ? `<div class="homebadge">✓ Turiu namie</div><button class="homebtn undo" data-act="home" data-id="${esc(g.id)}">Grąžinti į sąrašą</button>`
          : `<div class="iprice">${pr}</div><button class="homebtn" data-act="home" data-id="${esc(g.id)}">＋ Jau turiu namie</button>`}</div></div>`;
    });
  });
  if (S._showHidden && hidden.length && hasPlan) {
    html += `<div class="cat">Paslėptos</div>`;
    hidden.forEach(({ g, q }) => {
      const packs = Math.ceil(q / g.packSize - 1e-9);
      const home = isHome(g);
      html += `<div class="item done hidden-item">
        <button class="check" data-act="tick" data-id="${esc(g.id)}" aria-label="Pažymėti" aria-pressed="true">✓</button>
        <div class="grow"><div class="iname">${esc(g.name)}</div>
        <div class="iq">Pirkti: ${packs} × ${esc(packText(g))} · Receptams: ${fmtQty(q, g.unit)}</div>
        <div class="ifor">Paslėpta iš sąrašo. Nuimkite varnelę, kad sugrįžtų.</div></div>
        <div class="iright"><div class="iprice">${g.priced && as ? (g.est && g.est[as.id] ? '~' : '') + eur(packs * g.prices[as.id]) : '–'}</div>
        ${home ? '<div class="homebadge">✓ Turiu namie</div>' : ''}</div></div>`;
    });
  }
  html += `<p class="tiny muted" style="margin:14px 4px">${hasPlan ? `Kiekiai susumuoti visai savaitei ir suapvalinti iki pakuočių („Pirkti“ – pakuotės parduotuvėje, „Receptams“ – kiek reikia pagal receptus). Kaina eilutėje – ${esc(as.name)}${prefStore() ? '' : ' (pigiausia)'}; „~“ reiškia įvertintą kainą. Vanduo neįtrauktas, prieskoniai pažymėti kaip turimi namie.` : ''} Jūsų pridėtos prekės neturi kainos ir į sąmatą neįskaičiuojamos.</p>` + disclaimer();
  return html;
}
const TIME_FILTERS = [['visi', 'Be ribos'], ['20', 'Iki 20 min.'], ['40', 'Iki 40 min.']];
function recipePasses(r, f, st) {
  const mf = st.mf || 'visi', only = st.only !== false, q = st.q || '', tf = st.tf || 'visi', df = st.df || 'visi', cf = st.cf || 'visi', fav = !!st.fav;
  if (mf !== 'visi' && !r.meals.includes(mf)) return false;
  if (only && !fits(r, f)) return false;
  if (q && !norm(r.name).includes(norm(q))) return false;
  if (tf !== 'visi' && !(r.time > 0 && r.time <= Number(tf))) return false;
  if (df !== 'visi' && r.difficulty !== df) return false;
  if (cf !== 'visi' && r.cuisine !== cf) return false;
  if (fav && !(S.favs || []).includes(r.id)) return false;
  return true;
}
const diffCls = d => d === 'Lengva' ? 'ok' : d === 'Vidutinė' ? 'warn' : 'bad';
function viewRecipes() {
  const f = familyFilters();
  const st = { q: S._q, mf: S._mf, only: S._only, tf: S._tf, df: S._df, cf: S._cf, fav: S._fav };
  const q = S._q || '', mf = S._mf || 'visi', only = S._only !== false, tf = S._tf || 'visi', df = S._df || 'visi', cf = S._cf || 'visi', fav = !!S._fav;
  const list = DB.recipes.filter(r => recipePasses(r, f, st));
  const chips = [['visi', 'Visi'], ...MEALS.filter(m => DB.hasMeal[m.id]).map(m => [m.id, m.name])].map(([id, n]) => `<button class="chip ${mf === id ? 'on' : ''}" data-act="mf" data-m="${id}">${n}</button>`).join('');
  const tchips = TIME_FILTERS.map(([id, n]) => `<button class="chip ${tf === id ? 'on' : ''}" data-act="tf" data-v="${id}">${n}</button>`).join('');
  const dchips = [['visi', 'Bet kokia'], ...DIFFS.map(d => [d, d])].map(([id, n]) => `<button class="chip ${df === id ? 'on' : ''}" data-act="df" data-v="${esc(id)}">${esc(n)}</button>`).join('');
  const cchips = [['visi', 'Visos'], ...CUISINES.map(c => [c.id, c.emoji + ' ' + c.name])].map(([id, n]) => `<button class="chip ${cf === id ? 'on' : ''}" data-act="cf" data-v="${esc(id)}">${n}</button>`).join('');
  const filtersOn = tf !== 'visi' || df !== 'visi' || cf !== 'visi' || fav;
  return `<div class="search fade" style="margin-top:8px"><input class="input" id="rsearch" type="search" placeholder="Ieškoti recepto" value="${esc(q)}" autocomplete="off"></div>
  <div class="chips" style="margin:12px 0 4px">${chips}<button class="chip ${fav ? 'on' : ''}" data-act="fav-filter">❤️ Mėgstami${(S.favs || []).length ? ' · ' + (S.favs || []).length : ''}</button></div>
  <div class="filters"><div class="flabel">Laikas</div><div class="chips" data-grp="tfilter">${tchips}</div>
  <div class="flabel">Sudėtingumas</div><div class="chips" data-grp="dfilter">${dchips}</div>
  <div class="flabel">Virtuvė</div><div class="chips" id="cfilter" data-grp="cfilter">${cchips}</div></div>
  <label class="row small" style="margin:10px 4px;gap:8px;cursor:pointer"><input type="checkbox" data-act="only" ${only ? 'checked' : ''}> Tik tinkantys visai šeimai</label>
  <div class="small muted" style="margin:0 4px 6px" id="rcount">Rasta receptų: ${list.length}</div>
  <div class="rlist">${list.map(r => { const bad = whyNot(r, f); return `<a class="meal" href="#/receptas/${encodeURIComponent(r.id)}">${thumbHtml(r)}<div class="grow">
   <div class="mt">${r.meals.map(m => MEAL_NAME[m]).join(' · ')}${r.cuisine ? ' · ' + esc(cuisineName(r.cuisine)) : ''}</div><div class="mn">${esc(r.name)}</div>
   <div class="mx">${r.time ? r.time + ' min. · ' : ''}${r.difficulty ? esc(r.difficulty.toLowerCase()) + ' · ' : ''}${num(r.kcal)} kcal · ${num(r.protein)} g baltymų</div>
   ${bad.length ? `<div class="mf" style="color:var(--red)">Netinka: ${esc(bad.join(', '))}</div>` : ''}</div></a>`; }).join('') || `<div class="empty"><div class="e">🔍</div><p>Receptų nerasta.</p>${filtersOn ? '<button class="btn ghost sm" data-act="clear-filters">Išvalyti filtrus</button>' : ''}</div>`}</div>`;
}
const isVeggie = r => !r.land.size && !r.meat.has('fish') && !r.meat.has('shellfish') && !r.allergens.has('fish') && !r.allergens.has('shellfish');
function allergenBlock(r, f) {
  const lbl = r.checkLabel ? '<p class="tiny muted" id="algcheck" style="margin:8px 0 0">Patikrinkite etiketę: kai kurių ingredientų sudėtis gali skirtis pagal gamintoją.</p>' : '';
  const chips = [...r.allergens].map(a => `<span class="tag ${f.allergens.has(a) ? 'bad' : 'warn'}">${ALG[a].name}</span>`).join('');
  if (r.allergenVerified) return `<div class="chips">${r.allergens.size ? chips : '<span class="tag ok">Nėra pagrindinių alergenų</span>'}</div>${lbl}`;
  return `<div class="chips"><span class="tag warn" id="algunverified">⚠ Alergenų duomenys nepatikrinti – patikrinkite ingredientus</span></div>${chips ? `<p class="tiny muted" style="margin:10px 0 6px">Žinomi alergenai:</p><div class="chips">${chips}</div>` : ''}${lbl}`;
}
/* Kaip skaičiuojamos porcijos: suaugusysis 1,0, vaikas ~0,6; tikslas koreguoja. */
function portionNote(detail = true) {
  const parts = S.members.map(m => `${esc(m.name)}: ${num(memberFactor(m), 2)}`);
  const rule = detail ? 'Porcijos skaičiuojamos pagal narius: suaugusysis – 1,0, vaikas – ~0,6 (tikslas „numesti svorio“ ×0,85, „auginti raumenis“ ×1,2).' : 'Porcijos: suaugusysis – 1,0, vaikas – ~0,6.';
  return `${rule}${parts.length ? ` Jūsų šeima: ${detail ? parts.join('; ') + '; iš viso ' : ''}${num(servings(), 1)} porc.` : ''}`;
}
function viewRecipe(id) {
  RX = cacheRecipes();
  const r = RX[id]; if (!r) return view404();
  const f = familyFilters(); const sv = (S.plan && S.plan.sv) || servings();
  const bad = whyNot(r, f);
  const cost = recipeCost(r, sv);
  const meta = [];
  if (r.time) meta.push(`<span class="tag meta">⏱ Iš viso ${r.time} min.</span>`);
  if (r.cookMin) meta.push(`<span class="tag meta">🔥 Gaminimo laikas ${r.cookMin} min.</span>`);
  if (r.difficulty) meta.push(`<span class="tag ${diffCls(r.difficulty)}">👩‍🍳 ${esc(r.difficulty)}</span>`);
  if (r.cuisine) meta.push(`<span class="tag meta">${cuisineEmoji(r.cuisine)} ${esc(cuisineName(r.cuisine))}</span>`);
  const photo = imageSrc(r.id);
  return `<div class="rhero fade${photo ? ' has-photo' : ''}" id="rhero">${photo ? `<img class="rphoto" src="${esc(photo)}" alt="${esc(r.name)}" width="640" height="480" loading="lazy" data-fallback="${esc(r.emoji)}">` : r.emoji}</div>
  ${photo ? creditHtml(r.id) : ''}
  <div class="row" style="align-items:flex-start;gap:8px"><h2 class="rtitle grow" style="margin:0">${esc(r.name)}</h2>
  <button class="fav-btn" data-act="toggle-fav" data-id="${esc(r.id)}" aria-label="${(S.favs || []).includes(r.id) ? 'Pašalinti iš mėgstamų' : 'Įtraukti į mėgstamus'}" aria-pressed="${(S.favs || []).includes(r.id) ? 'true' : 'false'}">${(S.favs || []).includes(r.id) ? '❤️' : '🤍'}</button></div>
  <div class="chips" style="margin:0 0 12px">${bad.length ? `<span class="tag bad">Netinka: ${esc(bad.join(', '))}</span>` : `<span class="tag ok">✓ Tinka visai šeimai</span>`}
  ${r.meals.map(m => `<span class="tag">${MEAL_NAME[m]}</span>`).join('')}${isVeggie(r) ? (r.vegan && !r.allergens.has('milk') && !r.allergens.has('egg') ? '<span class="tag ok">Veganiška</span>' : '<span class="tag ok">Vegetariška</span>') : ''}</div>
  ${meta.length ? `<div class="chips metarow" id="rmeta">${meta.join('')}</div>` : ''}
  ${bad.length ? '' : `<p class="tiny reason" id="rreason" style="margin:0 0 10px">${esc(fitReason(r, ''))}</p>`}
  ${r.tools.length ? `<div class="card tools" id="rtools"><h2>Ko prireiks</h2><div class="chips">${r.tools.map(t => `<span class="tag tool">🍳 ${esc(t)}</span>`).join('')}</div></div>` : ''}
  <div class="facts"><div><b>${r.time || '–'}</b><span>min.</span></div><div><b>${num(r.kcal)}</b><span>kcal porcijai</span></div><div><b>${num(r.protein)} g</b><span>baltymų</span></div><div><b>${eur(cost / sv).replace(/\s?€/, '')} €</b><span>porcijai</span></div></div>
  <button class="btn ghost block" style="margin:8px 0 0" data-act="add-to-list" data-id="${esc(r.id)}">🛒 Pridėti į sąrašą</button>
  ${r.steps.length ? `<button class="btn block cook-start" data-act="cook-start" data-id="${esc(r.id)}">👩‍🍳 Gaminimo režimas</button>` : ''}
  <div class="card"><div class="row between"><h2 style="margin:0">Ingredientai</h2><span class="small muted">${num(sv, 1)} ${plw(Math.round(sv * 10) % 10 === 0 ? sv : 2, 'porcija', 'porcijos', 'porcijų')}</span></div>
  <p class="tiny muted" style="margin:4px 0 2px">Kiekiai paskaičiuoti jūsų šeimai (${num(sv, 1)} porc.), o ne receptui rašytoms ${num(r.baseServings || 4)} ${plw(r.baseServings || 4, 'porcijai', 'porcijoms', 'porcijoms')}. Orientacinė kaina šeimai: <b>${eur(cost)}</b>.</p>
  <p class="tiny muted" style="margin:0 0 6px" id="portionnote">${portionNote()}</p>
  ${r.items.map(it => { const g = DB.ings[it.id]; return `<div class="ing"><span>${esc(g.name)}</span><b>${fmtQty(it.qty * sv, g.unit)}</b></div>`; }).join('')}</div>
  <div class="card" id="ralg"><h2>Alergenai</h2>${allergenBlock(r, f)}</div>
  ${r.steps.length ? `<div class="card" id="rsteps"><h2>Gaminimas</h2><ol class="steps big">${r.steps.map(x => `<li><span>${esc(x)}</span></li>`).join('')}</ol>
   <p class="tiny muted" style="margin:10px 0 0">Žingsniuose minimi kiekiai skaičiuoti ${num(r.baseServings || 4)} ${plw(r.baseServings || 4, 'porcijai', 'porcijoms', 'porcijoms')}. Jūsų šeimai (${num(sv, 1)} porc.) tikslūs kiekiai nurodyti ingredientų sąraše.</p></div>` : ''}
  ${r.tips.length ? `<div class="card tips" id="rtips"><h2>💡 Patarimai pradedantiesiems</h2><ul>${r.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
  ${r.sourceUrl ? `<p><a class="btn ghost block source-link" href="${esc(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">Pilnas receptas su nuotraukomis → lamaistas.lt</a></p>` : ''}
  ${disclaimer()}`;
}
/* ---------- Gaminimo režimas ---------- */
let COOK = null, WL = null, wlWanted = false, wlPending = false;
function updateWlNote() { const el = $('#wlnote'); if (el) el.textContent = WL ? '☀️ Ekranas neužges, kol gaminate' : ''; }
async function wlAcquire() {
  wlWanted = true;
  if (WL || wlPending || !('wakeLock' in navigator)) return;
  wlPending = true;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (!wlWanted) { try { lock.release(); } catch (e) { } } else { WL = lock; if (lock.addEventListener) lock.addEventListener('release', () => { if (WL === lock) { WL = null; updateWlNote(); } }); }
  } catch (e) { WL = null; }
  wlPending = false; updateWlNote();
}
function wlDrop() { if (WL) { const l = WL; WL = null; try { l.release(); } catch (e) { } } updateWlNote(); }
function wlRelease() { wlWanted = false; wlDrop(); }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) wlDrop();
  else if (wlWanted && route().p === 'gaminti') wlAcquire();
});
function viewCook(id) {
  RX = cacheRecipes();
  const r = RX[id]; if (!r || !r.steps.length) return view404();
  if (!COOK || COOK.id !== id) COOK = { id, i: 0 };
  const n = r.steps.length, i = Math.max(0, Math.min(n - 1, COOK.i)); COOK.i = i;
  const first = i === 0, last = i === n - 1;
  const info = [];
  if (first) {
    if (r.time) info.push(`⏱ Iš viso ${r.time} min.`);
    if (r.difficulty) info.push(`👩‍🍳 ${esc(r.difficulty)}`);
  }
  return `<div class="cook fade" id="cook">
   <div class="cook-top"><button class="cook-x" data-act="cook-exit" aria-label="Išeiti iš gaminimo režimo">✕ Išeiti</button><div class="cook-name">${esc(r.name)}</div></div>
   <div class="cook-label">Gaminimo režimas</div>
   <div class="cook-prog"><span id="cprog">Žingsnis ${i + 1} iš ${n}</span><div class="bar" role="progressbar" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${i + 1}"><i style="width:${Math.round((i + 1) / n * 100)}%"></i></div></div>
   <div class="cook-card"><div class="cook-num">${i + 1}</div><p class="cook-text" id="ctext">${esc(r.steps[i])}</p></div>
   ${first && (r.tools.length || info.length) ? `<div class="cook-extra">${info.length ? `<div class="chips">${info.map(x => `<span class="tag meta">${x}</span>`).join('')}</div>` : ''}${r.tools.length ? `<div class="small muted" style="margin-top:8px">Ko prireiks: ${esc(r.tools.join(', '))}</div>` : ''}</div>` : ''}
   ${last && r.tips.length ? `<div class="card tips"><h2>💡 Patarimai</h2><ul>${r.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
   <button class="btn plain sm cook-ings" data-act="cook-ings">🧾 Ingredientai</button>
   <div class="tiny muted cook-wl" id="wlnote"></div>
   <div class="cook-nav"><button class="btn plain big" data-act="cook-prev" ${first ? 'disabled' : ''}>‹ Atgal</button><button class="btn big" data-act="${last ? 'cook-done' : 'cook-next'}">${last ? 'Baigta ✓' : 'Toliau ›'}</button></div>
  </div>`;
}
function viewFamily() {
  const mem = S.members.map(m => {
    const parts = [m.kind === 'vaikas' ? 'Vaikas' : 'Suaugusysis'];
    (m.allergies || []).forEach(a => parts.push(ALG[a].name.toLowerCase()));
    parts.push(MEAT_SHORT[meatMode(m)]);
    if (bannedOf(m).trim()) parts.push('nevalgo: ' + bannedOf(m));
    if (m.goal && m.goal !== 'none') parts.push(GOALS.find(g => g.id === m.goal).name.toLowerCase());
    return `<div class="member"><div class="avatar">${m.kind === 'vaikas' ? '🧒' : '🧑'}</div><div class="grow"><b>${esc(m.name)}</b><div class="small muted">${esc(parts.join(' · ') || 'Apribojimų nenurodyta')}</div>
      <button type="button" class="btn ghost sm allergy-btn" data-act="edit-member" data-id="${m.id}">✏️ Alergijos ir ko nevalgo</button></div></div>`;
  }).join('');
  const dayChips = DAYS_SHORT.map((d, i) => `<button class="chip ${S.days.includes(i) ? 'on' : ''}" data-act="day" data-d="${i}">${d}</button>`).join('');
  const mealChips = MEALS.map(m => `<button class="chip ${S.meals.includes(m.id) ? 'on' : ''}" data-act="meal" data-m="${m.id}" ${DB.hasMeal[m.id] ? '' : 'disabled style="opacity:.45"'}>${m.name}</button>`).join('');
  return `<div class="card fade"><div class="row between"><h2 style="margin:0">Šeimos nariai</h2><span class="small muted">${num(servings(), 1)} porc.</span></div>
   ${mem || '<p class="muted small">Dar nepridėta nė vieno nario.</p>'}
   <p class="tiny muted" id="portionnote" style="margin:10px 0 0">${portionNote()}</p>
   <button class="btn ghost block" style="margin-top:10px" data-act="add-member">＋ Pridėti narį</button></div>
  <div class="card fade backup" id="backupcard">
    <h2>Atsarginė kopija</h2>
    <p class="tiny muted" style="margin:0 0 10px">Duomenys saugomi tik šiame įrenginyje – jei išvalysite naršyklę ar pakeisite telefoną, jie dings. Eksportuokite nustatymus, planą ir sandėlį į failą arba importuokite iš anksčiau išsaugotos kopijos (prieš pakeičiant duomenis paprašysime patvirtinti).</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn ghost sm grow" data-act="backup-export">📥 Eksportuoti</button><button class="btn ghost sm grow" data-act="backup-import">📤 Importuoti</button></div>
    <input type="file" id="backupfile" accept="application/json,.json" hidden>
  </div>
  <div class="card fade"><h2>Plano nustatymai</h2>
   <label class="f" for="budget">Savaitės biudžetas, €</label><input class="input" id="budget" type="number" inputmode="decimal" min="10" step="5" value="${S.budget}">
   <p class="tiny muted" style="margin:6px 2px 0">Biudžetas skirtas tik suplanuotiems valgiams, visai šeimai ir visai savaitei. Skaičiuojamos pilnos pakuotės; prekės, kurias jau turite namie, ir jūsų pačių pridėtos prekės neįskaičiuojamos.</p>
   <label class="f" id="storelbl">Kurioje parduotuvėje daugiausia perkate?</label>
   <div class="chips" role="radiogroup" aria-labelledby="storelbl" id="storechips"><button type="button" role="radio" aria-checked="${!prefStore()}" class="chip ${!prefStore() ? 'on' : ''}" data-act="pref-store" data-v="">Pigiausia</button>${STORES.map(x => `<button type="button" role="radio" aria-checked="${prefStore() === x.id}" class="chip ${prefStore() === x.id ? 'on' : ''}" data-act="pref-store" data-v="${x.id}">${x.name}</button>`).join('')}</div>
   <div class="tiny muted" style="margin:6px 2px 0">Plano kaina ir „Telpa į biudžetą“ skaičiuojami pagal pasirinktą parduotuvę.</div>
   <label class="f">Kuriuos valgymus planuoti</label><div class="chips">${mealChips}</div>
   ${DB.hasMeal.uzkandis ? '' : '<p class="tiny muted" style="margin:6px 2px 0">Užkandžių receptų kol kas nėra.</p>'}
   <label class="f">Greiti patiekalai</label>
   <div class="chips" id="quickchips"><button type="button" class="chip ${S.quick && S.quick.bf ? 'on' : ''}" aria-pressed="${!!(S.quick && S.quick.bf)}" data-act="quick" data-k="bf">Darbo dienų pusryčiai iki 15 min.</button><button type="button" class="chip ${S.quick && S.quick.dn ? 'on' : ''}" aria-pressed="${!!(S.quick && S.quick.dn)}" data-act="quick" data-k="dn">Vakarienė darbo dienomis iki 30 min.</button></div>
   <div class="tiny muted" style="margin:6px 2px 0">Planuotojas pirmenybę teiks greitesniems patiekalams pirmadienį–penktadienį. Jei tinkamų nėra, riba švelninama.</div>
   <label class="f">Savaitės tema</label>
   <div class="chips" id="themechips"><button class="chip ${!S.theme ? 'on' : ''}" data-act="theme" data-v="ivairi">Įvairi</button>${CUISINES.map(c => `<button class="chip ${S.theme === c.id ? 'on' : ''}" data-act="theme" data-v="${c.id}">${c.emoji} ${esc(c.name)}</button>`).join('')}</div>
   <div class="tiny muted" style="margin:6px 2px 0">Planuotojas pirmenybę teiks šios virtuvės pietums ir vakarienėms. Pusryčiai lieka įprasti. Jei tinkamų patiekalų mažai, tema švelninama.</div>
   <label class="f">Dienos</label><div class="chips">${dayChips}</div>
   <div class="row" style="gap:8px;margin-top:10px"><button class="btn plain sm" data-act="days-preset" data-v="all">Visa savaitė</button><button class="btn plain sm" data-act="days-preset" data-v="work">Darbo dienos</button><button class="btn plain sm" data-act="days-preset" data-v="wknd">Savaitgalis</button></div>
   <button class="btn block" style="margin-top:16px" data-act="regen">Sudaryti naują planą</button></div>
  ${disclaimer()}
  <div class="card fade"><h2>Apie</h2><p class="small muted" style="margin:0 0 10px">Receptų: ${DB.recipes.length}, produktų: ${Object.keys(DB.ings).length}. Planas sudaromas jūsų telefone pagal taisykles – be registracijos ir be mokesčių. Šeimos duomenys saugomi tik šiame įrenginyje. Renkama tik anonimiška lankytojų statistika.</p>
  <p class="tiny muted" id="datafresh" style="margin:0 0 10px">${DB.priceDate ? `Kainos atnaujintos: ${ltDate(DB.priceDate)}. ` : 'Kainos apytikslės. '}Programėlė veikia ir be interneto – receptai bei kainos išsaugomi telefone.</p>
  <a class="linkrow" href="#/privatumas"><span>🔒 Privatumo politika</span><span class="muted">›</span></a>
  <a class="linkrow" href="#/licencijos"><span>🖼️ Nuotraukų licencijos</span><span class="muted">›</span></a>
  <button type="button" class="btn ghost block" style="margin-top:14px" data-act="onboard-start">Pradėti iš naujo</button>
  ${isPlayTwa() ? '' : '<div class="support"><p class="tiny muted" style="margin:14px 0 8px">Programėlė nemokama ir be reklamų. Jei ji jums naudinga, galite savanoriškai paremti jos išlaikymą.</p><a class="btn ghost sm" href="https://revolut.me/laysiakas" target="_blank" rel="noopener">💛 Paremti projektą</a></div>'}
  <button class="btn danger sm" style="margin-top:14px" data-act="reset">Ištrinti visus duomenis</button></div>`;
}
let POLICY = null;
function mdToHtml(md) {
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  let out = '', inList = false;
  md.split(/\r?\n/).forEach(l => {
    if (/^\s*-\s+/.test(l)) { if (!inList) { out += '<ul>'; inList = true; } out += '<li>' + inline(l.replace(/^\s*-\s+/, '')) + '</li>'; return; }
    if (inList) { out += '</ul>'; inList = false; }
    if (/^#\s/.test(l)) out += '<h1>' + inline(l.slice(2)) + '</h1>';
    else if (/^##\s/.test(l)) out += '<h2>' + inline(l.slice(3)) + '</h2>';
    else if (l.trim()) out += '<p>' + inline(l) + '</p>';
  });
  return out + (inList ? '</ul>' : '');
}
function viewPolicy() {
  if (POLICY == null) { fetch('legal/privatumo-politika-lt.md').then(r => { if (!r.ok) throw 0; return r.text(); }).then(t => { POLICY = t; render(); }).catch(() => { POLICY = ''; render(); }); return '<div class="loading">Kraunama…</div>'; }
  if (!POLICY) return '<div class="empty"><div class="e">📄</div><p>Nepavyko įkelti privatumo politikos.</p></div>';
  return `<div class="card legal fade">${mdToHtml(POLICY)}</div>`;
}
function viewLicenses() {
  const rows = Object.keys(DB.images || {}).map(id => {
    const r = (RX[id] || (DB.recipes || []).find(x => x.id === id));
    const credit = creditHtml(id);
    if (!credit && !imageSrc(id)) return '';
    return `<div class="card"><b>${esc(r ? r.name : id)}</b>${credit}</div>`;
  }).filter(Boolean);
  return `<div class="legal fade"><h2>Nuotraukų licencijos</h2>
   ${rows.length ? rows.join('') : '<p class="muted">Kol kas nuotraukų nėra.</p>'}
   <p class="tiny muted">Nuotraukos rodomos tik su nurodytu autoriumi ir licencija. Jei iliustraciją sukūrėme patys, tai nurodoma.</p></div>`;
}
function view404() { return `<div class="empty fade"><div class="e">🍲</div><h3>Puslapis nerastas</h3><p>Tokio puslapio nėra.</p><a class="btn" href="#/planas">Grįžti į planą</a></div>`; }

/* ---------- Lapai (apatiniai langai) ---------- */
function openSheet(html, onMount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="overlay" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  requestAnimationFrame(() => { root.querySelector('.overlay').classList.add('show'); root.querySelector('.sheet').classList.add('show'); });
  onMount && onMount(root.querySelector('.sheet'));
}
function closeSheet() {
  const root = $('#sheet-root'); const sh = root.querySelector('.sheet'); if (!sh) return;
  sh.classList.remove('show'); root.querySelector('.overlay').classList.remove('show');
  setTimeout(() => root.innerHTML = '', 260);
}
/* Trumpa priežastis, kodėl patiekalas tinka: greitumas, apribojimai, šeima. */
function fitReason(r, key) {
  const out = [];
  const lim = key ? quickLimit(key) : 0;
  if (r.time && (lim ? r.time <= lim : r.time <= 30)) out.push(key && !lim ? 'Greitas' : 'Greitas – darbo dienai');
  const f = familyFilters();
  if (hasRestrictions() && !whyNot(r, f).length) out.push(...filterLine(f).slice(0, 2).map((x, i) => i ? x : x.charAt(0).toUpperCase() + x.slice(1)));
  else if (isVeggie(r)) out.push('Vegetariškas');
  if (!out.length || (S.members || []).some(m => m.kind === 'vaikas')) out.push('Tinka visai šeimai');
  return out.slice(0, 3).join(' · ');
}
function altRow(a, key) {
  return `<div class="alt" data-act="choose" data-key="${key}" data-id="${esc(a.r.id)}" role="button" tabindex="0"><div class="thumb">${a.r.emoji}</div><div class="grow"><b style="font-weight:650">${esc(a.r.name)}</b><div class="tiny muted">${num(a.r.kcal)} kcal · ${num(a.r.protein)} g baltymų</div><div class="tiny reason">${esc(fitReason(a.r, key))}</div></div><span class="tag ${a.delta > 0.005 ? 'warn' : 'ok'}">${a.delta > 0.005 ? '+' + eur(a.delta) : a.delta < -0.005 ? '−' + eur(-a.delta) : '±0 €'}</span></div>`;
}
function slotSheet(key) {
  const [d, meal] = key.split(':'); const r = RX[S.plan.slots[key]];
  const alts = alternatives(key);
  const locked = !!(S.plan.locks && S.plan.locks[key]);
  const LIMIT = 24;
  openSheet(`<div class="mt" style="color:var(--brand);font-weight:750;font-size:12px;text-transform:uppercase;letter-spacing:.06em">${DAYS[d]} · ${MEAL_NAME[meal]}</div>
   <h2>${esc(r.name)}</h2>
   <div class="row" style="gap:8px;margin:12px 0 8px"><a class="btn plain sm grow" href="#/receptas/${encodeURIComponent(r.id)}" data-act="close-nav">📖 Receptas</a><button class="btn sm grow" data-act="swap" data-key="${key}">⇄ Kitas variantas</button></div>
   <button class="btn ghost sm block" data-act="lock" data-key="${key}" aria-pressed="${locked}">${locked ? '🔓 Atrakinti' : '🔒 Užrakinti'}</button>
   <p class="tiny muted" style="margin:6px 2px 10px">${locked ? 'Šis patiekalas lieka, kai sudarote planą iš naujo.' : 'Užrakintas patiekalas nekeičiamas, kai sudarote planą iš naujo.'}</p>
   <div class="small muted" style="margin:0 2px 6px;font-weight:650">Arba pasirinkite patys${filterLine().length ? ' (taikomi šeimos apribojimai)' : ''}:</div>
   <input class="input" id="altq" type="search" placeholder="Ieškoti patiekalo" aria-label="Ieškoti patiekalo" autocomplete="off">
   <div id="altlist"></div>`, sh => {
      const list = sh.querySelector('#altlist'), q = sh.querySelector('#altq');
      const paint = () => {
        const qq = norm(q.value);
        const found = qq ? alts.filter(a => norm(a.r.name).includes(qq)) : alts;
        const shown = found.slice(0, qq ? 60 : LIMIT);
        list.innerHTML = (shown.map(a => altRow(a, key)).join('') || '<p class="muted small">Kitų tinkamų patiekalų nėra.</p>') + (!qq && found.length > LIMIT ? `<p class="tiny muted" style="margin:8px 2px">Rodoma ${LIMIT} iš ${found.length}. Ieškokite pagal pavadinimą.</p>` : '');
      };
      q.addEventListener('input', paint); paint();
    });
}
function memberSheet(id) {
  const m = S.members.find(x => x.id === id) || { id: null, name: '', kind: 'suauges', meat: 'yes', allergies: [], diets: [], goal: 'none', banned: '' };
  const tmp = JSON.parse(JSON.stringify(m));
  tmp.mode = meatMode(m);
  tmp.diets = (tmp.diets || []).filter(d => d === 'nopork');
  const chipOn = (terms, d) => terms.some(t => chipOfTerm(t) === d);
  const terms0 = parseTerms(bannedOf(tmp));
  const hintOf = mode => (MEAT_OPTIONS.find(o => o.id === mode) || {}).hint || '';
  openSheet(`<h2>${m.id ? 'Šeimos narys' : 'Naujas narys'}</h2>
   <label class="f" for="mname">Vardas</label><input class="input" id="mname" value="${esc(m.name)}" placeholder="pvz., Mama" maxlength="30">
   <label class="f">Amžius</label><div class="seg" data-grp="kind"><button data-v="suauges" class="${tmp.kind !== 'vaikas' ? 'on' : ''}">Suaugusysis</button><button data-v="vaikas" class="${tmp.kind === 'vaikas' ? 'on' : ''}">Vaikas</button></div>
   <label class="f" id="meatlbl">Ar valgote mėsą?</label><div class="choices" role="radiogroup" aria-labelledby="meatlbl" data-grp="meatmode">${MEAT_OPTIONS.map(o => `<button type="button" role="radio" aria-checked="${tmp.mode === o.id}" class="choice ${tmp.mode === o.id ? 'on' : ''}" data-v="${o.id}">${esc(o.name)}</button>`).join('')}</div>
   <div class="tiny muted" id="meathint" style="margin:6px 2px 0">${esc(hintOf(tmp.mode))}</div>
   <label class="f">Alergijos</label><div class="chips" data-grp="allergies">${ALLERGENS.map(a => `<button type="button" aria-pressed="${tmp.allergies.includes(a.id)}" class="chip ${tmp.allergies.includes(a.id) ? 'on' : ''}" data-v="${a.id}">${a.name}</button>`).join('')}</div>
   <label class="f" for="mbanned">Ko nevalgote?</label>
   <div class="chips" data-grp="banned"><button type="button" class="chip ${terms0.length ? '' : 'on'}" data-v="__none" aria-pressed="${terms0.length ? 'false' : 'true'}">Nieko</button>${DISLIKES.map(d => `<button type="button" aria-pressed="${chipOn(terms0, d)}" class="chip ${chipOn(terms0, d) ? 'on' : ''}" data-v="${d.id}">${esc(d.name)}</button>`).join('')}</div>
   <input class="input" id="mbanned" value="${esc(bannedOf(m))}" placeholder="pvz., brokoliai, svogūnai, grybai" style="margin-top:10px">
   <div class="tiny muted" style="margin:4px 2px 0">Pasirinkite dažniausius arba įrašykite savo, atskirdami kableliais. Ieškoma patiekalų pavadinimuose ir ingredientuose.</div>
   <label class="f">Tikslas</label><div class="seg" data-grp="goal">${GOALS.map(g => `<button data-v="${g.id}" class="${(tmp.goal || 'none') === g.id ? 'on' : ''}">${g.name}</button>`).join('')}</div>
   <div class="sheet-actions">${m.id ? `<button class="btn danger" data-act="del-member" data-id="${m.id}">Pašalinti</button>` : ''}<button class="btn grow" data-act="save-member">Išsaugoti</button></div>`,
    sh => {
      const inp = sh.querySelector('#mbanned');
      const syncBanned = () => {
        const terms = parseTerms(inp.value);
        sh.querySelectorAll('[data-grp="banned"] .chip').forEach(ch => {
          const on = ch.dataset.v === '__none' ? terms.length === 0 : chipOn(terms, DISLIKE_BY_ID[ch.dataset.v]);
          ch.classList.toggle('on', on); ch.setAttribute('aria-pressed', String(on));
        });
      };
      sh.addEventListener('click', e => {
        const b = e.target.closest('[data-v]'); if (!b) return; const grp = b.parentElement.dataset.grp; if (!grp) return;
        if (grp === 'kind' || grp === 'goal') {
          tmp[grp] = b.dataset.v; b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
        } else if (grp === 'meatmode') {
          tmp.mode = b.dataset.v;
          b.parentElement.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
          sh.querySelector('#meathint').textContent = hintOf(tmp.mode);
        } else if (grp === 'banned') {
          if (b.dataset.v === '__none') { inp.value = ''; tmp.banned = ''; syncBanned(); return; }
          const d = DISLIKE_BY_ID[b.dataset.v];
          let terms = parseTerms(inp.value);
          if (chipOn(terms, d)) terms = terms.filter(t => chipOfTerm(t) !== d);
          else terms.push(d.name.toLowerCase());
          inp.value = terms.join(', '); tmp.banned = inp.value; syncBanned();
        } else { const arr = tmp[grp]; const i = arr.indexOf(b.dataset.v); i >= 0 ? arr.splice(i, 1) : arr.push(b.dataset.v); b.classList.toggle('on'); b.setAttribute('aria-pressed', String(i < 0)); }
      });
      inp.addEventListener('input', () => { tmp.banned = inp.value; syncBanned(); });
      sh.querySelector('[data-act="save-member"]').addEventListener('click', () => {
        tmp.name = sh.querySelector('#mname').value.trim() || (tmp.kind === 'vaikas' ? 'Vaikas' : 'Suaugusysis');
        if (tmp.name !== m.name) tmp.auto = false;
        setMeatMode(tmp, tmp.mode); delete tmp.mode;
        tmp.banned = inp.value.trim();
        if (tmp.id) S.members = S.members.map(x => x.id === tmp.id ? tmp : x); else { tmp.id = uid(); S.members.push(tmp); }
        markStale(); closeSheet(); render(); toast('Išsaugota');
      });
    });
}
function seedFamily(force) {
  if (S.members.length && !force) return;
  const a = S._qa ?? 2, c = S._qc ?? 1;
  S.members = [];
  for (let i = 0; i < a; i++) S.members.push({ id: uid(), auto: true, name: a === 1 ? 'Suaugusysis' : a === 2 ? ['Mama', 'Tėtis'][i] : `Suaugusysis ${i + 1}`, kind: 'suauges', meat: 'yes', allergies: [], diets: [], goal: 'none', banned: '' });
  for (let i = 0; i < c; i++) S.members.push({ id: uid(), auto: true, name: c === 1 ? 'Vaikas' : `Vaikas ${i + 1}`, kind: 'vaikas', meat: 'yes', allergies: [], diets: [], goal: 'none', banned: '' });
  delete S._qa; delete S._qc;
}
function markStale() { if (S.plan) { S.stale = true; } save(); }

/* ---------- Pranešimai ---------- */
function isFav(id) { return (S.favs || []).includes(id); }
function toggleFav(id) {
  S.favs = S.favs || [];
  const i = S.favs.indexOf(id);
  if (i >= 0) S.favs.splice(i, 1); else S.favs.push(id);
  save(); render(); toast(i >= 0 ? 'Pašalinta iš mėgstamų' : 'Įtraukta į mėgstamus');
}
function exportBackup() {
  const payload = { v: 1, app: 'Savaitės stalas', saved: new Date().toISOString(), data: S };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'savaites-stalas-kopija.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Kopija atsisiųsta');
}
function validBackup(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (data.members && !Array.isArray(data.members)) return false;
  if (data.budget != null && !(Number(data.budget) > 0)) return false;
  if (data.favs && !Array.isArray(data.favs)) return false;
  if (data.custom && !Array.isArray(data.custom)) return false;
  return true;
}
function importBackupText(text) {
  let raw; try { raw = JSON.parse(text); } catch (e) { toast('Netinkama kopija'); return false; }
  const data = raw && raw.data && typeof raw.data === 'object' ? raw.data : raw;
  if (!validBackup(data)) { toast('Netinkama kopija'); return false; }
  if (!confirm('Pakeisti visus programėlės duomenis šia kopija? Dabartinis planas ir nustatymai bus pakeisti.')) return false;
  const next = Object.assign(defaults(), data);
  if (!Array.isArray(next.members)) next.members = [];
  if (!Array.isArray(next.favs)) next.favs = [];
  if (!Array.isArray(next.custom)) next.custom = [];
  if (!['lietuviu', 'italu', 'azijos', 'meksikieciu', 'graiku', 'indu'].includes(next.theme)) next.theme = '';
  S = next; migrateMembers(); save(); render(); toast('Kopija atkurta'); return true;
}
let tt, UNDO = null;
const snapshot = () => JSON.parse(JSON.stringify({ plan: S.plan, ticks: S.ticks, hide: S.hide, stale: S.stale }));
function toast(t, undo) {
  const el = $('#toast'); t = String(t || '');
  el.textContent = '';
  const sp = document.createElement('span'); sp.className = 'toast-t'; sp.textContent = t; el.appendChild(sp);
  UNDO = undo || null;
  if (undo) { const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-undo'; b.dataset.act = 'undo'; b.textContent = 'Atšaukti'; el.appendChild(b); }
  el.classList.toggle('has-undo', !!undo);
  el.classList.toggle('over-sheet', !!document.querySelector('.sheet.show'));
  el.classList.add('show'); clearTimeout(tt);
  tt = setTimeout(() => { el.classList.remove('show'); el.classList.remove('over-sheet'); }, undo ? 7000 : 2600);
}
function doUndo() {
  if (!UNDO) return; const u = UNDO; UNDO = null;
  S.plan = u.plan; S.ticks = u.ticks || {}; S.hide = u.hide || {}; S.stale = !!u.stale; save(); closeSheet(); render();
  toast('Pakeitimas atšauktas');
}

/* ---------- Maršrutai ---------- */
function route() { const h = location.hash.replace(/^#\/?/, ''); const [p0, ...rest] = h.split('/'); const p = p0.split('?')[0]; return { p: p || 'planas', arg: decodeURIComponent(rest.join('/')) }; }
function render() {
  const { p, arg } = route();
  const titles = { gaminti: 'Gaminimo režimas', planas: 'Savaitės stalas', privatumas: 'Privatumo politika', licencijos: 'Nuotraukų licencijos', pirkiniai: 'Pirkinių sąrašas', receptai: 'Receptai', seima: 'Šeima ir nustatymai', receptas: 'Receptas', kucios: 'Kūčių stalas' };
  let html;
  try {
    html = (window.__kucios && window.__kucios.view(p, arg)) || (window.__share && window.__share.view(p, arg)) || (p === 'planas' ? viewPlan() : p === 'pirkiniai' ? viewList() : p === 'receptai' ? viewRecipes() : p === 'seima' ? viewFamily() : p === 'receptas' ? viewRecipe(arg) : p === 'gaminti' ? viewCook(arg) : p === 'privatumas' ? viewPolicy() : p === 'licencijos' ? viewLicenses() : view404());
  } catch (e) { console.error(e); html = `<div class="empty"><div class="e">😕</div><h3>Įvyko klaida</h3><p>Pabandykite atnaujinti puslapį.</p></div>`; }
  $('#title').textContent = titles[p] || 'Puslapis nerastas';
  document.title = (p === 'receptas' && RX[arg] ? RX[arg].name + ' – ' : p !== 'planas' && titles[p] ? titles[p] + ' – ' : '') + 'Savaitės stalas';
  document.body.classList.toggle('cooking', p === 'gaminti');
  $('#back').hidden = !(p === 'receptas' || p === 'privatumas' || p === 'licencijos');
  $('#logo').hidden = p !== 'planas'; $('#title').hidden = p === 'planas';
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === p || (p === 'receptas' && a.dataset.tab === 'receptai') || ((p === 'privatumas' || p === 'licencijos') && a.dataset.tab === 'seima')));
  app.className = 'app' + (((p === 'planas' && S.started && S.plan) || p === 'receptai') ? ' wide' : '');
  app.innerHTML = html;
  if (window.__share) window.__share.after(p, arg);
  if (window.__kucios) window.__kucios.after(p, arg);
  bindImgFallback();
  const rs = $('#rsearch'); if (rs) rs.addEventListener('input', e => { S._q = e.target.value; const pos = e.target.selectionStart; render(); const n = $('#rsearch'); n.focus(); n.setSelectionRange(pos, pos); });
  const bi = $('#budget'); if (bi) bi.addEventListener('change', e => { const v = Math.max(10, Number(e.target.value) || S.budget); S.budget = v; markStale(); render(); toast('Biudžetas atnaujintas'); });
  const af = $('#addform'); if (af) af.addEventListener('submit', e => { e.preventDefault(); const nm = $('#addname').value, qy = $('#addqty').value; if (!nm.trim()) { $('#addname').focus(); return; } addCustom(nm, qy); render(); const n = $('#addname'); if (n) n.focus(); });
  const bf = $('#backupfile'); if (bf) bf.addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => importBackupText(String(rd.result || '')); rd.readAsText(f); e.target.value = ''; });
  if (p === 'gaminti') { wlAcquire(); updateWlNote(); } else if (wlWanted || WL) wlRelease();
  const qb = $('#qbudget'); if (qb) qb.addEventListener('input', e => { const v = Number(e.target.value); if (v > 0) S.budget = v; });
  if (window.__vedlys) window.__vedlys.sync();
}
let lastRoute = '';
window.addEventListener('hashchange', () => { const r = location.hash; if (!r.startsWith('#/receptas')) window.scrollTo(0, 0); else window.scrollTo(0, 0); lastRoute = r; closeSheet(); render(); });
window.addEventListener('scroll', () => $('#topbar').classList.toggle('scrolled', window.scrollY > 4), { passive: true });
$('#back').addEventListener('click', () => { if (history.length > 1) history.back(); else location.hash = (route().p === 'privatumas' || route().p === 'licencijos') ? '#/seima' : '#/receptai'; });

/* ---------- Veiksmai ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act;
  const stop = () => { e.preventDefault(); e.stopPropagation(); };
  switch (act) {
    case 'close': closeSheet(); break;
    case 'close-nav': closeSheet(); break;
    case 'qs': { stop(); const k = el.dataset.k === 'a' ? '_qa' : '_qc'; const cur = S[k] ?? (k === '_qa' ? 2 : 1); S[k] = Math.max(k === '_qa' ? 1 : 0, Math.min(10, cur + Number(el.dataset.d))); render(); break; }
    case 'qs-meal': { stop(); const m = el.dataset.m; S.meals = S.meals.includes(m) ? S.meals.filter(x => x !== m) : [...S.meals, m]; render(); break; }
    case 'qs-days': stop(); S.days = el.dataset.v === 'work' ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5, 6]; render(); break;
    case 'qs-seima': {
      stop();
      const bq = Number(($('#qbudget') || {}).value); if (bq > 0) S.budget = bq;
      seedFamily(); S.started = true; save(); location.hash = '#/seima'; break;
    }
    case 'qs-go': {
      stop();
      const b = Number(($('#qbudget') || {}).value); if (b > 0) S.budget = b;
      if (!S.meals.length) { toast('Pasirinkite bent vieną valgymą'); break; }
      seedFamily(); S.started = true; const before = S.plan; generate(); render();
      toast(S.plan !== before ? 'Planas sudarytas' : 'Nepavyko sudaryti plano. Palaukite, kol įsikels receptai, ir bandykite dar kartą.'); break;
    }
    case 'open-recipe': S.hintSeen = true; save(); location.hash = '#/receptas/' + encodeURIComponent(el.dataset.id); break;
    case 'slot': stop(); S.hintSeen = true; save(); slotSheet(el.dataset.key); break;
    case 'swap': {
      stop(); const key = el.dataset.key; const alts = alternatives(key);
      if (!alts.length) { toast('Kitų tinkamų patiekalų nėra'); break; }
      const snap = snapshot();
      const top = alts.slice(0, 5); const pickA = top[Math.floor(Math.random() * top.length)];
      S.plan.slots[key] = pickA.r.id; save(); closeSheet(); render(); toast('Pakeista: ' + pickA.r.name, snap); break;
    }
    case 'choose': { const snap = snapshot(); S.plan.slots[el.dataset.key] = el.dataset.id; save(); closeSheet(); render(); toast('Patiekalas pakeistas', snap); break; }
    case 'lock': {
      stop(); const k = el.dataset.key; S.plan.locks = S.plan.locks || {};
      const on = !S.plan.locks[k]; if (on) S.plan.locks[k] = true; else delete S.plan.locks[k];
      save(); closeSheet(); render(); toast(on ? 'Patiekalas užrakintas' : 'Patiekalas atrakintas'); break;
    }
    case 'undo': stop(); doUndo(); break;
    case 'hint-ok': S.hintSeen = true; save(); render(); break;
    case 'hint-show': stop(); S.hintSeen = false; save(); render(); break;
    case 'jump': { stop(); const sec = document.getElementById('day-' + el.dataset.d); if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); break; }
    case 'regen-day': {
      stop(); const snap = snapshot(), before = S.plan; generate({ onlyDay: Number(el.dataset.d) });
      render(); toast(S.plan !== before ? DAYS[Number(el.dataset.d)] + ' perkurta' : 'Nepavyko perkurti dienos', S.plan !== before ? snap : null); break;
    }
    case 'regen': {
      stop();
      if (!S.meals.length) { toast('Pasirinkite bent vieną valgymą'); break; }
      if (!S.days.length) { toast('Pasirinkite bent vieną dieną'); break; }
      const hasTicks = Object.keys(S.ticks || {}).some(k => S.ticks[k]) || Object.keys(S.hide || {}).length;
      if (hasTicks && !confirm('Sudaryti planą iš naujo? Bus išvalytos nupirktų prekių varnelės.')) break;
      const snap = S.plan ? snapshot() : null, before = S.plan;
      S.started = true; generate();
      if (S.plan === before) { toast('Nepavyko sudaryti plano. Patikrinkite apribojimus arba palaukite, kol įsikels receptai.'); render(); break; }
      if (route().p !== 'planas') location.hash = '#/planas'; else { render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      toast('Naujas planas sudarytas', snap); break;
    }
    case 'cheaper': {
      stop(); const before = S.plan, snap = cheaperPlan();
      render(); toast(S.plan !== before ? 'Sudarytas pigesnis planas' : 'Pigesnio plano rasti nepavyko', S.plan !== before ? snap : null); break;
    }
    case 'raise-budget': { stop(); const v = Number(el.dataset.v); if (v > 0) { S.budget = v; save(); render(); toast('Biudžetas padidintas iki ' + eur(v)); } break; }
    case 'pref-store': S.prefStore = STORES.some(x => x.id === el.dataset.v) ? el.dataset.v : ''; markStale(); render(); break;
    case 'more-for': { stop(); const id = el.dataset.id; if (OPEN_FOR.has(id)) OPEN_FOR.delete(id); else OPEN_FOR.add(id); render(); break; }
    case 'pantry': pantrySheet(); break;
    case 'pantry-toggle': {
      stop(); const g = DB.ings[el.dataset.id]; if (!g) break;
      S.home[g.id] = !isHome(g); save();
      const on = isHome(g); el.classList.toggle('on', on); el.setAttribute('aria-pressed', String(on)); el.textContent = (on ? '✓ ' : '') + g.name; render(); break;
    }
    case 'ctick': { const c = S.custom.find(x => x.id === el.dataset.id); if (c) { c.done = !c.done; save(); render(); } break; }
    case 'cdel': { S.custom = S.custom.filter(x => x.id !== el.dataset.id); save(); render(); break; }
    case 'clear-bought': { const n = S.custom.filter(c => c.done).length + Object.keys(S.ticks).filter(k => S.ticks[k] && !S.hide[k]).length; S.custom = S.custom.filter(c => !c.done); Object.keys(S.ticks).forEach(k => { if (S.ticks[k]) S.hide[k] = true; }); save(); render(); toast(n ? 'Nupirktos prekės pašalintos' : 'Nėra nupirktų prekių'); break; }
    case 'share-list': shareList(); break;
    case 'add-to-list': { const n = addRecipeToList(el.dataset.id); toast(n ? 'Pridėta prekių: ' + n : 'Visos prekės jau sąraše'); break; }
    case 'tick': { const id = el.dataset.id; S.ticks[id] = !S.ticks[id]; if (!S.ticks[id] && S.hide) delete S.hide[id]; save(); render(); break; }
    case 'home': { const g = DB.ings[el.dataset.id]; S.home[g.id] = !isHome(g); save(); render(); break; }
    case 'mf': S._mf = el.dataset.m; render(); break;
    case 'tf': S._tf = el.dataset.v; save(); render(); break;
    case 'df': S._df = el.dataset.v; save(); render(); break;
    case 'clear-filters': S._tf = 'visi'; S._df = 'visi'; S._cf = 'visi'; save(); render(); break;
    case 'cf': S._cf = el.dataset.v; save(); render(); break;
    case 'theme': S.theme = parseCuisine(el.dataset.v); markStale(); render(); break;
    case 'toggle-hidden': S._showHidden = !S._showHidden; render(); break;
    case 'toggle-fav': stop(); toggleFav(el.dataset.id); break;
    case 'fav-filter': S._fav = !S._fav; render(); break;
    case 'print': stop(); window.print(); break;
    case 'backup-export': stop(); exportBackup(); break;
    case 'backup-import': stop(); { const inp = $('#backupfile'); if (inp) inp.click(); } break;
    case 'quick': { S.quick = S.quick || { bf: false, dn: false }; S.quick[el.dataset.k] = !S.quick[el.dataset.k]; markStale(); render(); break; }
    case 'cook-start': stop(); COOK = { id: el.dataset.id, i: 0 }; location.hash = '#/gaminti/' + encodeURIComponent(el.dataset.id); break;
    case 'cook-next': stop(); if (COOK) { COOK.i++; render(); window.scrollTo(0, 0); } break;
    case 'cook-prev': stop(); if (COOK && COOK.i > 0) { COOK.i--; render(); window.scrollTo(0, 0); } break;
    case 'cook-exit': stop(); location.hash = '#/receptas/' + encodeURIComponent(COOK ? COOK.id : ''); break;
    case 'cook-done': stop(); { const id = COOK ? COOK.id : ''; COOK = null; location.hash = '#/receptas/' + encodeURIComponent(id); toast('Skanaus!'); } break;
    case 'cook-ings': { stop(); const r = RX[COOK && COOK.id]; if (!r) break; const sv = (S.plan && S.plan.sv) || servings();
      openSheet(`<h2>Ingredientai</h2><p class="tiny muted" style="margin:0 0 6px">Kiekiai jūsų šeimai (${num(sv, 1)} porc.)</p>${r.items.map(it => { const g = DB.ings[it.id]; return `<div class="ing"><span>${esc(g.name)}</span><b>${fmtQty(it.qty * sv, g.unit)}</b></div>`; }).join('')}<button class="btn block" style="margin-top:14px" data-act="close">Uždaryti</button>`); break; }
    case 'only': S._only = el.checked; render(); break;
    case 'add-member': memberSheet(null); break;
    case 'edit-member': memberSheet(el.dataset.id); break;
    case 'del-member': S.members = S.members.filter(m => m.id !== el.dataset.id); markStale(); closeSheet(); render(); toast('Narys pašalintas'); break;
    case 'day': { const d = Number(el.dataset.d); S.days = S.days.includes(d) ? S.days.filter(x => x !== d) : [...S.days, d].sort(); markStale(); render(); break; }
    case 'days-preset': S.days = el.dataset.v === 'work' ? [0, 1, 2, 3, 4] : el.dataset.v === 'wknd' ? [5, 6] : [0, 1, 2, 3, 4, 5, 6]; markStale(); render(); break;
    case 'meal': { const m = el.dataset.m; S.meals = S.meals.includes(m) ? S.meals.filter(x => x !== m) : [...S.meals, m]; markStale(); render(); break; }
    case 'onboard-start': if (window.__vedlys) window.__vedlys.start({ rerun: true }); break;
    case 'reset': if (confirm('Ištrinti visus duomenis ir pradėti iš naujo?')) { localStorage.removeItem(KEY); S = defaults(); location.hash = '#/planas'; render(); } break;
  }
});

document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('[role="link"][data-act],[role="button"][data-act]')) { e.preventDefault(); e.target.click(); return; }
  if (route().p !== 'gaminti' || !COOK) return;
  if (e.key === 'ArrowRight') { const b = document.querySelector('[data-act="cook-next"],[data-act="cook-done"]'); if (b) b.click(); }
  if (e.key === 'ArrowLeft') { const b = document.querySelector('[data-act="cook-prev"]'); if (b && !b.disabled) b.click(); }
});
/* ---------- Paleidimas ---------- */
loadData().then(() => { RX = cacheRecipes(); if (S.plan && S.plan.slots && Object.values(S.plan.slots).some(id => !RX[id])) { S.plan = null; S.started = S.members.length > 0; } save(); render(); })
  .catch(e => { console.error(e); app.innerHTML = `<div class="empty"><div class="e">😕</div><h3>Nepavyko įkelti receptų</h3><p>Patikrinkite interneto ryšį ir atnaujinkite puslapį.</p></div>`; });
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
function cuisineCounts() {
  const c = { explicit: {}, map: {}, inferred: {}, total: {}, untagged: 0, recipes: DB.recipes.length };
  DB.recipes.forEach(r => {
    if (!r.cuisine) { c.untagged++; return; }
    const src = r.cuisineSource || 'inferred';
    if (!c[src]) c[src] = {};
    c[src][r.cuisine] = (c[src][r.cuisine] || 0) + 1;
    c.total[r.cuisine] = (c.total[r.cuisine] || 0) + 1;
  });
  return c;
}
window.__stalas = { alternatives, plw, fmtQty, fitReason, cheaperPlan, todayCard, filterLine, DISLIKE_GEN, MEAT_OPTIONS, MEAT_SHORT, meatMode, setMeatMode, seasonOk, estimatedCount, priceNote, activeStore, prefStore, allergenBlock, restrPills, portionNote, snapshot, STORES, DAYS, isPlayTwa, detectPlayTwa, norm, stemsOf, termHits, sameFood, whyNot, fits, familyFilters, recipeSourceUrl, bannedOf, DISLIKES, chipHits, chipOfTerm, adaptRecipe, adaptIngredient, build, parseCuisineMap, quickBonus, quickLimit, addCustom, addRecipeToList, guessCat, listText, QUICK_LIMITS, minTotal, needs, servings, generate, recipePasses, inferCuisine, parseCuisine, themeBonus, themeOfMeal, imageSrc, creditHtml, safeHttp, cuisineCounts, CUISINES, cuisineName, applyPriceOverrides, isFav, toggleFav, exportBackup, importBackupText, validBackup, save, seedFamily, render, toast, markStale, migrateMembers, ALLERGENS, listRows, planPrice, uid, KEY, get S() { return S; }, get DB() { return DB; }, get ready() { return DB.recipes.length > 0; }, get WL() { return WL; } };
})();
