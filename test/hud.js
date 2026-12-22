// The in-mission display on a phone held sideways, at three sizes with notch insets.
// For every contract (its own job line) and for a set of awkward states (long tip, radio line, the
// zero dial, MARK, noise cover and the alarm, a guided run, breath held, binoculars) it checks:
//   - no two things on the glass overlap, and none comes within 46 px of the crosshair
//   - nothing is cut off, and nothing pokes into the notch or off the screen
//   - everything you can press is at least 44 px each way (counting its invisible margin)
// Pictures land in shots/hud_*.png.   usage: node test/hud.js
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch(), errs = []; let n = 0;
  for (const [w, h] of [[844, 390], [667, 375], [932, 430]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
    await page.goto('file://' + path.join(__dirname, '..', 'index.html') + '?test'); await page.waitForTimeout(400);
    const res = await page.evaluate(() => {
      const G = CB.Game, r = document.documentElement.style; r.setProperty('--sal', '50px'); r.setProperty('--sar', '50px'); r.setProperty('--sab', '21px');
      G.noAutoPause = true; CB.UI.attractStop(); document.getElementById('ui').style.display = 'none';
      const st = document.createElement('style'); st.textContent = '#hud *, #hud { transition: none !important; animation: none !important; } .h-fade { display: none; }'; document.head.appendChild(st);
      const bad = []; let count = 0;
      const vis = (e) => { for (let q = e; q && q !== document.body; q = q.parentElement) { const c = getComputedStyle(q); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) return false; } const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
      window.__check = (name) => {
        count++; const items = [];
        ['.h-pause', '.h-spot', '.h-ff', '.h-timer', '.h-obj', '.h-sub .radio', '.h-msg .hintbox', '.h-coach', '.h-tags', '.h-strip', '.pill-cover', '.pill-alarm', '.h-call b', '.h-call span', '.h-mark', '.h-fire', '.h-breath', '.h-focus', '.h-reload', '.h-zoom .zk'].forEach((s) => { const e = document.querySelector('#hud ' + s); if (e && vis(e)) items.push([s, e, e.getBoundingClientRect(), /fire|breath|focus|reload|mark$/.test(s)]); });
        const V = G.view, hit = (a, A, b, B) => { // round things are tested as circles
          if (a[3] && b[3]) return Math.hypot((A.left + A.right - B.left - B.right) / 2, (A.top + A.bottom - B.top - B.bottom) / 2) < (A.width + B.width) / 2 - 0.5;
          if (a[3] || b[3]) { const C = a[3] ? A : B, Q = a[3] ? B : A, x = (C.left + C.right) / 2, y = (C.top + C.bottom) / 2; return Math.hypot(x - Math.max(Q.left, Math.min(Q.right, x)), y - Math.max(Q.top, Math.min(Q.bottom, y))) < C.width / 2 - 0.5; }
          return Math.min(A.right, B.right) - Math.max(A.left, B.left) > 0.5 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 0.5; };
        for (let i = 0; i < items.length; i++) {
          const [s, e, b] = items[i];
          if (b.left < 49.5 || b.right > innerWidth - 49.5 || b.top < 0 || b.bottom > innerHeight) bad.push(name + ': ' + s + ' leaves the safe area ' + [b.left, b.right, b.top, b.bottom].map(Math.round));
          const dx = Math.max(b.left - V.cx, 0, V.cx - b.right), dy = Math.max(b.top - V.cy, 0, V.cy - b.bottom); if (Math.hypot(dx, dy) < 46) bad.push(name + ': ' + s + ' is on the crosshair (' + Math.hypot(dx, dy).toFixed(0) + ' px)');
          [e, ...e.querySelectorAll('b,span,i,em,div')].forEach((q) => { const c = getComputedStyle(q); if (q.scrollWidth > q.clientWidth + 1 && q.clientWidth && c.display !== 'inline' && c.overflow !== 'visible') bad.push(name + ': text cut off in ' + s + ' (' + q.className + ')'); const z = q.getBoundingClientRect(); if (z.width && !/zoom/.test(s) && (z.right > b.right + 1.5 || z.left < b.left - 1.5 || z.bottom > b.bottom + 1.5) && vis(q)) bad.push(name + ': ' + q.tagName + '.' + q.className + ' spills out of ' + s); });
          for (let j = i + 1; j < items.length; j++) if (hit(items[i], b, items[j], items[j][2]) && !(s === '.h-strip' && /pill/.test(items[j][0]))) bad.push(name + ': ' + s + ' overlaps ' + items[j][0]);
        }
        ['.h-pause', '.h-spot', '.h-ff', '.h-fire', '.h-breath', '.h-focus', '.h-reload', '.h-mark', '.zminus', '.zplus', '.h-zoom'].forEach((s) => { const e = document.querySelector('#hud ' + s); if (!e || !vis(e)) return; const b = e.getBoundingClientRect(), pc = getComputedStyle(e, '::before'), z = /^\.z/.test(s) ? [parseFloat(pc.width), parseFloat(pc.height)] : [b.width, b.height]; if (z[0] < 44 || z[1] < 44) bad.push(name + ': ' + s + ' is only ' + z.map(Math.round) + ' px'); });
      };
      const long = 'Point the scope at him and read HOLD under the glass. The up arrow and its number (about 2.4 for this rifle) say how far to aim HIGH. The unit is the mil: one mil is the gap between two marks on a marked scope.';
      window.__go = (id, o) => {
        o = o || {}; if (G.sim) G.stop(); CB.Save.data.settings.assist = o.full ? 'full' : 'notes';
        const M = CB.MISSIONS.find((m) => m.id === id), gun = 'halden', cfg = Object.assign(CB.defaultConfig(gun), o.scope ? { scope: o.scope } : {});
        G.start(id, { gun, cfg, shotSeed: 1, guided: o.guided ? 3 : 0 }); G.paused = true; const s = G.sim; s.ev.length = 0;
        if (o.t) while (s.t < o.t && s.state === 'play') s.step(1 / 120); s.ev.length = 0;
        if (o.job === false) G.objT = 0;
        if (o.radio) G.pushMsg('Marlow', 'He is the one in the red hat band. Wait for the crane to swing past, then take him before he reaches the door on the left.', 30);
        if (o.tip) G.pushMsg('hint', long, 30);
        if (o.cover) { s.coverName = 'goods train'; s.covered = () => true; } if (o.alarm) s.alarmT = s.t;
        if (o.hold) s.sh.holding = true; if (o.call) G.callout('STOPPED BY BODY ARMOUR', 'the vest took it', 'c-bad');
        if (o.spot) { G.paused = false; CB.Spotter.toggle(true); s.actors.slice(0, 2).forEach((a) => { const p = G.view.project(s, a.x, a.y + 0.9, a.plane.z); CB.Spotter.tapAt(p[0], p[1]); }); G.paused = true; }
        for (let i = 0; i < (o.hold ? 40 : 3); i++) { G.view.updateReadout(s, 0.2); if (G.coach) G.coach.update(); G.view.draw(s, 1 / 60, 0); CB.Spotter.draw(G.view); if (G.coach) G.coach.draw(G.view, 1); G.updateHud(1 / 60); }
        if (o.wide) { G.hud.sHold.lastChild.innerHTML = '<span class="hu">&uarr;12.4</span><span class="hw">&larr;3.6</span><em>mil</em>'; G.hud.sRange.lastChild.innerHTML = '1240<em> m</em>'; }
        G.placeHud(); window.__check(id + ' ' + JSON.stringify(o));
      };
      const S = window.__states = { plain: { job: false }, open: { radio: 1 }, radiotip: { job: false, radio: 1, tip: 1 }, tip: { job: false, tip: 1 }, dial: { scope: 'tac', job: false, tip: 1, wide: 1 }, mark: { scope: 'lrf', full: 1, job: false, radio: 1, wide: 1, alarm: 1, cover: 1, call: 1 }, markplain: { full: 1, job: false, cover: 1, call: 1 }, hold: { hold: 1, job: false, radio: 1, tip: 1 }, guided: { guided: 1, radio: 1 }, spot: { spot: 1, radio: 1, t: 6 } };
      for (const k in S) window.__go('c1m1', S[k]);
      CB.MISSIONS.forEach((M) => { window.__go(M.id, { radio: 1 }); window.__go(M.id, { guided: 1, t: 3 }); });
      return { bad, count };
    });
    n += res.count; res.bad.forEach((b) => errs.push(w + 'x' + h + ' ' + b));
    for (const k of ['plain', 'open', 'radiotip', 'dial', 'mark', 'markplain', 'hold', 'guided', 'spot']) { await page.evaluate((q) => window.__go('c1m1', window.__states[q]), k); await page.waitForTimeout(80); await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'hud_' + w + '_' + k + '.png') }); }
    await ctx.close();
  }
  await browser.close();
  console.log(errs.slice(0, 60).join('\n')); console.log(errs.length ? 'FAILED: ' + errs.length + ' problems' : 'ALL PASS: ' + n + ' layouts checked');
  process.exit(errs.length ? 1 : 0);
})();
