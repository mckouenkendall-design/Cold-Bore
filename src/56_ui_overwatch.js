// ---------------------------------------------------------------------------
// Overwatch and the daily contract, outside the run itself (55_overwatch.js): starting one, the
// job line and the score on the glass, what it pays, and the page at the end.
//
//   UI.startOverwatch(seed)     a new run (a random one if no seed is given)
//   UI.startDaily()             today's contract
//   CB.Overwatch.bank(run, res, gun)            pays an Overwatch run into the save
//   CB.Overwatch.bankDaily(day, score, won)     the same for the daily contract
//   CB.Overwatch.daily()        today: { day, seed, arena, done, streak, pay ... }
//
// Kept in the save: d.over { best, jobs, mult, runs, done } and
// d.dailyRun { day (the last one won), streak, best, score, tries, tday }.
// ---------------------------------------------------------------------------
const Overwatch = CB.Overwatch;
const OW_PAY = { job: 30, step: 6, cap: 24, xp: 9, better: 0.1 }; // credits for job n are job + step * n (n up to cap); a new best pays a tenth of what it beat the old one by
const DAILY_PAY = { cr: 1200, day: 200, xp: 160, days: 7 };         // the fee, more for each day of a streak up to the seventh, and a sealed cache on every seventh day
COS_TINTS.push({ id: 'signal', name: 'Signal', col: 'rgba(60,240,200,0.96)', sw: '#3cf0c8', how: 'Overwatch: 25 jobs in one run' }); COS_TINT_BY_ID.signal = COS_TINTS[COS_TINTS.length - 1];

Overwatch.rec = function () { const d = Save.data; if (!d.over) d.over = { best: 0, jobs: 0, mult: 1, runs: 0, done: 0 }; return d.over; };
Overwatch.open = function () { const d = Save.data; return !!d.tester || Object.keys(d.missions || {}).some((id) => d.missions[id].done); }; // after the first contract
// ---- the daily contract ----
// The day before a day, both as numbers like 20261231.
function dayBefore(day) { return dayKey(new Date(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100 - 1).getTime()); }
Overwatch.dailyRec = function () { const d = Save.data; if (!d.dailyRun) d.dailyRun = { day: 0, streak: 0, best: 0, score: 0, tries: 0, tday: 0 }; return d.dailyRun; };
Overwatch.daily = function (day) {
  day = day || dayKey(); const R = Overwatch.dailyRec(), F = Overwatch.dailyFor(day), done = R.day === day;
  const streak = done || R.day === dayBefore(day) ? R.streak : 0, next = done ? streak : streak + 1; // which day of the streak today is
  return Object.assign(F, { done, streak, next, cr: DAILY_PAY.cr + DAILY_PAY.day * (Math.min(DAILY_PAY.days, next) - 1), xp: DAILY_PAY.xp, cache: next % DAILY_PAY.days === 0 ? 'sealed' : null, toCache: (DAILY_PAY.days - (streak % DAILY_PAY.days)) % DAILY_PAY.days || DAILY_PAY.days, score: R.tday === day ? R.score : 0, tries: R.tday === day ? R.tries : 0 });
};
// The old daily (a finished contract paying double) is gone: this is the one daily contract now.
Progress.daily = function () { return null; };

