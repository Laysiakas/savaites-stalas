'use strict';
/* Pradžios vedlys: pirmasis paleidimas. Naudoja tuos pačius S laukus kaip Šeima. */
(function () {
  const plw = (n, one, few, many) => { n = Math.abs(Math.round(n)); const l = n % 10, t = n % 100; return l === 1 && t !== 11 ? one : (l === 0 || (t >= 11 && t <= 19)) ? many : few; };
  const eur = n => new Intl.NumberFormat('lt-LT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n || 0);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const STEPS = ['welcome', 'family', 'meat', 'allergies', 'dislikes', 'budget', 'quick', 'done'];
  const MEAT = [
    { id: 'yes', name: 'Valgome mėsą', hint: 'Mėsa, paukštiena ir žuvis lieka plane.' },
    { id: 'nopork', name: 'Valgome, bet be kiaulienos', hint: 'Atmetami patiekalai su kiauliena.' },
    { id: 'no', name: 'Nevalgome mėsos', hint: 'Atmetama mėsa ir paukštiena. Žuvis lieka, nebent ją pažymėsite kitame žingsnyje.' }
  ];

  let root = null, step = 0, prevFocus = null, open = false, rerun = false;
  const ans = defaultAns();

  function api() { return window.__stalas; }

  function defaultAns() {
    return { adults: 2, children: 1, meat: 'yes', allergies: [], banned: [], budget: 80, quickBf: false, quickDn: false };
  }

  function shouldShow() {
    const T = api(); if (!T || !T.S) return false;
    const S = T.S;
    if (S.onboarded) return false;
    if (S.started) return false;
    if (S.plan) return false;
    if (S.members && S.members.length) return false;
    return true;
  }

  function prefillFromState() {
    const T = api(); if (!T) return;
    const S = T.S;
    const members = S.members || [];
    const adults = members.filter(m => m.kind !== 'vaikas').length;
    const children = members.filter(m => m.kind === 'vaikas').length;
    if (members.length) {
      ans.adults = Math.max(1, adults || 1);
      ans.children = children;
      const allNo = members.every(m => m.meat === 'no');
      const allNopork = members.every(m => m.meat === 'no' || (m.diets || []).includes('nopork'));
      ans.meat = allNo ? 'no' : (allNopork && members.some(m => (m.diets || []).includes('nopork')) ? 'nopork' : 'yes');
      const al = new Set();
      members.forEach(m => (m.allergies || []).forEach(a => al.add(a)));
      ans.allergies = [...al];
      const terms = [];
      const seen = new Set();
      members.forEach(m => String(T.bannedOf(m) || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean).forEach(t => {
        const k = t.toLowerCase(); if (!seen.has(k)) { seen.add(k); terms.push(t); }
      }));
      ans.banned = terms;
    } else {
      ans.adults = S._qa ?? 2;
      ans.children = S._qc ?? 1;
    }
    if (S.budget > 0) ans.budget = S.budget;
    ans.quickBf = !!(S.quick && S.quick.bf);
    ans.quickDn = !!(S.quick && S.quick.dn);
  }

  function hideChrome(on) {
    document.body.classList.toggle('vedlys-on', on);
    ['app', 'tabs', 'topbar', 'sheet-root'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { if (on) el.setAttribute('aria-hidden', 'true'); else el.removeAttribute('aria-hidden'); }
    });
  }

  function focusable() {
    if (!root) return [];
    return [...root.querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter(el => el.offsetParent !== null || el === document.activeElement);
  }

  function paint() {
    if (!root) return;
    const T = api();
    const last = step === STEPS.length - 1;
    const first = step === 0;
    const id = STEPS[step];
    const allergens = (T && T.ALLERGENS) || [];
    const dislikes = (T && T.DISLIKES) || [];
    const body = stepBody(id, allergens, dislikes);
    const pct = ((step + 1) / STEPS.length) * 100;
    root.innerHTML = `
      <div class="vedlys-in">
        <div class="vedlys-top">
          <div class="vedlys-bar" role="progressbar" aria-valuemin="1" aria-valuemax="${STEPS.length}" aria-valuenow="${step + 1}" aria-label="Eiga: ${step + 1} iš ${STEPS.length}"><i style="width:${pct}%"></i></div>
          <div class="vedlys-dots" aria-hidden="true">${STEPS.map((_, i) => `<span class="${i === step ? 'on' : i < step ? 'done' : ''}"></span>`).join('')}</div>
          ${last ? '<span class="vedlys-skip-ph"></span>' : `<button type="button" class="vedlys-skip" data-ob="skip">Praleisti</button>`}
        </div>
        <div class="vedlys-body" id="vedlys-body">${body}</div>
        <div class="vedlys-nav">
          <button type="button" class="btn plain" data-ob="back" ${first ? 'disabled' : ''}>Atgal</button>
          <button type="button" class="btn grow" data-ob="${last ? 'finish' : 'next'}">${last ? 'Sudaryti savaitės planą' : 'Toliau'}</button>
        </div>
      </div>`;
    const h = root.querySelector('.vedlys-h');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
    else { const b = root.querySelector('[data-ob="next"],[data-ob="finish"]'); if (b) b.focus(); }
  }

  function stepBody(id, allergens, dislikes) {
    if (id === 'welcome') {
      return `<div class="vedlys-hero">
        <div class="vedlys-emoji" aria-hidden="true">🥘</div>
        <p class="vedlys-kicker">Savaitės stalas</p>
        <h2 class="vedlys-h">Sveiki atvykę!</h2>
        <p>Nemokama valgiaraščio programėlė visai šeimai. Be reklamų, be paskyros – veikia ir be interneto.</p>
      </div>`;
    }
    if (id === 'family') {
      return `<h2 class="vedlys-h">Kiek žmonių yra šeimoje?</h2>
        <p class="vedlys-lead">Nuo to priklauso porcijų skaičius. Vėliau galėsite pridėti vardus skiltyje „Šeima“.</p>
        <div class="vedlys-row"><div><b>Suaugusieji</b></div>
          <div class="stepper">${stepper('adults', ans.adults, 1, 10)}</div></div>
        <div class="vedlys-row"><div><b>Vaikai</b></div>
          <div class="stepper">${stepper('children', ans.children, 0, 10)}</div></div>`;
    }
    if (id === 'meat') {
      return `<h2 class="vedlys-h">Valgote mėsą?</h2>
        <p class="vedlys-lead">Tai taikoma visai šeimai. Vėliau galėsite nurodyti kiekvienam nariui atskirai.</p>
        <div class="vedlys-choices">${MEAT.map(m => `<button type="button" class="vedlys-choice ${ans.meat === m.id ? 'on' : ''}" data-ob="meat" data-v="${m.id}">
          <b>${esc(m.name)}</b><span>${esc(m.hint)}</span></button>`).join('')}</div>`;
    }
    if (id === 'allergies') {
      return `<h2 class="vedlys-h">Kokios alergijos?</h2>
        <p class="vedlys-lead">Pažymėkite, jei kas nors šeimoje turi alergiją. Jei alergijų nėra, tiesiog spauskite „Toliau“. Ingredientus visada patikrinkite patys.</p>
        <div class="chips">${allergens.map(a => `<button type="button" class="chip ${ans.allergies.includes(a.id) ? 'on' : ''}" data-ob="alg" data-v="${esc(a.id)}">${esc(a.name)}</button>`).join('')}</div>`;
    }
    if (id === 'dislikes') {
      return `<h2 class="vedlys-h">Ko nevalgote?</h2>
        <p class="vedlys-lead">Pažymėkite, ko šeima nevalgo arba nemėgsta. Tai galima pakeisti bet kada.</p>
        <div class="chips">${dislikes.map(d => `<button type="button" class="chip ${ans.banned.includes(d.name) ? 'on' : ''}" data-ob="ban" data-v="${esc(d.id)}">${esc(d.name)}</button>`).join('')}</div>`;
    }
    if (id === 'budget') {
      return `<h2 class="vedlys-h">Koks savaitės biudžetas?</h2>
        <p class="vedlys-lead">Planuotojas stengsis nesiekti šios sumos. Kainos yra apytikslės.</p>
        <div class="vedlys-row"><div><b>Eurai per savaitę</b></div>
          <div class="stepper">${stepper('budget', ans.budget, 10, 500, 5)}</div></div>
        <p class="tiny muted" style="margin:14px 2px 0">Dabartinis pasirinkimas: ${esc(eur(ans.budget))}.</p>`;
    }
    if (id === 'quick') {
      return `<h2 class="vedlys-h">Kiek laiko galite skirti gaminimui?</h2>
        <p class="vedlys-lead">Jei darbo dienomis skubate, planuotojas parinks greitesnius patiekalus. Jei tinkamų nėra, riba švelninama.</p>
        <div class="chips">
          <button type="button" class="chip ${ans.quickBf ? 'on' : ''}" data-ob="quick" data-k="bf">Darbo dienų pusryčiai ≤ 15 min</button>
          <button type="button" class="chip ${ans.quickDn ? 'on' : ''}" data-ob="quick" data-k="dn">Vakarienė darbo dienomis ≤ 30 min</button>
        </div>`;
    }
    return `<div class="vedlys-hero done">
        <div class="vedlys-emoji" aria-hidden="true">🎉</div>
        <h2 class="vedlys-h">Viskas paruošta!</h2>
        <p>Sudarysime savaitės valgiaraštį pagal jūsų atsakymus. Nustatymus visada galėsite pakeisti skiltyje „Šeima“.</p>
      </div>
      <ul class="vedlys-sum">${summaryLines().map(t => `<li>${t}</li>`).join('')}</ul>`;
  }

  function stepper(key, val, min, max, stepBy) {
    const s = stepBy || 1;
    return `<button type="button" data-ob="step" data-k="${key}" data-d="-${s}" aria-label="Mažiau">−</button><b>${val}</b><button type="button" data-ob="step" data-k="${key}" data-d="${s}" aria-label="Daugiau">+</button>`;
  }

  function summaryLines() {
    const T = api();
    const lines = [];
    const people = [];
    people.push(ans.adults + ' ' + plw(ans.adults, 'suaugusysis', 'suaugusieji', 'suaugusiųjų'));
    if (ans.children) people.push(ans.children + ' ' + plw(ans.children, 'vaikas', 'vaikai', 'vaikų'));
    lines.push(esc(people.join(', ')));
    const meat = MEAT.find(m => m.id === ans.meat);
    if (meat) lines.push(esc(meat.name));
    if (ans.allergies.length && T) {
      const names = ans.allergies.map(id => { const a = T.ALLERGENS.find(x => x.id === id); return a ? a.name.toLowerCase() : id; });
      lines.push('Alergijos: ' + esc(names.join(', ')));
    } else lines.push('Alergijų nenurodyta');
    if (ans.banned.length) lines.push('Nevalgo: ' + esc(ans.banned.join(', ')));
    lines.push('Biudžetas: ' + esc(eur(ans.budget)));
    if (ans.quickBf || ans.quickDn) {
      const q = [];
      if (ans.quickBf) q.push('greiti pusryčiai darbo dienomis');
      if (ans.quickDn) q.push('greita vakarienė darbo dienomis');
      lines.push(esc(q.join(' ir ')).replace(/^./, c => c.toUpperCase()));
    }
    return lines;
  }

  function clamp(key, d) {
    const n = Number(d);
    if (key === 'adults') ans.adults = Math.max(1, Math.min(10, ans.adults + n));
    else if (key === 'children') ans.children = Math.max(0, Math.min(10, ans.children + n));
    else if (key === 'budget') ans.budget = Math.max(10, Math.min(500, ans.budget + n));
  }

  function onClick(e) {
    const b = e.target.closest('[data-ob]'); if (!b) return;
    const act = b.dataset.ob;
    if (act === 'next') { step = Math.min(STEPS.length - 1, step + 1); paint(); return; }
    if (act === 'back') { step = Math.max(0, step - 1); paint(); return; }
    if (act === 'skip') { finish({ generatePlan: true }); return; }
    if (act === 'finish') { finish({ generatePlan: true }); return; }
    if (act === 'step') { clamp(b.dataset.k, b.dataset.d); paint(); return; }
    if (act === 'meat') { ans.meat = b.dataset.v; paint(); return; }
    if (act === 'alg') {
      const id = b.dataset.v;
      const i = ans.allergies.indexOf(id);
      if (i >= 0) ans.allergies.splice(i, 1); else ans.allergies.push(id);
      paint(); return;
    }
    if (act === 'ban') {
      const T = api(); const d = (T.DISLIKES || []).find(x => x.id === b.dataset.v);
      if (!d) return;
      const i = ans.banned.indexOf(d.name);
      if (i >= 0) ans.banned.splice(i, 1); else ans.banned.push(d.name);
      paint(); return;
    }
    if (act === 'quick') {
      if (b.dataset.k === 'bf') ans.quickBf = !ans.quickBf;
      if (b.dataset.k === 'dn') ans.quickDn = !ans.quickDn;
      paint();
    }
  }

  function onKey(e) {
    if (!open) return;
    if (e.key === 'Escape' && STEPS[step] !== 'done') { e.preventDefault(); finish({ generatePlan: true }); return; }
    if (e.key !== 'Tab' || !root) return;
    const f = focusable(); if (f.length < 2) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function ensureFamily(T) {
    const S = T.S;
    const make = (kind, i, n) => ({
      id: T.uid(),
      name: kind === 'vaikas' ? (n === 1 ? 'Vaikas' : 'Vaikas ' + (i + 1)) : (n === 1 ? 'Suaugęs' : 'Suaugęs ' + (i + 1)),
      kind, meat: 'yes', allergies: [], diets: [], goal: 'none', banned: ''
    });
    let adults = (S.members || []).filter(m => m.kind !== 'vaikas');
    let kids = (S.members || []).filter(m => m.kind === 'vaikas');
    if (!S.members || !S.members.length) {
      S._qa = ans.adults; S._qc = ans.children;
      T.seedFamily(true);
      return;
    }
    while (adults.length < ans.adults) adults.push(make('suauges', adults.length, ans.adults));
    if (adults.length > ans.adults) adults = adults.slice(0, ans.adults);
    if (ans.adults === 1 && adults[0] && /^Suaugęs( \d+)?$/.test(adults[0].name)) adults[0].name = 'Suaugęs';
    while (kids.length < ans.children) kids.push(make('vaikas', kids.length, ans.children));
    if (kids.length > ans.children) kids = kids.slice(0, ans.children);
    if (ans.children === 1 && kids[0] && /^Vaikas( \d+)?$/.test(kids[0].name)) kids[0].name = 'Vaikas';
    S.members = adults.concat(kids);
  }

  function applyAnswers() {
    const T = api(); if (!T) return;
    const S = T.S;
    ensureFamily(T);
    (S.members || []).forEach(m => {
      m.meat = ans.meat === 'no' ? 'no' : 'yes';
      m.diets = ans.meat === 'nopork' ? ['nopork'] : (m.diets || []).filter(d => d !== 'nopork' && d !== 'veg' && d !== 'nofish');
      m.allergies = ans.allergies.slice();
      m.banned = ans.banned.join(', ');
    });
    if (ans.budget > 0) S.budget = ans.budget;
    S.quick = { bf: !!ans.quickBf, dn: !!ans.quickDn };
    S.onboarded = true;
    S.started = true;
    if (T.migrateMembers) T.migrateMembers();
    T.save();
  }

  function closeOverlay() {
    if (root) root.hidden = true;
    open = false;
    hideChrome(false);
    if (prevFocus && typeof prevFocus.focus === 'function') {
      try { prevFocus.focus(); } catch (e) { /* elementas jau pašalintas */ }
    }
    prevFocus = null;
  }

  function finish(opts) {
    const generatePlan = !!(opts && opts.generatePlan);
    applyAnswers();
    closeOverlay();
    const T = api(); if (!T) return;
    if (generatePlan) {
      const missing = T.generate() || [];
      if (location.hash !== '#/planas') location.hash = '#/planas';
      else T.render();
      T.toast('Planas sudarytas');
    } else {
      T.render();
    }
  }

  function openWizard(opts) {
    const T = api(); if (!T) return;
    rerun = !!(opts && opts.rerun);
    if (rerun) prefillFromState();
    else Object.assign(ans, defaultAns(), { budget: (T.S && T.S.budget) || 80 });
    step = 0;
    if (!root) {
      root = document.createElement('div');
      root.id = 'vedlys';
      root.className = 'vedlys';
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      root.setAttribute('aria-label', 'Pradžios vedlys');
      root.addEventListener('click', onClick);
      document.addEventListener('keydown', onKey);
      document.body.appendChild(root);
    }
    prevFocus = document.activeElement;
    root.hidden = false;
    open = true;
    hideChrome(true);
    paint();
  }

  function start(opts) { openWizard(opts || { rerun: true }); }

  function dismiss() {
    const T = api();
    if (T && T.S) { T.S.onboarded = true; T.save(); }
    closeOverlay();
    if (T && T.render) T.render();
  }

  function sync() {
    if (open) return;
    if (shouldShow()) openWizard({ rerun: false });
  }

  window.__vedlys = { start, sync, dismiss, shouldShow, get open() { return open; }, get step() { return STEPS[step]; } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync);
  else sync();
})();
