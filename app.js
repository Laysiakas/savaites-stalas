'use strict';
/* Savaitės stalas – v1. Viskas veikia naršyklėje, duomenys saugomi localStorage. */
(function () {
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const money = new Intl.NumberFormat('lt-LT', { style: 'currency', currency: 'EUR' });
const eur = x => money.format(x || 0);
const num = (x, d = 0) => new Intl.NumberFormat('lt-LT', { maximumFractionDigits: d }).format(x);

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
  { id: 'gluten', name: 'Gliutenas', free: 'be gliuteno', alias: ['gluten', 'gliutenas', 'glitimas', 'kvieciai', 'wheat'] },
  { id: 'milk', name: 'Pienas', free: 'be pieno', alias: ['milk', 'pienas', 'pieno', 'laktoze', 'dairy', 'lactose'] },
  { id: 'egg', name: 'Kiaušiniai', free: 'be kiaušinių', alias: ['egg', 'eggs', 'kiausiniai', 'kiausinis'] },
  { id: 'nuts', name: 'Riešutai', free: 'be riešutų', alias: ['nuts', 'nut', 'tree nuts', 'peanut', 'peanuts', 'riesutai', 'zemes riesutai'] },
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
  { id: 'veg', name: 'Vegetaras', free: 'vegetariška' },
  { id: 'nopork', name: 'Be kiaulienos', free: 'be kiaulienos' },
  { id: 'nofish', name: 'Be žuvies', free: 'be žuvies' }
];
const GOALS = [{ id: 'none', name: 'Jokio' }, { id: 'lose', name: 'Numesti svorio' }, { id: 'gain', name: 'Auginti raumenis' }];
const CATS = [
  ['darzoves', 'Daržovės ir vaisiai', /agurk(?!ai raug)|bulv(?!iu krakmol)|burok|cesnak|citrin|kopust|krap|mork|paprikos|saldziosios|petraz|grybai|pievagryb|pomidorai$|salier|svogun|rugstyn|zirneliai|obuol|banan|cukinij|spinat|uogos/],
  ['pieno', 'Pieno produktai ir kiaušiniai', /pien|kefyr|griet|sviest|suris|varsk|kiausin|jogurt|mocarel/],
  ['mesa', 'Mėsa ir žuvis', /kiaul|jaut|vist|sonin|zarn|fars|malta mesa|desrel|silk|upetak|zuv|lasis|menk|krevet/],
  ['kruopos', 'Kruopos, miltai ir duona', /aviz|grik|ryz|makaron|milt|manu|perlin|duon|dziuves|zirniai|krakmol|tortilij|lesiai/],
  ['prieskoniai', 'Prieskoniai ir padažai', /druska|pipir|kmyn|majoran|^malta paprika|cinamon|lauro|vanilin|kepimo|actas|garstyc|sultinio|soju padaz/],
  ['kita', 'Kita', /.*/]
];
const PANTRY_DEFAULT = /^(druska|malti juodieji pipirai|pipirai|lauro lapai|kmynai|majoranas|malta paprika|cinamonas|vanilinis cukrus|kepimo milteliai|actas)$/;
const EMOJI = [[/saltibar/, '🩷'], [/kose|kosė/, '🥣'], [/blyn|varskeciai|lietin|sirnik/, '🥞'], [/omlet|kiausin/, '🍳'], [/sumust/, '🥪'],
  [/sriub|barsc/, '🍲'], [/silk|zuv|upetak|lasis|menk/, '🐟'], [/krevet/, '🍤'], [/koldun|virtin/, '🥟'], [/makaron/, '🍝'], [/cepelin|kugel|bulv/, '🥔'],
  [/vistien/, '🍗'], [/kotlet|maltin|kiaulien|jautien/, '🍖'], [/plov/, '🍛'], [/kopust|balandel/, '🥬'], [/grib|gryb/, '🍄'], [/vedar|desrel/, '🌭'],
  [/zirni|pupel|avinzirn|lesi/, '🫘'], [/apkep/, '🥧'], [/troskin/, '🥘'], [/grik|ryz/, '🍚'], [/tofu/, '🥢'], [/uog|glotn/, '🍓'], [/obuol/, '🍏'], [/banan/, '🍌']];

/* ---------- Saugykla ---------- */
const KEY = 'savaites-stalas-v1';
const defaults = () => ({ started: false, members: [], budget: 80, meals: ['pusryciai', 'pietus', 'vakariene'], days: [0, 1, 2, 3, 4, 5, 6], plan: null, ticks: {}, home: {}, stale: false });
let S;
try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = defaults(); }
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
function meatFrom(text) {
  const t = norm(text); const s = new Set();
  if (/pork|kiaul|sonin|desrel|vedar|zarnel|spirg|kumpi/.test(t)) s.add('pork');
  if (/beef|jaut/.test(t)) s.add('beef');
  if (/poultry|chicken|vist(?!u kiaus)|kalakut|antien|paukst/.test(t)) s.add('chicken');
  if (/fish|zuv|silk|upetak|lasis|menk|tunas|skumbr|merlang/.test(t)) s.add('fish');
  if (/shellfish|krevet|vezegyv|midij/.test(t)) s.add('shellfish');
  if (/meat|malta mesa/.test(t)) s.add('pork');
  return s;
}
function adaptIngredient(o) {
  const id = String(pick(o, ['id', 'key', 'slug', 'kodas']) || norm(pick(o, ['name_lt', 'name', 'pavadinimas'])).replace(/ /g, '-'));
  const name = String(pick(o, ['name_lt', 'pavadinimas', 'name', 'title']) || id);
  const ui = unitInfo(pick(o, ['unit', 'vienetas', 'matas', 'base_unit']) || 'g');
  let pack = Number(pick(o, ['pack_size', 'packSize', 'pakuote', 'pakuotes_dydis', 'package_size']) || (o.pack && (o.pack.size || o.pack.qty)) || 0);
  if (!(pack > 0)) pack = ui.u === 'vnt' ? 1 : 1000;
  const raw = pick(o, ['prices', 'kainos', 'price']) || {};
  const prices = {};
  STORES.forEach(st => {
    let v = (raw && typeof raw === 'object') ? raw[st.id] : raw;
    if (v == null) v = o[st.id] != null ? o[st.id] : o['price_' + st.id];
    if (v && typeof v === 'object') v = pick(v, ['eur', 'price', 'kaina', 'value']);
    v = Number(v); if (v > 0) prices[st.id] = v;
  });
  const vals = Object.values(prices);
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  STORES.forEach(st => { if (!(st.id in prices) && avg) prices[st.id] = avg; });
  const n = norm(name + ' ' + id);
  const catRaw = o.category ? norm(o.category) : '';
  let cat = (CATS.find(c => c[0] === catRaw) || CATS.find(c => c[2].test(norm(name))) || CATS[5])[0];
  if (catRaw === 'saldyti' || catRaw === 'konservai') cat = catRaw === 'saldyti' ? 'darzoves' : 'kita';
  return {
    id, name, unit: ui.u, packSize: pack * ui.f, packLabel: o.pack_label || '', prices, priced: avg > 0,
    allergens: parseAllergens(pick(o, ['allergens', 'alergenai'])),
    meat: o.meat ? meatFrom(o.meat) : (o.category ? new Set() : meatFrom(n)),
    kcal: Number(o.kcal) || 0, protein: Number(o.protein) || 0, cat,
    pantry: PANTRY_DEFAULT.test(norm(name))
  };
}
function adaptRecipe(o, ings) {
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
    if (!ing) { ing = adaptIngredient({ id: iid, name: pick(x, ['name_lt', 'name']) || iid, unit: ui.u, pack_size: qty || 1 }); ings[iid] = ing; }
    items.push({ id: ing.id, qty: qty / servings });
  });
  const allergens = parseAllergens(pick(o, ['allergens', 'alergenai']));
  items.forEach(it => ings[it.id].allergens.forEach(a => allergens.add(a)));
  const tags = (o.tags || []).map(norm);
  let meat = new Set();
  tags.forEach(t => meatFrom(t.replace('contains ', '')).forEach(m => meat.add(m)));
  items.forEach(it => ings[it.id].meat.forEach(m => meat.add(m)));
  if (tags.includes('vegetarian') || tags.includes('vegan')) meat = new Set();
  if (allergens.has('fish')) meat.add('fish');
  if (allergens.has('shellfish')) meat.add('shellfish');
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
  return {
    id, name, emoji, meals, time: Number(pick(o, ['prep_minutes', 'timeMin', 'time', 'laikas'])) || 0,
    items, steps: pick(o, ['steps_lt', 'steps', 'zingsniai', 'instructions']) || [], kcal: kcal || 0, protein: protein || 0,
    allergens, meat, vegan: tags.includes('vegan'), sourceUrl
  };
}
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
function safeDataName(f) {
  const n = String(f || '').split(/[/\\]/).pop();
  return /^[A-Za-z0-9._-]+\.json$/.test(n) ? n : '';
}
function mergeById(chunks) {
  const map = {};
  chunks.forEach(chunk => asArr(chunk).forEach(o => {
    const id = String(pick(o, ['id', 'key', 'slug']) || '');
    map[id || ('_' + Object.keys(map).length)] = o;
  }));
  return Object.values(map);
}
async function loadJSON(u) { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); return r.json(); }
function build(ingRaw, recRaw) {
  const ings = {};
  asArr(ingRaw).forEach(o => { try { const i = adaptIngredient(o); ings[i.id] = i; } catch (e) { } });
  const recipes = [];
  asArr(recRaw).forEach(o => { try { const r = adaptRecipe(o, ings); if (r.items.length && r.meals.length) recipes.push(r); } catch (e) { } });
  return { ings, recipes };
}
async function loadData() {
  migrateMembers();
  let db = null;
  try {
    let ingFiles = ['ingredients.json'], recFiles = ['recipes.json'];
    try {
      const idx = await loadJSON('data/index.json');
      if (idx && typeof idx === 'object') {
        if (Array.isArray(idx.ingredients) && idx.ingredients.length) ingFiles = idx.ingredients;
        if (Array.isArray(idx.recipes) && idx.recipes.length) recFiles = idx.recipes;
      }
    } catch (e) { /* nėra manifesto – naudojami pagrindiniai failai */ }
    ingFiles = ingFiles.map(safeDataName).filter(Boolean);
    recFiles = recFiles.map(safeDataName).filter(Boolean);
    if (!ingFiles.length) ingFiles = ['ingredients.json'];
    if (!recFiles.length) recFiles = ['recipes.json'];
    const [ingChunks, recChunks] = await Promise.all([
      Promise.all(ingFiles.map(f => loadJSON('data/' + f).catch(() => []))),
      Promise.all(recFiles.map(f => loadJSON('data/' + f).catch(() => [])))
    ]);
    const i = mergeById(ingChunks), r = mergeById(recChunks);
    db = build(i, r); db.source = 'pagrindinis';
    if (db.recipes.length < 8) db = null;
  } catch (e) { db = null; }
  if (!db) {
    const [i, r] = await Promise.all([loadJSON('data/placeholder-ingredients.json'), loadJSON('data/placeholder-recipes.json')]);
    db = build(i, r); db.source = 'atsarginis';
  }
  db.hasMeal = {}; MEALS.forEach(m => db.hasMeal[m.id] = db.recipes.some(r => r.meals.includes(m.id)));
  DB = db;
  S.meals = S.meals.filter(m => DB.hasMeal[m]);
  if (!S.meals.length) S.meals = MEALS.filter(m => DB.hasMeal[m.id]).map(m => m.id).slice(0, 3);
}

