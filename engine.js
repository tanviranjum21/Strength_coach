// Training logic: exercise library, weekly split, and how each target is set. No page code here.
(function (root) {
  // pat: movement pattern. eq: g gym, d dumbbells, b bodyweight. inc: jump key. bar: loaded on a barbell.
  // x: joints it loads heavily (knee, back, shoulder). hard: skipped for newcomers when there is another option.
  const LIB = [
    ['bsq', 'Barbell back squat', 'squat', 'g', 6, 10, 'L', ['Quads', 'Glutes'], 'Brace before you descend, keep your whole foot planted, and stand up by pushing the floor away.', { bar: 1, x: 'knee back', hard: 1 }],
    ['legp', 'Leg press', 'squat', 'g', 8, 12, 'L', ['Quads', 'Glutes'], 'Lower until your hips are about to tuck, then press without locking your knees hard.', { x: 'knee' }],
    ['gsq', 'Goblet squat', 'squat', 'd', 8, 12, 'D', ['Quads', 'Glutes'], 'Hold one dumbbell at your chest and sit down between your knees with a tall torso.', { x: 'knee' }],
    ['tsq', 'Tempo squat', 'squat', 'b', 12, 20, '', ['Quads', 'Glutes'], 'Take three seconds down, pause for one, then stand.', { x: 'knee' }],
    ['boxsq', 'Squat to a high chair', 'squat', 'b', 10, 20, '', ['Quads', 'Glutes'], 'Sit back to the chair, touch lightly, and stand. Use a height that does not hurt.', {}],
    ['bench', 'Barbell bench press', 'hpush', 'g', 6, 10, 'U', ['Chest', 'Triceps', 'Shoulders'], 'Pull your shoulder blades together, touch mid-chest, and keep your wrists over your elbows.', { bar: 1, x: 'shoulder', hard: 1 }],
    ['cpress', 'Machine chest press', 'hpush', 'g', 8, 12, 'U', ['Chest', 'Triceps', 'Shoulders'], 'Set the handles level with mid-chest and keep your shoulders down against the pad.', {}],
    ['dbp', 'Dumbbell bench press', 'hpush', 'd', 8, 12, 'D', ['Chest', 'Triceps', 'Shoulders'], 'Lower to chest level with elbows at about 45 degrees, then press up and slightly in.', {}],
    ['idbp', 'Incline dumbbell press', 'hpush', 'd', 8, 12, 'D', ['Chest', 'Shoulders', 'Triceps'], 'Use a low incline, about 30 degrees, and keep your ribs down.', { x: 'shoulder' }],
    ['pushup', 'Push-up', 'hpush', 'b', 8, 20, '', ['Chest', 'Triceps', 'Shoulders'], 'Keep one straight line from head to heels. Raise your hands on a bench if you cannot reach 8.', {}],
    ['fpush', 'Feet-raised push-up', 'hpush', 'b', 8, 20, '', ['Chest', 'Shoulders', 'Triceps'], 'Put your feet on a chair and lower until your nose nearly touches the floor.', { x: 'shoulder', hard: 1 }],
    ['ohp', 'Standing overhead press', 'vpush', 'g', 6, 10, 'U', ['Shoulders', 'Triceps'], 'Squeeze your glutes, press close to your face, and finish with your head through.', { bar: 1, x: 'shoulder back', hard: 1 }],
    ['mohp', 'Machine shoulder press', 'vpush', 'g', 8, 12, 'U', ['Shoulders', 'Triceps'], 'Keep your back on the pad and stop when the handles reach ear height.', { x: 'shoulder' }],
    ['dohp', 'Seated dumbbell press', 'vpush', 'd', 8, 12, 'D', ['Shoulders', 'Triceps'], 'Start at ear height with your forearms vertical and press without arching.', { x: 'shoulder' }],
    ['ngp', 'Neutral-grip dumbbell floor press', 'vpush', 'd', 8, 12, 'D', ['Triceps', 'Chest'], 'Lie on the floor with palms facing in. The floor stops your elbows before your shoulders strain.', {}],
    ['pike', 'Pike push-up', 'vpush', 'b', 6, 15, '', ['Shoulders', 'Triceps'], 'Hips high, lower the top of your head toward the floor in front of your hands.', { x: 'shoulder' }],
    ['cgpu', 'Close-hands push-up', 'vpush', 'b', 6, 15, '', ['Triceps', 'Chest'], 'Hands under your shoulders and elbows close to your ribs.', {}],
    ['crow', 'Seated cable row', 'hpull', 'g', 8, 12, 'U', ['Back', 'Biceps'], 'Pull to your lower ribs, pause for a second, and do not swing your torso.', {}],
    ['csrow', 'Chest-supported row', 'hpull', 'g', 8, 12, 'U', ['Back', 'Biceps'], 'Keep your chest on the pad and drive your elbows back, not up.', {}],
    ['drow', 'One-arm dumbbell row', 'hpull', 'd', 8, 12, 'D', ['Back', 'Biceps'], 'Support one hand on a bench and pull the dumbbell to your hip. Reps are per side.', {}],
    ['irow', 'Inverted row', 'hpull', 'b', 6, 15, '', ['Back', 'Biceps'], 'Use a low fixed bar or a very sturdy table. Keep your body straight and pull your chest to the edge.', {}],
    ['swim', 'Prone Y-T raise', 'hpull', 'b', 10, 20, '', ['Back', 'Shoulders'], 'Lie face down and lift your arms in a Y, then a T, with thumbs up. One Y and one T is a rep.', {}],
    ['latp', 'Lat pulldown', 'vpull', 'g', 8, 12, 'U', ['Back', 'Biceps'], 'Pull to your upper chest and let your shoulders rise fully at the top.', {}],
    ['pullup', 'Pull-up', 'vpull', 'g', 5, 12, '', ['Back', 'Biceps'], 'Start from a full hang and bring your chin over the bar without kicking.', { bw: 1, hard: 1, x: 'shoulder' }],
    ['dpo', 'Dumbbell pullover', 'vpull', 'd', 10, 15, 'D', ['Back', 'Chest'], 'Lie on a bench, keep a soft elbow, and lower behind your head until you feel your lats stretch.', { x: 'shoulder' }],
    ['d2row', 'Two-arm dumbbell row', 'vpull', 'd', 8, 12, 'D', ['Back', 'Biceps'], 'Hinge to about 45 degrees with a flat back and row to your hips.', { x: 'back' }],
    ['bpullup', 'Pull-up or slow lowering', 'vpull', 'b', 4, 12, '', ['Back', 'Biceps'], 'Needs a bar. If you cannot pull up yet, jump to the top and lower for five seconds.', { x: 'shoulder' }],
    ['revsnow', 'Reverse snow angel', 'vpull', 'b', 10, 20, '', ['Back', 'Shoulders'], 'Lie face down, hover your arms, and sweep from your hips to overhead and back.', {}],
    ['rdl', 'Romanian deadlift', 'hinge', 'g', 6, 10, 'L', ['Hamstrings', 'Glutes', 'Back'], 'Push your hips back with the bar on your thighs. Stop when your hamstrings are fully stretched.', { bar: 1, x: 'back' }],
    ['hthr', 'Barbell hip thrust', 'hinge', 'g', 8, 12, 'L', ['Glutes', 'Hamstrings'], 'Upper back on a bench, chin tucked, and finish with your hips level. Pad the bar.', { bar: 1 }],
    ['drdl', 'Dumbbell Romanian deadlift', 'hinge', 'd', 8, 12, 'D', ['Hamstrings', 'Glutes', 'Back'], 'Slide the dumbbells down your thighs as your hips move back. Keep your back flat.', { x: 'back' }],
    ['dbridge', 'Weighted glute bridge', 'hinge', 'd', 10, 15, 'D', ['Glutes', 'Hamstrings'], 'Rest a dumbbell across your hips, squeeze at the top for one second.', {}],
    ['slb', 'Single-leg glute bridge', 'hinge', 'b', 8, 20, '', ['Glutes', 'Hamstrings'], 'Drive through your heel and keep your hips level. Reps are per side.', {}],
    ['bss', 'Bulgarian split squat', 'lunge', 'd', 8, 12, 'D', ['Quads', 'Glutes'], 'Back foot on a bench and most of your weight on the front heel. Reps are per side.', { x: 'knee', hard: 1 }],
    ['rlunge', 'Dumbbell reverse lunge', 'lunge', 'd', 8, 12, 'D', ['Quads', 'Glutes'], 'Step back, lower straight down, and push through the front foot. Reps are per side.', { x: 'knee' }],
    ['sldl', 'Single-leg dumbbell deadlift', 'lunge', 'd', 8, 12, 'D', ['Hamstrings', 'Glutes'], 'Hold a wall with your free hand and hinge on one leg. Reps are per side.', { x: 'back' }],
    ['blunge', 'Reverse lunge', 'lunge', 'b', 8, 20, '', ['Quads', 'Glutes'], 'Step back far enough that both knees bend to about 90 degrees. Reps are per side.', { x: 'knee' }],
    ['sidel', 'Side-lying leg raise', 'lunge', 'b', 12, 25, '', ['Glutes'], 'Keep your toes forward and lift from the side of your hip. Reps are per side.', {}],
    ['lcurl', 'Machine leg curl', 'ham', 'g', 10, 15, 'U', ['Hamstrings'], 'Curl fully and take three seconds to return.', {}],
    ['dlcurl', 'Dumbbell leg curl', 'ham', 'd', 10, 15, 'D', ['Hamstrings'], 'Lie face down, hold a light dumbbell between your feet, and curl slowly.', {}],
    ['slcurl', 'Sliding leg curl', 'ham', 'b', 6, 15, '', ['Hamstrings', 'Glutes'], 'Lie on your back with heels on a towel, hips up, and slide your feet out and in.', {}],
    ['latr', 'Dumbbell side raise', 'side', 'd', 12, 20, 'D', ['Shoulders'], 'Lead with your elbows, stop at shoulder height, and lower slowly.', {}],
    ['plank2', 'Plank shoulder tap', 'side', 'b', 12, 30, '', ['Shoulders', 'Core'], 'Wide feet, and tap each shoulder without letting your hips turn.', {}],
    ['fpull', 'Face pull', 'rear', 'g', 12, 20, 'U', ['Shoulders', 'Back'], 'Pull the rope toward your forehead and finish with your knuckles back.', {}],
    ['rfly', 'Dumbbell rear-delt fly', 'rear', 'd', 12, 20, 'D', ['Shoulders', 'Back'], 'Hinge over, keep a soft elbow, and open your arms wide.', {}],
    ['wallsl', 'Prone T raise', 'rear', 'b', 12, 20, '', ['Shoulders', 'Back'], 'Lie face down and lift straight arms out to the side with thumbs up.', {}],
    ['curl', 'Dumbbell curl', 'bi', 'd', 10, 15, 'D', ['Biceps'], 'Keep your elbows at your sides and lower for two seconds.', {}],
    ['ham', 'Hammer curl', 'bi', 'd', 10, 15, 'D', ['Biceps'], 'Palms face each other the whole way.', {}],
    ['tcurl', 'Towel curl', 'bi', 'b', 8, 15, '', ['Biceps'], 'Loop a towel under one foot, curl against your own leg, and resist on the way down.', {}],
    ['pdown', 'Cable pushdown', 'tri', 'g', 10, 15, 'U', ['Triceps'], 'Pin your elbows to your ribs and straighten fully.', {}],
    ['otri', 'Overhead cable extension', 'tri', 'g', 10, 15, 'U', ['Triceps'], 'Keep your elbows by your ears and feel the stretch at the bottom.', { x: 'shoulder' }],
    ['dtri', 'Lying dumbbell extension', 'tri', 'd', 10, 15, 'D', ['Triceps'], 'Lower the dumbbells beside your ears and move only your forearms.', {}],
    ['dkick', 'Dumbbell kickback', 'tri', 'd', 12, 20, 'D', ['Triceps'], 'Hinge over, hold your upper arm level, and straighten fully.', {}],
    ['kpu', 'Kneeling close push-up', 'tri', 'b', 8, 20, '', ['Triceps', 'Chest'], 'Knees down, hands narrow, elbows close.', {}],
    ['calf', 'Standing calf raise', 'calf', 'g', 10, 15, 'L', ['Calves'], 'Pause for a second in the stretch and again at the top.', {}],
    ['dcalf', 'Dumbbell calf raise', 'calf', 'd', 12, 20, 'D', ['Calves'], 'Stand on a step and use the full range.', {}],
    ['bcalf', 'Single-leg calf raise', 'calf', 'b', 10, 25, '', ['Calves'], 'Stand on a step and hold a wall. Reps are per side.', {}],
    ['cabc', 'Cable crunch', 'core', 'g', 10, 15, 'U', ['Core'], 'Curl your ribs toward your hips. Your hips stay still.', { x: 'back' }],
    ['plank', 'Plank', 'core', 'b', 30, 60, '', ['Core'], 'Squeeze your glutes and pull your elbows toward your toes.', { sec: 1 }],
    ['dbug', 'Dead bug', 'core', 'b', 8, 15, '', ['Core'], 'Press your lower back into the floor as the opposite arm and leg reach away. Reps are per side.', {}],
    ['splank', 'Side plank', 'core', 'b', 20, 45, '', ['Core'], 'Keep your body in one line. Hold each side for the full time.', { sec: 1 }],
  ].map(([id, name, pat, eq, lo, hi, inc, mus, cue, o]) => ({ id, name, pat, eq, lo, hi, inc, mus, cue, ...o }));
  const EX = Object.fromEntries(LIB.map(e => [e.id, e]));
  const BIG = ['squat', 'hpush', 'vpush', 'hpull', 'vpull', 'hinge', 'lunge'];
  const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core'];

  const SPLIT = {
    2: [['Full body A', 'squat hpush hpull ham bi core'], ['Full body B', 'hinge vpush vpull lunge tri calf']],
    3: [['Full body A', 'squat hpush hpull side core'], ['Full body B', 'hinge vpush vpull lunge bi'], ['Full body C', 'squat hpush hpull ham tri calf']],
    4: [['Upper A', 'hpush hpull vpush vpull bi tri'], ['Lower A', 'squat hinge lunge calf core'], ['Upper B', 'vpull hpush hpull side tri bi'], ['Lower B', 'hinge squat ham calf core']],
    5: [['Upper', 'hpush hpull vpush vpull side'], ['Lower', 'squat hinge ham calf core'], ['Push', 'hpush vpush side tri'], ['Pull', 'vpull hpull rear bi'], ['Legs', 'squat hinge lunge ham core']],
  };

  // Health. High blood pressure and heart disease get lighter loads, more reps, and no long holds, head-down or all-out moves.
  const has = (p, ...c) => (p.health || []).some(h => c.includes(h)), gentle = p => has(p, 'bp', 'heart');
  const STRAIN = ['pike', 'plank', 'splank', 'bpullup'];
  const allowed = (e, p) => !gentle(p) || !(e.hard || STRAIN.includes(e.id));
  const fit = (e, p) => gentle(p) && !e.sec ? { ...e, lo: Math.max(10, e.lo), hi: Math.max(15, e.hi) } : e;
  // Why lifting must wait for a doctor, or null. The stricter published blood pressure limit is used: 160/100.
  function hold(p) {
    const c = p.check || {};
    if (c.sym === 'yes') return 'sym';
    if (has(p, 'heart') && c.heart !== 'yes') return 'heart';
    if (has(p, 'bp') && c.bp !== 'ok') return c.bp === 'high' ? 'bphigh' : 'bp';
    return null;
  }

  function options(pat, p) {
    const own = { g: 'gdb', d: 'db', b: 'b' }[p.eq], sore = p.sore || [];
    const all = LIB.filter(e => e.pat === pat && own.includes(e.eq) && allowed(e, p));
    let l = all.filter(e => !sore.some(s => (e.x || '').includes(s)));
    if (!l.length) l = all;
    if (p.level === 'new') { const soft = l.filter(e => !e.hard); if (soft.length) l = soft; }
    // Preferred equipment first; the first two choices rotate through the week.
    return l.sort((a, b) => own.indexOf(a.eq) - own.indexOf(b.eq));
  }
  // Every exercise a slot may be swapped to, including harder ones.
  const swapsFor = (pat, p) => LIB.filter(e => e.pat === pat && ({ g: 'gdb', d: 'db', b: 'b' })[p.eq].includes(e.eq) && allowed(e, p));

  function week(p) {
    const seen = {};
    return SPLIT[p.days].map(([name, slots], d) => ({
      name,
      slots: slots.split(' ').map(pat => {
        const n = seen[pat] = (seen[pat] ?? -1) + 1, o = options(pat, p), key = d + ':' + pat;
        const pool = o.filter(e => e.eq === o[0].eq).concat(o.filter(e => e.eq !== o[0].eq)).slice(0, 2);
        const big = BIG.includes(pat);
        const sw = EX[(p.swaps || {})[key]];
        return { key, pat, ex: sw && sw.pat === pat && allowed(sw, p) ? sw.id : pool[n % pool.length].id, sets: gentle(p) ? (big && p.level === 'exp' ? 3 : 2) : big ? (p.level === 'exp' ? 4 : 3) : (p.level === 'new' || !['muscle', 'both'].includes(p.focus) ? 2 : 3), rest: (big ? 120 : 75) + (gentle(p) ? 30 : 0) };
      }),
    }));
  }

  const conv = (w, from, to) => w == null || from === to ? w : from === 'kg' ? Math.round(w * 2.20462 * 2) / 2 : Math.round(w / 2.20462 * 2) / 2;
  const jump = (e, u) => u === 'kg' ? ({ L: 5, U: 2.5, D: 2 })[e.inc] : ({ L: 10, U: 5, D: 5 })[e.inc];
  const round = (w, e, u) => { const j = u === 'kg' ? (e.inc === 'D' ? 1 : 2.5) : (e.inc === 'D' ? 2.5 : 5); return Math.max(j, Math.round(w / j) * j); };
  const e1rm = (w, r) => r <= 1 ? w : w * (1 + Math.min(r, 15) / 30);

  // Newest first: each finished time this exercise was trained, with only the sets that were ticked.
  function past(sessions, id, unit, { easy = true } = {}) {
    return Object.values(sessions).filter(s => s.status === 'done' && (easy || !s.deload)).sort((a, b) => b.start - a.start).flatMap(s => s.ex.filter(x => x.id === id).map(x => ({
      date: s.date, start: s.start, sid: s.id, effort: x.effort,
      sets: x.sets.filter(t => t.done && t.r > 0).map(t => ({ w: conv(t.w, s.unit, unit), r: t.r })),
    }))).filter(h => h.sets.length);
  }
  const best = (h, e) => Math.max(...h.sets.map(t => e.inc && t.w ? e1rm(t.w, t.r) : t.r));

  function target(p, sessions, slot, deload, now = Date.now()) {
    const e = fit(EX[slot.ex], p), u = p.unit, h = past(sessions, e.id, u, { easy: false }), unitR = e.sec ? 'seconds' : 'reps';
    const out = { sets: slot.sets, r: e.lo, w: null, why: '' }, last = h[0];
    if (!last) {
      out.why = e.inc ? `First time. Pick a weight you could lift ${e.lo + (gentle(p) ? 5 : 3)} times and stop at ${e.lo}.` : `First time. Do ${e.lo} to ${e.hi} ${unitR} and stop with a little left.`;
      if (deload) out.sets = Math.max(1, out.sets - 1);
      return out;
    }
    const top = e.inc ? Math.max(...last.sets.map(t => t.w || 0)) : null;
    const work = e.inc ? last.sets.filter(t => (t.w || 0) === top) : last.sets;
    const min = Math.min(...work.map(t => t.r)), did = work.map(t => t.r).join(', ');
    const was = e.inc ? `Last time ${top} ${u} for ${did}.` : `Last time ${did} ${unitR}.`;
    out.w = top; out.r = Math.max(e.lo, min);
    if (deload) {
      out.sets = Math.max(1, out.sets - 1);
      if (e.inc) out.w = round(top * .9, e, u);
      out.r = e.lo; out.why = 'Lighter week. Move well and leave feeling fresh.'; return out;
    }
    if (now - last.start > 21 * 864e5) {
      if (e.inc) out.w = round(top * .9, e, u);
      out.r = e.lo; out.why = `${was} That was over three weeks ago, so ease back in.`; return out;
    }
    if (e.inc) {
      const j = jump(e, u);
      if (min >= e.hi && work.length >= Math.min(slot.sets, 2)) {
        if (last.effort === 'hard') { out.r = e.hi; out.why = `${was} It felt very hard, so own this weight once more before adding.`; }
        else { const k = last.effort === 'easy' && e.inc === 'L' && !gentle(p) ? 2 : 1; out.w = top + j * k; out.r = e.lo; out.why = `${was} You hit the top of the range, so add ${j * k} ${u}.`; }
      } else if (min < e.lo) {
        const prev = h[1], pt = prev && Math.max(...prev.sets.map(t => t.w || 0));
        const failed = prev && pt === top && Math.min(...prev.sets.filter(t => (t.w || 0) === pt).map(t => t.r)) < e.lo;
        if (failed) { out.w = Math.min(round(top * .9, e, u), top); out.why = `${was} Two sessions below ${e.lo} reps, so drop 10% and build back.`; }
        else out.why = `${was} Same weight, and aim for ${e.lo} on every set.`;
      } else {
        out.r = last.effort === 'hard' ? min : Math.min(e.hi, min + (last.effort === 'easy' ? 2 : 1));
        out.why = last.effort === 'hard' ? `${was} It felt very hard, so match it with cleaner reps.` : `${was} Same weight, aim for ${out.r} on every set.`;
      }
    } else {
      const s = e.sec ? 5 : 1;
      out.r = last.effort === 'hard' ? Math.max(min, 1) : min + s;
      if (min >= e.hi) { out.r = min; out.why = `${was} You have outgrown this one. Swap to a harder version, or take three seconds to lower each rep.`; }
      else out.why = last.effort === 'hard' ? `${was} It felt very hard, so match it.` : `${was} Aim for ${out.r}.`;
    }
    return out;
  }

  const ymd = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return ymd(d); };
  const monday = s => addDays(s, -((day(s).getDay() + 6) % 7));
  const done = sessions => Object.values(sessions).filter(s => s.status === 'done').sort((a, b) => b.start - a.start);

  // A lighter week follows five training weeks without one. Newcomers do not need it.
  function isDeload(p, sessions, today = ymd()) {
    if (p.level === 'new') return false;
    const wk = monday(today), list = done(sessions);
    if (list.some(s => s.deload && monday(s.date) === wk)) return true;
    if (list.some(s => monday(s.date) === wk)) return false;
    for (let i = 1; i <= 5; i++) { const w = addDays(wk, -7 * i), l = list.filter(s => monday(s.date) === w); if (l.length < Math.min(2, p.days) || l.some(s => s.deload)) return false; }
    return true;
  }
  function nextDay(p, sessions) { const l = done(sessions).find(s => s.days === p.days); return l ? (l.day + 1) % p.days : 0; }

  // Each training day adds one. Rest days are safe, and a chosen day may be done one day late.
  // Before any days were chosen, a gap of a week ends it. reminders.sql repeats this rule: change both.
  function streak(sessions, rem, today = ymd()) {
    const on = new Set(done(sessions).map(s => s.date)), days = rem?.days || [], since = rem?.since; let n = 0, d = today, anchor = today;
    const late = addDays(today, -2);
    for (let i = 0; i <= 3000; i++) {
      if (on.has(d)) { n++; anchor = d; }
      if (days.length && d >= since) { if (days.includes(day(d).getDay()) && d <= late && !on.has(d) && !on.has(addDays(d, 1))) return n; if (since < anchor) anchor = since; }
      else if (!on.has(d) && Math.round((day(anchor) - day(d)) / 864e5) >= 7) return n;
      d = addDays(d, -1);
    }
    return n;
  }
  function weekSets(sessions, today = ymd()) {
    const from = addDays(today, -6), m = Object.fromEntries(MUSCLES.map(k => [k, 0]));
    for (const s of done(sessions)) if (s.date >= from && s.date <= today) for (const x of s.ex) { const n = x.sets.filter(t => t.done && t.r > 0).length; (EX[x.id]?.mus || []).forEach((k, i) => m[k] += i ? n / 2 : n); }
    return m;
  }
  function plannedSets(p) { const m = Object.fromEntries(MUSCLES.map(k => [k, 0])); for (const d of week(p)) for (const s of d.slots) EX[s.ex].mus.forEach((k, i) => m[k] += i ? s.sets / 2 : s.sets); return m; }

  function records(sessions, s) {
    const out = [];
    for (const x of s.ex) {
      const e = EX[x.id], h = past(sessions, x.id, s.unit), me = h.find(a => a.sid === s.id), old = h.filter(a => a.start < s.start);
      if (!e || !me || !old.length) continue;
      const b = best(me, e), o = Math.max(...old.map(a => best(a, e)));
      if (b > o + .01) out.push({ id: x.id, now: b, was: o });
    }
    return out;
  }
  function plates(w, u) {
    const bar = u === 'kg' ? 20 : 45; let left = (w - bar) / 2; if (left < 0) return null;
    const out = []; for (const p of u === 'kg' ? [25, 20, 15, 10, 5, 2.5, 1.25] : [45, 35, 25, 10, 5, 2.5]) while (left >= p - 1e-9) { out.push(p); left -= p; }
    return { bar, out, off: left > .01 };
  }
  function warmup(w, e, u) { return [[.5, 8], [.7, 5], [.85, 2]].map(([k, r]) => [Math.max(e.bar ? (u === 'kg' ? 20 : 45) : 0, round(w * k, e, u)), r]).filter(([x], i, a) => x < w && (!i || x > a[i - 1][0])); }
  // Weekly minutes. Newcomers with a condition, or aiming for fat loss or health, start at 60 and add 20 a week.
  function cardioGoal(p, today = ymd()) {
    const full = Math.max({ muscle: 75, both: 120, fit: 150, fat: 200, health: 150 }[p.focus] || 120, (p.health || []).length ? 150 : 0);
    if (p.level !== 'new' || !/^\d{4}-/.test(p.since || '') || !((p.health || []).length || p.focus === 'fat' || p.focus === 'health')) return full;
    return Math.min(full, 60 + 20 * Math.max(0, Math.round((day(monday(today)) - day(monday(p.since))) / 6048e5)));
  }
  function cardioPlan(p, today) { const g = cardioGoal(p, today), n = g <= 80 ? 3 : g <= 120 ? 4 : 5; return { goal: g, n, each: Math.ceil(g / n / 5) * 5 }; }
  // Grams of protein per kg. Lower where kidney trouble is more common.
  const proteinPer = p => has(p, 't2', 'bp', 'heart') ? 1.2 : 1.6;
  const setGoal = p => gentle(p) ? 4 : ({ new: 6, some: 8, exp: 10 })[p.level];

  const api = { LIB, EX, MUSCLES, swapsFor, week, target, past, best, conv, jump, ymd, day, addDays, monday, done, isDeload, nextDay, streak, weekSets, plannedSets, records, plates, warmup, has, gentle, fit, hold, cardioPlan, proteinPer, cardioGoal, setGoal, e1rm };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