// Pay credits, xp and caches into the save, and any rank passed on the way.
function owPayIn(cr, xp, caches) {
  const d = Save.data, r0 = Progress.rankNow().n; d.credits += cr; d.xp += xp; caches.forEach((c) => d.caches.push(c));
  const r1 = Progress.rankNow().n, ups = []; for (let n = r0 + 1; n <= r1; n++) { const w = n > (d.rankPaid || 1) ? Progress.payRank(n) : null; ups.push({ n, w }); const o = Progress.opensAt(n); if (o.guns.length || o.parts.length || o.scopes.length) d.newArmory = true; }
  return ups;
}
// Kills in here count for the rifle, its mastery and the medals, like any others (but no contract is won).
function owRecord(res, gun) {
  const d = Save.data, out = { cr: 0, xp: 0, caches: [], got: [] }, kills = (res.kills || []).filter((k) => k.how === 'shot' && k.role !== 'civ' && k.role !== 'vip'), heads = kills.filter((k) => k.part === 'head').length, far = kills.reduce((m, k) => Math.max(m, k.range || 0), 0);
  d.stats.shots += res.shots || 0; d.stats.kills += kills.length; d.stats.heads += heads; d.stats.longest = Math.max(d.stats.longest || 0, Math.round(far));
  if (gun && GUN_BY_ID[gun]) {
    const g = Progress.gunStats(gun); g.shots += res.shots || 0; g.kills += kills.length; g.heads += heads; g.longest = Math.max(g.longest, Math.round(far));
    CB.Mastery.check(gun).ups.forEach((u) => { out.xp += u.xp || 0; out.got.push(u.text.replace(/^[^:]*: /, 'Mastery: ')); });
  }
  medalCount(d, null, Object.assign({}, res, { win: false, kills }));
  return out;
}
function owMedals(out) { medalReach(Save.data).forEach((m) => { out.cr += m.cr || 0; out.xp += m.xp || 0; if (m.cache) out.caches.push(m.cache); out.got.push('Medal: ' + m.name + (m.tiers > 1 ? ', ' + MEDAL_TIER_NAME[m.tier].toLowerCase() : '')); }); }
Overwatch.bank = function (W, res, gun) {
  const R = Overwatch.rec(), out = owRecord(res, gun), was = R.best || 0; let fee = 0;
  for (let n = 1; n <= W.done; n++) fee += OW_PAY.job + OW_PAY.step * Math.min(n, OW_PAY.cap);
  const extra = was && W.score > was ? Math.round(((W.score - was) * OW_PAY.better) / 10) * 10 : 0;
  R.runs++; R.done += W.done; R.best = Math.max(was, W.score); R.jobs = Math.max(R.jobs || 0, W.done); R.mult = Math.max(R.mult || 1, W.maxMult || 1);
  out.fee = fee; out.extra = extra; out.xpJobs = OW_PAY.xp * W.done; out.was = was; out.best = W.score > was;
  out.cr += fee + extra; out.xp += out.xpJobs;
  owMedals(out); out.ups = owPayIn(out.cr, out.xp, out.caches); Save.write();
  return out;
};
Overwatch.bankDaily = function (day, score, won, plain, res, gun) {
  const T = Overwatch.daily(day), R = Overwatch.dailyRec(), out = res ? owRecord(res, gun) : { cr: 0, xp: 0, caches: [], got: [] };
  if (R.tday !== day) { R.tday = day; R.score = 0; R.tries = 0; } R.tries++; R.score = Math.max(R.score, score);
  out.first = won && !T.done; out.day = T; out.fee = 0;
  if (out.first) {
    R.streak = T.next; R.day = day; R.best = Math.max(R.best || 0, R.streak); const c = mstat(Save.data); c.daily = (c.daily || 0) + 1;
    out.fee = T.cr; out.cr += T.cr; out.xp += T.xp; if (T.cache) { out.caches.push(T.cache); }
  }
  owMedals(out); out.ups = owPayIn(out.cr, out.xp, out.caches); Save.write();
  return out;
};

// ---- starting ----
UI.startOverwatch = function (seed) { seed = seed === undefined || seed === null ? Math.floor(Math.random() * 1000000) : seed; MISSION_BY_ID.overwatch = owMission({ seed }); UI.launch('overwatch', {}); };
UI.startDaily = function () { const T = Overwatch.daily(); MISSION_BY_ID.overwatch = owMission({ seed: T.seed, daily: true, day: T.day }); UI.launch('overwatch', {}); };

