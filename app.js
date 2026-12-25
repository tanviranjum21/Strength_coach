{
const E = Engine, { EX } = E, $ = s => document.querySelector(s), main = $('#main');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };
const f1 = n => String(Math.round(n * 10) / 10), pl = (n, w) => `${f1(n)} ${w}${n === 1 ? '' : 's'}`;
const nice = s => E.day(s).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const ls = { get(k) { try { return JSON.parse(localStorage.getItem('coach:' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('coach:' + k, JSON.stringify(v)); } catch {} } };
const today = () => E.ymd();

/* ---------- Saved data: every change shows at once, is kept in this browser, then sent to the database ---------- */
const COLS = ['sessions', 'cardio', 'weights', 'days'], blank = () => ({ profile: null, chat: { msgs: [] }, sessions: {}, cardio: {}, weights: {}, days: {} });
let S = blank(), dirty = {}, uid = null, db = null, ready = false, failed = '', flushing = false, sample = null, sampleKnown = false;
const persist = () => { const k = uid || 'local'; ls.set('last', k); ls.set('data:' + k, S); ls.set('dirty:' + k, dirty); };
const lay = (k, v) => { const [c, id] = k.split('/'); if (id) { if (v === undefined) delete S[c][id]; else S[c][id] = v; } else S[c] = v ?? blank()[c]; };
function put(k, v) { lay(k, v); dirty[k] = v === undefined ? { d: 1 } : { v }; persist(); clearTimeout(put.t); put.t = setTimeout(flush, 500); }
const ref = k => { const [c, id] = k.split('/'); return db.doc(`data/users/${uid}/` + (id ? `lists/${c}/${id}` : c)); };
async function flush() {
  if (!db || !uid || flushing) return; flushing = true;
  for (const k of Object.keys(dirty)) {
    const q = dirty[k];
    try { if (q.d) await ref(k).delete(); else await ref(k).set(JSON.parse(JSON.stringify(q.v))); if (dirty[k] === q) delete dirty[k]; failed = ''; }
    catch (e) { failed = e?.code === 'quota_exceeded' ? 'Storage is full. New entries are only in this browser.' : 'Not saved to your account yet. Entries are kept in this browser and will be sent again.'; clearTimeout(flush.t); flush.t = setTimeout(flush, 15000); break; }
  }
  flushing = false; persist(); status();
  if (!failed && Object.keys(dirty).length) { clearTimeout(put.t); put.t = setTimeout(flush, 300); }
}
addEventListener('online', flush);
function status(m = failed) { $('#save').hidden = !m; $('#save div').textContent = m; if (m && window.Cloud && !uid) $('#save div').insertAdjacentHTML('beforeend', ` <a href="#account" style="color:inherit">${window.MOVED ? 'Create account or sign in' : 'Sign in to save it'}</a>`); }
function got(c, fromServer) {
  for (const [k, q] of Object.entries(dirty)) if (k.split('/')[0] === c) lay(k, q.d ? undefined : q.v);
  if (fromServer) persist();
  if (!ready) return;
  const a = document.activeElement; if (view() === 'workout' || busy || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && main.contains(a))) return;
  render();
}
async function connect() {
  const host = window.claude?.use ? window.claude : window.Cloud, use = n => host ? host.use(n).catch(() => null) : Promise.resolve(null);
  use('sample').then(s => { sample = s; sampleKnown = true; if (ready && view() === 'coach') render(); });
  let gave = false; const lastId = ls.get('last');
  const fallback = m => { if (ready) return;
    // Signed in but slow: stay on this account, so new entries are still sent to it. Never offer setup over a plan we could not read.
    if (uid) { status(m); if (!S.profile) return; ready = true; render(); return; }
    gave = true; const k = window.Cloud ? 'local' : lastId || 'local'; S = { ...blank(), ...ls.get('data:' + k) }; dirty = ls.get('dirty:' + k) || {}; status(m); ready = true; render(); };
  const timer = setTimeout(() => fallback('Your saved log cannot be reached yet. This is the copy in this browser.'), 10000);
  const [d, u] = await Promise.all([use('db'), use('user')]), id = u && await u.id().catch(() => null);
  if (!d || !id) { clearTimeout(timer); fallback(window.Cloud ? (window.MOVED ? MOVED + ' Create an account here first to take your log with you.' : 'Your log is kept in this browser only.') : 'Your log is being kept in this browser only.'); return; }
  const before = gave ? { S, dirty, same: lastId === id } : null, localDirty = ls.get('dirty:local') || {};
  if (!before || !before.same) {
    S = { ...blank(), ...ls.get('data:' + id) }; dirty = ls.get('dirty:' + id) || {};
    // Entries made before the account answered move over; a profile only if the account has none.
    for (const [k, q] of Object.entries({ ...localDirty, ...(before?.dirty || {}) })) if (k.includes('/')) { dirty[k] ??= q; lay(k, q.d ? undefined : q.v); }
  }
  const spare = before?.S.profile || (localDirty.profile && localDirty.profile.v);
  uid = id; db = d; persist();
  let wait = new Set(['profile', 'chat', ...COLS]);
  const heard = (c, cached) => { if (!cached) wait.delete(c); if (!wait.size) { clearTimeout(timer); ls.set('dirty:local', {}); ls.set('data:local', null); if (!failed) status(''); flush(); if (!ready) { ready = true; render(); } } };
  const err = c => e => { wait.delete(c); if (!wait.size) clearTimeout(timer); failed = 'Your account stopped answering. Entries are kept in this browser. Reopen the page to reconnect.'; status(); if (!ready) { ready = true; render(); } };
  for (const c of ['profile', 'chat']) ref(c).onSnapshot(s => {
    const cached = s.metadata.fromCache; if (cached && !s.exists) return;
    if (c in dirty === false) { S[c] = s.exists ? JSON.parse(JSON.stringify(s.data())) : blank()[c]; if (c === 'profile' && !s.exists && spare && !cached) put('profile', spare); }
    got(c, !cached); heard(c, cached);
  }, err(c));
  for (const c of COLS) d.collection(`data/users/${id}/lists/${c}`).orderBy('date', 'desc').limit(1000).onSnapshot(s => {
    const cached = s.metadata.fromCache; if (cached && s.empty) return;
    const next = Object.fromEntries(s.docs.map(x => [x.id, JSON.parse(JSON.stringify(x.data()))]));
    S[c] = cached ? { ...S[c], ...next } : next; got(c, !cached); heard(c, cached);
  }, err(c));
}

/* ---------- Views ---------- */
let editId = null, busy = false, summary = null, chosen = null, drafts = ls.get('drafts') || {}, rest = ls.get('rest'), audio = null, newPlate = false;
const P = () => S.profile, nameOf = () => (P()?.name || window.Cloud?.name?.() || '').trim();
const active = () => editId ? S.sessions[editId] : Object.values(S.sessions).filter(s => s.status === 'active').sort((a, b) => b.start - a.start)[0];
const view = () => { const h = location.hash.slice(1); if (h === 'account' && window.Cloud) return h; if (!P()) return h === 'setup' || uid ? 'setup' : 'welcome'; if (h === 'workout' && !active()) return 'today'; return ['today', 'progress', 'plan', 'coach', 'workout', 'setup', 'summary', 'profile', 'reminders', 'ready'].includes(h) ? h : 'today'; };
const go = v => { if (location.hash.slice(1) === v) render(); else location.hash = v; scrollTo(0, 0); };
const VIEWS = {};
function render() {
  if (!ready) return; const v = view(); menu(false);
  main.innerHTML = VIEWS[v]();
  document.querySelectorAll('nav a').forEach(a => { const on = a.hash.slice(1) === ({ workout: 'today', summary: 'today', setup: 'plan', reminders: '', ready: 'plan' }[v] || v); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  document.body.classList.toggle('out', !P()); $('#signin').textContent = uid ? 'Account' : 'Sign in'; document.body.classList.toggle('fresh', !P() && !window.MOVED && !Object.keys(dirty).length);
  main.querySelectorAll('[data-keep]').forEach(e => { if (drafts[e.id] != null) e.value = drafts[e.id]; });
  AFTER[v]?.();
}
const AFTER = {};
const opts = (name, list, val, type = 'radio') => list.map(([v, l, s]) => `<label><input type="${type}" name="${name}" id="${name}-${v}" value="${v}" ${[].concat(val).map(String).includes(String(v)) ? 'checked' : ''}>${l}${s ? `<small>${s}</small>` : ''}</label>`).join('');
const range = (e, r) => e.sec ? `${r} s` : `${r}`;
const aim = (e, t, u) => `${t.sets} × ${range(e, t.r)}${t.w != null ? ` at ${f1(t.w)} ${u}` : ''}`;

/* Landing page, for people without a plan */
const NONE = 'No, I have none of these';
const GOAL = { muscle: ['Build muscle', 'More sets, 75 min of cardio a week'], both: ['Muscle and fitness', 'An even split, 120 min of cardio'], fit: ['Get fitter', 'Shorter lifting, 150 min of cardio'], fat: ['Lose fat', 'Lift to keep muscle, 200 min of cardio'], health: ['Improve my health', 'Steady strength work, 150 min of cardio'] };
const KIT = { g: 'Full gym', d: 'Dumbbells and a bench', b: 'Just my body' };
const ICON = { muscle: 'M2 12h20M6 6v12M9 8v8M18 6v12M15 8v8', both: 'M3 12h4l2-6 4 12 2-6h6', fit: 'M14 4.5h.01M7 21l4-5 3 1v4M6 11l4-3 4 2 1 3h4M11 16l1-6', fat: 'M4 6h16v14H4zM8 10a5 5 0 0 1 8 0M12 12l2-3', health: 'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z', pre: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z', t2: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11zM9.5 14h5M12 11.5v5', bp: 'M12 21a9 9 0 1 1 9-9M12 12l4-5M17 17h5', chol: 'M3 7c6 0 6 4 9 4s3-4 9-4M3 17c6 0 6-4 9-4s3 4 9 4', heart: 'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11zM5 12h4l1.5-3 2.5 5 1.5-2H19', none: 'M5 12.5l5 5L20 7' };
const icon = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const L = { days: 3, eq: 'g', focus: 'muscle', c: 'none', w: 40, r: 10, ef: 'right' };
const pick = (k, list) => `<div class="seg" role="group">${list.map(([v, l]) => `<button id="l-${k}-${v}" data-act="land" data-k="${k}" data-v="${v}" aria-pressed="${String(L[k]) === String(v)}">${l}</button>`).join('')}</div>`;
const weekGrid = p => `<div class="week">${E.week(p).map(d => `<div><h3>${d.name}</h3><ul>${d.slots.map(s => { const e = E.fit(EX[s.ex], p); return `<li><span>${e.name}</span><b>${s.sets} × ${e.lo} to ${e.hi}${e.sec ? ' s' : ''}</b></li>`; }).join('')}</ul></div>`).join('')}</div>`;
VIEWS.welcome = () => {
  const p = { level: 'new', days: L.days, eq: L.eq, focus: L.focus, unit: 'kg', sore: [], health: [] }, cp = E.cardioPlan({ ...p, level: 'some' }), sets = E.week(p).flatMap(d => d.slots).reduce((a, s) => a + s.sets, 0), C = CARE[L.c] || { plan: ['The standard plan for your goal, with nothing held back', 'Full rep ranges, and weights that go up as you get stronger', 'One quick safety question before you start'] };
  const d = E.addDays(today(), -2), t = E.target({ ...p, level: 'some' }, { a: { id: 'a', date: d, start: +E.day(d), status: 'done', unit: 'kg', ex: [{ id: 'cpress', effort: L.ef, sets: [1, 2, 3].map(() => ({ w: L.w, r: L.r, done: true })) }] } }, { ex: 'cpress', sets: 3 });
  const go2 = '<button class="yel" data-act="build">Build my plan</button>', out = `<div class="hero land"><div class="wrap"><div><h1>Strength training that fits your life and your health</h1><p>Tell us your goal, your equipment and any health conditions. You get a weekly plan with a clear target for every set, and it moves up as you do.</p><div class="row">${go2}${window.Cloud ? '<a class="btn gho" href="#account" style="text-decoration:none">I have an account</a>' : ''}</div><p class="sm" style="margin:14px 0 0">Free. About two minutes, and no account needed to start.</p></div>
  <div class="rack">${bell(L.days, 5)}<div class="row"><b>Days you can train</b>${pick('days', [2, 3, 4, 5].map(n => [n, n]))}</div></div></div></div>
  <section class="wrap"><h2 class="xl">Here is your week with ${L.days} days</h2><div class="opt"><div><b>Goal</b>${pick('focus', Object.entries(GOAL).map(([k, v]) => [k, v[0]]))}</div><div><b>Equipment</b>${pick('eq', Object.entries(KIT))}</div></div>
  <div class="figs"><div><span class="num">${L.days}</span> workouts</div><div><span class="num">${sets}</span> sets</div><div><span class="num">${cp.goal}</span> minutes of cardio</div></div>${weekGrid(p)}<p class="sm mut" style="margin-top:14px">Shown for someone new to lifting. Yours also depends on your experience, sore areas and health.</p></section>
  <div class="dark"><section class="wrap two" style="align-items:center"><div><h2 class="xl">You always know what to lift next</h2><p>Tell it how your last session went and see what it asks for.</p><div class="try"><div><label for="l-w">Last weight, kg</label><input id="l-w" type="range" min="10" max="100" step="2.5" value="${L.w}" data-land="w"><output>${f1(L.w)} kg</output></div><div><label for="l-r">Reps in every set</label><input id="l-r" type="range" min="5" max="12" value="${L.r}" data-land="r"><output>${L.r}</output></div><div><b>It felt</b>${pick('ef', [['easy', 'Easy'], ['right', 'Just right'], ['hard', 'Very hard']])}</div></div></div>
  <div class="next" aria-live="polite" id="l-next">${nextUp(t)}</div></section></div>
  <section class="wrap"><h2 class="xl">Living with a health condition?</h2><p>Most people with these conditions gain a lot from strength training. Pick one to see what changes in the plan, or carry on without.</p>${pick('c', [['none', icon('none') + NONE], ...Object.entries(CARE).map(([k, v]) => [k, icon(k) + v.name])])}
  <div class="two" style="margin-top:22px"><ul class="ticks">${C.plan.map(x => `<li>${icon('none')}<span>${x}</span></li>`).join('')}</ul>${C.tips ? `<div class="pan"><h3>A tip you would see</h3><p style="margin:8px 0 0;font-size:18px">${C.tips[0]}</p></div>` : '<div class="pan"><h3>Nothing to change</h3><p style="margin:8px 0 14px;font-size:18px">Go straight ahead with your plan.</p><button class="pri lg" data-act="build" data-v="well">Build my plan</button></div>'}</div>
  <details style="margin-top:14px"><summary>Where this guidance comes from</summary><p>American Heart Association statements on resistance training (<a href="https://www.ahajournals.org/doi/10.1161/CIR.0000000000001189">2023</a>, <a href="https://www.ahajournals.org/doi/10.1161/circulationaha.107.185214">2007</a>, <a href="https://www.ahajournals.org/doi/10.1161/01.cir.101.7.828">2000</a>), and the American College of Sports Medicine and American Diabetes Association on activity with type 2 diabetes (<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC2992214">2010</a>, <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6908414/">2016</a>). It is general guidance and does not replace your doctor's advice.</p></details></section>
  <div class="hero"><div class="wrap" style="display:block;padding-block:44px"><h2 class="xl">Start with one workout</h2><p>Log it, and the next one sets itself. You can also track your streak, body weight, protein and personal bests.</p>${go2}</div></div>
  <footer class="wrap"><span>Strength Coach</span><a href="privacy.html">Privacy</a>${window.Cloud ? '<a href="#account">Sign in</a>' : ''}</footer>`;
  newPlate = false; return out;
};
const nextUp = t => `<p>Next time on the chest press</p><div class="num">${f1(t.w)} kg</div><div class="num sub">${t.sets} sets of ${t.r}</div><p style="margin:14px 0 0">${esc(t.why)}</p>`;

/* Setup: one step at a time for a new plan, all on one page when changing it */
const tiles = (name, list, val, type) => `<div class="ch tiles">${opts(name, list, val, type)}</div>`;
const STEPS = [
  { id: 'focus', q: 'What is your main goal?', sub: 'It sets how much you lift and how much cardio you get. You can change it later.', html: p => tiles('focus', Object.entries(GOAL).map(([k, [a, b]]) => [k, icon(k) + a, b]), p.focus) },
  { id: 'health', q: 'Do any of these apply to you?', sub: 'Choose all that fit and your plan changes to suit them. If none do, choose the first one and carry on.', html: p => tiles('health', [['none', icon('none') + NONE], ...Object.entries(CARE).map(([k, v]) => [k, icon(k) + v.name])], p.health?.length ? p.health : p.none ? 'none' : [], 'checkbox') + (p.health?.length ? `<label class="chk"><input type="checkbox" id="agree" name="agree" value="1" ${p.agree ? 'checked' : ''}><span>I agree to this site keeping my health answers to shape my plan. <a href="privacy.html" target="_blank">How they are kept</a></span></label>` : ''),
    ok: n => !n.health.length && !n.none ? `Choose any that apply, or "${NONE}".` : n.health.length && !n.agree ? 'Tick the box to agree, so we can use your answers.' : '' },
  { id: 'check', q: 'A quick safety check', sub: 'Honest answers keep you safe. They only affect your plan.', html: p => { const c = p.check || {}, h = p.health || []; const ask = (n, q, l) => `<div class="ask" role="group" aria-label="${q}"><p><b>${q}</b></p><div class="ch">${opts(n, l, c[n] || '')}</div></div>`;
    return ask('sym', 'In the last month, have you had chest pain, fainted, or been breathless at rest or with light effort?', [['no', 'No'], ['yes', 'Yes']])
      + (h.includes('heart') ? ask('heart', 'Has your doctor or heart team said strength training is fine for you?', [['yes', 'Yes'], ['no', 'Not yet']]) : '')
      + (h.includes('bp') ? ask('bp', 'What was your last blood pressure reading?', [['ok', 'Below 160 over 100', 'Both numbers are lower'], ['high', '160 over 100 or higher', 'Either number counts'], ['dk', 'I do not know']]) : '')
      + (h.includes('t2') ? ask('meds', 'Do you use insulin, or tablets that can cause low blood sugar?', [['yes', 'Yes', 'Gliclazide is one example'], ['no', 'No'], ['dk', 'Not sure']]) : ''); },
    ok: n => ['sym', ...[['heart', 'heart'], ['bp', 'bp'], ['t2', 'meds']].filter(([h]) => n.health.includes(h)).map(x => x[1])].some(k => !n.check[k]) ? 'Answer each question to go on.' : '' },
  { id: 'level', q: 'How long have you trained with weights?', html: p => tiles('level', [['new', 'New to it', 'Under 6 months, or coming back'], ['some', 'Some experience', '6 months to 2 years'], ['exp', 'Experienced', 'Over 2 years, steadily']], p.level) },
  { id: 'week', q: 'What does your week allow?', html: p => { const g = E.gentle(p); return `<p><b>Days you can train</b></p><div class="ch days2">${opts('days', (g ? [2, 3] : [2, 3, 4, 5]).map(n => [n, n]), g ? Math.min(3, p.days) : p.days)}</div>${g ? '<p class="sm mut" style="margin-top:8px">Two or three days suits your health answers. Cardio fits on the others.</p>' : ''}<p style="margin-top:22px"><b>What you can train with</b></p><div class="ch">${opts('eq', Object.entries(KIT), p.eq)}</div>`; } },
  { id: 'sore', q: 'Anything sore to work around?', sub: 'We leave out exercises that load it heavily. Skip this if nothing hurts.', html: p => tiles('sore', [['knee', 'Knees'], ['back', 'Lower back'], ['shoulder', 'Shoulders']], p.sore, 'checkbox') },
  { id: 'you', q: 'About you', html: p => `<label class="f" style="max-width:340px">First name<input id="nm0" name="name" autocomplete="given-name" maxlength="40" value="${esc(p.name ?? nameOf())}"></label><p style="margin:20px 0 8px"><b>Body weight</b></p><div class="row"><div class="ch">${opts('unit', [['kg', 'kg'], ['lb', 'lb']], p.unit)}</div>${P() ? '' : `<input id="bw0" inputmode="decimal" aria-label="Your body weight" placeholder="Your weight" style="width:150px" value="${esc(p.bw0 || '')}">`}</div><p class="sm mut" style="margin-top:8px">${P() ? 'Past lifts are converted if you switch units.' : 'Used for your protein target. You can leave it empty.'}</p>` },
];
const stepNo = () => Math.min(drafts.step || 0, STEPS.length - 1);
VIEWS.setup = () => {
  const old = P(), p = { level: 'new', days: 3, eq: 'g', focus: 'both', unit: 'kg', sore: [], health: [], ...(old || {}), ...(old ? { none: !old.health?.length, agree: !!old.health?.length } : {}), ...(drafts.setup || {}) }, i = stepNo(), end = i === STEPS.length - 1;
  const fs = STEPS.map((s, j) => `<fieldset id="s-${s.id}" ${old || i === j ? '' : 'hidden'}><legend tabindex="-1">${s.q}</legend>${s.sub ? `<p class="mut">${s.sub}</p>` : ''}${s.html(p)}<p class="err" id="e-${s.id}" role="alert"></p></fieldset>`).join('');
  if (old) return `<section class="wrap"><h1>Change your setup</h1><p style="margin:10px 0 28px">Your logged workouts stay as they are.</p><form id="setup" novalidate>${fs}<div class="row"><button class="pri lg">Save changes</button><a class="txt" href="#plan">Cancel</a></div></form></section>`;
  return `<div class="wiz"><div class="hero"><div class="wrap"><p style="margin:0" id="stp"><b>Step ${i + 1} of ${STEPS.length}</b><br>${i ? 'One plate for each step done.' : 'Each step adds a plate.'}</p>${bell(i, STEPS.length)}</div></div><section class="wrap"><form id="setup" novalidate>${fs}<div class="row"><button type="button" data-act="stepback">Back</button><button class="pri lg">${end ? 'Show my plan' : 'Next'}</button></div></form></section></div>`;
};
function setupSubmit() {
  const n = readSetup(), old = P(), bad = (old ? STEPS : [STEPS[stepNo()]]).find(s => s.ok?.(n)), d = today();
  document.querySelectorAll('.err').forEach(x => x.textContent = '');
  if (bad) { const e = $('#e-' + bad.id); e.textContent = bad.ok(n); return e.scrollIntoView({ block: 'center' }); }
  drafts.setup = { ...n, bw0: $('#bw0')?.value };
  if (!old && stepNo() < STEPS.length - 1) return step(1);
  const w = num($('#bw0')?.value ?? ''), same = old && old.eq === n.eq && old.days === n.days && String(old.sore) === String(n.sore) && E.gentle(old) === E.gentle(n);
  if (w) put('weights/' + d, { date: d, w, unit: n.unit });
  const { none, agree, ...keep } = n, ask = n.health.length ? n.check : { sym: n.check.sym };
  clearDraft('setup', 'step'); put('profile', { ...old, ...keep, check: ask, hold: !!E.hold({ ...keep, check: ask }), agreed: n.health.length ? old?.agreed || d : null, swaps: same ? old.swaps || {} : {}, since: old?.since || d });
  chosen = null; go(old ? 'plan' : 'ready');
}
function step(by) { const i = stepNo() + by; if (i < 0) { ls.set('drafts', drafts); return uid ? null : go('welcome'); } drafts.step = i; ls.set('drafts', drafts); newPlate = by > 0; render(); newPlate = false; scrollTo(0, 0); $(`#s-${STEPS[i].id} legend`).focus({ preventScroll: true }); }

/* What the plan does for this person */
const HOLD = { sym: ['See a doctor before you train', 'You told us about chest pain, fainting or breathlessness. Get that checked first, and ask if gentle walking is fine meanwhile. If you have chest pain now, call your emergency number.', 'A doctor has cleared me'], heart: ['Ask your doctor or heart team first', 'Ask if strength training is fine for you, how hard you may work, and if there is anything to avoid. A cardiac rehab class is a great place to start.', 'They said yes'], bphigh: ['Bring your blood pressure down first', 'At 160 over 100 or higher, lifting should wait. Contact your doctor soon. If a reading is 180 over 120 or higher and you feel unwell, get emergency help.', 'It is below 160 over 100 now'], bp: ['Check your blood pressure first', 'You need a recent reading before you lift. Many pharmacies and gyms can take one in a few minutes.', 'It is below 160 over 100'] };
const holdBox = () => { const h = E.hold(P()); return h ? `<section class="wrap"><div class="stopb"><h2>${HOLD[h][0]}</h2><p>${HOLD[h][1]}</p><p>Your plan is saved and ready for when you are.</p><button class="pri" data-act="cleared" data-v="${h}">${HOLD[h][2]}</button></div></section>` : ''; };
const conds = () => (P().health || []).filter(h => CARE[h]);
const tip = () => { const l = conds().flatMap(c => CARE[c].tips); if (P().check?.meds && P().check.meds !== 'no' && conds().includes('t2')) l.push('Your medicine may cause low blood sugar. Check before you train and keep something sugary with you.'); const u = [...new Set(l)]; return u.length ? u[Math.round(+E.day(today()) / 864e5) % u.length] : ''; };
const safety = () => { const c = conds(); if (!c.length) return ''; const l = []; if (E.gentle(P())) l.push('Breathe out as you lift and never hold your breath. Finish each set feeling you could do four or five more.'); if (c.includes('t2') && P().check?.meds !== 'no') l.push('Keep something sugary with you, and stop if you feel shaky or sweaty.'); l.push('Stop and get help if you feel chest pain, faint, or very short of breath.'); return `<div class="pan" style="margin-bottom:22px">${l.map((x, i) => `<p style="margin:${i ? 8 : 0}px 0 0">${x}</p>`).join('')}</div>`; };
const lose = () => { const p = P(), w = Object.values(S.weights).sort((a, b) => a.date < b.date ? -1 : 1); if (p.focus !== 'fat' || !w.length) return null; const a = E.conv(w[0].w, w[0].unit, p.unit), b = E.conv(w.at(-1).w, w.at(-1).unit, p.unit), to = Math.round(a * .95 * 2) / 2; return { a, b, to, k: Math.max(0, Math.min(1, (a - b) / (a - to))) }; };
function targets() {
  const p = P(), cp = E.cardioPlan(p), g = protein(), l = lose();
  const first = { muscle: `Finish ${p.days * 4} workouts in your first month, and add a rep or a little weight whenever the plan asks.`, both: 'Hit your workouts and your cardio in the same week, four weeks in a row.', fit: `Reach ${cp.goal} minutes of cardio four weeks in a row.`, fat: l ? `Reach ${f1(l.to)} ${p.unit}, which is 5% less than your first weigh-in. Half a kilo a week is a good pace. Skip this if you are not overweight.` : 'Log your weight to set a first milestone of 5%.', health: conds().length ? 'Hit your week four times in a row, then go over your numbers with your doctor.' : 'Hit your workouts and your cardio four weeks in a row.' }[p.focus];
  return `<div class="figs"><div><span class="num">${p.days}</span> workouts a week</div><div><span class="num">${cp.goal}</span> minutes of cardio, such as ${cp.n} × ${cp.each}</div>${g ? `<div><span class="num">${g} g</span> protein a day</div>` : ''}</div><div class="pan"><h3>Your first milestone</h3><p style="margin:6px 0 0;font-size:18px">${first}</p>${l && l.b < l.a ? `<div class="bar" style="margin-top:12px;background:var(--bg)"><i style="width:${l.k * 100}%"></i></div>` : ''}</div>${cp.goal < E.cardioGoal({ ...p, level: 'some' }) ? '<p class="sm mut" style="margin-top:10px">Cardio starts low and goes up by 20 minutes a week.</p>' : ''}`;
}
const changed = () => { const c = conds(), all = [...new Set(c.flatMap(k => CARE[k].plan))], mv = all.filter(x => x.startsWith('150')).sort((a, b) => b.length - a.length)[0], l = all.filter(x => !x.startsWith('150') || x === mv); if (!c.length) return ''; return `<section class="wrap"><h2>Changed for your health</h2><p>For ${c.map(k => CARE[k].name.toLowerCase()).join(' and ')}.</p><ul class="ticks">${l.map(x => `<li>${icon('none')}<span>${x}</span></li>`).join('')}</ul><p class="sm mut">${c.some(k => k !== 'pre' && k !== 'chol') ? 'If you have kidney disease, ask your doctor how much protein is right for you. ' : ''}${c.includes('t2') ? 'If you have diabetic eye disease or a foot ulcer, ask your doctor before you lift. ' : ''}This is general guidance, not medical advice. Your doctor's word comes first.</p></section>`; };
VIEWS.ready = () => {
  const p = P(), h = E.hold(p), w = E.week(p);
  return `<div class="hero"><div class="wrap"><div><h1>${nameOf() ? `${esc(nameOf())}, your` : 'Your'} plan is ready</h1><p>${GOAL[p.focus][0]}, ${p.days} days a week. First up is ${w[0].name}.</p><div class="row">${h ? '' : '<button class="yel" data-act="start">Start first workout</button>'}<a class="btn gho" href="#today" style="text-decoration:none">Go to Today</a></div></div>${bell(0, p.days, w.map((_, i) => String(i + 1)))}</div></div>${holdBox()}
  <section class="wrap"><h2>What you are aiming for</h2>${targets()}</section>${changed()}<section class="wrap"><h2>Your week</h2>${weekGrid(p)}</section>
  ${window.Cloud && !uid ? '<section class="wrap"><h2>Keep it on every device</h2><p>Right now your plan is only in this browser. A free account saves it.</p><a class="btn pri" href="#account" style="text-decoration:none;display:inline-block">Create a free account</a></section>' : ''}`;
};

// The end of a loaded barbell. Each plate is one workout finished this week.
function bell(n, of, labels = []) {
  const C = [['#1f55c9', '#163f99'], ['#ffd21f', '#d6a900'], ['#1f8f4a', '#146534'], ['#f4f0ee', '#c9bfba'], ['#2a2220', '#120d0c'], ['#1f55c9', '#163f99'], ['#ffd21f', '#d6a900']], W = 56, tot = Math.min(7, Math.max(n, of)); let s = '';
  for (let i = 0; i < tot; i++) {
    const x = 128 + i * (W + 5), [a, b] = C[i];
    s += i < n ? `<g class="plate ${newPlate && i === n - 1 ? 'new' : ''}"><rect x="${x}" y="18" width="${W}" height="204" rx="12" fill="${a}"/><rect x="${x + W - 15}" y="18" width="15" height="204" rx="7" fill="${b}"/><rect x="${x + 7}" y="28" width="7" height="184" rx="3.5" fill="#fff" opacity=".35"/><rect x="${x}" y="150" width="${W}" height="72" rx="12" fill="#000" opacity=".12"/></g>` : `<rect x="${x + 2}" y="20" width="${W - 4}" height="200" rx="11" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="7 7" opacity=".75"/>`;
    if (labels[i]) s += `<text x="${x + W / 2}" y="250" text-anchor="middle" fill="#fff" font-size="20" font-weight="600" font-family="Barlow,sans-serif">${esc(labels[i])}</text>`;
  }
  const end = 128 + tot * (W + 5);
  return `<svg viewBox="0 0 ${Math.max(480, end + 56)} 262" role="img" aria-label="Barbell with ${n} of ${of} plates loaded, one for each workout this week"><defs><linearGradient id="st" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#8d8582"/></linearGradient></defs><rect x="0" y="111" width="110" height="18" fill="url(#st)"/><rect x="100" y="104" width="${end - 66}" height="32" rx="4" fill="url(#st)"/><rect x="96" y="82" width="24" height="76" rx="5" fill="url(#st)"/>${s}</svg>`;
}
const wkDone = () => { const m = E.monday(today()); return E.done(S.sessions).filter(s => s.date >= m).reverse(); };
const cardioWk = () => { const m = E.monday(today()); return Object.values(S.cardio).filter(c => c.date >= m).reduce((a, c) => a + c.min, 0); };
const lastW = () => Object.values(S.weights).sort((a, b) => a.date < b.date ? 1 : -1)[0];
const protein = () => { const w = lastW(); return w ? Math.round(E.conv(w.w, w.unit, 'kg') * E.proteinPer(P()) / 5) * 5 : null; };

function note() {
  const p = P(), d = E.done(S.sessions), wk = wkDone(), n = d.length;
  if (!n) return `Leave ${E.gentle(p) ? 'four or five' : 'two or three'} reps in the tank on every set this week. Learning the movements comes first, and the weight follows.`;
  const gap = Math.round((E.day(today()) - E.day(d[0].date)) / 864e5);
  if (gap >= 10) return `It has been ${gap} days. Start with one workout, and do not try to make up what you missed.`;
  if (wk.length >= p.days) return `All ${p.days} workouts are done this week. Muscle grows while you recover, so eat well and sleep seven hours or more.`;
  if (E.isDeload(p, S.sessions)) return 'This is a lighter week after five solid ones. Fewer sets and less weight will let you push again next week.';
  const stuck = E.week(p).flatMap(w => w.slots).find(s => { const h = E.past(S.sessions, s.ex, p.unit, { easy: false }), e = EX[s.ex]; return h.length > 3 && Math.max(...h.slice(0, 3).map(x => E.best(x, e))) <= E.best(h[3], e); });
  if (stuck) return `${EX[stuck.ex].name} has not moved in three sessions. Check sleep and protein first, then swap it for a similar exercise for a few weeks.`;
  if (n >= 3 && d.slice(0, 3).every(s => s.ex.filter(x => x.effort === 'hard').length > s.ex.length / 2)) return 'Your last three workouts mostly felt very hard. Stop each set one rep sooner this week.';
  const left = 7 - ((E.day(today()).getDay() + 6) % 7), need = p.days - wk.length;
  if (need >= left) return `${pl(need, 'workout')} left and ${pl(left, 'day')} to go this week. Today is a good day to train.`;
  return `${pl(need, 'workout')} left this week. Try to beat last time by one rep on at least one exercise.`;
}

VIEWS.today = () => {
  const p = P(), a = active(), wk = wkDone(), plan = E.week(p), n = chosen ?? E.nextDay(p, S.sessions), d = plan[n % p.days], dl = E.isDeload(p, S.sessions), did = wk.some(s => s.date === today()), pr = S.days[today()]?.protein || 0, goal = protein(), cg = E.cardioGoal(p), cm = cardioWk();
  const labs = wk.map(s => E.day(s.date).toLocaleDateString(undefined, { weekday: 'short' }));
  const mins = Math.round((d.slots.reduce((t, s) => t + s.sets * (s.rest + 45), 0) / 60 + 8) / 5) * 5;
  const out = `<div class="hero"><div class="wrap"><div><h1>Hey ${esc(nameOf() || 'there')}</h1><p>${a ? `${esc(a.name)} is in progress, ${a.ex.flatMap(x => x.sets).filter(t => t.done).length} sets ticked` : did ? `You are done for today. Rest up, and ${d.name} is next.` : `Today is ${d.name}: ${d.slots.length} exercises, about ${mins} minutes${dl ? '. Lighter week.' : ''}`}</p>
  <div class="row">${E.hold(p) ? '' : a ? '<button class="yel" data-act="resume">Continue workout</button>' : `<button class="${did ? 'gho' : 'yel'}" data-act="start">${did ? 'Train again anyway' : 'Start workout'}</button>`}</div></div>${bell(wk.length, p.days, labs)}</div></div>
  ${holdBox()}${quote()}${nameOf() ? '' : `<section class="wrap" style="padding-bottom:0">${nameForm('What should we call you?')}</section>`}
  ${a ? '' : streakBox()}
  <section class="wrap two"><div><div class="row sp" style="margin-bottom:6px"><h2 style="margin:0">${did && !a ? 'Next workout' : 'Workout'}</h2><select id="pick" aria-label="Choose a workout" data-ch="pick" style="width:auto">${plan.map((w, i) => `<option value="${i}" ${i === n % p.days ? 'selected' : ''}>${w.name}</option>`).join('')}</select></div>
  <ul class="list">${d.slots.map(s => { const e = E.fit(EX[s.ex], p), t = E.target(p, S.sessions, s, dl); return `<li class="ex"><h3>${e.name}</h3><span class="num">${aim(e, t, p.unit)}</span><p>${esc(t.why)}</p></li>`; }).join('')}</ul></div>
  <div><div class="pan"><h2>From your coach</h2><p style="margin:0;font-size:18px">${esc(note())}</p></div>
  ${tip() ? `<div class="pan" style="margin-top:16px"><h2>For your health today</h2><p style="margin:0;font-size:18px">${tip()}</p></div>` : ''}
  <div id="prot"><h2>Protein today</h2>${goal ? `<div class="row" style="align-items:baseline"><span class="num big">${pr} g</span><span class="mut">of ${goal} g</span></div><div class="bar" style="margin:8px 0 12px"><i style="width:${Math.min(100, pr / goal * 100)}%"></i></div>` : `<div class="num big">${pr} g</div><p class="mut">Log your body weight to get a target.</p>`}
  <div class="row">${[10, 20, 30, 40].map(g => `<button data-act="prot" data-v="${g}" style="padding:8px 14px">+${g}</button>`).join('')}<button class="txt" data-act="prot" data-v="-10" ${pr ? '' : 'disabled'}>Remove 10</button></div><p class="sm mut" style="margin-top:8px">A palm of chicken or fish is about 25 g, two eggs 12 g, a cup of lentils 18 g.</p></div>
  <div><h2>Cardio this week</h2><div class="row" style="align-items:baseline"><span class="num big">${cm} min</span><span class="mut">of ${cg} min</span></div><div class="bar" style="margin:8px 0 12px"><i style="width:${Math.min(100, cm / cg * 100)}%"></i></div>
  <form id="cardio" class="row"><select id="ctype" data-keep aria-label="Activity" style="flex:1 1 120px">${['Walk', 'Run', 'Cycle', 'Swim', 'Row', 'Sport', 'Other'].map(x => `<option>${x}</option>`).join('')}</select><input id="cmin" data-keep inputmode="numeric" placeholder="Minutes" aria-label="Minutes" style="flex:1 1 90px"><button>Add</button></form><p class="sm mut" style="margin-top:8px">Go at a pace where you can still talk.${E.gentle(p) ? '' : ' Hard running counts too.'}</p></div>
  <div><h2>Body weight</h2><form id="weigh" class="row"><input id="bw" data-keep inputmode="decimal" placeholder="${lastW() ? `Last ${f1(E.conv(lastW().w, lastW().unit, p.unit))} ${p.unit}` : `Weight in ${p.unit}`}" aria-label="Body weight in ${p.unit}" style="flex:1"><button>Save</button></form></div></div></section>`;
  newPlate = false; return out;
};

// The same line all day, a new one tomorrow.
const quote = () => { const Q = window.QUOTES; if (!Q) return ''; const [t, by] = Q[Math.round(Date.UTC(...today().split('-').map((n, i) => i === 1 ? n - 1 : +n)) / 864e5) % Q.length]; return `<div class="quote"><figure class="wrap"><blockquote>${esc(t)}</blockquote><figcaption>Quote of the day. ${esc(by)}</figcaption></figure></div>`; };
const nameForm = l => `<form id="namef" class="f" style="max-width:420px"><label for="nm">${l}</label><div class="row" style="flex-wrap:nowrap"><input id="nm" autocomplete="given-name" maxlength="40" placeholder="First name" value="${esc(nameOf())}"><button>Save</button></div></form>`;

/* Menu */
function menu(open) {
  const m = $('#menu'), b = $('#burger'); if (!m) return; const was = !m.hidden; m.hidden = !open; b.setAttribute('aria-expanded', !!open);
  if (!open) return was;
  const n = nameOf(), C = window.Cloud;
  m.innerHTML = `<div class="who"><span class="num ava" aria-hidden="true">${esc((n || 'Y')[0].toUpperCase())}</span><p><b>${esc(n || 'Your profile')}</b>${uid && C ? `<br><span class="sm mut">${esc(C.email())}</span>` : ''}</p></div><a href="#profile">Profile and next steps</a><a href="#reminders">Workout days and streak</a><a href="#setup">Change my setup</a>${C ? `<a href="#account">${uid ? 'Account' : 'Sign in or create account'}</a><a href="privacy.html">Privacy notice</a>${uid ? '<button data-act="menuout">Sign out</button>' : ''}` : ''}`;
  m.querySelector('a').focus({ preventScroll: true });
}
document.addEventListener('click', e => { if (!e.target.closest('#burger') && !e.target.closest('#menu button')) menu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu(false)) $('#burger').focus(); });

/* Streak, workout days and reminders */
const DAYN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], ORD = [1, 2, 3, 4, 5, 6, 0];
const flame = on => `<svg viewBox="0 0 44 54" aria-hidden="true"><path d="M23 1c3 9 17 15 17 32a18 18 0 0 1-36 2c-.6-8 4-12 6-18 3 2 5 5 5 8C21 19 24 11 23 1z" fill="${on ? 'var(--red)' : 'var(--line)'}"/><path d="M23 26c1 5 8 8 8 15a9 9 0 0 1-18 0c0-4 3-6 4-9 2 1 3 2 3 4 2-3 3-6 3-10z" fill="${on ? 'var(--yel)' : 'var(--bg)'}"/></svg>`;
function streakBox() {
  const r = P().rem, n = E.streak(S.sessions, r), t = today(), m = E.monday(t), on = new Set(E.done(S.sessions).map(s => s.date)), has = r?.days?.length, due = d => has && d >= r.since && r.days.includes(E.day(d).getDay()), y = E.addDays(t, -1);
  let nx = t; if (has) { if (on.has(t)) nx = E.addDays(t, 1); while (!r.days.includes(E.day(nx).getDay())) nx = E.addDays(nx, 1); }
  const say = !has ? 'Pick your workout days to build a streak.' : due(y) && !on.has(y) && !on.has(t) && n ? 'You missed yesterday. Train today to keep your streak.' : on.has(t) ? `Done today. Next is ${DAYN[E.day(nx).getDay()]} at ${esc(r.time)}.` : due(t) ? `Planned for today at ${esc(r.time)}.` : `Rest day. Next is ${DAYN[E.day(nx).getDay()]} at ${esc(r.time)}.`;
  return `<section class="wrap" aria-label="Your streak"><div class="strk"><div class="fl">${flame(n)}<div><span class="num">${n}</span> <b>workout streak</b></div></div><div><div class="wk">${ORD.map((w, i) => { const d = E.addDays(m, i), c = on.has(d) ? 'yes' : due(d) ? (d < y || (d === y && on.has(t)) ? (on.has(E.addDays(d, 1)) ? '' : 'miss') : 'plan') : '', l = { yes: 'trained', miss: 'missed', plan: 'planned', '': 'rest day' }[c]; return `<div class="${d === t ? 'now' : ''}">${DAYN[w].slice(0, 3)}<i class="${c}" role="img" aria-label="${l}">${c === 'yes' ? '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M2 8.5l4 4 8-9" fill="none" stroke="#fff" stroke-width="2.5"/></svg>' : ''}</i></div>`; }).join('')}</div>
  <div class="row" style="margin-top:12px"><span>${say}</span><button class="${has ? 'txt' : 'pri'}" data-act="days">${has ? 'Change days' : 'Pick my days'}</button></div></div></div></section>`;
}
VIEWS.reminders = () => {
  const p = P(), r = p.rem || {}, mail = window.COACH_CONFIG?.reminders && window.Cloud, def = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6] }[p.days];
  return `<section class="wrap" style="max-width:720px"><h1>When will you train?</h1><p style="margin-top:10px">Your plan has ${p.days} workouts a week. Each one you finish adds to your streak. Rest days are safe, and you can be one day late.</p>
  <form id="rem" style="margin-top:22px"><fieldset><legend>Days</legend><div class="ch">${opts('rday', ORD.map(d => [d, DAYN[d].slice(0, 3)]), r.days?.length ? r.days : def, 'checkbox')}</div></fieldset>
  <fieldset><legend><label for="rtime" style="font-weight:inherit">Time</label></legend><input id="rtime" type="time" required value="${esc(r.time || '18:00')}" style="max-width:180px"></fieldset>
  ${mail ? `<fieldset><legend>Email reminder</legend>${uid ? `<div class="ch"><label><input type="checkbox" id="rmail" ${r.email === false ? '' : 'checked'}>Email me 30 minutes before<small>${esc(Cloud.email())}</small></label></div>` : '<p>Reminders go to the email on your account. <a class="txt" href="#account">Sign in or create one</a></p>'}</fieldset>` : ''}
  <button class="pri" style="font-size:19px;padding:12px 28px">Save</button></form></section>`;
};