/* ---------- Šeima ir filtrai ---------- */
const memberFactor = m => (m.kind === 'vaikas' ? 0.6 : 1) * (m.goal === 'lose' ? 0.85 : m.goal === 'gain' ? 1.2 : 1);
const servings = () => Math.max(0.6, S.members.reduce((a, m) => a + memberFactor(m), 0) || 1);
const LT_ENDINGS = ['iemis', 'iuose', 'iais', 'iems', 'iami', 'iam', 'iai', 'ius', 'iu', 'emis', 'ams', 'ose', 'eis', 'oms', 'ai', 'as', 'is', 'es', 'os', 'us', 'u', 'e'];
const BANNED_CHIPS = ['brokoliai', 'svogūnai', 'grybai', 'žuvis', 'burokėliai', 'kopūstai'];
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
function hayHasStem(hay, st) {
  const n = norm(hay); if (!st || !n) return false;
  if (st.length >= 5) return n.includes(st);
  return new RegExp('(?:^|[^a-z0-9])' + st).test(n) || n.includes(st);
}
function textsMatchTerm(term, texts) {
  const stems = stemsOf(term);
  if (!stems.length) return false;
  return texts.some(text => stems.some(st => hayHasStem(text, st)));
}
function sameFood(a, b) {
  const A = stemsOf(a), B = stemsOf(b);
  return A.some(x => B.some(y => x === y || (x.length >= 5 && y.startsWith(x)) || (y.length >= 5 && x.startsWith(y))));
}
function parseTerms(str) { return String(str || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean); }
function bannedOf(m) { return String((m && (m.banned || m.negali || m.cannotEat || m.bannedFoods || m.nevalgo)) || ''); }
function migrateMembers() {
  (S.members || []).forEach(m => { const b = bannedOf(m); if (b && m.banned !== b) m.banned = b; });
}
function hasRestrictions() {
  return (S.members || []).some(m => (m.allergies || []).length || (m.diets || []).length || bannedOf(m).trim());
}
function familyFilters() {
  const f = { allergens: new Set(), veg: false, nopork: false, nofish: false, terms: [] };
  S.members.forEach(m => {
    (m.allergies || []).forEach(a => f.allergens.add(a));
    if ((m.diets || []).includes('veg')) f.veg = true;
    if ((m.diets || []).includes('nopork')) f.nopork = true;
    if ((m.diets || []).includes('nofish')) f.nofish = true;
    parseTerms(bannedOf(m)).forEach(t => { if (!f.terms.some(z => sameFood(z, t))) f.terms.push(t); });
  });
  return f;
}
function termHits(term, r) {
  const t = norm(term); if (!t) return false;
  if (t.length < 4 && !/^(mes|zuv)$/.test(t)) return false;
  if (/kiaul/.test(t) && r.meat.has('pork')) return true;
  if (/jaut/.test(t) && r.meat.has('beef')) return true;
  if (/vist|paukst/.test(t) && r.meat.has('chicken')) return true;
  if (/zuv/.test(t) && (r.meat.has('fish') || r.allergens.has('fish'))) return true;
  if (/^mes/.test(t) && [...r.meat].some(m => m !== 'fish' && m !== 'shellfish')) return true;
  for (const st of stemsOf(term)) {
    const a = ALG_ALIAS[t] || ALG_ALIAS[st] || (ALLERGENS.find(x => x.alias.some(al => norm(al) === st || (st.length >= 5 && norm(al).startsWith(st)))) || {}).id;
    if (a && r.allergens.has(a)) return true;
  }
  const texts = [r.name, r.id];
  (r.items || []).forEach(it => { const g = DB.ings[it.id]; if (g) { texts.push(g.name, g.id); } else { texts.push(it.id, it.name || ''); } });
  return textsMatchTerm(term, texts);
}
function whyNot(r, f = familyFilters()) {
  const why = [];
  r.allergens.forEach(a => { if (f.allergens.has(a)) why.push(ALG[a].name.toLowerCase()); });
  if (f.veg && r.meat.size) why.push('ne vegetariška');
  if (f.nopork && r.meat.has('pork')) why.push('kiauliena');
  if (f.nofish && r.meat.has('fish')) why.push('žuvis');
  f.terms.forEach(t => { if (termHits(t, r)) why.push(t.toLowerCase()); });
  return why;
}
const fits = (r, f) => whyNot(r, f).length === 0;
function filterLine(f = familyFilters()) {
  const parts = [];
  ALLERGENS.forEach(a => { if (f.allergens.has(a.id)) parts.push(a.free); });
  if (f.veg) parts.push('vegetariška');
  if (f.nopork && !f.veg) parts.push('be kiaulienos');
  if (f.nofish && !f.veg && !f.allergens.has('fish')) parts.push('be žuvies');
  f.terms.forEach(t => parts.push('be: ' + t.toLowerCase()));
  return parts;
}
const mealPool = (meal, f) => DB.recipes.filter(r => (r.meals.includes(meal) || (meal === 'pietus' && r.meals.includes('vakariene')) || (meal === 'vakariene' && r.meals.includes('pietus'))) && fits(r, f));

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
const minTotal = need => { const t = totals(need); return Math.min(...Object.values(t)); };
function cacheRecipes() { const m = {}; DB.recipes.forEach(r => m[r.id] = r); return m; }
let RX = {};

