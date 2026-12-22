// ---------------------------------------------------------------------------
// What each story film shows (how they are played is in 40b_cine.js, what they say in 38_story.js:
// one page of text to a shot). A chapter without a film of its own here still gets one, made from
// the scenes named for it in STORY_ART.
// ---------------------------------------------------------------------------
const CN = {
  // how the people of the story are dressed, the same as in the contracts they appear in
  kestrel: { hat: 'cap', hatCol: '#2a2f36', coat: '#3c4636', long: true, scarf: '#5b4a3a' },
  marlow: { coat: '#7c838c', long: true, hair: 'bun', hairCol: '#d3d7dc', glasses: true },
  pip: { hair: 'bun', hairCol: '#2a2019', coat: '#c98a2b', glasses: true, h: 0.96 },
  varga: { hair: 'bun', hairCol: '#2a2019', glasses: true, coat: COL.tan, long: true },
  rook: { coat: '#eef1f4', long: true, hair: 'short', hairCol: '#8a8f96', beard: '#8a8f96', h: 1.05 },
  aurel: { hair: 'white', coat: '#15171b', long: true, scarf: COL.red, h: 1.06 },
  august: { hair: 'white', coat: '#3f8f4f', long: true, bag: 'cane', h: 0.97 },
  maeve: { hair: 'white', coat: COL.red, long: true, h: 0.97 },
  brandt: { hair: 'long', hairCol: '#8a3b24', coat: COL.teal, glasses: true },
  reyes: { hat: 'hardhat', hatCol: '#e2b33c', vest: '#e07b2a', vestStripe: '#f1ede2', beard: '#3a2a20' },
  heavy: { hat: 'beanie', hatCol: '#22252b', coat: '#3a2f2a', build: 'big' },
  suit: { coat: '#1d2026', glasses: 'shades', build: 'big', h: 1.04 },
  with: (who, extra) => Object.assign({}, CN[who], extra || {}),
  // somebody standing at `at`, doing `routine`
  who: (at, id, look, face, routine, extra) => Object.assign({}, at, { id, role: 'civ', look, face, anim: 'stand', routine: routine || [] }, extra || {}),
  draw: (P, x0, x1, layer, fn) => P.add({ x0, x1, layer, draw: fn }),
  // drawn the right way up at (x, y) on a plane: inside, y runs down as on a screen, in metres
  flip(ctx, x, y, fn) { ctx.save(); ctx.translate(x, y); ctx.scale(1, -1); fn(ctx); ctx.restore(); },
  // two people lying behind a rifle and a spotting scope, facing right; x is under the shooter's chin
  prone(H, P, x, y, o) {
    o = o || {};
    CN.draw(P, x - 5, x + 4, 2, (ctx, env) => CN.flip(ctx, x, y, (c) => {
      c.lineCap = c.lineJoin = 'round'; const br = Math.sin(env.t * 1.5) * 0.008;
      const limb = (pts, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], -p[1]) : c.moveTo(p[0], -p[1]))); c.stroke(); };
      const ink = H.S.pal.ink, man = (dx, coat, hat, kit) => {
        c.save(); c.translate(dx, 0); const lift = br * (dx ? 1.4 : 1);
        limb([[-1.86, 0.17], [-1.8, 0.06], [-1.2, 0.09], [-0.66, 0.15]], 0.09, ink); limb([[-1.62, 0.2], [-1.58, 0.07], [-1.12, 0.2], [-0.66, 0.15]], 0.09, ink);
        limb([[-0.95, 0.15], [-0.66, 0.17], [-0.3, 0.26 + lift], [-0.02, 0.38 + lift]], 0.2, H.S.tone(coat, P)); limb([[-0.9, 0.2], [-0.3, 0.34 + lift], [-0.04, 0.46 + lift]], 0.025, 'rgba(255,255,255,0.35)');
        kit(c, limb, ink, lift);
        c.fillStyle = ink; c.beginPath(); c.arc(0.13, -0.58 - lift, 0.155, 0, TAU); c.fill();
        c.fillStyle = H.S.tone(hat, P); c.beginPath(); c.arc(0.12, -0.61 - lift, 0.17, Math.PI * 0.97, Math.PI * 1.93); c.quadraticCurveTo(0.1, -0.62 - lift, -0.05, -0.6 - lift); c.fill();
        c.restore();
      };
      if (o.spotter) man(-1.15, '#e2e8ee', '#eef1f4', (k, limbs, col, lf) => { // Rook, up on his elbows behind the glass
        limbs([[-0.02, 0.37], [0.18, 0.05], [0.4, 0.4]], 0.085, col); k.fillStyle = '#20252c'; k.save(); k.translate(0.42, -0.52 - lf); k.rotate(-0.06); k.fillRect(-0.12, -0.05, 0.42, 0.1); k.fillRect(0.28, -0.07, 0.12, 0.14); k.restore(); limbs([[0.5, 0.46], [0.42, 0.02]], 0.02, col); limbs([[0.5, 0.46], [0.6, 0.02]], 0.02, col);
      });
      man(0, o.coat || '#aab4be', o.hat || '#c6ced6', (k, limbs, col, lf) => {
        const L = 1.72; k.save(); drawGun(k, 'fenwick', Object.assign({}, defaultConfig('fenwick'), { support: 'sp_bipod' }), L / 2, -0.37 - lf, L, L * 0.32, { time: 1.3, shadow: false, fit: 1 }); k.restore();
        limbs([[-0.02, 0.37 + lf], [0.2, 0.05], [0.42, 0.32 + lf]], 0.085, col); limbs([[0.5, 0.05], [0.86, 0.33 + lf]], 0.08, col);
      });
    }));
  },
  // a scope's round view over the picture: black outside it, fine cross hairs. on: 0 to 1
  scope(c, W, H, on, dx, dy) {
    const R = H * lerp(0.9, 0.43, smooth(on)), x = W / 2 + (dx || 0), y = H / 2 - H * 0.02 + (dy || 0); if (on <= 0) return;
    c.fillStyle = '#020304'; c.beginPath(); c.rect(0, 0, W, H); c.arc(x, y, R, 0, TAU, true); c.fill('evenodd');
    c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = R * 0.07; c.beginPath(); c.arc(x, y, R * 0.97, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(8,10,12,0.9)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - R, y); c.lineTo(x - 7, y); c.moveTo(x + 7, y); c.lineTo(x + R, y); c.moveTo(x, y - R); c.lineTo(x, y - 7); c.moveTo(x, y + 7); c.lineTo(x, y + R); c.stroke();
    c.lineWidth = 4; c.beginPath(); c.moveTo(x - R, y); c.lineTo(x - R * 0.5, y); c.moveTo(x + R * 0.5, y); c.lineTo(x + R, y); c.moveTo(x, y + R * 0.5); c.lineTo(x, y + R); c.stroke();
  },
  puff(V, x, y, z, n, col, r) { for (let i = 0; i < n; i++) V.add({ k: 'puff', t: 0, x: x + (Math.random() - 0.5) * r, y: y + Math.random() * r * 0.5, z, vx: (Math.random() - 0.5) * 2, vy: 0.8 + Math.random() * 2, r: r * 0.3, grow: 1.6, life: 1 + Math.random(), col }); },
};
// the past has its own colours: cold, pale, a little drained
LOOKS.cnPast = { name: 'three years ago', pal: { skyTop: '#3a4858', skyBot: '#a9b6c2', fog: '#9aa8b4', amb: '#5c6c80', ambT: 0.34 }, sky: { deck: 0.8 }, grade: { top: '#6a86a8', bot: '#8a98a8', a: 0.16 } };