// ---- on the glass ----
// The job stays along the top for as long as it lasts; the box on the right has the points, the
// multiplier, the mistakes left and the seconds left.
UI.owClock = function (sim) {
  const W = sim.ow, left = owLeft(sim); let pips = ''; for (let i = 0; i < OW_LIVES; i++) pips += '<i class="' + (i < W.lives ? '' : 'x') + '"></i>';
  return '<span class="ow-s">' + fmtCr(W.score) + '<em class="m' + W.mult + '">x' + W.mult + '</em></span><span class="ow-b"><span>' + pips + '</span><b class="' + (left !== null && left < 5 ? 'low' : '') + '">' + (left === null ? '' : Math.ceil(left) + ' s') + '</b></span>';
};
UI.owTick = function (sim) {
  const G = Game, W = sim.ow; if (G.state !== 'mission') return;
  if (!W.shown) { // once, as the run starts
    W.shown = true; document.body.classList.add('ow'); sim.clock = UI.owClock;
    // only the last job of the daily contract can end in the kill camera: an endless run needs no copy
    // running ahead of it, nor the log a retry would be played from
    if (!W.daily) { G.oracle = null; delete sim.step; delete sim.fire; }
    W.news.unshift({ k: 'hello' });
  }
  if (!W.daily && G.ilog) G.ilog.length = 0;
  G.objT = 5;
  while (W.news.length) {
    const e = W.news.shift(), box = G.hud.obj, job = (b, s) => { box.innerHTML = '<b>' + esc(b) + '</b><span>' + esc(s) + '</span>'; };
    if (e.k === 'hello') job(W.daily ? 'Daily contract' : 'Overwatch', W.A.place + '. First job coming in.');
    else if (e.k === 'job') { job(e.head, e.text); box.classList.remove('ow-new'); void box.offsetWidth; box.classList.add('ow-new'); Sfx.ui('radio'); }
    else if (e.k === 'ok') { G.banner('+' + fmtCr(e.pts) + (e.next ? ' &nbsp; NOW x' + e.next : ''), 'good'); Sfx.ui('star'); if (!G.cine && !W.over) G.slowT = Math.max(G.slowT, 0.35); job('Good', W.over ? '' : 'Next job coming in.'); }
    else if (e.k === 'bad') { G.banner(esc(e.why), 'bad'); Sfx.ui('deny'); job(e.left > 0 ? 'Mistake' : 'That is three', e.left > 1 ? 'Two left.' : e.left === 1 ? 'One left.' : ''); }
    else if (e.k === 'wind') sim.msg('Marlow', 'The wind is getting up. ' + fmt(e.v, 0) + ' metres a second now.', 4);
  }
};
// Leaving from the notebook ends the run and keeps what it earned.
(function () {
  const nb0 = UI.notebook, stop0 = Game.stop;
  UI.notebook = function (sim) {
    nb0.apply(this, arguments); if (!sim.ow) return;
    const b = UI.over.querySelector('[data-a="leave"]'); if (b) b.textContent = 'End the run';
    UI.oHandlers.leave = () => { const res = sim.summarise(true), last = Game.lastStart, M = Game.mission; UI.closeOverlay(); Sfx.duck(false); Game.stop(); UI.owResult(M, res, last, sim.ow); };
    const again = UI.oHandlers.restart; UI.oHandlers.restart = () => { const W = sim.ow; if (W.done) { const res = sim.summarise(true); if (W.daily) Overwatch.bankDaily(sim.M.ow.day, W.score, false, true, res, Game.gunId); else Overwatch.bank(W, res, Game.gunId); } again(); };
  };
  Game.stop = function () { UI._owRun = Game.sim && Game.sim.ow ? Game.sim.ow : null; document.body.classList.remove('ow'); return stop0.apply(this, arguments); };
})();