/* ---------- Planuotojas ---------- */
function scoreRecipe(r, ctx) {
  const { used, chosenIngs, f, goals } = ctx;
  let s = 1 + Math.random() * 0.9;
  s -= 2.6 * Math.pow(used[r.id] || 0, 1.4);
  if (ctx.today && ctx.today.has(r.id)) s -= 4;
  if (ctx.native && !r.meals.includes(ctx.meal)) s -= 0.35;
  if (goals.lose) s += goals.lose * Math.max(-1, Math.min(1, (480 - r.kcal) / 280));
  if (goals.gain) s += goals.gain * Math.max(-1, Math.min(1.3, ((r.protein * 4) / Math.max(r.kcal, 1) - 0.16) * 7));
  let shared = 0; r.items.forEach(it => { if (chosenIngs.has(it.id) && !DB.ings[it.id].pantry) shared++; });
  s += Math.min(1, shared * 0.2);
  return s;
}
function goalMix() {
  const n = S.members.length || 1;
  return { lose: S.members.filter(m => m.goal === 'lose').length / n, gain: S.members.filter(m => m.goal === 'gain').length / n };
}
function slotKeys(days = S.days, meals = S.meals) { const k = []; days.slice().sort().forEach(d => MEALS.forEach(m => { if (meals.includes(m.id)) k.push(d + ':' + m.id); })); return k; }
function generate() {
  RX = cacheRecipes();
  const f = familyFilters(), sv = servings(), goals = goalMix();
  const keys = slotKeys();
  const slots = {}, used = {}, chosenIngs = new Set();
  const per = S.budget / Math.max(keys.length, 1);
  let missing = [];
  for (const k of keys) {
    const meal = k.split(':')[1];
    const pool = mealPool(meal, f);
    if (!pool.length) { missing.push(meal); continue; }
    const cur = needs(Object.values(slots), sv); const curT = minTotal(cur);
    let best = null, bs = -1e9;
    for (const r of pool) {
      let s = scoreRecipe(r, { used, chosenIngs, f, goals, meal, native: true, today: new Set(Object.entries(slots).filter(([kk]) => kk.split(':')[0] === k.split(':')[0]).map(([, v]) => v)) });
      const n2 = new Map(cur); r.items.forEach(it => n2.set(it.id, (n2.get(it.id) || 0) + it.qty * sv));
      const marg = minTotal(n2) - curT;
      s -= Math.min(2, Math.max(0, marg / per - 1) * 0.9);
      if (s > bs) { bs = s; best = r; }
    }
    slots[k] = best.id; used[best.id] = (used[best.id] || 0) + 1; best.items.forEach(it => chosenIngs.add(it.id));
  }
  // biudžeto taisymas
  for (let iter = 0; iter < 60; iter++) {
    const total = minTotal(needs(Object.values(slots), sv));
    if (total <= S.budget) break;
    let bestK = null, bestR = null, bestT = total;
    const cnt = {}; Object.values(slots).forEach(id => cnt[id] = (cnt[id] || 0) + 1);
    for (const k of Object.keys(slots)) {
      for (const r of mealPool(k.split(':')[1], f)) {
        if (r.id === slots[k]) continue;
        const trial = Object.assign({}, slots, { [k]: r.id });
        const day = k.split(':')[0]; const sameDay = Object.entries(slots).some(([kk, v]) => kk !== k && kk.split(':')[0] === day && v === r.id);
        const t = minTotal(needs(Object.values(trial), sv)) + 1.2 * (cnt[r.id] || 0) + (sameDay ? 3 : 0);
        if (t < bestT - 0.01) { bestT = t; bestK = k; bestR = r.id; }
      }
    }
    if (!bestK) break;
    slots[bestK] = bestR;
  }
  S.plan = { id: uid(), slots, days: S.days.slice().sort(), meals: S.meals.slice(), sv, created: Date.now() };
  S.ticks = {}; S.stale = false; save();
  return [...new Set(missing)];
}
function alternatives(key) {
  const f = familyFilters(), meal = key.split(':')[1];
  const used = {}; Object.values(S.plan.slots).forEach(id => used[id] = (used[id] || 0) + 1);
  const chosenIngs = new Set(); Object.entries(S.plan.slots).forEach(([k, id]) => { if (k !== key && RX[id]) RX[id].items.forEach(it => chosenIngs.add(it.id)); });
  const base = minTotal(needs(Object.values(S.plan.slots), S.plan.sv));
  return mealPool(meal, f).filter(r => r.id !== S.plan.slots[key]).map(r => {
    const trial = Object.assign({}, S.plan.slots, { [key]: r.id });
    const delta = minTotal(needs(Object.values(trial), S.plan.sv)) - base;
    return { r, delta, s: scoreRecipe(r, { used, chosenIngs, f, goals: goalMix(), meal, native: true }) - delta * 0.15 };
  }).sort((a, b) => b.s - a.s);
}