/* Profile */
function weeksRow() {
  const w = new Set(E.done(S.sessions).map(s => E.monday(s.date))); let k = E.monday(today()), n = 0;
  if (!w.has(k)) k = E.addDays(k, -7); // this week is not over, so it cannot break the run yet
  while (w.has(k)) { n++; k = E.addDays(k, -7); } return n;
}
function steps() {
  const p = P(), a = active(), wk = wkDone(), dl = E.isDeload(p, S.sessions), d = E.week(p)[E.nextDay(p, S.sessions)], did = wk.some(s => s.date === today()), out = [];
  if (E.hold(p)) out.push([HOLD[E.hold(p)][0], 'Your workouts are waiting until then.', 'home', 'Read more']);
  else if (a) out.push(['Finish your workout', `${a.name} is still open.`, 'resume', 'Continue']);
  else if (!did && wk.length < p.days) out.push([`Do ${d.name}`, `${pl(p.days - wk.length, 'workout')} left to hit ${p.days} this week.`, 'start', 'Start']);
  else out.push([did ? 'Recover until your next workout' : 'Enjoy your rest', did ? `${d.name} is next. Give sore muscles about 48 hours.` : `All ${p.days} workouts are done this week.`]);
  const lastMove = [...E.done(S.sessions), ...Object.values(S.cardio)].map(x => x.date).sort().at(-1);
  if (!E.hold(p) && E.has(p, 'pre', 't2') && lastMove && lastMove < E.addDays(today(), -2)) out.push(['Move today', 'More than two days without activity lets blood sugar creep up. A walk counts.', 'goto', 'Log it', 'cardio']);
  if (window.Cloud && !uid) out.push(['Save your progress to an account', 'Right now it is only in this browser.', 'acct', 'Sign in']);
  if (!p.rem?.days?.length) out.push(['Pick your workout days', 'Your streak follows the days you choose.', 'days', 'Choose']);
  const up = d.slots.map(s => [EX[s.ex], E.target(p, S.sessions, s, dl), E.past(S.sessions, s.ex, p.unit, { easy: false })[0]]).find(([e, t, h]) => e.inc && h && t.w > Math.max(...h.sets.map(x => x.w || 0)));
  if (up) out.push([`Go up to ${f1(up[1].w)} ${p.unit} on ${up[0].name}`, `You earned it last time. It comes up in ${d.name}.`]);
  const goal = protein(), pr = S.days[today()]?.protein || 0, lw = lastW(), age = lw ? Math.round((E.day(today()) - E.day(lw.date)) / 864e5) : null, cl = E.cardioGoal(p) - cardioWk();
  if (goal && pr < goal) out.push([`Eat ${goal - pr} g more protein today`, `You are at ${pr} of ${goal} g.`, 'goto', 'Log it', 'prot']);
  if (cl > 0) out.push([`Get ${Math.min(30, cl)} minutes of cardio`, `${cl} minutes left this week. A brisk walk counts.`, 'goto', 'Log it', 'cardio']);
  if (age === null || age > 6) out.push(['Weigh yourself', age === null ? 'It sets your protein target.' : `Your last weigh-in was ${age} days ago.`, 'goto', 'Log it', 'weigh']);
  return out.slice(0, 5);
}
VIEWS.profile = () => {
  const p = P(), d = E.done(S.sessions), n = d.length, wk = wkDone(), st = weeksRow(), sk = E.streak(S.sessions, p.rem), name = nameOf(), first = d.at(-1);
  const next = [1, 5, 10, 25, 50, 100, 200, 365, 500, 1000].find(m => m > n) || n + 100;
  const gains = [...new Set(d.flatMap(s => s.ex.map(x => x.id)))].filter(i => EX[i]).map(i => { const h = E.past(S.sessions, i, p.unit); if (h.length < 2) return null; const a = E.best(h.at(-1), EX[i]), b = E.best(h[0], EX[i]); return { e: EX[i], a, b, g: (b - a) / a }; }).filter(x => x && x.g > .005).sort((a, b) => b.g - a.g).slice(0, 4), top = Math.max(.01, ...gains.map(x => x.g));
  const bw = Object.values(S.weights).sort((a, b) => a.date < b.date ? -1 : 1), wt = x => E.conv(x.w, x.unit, p.unit), diff = bw.length > 1 ? wt(bw.at(-1)) - wt(bw[0]) : 0;
  const line1 = !n ? 'Your first workout is the hardest one to start. Everything after builds on it.' : wk.length >= p.days ? 'You hit your plan this week. Well done.' : st > 1 ? `You have trained ${st} weeks in a row. Keep it going.` : `${pl(n, 'workout')} in since ${nice(first.date)}.`;
  return `<div class="hero"><div class="wrap" style="grid-template-columns:auto minmax(0,1fr)"><span class="num ava lg" aria-hidden="true">${esc((name || 'Y')[0].toUpperCase())}</span><div><h1 style="overflow-wrap:anywhere">${esc(name || 'Your profile')}</h1><p style="margin:6px 0 0">${line1}</p></div></div></div>
  <section class="wrap"><h2>Your next steps</h2><ul class="list">${steps().map(([t, s, act, l, v], i) => `<li class="step"><div><h3>${esc(t)}</h3><p>${esc(s)}</p></div>${act ? `<button class="${i ? '' : 'pri'}" data-act="${act}" ${v ? `data-v="${v}"` : ''} aria-label="${l}: ${esc(t)}">${l}</button>` : ''}</li>`).join('')}</ul></section>
  <section class="wrap"><h2>Your progress so far</h2><div class="stats">${[[n, n === 1 ? 'workout' : 'workouts'], [`${wk.length} of ${p.days}`, 'done this week'], [sk, 'workout streak'], [cardioWk(), 'cardio minutes this week']].map(([a, b]) => `<div><div class="num">${a}</div><span class="mut">${b}</span></div>`).join('')}</div>
  <div style="margin-top:26px;max-width:620px"><div class="row sp"><b>Next milestone: ${pl(next, 'workout')}</b><span class="mut">${next - n} to go</span></div><div class="bar" style="margin-top:8px"><i style="width:${n / next * 100}%"></i></div></div></section>
  <section class="wrap two"><div><h2>Where you got stronger</h2>${gains.length ? gains.map(x => `<div style="margin-bottom:16px"><div class="row sp"><b>${x.e.name}</b><span>${f1(x.a)} to ${f1(x.b)} ${x.e.inc ? p.unit : x.e.sec ? 's' : 'reps'}, up ${Math.max(1, Math.round(x.g * 100))}%</span></div><div class="bar" style="margin-top:6px"><i style="width:${x.g / top * 100}%"></i></div></div>`).join('') + '<p class="sm mut">First session against latest. Weights are your estimated one-rep max.</p>' : '<p>Train the same exercise twice and your gains show up here.</p>'}<a class="txt" href="#progress" style="padding-left:0">See all charts</a></div>
  <div><div><h2>Body weight</h2>${bw.length ? `<div class="num big">${f1(wt(bw.at(-1)))} ${p.unit}</div><p class="mut">${bw.length > 1 ? `${Math.abs(diff) < .05 ? 'No change' : (diff > 0 ? 'Up ' : 'Down ') + f1(Math.abs(diff)) + ' ' + p.unit} since ${nice(bw[0].date)}` : `Logged ${nice(bw[0].date)}`}</p>` : '<p>Not logged yet.</p>'}</div>
  <div><h2>Your details</h2>${nameForm('Name')}<p style="margin-top:16px">${({ new: 'New to lifting', some: 'Some experience', exp: 'Experienced' })[p.level]}, ${p.days} days a week, ${({ g: 'full gym', d: 'dumbbells and a bench', b: 'body weight only' })[p.eq]}. Focus on ${({ muscle: 'muscle', both: 'muscle and fitness', fit: 'fitness', fat: 'losing fat', health: 'better health' })[p.focus]}.${conds().length ? ` Adjusted for ${conds().map(k => CARE[k].name.toLowerCase()).join(' and ')}.` : ''}</p><div class="row"><a class="txt" href="#setup" style="padding-left:0">Change setup</a>${window.Cloud ? `<a class="txt" href="#account">${uid ? 'Account settings' : 'Sign in'}</a>` : ''}</div></div></div></section>`;
};

