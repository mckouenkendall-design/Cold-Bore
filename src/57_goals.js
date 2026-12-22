// ---------------------------------------------------------------------------
// What to do next, and what it earns. One slim strip on the contracts screen: the one goal that
// matters now, today's contract, and Overwatch. Tapping the goal opens the whole ladder.
//
// While there is story left the goal is the chapter you are in. After that it is whatever is
// closest: a chapter in gold (three stars on every contract in it), the next step of mastery for a
// rifle, or a hard target. Goals pay once each; Save.data.goals keeps which have been paid.
//
//   CB.Goals.list()    every goal still open: { id, k, name, how, have, need, frac, cr, xp, cache, payText, go }
//   CB.Goals.next()    the one for the strip
//   CB.Goals.over()    the next Overwatch goal (its results page shows it)
//   CB.Goals.sweep(q)  pays what has been reached, says so (unless q), and returns it
// ---------------------------------------------------------------------------
const Goals = CB.Goals = {};
const GOLD_PAY = [null, 1500, 2500, 4000, 5500, 7500, 10000]; // credits for a chapter in gold, plus a sealed cache
const GOAL_OVER = [ // jobs in one run
  { need: 5, cr: 500 }, { need: 10, cr: 1500, cache: 'field' }, { need: 15, cr: 2500, cache: 'sealed' }, { need: 20, cr: 4000, cache: 'sealed' }, { need: 25, cr: 6000, tint: 'signal' }, { need: 35, cr: 10000, cache: 'vault' }];
const GOAL_STREAK = [{ need: 3, cr: 1000 }, { need: 7, cr: 3000 }, { need: 30, cr: 12000, cache: 'vault' }]; // daily contracts in a row
const goalPay = (g) => { g.payText = [g.cr ? fmtCr(g.cr) + ' cr' : '', g.xp ? fmtCr(g.xp) + ' xp' : '', g.cache ? CACHE_NAME[g.cache].toLowerCase() : '', g.tint ? 'the ' + COS_TINT_BY_ID[g.tint].name + ' scope colour' : '', g.skin ? 'the ' + g.skin + ' skin' : ''].filter(Boolean).join(', '); g.frac = clamp(g.have / g.need, 0, 1); return g; };
const goalSaved = () => { const d = Save.data; if (!d.goals) d.goals = {}; return d.goals; };

// Everything that pays from here, reached or not.
Goals.own = function () {
  const d = Save.data, out = [], O = CB.Overwatch.rec(), S = CB.Overwatch.dailyRec();
  CHAPTERS.forEach((c) => {
    const L = MISSIONS.filter((m) => m.ch === c.n), st = L.reduce((s, m) => s + ((d.missions[m.id] || {}).stars || 0), 0), first = L.find((m) => ((d.missions[m.id] || {}).stars || 0) < 3);
    out.push({ id: 'gold' + c.n, k: 'gold', name: c.title + ' in gold', how: 'Three stars on every contract', have: st, need: L.length * 3, unit: ' stars', cr: GOLD_PAY[c.n], cache: 'sealed', open: Progress.chapterOpen(c.n), go: { k: 'mission', id: first && first.id, ch: c.n } });
  });
  GOAL_OVER.forEach((g) => out.push(Object.assign({ id: 'over' + g.need, k: 'over', name: g.need + ' jobs in one Overwatch run', how: 'Three mistakes and the run is over', have: O.jobs || 0, unit: ' jobs', open: CB.Overwatch.open(), go: { k: 'over' } }, g)));
  GOAL_STREAK.forEach((g) => out.push(Object.assign({ id: 'daily' + g.need, k: 'daily', name: 'Daily contract, ' + g.need + ' days in a row', how: 'The same six jobs for everyone, new at midnight', have: S.best || 0, unit: ' days', open: CB.Overwatch.open(), go: { k: 'daily' } }, g)));
  out.forEach(goalPay); return out;
};
// Mastery: the next skin for a rifle, and the hard targets the medals already pay for.
Goals.others = function () {
  const d = Save.data, out = [];
  Object.keys(d.guns).forEach((id) => {
    const g = GUN_BY_ID[id]; if (!g) return; const lv = CB.Mastery.level(id), T = MASTERY_TIER.find((t) => lv < t.lv); if (!T) return;
    const L = CB.Mastery.ladders(id).map((l) => { const s = l.steps.find((x) => !x.done); return s ? { f: l.have / s.need, t: l.k === 'long' ? 'a kill at ' + s.need + ' m' : s.need + ' ' + l.label.toLowerCase() + ' (' + l.have + ' so far)' } : null; }).filter(Boolean).sort((a, b) => b.f - a.f)[0];
    out.push(goalPay({ id: 'mast' + id, k: 'mastery', gun: id, name: g.name + ' to mastery ' + T.lv, how: L ? 'Closest step: ' + L.t : '', have: lv, need: T.lv, unit: ' steps', skin: T.name, open: true, go: { k: 'bench', id } }));
  });
  if (CB.Medals) CB.Medals.list().forEach((x) => { if (['head600', 'move400', 'dark500', 'k1500'].indexOf(x.M.id) >= 0 && x.need) out.push(goalPay({ id: 'med' + x.M.id, k: 'hard', name: x.M.text(1), how: 'Medal: ' + x.M.name, have: 0, need: 1, unit: '', cr: x.pay.cr, xp: x.pay.xp, cache: x.pay.cache, open: true, go: { k: 'medals' } })); });
  return out;
};
Goals.list = function () { const s = goalSaved(); return Goals.own().filter((g) => !s[g.id]).concat(Goals.others()); };
Goals.over = function () { const s = goalSaved(); return Goals.own().find((g) => g.k === 'over' && !s[g.id]) || null; };
// The chapter you are in, while there is one.
Goals.story = function () {
  const M = UI.nextContract(); if (!M) return null; const c = CHAPTER_BY_N[M.ch], L = MISSIONS.filter((m) => m.ch === M.ch), n = L.filter((m) => (Save.data.missions[m.id] || {}).done).length, paid = (Save.data.chDone || {})[M.ch];
  return goalPay({ id: 'ch' + M.ch, k: 'story', name: M.ch === 6 ? 'Finish the story' : 'Close ' + c.title, how: 'Next: ' + M.title, have: n, need: L.length, unit: '', cr: paid ? M.reward.cr : 600 * M.ch, cache: paid ? null : 'sealed', open: true, go: { k: 'mission', id: M.id, ch: M.ch } });
};
Goals.next = function () {
  const st = Goals.story(); if (st) return st;
  const L = Goals.list().filter((g) => g.open), rank = { gold: 0.25, over: 0.15, mastery: 0.1, daily: 0, hard: -0.5 }; // (closest first; a chapter in gold before the rest when it is near)
  L.forEach((g) => { g.w = g.frac + rank[g.k] + (g.gun === Save.data.equipped ? 0.1 : 0); }); L.sort((a, b) => b.w - a.w); return L[0] || null;
};
Goals.sweep = function (quiet) {
  const d = Save.data, s = goalSaved(), got = Goals.own().filter((g) => !s[g.id] && g.open && g.have >= g.need); if (!got.length) return got;
  got.forEach((g) => { s[g.id] = 1; if (g.tint) d.cos.tints[g.tint] = 1; d.credits += g.cr || 0; if (g.cache) d.caches.push(g.cache); });
  Save.write(); if (!quiet) got.slice(0, 3).forEach((g, i) => setTimeout(() => UI.toast(esc(g.name) + ': ' + esc(g.payText), 'good'), 250 + i * 900));
  return got;
};
// Go and do it.
Goals.go = function (g) {
  const w = g && g.go; if (!w) return; UI.closeOverlay();
  if (w.k === 'mission' && w.id) UI.brief(MISSION_BY_ID[w.id]); else if (w.k === 'over') UI.startOverwatch(); else if (w.k === 'daily') UI.startDaily(); else if (w.k === 'bench') UI.bench(w.id); else if (w.k === 'medals') { UI.tab = 'collection'; UI.colTab = 'medals'; UI.hub(); }
};