// ---- the end of a run ----
const OW_KIND = { find: 'Find him', drop: 'Stop the drop', protect: 'Keep them alive', crowd: 'One round', car: 'Stop the car', run: 'He is running', window: 'The lookout', gap: 'Between jobs' };
UI.owResult = function (M, res, last, run) {
  const W = run || UI._owRun; if (!M || !M.ow || !W) return false;
  const still = UI.grabStill(last), d = Save.data, gun = last && last.opts && last.opts.gun || d.equipped, daily = W.daily, won = daily && W.over && W.lives > 0;
  const pay = daily ? Overwatch.bankDaily(M.ow.day, W.score, won, true, res, gun) : Overwatch.bank(W, res, gun), goals = CB.Goals ? CB.Goals.sweep(true) : [], good = daily ? won : pay.best;
  goals.forEach((g) => { pay.cr += g.cr || 0; pay.xp += g.xp || 0; if (g.cache) pay.caches.push(g.cache); pay.got.push('Goal: ' + g.name); }); pay.ups.forEach((u) => pay.got.push('Rank ' + u.n + (u.w ? ': ' + u.w.text : '')));
  const T = pay.day, R = Overwatch.rec(), nx = CB.Goals ? CB.Goals.over() : null, rl = (a, b) => `<div class="rl"><span>${esc(a)}</span><b>${b}</b></div>`;
  const head = daily ? 'Daily contract' : 'Overwatch', what = daily ? (won ? (T.done ? 'done again, ' : 'done, ') : 'not done, ') : '';
  const streakRow = daily ? `<div class="ow-week">${[1, 2, 3, 4, 5, 6, 7].map((i) => { const at = ((Overwatch.dailyRec().day === M.ow.day ? Overwatch.dailyRec().streak : T.streak) - 1) % 7 + 1; return `<i class="${i <= at ? 'on' : ''} ${i === 7 ? 'c' : ''}">${i === 7 ? ICON.box : i <= at ? ICON.check : i}</i>`; }).join('')}</div>` : '';
  const say = daily ? (won ? (T.done ? 'Already paid today. A new one at midnight.' : 'Day ' + T.next + ' in a row. ' + (T.cache ? 'The sealed cache is yours.' : 'A sealed cache on day ' + (Math.ceil(T.next / 7) * 7) + '.')) : 'You can try it again until midnight. It is the same six jobs.') : pay.best ? (pay.was ? 'New best. The last one was ' + fmtCr(pay.was) + '.' : 'Your first score. Now beat it.') : 'Your best is ' + fmtCr(R.best) + '.';
  UI.render(`<div class="scr results owres ${good || !daily ? 'win' : 'lose'}">
    <canvas class="rs-bg"></canvas><div class="rs-shade"></div>
    <div class="split"><div class="side">
      <div class="rs-head"><h1 class="rs-t">${head}<span>${what}${esc(W.A.place)}</span></h1>
        <div class="rs-shot in"><b>${fmtCr(W.score)}</b></div>
        <p class="ow-jobs"><b>${daily ? W.done + ' of ' + OW_DAILY_JOBS + ' jobs' : W.done + (W.done === 1 ? ' job' : ' jobs')}</b>best multiplier x${W.maxMult || 1}</p>
        <p class="ow-say ${good ? 'best' : ''}">${say}</p>${streakRow}</div>
      <div class="rs-pay"><div class="rp-row"><b class="rp-cr">+${fmtCr(pay.cr)} cr</b><b class="rp-xp">+${fmtCr(pay.xp)} xp</b></div></div>
      <div class="cta two"><button class="btn ghost" data-a="leave" data-snd="back">Contracts</button><button class="btn pri" data-a="again" data-snd="go">${daily ? (won ? 'Play Overwatch' : 'Try again') : 'Go again'}</button></div>
    </div><div class="main scroll">
      ${W.mistakes.length ? `<div class="rew"><h4>What went wrong</h4>${W.mistakes.map((m) => rl(OW_KIND[m.kind], esc(m.why))).join('')}</div>` : daily && won ? '<div class="rew"><h4>Not one mistake</h4></div>' : ''}
      <div class="rew"><h4>Earned</h4>${daily ? (pay.fee ? rl('Daily contract', '+' + fmtCr(pay.fee) + ' cr<i>+' + T.xp + ' xp</i>') : '') : rl(W.done + (W.done === 1 ? ' job' : ' jobs'), '+' + fmtCr(pay.fee) + ' cr<i>+' + pay.xpJobs + ' xp</i>') + (pay.extra ? rl('Beating your best', '+' + fmtCr(pay.extra) + ' cr') : '')}${pay.got.map((g) => rl(g, ICON.check)).join('')}${pay.caches.length ? rl(pay.caches.length === 1 ? CACHE_NAME[pay.caches[0]] : pay.caches.length + ' caches', 'in your Collection') : ''}${daily && !pay.fee && !pay.got.length ? '<p class="dim">Nothing this time.</p>' : ''}</div>
      ${!daily && nx ? `<div class="rew"><h4>Next</h4>${rl(nx.name, esc(nx.payText))}<span class="mbar"><i style="width:${Math.round(nx.frac * 100)}%"></i></span></div>` : ''}
      ${!daily ? '<button class="lnk" data-a="same" data-snd="go">Play the same run again</button>' : ''}
    </div></div></div>`, {
    leave() { UI.tab = 'contracts'; UI.hub(); },
    again() { if (daily && !won) UI.startDaily(); else UI.startOverwatch(); },
    same() { UI.startOverwatch(M.ow.seed); },
  }, 'is-results');
  UI.paintStill(UI.root.querySelector('.rs-bg'), still, M, res, good || !daily);
  return true;
};