const FILMS = {
  // ---- the prologue ----
  prologue: () => [
    { key: 'past', look: 'cnPast', set: () => SCN.ridge({ z: 900, eye: [0, 126, 0], seed: 6 }), wind: { v: 5, gust: 2 },
      dress(H) { H.hill = K.hills(H.S, 60, { seed: 4, h: 1.2, base: 119, col: '#dfe6ee', rough: 30 }); CN.prone(H, H.hill, 0, H.hill.heightAt(0) - 0.05, { spotter: true }); },
      cam: (H) => ({ z: H.hill, a: [2.2, H.hill.heightAt(0) + 0.6, 5.2, 30], b: [0.4, H.hill.heightAt(0) + 0.55, 3.9, 22], up: 1.2, off: 0.22 }) },
    { look: 'cnPast', key: 'past2', set: () => SCN.ridge({ z: 900, eye: [0, 126, 0], seed: 6 }), wind: { v: 5, gust: 2 },
      cast: (H) => [CN.who(H.yard(3), 'man', { coat: '#6a5a48', long: true, hair: 'short', hairCol: '#3a2a20', glasses: true }, -1, [['wait', 999, 'hands', -1]])],
      cam: (H) => ({ z: H.PM, a: [3, 1.1, 5.6, 300], b: [3, 1.15, 4.4, 300], up: 8, off: 0 }),
      over(c, W, Hh, t, sim, V) {
        const T = 4.5, k = clamp((t - T) / 0.5, 0, 1); CN.scope(c, W, Hh, clamp(t / 0.7, 0, 1), k * W * 0.05 * (1 - 0.4 * k) + Math.sin(t * 0.9) * 3, Math.sin(t * 1.3) * 2);
        if (t > T && !sim._shot) { sim._shot = 1; V.flash = 0.35; CN.puff(V, 4.6, 0.1, sim.A.PM.z, 10, '#ffffff', 0.7); }
      } },
    { look: 'c6m2', key: 'past3', set: () => SCN.ridge({ z: 900, eye: [0, 126, 0], time: 'dusk', weather: 'clear', lamps: true, seed: 9 }),
      cam: (H) => ({ z: H.PM, a: [-6, 9, 46, 240], b: [2, 12, 38, 220], up: 16 }), min: 5,
      over(c, W, Hh, t, sim, V) { [0.5, 0.9, 1.15, 1.7, 2.1, 2.9, 3.3].forEach((q, i) => { if (t > q && !(sim['f' + i])) { sim['f' + i] = 1; V.flash = 0.3; const x = [-22, 9, -4, 20, -12, 4, 26][i]; V.add({ k: 'fire', t: 0, x, y: 2 + (i % 3) * 5, z: sim.A.PRr.z, r: 1.5, grow: 7, life: 0.5 }); CN.puff(V, x, 2, sim.A.PRr.z, 5, '#4a4c52', 5); } }); } },
    { look: 'cnPast', key: 'past4', set: () => SCN.ridge({ z: 900, eye: [0, 126, 0], seed: 6 }), wind: { v: 6, gust: 2 },
      cast: (H) => [CN.who(H.front(-7), 'k', CN.with('kestrel', { hat: null, hair: 'short', hairCol: '#3a2f26', bag: 'duffel', bagCol: '#4f5b46' }), 1, [['walk', 40, 0.8]])],
      cam: (H) => ({ z: H.PF, a: [-3.4, 1.0, 6.2, 60], b: [0.4, 1.3, 8.4, 74], up: 3 }) },
    { set: 'c1m3', key: 'now', wind: { v: 3, gust: 2 },
      cast: (H) => [CN.who(H.street(-17), 'k', CN.with('kestrel', { bag: 'guitar', bagCol: '#20242c' }), 1, [['walk', -9.6, 0.9], ['wait', 999, 'phone', 1]])],
      cam: (H) => ({ z: H.PS, a: [-12.6, 1.5, 9, 44], b: [-10, 0.95, 5.4, 34], up: 1.6 }) },
  ],

  // ---- chapter 1 ----
  in1: () => [
    { look: 'c1m1', key: 'a', set: () => SCN.street({ z: 155, time: 'dusk', seed: 3, cars: [['sedan', -30, 1, '#7a2e2e'], ['sedan', 36, 1, '#2f4a6b']] }),
      cast: (H) => [
        CN.who(H.street(21.4), 'shop', { vest: '#e9e4d6', hair: 'white', build: 'big' }, -1, [['wait', 2.2, 'stand', -1], ['wait', 1.6, 'handover', -1], ['wait', 999, 'stand', -1]]),
        CN.who(H.street(16.2), 'col', CN.with('heavy', { bag: 'duffel', bagCol: '#4a5b3a' }), 1, [['walk', 20.3, 1], ['wait', 1.4, 'handover', 1], ['wait', 1.0, 'stand', 1], ['walk', 4]]),
        CN.who(H.street(14.6), 'col2', { hat: 'fedora', hatCol: '#2a2d33', coat: '#22262d', long: true }, 1, [['walk', 18.4, 1], ['wait', 2.6, 'smoke', 1], ['walk', 2]])],
      cam: (H) => ({ z: H.PS, a: [16.5, 2.6, 11, 46], b: [18.4, 1.0, 6.4, 34], up: 1.6 }) },
    { key: 'a', cam: (H) => ({ z: H.PS, a: [14, 1.2, 7, 34], b: [4, 7, 22, 60], up: 2 }) },
  ],
  out1: () => [
    { set: 'c1m7', key: 'a',
      cast: (H) => [
        CN.who(H.street(8.2), 'varga', CN.with('varga', { bag: 'umbrella', bagCol: '#1d2026' }), -1, [['walk', 5.0, 0.8], ['wait', 1.2, 'stand', -1], ['wait', 999, 'look', -1]]),
        CN.who(H.street(0.7), 'cop', { hat: 'peaked', hatCol: '#27365a', coat: '#27365a' }, 1, [['wait', 999, 'kneel', 1]]),
        CN.who(H.street(8.6), 'cop2', { hat: 'peaked', hatCol: '#27365a', coat: '#27365a', build: 'big' }, -1, [['wait', 999, 'arms', -1]])],
      dress(H) { CN.draw(H.PS, 1, 4.2, 1, (ctx) => { // a sheet over somebody
        ctx.save(); ctx.translate(5.9, 0);
        ctx.fillStyle = H.S.tone('#cfd6de', H.PS); ctx.beginPath(); ctx.moveTo(-4.4, 0); ctx.quadraticCurveTo(-4.3, 0.34, -4.0, 0.3); ctx.quadraticCurveTo(-3.6, 0.2, -3.2, 0.36); ctx.quadraticCurveTo(-2.7, 0.3, -2.45, 0.26); ctx.quadraticCurveTo(-2.3, 0.3, -2.25, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(60,72,90,0.6)'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(-3.9, 0.26); ctx.lineTo(-3.8, 0.02); ctx.moveTo(-3.2, 0.3); ctx.lineTo(-3.0, 0.02); ctx.stroke(); ctx.restore(); });
        // a police car at the kerb, its lamp going round
        K.parked(H.S, H.PB, 'sedan', 11.2, -1, '#e4e8ee', { y: 0, layer: 2 });
        CN.draw(H.PB, -30, 40, 2, (ctx) => { const u = Math.sin(performance.now() / 1000 * 7), a = 0.25 + 0.75 * Math.max(0, u); R4(ctx, 11.1, 1.44, 0.36, 0.17, '#2f6bff'); ctx.globalCompositeOperation = 'lighter'; kxGlow(ctx, '#3f7dff', 11.3, 1.55, 6.5, 0.5 * a); kxGlow(ctx, '#bcd2ff', 11.3, 1.55, 0.5, 0.9 * a); ctx.globalCompositeOperation = 'source-over'; }); },
      cam: (H) => ({ z: H.PS, a: [4.6, 1.3, 7, 38], b: [4.0, 0.9, 5.2, 32], up: 1.4 }) },
    { set: 'c1m7', key: 'a', cam: (H) => ({ z: H.PS, a: [4.4, 2.4, 9, 40], b: [2, 15, 26, 70], up: 1 }) },
  ],

  // ---- chapter 2 ----
  in2: () => [
    { set: 'c2m1', key: 'a',
      cast: (H) => [
        CN.who(H.quay(-20), 'maeve', CN.with('maeve'), 1, [['walk', -14.4, 0.8], ['wait', 999, 'arms', 1]]),
        CN.who(H.quay(-21.8), 'g', CN.with('suit'), 1, [['walk', -16.6, 0.8], ['wait', 999, 'guard', 1]]),
        CN.who(H.quay(-12.9), 'clerk', { hat: 'hardhat', hatCol: '#ece8dc', coat: COL.navy, bag: 'clip', glasses: true }, -1, [['wait', 3.6, 'work', -1], ['wait', 1.4, 'handover', -1], ['wait', 999, 'stand', -1]]),
        CN.who(H.quay(-5), 'd', { hat: 'hardhat', hatCol: '#e2b33c', vest: '#e07b2a', bag: 'box' }, -1, [['walk', -40, 0.9]])],
      cam: (H) => ({ z: H.PQ, a: [-19, 2.4, 11, 50], b: [-14.6, 1.0, 6.0, 38], up: 1.8 }) },
    { set: 'c2m4', key: 'b', cam: (H) => ({ z: H.PQ, a: [4, 5, 26, 110], b: [18, 4, 30, 120], up: 4 }) },
  ],
  out2: () => [
    { look: 'c2m7', key: 'a', wind: { v: 6, gust: 3 }, set: () => SCN.docks({ z: 245, time: 'night', weather: 'storm', seed: 15, lamps: [-13, 7.4, 17], lampReach: 8, stacks: [[-25.6, 2], [-19.3, 1], [-2.6, 2], [3.7, 3], [12.5, 1]], crane: { x: -9.5, reach: -8 } }),
      dress(H) { const P = H.PQ, S = H.S; CN.draw(P, 8.6, 12.4, 0, (ctx, env) => { // the crate
        const wd = S.tone('#c99a5e', P, true), dk = S.tone('#5f452a', P), lt = S.tone('#e0b478', P, true); R4(ctx, 9.0, 0, 3.0, 1.75, wd); ctx.fillStyle = dk; for (let i = 1; i < 5; i++) ctx.fillRect(9.0, i * 0.35, 3.0, 0.02);
        ctx.fillStyle = lt; ctx.fillRect(9.0, 0, 0.2, 1.75); ctx.fillRect(11.8, 0, 0.2, 1.75); ctx.fillRect(9.0, 1.58, 3.0, 0.17); ctx.fillRect(9.0, 0, 3.0, 0.17);
        env.text(ctx, 'AUREL', 10.5, 0.62, 0.72, S.tone('#1a1410', P), 'center'); }); },
      cast: (H) => [CN.who(H.quay(13.6), 'a', CN.with('suit', { bag: 'umbrella', bagCol: '#15171b' }), -1, [['wait', 999, 'stand', -1]]), CN.who(H.quay(5.0), 'd', { hat: 'hood', hatCol: '#d8c23a', coat: '#d8c23a', long: true }, 1, [['walk', 8.2, 0.8], ['wait', 999, 'work', 1]])],
      cam: (H) => ({ z: H.PQ, a: [10.4, 2.2, 9, 44], b: [10.5, 0.95, 4.6, 32], up: 1.4 }) },
    { set: 'c3m6', key: 'b', cam: (H) => ({ z: H.PD, a: [-6, 10, 40, 180], b: [4, 16, 50, 210], up: 6 }),
      vehicles: (H) => [{ id: 'car', kind: 'limo', plane: H.PR, x: -34, y: H.roadY, dir: 1, col: '#15171b', routine: [['drive', 60, 9]] }] },
  ],

  // ---- chapter 3 ----
  in3: () => [
    { set: 'c3m1', key: 'a',
      cast: (H) => [CN.who(H.deck(-6), 'august', CN.with('august'), 1, [['walk', -1.4, 0.7], ['wait', 999, 'stand', 1]]), CN.who(H.deck(-9), 'g', CN.with('suit', { gun: 'rifle' }), 1, [['wait', 999, 'guard', -1]]), CN.who(H.deck(3.4), 'g2', CN.with('heavy', { gun: 'rifle' }), 1, [['wait', 999, 'guard', 1]])],
      cam: (H) => ({ z: H.PD, a: [-3, 8, 20, 90], b: [-2.2, 4.4, 6.6, 50], up: 1.4 }) },
    { set: 'c3m1', key: 'a', cam: (H) => ({ z: H.PD, a: [-2, 6, 14, 70], b: [6, 20, 60, 260], up: 8 }) },
  ],
  out3: () => [
    { set: 'c3m7', key: 'a',
      cast: (H) => [CN.who(H.deck(-5), 'pip', CN.with('pip'), 1, [['walk', -1.6, 0.9], ['wait', 1.4, 'kneel', 1], ['look', { bag: 'paper' }], ['wait', 999, 'stand', 1]])],
      dress(H) { const P = H.PD, y = H.deckY; CN.draw(P, -1.6, 0.6, 1, (ctx) => { const c = H.S.tone('#5a3a26', P), d = H.S.tone('#2e1d13', P), b = H.S.tone('#c9a25a', P), pp = H.S.tone('#f1ede2', P); // his strongbox, open, papers on the boards
        R4(ctx, -1.0, y, 1.2, 0.5, c); R4(ctx, -1.0, y + 0.42, 1.2, 0.08, d); R4(ctx, -1.04, y + 0.5, 0.06, 0.62, d); R4(ctx, -0.5, y + 0.28, 0.16, 0.12, b); [[-1.5, 0], [0.32, 0], [-0.7, 0.5], [-0.2, 0.52]].forEach((q) => R4(ctx, q[0], y + q[1], 0.34, 0.05, pp)); }); },
      cam: (H) => ({ z: H.PD, a: [-3, 4.8, 8, 50], b: [-1.6, 4.2, 4.6, 36], up: 1.2 }) },
    { set: 'c4m1', key: 'b', cam: (H) => ({ z: H.PA, a: [-10, 22, 34, 150], b: [-12, 38, 46, 170], up: -6 }) },
  ],

  // ---- chapter 4 ----
  in4: () => [
    { set: 'c4m1', key: 'a', cast: (H) => { const A = H.A, x = A.winX(4); return [CN.who(H.office('A', 7, x), 'acc', { coat: '#39404a', hair: 'short', hairCol: '#6b4a2b', glasses: true }, -1, [['wait', 999, 'type', -1]]), CN.who(H.office('A', 7, x - 9), 'man', CN.with('suit'), 1, [['wait', 0.6], ['walk', x - 2.6, 0.75], ['wait', 999, 'arms', 1]])]; },
      cam: (H) => ({ z: H.PA, a: [H.A.winX(4) - 5, H.A.floorY(7) + 4, 16, 90], b: [H.A.winX(4) - 1.2, H.A.floorY(7) + 0.9, 6, 60], up: 1 }) },
    { set: 'c4m1', key: 'a', cam: (H) => ({ z: H.PA, a: [H.A.winX(4) - 1, H.A.floorY(7) + 1.4, 9, 64], b: [H.A.winX(4) + 2, H.A.floorY(7) - 6, 44, 160], up: 4 }) },
  ],
  out4: () => [
    { set: 'c4m7', key: 'a', wind: { v: 3, gust: 2 },
      vehicles: (H) => [{ id: 'van', kind: 'van', plane: H.PF, x: -19.6, y: 0, dir: 1, col: '#c98a2b' }],
      cast: (H) => [CN.who(H.near(-28), 'pip', CN.with('pip', { bag: 'guitar', bagCol: '#20242c' }), 1, [['walk', -22.9, 1.2], ['look', { bag: null }], ['wait', 1.2, 'handover', 1], ['wait', 999, 'stand', -1]]),
        CN.who(H.near(-31.4), 'k', CN.with('kestrel', { gun: 'rifle' }), 1, [['wait', 0.6, 'guard', -1], ['walk', -25.2, 1], ['wait', 999, 'guard', -1]])],
      min: 6.2, cam: (H) => ({ z: H.PF, a: [-26, 1.6, 8.4, 44], b: [-23.4, 1.1, 6.2, 36], up: 1.4 }) },
    { key: 'a', go(sim) { ['pip', 'k'].forEach((id) => { sim.byId[id].gone = true; }); sim.byId.van.routine = [['wait', 0.5], ['drive', 60, 7]]; sim.byId.van.pc = 0; },
      cam: (H) => ({ z: H.PF, a: [-19, 1.6, 8, 40], b: [-8, 3.4, 16, 56], up: 1.6 }) },
  ],

  // ---- chapter 5 ----
  in5: () => [
    { set: 'c5m1', key: 'a',
      cast: (H) => [CN.who(H.strip(-1), 'k', CN.with('kestrel', { bag: 'guitar', bagCol: '#20242c' }), 1, [['walk', 6, 0.7], ['wait', 999, 'stand', 1]])],
      cam: (H) => ({ z: H.PM, a: [2, 2.6, 12, 60], b: [4.6, 1.2, 6.4, 44], up: 1.6 }) },
    { set: 'c5m2', key: 'b',
      cast: (H) => [CN.who(H.lawn(4), 'aurel', CN.with('aurel'), 1, [['wait', 999, 'stand', 1]]), CN.who(H.lawn(5.6), 'x', { coat: COL.cream, hair: 'white', tie: COL.red, build: 'big' }, -1, [['wait', 1, 'stand', -1], ['wait', 2, 'handover', -1], ['wait', 999, 'talk', -1]]), CN.who(H.lawn(1.4), 'g', CN.with('suit'), 1, [['wait', 999, 'guard', -1]])],
      cam: (H) => ({ z: H.PG, a: [1.4, 2.4, 10, 50], b: [3.8, 1.0, 5.6, 36], up: 1.4 }) },
    { set: 'c5m6', key: 'c',
      cast: (H) => [CN.who(H.street(136), 'varga', CN.with('varga'), 1, [['walk', 140, 0.8], ['wait', 999, 'look', 1]])],
      cam: (H) => ({ z: H.PSt, a: [138.6, H.QY + 1.6, 8, 44], b: [140, H.QY + 1.1, 5.2, 34], up: 1.4 }) },
  ],
  out5: () => [
    { set: 'c5m7', key: 'a', dress(H) { H.hel = K.heli(H.S, H.PU, -40, { y: 40, dir: 1, spin0: 1 }); H.hel.tail.r = 0.01; }, vehicles: (H) => [H.hel.veh({ routine: [['drive', 200, 14]] })], tick(sim, H, dt) { H.hel.step(sim, dt); },
      cam: (H) => ({ z: H.PR, a: [-20, 36, 60, 240], b: [0, 44, 70, 260], up: 6 }) },
    { set: 'c5m7', key: 'b',
      cast: (H) => [CN.who(H.deck(8), 'rook', CN.with('rook', { gun: 'rifle' }), -1, [['wait', 3.4, 'kneel', -1], ['wait', 1.4, 'stand', -1], ['walk', 30, 0.7]])],
      cam: (H) => ({ z: H.PS, a: [6, H.D + 2, 9, 50], b: [9, H.D + 1.2, 5.6, 40], up: 1 }) },
  ],

  // ---- chapter 6 ----
  in6: () => [
    { set: 'c6m1', key: 'a', wind: { v: 5, gust: 2 }, cast: (H) => [CN.who(H.front(-14), 'k', CN.with('kestrel', { hat: 'hood', hatCol: '#e2e8ee', coat: '#e2e8ee', bag: 'guitar', bagCol: '#aab4be' }), 1, [['walk', 30, 0.7]])],
      cam: (H) => ({ z: H.PF, a: [-12.6, 1.2, 6, 60], b: [-8.6, 4.4, 20, 120], up: 4, off: 0.2 }) },
    { look: 'c6m1', key: 'b', set: () => SCN.ridge({ z: 800, eye: [0, 115, 0], seed: 6 }), wind: { v: 5, gust: 2 },
      dress(H) { H.hill = K.hills(H.S, 60, { seed: 4, h: 1.2, base: 108, col: '#eef2f6', rough: 30 }); CN.prone(H, H.hill, 0, H.hill.heightAt(0) - 0.05, { coat: '#dfe5eb', hat: '#eef1f4' }); },
      cam: (H) => ({ z: H.hill, a: [-1.4, H.hill.heightAt(0) + 0.6, 4.2, 24], b: [1.2, H.hill.heightAt(0) + 0.55, 2.9, 18], up: 1 }) },
  ],

  // ---- how it all came out: one page for each choice, and each page has two ways to go ----
  arrestedAurel: (yes) => [{ set: 'c6m6', key: 'e1', wind: { v: 5, gust: 2 }, cast: (H) => yes ? [CN.who(H.onPad(46), 'aurel', CN.with('aurel'), -1, [['wait', 0.2, 'hands', -1], ['walk', 40, 0.6], ['wait', 999, 'hands', -1]]), CN.who(H.onPad(48.4), 'varga', CN.with('varga'), -1, [['walk', 42.2, 0.6], ['wait', 999, 'aim', -1]])] : [CN.who(H.onPad(44), 'varga', CN.with('varga'), 1, [['wait', 999, 'stand', 1]])],
    cam: (H) => ({ z: H.PM, a: [46, 2, 9, 60], b: [43, 1.2, 6.4, 50], up: 2 }) }],
  sparedRook: (yes) => [{ set: 'c6m3', key: 'e2', wind: { v: 4, gust: 2 }, cast: (H) => [yes ? CN.who(H.front(-4), 'rook', CN.with('rook'), 1, [['walk', 40, 0.75]]) : CN.who(H.front(-4), 'k', CN.with('kestrel', { gun: 'rifle' }), 1, [['walk', 40, 0.7]])],
    cam: (H) => ({ z: H.PF, a: [-1, 1.1, 5.6, 50], b: [2, 2.6, 12, 80], up: 3 }) }],
  sparedMarlow: (yes) => [{ set: 'c5m5', key: 'e3', wind: { v: 3, gust: 2 }, cast: (H) => yes ? [CN.who(H.lawn(22), 'marlow', CN.with('marlow'), -1, [['walk', 16.4, 0.7], ['wait', 999, 'hands', -1]]), CN.who(H.lawn(14.6), 'varga', CN.with('varga', { bag: 'umbrella', bagCol: '#1d2026' }), 1, [['wait', 999, 'stand', 1]])] : [],
    cam: (H) => ({ z: H.PG, a: [yes ? 19 : 24, 2, 9, 46], b: [yes ? 16.6 : 27, 1.2, 6, 38], up: 1.6 }) }],
  savedBrandt: (yes) => [{ set: 'c4m5', key: 'e4', cast: (H) => yes ? [CN.who(H.flat(4, 2, 0.8), 'brandt', CN.with('brandt'), -1, [['wait', 999, 'type', -1]])] : [CN.who(H.flat(4, 2, 0.9), 'x', { coat: COL.navy, hair: 'short', hairCol: '#3a2a20' }, -1, [['wait', 999, 'stand', -1]])],
    cam: (H) => ({ z: H.PF, a: [H.F.winX(2), H.F.floorY(4) + 2, 8, 50], b: [H.F.winX(2), H.F.floorY(4) + 0.9, 4.8, 40], up: 1 }) }],
  sparedReyes: (yes) => [{ set: 'c2m1', key: 'e5', cast: (H) => yes ? [CN.who(H.quay(-22), 'reyes', CN.with('reyes'), 1, [['walk', -17, 0.8], ['wait', 999, 'wave', 1]])] : [CN.who(H.quay(-20), 'k', CN.with('kestrel'), 1, [['walk', -17.6, 0.6], ['wait', 999, 'stand', 1]])],
    dress(H) { if (yes) return; const P = H.PQ, S = H.S; CN.draw(P, -17, -15, 0, (ctx, env) => { // the gate post and its plate
      const st = S.tone('#6a7078', P), dk = S.tone('#3c4148', P), br = S.tone('#e3b44a', P, true); R4(ctx, -16.7, 0, 0.7, 2.7, st); R4(ctx, -16.8, 2.6, 0.9, 0.16, dk); R4(ctx, -16.8, 0, 0.9, 0.22, dk); R4(ctx, -16.62, 1.34, 0.54, 0.32, br); ctx.fillStyle = dk; for (let i = 0; i < 3; i++) ctx.fillRect(-16.54, 1.42 + i * 0.075, i ? 0.38 : 0.26, 0.025);
      const u = (env.t % 4) / 0.8; if (u < 1) { ctx.fillStyle = 'rgba(255,255,240,' + (0.7 * Math.sin(u * Math.PI)).toFixed(2) + ')'; ctx.fillRect(-16.62 + u * 0.46, 1.34, 0.08, 0.32); } }); },
    cam: (H) => ({ z: H.PQ, a: [-18, 2.2, 10, 48], b: [-16.6, 1, 5.4, 36], up: 1.6 }) }],
  verdict: () => [{ set: 'c1m2', key: 'e6', cast: (H) => [CN.who(H.street(-3), 'varga', CN.with('varga', { bag: 'paper' }), 1, [['walk', 1.2, 0.7], ['wait', 999, 'stand', 1]])],
    cam: (H) => ({ z: H.PS, a: [0.4, 1.0, 5.4, 34], b: [0.8, 2.6, 9.5, 44], up: 1.6, off: 0.2 }) }],
  pip: () => [{ look: 'c4m5', key: 'e7', set: () => SCN.towers({ focus: 'flat', range: 380, seed: 55, eyeY: 26, F: { shop: { lit: true } } }), cast: (H) => [CN.who(H.near(-34), 'pip', CN.with('pip', { bag: 'cup' }), 1, [['wait', 4, 'drink', 1], ['walk', -31.4, 0.7], ['wait', 999, 'drink', -1]])],
    cam: (H) => ({ z: H.PF, a: [-34, 3, 11, 50], b: [-32.6, 1.3, 5.8, 36], up: 1.6 }) }],
  thanks: () => [{ set: 'c1m1', key: 'e8', cam: (H) => ({ z: H.PS, a: [0, 8, 24, 70], b: [0, 14, 34, 90], up: 2 }) }],
};

// A page of text as lines: sentences, with short ones kept together.
function cineLines(p) {
  const out = []; (String(p).match(/[^.!?]+[.!?]+["']?\s*|[^.!?]+$/g) || [String(p)]).forEach((s) => { s = s.trim(); if (!s) return; const l = out.length - 1; if (l >= 0 && (out[l] + ' ' + s).length <= 62) out[l] += ' ' + s; else out.push(s); });
  return out;
}
const cinePages = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((p) => (typeof p === 'function' ? p(Save.data.flags || {}) : p));
// A shot for a page that has no film: the scene of a contract, seen wide, drifting.
function cinePlain(a) {
  const M = MISSION_BY_ID[a && a.m] || MISSIONS[0];
  return { set: M.id, key: 'plain' + M.id, who: a && a.who, cast: (H, f) => (M.cast ? M.cast(H, f).filter((d) => !d.hidden && d.role !== 'target') : []),
    cam: (H, sim) => { const b = sim.S.bounds, z = sim.S.refZ, w = (b.x1 - b.x0) * 0.32, V = (M.vantages || [{ eye: [0, 20, 0] }])[a.v || 0], look = V.look || M.look || [0, 8]; return { z, a: [look[0] - w * 0.12, look[1] + 1, w * 0.5, z * 0.4], b: [look[0] + w * 0.12, look[1] + 1.6, w * 0.42, z * 0.36], up: Math.min(14, V.eye[1] * 0.3) }; } };
}
// The shots of a film with their words: name is 'prologue', 'in3', 'out3' or 'epilogue'.
function filmShots(name) {
  const put = (shots, pages, first, art) => pages.map((p, i) => Object.assign({}, (shots && shots[i]) || cinePlain((art || [])[Math.min(i, (art || []).length - 1)] || {}), { lines: cineLines(p) }, i === 0 ? first : null));
  const m = /^(in|out)(\d+)$/.exec(name);
  if (name === 'prologue') return FILMS.prologue().map((s, i) => { const q = PROLOGUE[i]; return Object.assign({}, s, { k: q.k, h: q.h, who: q.who, mood: q.who ? 'talk' : null, lines: cineLines(q.p) }); });
  if (m) {
    const n = +m[2], c = CHAPTER_BY_N[n], intro = m[1] === 'in', art = intro ? STORY_ART.intro[n] : [].concat(STORY_ART.outro[n] || []);
    return put(FILMS[name] && FILMS[name](), cinePages(intro ? c.intro : c.outro), intro ? { k: 'Chapter ' + ROMAN[n] + ', ' + c.place, h: c.title } : { k: 'End of chapter ' + ROMAN[n] }, art);
  }
  const e = epilogue(Save.data.flags || {}), d = Save.data;
  const out = e.pages.map((q, i) => {
    const o = q.m && (d.missions[q.m] || {}).outcome, D = q.m && DECISION_BY_M[q.m];
    return Object.assign({}, FILMS[q.flag](q.yes)[0], { who: q.who, mood: D && !q.yes ? 'gone' : 'calm', k: D ? (o && D.ways[o]) || (q.yes ? D.yes : D.no) : null, h: q.flag === 'verdict' ? e.title : null, lines: cineLines(q.p) });
  });
  out.push(Object.assign({}, FILMS.thanks()[0], { h: 'Cold Bore', lines: ['Thank you for playing.', 'You have found ' + Object.keys(d.endings || {}).length + ' of the ' + ENDINGS.length + ' endings. Any of the five choices can be made again.'] }));
  return out;
}
CB.film = filmShots;