// ---- the strip ----
UI.goalStrip = function () {
  const g = Goals.next(), O = CB.Overwatch, on = O.open(), T = on ? O.daily() : null, R = O.rec();
  const goal = g ? `<button class="gs-g" data-a="goals"><span class="gs-n"><b>${g.have}</b>/${g.need}</span><span class="gs-t"><b>${esc(g.name)}</b><i>${esc(g.payText)}</i></span><span class="gs-bar"><i style="width:${Math.round(g.frac * 100)}%"></i></span></button>` : '<button class="gs-g" data-a="goals"><span class="gs-t"><b>Everything is done</b><i>Every goal is paid. Beat your best.</i></span></button>';
  return `<div class="gstrip">${goal}${on ? `<button class="gs-b ${T.done ? 'ok' : ''}" data-a="daily" data-snd="go"><b>Daily</b><i>${T.done ? 'Done, day ' + T.streak : fmtCr(T.cr) + ' cr' + (T.cache ? ' + cache' : '')}</i></button><button class="gs-b ow" data-a="overwatch" data-snd="go"><b>Overwatch</b><i>${R.best ? 'Best ' + fmtCr(R.best) : 'New'}</i></button>` : ''}</div>`;
};
UI.goalHandlers = { goals() { UI.goalSheet(); }, daily() { UI.startDaily(); }, overwatch() { UI.startOverwatch(); } };
// The whole ladder, from the strip.
UI.goalSheet = function () {
  const st = Goals.story(), L = Goals.list(), all = [], first = (k, n, f) => L.filter((g) => g.k === k && g.open && (!f || f(g))).slice(0, n);
  const mast = first('mastery', 99).sort((a, b) => (b.gun === Save.data.equipped) - (a.gun === Save.data.equipped) || b.frac - a.frac).slice(0, 3);
  const row = (g) => { all.push(g); return `<button class="gl" data-a="do" data-i="${all.length - 1}"><span class="gl-t"><b>${esc(g.name)}</b><i>${esc(g.how)}</i></span><span class="gl-p"><b>${esc(g.payText)}</b><i>${g.need > 1 ? g.have + ' of ' + g.need + g.unit : 'Not yet'}</i></span><span class="mbar"><i style="width:${Math.round(g.frac * 100)}%"></i></span></button>`; };
  const col = (h, G) => (G.length ? `<h4>${h}</h4>${G.map(row).join('')}` : '');
  const T = CB.Overwatch.open() ? CB.Overwatch.daily() : null;
  UI.overlay(`<div class="sheet tall goals"><div class="sh-head"><div class="sh-t"><h3>What to do next</h3></div><button class="x" data-a="close">${ICON.cross}</button></div>
    <div class="sh-body"><div class="gl-cols"><div>${st ? col('Now', [st]) : ''}${col('Chapters in gold', first('gold', 6))}</div><div>${col('Come back for', first('over', 1).concat(first('daily', 1)))}${col('Rifle mastery', mast)}${col('Hard targets', first('hard', 4))}</div></div>
    ${T ? `<p class="dim">The daily contract is the same for everyone and changes at midnight. Each day in a row pays more, and every seventh pays a sealed cache.</p>` : ''}</div></div>`, { close() { UI.closeOverlay(); }, do(ds) { Goals.go(all[+ds.i]); } });
};