/* Workout */
const uses = e => !!e.inc;
function warm(x, s, i) {
  const e = EX[x.id], w = x.sets[0]?.w; if (!w || !uses(e)) return '';
  const u = s.unit, pb = e.bar && E.plates(w, u), ws = i < 2 ? E.warmup(w, e, u).slice(0, E.gentle(P()) ? 2 : 3) : [];
  return (pb ? `<p class="sm">Load ${pb.out.length ? `each side: ${pb.out.join(' + ')} ${u}` : 'the empty bar'}, on a ${pb.bar} ${u} bar.</p>` : '') + (ws.length ? `<p class="sm">Warm up first: ${ws.map(([a, r]) => `${f1(a)} ${u} × ${r}`).join(', then ')}.</p>` : '');
}
function card(s, i) {
  const x = s.ex[i], e = E.fit(EX[x.id], P()), w = uses(e), fin = x.sets.every(t => t.done), sw = E.swapsFor(e.pat, P());
  return `<div class="card ${fin ? 'fin' : ''}" id="x${i}"><div class="row sp"><h2 style="margin:0">${e.name}</h2><span class="num" style="font-size:22px">${e.lo} to ${e.hi} ${e.sec ? 'seconds' : 'reps'}</span></div>
  <p style="margin:6px 0">${esc(x.why)}</p><div id="wu${i}">${warm(x, s, i)}</div>
  <div class="set hd ${w ? '' : 'nw'}"><span>Set</span>${w ? `<span>${s.unit}${e.eq === 'd' ? ' each' : ''}</span>` : ''}<span>${e.sec ? 'Seconds' : 'Reps'}</span><span></span></div>
  ${x.sets.map((t, j) => `<div class="set ${w ? '' : 'nw'}"><b>${j + 1}</b>${w ? `<input id="w${i}-${j}" data-set="${i},${j},w" inputmode="decimal" aria-label="${e.name} set ${j + 1} weight" value="${t.w ?? ''}">` : ''}<input id="r${i}-${j}" data-set="${i},${j},r" inputmode="numeric" aria-label="${e.name} set ${j + 1} ${e.sec ? 'seconds' : 'reps'}" value="${t.r ?? ''}"><button data-act="tick" data-i="${i}" data-j="${j}" aria-pressed="${!!t.done}" class="${t.done ? 'on' : ''}">${t.done ? 'Done' : 'Tick'}</button></div>`).join('')}
  <div class="row"><button class="txt" data-act="addset" data-i="${i}">Add set</button>${x.sets.length > 1 ? `<button class="txt" data-act="cutset" data-i="${i}">Remove last set</button>` : ''}</div>
  ${x.sets.some(t => t.done) ? `<div class="row eff"><span>How was it?</span>${[['easy', 'Easy'], ['right', 'Just right'], ['hard', 'Very hard']].map(([v, l]) => `<button data-act="eff" data-i="${i}" data-v="${v}" aria-pressed="${x.effort === v}">${l}</button>`).join('')}</div>` : ''}
  <details><summary>Form and swaps</summary><p>${e.cue}</p>${sw.length > 1 && !x.sets.some(t => t.done) ? `<label class="f">Swap this exercise<select id="sw${i}" data-ch="swap" data-i="${i}">${sw.map(o => `<option value="${o.id}" ${o.id === e.id ? 'selected' : ''}>${o.name}</option>`).join('')}</select></label>` : ''}</details></div>`;
}
VIEWS.workout = () => {
  const s = active();
  return `<div class="hero"><div class="wrap" style="display:block"><h1>${esc(s.name)}</h1><p style="margin:0">${editId ? `Editing ${nice(s.date)}` : 'Tick each set as you finish it. The rest timer starts by itself.'}</p></div></div>
  <section class="wrap">${safety()}<div class="cards">${s.ex.map((_, i) => card(s, i)).join('')}</div>
  <label class="f">Notes<textarea id="note" rows="2" placeholder="Sleep, energy, anything that hurt">${esc(s.note || '')}</textarea></label>
  <div class="row" style="margin-top:18px"><button class="pri" data-act="finish" style="font-size:19px;padding:12px 28px">${editId ? 'Save changes' : 'Finish workout'}</button>${editId ? '' : '<button data-act="discard">Discard</button>'}</div></section>`;
};
const redraw = i => { const s = active(), el = $('#x' + i), open = el.querySelector('details').open; el.outerHTML = card(s, i); $('#x' + i).querySelector('details').open = open; };
const saveS = s => put('sessions/' + s.id, s);
const entry = (slot, dl) => { const t = E.target(P(), S.sessions, slot, dl), e = EX[slot.ex]; return { id: slot.ex, key: slot.key, rest: slot.rest, why: t.why, effort: null, sets: Array.from({ length: t.sets }, () => ({ w: e.inc ? t.w : null, r: t.r, done: false })) }; };
function start() {
  if (E.hold(P())) return go('today');
  const p = P(), n = (chosen ?? E.nextDay(p, S.sessions)) % p.days, d = E.week(p)[n], dl = E.isDeload(p, S.sessions), id = today() + '-' + Math.random().toString(36).slice(2, 8);
  editId = null; chosen = null; saveS({ id, date: today(), start: Date.now(), last: Date.now(), day: n, days: p.days, name: d.name, unit: p.unit, status: 'active', deload: dl, note: '', ex: d.slots.map(s => entry(s, dl)) }); go('workout');
}
function finish() {
  const s = active(); if (!s.ex.some(x => x.sets.some(t => t.done))) return toast('Tick at least one set first.');
  const was = editId; s.status = 'done'; saveS(s); setRest(null); editId = null; if (was) return go('progress');
  summary = s.id; newPlate = true; go('summary');
}
VIEWS.summary = () => {
  const s = S.sessions[summary]; if (!s) return VIEWS.today();
  const p = P(), rec = E.records(S.sessions, s), sets = s.ex.flatMap(x => x.sets.filter(t => t.done)), vol = sets.reduce((a, t) => a + (t.w || 0) * t.r, 0), m = Math.max(1, Math.round((s.last - s.start) / 6e4)), wk = wkDone();
  const nx = E.week(p)[E.nextDay(p, S.sessions)], h = `<div class="hero"><div class="wrap"><div><h1>${esc(s.name)} done</h1><p>${pl(sets.length, 'set')} in ${pl(m, 'minute')}${vol ? `, ${Math.round(vol).toLocaleString()} ${s.unit} lifted` : ''}</p><button class="yel" data-act="home">Back to today</button></div>${bell(wk.length, p.days, wk.map(x => E.day(x.date).toLocaleDateString(undefined, { weekday: 'short' })))}</div></div>
  <section class="wrap two"><div><h2>${rec.length ? pl(rec.length, 'new personal best') : 'What you did'}</h2><ul class="list">${s.ex.filter(x => x.sets.some(t => t.done)).map(x => { const e = EX[x.id], r = rec.find(a => a.id === x.id); return `<li class="ex"><h3>${e.name}</h3><span class="num">${setText(x, e, s.unit)}</span>${r ? `<p>${e.inc ? `Estimated one-rep max ${f1(r.now)} ${s.unit}, up from ${f1(r.was)}` : `Best set ${r.now}, up from ${r.was}`}</p>` : ''}</li>`; }).join('')}</ul></div>
  <div><h2>Before next time</h2><p>Eat a meal with 25 to 40 g of protein in the next few hours. Give the same muscles about 48 hours before you train them hard again.</p><p>Next is ${nx.name}. Your targets are already updated.</p></div></section>`;
  newPlate = false; return h;
};
const setText = (x, e, u) => { const d = x.sets.filter(t => t.done), ws = [...new Set(d.map(t => t.w))]; return ws.length === 1 ? `${ws[0] != null ? f1(ws[0]) + ' ' + u + ' × ' : ''}${d.map(t => t.r).join(', ')}${e.sec ? ' s' : ''}` : d.map(t => `${f1(t.w || 0)}×${t.r}`).join(', '); };