/* ---------- Vaizdai ---------- */
const app = $('#app');
const fmtQty = (q, u) => {
  if (u === 'vnt') return num(q >= 2 ? Math.round(q) : Math.ceil(q * 2 - 0.01) / 2, 1) + ' vnt.';
  if (q >= 1000) return num(q / 1000, 2) + (u === 'ml' ? ' l' : ' kg');
  return num(q >= 20 ? Math.round(q / 5) * 5 : Math.round(q), 0) + ' ' + u;
};
const packText = g => g.packLabel ? g.packLabel.replace(/\bvnt\b(?!\.)/, 'vnt.') : fmtQty(g.packSize, g.unit);
function disclaimer() {
  return `<div class="disc"><span>⚠️</span><div>Programėlė nėra medicininė konsultacija ir nepakeičia gydytojo ar dietologo patarimo. Alergijos ir mitybos apribojimai padeda parinkti patiekalus, bet ingredientus visada patikrinkite patys. Jei alergija yra sunki, vadovaukitės gydytojo nurodymais.</div></div>`;
}
function mealCard(key, rid, f, opts = {}) {
  const r = RX[rid]; if (!r) return '';
  const meal = key.split(':')[1];
  const bad = whyNot(r, f);
  const line = filterLine(f);
  const cost = recipeCost(r, S.plan.sv);
  return `<div class="meal fade" data-act="open-slot" data-key="${key}">
    <div class="thumb">${r.emoji}</div>
    <div class="grow"><div class="mt">${MEAL_NAME[meal]}</div><div class="mn">${esc(r.name)}</div>
    <div class="mx">${num(r.kcal)} kcal · ${num(r.protein)} g baltymų · ~${eur(cost)}</div>
    ${bad.length ? `<div class="mf" style="color:var(--red)">Netinka: ${esc(bad.join(', '))}</div>` : line.length ? `<div class="mf">✓ ${esc(line.slice(0, 3).join(', '))}${line.length > 3 ? ' ir kt.' : ''}</div>` : ''}
    </div><button class="swap" data-act="swap" data-key="${key}" aria-label="Keisti patiekalą">⇄</button></div>`;
}
function budgetBar(total, budget) {
  const p = Math.min(100, total / Math.max(budget, 1) * 100);
  return `<div class="bar"><i class="${total > budget ? 'over' : p > 90 ? 'near' : ''}" style="width:${p}%"></i></div>`;
}
function viewStart() {
  const a = S._qa ?? 2, c = S._qc ?? 1;
  const mealChips = MEALS.map(m => DB.hasMeal[m.id] ? `<button class="chip ${S.meals.includes(m.id) ? 'on' : ''}" data-act="qs-meal" data-m="${m.id}">${m.name}</button>` : '').join('');
  const wk = S.days.length === 5 && S.days.every(d => d < 5);
  return `<div class="hero fade"><div class="big">🥘</div><h2>Savaitės meniu visai šeimai</h2><p>Atsakykite į du klausimus – planą ir pirkinių sąrašą sudarysime akimirksniu.</p></div>
  <div class="card fade">
    <div class="row between"><div><b>Suaugusieji</b></div><div class="stepper"><button data-act="qs" data-k="a" data-d="-1" aria-label="Mažiau">−</button><b>${a}</b><button data-act="qs" data-k="a" data-d="1" aria-label="Daugiau">+</button></div></div>
    <div class="row between" style="margin-top:10px"><div><b>Vaikai</b></div><div class="stepper"><button data-act="qs" data-k="c" data-d="-1" aria-label="Mažiau">−</button><b>${c}</b><button data-act="qs" data-k="c" data-d="1" aria-label="Daugiau">+</button></div></div>
    <label class="f" for="qbudget">Savaitės biudžetas, €</label>
    <input class="input" id="qbudget" type="number" inputmode="decimal" min="10" step="5" value="${S.budget}">
    <label class="f">Valgymai</label><div class="chips">${mealChips}</div>
    <label class="f">Dienos</label><div class="seg"><button class="${!wk ? 'on' : ''}" data-act="qs-days" data-v="all">Visa savaitė</button><button class="${wk ? 'on' : ''}" data-act="qs-days" data-v="work">Darbo dienos</button></div>
    <div style="height:16px"></div>
    <button class="btn block" data-act="qs-go">Sudaryti planą</button>
    <p class="start-link"><a href="#/seima" data-act="qs-seima">Nurodyti alergijas ir ko nevalgo</a></p>
    <p class="small muted" style="margin:12px 2px 0">Alergijas, mitybos apribojimus ir tikslus galėsite nurodyti skiltyje „Šeima“. Jokios registracijos – viskas lieka jūsų telefone.</p>
  </div>`;
}
function viewPlan() {
  if (!S.started || !S.plan) return viewStart();
  RX = cacheRecipes();
  const f = familyFilters();
  const need = needs(Object.values(S.plan.slots), S.plan.sv);
  const t = totals(need); const ch = cheapest(t); const tot = t[ch.id];
  const nMeals = Object.keys(S.plan.slots).length;
  let html = `<div class="card fade">
    <div class="row between"><h2 style="margin:0">Savaitės planas</h2><span class="tag ${tot > S.budget ? 'bad' : 'ok'}">${tot > S.budget ? 'Viršija biudžetą' : 'Telpa į biudžetą'}</span></div>
    <div class="row between small" style="margin:10px 0 6px"><span>Apytikslė kaina <b>${eur(tot)}</b> iš ${eur(S.budget)}</span><span class="muted">${ch.name}</span></div>
    ${budgetBar(tot, S.budget)}
    <div class="sum" style="margin-top:12px"><div><b>${nMeals}</b><span>patiekalų</span></div><div><b>${num(S.plan.sv, 1)}</b><span>porcijos</span></div><div><b>${S.members.length}</b><span>nariai</span></div></div>
    <div class="row" style="margin-top:12px;gap:8px"><button class="btn ghost sm grow" data-act="regen">↻ Sudaryti iš naujo</button><a class="btn plain sm grow" href="#/pirkiniai">🛒 Pirkiniai</a></div>
  </div>`;
  if (!hasRestrictions()) html += `<div class="card fade hint-card"><p>Kas nors turi alergijų ar nevalgo kai kurių produktų? Nurodykite skiltyje „Šeima“</p><a class="btn ghost sm" href="#/seima">Eiti į skiltį „Šeima“</a></div>`;
  if (S.stale) html += `<div class="disc" style="background:var(--brand-soft);color:var(--brand-d)"><span>ℹ️</span><div>Šeima ar nustatymai pasikeitė. <a href="#" data-act="regen" style="font-weight:700;text-decoration:underline">Atnaujinti planą</a></div></div>`;
  if (tot > S.budget) html += `<div class="disc" style="background:var(--red-soft);color:var(--red)"><span>💶</span><div>Pigiausias rastas planas viršija biudžetą ${eur(tot - S.budget)}. Padidinkite biudžetą arba planuokite mažiau valgymų.</div></div>`;
  const skipped = S.plan.meals.filter(m => !mealPool(m, f).length);
  const few = S.plan.meals.map(m => [m, mealPool(m, f).length, Object.keys(S.plan.slots).filter(k => k.endsWith(':' + m)).length]).filter(([, n, c]) => n > 0 && n <= 3 && n < c);
  if (few.length) html += `<div class="disc"><span>🔁</span><div>${few.map(([m, n]) => `${MEAL_NAME[m]}: šeimos apribojimus atitinka tik ${n} patiekal${n === 1 ? 'as' : 'ai'}`).join('; ')}, todėl jie kartojasi. Galite pakeisti apribojimus arba šio valgymo neplanuoti.</div></div>`;
  if (skipped.length) html += `<div class="disc"><span>🍽️</span><div>Tinkamų patiekalų nerasta: ${skipped.map(m => MEAL_NAME[m].toLowerCase()).join(', ')}.</div></div>`;
  S.plan.days.forEach(d => {
    const keys = Object.keys(S.plan.slots).filter(k => k.startsWith(d + ':'));
    if (!keys.length) return;
    keys.sort((a, b) => MEALS.findIndex(m => m.id === a.split(':')[1]) - MEALS.findIndex(m => m.id === b.split(':')[1]));
    const kc = keys.reduce((a, k) => a + ((RX[S.plan.slots[k]] || {}).kcal || 0), 0);
    const pr = keys.reduce((a, k) => a + ((RX[S.plan.slots[k]] || {}).protein || 0), 0);
    html += `<section class="day"><div class="day-h"><h3>${DAYS[d]}</h3><span>${num(kc)} kcal · ${num(pr)} g baltymų</span></div>${keys.map(k => mealCard(k, S.plan.slots[k], f)).join('')}</section>`;
  });
  html += `<p class="tiny muted" style="margin:14px 4px">Kalorijos ir baltymai nurodyti vienai suaugusio porcijai. Porcijos šeimai perskaičiuojamos pagal narių skaičių, amžių ir tikslus.</p>` + disclaimer();
  return html;
}
function viewList() {
  if (!S.plan) return `<div class="empty fade"><div class="e">🛒</div><h3>Pirkinių sąrašas tuščias</h3><p>Pirmiausia sudarykite savaitės planą.</p><a class="btn" href="#/planas">Į planą</a></div>`;
  RX = cacheRecipes();
  const need = needs(Object.values(S.plan.slots), S.plan.sv);
  const forMap = new Map();
  Object.values(S.plan.slots).forEach(rid => { const r = RX[rid]; if (r) r.items.forEach(it => { if (!forMap.has(it.id)) forMap.set(it.id, new Set()); forMap.get(it.id).add(r.name); }); });
  const t = totals(need); const ch = cheapest(t);
  const maxT = Math.max(...Object.values(t), S.budget);
  let html = `<div class="card fade"><div class="row between"><h2 style="margin:0">Parduotuvių palyginimas</h2><span class="tag warn">apytikslės kainos</span></div>
  <p class="small muted" style="margin:6px 0 4px">Biudžetas ${eur(S.budget)}. Neįskaičiuoti produktai, kuriuos pažymėjote „jau turiu namie“.</p>
  ${STORES.slice().sort((a, b) => t[a.id] - t[b.id]).map(s => `<div class="store ${s.id === ch.id ? 'best' : ''}"><div class="sn">${s.name}</div><div>${budgetBar(t[s.id], S.budget)}</div><div class="sv">${eur(t[s.id])}</div></div>`).join('')}
  <p class="tiny muted" style="margin:8px 0 0">Kainos yra apytikslės: dauguma jų – įverčiai, ne tikros lentynų kainos. Skiriasi pagal miestą, prekės ženklą ir akcijas.</p></div>`;
  const items = [...need.entries()].map(([id, q]) => ({ g: DB.ings[id], q })).filter(x => x.g);
  const left = items.filter(x => !S.ticks[x.g.id] && !isHome(x.g)).length;
  html += `<div class="row between" style="margin:18px 4px 0"><b>${items.length} produktai</b><span class="small muted">liko nupirkti: ${left}</span></div>`;
  CATS.forEach(([cid, cname]) => {
    const list = items.filter(x => x.g.cat === cid).sort((a, b) => a.g.name.localeCompare(b.g.name, 'lt'));
    if (!list.length) return;
    html += `<div class="cat">${cname}</div>`;
    list.forEach(({ g, q }) => {
      const packs = Math.ceil(q / g.packSize - 1e-9);
      const home = isHome(g), done = !!S.ticks[g.id];
      const fr = [...(forMap.get(g.id) || [])];
      html += `<div class="item ${done ? 'done' : ''} ${home ? 'home' : ''}">
        <button class="check" data-act="tick" data-id="${esc(g.id)}" aria-label="Pažymėti">${done ? '✓' : ''}</button>
        <div class="grow"><div class="iname">${esc(g.name)}</div>
        <div class="iq">reikia ${fmtQty(q, g.unit)} · ${packs} × ${esc(packText(g))}</div>
        <div class="ifor">${esc(fr.slice(0, 3).join(', '))}${fr.length > 3 ? ` ir dar ${fr.length - 3}` : ''}</div></div>
        <div class="iright"><div class="iprice">${g.priced ? eur(packs * g.prices[ch.id]) : '–'}</div>
        <button class="homebtn" data-act="home" data-id="${esc(g.id)}">${home ? '✓ Turiu namie' : 'Jau turiu namie'}</button></div></div>`;
    });
  });
  html += `<p class="tiny muted" style="margin:14px 4px">Kiekiai susumuoti visai savaitei ir suapvalinti iki pakuočių. Kaina eilutėje – ${ch.name} (pigiausia). Vanduo neįtrauktas, prieskoniai pažymėti kaip turimi namie.</p>` + disclaimer();
  return html;
}
function viewRecipes() {
  const f = familyFilters();
  const q = S._q || '', mf = S._mf || 'visi', only = S._only !== false;
  const list = DB.recipes.filter(r => (mf === 'visi' || r.meals.includes(mf)) && (!only || fits(r, f)) && (!q || norm(r.name).includes(norm(q))));
  const chips = [['visi', 'Visi'], ...MEALS.filter(m => DB.hasMeal[m.id]).map(m => [m.id, m.name])].map(([id, n]) => `<button class="chip ${mf === id ? 'on' : ''}" data-act="mf" data-m="${id}">${n}</button>`).join('');
  return `<div class="search fade" style="margin-top:8px"><input class="input" id="rsearch" type="search" placeholder="Ieškoti recepto" value="${esc(q)}" autocomplete="off"></div>
  <div class="chips" style="margin:12px 0 4px">${chips}</div>
  <label class="row small" style="margin:10px 4px;gap:8px;cursor:pointer"><input type="checkbox" data-act="only" ${only ? 'checked' : ''}> Tik tinkantys visai šeimai</label>
  <div class="rlist">${list.map(r => { const bad = whyNot(r, f); return `<a class="meal" href="#/receptas/${encodeURIComponent(r.id)}"><div class="thumb">${r.emoji}</div><div class="grow">
   <div class="mt">${r.meals.map(m => MEAL_NAME[m]).join(' · ')}</div><div class="mn">${esc(r.name)}</div>
   <div class="mx">${r.time ? r.time + ' min. · ' : ''}${num(r.kcal)} kcal · ${num(r.protein)} g baltymų</div>
   ${bad.length ? `<div class="mf" style="color:var(--red)">Netinka: ${esc(bad.join(', '))}</div>` : ''}</div></a>`; }).join('') || `<div class="empty"><div class="e">🔍</div><p>Receptų nerasta.</p></div>`}</div>`;
}
function viewRecipe(id) {
  RX = cacheRecipes();
  const r = RX[id]; if (!r) return view404();
  const f = familyFilters(); const sv = (S.plan && S.plan.sv) || servings();
  const bad = whyNot(r, f);
  const cost = recipeCost(r, sv);
  return `<div class="rhero fade">${r.emoji}</div>
  <h2 class="rtitle">${esc(r.name)}</h2>
  <div class="chips" style="margin:0 0 12px">${bad.length ? `<span class="tag bad">Netinka: ${esc(bad.join(', '))}</span>` : `<span class="tag ok">✓ Tinka visai šeimai</span>`}
  ${r.meals.map(m => `<span class="tag">${MEAL_NAME[m]}</span>`).join('')}${r.vegan ? '<span class="tag ok">Veganiška</span>' : !r.meat.size ? '<span class="tag ok">Vegetariška</span>' : ''}</div>
  <div class="facts"><div><b>${r.time || '–'}</b><span>min.</span></div><div><b>${num(r.kcal)}</b><span>kcal porcijai</span></div><div><b>${num(r.protein)} g</b><span>baltymų</span></div><div><b>${eur(cost / sv).replace(/\s?€/, '')} €</b><span>porcijai</span></div></div>
  <div class="card"><div class="row between"><h2 style="margin:0">Ingredientai</h2><span class="small muted">${num(sv, 1)} porc.</span></div>
  <p class="tiny muted" style="margin:4px 0 6px">Kiekiai perskaičiuoti jūsų šeimai. Apytikslė kaina šeimai: <b>${eur(cost)}</b>.</p>
  ${r.items.map(it => { const g = DB.ings[it.id]; return `<div class="ing"><span>${esc(g.name)}</span><b>${fmtQty(it.qty * sv, g.unit)}</b></div>`; }).join('')}</div>
  <div class="card"><h2>Alergenai</h2><div class="chips">${r.allergens.size ? [...r.allergens].map(a => `<span class="tag ${f.allergens.has(a) ? 'bad' : 'warn'}">${ALG[a].name}</span>`).join('') : '<span class="tag ok">Pagrindinių alergenų nenurodyta</span>'}</div></div>
  <div class="card"><h2>Gaminimas</h2><ol class="steps">${(r.steps || []).map(s => `<li><span>${esc(s)}</span></li>`).join('')}</ol></div>
  ${r.sourceUrl ? `<p><a class="btn ghost block source-link" href="${esc(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">Pilnas receptas su nuotraukomis → lamaistas.lt</a></p>` : ''}
  ${disclaimer()}`;
}
function viewFamily() {
  const mem = S.members.map(m => {
    const parts = [m.kind === 'vaikas' ? 'Vaikas' : 'Suaugęs'];
    (m.allergies || []).forEach(a => parts.push(ALG[a].name.toLowerCase()));
    (m.diets || []).forEach(d => parts.push(DIETS.find(x => x.id === d).name.toLowerCase()));
    if (bannedOf(m).trim()) parts.push('nevalgo: ' + bannedOf(m));
    if (m.goal && m.goal !== 'none') parts.push(GOALS.find(g => g.id === m.goal).name.toLowerCase());
    return `<div class="member"><div class="avatar">${m.kind === 'vaikas' ? '🧒' : '🧑'}</div><div class="grow"><b>${esc(m.name)}</b><div class="small muted">${esc(parts.join(' · ') || 'Apribojimų nenurodyta')}</div>
      <button type="button" class="btn ghost sm allergy-btn" data-act="edit-member" data-id="${m.id}">✏️ Alergijos ir ko nevalgo</button></div></div>`;
  }).join('');
  const dayChips = DAYS_SHORT.map((d, i) => `<button class="chip ${S.days.includes(i) ? 'on' : ''}" data-act="day" data-d="${i}">${d}</button>`).join('');
  const mealChips = MEALS.map(m => `<button class="chip ${S.meals.includes(m.id) ? 'on' : ''}" data-act="meal" data-m="${m.id}" ${DB.hasMeal[m.id] ? '' : 'disabled style="opacity:.45"'}>${m.name}</button>`).join('');
  return `<div class="card fade"><div class="row between"><h2 style="margin:0">Šeimos nariai</h2><span class="small muted">${num(servings(), 1)} porc.</span></div>
   ${mem || '<p class="muted small">Dar nepridėta nė vieno nario.</p>'}
   <button class="btn ghost block" style="margin-top:10px" data-act="add-member">＋ Pridėti narį</button></div>
  <div class="card fade"><h2>Plano nustatymai</h2>
   <label class="f" for="budget">Savaitės biudžetas, €</label><input class="input" id="budget" type="number" inputmode="decimal" min="10" step="5" value="${S.budget}">
   <label class="f">Valgymai per dieną</label><div class="chips">${mealChips}</div>
   ${DB.hasMeal.uzkandis ? '' : '<p class="tiny muted" style="margin:6px 2px 0">Užkandžių receptų kol kas nėra.</p>'}
   <label class="f">Dienos</label><div class="chips">${dayChips}</div>
   <div class="row" style="gap:8px;margin-top:10px"><button class="btn plain sm" data-act="days-preset" data-v="all">Visa savaitė</button><button class="btn plain sm" data-act="days-preset" data-v="work">Darbo dienos</button><button class="btn plain sm" data-act="days-preset" data-v="wknd">Savaitgalis</button></div>
   <button class="btn block" style="margin-top:16px" data-act="regen">Sudaryti naują planą</button></div>
  ${disclaimer()}
  <div class="card fade"><h2>Apie</h2><p class="small muted" style="margin:0 0 10px">Receptų: ${DB.recipes.length}, produktų: ${Object.keys(DB.ings).length}. Planas sudaromas jūsų telefone pagal taisykles – be registracijos ir be mokesčių. Duomenys saugomi tik šiame įrenginyje.</p>
  <a class="linkrow" href="#/privatumas"><span>🔒 Privatumo politika</span><span class="muted">›</span></a>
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
function slotSheet(key) {
  const [d, meal] = key.split(':'); const r = RX[S.plan.slots[key]];
  const alts = alternatives(key).slice(0, 8);
  openSheet(`<div class="mt" style="color:var(--brand);font-weight:750;font-size:12px;text-transform:uppercase;letter-spacing:.06em">${DAYS[d]} · ${MEAL_NAME[meal]}</div>
   <h2>${esc(r.name)}</h2>
   <div class="row" style="gap:8px;margin:12px 0 16px"><a class="btn plain sm grow" href="#/receptas/${encodeURIComponent(r.id)}" data-act="close-nav">📖 Receptas</a><button class="btn sm grow" data-act="swap" data-key="${key}">⇄ Kitas variantas</button></div>
   <div class="small muted" style="margin:0 2px 4px;font-weight:650">Arba pasirinkite patys${filterLine().length ? ' (taikomi šeimos apribojimai)' : ''}:</div>
   ${alts.map(a => `<div class="alt" data-act="choose" data-key="${key}" data-id="${esc(a.r.id)}"><div class="thumb">${a.r.emoji}</div><div class="grow"><b style="font-weight:650">${esc(a.r.name)}</b><div class="tiny muted">${num(a.r.kcal)} kcal · ${num(a.r.protein)} g baltymų</div></div><span class="tag ${a.delta > 0.005 ? 'warn' : 'ok'}">${a.delta > 0.005 ? '+' + eur(a.delta) : a.delta < -0.005 ? '−' + eur(-a.delta) : '±0 €'}</span></div>`).join('') || '<p class="muted small">Kitų tinkamų patiekalų nėra.</p>'}`);
}
function memberSheet(id) {
  const m = S.members.find(x => x.id === id) || { id: null, name: '', kind: 'suauges', allergies: [], diets: [], goal: 'none', banned: '' };
  const tmp = JSON.parse(JSON.stringify(m));
  openSheet(`<h2>${m.id ? 'Šeimos narys' : 'Naujas narys'}</h2>
   <label class="f" for="mname">Vardas</label><input class="input" id="mname" value="${esc(m.name)}" placeholder="pvz., Mama" maxlength="30">
   <label class="f">Amžius</label><div class="seg" data-grp="kind"><button data-v="suauges" class="${tmp.kind !== 'vaikas' ? 'on' : ''}">Suaugęs</button><button data-v="vaikas" class="${tmp.kind === 'vaikas' ? 'on' : ''}">Vaikas</button></div>
   <label class="f">Alergijos</label><div class="chips" data-grp="allergies">${ALLERGENS.map(a => `<button class="chip ${tmp.allergies.includes(a.id) ? 'on' : ''}" data-v="${a.id}">${a.name}</button>`).join('')}</div>
   <label class="f">Mityba</label><div class="chips" data-grp="diets">${DIETS.map(d => `<button class="chip green ${tmp.diets.includes(d.id) ? 'on' : ''}" data-v="${d.id}">${d.name}</button>`).join('')}</div>
   <label class="f" for="mbanned">Nevalgo / nemėgsta</label>
   <div class="chips" data-grp="banned">${BANNED_CHIPS.map(c => `<button type="button" class="chip ${parseTerms(bannedOf(tmp)).some(t => sameFood(t, c)) ? 'on' : ''}" data-v="${esc(c)}">${esc(c.charAt(0).toUpperCase() + c.slice(1))}</button>`).join('')}</div>
   <input class="input" id="mbanned" value="${esc(bannedOf(m))}" placeholder="pvz., brokoliai, svogūnai, grybai" style="margin-top:10px">
   <div class="tiny muted" style="margin:4px 2px 0">Pasirinkite dažniausius arba įrašykite savo, atskirdami kableliais. Ieškoma patiekalų pavadinimuose ir ingredientuose.</div>
   <label class="f">Tikslas</label><div class="seg" data-grp="goal">${GOALS.map(g => `<button data-v="${g.id}" class="${(tmp.goal || 'none') === g.id ? 'on' : ''}">${g.name}</button>`).join('')}</div>
   <div class="row" style="gap:8px;margin-top:20px">${m.id ? `<button class="btn danger" data-act="del-member" data-id="${m.id}">Pašalinti</button>` : ''}<button class="btn grow" data-act="save-member">Išsaugoti</button></div>`,
    sh => {
      const syncBanned = () => {
        const terms = parseTerms(sh.querySelector('#mbanned').value);
        sh.querySelectorAll('[data-grp="banned"] .chip').forEach(ch => ch.classList.toggle('on', terms.some(t => sameFood(t, ch.dataset.v))));
      };
      sh.addEventListener('click', e => {
        const b = e.target.closest('[data-v]'); if (!b) return; const grp = b.parentElement.dataset.grp; if (!grp) return;
        if (grp === 'kind' || grp === 'goal') { tmp[grp] = b.dataset.v; b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
        else if (grp === 'banned') {
          let terms = parseTerms(sh.querySelector('#mbanned').value);
          const chip = b.dataset.v;
          if (terms.some(t => sameFood(t, chip))) terms = terms.filter(t => !sameFood(t, chip));
          else terms.push(chip);
          sh.querySelector('#mbanned').value = terms.join(', ');
          tmp.banned = terms.join(', ');
          syncBanned();
        }
        else { const arr = tmp[grp]; const i = arr.indexOf(b.dataset.v); i >= 0 ? arr.splice(i, 1) : arr.push(b.dataset.v); b.classList.toggle('on'); }
      });
      sh.querySelector('#mbanned').addEventListener('input', () => { tmp.banned = sh.querySelector('#mbanned').value; syncBanned(); });
      sh.querySelector('[data-act="save-member"]').addEventListener('click', () => {
        tmp.name = sh.querySelector('#mname').value.trim() || (tmp.kind === 'vaikas' ? 'Vaikas' : 'Suaugęs');
        tmp.banned = sh.querySelector('#mbanned').value.trim();
        if (tmp.id) S.members = S.members.map(x => x.id === tmp.id ? tmp : x); else { tmp.id = uid(); S.members.push(tmp); }
        markStale(); closeSheet(); render(); toast('Išsaugota');
      });
    });
}
function seedFamily(force) {
  if (S.members.length && !force) return;
  const a = S._qa ?? 2, c = S._qc ?? 1;
  S.members = [];
  for (let i = 0; i < a; i++) S.members.push({ id: uid(), name: a === 1 ? 'Suaugęs' : `Suaugęs ${i + 1}`, kind: 'suauges', allergies: [], diets: [], goal: 'none', banned: '' });
  for (let i = 0; i < c; i++) S.members.push({ id: uid(), name: c === 1 ? 'Vaikas' : `Vaikas ${i + 1}`, kind: 'vaikas', allergies: [], diets: [], goal: 'none', banned: '' });
  delete S._qa; delete S._qc;
}
function markStale() { if (S.plan) { S.stale = true; } save(); }

/* ---------- Pranešimai ---------- */
let tt; function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 2200); }

/* ---------- Maršrutai ---------- */
function route() { const h = location.hash.replace(/^#\/?/, ''); const [p, ...rest] = h.split('/'); return { p: p || 'planas', arg: decodeURIComponent(rest.join('/')) }; }
function render() {
  const { p, arg } = route();
  const titles = { planas: 'Savaitės stalas', privatumas: 'Privatumo politika', pirkiniai: 'Pirkinių sąrašas', receptai: 'Receptai', seima: 'Šeima ir nustatymai', receptas: 'Receptas' };
  let html;
  try {
    html = p === 'planas' ? viewPlan() : p === 'pirkiniai' ? viewList() : p === 'receptai' ? viewRecipes() : p === 'seima' ? viewFamily() : p === 'receptas' ? viewRecipe(arg) : p === 'privatumas' ? viewPolicy() : view404();
  } catch (e) { console.error(e); html = `<div class="empty"><div class="e">😕</div><h3>Įvyko klaida</h3><p>Pabandykite atnaujinti puslapį.</p></div>`; }
  $('#title').textContent = titles[p] || 'Puslapis nerastas';
  document.title = (p === 'receptas' && RX[arg] ? RX[arg].name + ' – ' : p !== 'planas' && titles[p] ? titles[p] + ' – ' : '') + 'Savaitės stalas';
  $('#back').hidden = !(p === 'receptas' || p === 'privatumas');
  $('#logo').hidden = p !== 'planas'; $('#title').hidden = p === 'planas';
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === p || (p === 'receptas' && a.dataset.tab === 'receptai') || (p === 'privatumas' && a.dataset.tab === 'seima')));
  app.innerHTML = html;
  const rs = $('#rsearch'); if (rs) rs.addEventListener('input', e => { S._q = e.target.value; const pos = e.target.selectionStart; render(); const n = $('#rsearch'); n.focus(); n.setSelectionRange(pos, pos); });
  const bi = $('#budget'); if (bi) bi.addEventListener('change', e => { const v = Math.max(10, Number(e.target.value) || S.budget); S.budget = v; markStale(); render(); toast('Biudžetas atnaujintas'); });
  const qb = $('#qbudget'); if (qb) qb.addEventListener('input', e => { const v = Number(e.target.value); if (v > 0) S.budget = v; });
}
let lastRoute = '';
window.addEventListener('hashchange', () => { const r = location.hash; if (!r.startsWith('#/receptas')) window.scrollTo(0, 0); else window.scrollTo(0, 0); lastRoute = r; closeSheet(); render(); });
window.addEventListener('scroll', () => $('#topbar').classList.toggle('scrolled', window.scrollY > 4), { passive: true });
$('#back').addEventListener('click', () => { if (history.length > 1) history.back(); else location.hash = route().p === 'privatumas' ? '#/seima' : '#/receptai'; });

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
      seedFamily(); S.started = true; generate(); render(); toast('Planas sudarytas'); break;
    }
    case 'open-slot': slotSheet(el.dataset.key); break;
    case 'swap': {
      stop(); const key = el.dataset.key; const alts = alternatives(key);
      if (!alts.length) { toast('Kitų tinkamų patiekalų nėra'); break; }
      const top = alts.slice(0, 3); const pickA = top[Math.floor(Math.random() * top.length)];
      S.plan.slots[key] = pickA.r.id; save(); closeSheet(); render(); toast('Pakeista: ' + pickA.r.name); break;
    }
    case 'choose': S.plan.slots[el.dataset.key] = el.dataset.id; save(); closeSheet(); render(); toast('Patiekalas pakeistas'); break;
    case 'regen': {
      stop();
      if (!S.meals.length) { toast('Pasirinkite bent vieną valgymą'); break; }
      if (!S.days.length) { toast('Pasirinkite bent vieną dieną'); break; }
      S.started = true; generate(); if (route().p !== 'planas') location.hash = '#/planas'; else { render(); window.scrollTo({ top: 0, behavior: 'smooth' }); } toast('Naujas planas sudarytas'); break;
    }
    case 'tick': { const id = el.dataset.id; S.ticks[id] = !S.ticks[id]; save(); render(); break; }
    case 'home': { const g = DB.ings[el.dataset.id]; S.home[g.id] = !isHome(g); save(); render(); break; }
    case 'mf': S._mf = el.dataset.m; render(); break;
    case 'only': S._only = el.checked; render(); break;
    case 'add-member': memberSheet(null); break;
    case 'edit-member': memberSheet(el.dataset.id); break;
    case 'del-member': S.members = S.members.filter(m => m.id !== el.dataset.id); markStale(); closeSheet(); render(); toast('Narys pašalintas'); break;
    case 'day': { const d = Number(el.dataset.d); S.days = S.days.includes(d) ? S.days.filter(x => x !== d) : [...S.days, d].sort(); markStale(); render(); break; }
    case 'days-preset': S.days = el.dataset.v === 'work' ? [0, 1, 2, 3, 4] : el.dataset.v === 'wknd' ? [5, 6] : [0, 1, 2, 3, 4, 5, 6]; markStale(); render(); break;
    case 'meal': { const m = el.dataset.m; S.meals = S.meals.includes(m) ? S.meals.filter(x => x !== m) : [...S.meals, m]; markStale(); render(); break; }
    case 'reset': if (confirm('Ištrinti visus duomenis ir pradėti iš naujo?')) { localStorage.removeItem(KEY); S = defaults(); location.hash = '#/planas'; render(); } break;
  }
});

/* ---------- Paleidimas ---------- */
loadData().then(() => { RX = cacheRecipes(); if (S.plan && S.plan.slots && Object.values(S.plan.slots).some(id => !RX[id])) { S.plan = null; S.started = S.members.length > 0; } save(); render(); })
  .catch(e => { console.error(e); app.innerHTML = `<div class="empty"><div class="e">😕</div><h3>Nepavyko įkelti receptų</h3><p>Patikrinkite interneto ryšį ir atnaujinkite puslapį.</p></div>`; });
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
window.__stalas = { norm, stemsOf, termHits, textsMatchTerm, sameFood, whyNot, fits, familyFilters, recipeSourceUrl, bannedOf, get DB() { return DB; } };
})();
