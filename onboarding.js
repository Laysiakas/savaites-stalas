'use strict';
/* Pradžios vedlys: pirmasis paleidimas. Naudoja tuos pačius S laukus kaip Šeima.
   Eiga: 1) pasveikinimas (Sudaryti planą / Pritaikyti šeimai), 2) šeima, alergijos, ko nevalgote,
   3) mėsa, 4) biudžetas, parduotuvė ir greiti patiekalai. Alergijos ir „ko nevalgote“ – pirmame šeimos ekrane. */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const STEPS = ['welcome', 'family', 'diet', 'extras'];
  const GENERIC_RX = /^(Suaugusysis|Suaugęs|Vaikas)( \d+)?$/;
  const GENERIC_NAME = { test: m => !!(m && (m.auto || GENERIC_RX.test(m.name))) };

  let root = null, step = 0, prevFocus = null, open = false, rerun = false, suppressed = false;
  const ans = defaultAns();

  function api() { return window.__stalas; }
  function ready() { const T = api(); return !!(T && T.ready); }

  function defaultAns() {
    return { adults: 2, children: 1, meat: 'all', allergies: [], algSome: false, algOnly: [], banned: [], budget: 90, store: '', quickBf: true, quickDn: true };
  }

  function shouldShow() {
    const T = api(); if (!T || !T.S) return false;
    const S = T.S;
    /* Gavėjo vaizdai (bendrinamas sąrašas / planas) – be vedlio. */
    if (/^#\/sarasas/.test(location.hash) || /[?&]s=/.test(location.hash)) return false;
    if (S.onboarded || S.started || S.plan) return false;
    if (S.members && S.members.length) return false;
    return true;
  }

  /* Pakartojant vedlį rodomos dabartinės šeimos numatytosios reikšmės. */
  function prefillFromState() {
    const T = api(); if (!T) return;
    const S = T.S, members = S.members || [];
    Object.assign(ans, defaultAns());
    if (members.length) {
      ans.adults = Math.max(1, members.filter(m => m.kind !== 'vaikas').length);
      ans.children = members.filter(m => m.kind === 'vaikas').length;
      const gen = members.filter(m => GENERIC_NAME.test(m));
      const ref = gen[0] || members[0];
      ans.meat = T.meatMode(ref);
      const al = new Set(); members.forEach(m => (m.allergies || []).forEach(a => al.add(a))); ans.allergies = [...al];
      const seen = new Set();
      members.forEach(m => String(T.bannedOf(m) || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean).forEach(t => {
        const k = t.toLowerCase(); if (!seen.has(k)) { seen.add(k); ans.banned.push(t); }
      }));
    } else { ans.adults = S._qa ?? 2; ans.children = S._qc ?? 1; }
    if (S.budget > 0) ans.budget = S.budget;
    ans.store = S.prefStore || '';
    ans.quickBf = !!(S.quick && S.quick.bf);
    ans.quickDn = !!(S.quick && S.quick.dn);
  }

  function hideChrome(on) {
    document.body.classList.toggle('vedlys-on', on);
    ['app', 'tabs', 'topbar', 'sheet-root', 'toast'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      if (on) { el.setAttribute('aria-hidden', 'true'); el.inert = true; }
      else { el.removeAttribute('aria-hidden'); el.inert = false; }
    });
  }

  function focusable() {
    if (!root) return [];
    return [...root.querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter(el => el.offsetParent !== null || el === document.activeElement);
  }

  /* ---------- Vaizdas ---------- */
  function stepper(key, val, label, stepBy) {
    const s = stepBy || 1;
    return `<button type="button" data-ob="step" data-k="${key}" data-d="-${s}" aria-label="Mažinti ${label}">−</button><b id="ob-v-${key}" aria-live="polite">${val}</b><button type="button" data-ob="step" data-k="${key}" data-d="${s}" aria-label="Didinti ${label}">+</button>`;
  }
  function memberKeys() {
    const out = [];
    for (let i = 0; i < ans.adults; i++) out.push({ k: 'a' + i, n: ans.adults === 1 ? 'Suaugusysis' : 'Suaugusysis ' + (i + 1) });
    for (let i = 0; i < ans.children; i++) out.push({ k: 'c' + i, n: ans.children === 1 ? 'Vaikas' : 'Vaikas ' + (i + 1) });
    return out;
  }
  function algWhoHtml() {
    const many = ans.adults + ans.children > 1;
    const show = ans.allergies.length > 0 && many;
    return `<div id="ob-algwho" ${show ? '' : 'hidden'}>
      <button type="button" class="chip ${ans.algSome ? 'on' : ''}" data-ob="algsome" aria-pressed="${ans.algSome}" style="margin-top:12px">Alergija tik kai kuriems?</button>
      <div id="ob-algmembers" class="chips" style="margin-top:8px" ${ans.algSome ? '' : 'hidden'}>${memberKeys().map(m => `<button type="button" class="chip ${ans.algOnly.includes(m.k) ? 'on' : ''}" data-ob="algmember" data-v="${m.k}" aria-pressed="${ans.algOnly.includes(m.k)}">${esc(m.n)}</button>`).join('')}</div>
      <p class="tiny muted" id="ob-algnote" style="margin:6px 2px 0" ${ans.algSome ? '' : 'hidden'}>Pažymėkite, kam taikoma alergija. Nepažymėjus nieko – visiems. Planas vis tiek sudaromas taip, kad tiktų visiems.</p>
    </div>`;
  }
  function loadingNote() { return ready() ? '' : '<p class="tiny muted" id="ob-loading" style="text-align:center;margin:8px 0 0">Kraunami receptai…</p>'; }

  function banHtml() {
    const T = api(); const none = ans.banned.length === 0;
    return `<div class="chips" role="group" aria-labelledby="ob-ban-l" id="ob-ban"><button type="button" class="chip ${none ? 'on' : ''}" data-ob="ban" data-v="__none" aria-pressed="${none}">Nieko</button>${(T.DISLIKES || []).map(d => `<button type="button" class="chip ${ans.banned.includes(d.name) ? 'on' : ''}" data-ob="ban" data-v="${esc(d.id)}" aria-pressed="${ans.banned.includes(d.name)}">${esc(d.name)}</button>`).join('')}</div>`;
  }
  function stepBody(id) {
    const T = api();
    if (id === 'welcome') {
      return `<div class="vedlys-hero">
        <div class="vedlys-emoji" aria-hidden="true">🥘</div>
        <p class="vedlys-kicker">Savaitės stalas</p>
        <h2 class="vedlys-h">Sveiki atvykę!</h2>
        <p>Nemokama valgiaraščio programėlė visai šeimai. Be reklamų, be paskyros – veikia ir be interneto.</p>
      </div>
      <div class="vedlys-cta">
        <button type="button" class="btn block" data-ob="quickgo" ${ready() ? '' : 'disabled'}>Sudaryti planą</button>
        <button type="button" class="btn ghost block" data-ob="custom">Pritaikyti šeimai</button>
        <p class="tiny muted" style="margin:4px 2px 0">„Sudaryti planą“ iškart parenka savaitės valgiaraštį 2 suaugusiesiems ir 1 vaikui. Vėliau viską galėsite pakeisti skiltyje „Šeima“.</p>
        ${loadingNote()}
      </div>`;
    }
    if (id === 'family') {
      return `<h2 class="vedlys-h">Kiek žmonių yra šeimoje?</h2>
        <p class="vedlys-lead">Nuo to priklauso porcijų skaičius. Vėliau galėsite pridėti vardus skiltyje „Šeima“.</p>
        <div class="vedlys-row"><div><b>Suaugusieji</b></div><div class="stepper">${stepper('adults', ans.adults, 'suaugusiųjų skaičių')}</div></div>
        <div class="vedlys-row"><div><b>Vaikai</b></div><div class="stepper">${stepper('children', ans.children, 'vaikų skaičių')}</div></div>
        ${rerun ? '<p class="tiny muted" style="margin:4px 2px 12px">Nariai su savo vardais ir nustatymais nekeičiami – juos redaguokite skiltyje „Šeima“. Naujiems ir bevardžiams nariams taikomi pasirinkimai.</p>' : ''}
        <h3 class="vedlys-h2" id="ob-alg-l">Ar yra alergijų?</h3>
        <p class="vedlys-lead" style="margin-bottom:10px">Pažymėkite, jei kas nors šeimoje turi alergiją. Jei nėra – nieko nespauskite. Ingredientus visada patikrinkite patys.</p>
        <div class="chips" role="group" aria-labelledby="ob-alg-l">${(T.ALLERGENS || []).map(a => `<button type="button" class="chip ${ans.allergies.includes(a.id) ? 'on' : ''}" data-ob="alg" data-v="${esc(a.id)}" aria-pressed="${ans.allergies.includes(a.id)}">${esc(a.name)}</button>`).join('')}</div>
        ${algWhoHtml()}
        <h3 class="vedlys-h2" id="ob-ban-l">Ko nevalgote ar nemėgstate?</h3>
        ${banHtml()}`;
    }
    if (id === 'diet') {
      const opts = (T.MEAT_OPTIONS || []);
      return `<h2 class="vedlys-h">Ar valgote mėsą?</h2>
        <p class="vedlys-lead">Tai taikoma visai šeimai. Vėliau galėsite nurodyti kiekvienam nariui atskirai.</p>
        <div class="vedlys-choices" role="radiogroup" aria-label="Ar valgote mėsą?" id="ob-meat">${opts.map(m => `<button type="button" role="radio" aria-checked="${ans.meat === m.id}" class="vedlys-choice ${ans.meat === m.id ? 'on' : ''}" data-ob="meat" data-v="${m.id}"><b>${esc(m.name)}</b><span>${esc(m.hint)}</span></button>`).join('')}</div>
`;
    }
    /* extras */
    return `<h2 class="vedlys-h">Biudžetas ir laikas</h2>
      <p class="vedlys-lead">Dar du dalykai – ir planas bus paruoštas. Viską galėsite pakeisti skiltyje „Šeima“.</p>
        <h3 class="vedlys-h2" id="ob-budget-l">Koks savaitės biudžetas?</h3>
        <div class="vedlys-row"><div><label for="ob-budget"><b>Eurų per savaitę</b></label></div>
          <div class="stepper"><button type="button" data-ob="bstep" data-d="-5" aria-label="Mažinti biudžetą 5 eurais">−</button><input id="ob-budget" class="ob-num" type="number" inputmode="numeric" min="10" max="500" step="5" value="${ans.budget}" aria-describedby="ob-budget-n"><button type="button" data-ob="bstep" data-d="5" aria-label="Didinti biudžetą 5 eurais">+</button></div></div>
        <p class="tiny muted" id="ob-budget-n" style="margin:0 2px 4px">Visai šeimai, visiems savaitės valgiams. Skaičiuojamos pilnos pakuotės, be prekių, kurias jau turite namie. Skaičių galite įrašyti ranka.</p>
        <h3 class="vedlys-h2" id="ob-store-l">Kurioje parduotuvėje daugiausia perkate?</h3>
        <div class="chips" role="radiogroup" aria-labelledby="ob-store-l" id="ob-stores">${[['', 'Pigiausia']].concat((T.STORES || []).map(s => [s.id, s.name])).map(([v, n]) => `<button type="button" role="radio" aria-checked="${ans.store === v}" class="chip ${ans.store === v ? 'on' : ''}" data-ob="store" data-v="${v}">${esc(n)}</button>`).join('')}</div>
      <h3 class="vedlys-h2" id="ob-quick-l">Kiek laiko galite skirti gaminimui?</h3>
      <p class="vedlys-lead" style="margin-bottom:10px">Jei darbo dienomis skubate, planuotojas parinks greitesnius patiekalus. Jei tinkamų nėra, riba švelninama.</p>
      <div class="chips" role="group" aria-labelledby="ob-quick-l">
        <button type="button" class="chip ${ans.quickBf ? 'on' : ''}" data-ob="quick" data-k="bf" aria-pressed="${ans.quickBf}">Darbo dienų pusryčiai iki 15 min.</button>
        <button type="button" class="chip ${ans.quickDn ? 'on' : ''}" data-ob="quick" data-k="dn" aria-pressed="${ans.quickDn}">Vakarienė darbo dienomis iki 30 min.</button>
      </div>`;
  }

  function paint() {
    if (!root) return;
    const id = STEPS[step];
    const welcome = id === 'welcome', last = step === STEPS.length - 1;
    const firstStep = rerun ? step === 1 : step === 0;
    const pct = (Math.max(step, 0) / (STEPS.length - 1)) * 100;
    const rd = ready();
    root.innerHTML = `
      <div class="vedlys-in">
        <div class="vedlys-top">
          <div class="vedlys-topline"><div class="vedlys-bar" role="progressbar" aria-valuemin="1" aria-valuemax="${STEPS.length}" aria-valuenow="${step + 1}" aria-label="Eiga: ${step + 1} iš ${STEPS.length}"><i style="width:${welcome ? 8 : pct}%"></i></div>
          <button type="button" class="vedlys-close" data-ob="close" aria-label="Uždaryti vedlį">✕</button></div>
        </div>
        <div class="vedlys-body" id="vedlys-body">${stepBody(id)}</div>
        ${welcome ? '' : `<div class="vedlys-nav-wrap">
          ${last ? '' : `<button type="button" class="vedlys-now" data-ob="now" ${rd ? '' : 'disabled'}>Sudaryti planą dabar</button>`}
          <div class="vedlys-nav">
            ${firstStep ? '' : '<button type="button" class="btn plain" data-ob="back">Atgal</button>'}
            ${last ? `<button type="button" class="btn grow" data-ob="finish" ${rd ? '' : 'disabled'}>Sudaryti planą</button>` : '<button type="button" class="btn grow" data-ob="next">Toliau</button>'}
          </div>${!rd ? loadingNote() : ''}</div>`}
      </div>`;
    const h = root.querySelector('.vedlys-h');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  /* Atnaujina tik mygtukų „paruošta“ būseną, kai duomenys įsikelia. */
  function refresh() {
    if (!root || !open) return;
    const rd = ready();
    root.querySelectorAll('[data-ob="finish"],[data-ob="quickgo"],[data-ob="now"]').forEach(b => { b.disabled = !rd; });
    const ln = root.querySelector('#ob-loading'); if (ln && rd) ln.remove();
  }

  /* ---------- Pakeitimai vietoje (be perpiešimo ir fokuso pametimo) ---------- */
  function setPressed(btn, on) { btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on)); }
  function syncAlgWho() {
    const wrap = root.querySelector('#ob-algwho'); if (!wrap) return;
    const many = ans.adults + ans.children > 1;
    wrap.hidden = !(ans.allergies.length > 0 && many);
    const mem = wrap.querySelector('#ob-algmembers'), note = wrap.querySelector('#ob-algnote');
    mem.hidden = note.hidden = !ans.algSome;
    mem.innerHTML = memberKeys().map(m => `<button type="button" class="chip ${ans.algOnly.includes(m.k) ? 'on' : ''}" data-ob="algmember" data-v="${m.k}" aria-pressed="${ans.algOnly.includes(m.k)}">${esc(m.n)}</button>`).join('');
  }

  function onClick(e) {
    const b = e.target.closest('[data-ob]'); if (!b || b.disabled) return;
    const act = b.dataset.ob, T = api();
    if (act === 'close') { cancel(); return; }
    if (act === 'quickgo') { finish(); return; }
    if (act === 'custom') { step = 1; paint(); return; }
    if (act === 'next') { step = Math.min(STEPS.length - 1, step + 1); paint(); return; }
    if (act === 'back') { step = Math.max(rerun ? 1 : 0, step - 1); paint(); return; }
    if (act === 'now' || act === 'finish') { finish(); return; }
    if (act === 'step') {
      const k = b.dataset.k, n = Number(b.dataset.d);
      if (k === 'adults') ans.adults = Math.max(1, Math.min(10, ans.adults + n));
      else ans.children = Math.max(0, Math.min(10, ans.children + n));
      ans.algOnly = ans.algOnly.filter(x => memberKeys().some(m => m.k === x));
      const out = root.querySelector('#ob-v-' + k); if (out) out.textContent = ans[k];
      return;
    }
    if (act === 'bstep') {
      const inp = root.querySelector('#ob-budget');
      ans.budget = Math.max(10, Math.min(500, (Number(inp.value) || ans.budget) + Number(b.dataset.d)));
      inp.value = ans.budget; return;
    }
    if (act === 'store') {
      ans.store = b.dataset.v;
      root.querySelectorAll('[data-ob="store"]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
      return;
    }
    if (act === 'meat') {
      ans.meat = b.dataset.v;
      root.querySelectorAll('[data-ob="meat"]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
      return;
    }
    if (act === 'alg') {
      const id = b.dataset.v, i = ans.allergies.indexOf(id);
      if (i >= 0) ans.allergies.splice(i, 1); else ans.allergies.push(id);
      setPressed(b, i < 0); syncAlgWho(); return;
    }
    if (act === 'algsome') { ans.algSome = !ans.algSome; setPressed(b, ans.algSome); syncAlgWho(); return; }
    if (act === 'algmember') {
      const i = ans.algOnly.indexOf(b.dataset.v);
      if (i >= 0) ans.algOnly.splice(i, 1); else ans.algOnly.push(b.dataset.v);
      setPressed(b, i < 0); return;
    }
    if (act === 'ban') {
      const wrap = root.querySelector('#ob-ban');
      if (b.dataset.v === '__none') { ans.banned = []; }
      else {
        const d = (T.DISLIKES || []).find(x => x.id === b.dataset.v); if (!d) return;
        const i = ans.banned.indexOf(d.name);
        if (i >= 0) ans.banned.splice(i, 1); else ans.banned.push(d.name);
      }
      wrap.querySelectorAll('[data-ob="ban"]').forEach(x => {
        const d = (T.DISLIKES || []).find(y => y.id === x.dataset.v);
        setPressed(x, x.dataset.v === '__none' ? ans.banned.length === 0 : !!(d && ans.banned.includes(d.name)));
      });
      return;
    }
    if (act === 'quick') {
      if (b.dataset.k === 'bf') ans.quickBf = !ans.quickBf; else ans.quickDn = !ans.quickDn;
      setPressed(b, b.dataset.k === 'bf' ? ans.quickBf : ans.quickDn);
    }
  }

  function onInput(e) {
    if (e.target && e.target.id === 'ob-budget') {
      const v = Number(e.target.value);
      if (v > 0) ans.budget = Math.max(10, Math.min(500, Math.round(v)));
    }
  }
  function onChange(e) {
    if (e.target && e.target.id === 'ob-budget') e.target.value = ans.budget;
  }

  function onKey(e) {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); cancel(); return; }
    if (e.key !== 'Tab' || !root) return;
    const f = focusable(); if (f.length < 2) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ---------- Atsakymų taikymas ---------- */
  const make = (T, kind, i, n) => ({
    id: T.uid(),
    name: kind === 'vaikas' ? (n === 1 ? 'Vaikas' : 'Vaikas ' + (i + 1)) : (n === 1 ? 'Suaugusysis' : 'Suaugusysis ' + (i + 1)),
    kind, meat: 'yes', allergies: [], diets: [], goal: 'none', banned: '', nofish: false
  });

  /* Pakartojant vedlį: bevardžiai nariai pritaikomi, vardiniai nepaliečiami, šalinant narius – patvirtinimas. */
  function adjustMembers(T) {
    const S = T.S; const added = new Set();
    let adults = S.members.filter(m => m.kind !== 'vaikas'), kids = S.members.filter(m => m.kind === 'vaikas');
    const fit = (list, want, kind) => {
      while (list.length < want) { const m = make(T, kind, list.length, want); list.push(m); added.add(m.id); }
      if (list.length > want) {
        const drop = list.slice(want);
        const names = drop.map(m => m.name).join(', ');
        if (confirm('Pašalinti šeimos narius: ' + names + '?')) list = list.slice(0, want);
      }
      return list;
    };
    adults = fit(adults, ans.adults, 'suauges'); kids = fit(kids, ans.children, 'vaikas');
    if (adults.length === 1 && /^Suaugusysis( \d+)?$|^Suaugęs( \d+)?$/.test(adults[0].name)) adults[0].name = 'Suaugusysis';
    if (kids.length === 1 && /^Vaikas( \d+)?$/.test(kids[0].name)) kids[0].name = 'Vaikas';
    S.members = adults.concat(kids);
    return added;
  }

  function applyAnswers() {
    const T = api(); if (!T) return;
    const S = T.S;
    let added = null;
    if (!S.members || !S.members.length) { S._qa = ans.adults; S._qc = ans.children; T.seedFamily(true); added = 'all'; }
    else added = adjustMembers(T);
    const idx = { a: 0, c: 0 };
    (S.members || []).forEach(m => {
      const key = (m.kind === 'vaikas' ? 'c' : 'a') + (idx[m.kind === 'vaikas' ? 'c' : 'a']++);
      if (added !== 'all' && !(added.has(m.id) || GENERIC_NAME.test(m))) return;
      T.setMeatMode(m, ans.meat);
      m.allergies = (!ans.algSome || !ans.algOnly.length || ans.algOnly.includes(key)) ? ans.allergies.slice() : [];
      m.banned = ans.banned.join(', ');
    });
    if (ans.budget > 0) S.budget = ans.budget;
    S.prefStore = ans.store || '';
    S.quick = { bf: !!ans.quickBf, dn: !!ans.quickDn };
    S.onboarded = true; S.started = true;
    if (T.migrateMembers) T.migrateMembers();
    T.save();
  }

  function closeOverlay() {
    if (root) root.hidden = true;
    open = false;
    hideChrome(false);
    if (prevFocus && typeof prevFocus.focus === 'function') { try { prevFocus.focus(); } catch (e) { /* elementas jau pašalintas */ } }
    prevFocus = null;
  }

  /* Uždarymas (Esc, ✕): nieko nesudaro ir neišsaugo. */
  function cancel() { suppressed = true; closeOverlay(); }

  function finish() {
    const T = api(); if (!T || !T.ready) return;      /* kol receptai neparuošti – plano nesudarome */
    applyAnswers();
    closeOverlay();
    const before = T.S.plan;
    T.generate();
    const ok = T.S.plan !== before && T.S.plan && Object.keys(T.S.plan.slots).length > 0;
    if (location.hash !== '#/planas') location.hash = '#/planas'; else T.render();
    T.toast(ok ? 'Planas sudarytas' : 'Nepavyko sudaryti plano. Patikrinkite apribojimus skiltyje „Šeima“.');
  }

  function openWizard(opts) {
    const T = api(); if (!T) return;
    rerun = !!(opts && opts.rerun);
    if (rerun) prefillFromState();
    else Object.assign(ans, defaultAns(), { budget: (T.S && T.S.budget) || 80 });
    step = rerun ? 1 : 0;
    if (!root) {
      root = document.createElement('div');
      root.id = 'vedlys'; root.className = 'vedlys';
      root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Pradžios vedlys');
      root.addEventListener('click', onClick);
      root.addEventListener('input', onInput);
      root.addEventListener('change', onChange);
      document.addEventListener('keydown', onKey);
      document.body.appendChild(root);
    }
    prevFocus = document.activeElement;
    root.hidden = false; open = true;
    hideChrome(true);
    paint();
  }

  function start(opts) { suppressed = false; openWizard(opts || { rerun: true }); }

  function dismiss() {
    const T = api();
    if (T && T.S) { T.S.onboarded = true; T.save(); }
    closeOverlay();
    if (T && T.render) T.render();
  }

  function sync() {
    if (open) { refresh(); return; }
    if (!suppressed && shouldShow()) openWizard({ rerun: false });
  }

  window.__vedlys = { start, sync, refresh, dismiss, cancel, shouldShow, get open() { return open; }, get step() { return STEPS[step]; } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync);
  else sync();
})();