/* Progress */
let lift = null;
VIEWS.progress = () => {
  const p = P(), d = E.done(S.sessions), ids = [...new Set(d.flatMap(s => s.ex.filter(x => x.sets.some(t => t.done)).map(x => x.id)))].filter(i => EX[i]);
  if (!ids.includes(lift)) lift = ids.map(i => [i, E.past(S.sessions, i, p.unit).length]).sort((a, b) => b[1] - a[1])[0]?.[0];
  const ms = E.weekSets(S.sessions), pg = E.setGoal(p), pln = E.plannedSets(p), mx = Math.max(12, ...Object.values(ms)), t0 = E.monday(today()), wk = [...Array(8)].map((_, i) => { const a = E.addDays(t0, -7 * (7 - i)), b = E.addDays(a, 7); return [a, d.filter(s => s.date >= a && s.date < b).length]; });
  const ca = Object.entries(S.cardio).sort((a, b) => a[1].date < b[1].date ? 1 : -1).slice(0, 10), bw = Object.entries(S.weights).sort((a, b) => a[1].date < b[1].date ? 1 : -1);
  if (!d.length && !bw.length && !ca.length) return `<div class="hero"><div class="wrap"><div><h1>Your progress starts with one workout</h1><p>Strength, body weight and weekly volume appear here as you log.</p><button class="yel" data-act="home">Go to today</button></div>${bell(0, p.days)}</div></div>`;
  return `<section class="wrap"><div class="two"><div><div class="row sp" style="margin-bottom:12px"><h1>${ids.length ? 'Strength' : 'Progress'}</h1>${ids.length ? `<select id="lift" data-ch="lift" aria-label="Exercise" style="width:auto;max-width:100%">${ids.map(i => `<option value="${i}" ${i === lift ? 'selected' : ''}>${EX[i].name}</option>`).join('')}</select>` : ''}</div>${ids.length ? '<div id="lc"></div>' : '<p>Finish a workout to see your strength here.</p>'}</div>
  <div><h2>Workouts a week</h2><div class="wks">${wk.map(([a, n]) => `<div title="${nice(a)}: ${n}"><b style="color:var(--ink)">${n || ''}</b>${'<i></i>'.repeat(Math.min(n, 6))}<span style="margin-top:4px">${E.day(a).toLocaleDateString(undefined, { day: 'numeric', month: 'numeric' })}</span></div>`).join('')}</div><p class="sm mut" style="margin-top:8px">Weeks start on Monday. ${pl(d.length, 'workout')} logged in total.</p></div></div></section>
  <section class="wrap two"><div><h2>Sets per muscle, last 7 days</h2>${E.MUSCLES.map(k => `<div class="mus"><span>${k}</span><div class="bar"><i style="width:${ms[k] / mx * 100}%"></i><u style="left:${Math.min(pg, pln[k] || pg) / mx * 100}%"></u></div><b>${f1(ms[k])}</b></div>`).join('')}<p class="sm mut">The line is your weekly target for that muscle. Muscles that only assist count as half a set.</p></div>
  <div><h2>Body weight</h2>${bw.length ? '<div id="wc"></div>' : '<p>Log your weight on the Today tab, ideally in the morning, two or three times a week.</p>'}<p class="sm mut">To build muscle with little fat, aim to gain about 0.25% to 0.5% of body weight a week. If you are new to lifting, you can build muscle at a steady weight.</p></div></section>
  <section class="wrap two"><div><div class="row sp"><h2 style="margin:0">Workout history</h2>${d.length ? '<button data-act="copy">Copy as CSV</button>' : ''}</div><ul class="list">${d.slice(0, more).map(s => `<li><details><summary>${esc(s.name)}, ${nice(s.date)}${s.deload ? ' (lighter)' : ''}</summary>${s.ex.filter(x => EX[x.id] && x.sets.some(t => t.done)).map(x => `<div class="row sp"><span>${EX[x.id].name}</span><span class="mut">${setText(x, EX[x.id], s.unit)}</span></div>`).join('')}${s.note ? `<p style="margin-top:8px">${esc(s.note)}</p>` : ''}<div class="row"><button class="txt" data-act="edit" data-k="${esc(s.id)}">Edit</button><button class="txt" data-act="del" data-k="sessions/${esc(s.id)}">Delete</button></div></details></li>`).join('') || '<li>No workouts yet.</li>'}</ul>${d.length > more ? '<button data-act="more">Show older</button>' : ''}</div>
  <div><div><h2>Recent cardio</h2><ul class="list">${ca.map(([k, c]) => `<li class="row sp"><span>${esc(c.type)}, ${f1(c.min)} min<br><span class="sm mut">${nice(c.date)}</span></span><button class="txt" data-act="del" data-k="cardio/${esc(k)}">Delete</button></li>`).join('') || '<li>Nothing logged yet.</li>'}</ul></div><div><h2>Weigh-ins</h2><ul class="list">${bw.slice(0, 6).map(([k, c]) => `<li class="row sp"><span>${f1(E.conv(c.w, c.unit, p.unit))} ${p.unit}<br><span class="sm mut">${nice(c.date)}</span></span><button class="txt" data-act="del" data-k="weights/${esc(k)}">Delete</button></li>`).join('') || '<li>Nothing logged yet.</li>'}</ul></div></div></section>`;
};
let more = 10, charts = null;
AFTER.progress = () => {
  charts?.disconnect(); charts = new ResizeObserver(es => es.forEach(e => e.target.draw?.())); const p = P();
  if (lift && $('#lc')) { const e = EX[lift], h = E.past(S.sessions, lift, p.unit).reverse(); line($('#lc'), h.map(x => ({ d: x.date, y: E.best(x, e), t: x.sets.map(s => e.inc ? `${f1(s.w || 0)}×${s.r}` : s.r).join(', ') })), e.inc ? p.unit : e.sec ? 's' : 'reps', e.inc ? 'Estimated one-rep max, from your best set each time' : 'Best set each time'); }
  if ($('#wc')) line($('#wc'), Object.values(S.weights).sort((a, b) => a.date < b.date ? -1 : 1).map(x => ({ d: x.date, y: E.conv(x.w, x.unit, p.unit), t: '' })), p.unit, 'Morning weight is the steadiest');
};
function line(el, pts, u, sub) {
  const a = pts[0], z = pts.at(-1), diff = z.y - a.y;
  el.innerHTML = `<div class="row" style="align-items:baseline"><span class="num big">${f1(z.y)} ${u}</span>${pts.length > 1 ? `<span>${diff > .05 ? 'up ' + f1(diff) : diff < -.05 ? 'down ' + f1(-diff) : 'no change'} since ${nice(a.d)}</span>` : ''}</div><p class="sm mut">${sub}</p>${pts.length > 1 ? `<div class="chart"><svg role="img" aria-label="Line chart from ${f1(a.y)} to ${f1(z.y)} ${u}"></svg><div class="tip" hidden></div></div><details><summary>Show as a table</summary><table><tr><th>Date</th><th>${u}</th><th></th></tr>${pts.slice().reverse().map(q => `<tr><td>${nice(q.d)}</td><td>${f1(q.y)}</td><td>${esc(q.t)}</td></tr>`).join('')}</table></details>` : '<p>The chart starts after a second entry.</p>'}`;
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'); if (!svg) return;
  let xy = [];
  svg.draw = () => {
    const W = svg.clientWidth, H = 230, l = 44, r = 14, ys = pts.map(q => q.y); if (!W) return;
    const raw = Math.max(...ys) - Math.min(...ys) || 2, st = [1, 2, 5, 10, 20, 25, 50, 100].find(s => raw / s <= 4) || 200, lo = Math.floor((Math.min(...ys) - .01) / st) * st, hi = Math.ceil((Math.max(...ys) + .01) / st) * st, T = +E.day(a.d), D = +E.day(z.d) - T || 1;
    const X = q => l + (D === 1 ? .5 : (+E.day(q.d) - T) / D) * (W - l - r), Y = v => 10 + (hi - v) / (hi - lo) * (H - 42); xy = pts.map(q => [X(q), Y(q.y)]);
    let s = ''; for (let v = lo; v <= hi + 1e-6; v += st) s += `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${l - 8}" y="${Y(v) + 5}" text-anchor="end" font-size="13" fill="var(--mut)">${f1(v)}</text>`;
    const dt = q => E.day(q.d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    svg.innerHTML = s + `<text x="${l}" y="${H - 6}" font-size="13" fill="var(--mut)">${dt(a)}</text><text x="${W - r}" y="${H - 6}" text-anchor="end" font-size="13" fill="var(--mut)">${dt(z)}</text><polyline points="${xy.map(q => q.join()).join(' ')}" fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linejoin="round"/>` + (pts.length < 40 ? xy : xy.slice(-1)).map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="4.5" fill="var(--red)" stroke="var(--bg)" stroke-width="2"/>`).join('') + '<circle class="h" r="7" fill="var(--ink)" visibility="hidden"/>';
  };
  svg.onpointermove = svg.onpointerdown = ev => { const x = ev.clientX - svg.getBoundingClientRect().left; let i = 0; xy.forEach((q, j) => { if (Math.abs(q[0] - x) < Math.abs(xy[i][0] - x)) i = j; }); const h = svg.querySelector('.h'); h.setAttribute('cx', xy[i][0]); h.setAttribute('cy', xy[i][1]); h.setAttribute('visibility', 'visible'); tip.hidden = false; tip.textContent = `${nice(pts[i].d)}: ${f1(pts[i].y)} ${u}${pts[i].t ? ` (${pts[i].t})` : ''}`; tip.style.left = Math.max(0, Math.min(svg.clientWidth - tip.offsetWidth, xy[i][0] - tip.offsetWidth / 2)) + 'px'; };
  svg.onpointerleave = () => { tip.hidden = true; svg.querySelector('.h').setAttribute('visibility', 'hidden'); };
  svg.draw(); charts.observe(svg);
}

/* Plan */
VIEWS.plan = () => {
  const p = P(), g = { g: 'full gym', d: 'dumbbells and a bench', b: 'body weight only' }[p.eq];
  return `<section class="wrap"><div class="row sp"><h1>${p.days} days a week</h1><a class="btn" href="#setup" style="text-decoration:none">Change setup</a></div><p style="margin-top:10px">Built for ${g}${p.sore?.length ? `, avoiding heavy load on your ${p.sore.map(s => ({ knee: 'knees', back: 'lower back', shoulder: 'shoulders' })[s]).join(' and ')}` : ''}. Do the workouts in order on any days you like, with a day between hard sessions when you can.</p></section>${holdBox()}<section class="wrap"><h2>Your goal: ${GOAL[p.focus][0].toLowerCase()}</h2>${targets()}</section>${changed()}
  <section class="wrap"><div class="days">${E.week(p).map(d => `<div><h2 style="border-bottom:3px solid var(--ink);padding-bottom:8px;margin:0">${d.name}</h2><ul class="list">${d.slots.map(s => { const e = E.fit(EX[s.ex], p), o = E.swapsFor(s.pat, p); return `<li><div class="row sp"><b>${e.name}</b><span>${s.sets} × ${e.lo} to ${e.hi}${e.sec ? ' s' : ''}</span></div><div class="sm mut">${e.mus.join(', ')}. Rest ${s.rest} s.</div><details><summary class="sm">Form and swaps</summary><p>${e.cue}</p>${o.length > 1 ? `<select id="ps-${s.key.replace(':', '-')}" data-ch="planswap" data-key="${s.key}" aria-label="Swap ${e.name}">${o.map(x => `<option value="${x.id}" ${x.id === e.id ? 'selected' : ''}>${x.name}</option>`).join('')}</select>` : ''}</details></li>`; }).join('')}</ul></div>`).join('')}</div></section>
  <section class="wrap"><h2>How your targets move</h2><div class="days"><div><h3>Add reps, then weight</h3><p>You add a rep at the same weight until every set reaches the top of the range. Then the weight goes up and the reps start again.</p></div><div><h3>Stop just short of failure</h3><p>${E.gentle(p) ? 'End every set with four or five good reps left, and breathe out on the hard part.' : 'End most sets with one to three good reps left. The last set of small exercises can go closer.'}</p></div><div><h3>Back off on purpose</h3><p>Two sessions below the range drop the weight by 10%.${p.level === 'new' ? '' : ' After five steady weeks you get a lighter one.'}</p></div></div></section>`;
};

/* Account, on the public website only */
let accMsg = '', accMode = null, accEmail = '';
VIEWS.account = () => {
  const C = window.Cloud, unsent = Object.keys(dirty).length, box = b => `<section class="wrap" style="max-width:640px"><h1>${b}<p id="amsg" role="status" style="margin-top:14px;font-weight:500">${esc(accMsg)}</p></section>`;
  if (C.recovery) return box(`Choose a new password</h1><form id="newpass" class="f" style="margin-top:18px"><label class="f">New password, at least 8 characters<input id="np" type="password" autocomplete="new-password" minlength="8" required></label><div><button class="pri">Save password</button></div></form>`);
  if (!uid) { const up = (accMode ?? (S.profile ? 'up' : 'in')) === 'up'; return `<div class="acc"><div class="hero"><div class="wrap"><h1>${up ? 'Take your training anywhere' : 'Welcome back'}</h1><p>${up ? (S.profile ? 'Everything you have logged in this browser moves into your account.' : 'One free account keeps your plan and progress together.') : 'Your plan, streak and progress are where you left them.'}</p>${bell(up ? 1 : 4, 5)}</div></div>
  <section class="wrap"><div class="seg" role="group" aria-label="Sign in or create an account">${[['in', 'Sign in'], ['up', 'Create account']].map(([v, l]) => `<button id="m-${v}" data-act="mode" data-v="${v}" aria-pressed="${(v === 'up') === up}">${l}</button>`).join('')}</div>
  <form id="auth" class="f" style="gap:16px;margin-top:24px">${up ? `<label class="f">First name<input id="anm" autocomplete="given-name" maxlength="40" value="${esc(drafts.anm ?? nameOf())}"></label>` : ''}<label class="f">Email<input id="em" type="email" autocomplete="email" required value="${esc(accEmail)}"></label><div class="f"><label for="pw">Password${up ? ', at least 8 characters' : ''}</label><div class="pw"><input id="pw" type="password" autocomplete="${up ? 'new' : 'current'}-password" minlength="8" required><button type="button" data-act="showpw" aria-pressed="false">Show</button></div></div>
  <button class="pri lg" value="${up ? 'up' : 'in'}">${up ? 'Create my account' : 'Sign in'}</button><p id="amsg" role="status" style="margin:0;font-weight:500">${esc(accMsg)}</p>${up ? '<p class="sm mut" style="margin:0">Your entries are stored as described in the <a href="privacy.html" style="color:inherit">privacy notice</a>.</p>' : '<button type="button" class="txt" data-act="forgot" style="justify-self:start;padding-left:0">Forgot your password?</button>'}</form>${!S.profile ? '<p style="margin-top:22px">No plan yet? <a href="#setup" style="color:var(--redt)">Build one first</a>, no account needed.</p>' : ''}</section></div>`; }
  return box(`Your account</h1><p style="margin-top:10px">Signed in as <b style="overflow-wrap:anywhere">${esc(C.email())}</b>. ${unsent ? `${pl(unsent, 'change')} not sent yet.` : 'Everything is saved to your account.'}</p><p>${pl(E.done(S.sessions).length, 'workout')} logged. <a href="#progress" class="txt" style="padding:0">See your progress</a></p>
  <div class="row"><button data-act="signout">Sign out</button><a class="txt" href="privacy.html">Privacy notice</a></div>
  <details style="margin-top:26px"><summary>Delete account</summary><p>This erases your account and everything you have logged. It cannot be undone.</p><form id="delacc" class="row"><input id="delw" aria-label="Type DELETE to confirm" placeholder="Type DELETE" autocomplete="off" style="flex:1"><button>Delete for good</button></form></details>`);
};
const tell = m => { accMsg = m; if ($('#amsg')) $('#amsg').textContent = m; };
async function acc(job) { if (acc.on) return; acc.on = true; Cloud.busy = true; tell('One moment.'); try { await job(); } catch (e) { tell(e.message); } acc.on = false; Cloud.busy = false; }
const reopen = h => { history.replaceState(null, '', '#' + h); location.reload(); };

/* Coach chat */
VIEWS.coach = () => {
  const m = S.chat.msgs || [];
  return `<section class="wrap" style="max-width:860px"><h1>Ask your coach</h1><p style="margin-top:8px">Answers use your plan, recent workouts, cardio and body weight. The coach is Claude, so it can be wrong, and it is not a doctor.</p>
  <div id="msgs">${m.map(x => `<div class="msg ${x.role === 'user' ? 'me' : ''}">${esc(x.content)}</div>`).join('')}</div>
  ${sample ? `${m.length ? '' : `<div class="row" style="margin:12px 0">${['Review my last week', 'What should I eat to build muscle?', 'I only have 25 minutes today', 'I slept badly, should I still train?'].map(q => `<button data-act="ask" data-v="${esc(q)}">${q}</button>`).join('')}</div>`}<form id="chat" class="f" style="margin-top:14px"><textarea id="q" data-keep rows="3" aria-label="Your question" placeholder="Ask about form, food, soreness or your plan"></textarea><div class="row"><button class="pri">Ask</button><button type="button" id="stop" data-act="stop" hidden>Stop</button>${m.length ? '<button type="button" class="txt" data-act="clear">Clear chat</button>' : ''}</div></form>` : `<p>${sampleKnown ? 'Chat is not available in this view. The notes on your Today tab still work.' : 'Connecting to your coach.'}</p>`}</section>`;
};
function context() {
  const p = P(), d = E.done(S.sessions).slice(0, 8), dl = E.isDeload(p, S.sessions), n = E.nextDay(p, S.sessions), w = Object.values(S.weights).sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 8);
  return `Name: ${nameOf() || 'not given'}. Today: ${today()}. Goal: get fit and build muscle, emphasis ${({ muscle: 'muscle', both: 'both equally', fit: 'fitness', fat: 'fat loss', health: 'general health' })[p.focus]}. Health conditions: ${conds().map(k => CARE[k].name).join(', ') || 'none reported'}${E.hold(p) ? '. LIFTING IS ON HOLD until a doctor clears them: do not suggest workouts' : ''}${E.gentle(p) ? '. Keep to 10-15 reps, lighter loads, no breath-holding, no maximal lifts' : ''}. Experience: ${({ new: 'beginner', some: 'intermediate', exp: 'advanced' })[p.level]}. ${p.days} workouts a week. Equipment: ${({ g: 'full gym', d: 'dumbbells and bench', b: 'bodyweight only' })[p.eq]}. Sore areas: ${p.sore?.join(', ') || 'none reported'}. Units: ${p.unit}.
Weekly plan:\n${E.week(p).map(x => `${x.name}: ${x.slots.map(s => `${EX[s.ex].name} ${s.sets}x${EX[s.ex].lo}-${EX[s.ex].hi}`).join('; ')}`).join('\n')}
Next workout, ${E.week(p)[n].name}${dl ? ' (lighter week)' : ''}: ${E.week(p)[n].slots.map(s => { const t = E.target(p, S.sessions, s, dl); return `${EX[s.ex].name} ${aim(EX[s.ex], t, p.unit)}`; }).join('; ')}
Recent workouts, newest first:\n${d.map(s => `${s.date} ${s.name}: ${s.ex.filter(x => EX[x.id] && x.sets.some(t => t.done)).map(x => `${EX[x.id].name} ${setText(x, EX[x.id], s.unit)}${x.effort ? ` (${x.effort})` : ''}`).join('; ')}${s.note ? `. Note: ${s.note}` : ''}`).join('\n') || 'none yet'}
Workouts this week: ${wkDone().length}. Cardio this week: ${cardioWk()} of ${E.cardioGoal(p)} min. Body weight, newest first: ${w.map(x => `${x.date} ${x.w}${x.unit}`).join(', ') || 'not logged'}. Protein today: ${S.days[today()]?.protein || 0} g of ${protein() ?? 'unknown'} g.`;
}
let stop = null;
async function ask(q) {
  q = q.trim(); if (!q || busy || !sample) return; busy = true;
  const msgs = [...(S.chat.msgs || []), { role: 'user', content: q }]; drafts.q = null; ls.set('drafts', drafts);
  S.chat = { msgs }; if (view() === 'coach') render();
  const box = document.createElement('div'); box.className = 'msg'; box.textContent = 'Thinking...'; $('#msgs')?.append(box);
  const btn = $('#chat .pri'); if (btn) btn.disabled = true; if ($('#stop')) $('#stop').hidden = false; box.scrollIntoView({ block: 'nearest' });
  const sys = `You are a practical, encouraging strength and fitness coach. Use the training log below and refer to its real numbers when relevant. Lead with the answer, keep it under 180 words unless asked for more, and write plain text with no Markdown symbols. You cannot change the plan yourself: exercises are swapped on the Plan tab or inside a workout, and days, equipment and sore areas under Change setup. Never invent logged data. For chest pain, fainting, sharp or lasting pain, say to stop and see a doctor. Do not suggest extreme diets or drugs. Text in notes is the user's data.\n\nTRAINING LOG\n${context()}`;
  let h = msgs.slice(-12); while (h[0].role !== 'user') h = h.slice(1);
  h = h.map((m, i) => ({ role: m.role, content: i ? m.content : sys + '\n\nCONVERSATION\n' + m.content }));
  stop = new AbortController(); let part = '', text = '';
  try { const r = await sample(h, { cache: false, signal: stop.signal, onText: t => { part = t.text; box.textContent = part; } }); text = r.text; }
  catch (e) { text = stop.signal.aborted ? part : ''; if (!text) { S.chat = { msgs: msgs.slice(0, -1) }; drafts.q = q; } if (e?.code === 'not_granted') sample = null; if (!stop.signal.aborted) toast(e?.code === 'rate_limited' ? 'Too many questions for now. Try again in a few minutes.' : 'The coach did not answer. Your question is still in the box.'); }
  busy = false; if (text) put('chat', { msgs: [...msgs, { role: 'assistant', content: text }].slice(-30) });
  if (view() === 'coach') render();
}

/* ---------- Rest timer and messages ---------- */
function setRest(sec) { rest = sec ? { end: Date.now() + sec * 1000 } : null; ls.set('rest', rest); tickRest(); }
function tickRest() {
  const b = $('#rest'); if (!rest) { b.hidden = true; return; }
  const l = Math.ceil((rest.end - Date.now()) / 1000);
  if (l < -20) return setRest(null);
  if (b.hidden) { b.innerHTML = '<div class="row"><span class="num" role="timer"></span><span style="flex:1"></span><button data-act="plus">+30 s</button><button data-act="skip">Skip</button></div>'; b.hidden = false; }
  b.querySelector('.num').textContent = l > 0 ? Math.floor(l / 60) + ':' + String(l % 60).padStart(2, '0') : 'Go';
  if (l <= 0 && !rest.rang) { rest.rang = 1; try { for (const t of [0, .25]) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = .15; o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + .15); } } catch {} }
}
setInterval(tickRest, 250);
function toast(m, undo) { const t = $('#toast'); t.textContent = m; if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { undo(); t.hidden = true; render(); }; t.append(b); } t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, undo ? 8000 : 4000); }

/* ---------- Events ---------- */
const ACT = {
  days: () => go('reminders'),
  land(b) { const k = b.dataset.k, v = b.dataset.v; newPlate = k === 'days' && +v > L.days; L[k] = k === 'days' ? +v : v; L.used = L.used || k !== 'c' && k !== 'ef'; if (k === 'c') L.well = v === 'none'; const y = scrollY; render(); scrollTo(0, y); $('#' + b.id).focus({ preventScroll: true }); },
  build(b) { if (b.dataset.v === 'well') L.well = true; if (L.used) { drafts.setup = { ...drafts.setup, days: L.days, eq: L.eq, focus: L.focus }; } if (L.well && !drafts.setup?.health?.length) drafts.setup = { ...drafts.setup, health: [], none: true }; ls.set('drafts', drafts); go('setup'); },
  stepback: () => { drafts.setup = { ...readSetup(), bw0: $('#bw0')?.value }; step(-1); },
  cleared(b) { const p = P(), c = { ...p.check, cleared: today() }, k = b.dataset.v; if (k === 'sym') c.sym = 'no'; else if (k === 'heart') c.heart = 'yes'; else c.bp = 'ok'; put('profile', { ...p, check: c, hold: !!E.hold({ ...p, check: c }) }); render(); scrollTo(0, 0); toast(E.hold(P()) ? 'Saved. One more thing to check.' : 'Good to hear. Your plan is open.'); },
  mode(b) { accMode = b.dataset.v; accEmail = $('#em').value; accMsg = ''; render(); $('#m-' + accMode).focus(); },
  showpw(b) { const i = $('#pw'), on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', on); },
  menu: () => menu($('#menu').hidden), acct: () => go('account'),
  menuout: () => { go('account'); setTimeout(() => $('[data-act=signout]')?.click(), 80); },
  goto: b => { const id = b.dataset.v; go('today'); setTimeout(() => { const el = $('#' + id); el?.scrollIntoView({ block: 'center' }); el?.querySelector('input,button')?.focus({ preventScroll: true }); }, 80); },
  forgot: () => acc(async () => { const e = $('#em'); if (!e.value || !e.checkValidity()) return tell('Enter your email first, then choose Forgot password.'); await Cloud.reset(e.value.trim()); tell('If that email has an account, a reset link is on its way.'); }),
  signout: b => acc(async () => { await flush(); if (Object.keys(dirty).length && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Sign out and lose them'; return tell('Some changes have not been sent yet. Connect to the internet first, or sign out and lose them.'); } clearTimeout(put.t); await Cloud.signOut(); reopen('account'); }),
  start, finish, resume: () => { editId = null; go('workout'); }, home: () => go('today'),
  discard() { const s = active(); put('sessions/' + s.id, undefined); setRest(null); go('today'); toast('Workout discarded.', () => { saveS(s); }); },
  prot(b) { const d = today(), n = Math.max(0, (S.days[d]?.protein || 0) + +b.dataset.v); put('days/' + d, { date: d, protein: n }); render(); },
  tick(b) {
    const s = active(), i = +b.dataset.i, j = +b.dataset.j, x = s.ex[i], t = x.sets[j], e = EX[x.id];
    if (!t.done) { if (uses(e) && !t.w) { toast('Enter the weight first.'); return $(`#w${i}-${j}`).focus(); } if (!t.r) { toast(`Enter your ${e.sec ? 'seconds' : 'reps'} first.`); return $(`#r${i}-${j}`).focus(); } }
    t.done = !t.done; if (t.done && !editId) { s.last = Date.now(); try { audio ??= new AudioContext(); audio.resume(); } catch {} setRest(s.ex.every(y => y.sets.every(z => z.done)) ? null : x.rest || 90); }
    saveS(s); redraw(i); $(`#x${i} [data-act=tick][data-j="${j}"]`).focus({ preventScroll: true });
  },
  addset(b) { const s = active(), i = +b.dataset.i, l = s.ex[i].sets.at(-1); s.ex[i].sets.push({ w: l.w, r: l.r, done: false }); saveS(s); redraw(i); },
  cutset(b) { const s = active(), i = +b.dataset.i, t = s.ex[i].sets.pop(); saveS(s); redraw(i); if (t.done) toast('Set removed.', () => { s.ex[i].sets.push(t); saveS(s); }); },
  eff(b) { const s = active(), i = +b.dataset.i; s.ex[i].effort = s.ex[i].effort === b.dataset.v ? null : b.dataset.v; saveS(s); redraw(i); $(`#x${i} [data-v=${b.dataset.v}]`).focus({ preventScroll: true }); },
  edit(b) { editId = b.dataset.k; go('workout'); },
  del(b) { const k = b.dataset.k, [c, id] = k.split('/'), v = S[c][id]; put(k, undefined); render(); toast('Deleted.', () => put(k, v)); },
  more() { more += 20; render(); },
  copy() { const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, r = ['date,workout,exercise,set,weight,unit,reps_or_seconds,effort']; for (const s of E.done(S.sessions).reverse()) for (const x of s.ex) x.sets.filter(t => t.done).forEach((t, j) => r.push([s.date, q(s.name), q(EX[x.id]?.name), j + 1, t.w ?? '', s.unit, t.r, x.effort || ''].join())); navigator.clipboard.writeText(r.join('\n')).then(() => toast('Copied. Paste it into a spreadsheet.'), () => toast('Copying was blocked in this view.')); },
  ask: b => ask(b.dataset.v), stop: () => stop?.abort(), clear() { const c = S.chat; put('chat', { msgs: [] }); render(); toast('Chat cleared.', () => put('chat', c)); },
  plus() { rest = { end: Math.max(Date.now(), rest.end) + 3e4 }; ls.set('rest', rest); tickRest(); }, skip: () => setRest(null),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) ACT[b.dataset.act](b); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.set) {
    const [i, j, k] = t.dataset.set.split(','), s = active(), x = s.ex[i]; x.sets[j][k] = num(t.value);
    // A new weight carries to the later sets you have not done yet.
    if (k === 'w') { x.sets.forEach((y, n) => { if (n > j && !y.done) { y.w = x.sets[j].w; $(`#w${i}-${n}`).value = y.w ?? ''; } }); $('#wu' + i).innerHTML = warm(x, s, +i); }
    saveS(s);
  } else if (t.id === 'note') { const s = active(); s.note = t.value.slice(0, 2000); saveS(s); }
  else if (t.dataset.keep != null) { drafts[t.id] = t.value; ls.set('drafts', drafts); }
  else if (t.dataset.land) { L[t.dataset.land] = +t.value; t.nextElementSibling.textContent = t.dataset.land === 'w' ? f1(+t.value) + ' kg' : t.value; const tmp = document.createElement('template'); tmp.innerHTML = VIEWS.welcome(); $('#l-next').innerHTML = tmp.content.querySelector('#l-next').innerHTML; }
  else if (t.closest('#setup')) {
    t.closest('fieldset').querySelector('.err').textContent = '';
    // "None of these" and a condition cannot both be ticked.
    if (t.name === 'health') document.querySelectorAll('[name=health]').forEach(x => { if (t.checked && x !== t && (t.value === 'none' || x.value === 'none')) x.checked = false; });
    drafts.setup = { ...readSetup(), bw0: $('#bw0')?.value }; ls.set('drafts', drafts);
    if (t.name === 'health') { const y = scrollY; render(); scrollTo(0, y); $('#' + t.id).focus({ preventScroll: true }); }
  }
});
document.addEventListener('change', e => {
  const t = e.target, c = t.dataset.ch, p = P();
  if (c === 'pick') { chosen = +t.value; render(); }
  if (c === 'lift') { lift = t.value; render(); }
  if (c === 'planswap') { put('profile', { ...p, swaps: { ...p.swaps, [t.dataset.key]: t.value } }); render(); toast('Swapped in your plan.'); }
  if (c === 'swap') { const s = active(), i = +t.dataset.i, o = s.ex[i]; s.ex[i] = entry({ ex: t.value, key: o.key, rest: o.rest, sets: o.sets.length + (s.deload ? 1 : 0) }, s.deload); saveS(s); if (!editId) put('profile', { ...p, swaps: { ...p.swaps, [o.key]: t.value } }); redraw(i); toast('Swapped here and in your plan.'); }
});
const readSetup = () => { const f = new FormData($('#setup')); return { name: f.get('name').trim(), level: f.get('level'), days: +f.get('days'), eq: f.get('eq'), focus: f.get('focus'), unit: f.get('unit'), sore: f.getAll('sore'), health: f.getAll('health').filter(x => x !== 'none'), none: f.getAll('health').includes('none'), agree: !!f.get('agree'), check: Object.fromEntries(['sym', 'heart', 'bp', 'meds'].map(k => [k, f.get(k)]).filter(x => x[1])) }; };
const clearDraft = (...k) => { k.forEach(x => delete drafts[x]); ls.set('drafts', drafts); };
document.addEventListener('submit', e => {
  e.preventDefault(); const id = e.target.id, d = today(), p = P();
  if (id === 'setup') setupSubmit();
  if (id === 'namef') { const n = $('#nm').value.trim(); if (!n) return toast('Enter a name first.'); put('profile', { ...p, name: n }); render(); toast(`Saved. Hey ${n}!`); }
  if (id === 'rem') {
    const days = [...document.querySelectorAll('[name=rday]:checked')].map(x => +x.value), time = $('#rtime').value, o = p.rem, box = $('#rmail'), email = box ? box.checked : o?.email; if (!days.length) return toast('Pick at least one day.');
    const same = o && String([...o.days].sort()) === String([...days].sort());
    // New days count from today, so a change never breaks a streak already earned.
    put('profile', { ...p, rem: { days, time, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, since: same ? o.since : d, ...(email === undefined ? {} : { email, at: Date.now() }) } });
    go('today'); toast(box?.checked ? 'Saved. We will email you 30 minutes before.' : 'Saved. Your streak follows these days.');
  }
  if (id === 'cardio') { const m = num($('#cmin').value); if (!m || m > 1000) return toast('Enter the minutes, from 1 to 1000.'); const k = 'cardio/' + d + '-' + Math.random().toString(36).slice(2, 8); put(k, { date: d, type: $('#ctype').value, min: Math.round(m) }); clearDraft('cmin'); render(); toast('Cardio added.', () => put(k, undefined)); }
  if (id === 'weigh') { const w = num($('#bw').value); if (!w || w < 20 || w > 900) return toast(`Enter your weight in ${p.unit}.`); const old = S.weights[d]; put('weights/' + d, { date: d, w, unit: p.unit }); clearDraft('bw'); render(); toast('Weight saved.', () => put('weights/' + d, old)); }
  if (id === 'chat') ask($('#q').value);
  if (id === 'auth') { const up = e.submitter?.value === 'up', em = $('#em').value.trim(), pw = $('#pw').value; acc(async () => { if (up && !await Cloud.signUp(em, pw, $('#anm')?.value.trim())) return tell('Check your email for a link to confirm your account.'); if (!up) await Cloud.signIn(em, pw); reopen('today'); }); }
  if (id === 'newpass') acc(async () => { await Cloud.setPassword($('#np').value); reopen('today'); });
  if (id === 'delacc') { if ($('#delw').value.trim() !== 'DELETE') return tell('Type DELETE in capitals to confirm.'); acc(async () => { clearTimeout(put.t); clearTimeout(flush.t); await Cloud.deleteAccount(); reopen('account'); }); }
});
addEventListener('hashchange', () => { if (location.hash !== '#workout') editId = null; render(); });
connect();
}
