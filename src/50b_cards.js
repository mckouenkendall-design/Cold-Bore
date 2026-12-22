// ---------------------------------------------------------------------------
// More calling cards (the list and the first twenty are in 39_progress.js and 45_ui_art.js).
// Twelve on the rank track between the old ones, eight for medals, four on Pip's shelf. Most move.
// Each draws itself into a w x h box (a wide banner) with t in seconds.
// ---------------------------------------------------------------------------
[
  { id: 'scopeview', name: 'Through the Glass', how: 'Rank 2', rank: 2 },
  { id: 'tracer', name: 'Tracer Fire', how: 'Rank 6', rank: 6 },
  { id: 'monsoon', name: 'Monsoon Glass', how: 'Rank 10', rank: 10 },
  { id: 'ballistic', name: 'Drop Chart', how: 'Rank 15', rank: 15 },
  { id: 'wolfmoon', name: 'Wolf Moon', how: 'Rank 19', rank: 19 },
  { id: 'dunes', name: 'Heat Haze', how: 'Rank 25', rank: 25 },
  { id: 'ghillie', name: 'In the Ferns', how: 'Rank 30', rank: 30 },
  { id: 'skyline', name: 'Rooftop Ranger', how: 'Rank 35', rank: 35 },
  { id: 'spotter', name: 'Spotter and Shooter', how: 'Rank 40', rank: 40 },
  { id: 'cartridge', name: 'The Round', how: 'Rank 45', rank: 45 },
  { id: 'redline', name: 'Flatline', how: 'Rank 50', rank: 50 },
  { id: 'blackout', name: 'Night Optics', how: 'Rank 55', rank: 55 },
  { id: 'skullcard', name: 'Headhunter', how: 'Medal: Headhunter, second tier', medal: ['heads', 1] },
  { id: 'owl', name: 'Owl Eyes', how: 'Medal: Night Work, second tier', medal: ['dark', 1] },
  { id: 'shattered', name: 'Shattered', how: 'Medal: Glazier, second tier', medal: ['glass', 1] },
  { id: 'brassrain', name: 'Brass Rain', how: 'Medal: Trigger Time, second tier', medal: ['shots', 1] },
  { id: 'allroads', name: 'Every Road', how: 'Medal: Every Ending, top tier', medal: ['endings', 2] },
  { id: 'icewater', name: 'Ice Water', how: 'Medal: Ice Water, second tier', medal: ['still', 1] },
  { id: 'doubletap', name: 'One Line, Two Men', how: 'Medal: Two for One, second tier', medal: ['twofer', 1] },
  { id: 'actofgod', name: 'Act of God', how: 'Medal: Act of God, second tier', medal: ['accident', 1] },
  { id: 'shelfkoi', name: 'Koi Pond', how: 'Pip\'s shelf' },
  { id: 'shelfvapor', name: 'Night Drive', how: 'Pip\'s shelf' },
  { id: 'shelfcamo', name: 'Field Stencil', how: 'Pip\'s shelf' },
  { id: 'shelfgold', name: 'Gold Reserve', how: 'Pip\'s shelf' },
].forEach((c) => {
  COS_CARDS.push({ id: c.id, name: c.name, how: c.how }); COS_CARD_BY_ID[c.id] = COS_CARDS[COS_CARDS.length - 1];
  if (c.rank && !RANK_CARD[c.rank] && !RANK_TINT[c.rank]) RANK_CARD[c.rank] = c.id;
  if (c.medal) { const m = MEDAL_BY_ID[c.medal[0]]; if (m) { m.card = m.card || {}; if (!m.card[c.medal[1]]) m.card[c.medal[1]] = c.id; } }
});
// A medal tier reached before its card existed still pays the card (called when the looks open).
CB.cardsCatchUp = function () {
  const d = Save.data; if (!d || !d.cos) return;
  MEDALS.forEach((m) => { if (!m.card) return; const got = (d.medals || {})[m.id] || 0; for (const k in m.card) if (got > +k) d.cos.cards[m.card[k]] = 1; });
  for (const k in RANK_CARD) if (+k <= (d.rankPaid || 1) || d.prestige) d.cos.cards[RANK_CARD[k]] = 1; // ranks already paid out before these cards existed
};

// ---- small tools ----
const cbStar = (c, x, y, r, a) => { c.globalAlpha = a; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.globalAlpha = 1; };
const cbStars = (c, w, h, n, seed, t, top) => { const R = makeRng(seed); c.fillStyle = '#fff'; for (let i = 0; i < n; i++) { const x = R.f() * w, y = R.f() * h * (top || 0.6), r = R.r(0.4, 1.2), ph = R.f() * 6; cbStar(c, x, y, r, 0.35 + 0.45 * (0.5 + 0.5 * Math.sin((t || 0) * 2 + ph))); } };
const cbMan = (c, x, y, s, col, prone) => { // a stick figure in the game's own style (standing or lying behind a rifle)
  c.strokeStyle = col; c.fillStyle = col; c.lineCap = 'round'; c.lineWidth = s * 0.12;
  if (prone) { c.beginPath(); c.arc(x + s * 0.9, y - s * 0.22, s * 0.16, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x + s * 0.75, y - s * 0.12); c.lineTo(x - s * 0.5, y); c.lineTo(x - s * 1.1, y + s * 0.05); c.stroke(); c.lineWidth = s * 0.07; c.beginPath(); c.moveTo(x + s * 0.5, y - s * 0.2); c.lineTo(x + s * 2.0, y - s * 0.28); c.stroke(); c.fillRect(x + s * 0.65, y - s * 0.42, s * 0.5, s * 0.12); return; }
  c.beginPath(); c.arc(x, y - s * 1.55, s * 0.18, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x, y - s * 1.37); c.lineTo(x, y - s * 0.7); c.moveTo(x, y - s * 0.7); c.lineTo(x - s * 0.25, y); c.moveTo(x, y - s * 0.7); c.lineTo(x + s * 0.25, y); c.moveTo(x, y - s * 1.2); c.lineTo(x - s * 0.3, y - s * 0.85); c.moveTo(x, y - s * 1.2); c.lineTo(x + s * 0.3, y - s * 0.85); c.stroke();
};
const cbReticle = (c, x, y, r, col, lw) => { c.strokeStyle = col; c.lineWidth = lw || 1.2; c.beginPath(); c.arc(x, y, r, 0, TAU); c.moveTo(x - r * 1.3, y); c.lineTo(x - r * 0.18, y); c.moveTo(x + r * 0.18, y); c.lineTo(x + r * 1.3, y); c.moveTo(x, y - r * 1.3); c.lineTo(x, y - r * 0.18); c.moveTo(x, y + r * 0.18); c.lineTo(x, y + r * 1.3); c.stroke(); };

Object.assign(CC_DRAW, {
  // a dusk street seen through the scope, the far figure wobbling in the mirage
  scopeview(c, w, h, t) {
    ccSky(c, w, h, '#f09a5a', '#5a2e4a'); ccBuildings(c, w, h, 31, '#2a1a2a', 'rgba(255,210,140,0.7)', 0.5);
    const cx = w * 0.62, cy = h * 0.55, r = h * 0.62, wob = Math.sin(t * 3) * 1.2;
    cbMan(c, cx + wob, cy + h * 0.28, h * 0.22, '#120c12');
    c.save(); c.fillStyle = '#05060a'; c.beginPath(); c.rect(0, 0, w, h); c.arc(cx, cy, r, 0, TAU, true); c.fill('evenodd');
    const vg = c.createRadialGradient(cx, cy, r * 0.6, cx, cy, r); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.7)'); c.fillStyle = vg; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill(); c.restore();
    cbReticle(c, cx, cy, r * 0.12, 'rgba(10,10,14,0.95)', 1.4); c.fillStyle = 'rgba(10,10,14,0.9)'; for (let i = 1; i <= 4; i++) { c.fillRect(cx - 1, cy + r * 0.12 + i * r * 0.1, 2, 2); c.fillRect(cx - r * 0.12 - i * r * 0.1, cy - 1, 2, 2); }
  },
  // red tracers arcing over a dark valley, a new one every second or so
  tracer(c, w, h, t) {
    ccSky(c, w, h, '#0c0e1a', '#1c1a26'); ccRidge(c, w, h, h * 0.7, 12, 7, '#0a0a10'); ccRidge(c, w, h, h * 0.82, 9, 9, '#050508');
    c.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const u = ((t * 0.9 + k * 0.37) % 1.4) / 1.4, x0 = w * 0.06, y0 = h * 0.8, x1 = w * 0.95, y1 = h * (0.45 + 0.1 * k), px = (q) => lerp(x0, x1, q), py = (q) => lerp(y0, y1, q) - Math.sin(q * Math.PI) * h * 0.35;
      for (let j = 0; j < 8; j++) { const q = u - j * 0.012; if (q < 0 || q > 1) continue; c.strokeStyle = 'rgba(255,' + (90 + j * 10) + ',60,' + (0.9 - j * 0.1) + ')'; c.lineWidth = 2.6 - j * 0.25; c.beginPath(); c.moveTo(px(q), py(q)); c.lineTo(px(q - 0.012), py(q - 0.012)); c.stroke(); }
      if (u < 1) { const g = c.createRadialGradient(px(u), py(u), 0, px(u), py(u), 12); g.addColorStop(0, 'rgba(255,140,90,0.55)'); g.addColorStop(1, 'rgba(255,80,40,0)'); c.fillStyle = g; c.fillRect(px(u) - 12, py(u) - 12, 24, 24); }
    }
    c.fillStyle = 'rgba(160,150,170,0.08)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(w * (0.15 + i * 0.22), h * 0.78, 40, 8, 0, 0, TAU); c.fill(); }
  },
  // rain on a window, a blurred neon street behind it, drops running down
  monsoon(c, w, h, t) {
    ccSky(c, w, h, '#0e1622', '#1a1030'); const R = makeRng(41);
    for (let i = 0; i < 14; i++) { const x = R.f() * w, y = h * R.r(0.3, 0.9), r = R.r(10, 26), col = R.pick(['255,60,140', '60,200,255', '255,190,60', '160,90,255']); const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + col + ',0.55)'); g.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    c.fillStyle = 'rgba(200,220,255,0.06)'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const x = R.f() * w, sp = R.r(8, 30), y = ((R.f() * h + t * sp) % (h + 20)) - 10, r = R.r(1.2, 2.6);
      c.strokeStyle = 'rgba(210,230,255,0.25)'; c.lineWidth = r * 0.6; c.beginPath(); c.moveTo(x, y - sp * 0.9); c.lineTo(x, y); c.stroke();
      c.fillStyle = 'rgba(220,235,255,0.55)'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, TAU); c.fill(); }
  },
  // a range card: grid, the bullet's curve dropping, the marks, a cut-away round
  ballistic(c, w, h) {
    ccSky(c, w, h, '#123a6a', '#0c2a52'); c.strokeStyle = 'rgba(200,225,255,0.14)'; c.lineWidth = 1;
    for (let x = 0; x < w; x += 12) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 12) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.strokeStyle = 'rgba(220,235,255,0.9)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(w * 0.06, h * 0.3); for (let i = 0; i <= 30; i++) { const u = i / 30; c.lineTo(w * (0.06 + 0.88 * u), h * (0.3 + 0.5 * u * u)); } c.stroke();
    c.setLineDash([3, 4]); c.beginPath(); c.moveTo(w * 0.06, h * 0.3); c.lineTo(w * 0.94, h * 0.3); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(220,235,255,0.85)'; c.font = '700 ' + Math.round(h * 0.11) + 'px monospace';
    [[0.3, '300'], [0.55, '600'], [0.8, '900']].forEach((q) => { const u = (q[0] - 0.06) / 0.88, y = h * (0.3 + 0.5 * u * u); c.beginPath(); c.arc(w * q[0], y, 2.5, 0, TAU); c.fill(); c.fillText(q[1] + ' m', w * q[0] + 5, y - 5); });
    const bx = w * 0.12, by = h * 0.72, L = w * 0.16, R2 = h * 0.07; c.fillStyle = '#d9b25a'; c.fillRect(bx, by - R2, L * 0.6, R2 * 2); c.fillStyle = '#b8743a'; c.beginPath(); c.moveTo(bx + L * 0.6, by - R2 * 0.85); c.quadraticCurveTo(bx + L, by - R2 * 0.3, bx + L * 1.05, by); c.quadraticCurveTo(bx + L, by + R2 * 0.3, bx + L * 0.6, by + R2 * 0.85); c.fill();
  },
  // a huge low moon, a lone figure on the ridge in front of it, stars that twinkle
  wolfmoon(c, w, h, t) {
    ccSky(c, w, h, '#060a1a', '#1a2440'); cbStars(c, w, h, 40, 19, t);
    const mx = w * 0.66, my = h * 0.58, mr = h * 0.42; const g = c.createRadialGradient(mx, my, mr * 0.9, mx, my, mr * 1.8); g.addColorStop(0, 'rgba(230,230,210,0.35)'); g.addColorStop(1, 'rgba(230,230,210,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ecebdc'; c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fill(); c.fillStyle = 'rgba(160,160,150,0.35)'; [[-0.3, -0.2, 0.18], [0.25, 0.1, 0.12], [-0.05, 0.35, 0.1], [0.35, -0.35, 0.08]].forEach((q) => { c.beginPath(); c.arc(mx + q[0] * mr, my + q[1] * mr, q[2] * mr, 0, TAU); c.fill(); });
    ccRidge(c, w, h, h * 0.86, 6, 23, '#05060c'); cbMan(c, mx - mr * 0.2, h * 0.86, h * 0.2, '#05060c'); c.strokeStyle = '#05060c'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(mx - mr * 0.2 - h * 0.04, h * 0.86 - h * 0.3); c.lineTo(mx - mr * 0.2 + h * 0.06, h * 0.86 - h * 0.05); c.stroke();
  },
  // a desert at noon, the air above the sand rippling, a figure far off
  dunes(c, w, h, t) {
    ccSky(c, w, h, '#f4e4c0', '#e8c890'); c.fillStyle = 'rgba(255,255,240,0.85)'; c.beginPath(); c.arc(w * 0.2, h * 0.22, h * 0.1, 0, TAU); c.fill();
    for (let k = 0; k < 3; k++) { c.fillStyle = ['#d8a868', '#c89050', '#b07a40'][k]; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 6) c.lineTo(x, h * (0.55 + k * 0.13) + Math.sin(x * 0.02 + k * 2) * h * 0.06); c.lineTo(w, h); c.fill(); }
    cbMan(c, w * 0.72, h * 0.6, h * 0.08, '#3a2a1a');
    c.fillStyle = 'rgba(255,250,235,0.18)'; for (let y = h * 0.45; y < h * 0.7; y += 3) { const dx = Math.sin(y * 0.4 + t * 6) * 2; c.fillRect(dx, y, w, 1); }
  },
  // forest floor up close: ferns, and among them a lens that catches the light now and then
  ghillie(c, w, h, t) {
    ccSky(c, w, h, '#2a3a1e', '#141c0e'); const R = makeRng(30);
    for (let i = 0; i < 26; i++) { const x = R.f() * w, y = h * R.r(0.3, 1.1), L = R.r(20, 50), a = R.r(-2.2, -0.9), col = R.pick(['#3e5a26', '#4e6e30', '#2e4a1c', '#5a7a36']); c.strokeStyle = col; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L; c.quadraticCurveTo(x + Math.cos(a + 0.4) * L * 0.6, y + Math.sin(a + 0.4) * L * 0.6, ex, ey); c.stroke();
      for (let j = 1; j < 9; j++) { const u = j / 9, px = lerp(x, ex, u), py = lerp(y, ey, u), ll = L * 0.25 * (1 - u); c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a - 1.2) * ll, py + Math.sin(a - 1.2) * ll); c.moveTo(px, py); c.lineTo(px + Math.cos(a + 1.2) * ll, py + Math.sin(a + 1.2) * ll); c.stroke(); } }
    const lx = w * 0.58, ly = h * 0.55; c.fillStyle = '#0a0c08'; c.beginPath(); c.ellipse(lx, ly, h * 0.09, h * 0.07, 0, 0, TAU); c.fill(); c.fillStyle = '#1a3a5a'; c.beginPath(); c.ellipse(lx, ly, h * 0.06, h * 0.05, 0, 0, TAU); c.fill();
    const gl = Math.max(0, Math.sin(t * 1.3)) ** 8; if (gl > 0.01) { c.strokeStyle = 'rgba(255,255,240,' + gl + ')'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(lx - h * 0.3 * gl, ly); c.lineTo(lx + h * 0.3 * gl, ly); c.moveTo(lx, ly - h * 0.18 * gl); c.lineTo(lx, ly + h * 0.18 * gl); c.stroke(); c.fillStyle = 'rgba(255,255,240,' + gl + ')'; c.beginPath(); c.arc(lx - h * 0.015, ly - h * 0.015, h * 0.02, 0, TAU); c.fill(); }
  },
  // a city at night from a roof: aircraft lights blinking, a red laser dot crossing the windows
  skyline(c, w, h, t) {
    ccSky(c, w, h, '#0a0e22', '#24183a'); cbStars(c, w, h, 20, 35, t, 0.4); ccBuildings(c, w, h, 35, '#0c0c18', 'rgba(255,220,150,0.65)', 0.7);
    for (let i = 0; i < 3; i++) { const on = Math.sin(t * 3 + i * 2) > 0.6; if (on) { c.fillStyle = '#ff3a3a'; c.beginPath(); c.arc(w * (0.2 + i * 0.3), h * (0.25 + (i % 2) * 0.1), 2, 0, TAU); c.fill(); } }
    const lx = w * (0.15 + 0.7 * (0.5 + 0.5 * Math.sin(t * 0.6))), ly = h * (0.55 + 0.1 * Math.sin(t * 1.1)); const g = c.createRadialGradient(lx, ly, 0, lx, ly, 8); g.addColorStop(0, 'rgba(255,40,40,1)'); g.addColorStop(1, 'rgba(255,40,40,0)'); c.fillStyle = g; c.fillRect(lx - 8, ly - 8, 16, 16);
    c.fillStyle = '#05050a'; c.fillRect(0, h * 0.86, w, h * 0.14); cbMan(c, w * 0.1, h * 0.86, h * 0.12, '#05050a', true);
  },
  // two men lying on a ridge at sunrise: the shooter and the spotter beside him
  spotter(c, w, h) {
    ccSky(c, w, h, '#ffb070', '#3a3a6a'); c.fillStyle = 'rgba(255,230,180,0.9)'; c.beginPath(); c.arc(w * 0.75, h * 0.72, h * 0.18, Math.PI, TAU); c.fill();
    ccRidge(c, w, h, h * 0.68, 8, 40, '#4a3a5a'); c.fillStyle = '#140e18'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.78); c.quadraticCurveTo(w * 0.4, h * 0.7, w * 0.7, h * 0.8); c.lineTo(w, h * 0.86); c.lineTo(w, h); c.fill();
    cbMan(c, w * 0.32, h * 0.76, h * 0.13, '#140e18', true); cbMan(c, w * 0.18, h * 0.79, h * 0.12, '#140e18', true); c.fillStyle = '#140e18'; c.fillRect(w * 0.18 + h * 0.1, h * 0.79 - h * 0.08, h * 0.12, h * 0.05);
  },
  // one round, side on and huge, with light running along the brass
  cartridge(c, w, h, t) {
    ccSky(c, w, h, '#1a140e', '#0a0806'); const y = h * 0.5, x0 = w * 0.1, L = w * 0.8, R2 = h * 0.18;
    const g = c.createLinearGradient(0, y - R2, 0, y + R2); g.addColorStop(0, '#fff0b8'); g.addColorStop(0.3, '#e0b048'); g.addColorStop(0.7, '#8a6418'); g.addColorStop(1, '#4a340a');
    c.fillStyle = g; c.fillRect(x0, y - R2, L * 0.62, R2 * 2); c.beginPath(); c.moveTo(x0 + L * 0.62, y - R2); c.lineTo(x0 + L * 0.7, y - R2 * 0.6); c.lineTo(x0 + L * 0.7, y + R2 * 0.6); c.lineTo(x0 + L * 0.62, y + R2); c.fill();
    const g2 = c.createLinearGradient(0, y - R2, 0, y + R2); g2.addColorStop(0, '#f0a878'); g2.addColorStop(0.4, '#b8643a'); g2.addColorStop(1, '#4a2410'); c.fillStyle = g2; c.beginPath(); c.moveTo(x0 + L * 0.7, y - R2 * 0.6); c.quadraticCurveTo(x0 + L * 0.95, y - R2 * 0.3, x0 + L, y); c.quadraticCurveTo(x0 + L * 0.95, y + R2 * 0.3, x0 + L * 0.7, y + R2 * 0.6); c.fill();
    c.fillStyle = '#6a4a10'; c.fillRect(x0, y - R2 * 1.05, L * 0.03, R2 * 2.1); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x0 + L * 0.05, y - R2, 1.5, R2 * 2);
    const u = ((t * 0.3) % 1.4) - 0.2, bx = x0 + L * u, sg = c.createLinearGradient(bx - 20, 0, bx + 20, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,250,220,0.55)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.save(); c.beginPath(); c.rect(x0, y - R2, L, R2 * 2); c.clip(); c.globalCompositeOperation = 'lighter'; c.fillStyle = sg; c.fillRect(bx - 20, 0, 40, h); c.restore();
  },
  // a heart monitor whose beat runs out to a flat line under the crosshair
  redline(c, w, h, t) {
    ccSky(c, w, h, '#06100c', '#020604'); c.strokeStyle = 'rgba(40,255,140,0.08)'; c.lineWidth = 1; for (let x = 0; x < w; x += 10) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 10) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    const head = ((t * 0.35) % 1.25) * w, y0 = h * 0.55; c.strokeStyle = '#3cff96'; c.lineWidth = 1.8; c.shadowColor = '#3cff96'; c.shadowBlur = 6; c.beginPath();
    for (let x = 0; x <= Math.min(w, head); x += 2) { const u = x / w, beat = u < 0.6 ? ((x % 60) > 20 && (x % 60) < 34 ? [0, -0.35, 0.5, -0.15, 0][Math.floor(((x % 60) - 20) / 3)] || 0 : 0) : 0; c.lineTo(x, y0 + beat * h); } c.stroke(); c.shadowBlur = 0;
    cbReticle(c, w * 0.8, y0, h * 0.14, 'rgba(255,80,70,0.9)', 1.3);
  },
  // the world in night-vision green: grain, a scan line, a figure lit by the IR
  blackout(c, w, h, t) {
    ccSky(c, w, h, '#0a2a10', '#04140a'); ccBuildings(c, w, h, 55, '#062010', 'rgba(140,255,140,0.35)', 0.6); cbMan(c, w * 0.6, h * 0.92, h * 0.25, '#b0ffb0');
    const R = makeRng(Math.floor(t * 20)); c.fillStyle = 'rgba(180,255,180,0.12)'; for (let i = 0; i < 160; i++) c.fillRect(R.f() * w, R.f() * h, 1, 1);
    const sy = ((t * 30) % (h + 20)) - 10; c.fillStyle = 'rgba(180,255,180,0.08)'; c.fillRect(0, sy, w, 6);
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.beginPath(); c.rect(0, 0, w, h); c.ellipse(w * 0.5, h * 0.5, w * 0.48, h * 0.62, 0, 0, TAU, true); c.fill('evenodd');
  },
  // a skull in gold lines with a crosshair over its brow
  skullcard(c, w, h) {
    ccSky(c, w, h, '#1a1414', '#080606'); const x = w * 0.5, y = h * 0.48, s = h * 0.32;
    c.strokeStyle = '#e0b84a'; c.lineWidth = 1.6; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(x + Math.cos((i / 12) * TAU) * s * 1.5, y + Math.sin((i / 12) * TAU) * s * 1.5); c.lineTo(x + Math.cos((i / 12) * TAU) * s * 2.6, y + Math.sin((i / 12) * TAU) * s * 2.6); c.stroke(); }
    c.fillStyle = '#efe6d0'; c.beginPath(); c.arc(x, y - s * 0.15, s, Math.PI * 0.95, Math.PI * 2.05); c.lineTo(x + s * 0.7, y + s * 0.55); c.lineTo(x - s * 0.7, y + s * 0.55); c.closePath(); c.fill(); c.fillRect(x - s * 0.45, y + s * 0.5, s * 0.9, s * 0.35);
    c.fillStyle = '#120c0c'; c.beginPath(); c.ellipse(x - s * 0.38, y + s * 0.05, s * 0.24, s * 0.28, 0, 0, TAU); c.ellipse(x + s * 0.38, y + s * 0.05, s * 0.24, s * 0.28, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x, y + s * 0.3); c.lineTo(x - s * 0.1, y + s * 0.48); c.lineTo(x + s * 0.1, y + s * 0.48); c.fill();
    for (let i = -2; i <= 2; i++) c.fillRect(x + i * s * 0.17 - 0.8, y + s * 0.55, 1.6, s * 0.28);
    cbReticle(c, x, y - s * 0.55, s * 0.28, '#ff4a3a', 1.6);
  },
  // an owl on a branch against the moon, its eyes catching the light
  owl(c, w, h, t) {
    ccSky(c, w, h, '#0a1020', '#18223a'); cbStars(c, w, h, 24, 77, t); c.fillStyle = '#e8e6d4'; c.beginPath(); c.arc(w * 0.3, h * 0.42, h * 0.3, 0, TAU); c.fill();
    c.strokeStyle = '#05070c'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, h * 0.82); c.quadraticCurveTo(w * 0.5, h * 0.74, w, h * 0.9); c.stroke();
    const ox = w * 0.62, oy = h * 0.55, s = h * 0.24; c.fillStyle = '#05070c'; c.beginPath(); c.ellipse(ox, oy, s * 0.55, s * 0.8, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(ox - s * 0.5, oy - s * 0.6); c.lineTo(ox - s * 0.35, oy - s * 1.05); c.lineTo(ox - s * 0.1, oy - s * 0.7); c.moveTo(ox + s * 0.5, oy - s * 0.6); c.lineTo(ox + s * 0.35, oy - s * 1.05); c.lineTo(ox + s * 0.1, oy - s * 0.7); c.fill();
    const blink = (t % 4) < 0.15 ? 0.15 : 1; c.fillStyle = '#ffcc33'; [-1, 1].forEach((d) => { c.beginPath(); c.ellipse(ox + d * s * 0.22, oy - s * 0.35, s * 0.15, s * 0.15 * blink, 0, 0, TAU); c.fill(); }); c.fillStyle = '#000'; [-1, 1].forEach((d) => { c.beginPath(); c.ellipse(ox + d * s * 0.22, oy - s * 0.35, s * 0.06, s * 0.06 * blink, 0, 0, TAU); c.fill(); });
  },
  // a window pane holed by a round, cracks running out in rings and spokes, light splitting in them
  shattered(c, w, h) {
    ccSky(c, w, h, '#3a5a7a', '#14243a'); const x = w * 0.55, y = h * 0.5, R = makeRng(88);
    c.strokeStyle = 'rgba(230,245,255,0.75)'; c.lineWidth = 1;
    const spokes = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + R.r(-0.15, 0.15), L = R.r(w * 0.25, w * 0.6); spokes.push(a); c.beginPath(); c.moveTo(x, y); let px = x, py = y; for (let k = 1; k <= 6; k++) { px = x + Math.cos(a + R.r(-0.05, 0.05)) * L * k / 6; py = y + Math.sin(a + R.r(-0.05, 0.05)) * L * k / 6; c.lineTo(px, py); } c.stroke(); }
    for (let r = 1; r <= 4; r++) { c.beginPath(); spokes.forEach((a, i) => { const rr = r * h * 0.12 * R.r(0.85, 1.15), px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; if (i) c.lineTo(px, py); else c.moveTo(px, py); }); c.closePath(); c.globalAlpha = 0.6 - r * 0.1; c.stroke(); } c.globalAlpha = 1;
    ['#ff8080', '#80ff80', '#8080ff'].forEach((col, i) => { c.strokeStyle = col; c.globalAlpha = 0.25; c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + w * 0.4 + i, y - h * 0.2); c.stroke(); }); c.globalAlpha = 1;
    c.fillStyle = '#05080c'; c.beginPath(); c.arc(x, y, 3.5, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(x, y, 6, 0, TAU); c.stroke();
  },
  // empty cases tumbling down in slow motion, catching the light as they turn
  brassrain(c, w, h, t) {
    ccSky(c, w, h, '#1a1612', '#0a0806'); const R = makeRng(14);
    for (let i = 0; i < 16; i++) { const x = R.f() * w, sp = R.r(10, 22), y = ((R.f() * (h + 40) + t * sp) % (h + 40)) - 20, a = t * R.r(0.8, 2) + R.f() * 6, L = R.r(10, 16);
      c.save(); c.translate(x, y); c.rotate(a); const g = c.createLinearGradient(0, -3, 0, 3); g.addColorStop(0, '#fff0b0'); g.addColorStop(0.5, '#d4a23a'); g.addColorStop(1, '#6a4a10'); c.fillStyle = g; c.fillRect(-L / 2, -2.6, L, 5.2); c.fillStyle = '#8a6418'; c.fillRect(-L / 2, -3, 1.6, 6); c.fillStyle = '#1a1208'; c.fillRect(L / 2 - 1, -1.6, 1, 3.2); c.restore(); }
  },
  // a road forking four ways under a storm, a signpost with blank arms
  allroads(c, w, h, t) {
    ccSky(c, w, h, '#2a2e3a', '#4a4a50'); if (Math.sin(t * 1.7) > 0.96) { c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, 0, w, h); }
    c.fillStyle = '#2a2a24'; c.fillRect(0, h * 0.7, w, h * 0.3); c.fillStyle = '#6a6458';
    [-0.9, -0.3, 0.3, 0.9].forEach((d) => { c.beginPath(); c.moveTo(w * 0.5 - 6, h); c.lineTo(w * 0.5 + 6, h); c.lineTo(w * 0.5 + d * w * 0.4 + 2, h * 0.7); c.lineTo(w * 0.5 + d * w * 0.4 - 2, h * 0.7); c.fill(); });
    c.fillStyle = '#1a140e'; c.fillRect(w * 0.5 - 1.5, h * 0.25, 3, h * 0.55); [[-1, 0.3], [1, 0.38], [-1, 0.46], [1, 0.54]].forEach((q) => { c.save(); c.translate(w * 0.5, h * q[1]); c.rotate(q[0] * 0.08); c.fillRect(q[0] > 0 ? 0 : -h * 0.3, -3, h * 0.3, 6); c.restore(); });
  },
  // a frozen lake, breath fog drifting, the crosshair steady on a far figure
  icewater(c, w, h, t) {
    ccSky(c, w, h, '#b8d0e4', '#e8f0f6'); ccRidge(c, w, h, h * 0.5, 10, 61, '#8aa0b8'); c.fillStyle = '#d8e8f4'; c.fillRect(0, h * 0.62, w, h * 0.38);
    c.strokeStyle = 'rgba(120,150,180,0.35)'; c.lineWidth = 1; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(w * i * 0.18, h * 0.7); c.lineTo(w * (i * 0.18 + 0.1), h * 0.95); c.stroke(); }
    cbMan(c, w * 0.7, h * 0.64, h * 0.1, '#2a3440'); cbReticle(c, w * 0.7, h * 0.56, h * 0.12, 'rgba(20,24,30,0.9)', 1.3);
    const f = 0.5 + 0.5 * Math.sin(t * 0.8); const g = c.createRadialGradient(w * 0.15, h * 0.6, 0, w * 0.15, h * 0.6, h * 0.5); g.addColorStop(0, 'rgba(255,255,255,' + (0.5 * f) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  },
  // two men in a line, one round's dotted path through both
  doubletap(c, w, h) {
    ccSky(c, w, h, '#2a2236', '#120e18'); ccBuildings(c, w, h, 12, '#0c0a12', null, 0.4);
    cbMan(c, w * 0.55, h * 0.9, h * 0.32, '#e8e0f0'); cbMan(c, w * 0.75, h * 0.9, h * 0.32, '#e8e0f0');
    c.strokeStyle = '#ff5a4a'; c.lineWidth = 1.6; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(0, h * 0.42); c.lineTo(w, h * 0.42); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#ff5a4a'; [0.55, 0.75].forEach((u) => { c.beginPath(); c.arc(w * u, h * 0.42, 3, 0, TAU); c.fill(); });
  },
  // lightning striking a crane over the harbour, the sky flashing white
  actofgod(c, w, h, t) {
    const fl = (t % 3.2) < 0.18; ccSky(c, w, h, fl ? '#8a8ab0' : '#141826', fl ? '#c0c0e0' : '#262c40');
    c.fillStyle = '#05070c'; c.fillRect(0, h * 0.85, w, h * 0.15); c.fillRect(w * 0.6, h * 0.25, 4, h * 0.6); c.fillRect(w * 0.42, h * 0.25, w * 0.32, 3); c.strokeStyle = '#05070c'; c.lineWidth = 1; c.beginPath(); c.moveTo(w * 0.47, h * 0.26); c.lineTo(w * 0.47, h * 0.5); c.stroke();
    if (fl) { c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.shadowColor = '#b0b0ff'; c.shadowBlur = 10; c.beginPath(); let x = w * 0.66, y = 0; c.moveTo(x, y); const R = makeRng(Math.floor(t / 3.2)); while (y < h * 0.25) { x += R.r(-8, 8); y += R.r(4, 9); c.lineTo(x, y); } c.lineTo(w * 0.61, h * 0.25); c.stroke(); c.shadowBlur = 0; }
  },
  // koi circling in a dark pond, ripples spreading
  shelfkoi(c, w, h, t) {
    ccSky(c, w, h, '#0c2a3a', '#06141e');
    for (let r = 0; r < 3; r++) { const rr = ((t * 12 + r * 25) % 75); c.strokeStyle = 'rgba(160,220,240,' + (0.35 * (1 - rr / 75)) + ')'; c.lineWidth = 1; c.beginPath(); c.ellipse(w * 0.3, h * 0.4, rr, rr * 0.4, 0, 0, TAU); c.stroke(); }
    [['#ff7a2a', 0], ['#f4f0e8', 2.1], ['#e83a2a', 4.2]].forEach((q, i) => { const a = t * 0.5 + q[1], fx = w * 0.5 + Math.cos(a) * w * 0.3, fy = h * 0.5 + Math.sin(a) * h * 0.28;
      c.save(); c.translate(fx, fy); c.rotate(a + Math.PI / 2); c.fillStyle = q[0]; c.beginPath(); c.ellipse(0, 0, 12, 5, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-10, 0); c.lineTo(-18, -5 + Math.sin(t * 8 + i) * 2); c.lineTo(-18, 5 + Math.sin(t * 8 + i) * 2); c.fill(); if (i !== 1) { c.fillStyle = '#f4f0e8'; c.beginPath(); c.arc(3, -1, 2.4, 0, TAU); c.fill(); } c.restore(); });
    c.fillStyle = 'rgba(60,140,80,0.8)'; [[0.85, 0.25], [0.12, 0.8]].forEach((q) => { c.beginPath(); c.arc(w * q[0], h * q[1], 12, 0.3, TAU); c.lineTo(w * q[0], h * q[1]); c.fill(); });
  },
  // a night drive: a striped sun setting behind a scrolling neon grid
  shelfvapor(c, w, h, t) {
    ccSky(c, w, h, '#12082a', '#3a1048'); const sx = w * 0.5, sy = h * 0.62, sr = h * 0.42; const g = c.createLinearGradient(0, sy - sr, 0, sy); g.addColorStop(0, '#ffd23a'); g.addColorStop(1, '#ff3a8a'); c.fillStyle = g;
    c.save(); c.beginPath(); c.arc(sx, sy, sr, Math.PI, TAU); c.clip(); c.fillRect(sx - sr, sy - sr, sr * 2, sr); c.fillStyle = '#2a0c3a'; for (let i = 0; i < 6; i++) c.fillRect(sx - sr, sy - sr * 0.45 + i * sr * 0.09, sr * 2, i * 0.8 + 1); c.restore();
    c.fillStyle = '#0c0418'; c.fillRect(0, sy, w, h - sy); c.strokeStyle = '#ff3af0'; c.lineWidth = 1;
    for (let i = -10; i <= 10; i++) { c.beginPath(); c.moveTo(sx + i * 6, sy); c.lineTo(sx + i * w * 0.12, h); c.stroke(); }
    for (let k = 0; k < 7; k++) { const u = ((k + (t * 0.8) % 1) / 7), y = sy + (h - sy) * u * u; c.globalAlpha = u; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.globalAlpha = 1;
  },
  // woodland camouflage with a sprayed stencil of a crosshair and the rifle's name
  shelfcamo(c, w, h) {
    ccSky(c, w, h, '#5a6a3a', '#4a5a30'); const R = makeRng(5); ['#3a4a26', '#6a5a3a', '#1e2416'].forEach((col) => { c.fillStyle = col; for (let i = 0; i < 9; i++) { const x = R.f() * w, y = R.f() * h; c.beginPath(); c.ellipse(x, y, R.r(14, 30), R.r(6, 14), R.r(-0.4, 0.4), 0, TAU); c.fill(); } });
    c.fillStyle = 'rgba(230,225,200,0.85)'; c.font = '900 ' + Math.round(h * 0.26) + 'px ' + '"Arial Black","Helvetica Neue",Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('COLD BORE', w * 0.58, h * 0.5);
    cbReticle(c, w * 0.14, h * 0.5, h * 0.2, 'rgba(230,225,200,0.85)', 2.2);
  },
  // stacked gold bars, a glint running along the top one
  shelfgold(c, w, h, t) {
    ccSky(c, w, h, '#1a140a', '#0a0804'); const bw = w * 0.2, bh = h * 0.16;
    const bar = (x, y) => { const g = c.createLinearGradient(0, y, 0, y + bh); g.addColorStop(0, '#fff2b0'); g.addColorStop(0.4, '#e0b040'); g.addColorStop(1, '#7a5410'); c.fillStyle = g; c.beginPath(); c.moveTo(x + bw * 0.12, y); c.lineTo(x + bw * 0.88, y); c.lineTo(x + bw, y + bh); c.lineTo(x, y + bh); c.fill(); c.strokeStyle = 'rgba(80,50,8,0.6)'; c.lineWidth = 1; c.stroke(); };
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) bar(w * 0.2 + i * bw * 1.02 + r * bw * 0.51, h * 0.78 - (r + 1) * bh);
    const u = ((t * 0.4) % 1.5) - 0.25, gx = w * 0.2 + bw * 1.02 + u * bw; const sg = c.createLinearGradient(gx - 10, 0, gx + 10, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,240,0.7)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalCompositeOperation = 'lighter'; c.fillStyle = sg; c.fillRect(gx - 10, h * 0.78 - 3 * bh, 20, bh); c.globalCompositeOperation = 'source-over';
  },
});
{ const old = CB.cardMoves, moving = { scopeview: 1, tracer: 1, monsoon: 1, wolfmoon: 1, dunes: 1, ghillie: 1, skyline: 1, cartridge: 1, redline: 1, blackout: 1, owl: 1, brassrain: 1, allroads: 1, icewater: 1, actofgod: 1, shelfkoi: 1, shelfvapor: 1, shelfgold: 1 };
  CB.cardMoves = function (id) { return !!moving[id] || old(id); }; }
CB.COS_CARDS = COS_CARDS;

// ---- the plain ones, drawn again -----------------------------------------------------------------
// Your name and badge sit over the left half of a card, so what each one is about stands to the right.
// One of the game's own people, h high with feet at (x, y).
const cbFig = (c, x, y, h, look, anim, face, t, o) => {
  o = o || {}; const k = h / 1.85, A = { id: 'cb' + anim, x: 0, y: 0, face: face || 1, faceS: face || 1, anim, animCur: anim, idle: anim, look: look || {}, t: t || 0, ph: o.ph || 0, seed: 2, state: 'calm', role: 'civ' };
  c.save(); c.translate(x, y); c.scale(k, -k); drawFigure(c, A, { px: 1 / k, ink: o.ink || '#0b0d12', rim: o.rim || null, light: 1, t: t || 0, wind: o.wind || 0, haze: 0, gore: false, smoke: 'rgba(220,225,232,0.35)' }); c.restore();
};
const cbGlow = (c, x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
const cbPoly = (c, col, p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const cbSky3 = (c, w, h, a, b, d) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(0.55, b); g.addColorStop(1, d); c.fillStyle = g; c.fillRect(0, 0, w, h); };
// Light lying on water in broken strokes under something bright at x.
const cbShine = (c, x, y0, y1, wd, col, t, seed) => { const R = makeRng(seed || 3); c.fillStyle = col; for (let y = y0; y < y1; y += 2.6) { const u = (y - y0) / (y1 - y0), n = wd * (0.35 + u) * (0.6 + 0.4 * Math.sin(y * 1.7 + (t || 0) * 2)); c.fillRect(x - n + (R.f() - 0.5) * wd * 0.5, y, n * 2 * (0.5 + R.f() * 0.5), 1.2); } };
Object.assign(CC_DRAW, {
  // brushed steel with a reticle engraved in it
  plain(c, w, h) {
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#313b48'); g.addColorStop(0.55, '#4b5767'); g.addColorStop(0.72, '#5d6a7b'); g.addColorStop(1, '#2b3440'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const R = makeRng(7); for (let i = 0; i < 70; i++) { c.fillStyle = R.f() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)'; c.fillRect(R.f() * w * 0.8 - 10, R.f() * h, w * R.r(0.15, 0.5), 0.8); }
    const x = w * 0.79, y = h * 0.5, r = h * 0.34; [[1, 'rgba(255,255,255,0.22)'], [0, 'rgba(12,16,22,0.75)']].forEach((q) => { c.save(); c.translate(0, q[0]); cbReticle(c, x, y, r, q[1], 1.5); c.lineWidth = 1; c.beginPath(); for (let i = 1; i < 5; i++) { const d = r * 0.18 + (r * 0.8 * i) / 5; c.moveTo(x - 2.5, y + d); c.lineTo(x + 2.5, y + d); c.moveTo(x - d, y - 2.5); c.lineTo(x - d, y + 2.5); c.moveTo(x + d, y - 2.5); c.lineTo(x + d, y + 2.5); } c.stroke(); c.restore(); });
    [[5, 5], [w - 5, 5], [5, h - 5], [w - 5, h - 5]].forEach((q) => { c.fillStyle = 'rgba(10,14,20,0.6)'; c.beginPath(); c.arc(q[0], q[1], 1.7, 0, TAU); c.fill(); });
  },
  // the docks at dusk: a ship with its lights on, cranes, a low sun and its road across the water
  harbour(c, w, h, t) {
    cbSky3(c, w, h, '#2e2a54', '#a8566a', '#ff9d4c'); const sx = w * 0.62, wy = h * 0.72; cbGlow(c, sx, h * 0.6, h * 0.9, '#ffc27a', 0.55); c.fillStyle = '#ffe2a8'; c.beginPath(); c.arc(sx, h * 0.6, h * 0.13, 0, TAU); c.fill();
    c.fillStyle = 'rgba(70,40,70,0.55)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(w * (0.2 + i * 0.24), h * (0.2 + (i % 2) * 0.12), w * 0.13, h * 0.03, 0, 0, TAU); c.fill(); }
    { const R = makeRng(23); c.fillStyle = '#6a3c56'; for (let x = -4; x < w; ) { const bw = R.r(10, 26), bh = h * R.r(0.05, 0.17) * (Math.abs(x + bw / 2 - sx) < h * 0.35 ? 0.35 : 1); c.fillRect(x, wy - bh, bw - 1, bh + 2); x += bw; } }
    const g = c.createLinearGradient(0, wy, 0, h); g.addColorStop(0, '#8a4a5a'); g.addColorStop(1, '#251b36'); c.fillStyle = g; c.fillRect(0, wy, w, h - wy); cbShine(c, sx, wy + 1, h, h * 0.16, 'rgba(255,208,130,0.75)', t);
    const k = '#191324', crane = (x, s, d) => { c.strokeStyle = k; c.lineCap = 'butt'; c.lineWidth = h * 0.035; c.beginPath(); c.moveTo(x, wy + 2); c.lineTo(x, h * 0.14); c.moveTo(x + s * 0.2 * d, wy + 2); c.lineTo(x + s * 0.2 * d, h * 0.2); c.stroke(); c.lineWidth = h * 0.028; c.beginPath(); c.moveTo(x - s * 0.4 * d, h * 0.2); c.lineTo(x + s * d, h * 0.2); c.moveTo(x, h * 0.05); c.lineTo(x + s * d, h * 0.2); c.moveTo(x, h * 0.05); c.lineTo(x - s * 0.4 * d, h * 0.2); c.stroke(); c.lineWidth = 0.9; const hx = x + s * 0.72 * d; c.beginPath(); c.moveTo(hx, h * 0.2); c.lineTo(hx, h * 0.42); c.stroke(); c.fillStyle = k; c.fillRect(hx - h * 0.07, h * 0.42, h * 0.14, h * 0.07); };
    crane(w * 0.9, w * 0.13, -1); crane(w * 0.12, w * 0.15, 1);
    cbPoly(c, '#20182e', [w * 0.68, h * 0.62, w * 0.99, h * 0.62, w * 0.97, h * 0.77, w * 0.71, h * 0.77]); c.fillStyle = '#20182e'; c.fillRect(w * 0.89, h * 0.44, w * 0.06, h * 0.2); [['#8a3a34', 0], ['#3a5a72', 1], ['#a0703a', 2], ['#4a6a4a', 3]].forEach((q) => { c.fillStyle = q[0]; c.fillRect(w * (0.72 + q[1] * 0.041), h * (q[1] % 2 ? 0.5 : 0.56), w * 0.039, h * (q[1] % 2 ? 0.12 : 0.06)); });
    c.fillStyle = '#ffd98a'; for (let i = 0; i < 4; i++) c.fillRect(w * (0.897 + i * 0.013), h * 0.49, 1.6, 1.6); const b = 0.5 + 0.5 * Math.sin((t || 0) * 2.4); c.fillStyle = 'rgba(255,80,60,' + b.toFixed(2) + ')'; c.beginPath(); c.arc(w * 0.92, h * 0.41, 1.5, 0, TAU); c.fill();
  },
  // the Ashlocks at first light: the top of the big one lit, pines, a cable car going up
  ashlock(c, w, h, t) {
    cbSky3(c, w, h, '#3a5a94', '#e2a9a0', '#ffdcb4'); const px = w * 0.68; ccRidge(c, w, h, h * 0.5, 16, 14, '#93a0bf');
    cbPoly(c, '#5b6a8c', [px - w * 0.3, h, px - w * 0.13, h * 0.42, px - w * 0.09, h * 0.46, px, h * 0.07, px + w * 0.07, h * 0.34, px + w * 0.11, h * 0.31, px + w * 0.3, h]);
    cbPoly(c, '#ffd9c0', [px, h * 0.07, px + w * 0.07, h * 0.34, px + w * 0.05, h * 0.4, px + w * 0.028, h * 0.31, px + w * 0.012, h * 0.42, px - w * 0.004, h * 0.3]); cbPoly(c, '#c6d0e4', [px, h * 0.07, px - w * 0.004, h * 0.3, px - w * 0.026, h * 0.38, px - w * 0.034, h * 0.31, px - w * 0.055, h * 0.36]);
    c.fillStyle = 'rgba(255,232,214,0.35)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(w * (0.25 + i * 0.3) + Math.sin((t || 0) * 0.1 + i) * 8, h * 0.68, w * 0.2, h * 0.06, 0, 0, TAU); c.fill(); }
    const R = makeRng(12), row = (y, s, col) => { c.fillStyle = col; for (let x = -4; x < w + 6; x += s * 0.55) { const hh = s * R.r(0.8, 1.35), yy = y + Math.sin(x * 0.03) * h * 0.05; c.beginPath(); c.moveTo(x, yy - hh); c.lineTo(x + s * 0.32, yy + s * 0.2); c.lineTo(x - s * 0.32, yy + s * 0.2); c.fill(); } c.fillRect(0, y + h * 0.02, w, h); }; row(h * 0.84, h * 0.15, '#3c5268'); row(h * 0.98, h * 0.2, '#1b2a34');
    c.strokeStyle = 'rgba(24,30,44,0.8)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(0, h * 0.66); c.lineTo(w, h * 0.2); c.stroke(); const u = ((t || 0) * 0.035 + 0.4) % 1, cx = w * u, cy = h * lerp(0.66, 0.2, u); c.fillStyle = '#c8372d'; c.fillRect(cx - 5, cy + 4, 10, 7); c.fillStyle = '#ffe6b0'; c.fillRect(cx - 3.6, cy + 5.4, 7.2, 2.6); c.fillStyle = '#1b2028'; c.fillRect(cx - 0.6, cy, 1.2, 4);
  },
  // looking up between glass towers at night, one floor lit, somebody at the window
  towers(c, w, h, t) {
    cbSky3(c, w, h, '#0a1030', '#1c2c62', '#5a3a7a'); cbGlow(c, w * 0.6, h, h * 1.2, '#ff5aa8', 0.25); ccBuildings(c, w, h, 19, '#141c40', 'rgba(150,190,255,0.35)', 0.55);
    const tower = (x, tw, y, a, b, lit) => { const g = c.createLinearGradient(x, 0, x + tw, 0); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(x, y, tw, h - y); const n = Math.max(3, Math.round(tw / 9)), R = makeRng(Math.round(x)); for (let r = 0; r * h * 0.115 < h - y; r++) for (let i = 0; i < n; i++) { const f = r === lit, on = f || R.f() > 0.84; c.fillStyle = f ? '#ffe9bc' : on ? 'rgba(160,205,255,0.55)' : 'rgba(110,150,220,0.13)'; c.fillRect(x + 1.5 + (i * (tw - 3)) / n, y + 3 + r * h * 0.115, (tw - 3) / n - 1.4, h * 0.085); } c.fillStyle = 'rgba(120,220,255,0.75)'; c.fillRect(x, y, 1, h - y); };
    tower(w * 0.52, w * 0.09, h * 0.3, '#101a3c', '#0b1230', -1); tower(w * 0.86, w * 0.11, h * 0.14, '#13204a', '#0a1028', -1); tower(w * 0.64, w * 0.19, h * -0.05, '#1a2c60', '#0e1738', 4);
    cbFig(c, w * 0.745, h * -0.05 + 3 + 4.94 * h * 0.115, h * 0.083, { coat: '#15171b' }, 'stand', 1, t); c.save(); c.globalAlpha = 0.6 + 0.4 * Math.sin((t || 0) * 5) * (Math.sin((t || 0) * 1.3) > 0.8 ? 1 : 0.1); c.fillStyle = '#ff5aa8'; c.fillRect(w * 0.905, h * 0.32, 3, h * 0.36); cbGlow(c, w * 0.906, h * 0.5, h * 0.3, '#ff5aa8', 0.5); c.restore();
  },
  // Harrow Ridge: a watch tower and its searchlight in blowing snow
  ridge(c, w, h, t) {
    cbSky3(c, w, h, '#6f88a8', '#b4c4d6', '#e9eff5'); ccRidge(c, w, h, h * 0.42, 20, 21, '#a4b5c9'); ccRidge(c, w, h, h * 0.6, 12, 5, '#c6d3e0'); c.fillStyle = '#f2f6fa'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.86); c.quadraticCurveTo(w * 0.45, h * 0.7, w, h * 0.84); c.lineTo(w, h); c.fill();
    const x = w * 0.74, k = '#2c3642', y0 = h * 0.8; c.strokeStyle = k; c.lineWidth = 1.6; c.beginPath(); [[-0.13, -0.09], [0.13, 0.09]].forEach((q) => { c.moveTo(x + q[0] * h, y0); c.lineTo(x + q[1] * h, h * 0.36); }); for (let i = 0; i < 3; i++) { const a = h * (0.8 - i * 0.147), b = h * (0.653 - i * 0.147), wa = h * (0.13 - i * 0.013), wb = h * (0.117 - i * 0.013); c.moveTo(x - wa, a); c.lineTo(x + wb, b); c.moveTo(x + wa, a); c.lineTo(x - wb, b); } c.stroke();
    const sw = Math.sin((t || 0) * 0.5) * 0.16; c.save(); c.translate(x - h * 0.12, h * 0.27); c.rotate(sw + 0.13); const g = c.createLinearGradient(0, 0, -w * 0.62, 0); g.addColorStop(0, 'rgba(255,246,214,0.85)'); g.addColorStop(1, 'rgba(255,246,214,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -1.5); c.lineTo(-w * 0.62, -h * 0.2); c.lineTo(-w * 0.62, h * 0.24); c.lineTo(0, 1.5); c.fill(); c.restore();
    c.fillStyle = k; c.fillRect(x - h * 0.13, h * 0.34, h * 0.26, h * 0.035); cbFig(c, x + h * 0.03, h * 0.345, h * 0.17, { hat: 'beanie', hatCol: '#c8372d', coat: '#1f2329' }, 'guard', -1, t); c.fillStyle = k; c.fillRect(x - h * 0.12, h * 0.25, h * 0.24, h * 0.1 * 0); cbPoly(c, k, [x - h * 0.17, h * 0.16, x, h * 0.08, x + h * 0.17, h * 0.16]); cbPoly(c, '#f7fafc', [x - h * 0.15, h * 0.145, x, h * 0.07, x + h * 0.15, h * 0.145, x, h * 0.095]); c.fillRect(0, 0, 0, 0); c.fillStyle = k; c.fillRect(x - h * 0.12, h * 0.15, 1.4, h * 0.2); c.fillRect(x + h * 0.11, h * 0.15, 1.4, h * 0.2); c.beginPath(); c.arc(x - h * 0.12, h * 0.27, 2.4, 0, TAU); c.fill();
    const R = makeRng(9); c.fillStyle = '#ffffff'; for (let i = 0; i < 46; i++) { const s = R.r(16, 46), px = (((R.f() * w - (t || 0) * s) % w) + w) % w, py = (R.f() * h + (t || 0) * s * 0.35) % h; c.globalAlpha = R.r(0.4, 0.95); c.beginPath(); c.arc(px, py, R.r(0.6, 1.5), 0, TAU); c.fill(); } c.globalAlpha = 1;
  },
  // a full moon with cloud across it, held in the reticle
  moon(c, w, h, t) {
    cbSky3(c, w, h, '#050a1c', '#101d3e', '#22386a'); cbStars(c, w, h, 60, 28, t, 1); const x = w * 0.72, y = h * 0.52, r = h * 0.38; cbGlow(c, x, y, r * 2.4, '#b8ccff', 0.4);
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r); g.addColorStop(0, '#fffdf0'); g.addColorStop(0.75, '#d8d8cc'); g.addColorStop(1, '#a4a8ac'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.save(); c.clip(); [[-0.3, -0.25, 0.26], [0.2, -0.4, 0.14], [0.28, 0.1, 0.22], [-0.15, 0.3, 0.2], [-0.55, 0.15, 0.12], [0.02, 0.0, 0.1], [0.5, -0.2, 0.09]].forEach((q) => { c.fillStyle = 'rgba(120,128,140,0.32)'; c.beginPath(); c.arc(x + q[0] * r, y + q[1] * r, q[2] * r, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,250,0.14)'; c.beginPath(); c.arc(x + q[0] * r + 1.2, y + q[1] * r + 1.2, q[2] * r * 0.8, 0, TAU); c.fill(); }); c.restore();
    c.fillStyle = 'rgba(16,26,52,0.72)'; for (let i = 0; i < 4; i++) { const cx = x + (((i * 0.31 + (t || 0) * 0.012) % 1) - 0.5) * w * 0.7; c.beginPath(); c.ellipse(cx, y + r * (0.32 + (i % 3) * 0.2), w * 0.11, h * 0.035, 0, 0, TAU); c.fill(); }
    cbReticle(c, x, y, r * 1.02, 'rgba(8,12,20,0.92)', 1.5); c.fillStyle = '#ff4a3a'; c.beginPath(); c.arc(x, y, 1.7, 0, TAU); c.fill();
  },
  // a kestrel holding still on the wind, wings working, over a town at sunset
  kestrel(c, w, h, t) {
    cbSky3(c, w, h, '#4a3a6e', '#d9795e', '#ffc884'); cbGlow(c, w * 0.62, h * 0.78, h * 0.9, '#ffe0a0', 0.5); ccRidge(c, w, h, h * 0.74, 8, 14, '#7a4a62'); ccBuildings(c, w, h, 8, '#3a2436', 'rgba(255,214,150,0.55)', 0.12);
    const x = w * 0.7, y = h * 0.44 + Math.sin((t || 0) * 1.7) * 1.4, f = Math.sin((t || 0) * 9) * 0.5 + Math.sin((t || 0) * 1.1) * 0.3, s = h * 0.4; c.save(); c.translate(x, y);
    const wing = (d) => { const u = -0.62 - f * 0.22; [['#5a3220', 0], ['#a4603a', 1]].forEach((q) => { const k = q[1] ? 0.86 : 1; c.fillStyle = q[0]; c.beginPath(); c.moveTo(d * s * 0.08, -s * 0.1); c.quadraticCurveTo(d * s * 0.5, s * (u + 0.1) * k, d * s * 1.22 * k, s * (u + 0.34)); c.lineTo(d * s * 1.02 * k, s * (u + 0.5) * k); c.lineTo(d * s * 0.92 * k, s * (u + 0.47)); c.lineTo(d * s * 0.76 * k, s * (u + 0.62) * k); c.lineTo(d * s * 0.6 * k, s * (u + 0.58)); c.quadraticCurveTo(d * s * 0.3, s * 0.18, d * s * 0.06, s * 0.16); c.closePath(); c.fill(); }); }; wing(-1); wing(1);
    cbPoly(c, '#6a3c26', [-s * 0.07, s * 0.2, -s * 0.2, s * 0.72, 0, s * 0.78, s * 0.2, s * 0.72, s * 0.07, s * 0.2]); cbPoly(c, '#1c1214', [-s * 0.19, s * 0.66, -s * 0.2, s * 0.72, 0, s * 0.78, s * 0.2, s * 0.72, s * 0.19, s * 0.66, 0, s * 0.72]);
    c.fillStyle = '#d99a68'; c.beginPath(); c.ellipse(0, s * 0.05, s * 0.13, s * 0.3, 0, 0, TAU); c.fill(); c.fillStyle = '#5a3a2a'; for (let i = 0; i < 6; i++) c.fillRect(-s * 0.06 + (i % 2) * s * 0.08, -s * 0.05 + i * s * 0.05, 1.3, 1.8); c.fillStyle = '#7d8794'; c.beginPath(); c.arc(0, -s * 0.24, s * 0.12, 0, TAU); c.fill(); cbPoly(c, '#f0c14a', [-s * 0.035, -s * 0.2, s * 0.035, -s * 0.2, 0, -s * 0.1]); c.fillStyle = '#0c0a0c'; c.beginPath(); c.arc(-s * 0.055, -s * 0.26, 1.2, 0, TAU); c.arc(s * 0.055, -s * 0.26, 1.2, 0, TAU); c.fill(); c.restore();
  },
  // a squall coming in over the sea: a wall of cloud, forks of lightning, a lighthouse
  storm(c, w, h, t) {
    t = t || 0; const cyc = t % 4.2, fl = cyc < 0.09 || (cyc > 0.16 && cyc < 0.4) ? 1 - cyc * 1.6 : 0; cbSky3(c, w, h, '#0c111e', '#26334a', '#5d6d7c'); const lx = w * 0.62; cbGlow(c, lx, h * 0.3, h * 1.3, '#b8ccff', 0.18 + 0.5 * fl);
    const R = makeRng(38); for (let k = 0; k < 2; k++) for (let i = 0; i < 11; i++) { const x = ((i * w) / 10 + t * (2 + k * 3)) % (w * 1.2) - w * 0.1, y = h * (0.05 + k * 0.13 + R.f() * 0.08), r = h * R.r(0.17, 0.28); c.fillStyle = k ? mix('#1a2233', '#8a9cc4', fl * 0.45) : '#121826'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    const Q = makeRng(Math.floor(t / 4.2) + 5), bolt = (x, y, y1, lw, sp) => { c.lineWidth = lw; c.beginPath(); c.moveTo(x, y); while (y < y1) { x += Q.r(-sp, sp); y += Q.r(3, 7); c.lineTo(x, y); if (lw > 1.2 && Q.f() > 0.78) { const bx = x, by = y; c.stroke(); bolt(bx, by, Math.min(y1, by + h * 0.26), 0.8, sp * 1.3); c.lineWidth = lw; c.beginPath(); c.moveTo(bx, by); } } c.stroke(); }; c.lineCap = 'round'; c.strokeStyle = 'rgba(226,234,255,' + (0.35 + 0.65 * fl).toFixed(2) + ')'; bolt(lx, h * 0.3, h * 0.76, 1.9, 4.5);
    c.fillStyle = '#131b29'; c.fillRect(0, h * 0.76, w, h); c.strokeStyle = 'rgba(170,190,220,0.4)'; c.lineWidth = 1; for (let k = 0; k < 4; k++) { c.beginPath(); for (let x = 0; x <= w; x += 6) c.lineTo(x, h * (0.79 + k * 0.055) + Math.sin(x * 0.07 + t * 1.6 + k * 2) * 1.5); c.stroke(); }
    const hx = w * 0.88; cbPoly(c, '#0c121c', [hx - w * 0.08, h * 0.84, hx - w * 0.02, h * 0.73, hx + w * 0.05, h * 0.74, hx + w * 0.13, h * 0.86]); cbPoly(c, '#dfe5ec', [hx - 3.4, h * 0.76, hx - 2.3, h * 0.42, hx + 2.3, h * 0.42, hx + 3.4, h * 0.76]); c.fillStyle = '#c8372d'; c.fillRect(hx - 2.8, h * 0.53, 5.6, h * 0.08); c.fillRect(hx - 3.2, h * 0.67, 6.4, h * 0.05); c.fillStyle = '#0c121c'; c.fillRect(hx - 3.2, h * 0.4, 6.4, 1.6); c.fillRect(hx - 2.4, h * 0.31, 4.8, 1.6); c.fillStyle = '#fff2c0'; c.fillRect(hx - 1.6, h * 0.335, 3.2, h * 0.07);
    const a = Math.cos(t * 1.1); c.globalCompositeOperation = 'lighter'; const bl = w * 0.45 * a, g = c.createLinearGradient(hx, 0, hx - bl, 0); g.addColorStop(0, 'rgba(255,238,180,0.6)'); g.addColorStop(1, 'rgba(255,238,180,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(hx, h * 0.37); c.lineTo(hx - bl, h * 0.24); c.lineTo(hx - bl, h * 0.5); c.fill(); c.globalCompositeOperation = 'source-over';
    c.strokeStyle = 'rgba(190,206,232,0.3)'; c.lineWidth = 0.9; c.beginPath(); for (let i = 0; i < 46; i++) { const x = R.f() * w * 1.1, y = (R.f() * h + t * 150) % (h + 14) - 14; c.moveTo(x, y); c.lineTo(x - 5, y + 13); } c.stroke();
  },
  // the Stormglass from the side: the coils lighting one after another as the round goes through
  coil(c, w, h, t) {
    t = t || 0; cbSky3(c, w, h, '#04121a', '#0a2430', '#04121a'); const y = h * 0.5, x0 = w * 0.34, x1 = w * 1.02, n = 11, u = (t * 0.55) % 1.7, hd = lerp(x0 - 20, x1 + 20, Math.min(1, u) ** 1.7);
    c.strokeStyle = 'rgba(90,220,255,0.07)'; c.lineWidth = 1; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(0, (h * i) / 8); c.lineTo(w, (h * i) / 8); c.stroke(); }
    const bar = (yy, hh) => { const g = c.createLinearGradient(0, yy, 0, yy + hh); g.addColorStop(0, '#5f7f8e'); g.addColorStop(0.3, '#24404c'); g.addColorStop(1, '#0c1a22'); c.fillStyle = g; c.fillRect(x0 - w * 0.06, yy, w, hh); }; bar(y - h * 0.27, h * 0.09); bar(y + h * 0.18, h * 0.09);
    for (let i = 0; i < n; i++) { const x = lerp(x0, x1, i / (n - 1)), d = hd - x, on = u < 1.15 && d > -8 ? Math.exp(-Math.max(0, d) / 42) : 0.04; if (on > 0.08) cbGlow(c, x, y, h * 0.55, '#5fe6ff', 0.4 * on); const g = c.createLinearGradient(0, y - h * 0.35, 0, y + h * 0.35), a = mix('#8a5a34', '#d8fbff', on), b = mix('#d99a5a', '#ffffff', on); g.addColorStop(0, mix('#3a2414', '#5fe6ff', on)); g.addColorStop(0.25, b); g.addColorStop(0.6, a); g.addColorStop(1, mix('#2a180c', '#2a9ab8', on)); c.fillStyle = g; for (let q = 0; q < 4; q++) { c.beginPath(); c.ellipse(x + q * 3 - 5, y, 1.35, h * 0.32, 0, 0, TAU); c.fill(); } }
    if (u < 1.1) { const tr = c.createLinearGradient(hd - w * 0.3, 0, hd, 0); tr.addColorStop(0, 'rgba(120,235,255,0)'); tr.addColorStop(1, 'rgba(235,253,255,0.95)'); c.fillStyle = tr; c.fillRect(Math.max(0, hd - w * 0.3), y - 1.6, Math.min(w * 0.3, hd), 3.2); cbPoly(c, '#ffffff', [hd - 7, y - 2.4, hd, y - 2, hd + 6, y, hd, y + 2, hd - 7, y + 2.4]); }
  },
  // curtains of green light over snow, mirrored in a lake, a tent with a lamp in it
  aurora(c, w, h, t) {
    t = t || 0; cbSky3(c, w, h, '#050c1e', '#0c2438', '#123a44'); cbStars(c, w, h, 46, 53, t, 0.6); const wy = h * 0.74; c.save(); c.globalCompositeOperation = 'lighter';
    [['#4affa8', 0.3, 0.4, 1], ['#38d8c8', 0.22, 0.34, 1.6], ['#b070ff', 0.13, 0.3, 2.3]].forEach((q, k) => { for (let x = 0; x < w; x += 4) { const yb = h * (q[1] + 0.2) + Math.sin(x * 0.014 * q[3] + t * 0.35 + k * 2) * h * 0.13 + Math.sin(x * 0.041 + t * 0.6) * h * 0.03, a = 0.34 * (0.45 + 0.55 * Math.sin(x * 0.05 * q[3] + t * 0.8 + k)) * (0.6 + 0.4 * Math.sin(x * 0.011 + k)); if (a < 0.02) continue; const g = c.createLinearGradient(0, yb - h * q[2], 0, yb); g.addColorStop(0, rgba(q[0], 0)); g.addColorStop(0.85, rgba(q[0], a)); g.addColorStop(1, rgba(q[0], 0)); c.fillStyle = g; c.fillRect(x, yb - h * q[2], 4, h * q[2]); } }); c.restore();
    ccRidge(c, w, wy + 1, h * 0.62, 11, 14, '#0c1b2a'); const g = c.createLinearGradient(0, wy, 0, h); g.addColorStop(0, '#2a7a72'); g.addColorStop(1, '#081624'); c.fillStyle = g; c.fillRect(0, wy, w, h - wy); cbShine(c, w * 0.5, wy + 2, h, w * 0.3, 'rgba(110,255,190,0.16)', t, 8);
    c.fillStyle = '#dfeaf2'; c.beginPath(); c.moveTo(w * 0.6, h); c.quadraticCurveTo(w * 0.74, h * 0.76, w, h * 0.8); c.lineTo(w, h); c.fill(); const x = w * 0.83, y = h * 0.86; cbGlow(c, x, y - 4, h * 0.34, '#ffb84a', 0.55); cbPoly(c, '#e8842a', [x - h * 0.17, y, x - h * 0.02, y - h * 0.2, x + h * 0.17, y]); cbPoly(c, '#ffd98a', [x - h * 0.06, y, x - h * 0.02, y - h * 0.15, x + h * 0.04, y]); cbFig(c, x - h * 0.27, y + 1, h * 0.2, { coat: '#22303c', hat: 'hood', hatCol: '#22303c' }, 'stand', -1, t);
  },
  // one round standing on a steel bench, light down one side, a curl of cold vapour
  coldbore(c, w, h, t) {
    t = t || 0; cbSky3(c, w, h, '#0a0b0e', '#1a1613', '#0a0806'); const x = w * 0.72, y = h * 0.88; cbGlow(c, x + h * 0.1, h * 0.5, h * 1.15, '#ffaa3c', 0.32);
    const bg = c.createLinearGradient(0, y, 0, h); bg.addColorStop(0, '#4a3c2c'); bg.addColorStop(1, '#120e0a'); c.fillStyle = bg; c.fillRect(0, y - h * 0.03, w, h); c.fillStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.ellipse(x - h * 0.22, y + h * 0.02, h * 0.42, h * 0.035, 0, 0, TAU); c.fill();
    const r = h * 0.088, side = (a) => { const g = c.createLinearGradient(x - r, 0, x + r, 0); a.forEach((q, i) => g.addColorStop([0, 0.3, 0.62, 0.8, 1][i], q)); return g; }, br = ['#3a240a', '#8a6018', '#e3b44a', '#fff6cc', '#a87420'], cu = ['#341608', '#7a3a1a', '#c8743c', '#ffd0a4', '#8a4420'];
    c.fillStyle = side(br); c.beginPath(); c.moveTo(x - r, y); c.lineTo(x - r, h * 0.4); c.quadraticCurveTo(x - r, h * 0.35, x - r * 0.62, h * 0.33); c.lineTo(x - r * 0.62, h * 0.27); c.lineTo(x + r * 0.62, h * 0.27); c.lineTo(x + r * 0.62, h * 0.33); c.quadraticCurveTo(x + r, h * 0.35, x + r, h * 0.4); c.lineTo(x + r, y); c.closePath(); c.fill(); c.fillRect(x - r * 1.1, y - h * 0.035, r * 2.2, h * 0.035); c.fillStyle = 'rgba(30,16,4,0.7)'; c.fillRect(x - r, y - h * 0.06, r * 2, h * 0.02);
    c.fillStyle = side(cu); c.beginPath(); c.moveTo(x - r * 0.58, h * 0.27); c.bezierCurveTo(x - r * 0.56, h * 0.15, x - r * 0.2, h * 0.07, x, h * 0.045); c.bezierCurveTo(x + r * 0.2, h * 0.07, x + r * 0.56, h * 0.15, x + r * 0.58, h * 0.27); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,250,226,0.9)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(x + r * 0.5, h * 0.43); c.lineTo(x + r * 0.5, y - h * 0.08); c.stroke();
    for (let i = 0; i < 9; i++) { const u = (t * 0.09 + i / 9) % 1; c.fillStyle = 'rgba(190,214,236,' + (0.13 * Math.sin(u * Math.PI)).toFixed(3) + ')'; c.beginPath(); c.ellipse(x - h * 0.1 - u * w * 0.16 + Math.sin(u * 6 + i) * 6, y - h * 0.03 - Math.sin(u * 2.4 + i) * h * 0.05, h * (0.1 + u * 0.18), h * (0.03 + u * 0.04), 0, 0, TAU); c.fill(); }
  },
  // the rubber duck, in a bath, with everything a duck needs
  duck(c, w, h, t) {
    t = t || 0; cbSky3(c, w, h, '#8fdcf0', '#6ac6e4', '#54b4d8'); c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 1; c.beginPath(); for (let x = 0; x < w; x += h * 0.24) { c.moveTo(x, 0); c.lineTo(x, h * 0.7); } for (let y = h * 0.1; y < h * 0.7; y += h * 0.24) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke();
    const x = w * 0.7, y = h * 0.62 + Math.sin(t * 1.8) * 1.6, s = h * 0.36; c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.8 + 0.8) * 0.05);
    const g = c.createLinearGradient(0, -s, 0, s * 0.7); g.addColorStop(0, '#ffe768'); g.addColorStop(1, '#f0ac1e'); c.fillStyle = g; c.beginPath(); c.moveTo(-s * 1.12, -s * 0.34); c.quadraticCurveTo(-s * 0.7, -s * 0.12, -s * 0.2, -s * 0.2); c.quadraticCurveTo(s * 0.2, -s * 0.3, s * 0.72, -s * 0.05); c.quadraticCurveTo(s * 1.0, s * 0.5, s * 0.1, s * 0.56); c.quadraticCurveTo(-s * 1.05, s * 0.56, -s * 1.12, -s * 0.34); c.fill(); c.beginPath(); c.arc(s * 0.4, -s * 0.52, s * 0.42, 0, TAU); c.fill();
    c.fillStyle = 'rgba(214,136,10,0.55)'; c.beginPath(); c.ellipse(-s * 0.2, s * 0.12, s * 0.42, s * 0.2, -0.15, 0, TAU); c.fill(); c.fillStyle = '#ffd94a'; c.beginPath(); c.ellipse(-s * 0.18, s * 0.06, s * 0.42, s * 0.18, -0.15, 0, TAU); c.fill(); c.fillStyle = '#ff8a2a'; c.beginPath(); c.moveTo(s * 0.74, -s * 0.6); c.quadraticCurveTo(s * 1.16, -s * 0.58, s * 1.14, -s * 0.46); c.quadraticCurveTo(s * 0.96, -s * 0.32, s * 0.72, -s * 0.38); c.fill(); c.fillStyle = '#c85a10'; c.fillRect(s * 0.76, -s * 0.48, s * 0.34, 1);
    c.fillStyle = '#14100a'; c.beginPath(); c.arc(s * 0.52, -s * 0.62, s * 0.085, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(s * 0.55, -s * 0.66, s * 0.03, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.ellipse(s * 0.25, -s * 0.76, s * 0.11, s * 0.06, -0.6, 0, TAU); c.fill(); c.restore();
    c.fillStyle = 'rgba(38,140,180,0.88)'; c.beginPath(); c.moveTo(0, h); for (let q = 0; q <= w; q += 6) c.lineTo(q, h * 0.76 + Math.sin(q * 0.05 + t * 1.8) * 1.6); c.lineTo(w, h); c.fill(); const R = makeRng(20); for (let i = 0; i < 26; i++) { const bx = w * (0.42 + R.f() * 0.56), r = R.r(1.6, 6), by = h * 0.77 + R.r(-3, 5); c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(bx, by, r, 0, TAU); c.fill(); c.fillStyle = 'rgba(190,230,245,0.7)'; c.beginPath(); c.arc(bx + r * 0.2, by + r * 0.25, r * 0.6, 0, TAU); c.fill(); } for (let i = 0; i < 6; i++) { const u = (t * 0.12 + i / 6) % 1; c.strokeStyle = 'rgba(255,255,255,' + (0.75 * (1 - u)).toFixed(2) + ')'; c.lineWidth = 1; c.beginPath(); c.arc(w * (0.45 + ((i * 0.37) % 0.5)) + Math.sin(u * 7 + i) * 4, h * (0.72 - u * 0.7), 2 + (i % 3) * 1.6, 0, TAU); c.stroke(); }
  },
  // a corridor of doors, one of them ajar, and somebody already gone
  ghostcard(c, w, h, t) {
    t = t || 0; cbSky3(c, w, h, '#0d1118', '#141b26', '#090c11'); const vx = w * 0.7, vy = h * 0.46; c.strokeStyle = 'rgba(150,176,214,0.16)'; c.lineWidth = 1;
    cbPoly(c, '#1a2330', [0, h * 1.25, vx - h * 0.17, vy + h * 0.24, vx + h * 0.17, vy + h * 0.24, w * 1.25, h * 1.25]); for (let k = 0; k < 6; k++) { const u = 1 / (1 + k * 0.75), L = vx - (vx + 10) * u - h * 0.0, a = vx - w * 0.62 * u, b = vx - w * 0.5 * u, R2 = vx + w * 0.4 * u, S = vx + w * 0.48 * u, top = vy - h * 0.55 * u, bot = vy + h * 0.72 * u; c.fillStyle = 'rgba(8,11,16,0.85)'; cbPoly(c, '#0a0e14', [a, top, b, top + h * 0.05 * u, b, bot - h * 0.12 * u, a, bot]); cbPoly(c, '#0a0e14', [S, top, R2, top + h * 0.05 * u, R2, bot - h * 0.12 * u, S, bot]); c.beginPath(); c.moveTo(a, top); c.lineTo(b, top + h * 0.05 * u); c.lineTo(b, bot - h * 0.12 * u); c.moveTo(S, top); c.lineTo(R2, top + h * 0.05 * u); c.lineTo(R2, bot - h * 0.12 * u); c.stroke(); }
    const dx = vx, dw = h * 0.17, dy0 = vy - h * 0.24, dy1 = vy + h * 0.24; cbGlow(c, dx, vy, h * 0.75, '#cfe2ff', 0.4); c.fillStyle = '#dce9ff'; c.fillRect(dx - dw / 2, dy0, dw, dy1 - dy0); cbPoly(c, 'rgba(210,228,255,0.3)', [dx - dw / 2, dy1, dx + dw / 2, dy1, dx + h * 0.5, h, dx - h * 0.62, h]); cbPoly(c, '#1c2532', [dx + dw / 2, dy0, dx + dw * 1.12, dy0 - h * 0.05, dx + dw * 1.12, dy1 + h * 0.08, dx + dw / 2, dy1]);
    c.save(); c.beginPath(); c.rect(dx - dw / 2, dy0, dw, dy1 - dy0); c.clip(); const u = (t * 0.16) % 1; c.globalAlpha = clamp(1 - u * 1.25, 0, 1); cbFig(c, dx + u * dw * 0.3, dy1, h * lerp(0.42, 0.3, u), { coat: '#1a2230', long: true, hat: 'cap', hatCol: '#1a2230', bag: 'guitar', bagCol: '#141a24' }, 'walk', 1, t, { ph: t * 5 }); c.restore();
    const R = makeRng(4); for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(214,230,255,' + (0.15 + 0.25 * Math.sin(t + i)).toFixed(2) + ')'; c.beginPath(); c.arc(dx + R.r(-h * 0.5, h * 0.4), (R.f() * h + h - t * 3) % h, 0.8, 0, TAU); c.fill(); }
  },
  // a kilometre of snow between the shooter in front and the light on the far hill
  kilometre(c, w, h, t) {
    t = t || 0; cbSky3(c, w, h, '#4a6a94', '#c0a6b0', '#ffd8b0'); ccRidge(c, w, h, h * 0.34, 14, 41, '#8895b4'); ccRidge(c, w, h, h * 0.5, 10, 12, '#a7b2c8'); c.fillStyle = '#dfe7f0'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.66); c.quadraticCurveTo(w * 0.5, h * 0.56, w, h * 0.66); c.lineTo(w, h); c.fill();
    const x0 = w * 0.47, y0 = h * 0.735, x1 = w * 0.93, y1 = h * 0.53, P = (u) => [lerp(x0, x1, u), lerp(y0, y1, u) - Math.sin(u * Math.PI) * h * 0.42]; c.strokeStyle = 'rgba(28,38,56,0.35)'; c.lineWidth = 1; c.setLineDash([3, 3]); c.beginPath(); for (let i = 0; i <= 30; i++) { const q = P(i / 30); c.lineTo(q[0], q[1]); } c.stroke(); c.setLineDash([]);
    c.fillStyle = '#1d2636'; c.textAlign = 'center'; c.font = '700 ' + Math.round(h * 0.1) + 'px "Avenir Next Condensed","Arial Narrow",Arial,sans-serif'; [0.25, 0.5, 0.75].forEach((u) => { const q = P(u); c.beginPath(); c.arc(q[0], q[1], 1.8, 0, TAU); c.fill(); c.fillText(String(u * 1000), q[0], q[1] - h * 0.07); }); c.textAlign = 'left';
    const u = (t * 0.45) % 1.5; if (u < 1) { c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = P(Math.max(0, u - i * 0.018)), b = P(Math.max(0, u - (i + 1) * 0.018)); c.strokeStyle = 'rgba(255,120,40,' + (1 - i / 9).toFixed(2) + ')'; c.lineWidth = 2.6 - i * 0.22; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } } else cbGlow(c, x1, y1, h * 0.16 * (1.5 - u) * 2, '#ff8a3a', 1);
    c.fillStyle = '#2b3646'; c.fillRect(x1 - 1, y1 - h * 0.09, 2, h * 0.11); c.fillStyle = '#c8372d'; c.fillRect(x1 - 4, y1 - h * 0.13, 8, h * 0.08); c.fillStyle = '#fff'; c.beginPath(); c.arc(x1, y1 - h * 0.09, 1.7, 0, TAU); c.fill();
    c.fillStyle = '#f7fafd'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.95); c.quadraticCurveTo(w * 0.36, h * 0.72, w * 0.62, h); c.fill(); c.save(); uiSniper(c, w * 0.415, h * 0.83, h * 0.2, 'fenwick'); c.restore();
  },
  // the city on a survey sheet: the river, blocks, contour lines, a pin and the line of a shot
  shelfmap(c, w, h) {
    c.fillStyle = '#e3d8b8'; c.fillRect(0, 0, w, h); const R = makeRng(16); c.save(); c.translate(w * 0.5, h * 0.5); c.rotate(-0.09); c.fillStyle = '#cdbf98'; for (let x = -w * 0.6; x < w * 0.6; x += h * 0.24) for (let y = -h * 0.8; y < h * 0.8; y += h * 0.19) { if (R.f() < 0.12) { c.fillStyle = '#b9c49a'; c.fillRect(x, y, h * 0.21, h * 0.16); c.fillStyle = '#cdbf98'; continue; } const s = R.r(0.35, 0.65); c.fillRect(x, y, h * 0.21 * s, h * 0.16); c.fillRect(x + h * 0.21 * s + 1, y, h * 0.21 * (1 - s) - 1, h * 0.16 * R.r(0.5, 1)); } c.restore();
    c.lineCap = 'round'; const river = (lw, col) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(-10, h * 0.95); c.bezierCurveTo(w * 0.22, h * 0.88, w * 0.3, h * 0.25, w * 0.55, h * 0.36); c.bezierCurveTo(w * 0.72, h * 0.44, w * 0.72, h * 0.98, w * 0.96, h * 1.1); c.stroke(); }; river(h * 0.3, '#6a93a6'); river(h * 0.26, '#8fb8c8'); river(1, 'rgba(255,255,255,0.4)');
    c.strokeStyle = '#5a4a3a'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(w * 0.42, h * 0.02); c.lineTo(w * 0.5, h * 0.72); c.stroke(); c.strokeStyle = '#efe6cc'; c.lineWidth = 1.2; c.stroke(); c.strokeStyle = 'rgba(140,92,50,0.55)'; c.lineWidth = 0.9; for (let i = 1; i < 6; i++) { c.beginPath(); c.ellipse(w * 0.9, h * 0.16, i * h * 0.13, i * h * 0.085, 0.3, 0, TAU); c.stroke(); }
    const ax = w * 0.62, ay = h * 0.82, bx = w * 0.84, by = h * 0.34; c.strokeStyle = '#c8372d'; c.lineWidth = 1.5; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.setLineDash([]); c.lineWidth = 1.8; c.beginPath(); c.arc(bx, by, h * 0.12, 0, TAU); c.moveTo(bx - h * 0.18, by); c.lineTo(bx + h * 0.18, by); c.moveTo(bx, by - h * 0.18); c.lineTo(bx, by + h * 0.18); c.stroke(); cbPoly(c, '#1d2636', [ax - 4, ay + 4, ax, ay - 5, ax + 4, ay + 4]); c.fillStyle = '#7a1c16'; c.font = 'italic 700 ' + Math.round(h * 0.13) + 'px Georgia,serif'; c.fillText('340 m', w * 0.75, h * 0.72); c.fillStyle = 'rgba(60,44,28,0.75)'; c.font = '700 ' + Math.round(h * 0.09) + 'px Georgia,serif'; c.fillText('BRICKWORKS', w * 0.54, h * 0.16);
    [0.33, 0.66].forEach((q) => { const g = c.createLinearGradient(w * q - 8, 0, w * q + 8, 0); g.addColorStop(0, 'rgba(90,70,40,0)'); g.addColorStop(0.5, 'rgba(90,70,40,0.24)'); g.addColorStop(0.52, 'rgba(255,250,230,0.3)'); g.addColorStop(1, 'rgba(255,250,230,0)'); c.fillStyle = g; c.fillRect(w * q - 8, 0, 16, h); });
  },
  // a neon sign over a wet street, its light running down the road, somebody under an umbrella
  shelfneon(c, w, h, t) {
    t = t || 0; cbSky3(c, w, h, '#0c0718', '#1e0f36', '#120a20'); const gy = h * 0.78, x = w * 0.7; ccBuildings(c, w, gy, 17, '#0d0819', 'rgba(255,190,120,0.35)', 0.6); c.fillStyle = '#150d24'; c.fillRect(w * 0.5, h * 0.08, w * 0.4, gy - h * 0.08); c.strokeStyle = 'rgba(255,255,255,0.04)'; c.lineWidth = 1; for (let y = h * 0.12; y < gy; y += 5) { c.beginPath(); c.moveTo(w * 0.5, y); c.lineTo(w * 0.9, y); c.stroke(); }
    const on = Math.sin(t * 6) > -0.9 || Math.sin(t * 31) > 0 ? 1 : 0.25, on2 = Math.sin(t * 1.1 + 2) > -0.97 ? 1 : 0.2; cbGlow(c, x, h * 0.32, h * 0.75, '#ff4ab4', 0.42 * on); cbGlow(c, w * 0.93, h * 0.45, h * 0.5, '#3adfff', 0.35 * on2);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 ' + Math.round(h * 0.25) + 'px "Avenir Next Condensed","Arial Narrow",Arial,sans-serif'; c.lineJoin = 'round'; [[5, 0.2], [2.6, 0.65]].forEach((q) => { c.strokeStyle = 'rgba(255,74,180,' + q[1] * on + ')'; c.lineWidth = q[0]; c.strokeText('OPEN LATE', x, h * 0.31); }); c.fillStyle = 'rgba(255,232,246,' + on + ')'; c.fillText('OPEN LATE', x, h * 0.31); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.strokeStyle = 'rgba(90,226,255,' + on2 + ')'; c.lineWidth = 1.8; c.strokeRect(w * 0.915, h * 0.22, h * 0.17, h * 0.42); c.fillStyle = 'rgba(210,248,255,' + on2 + ')'; for (let i = 0; i < 3; i++) c.fillRect(w * 0.915 + h * 0.045, h * (0.28 + i * 0.12), h * 0.08, h * 0.05); c.fillStyle = '#ffdc9a'; c.fillRect(w * 0.66, h * 0.52, w * 0.085, gy - h * 0.52); c.fillStyle = '#6a4a2a'; c.fillRect(w * 0.7, h * 0.52, 1.2, gy - h * 0.52);
    c.fillStyle = '#0b0714'; c.fillRect(0, gy, w, h - gy); cbShine(c, x, gy + 1, h, w * 0.13, 'rgba(255,74,180,' + 0.5 * on + ')', t, 5); cbShine(c, w * 0.93, gy + 1, h, w * 0.03, 'rgba(90,226,255,' + 0.5 * on2 + ')', t, 6); cbShine(c, w * 0.7, gy + 1, h, w * 0.03, 'rgba(255,214,140,0.5)', t, 9); cbFig(c, w * 0.6, gy + h * 0.06, h * 0.36, { coat: '#1a1426', long: true, bag: 'umbrella', bagCol: '#2a2038' }, 'stand', 1, t, { rim: 'rgba(255,120,200,0.8)' });
    const R = makeRng(6); c.strokeStyle = 'rgba(214,200,255,0.28)'; c.lineWidth = 0.9; c.beginPath(); for (let i = 0; i < 40; i++) { const rx = R.f() * w * 1.05, ry = (R.f() * h + t * 130) % (h + 12) - 12; c.moveTo(rx, ry); c.lineTo(rx - 3, ry + 11); } c.stroke();
  },
  // the last ferry going home into a huge sun, gulls, somebody left on the jetty
  shelfsunset(c, w, h, t) {
    t = t || 0; cbSky3(c, w, h, '#5a2f6a', '#f0705a', '#ffc070'); const sx = w * 0.66, wy = h * 0.66; cbGlow(c, sx, wy, h * 1.1, '#fff0b0', 0.5); c.fillStyle = '#fff0b8'; c.beginPath(); c.arc(sx, wy, h * 0.33, Math.PI, TAU); c.fill(); c.fillStyle = 'rgba(200,80,90,0.55)'; [[0.24, 0.3], [0.33, 0.62], [0.16, 0.84], [0.41, 0.95]].forEach((q) => { c.beginPath(); c.ellipse(w * q[1], h * q[0], w * 0.14, h * 0.022, 0, 0, TAU); c.fill(); });
    const g = c.createLinearGradient(0, wy, 0, h); g.addColorStop(0, '#e0705c'); g.addColorStop(1, '#4a2450'); c.fillStyle = g; c.fillRect(0, wy, w, h); cbShine(c, sx, wy + 1, h, h * 0.4, 'rgba(255,236,170,0.85)', t, 4);
    const fx = w * 0.74 + Math.sin(t * 0.12) * w * 0.05, fy = wy + h * 0.03 + Math.sin(t * 1.2) * 0.5, k = '#3a1a3c'; cbPoly(c, k, [fx - w * 0.09, fy - h * 0.07, fx + w * 0.095, fy - h * 0.09, fx + w * 0.075, fy + h * 0.025, fx - w * 0.07, fy + h * 0.025]); c.fillStyle = k; c.fillRect(fx - w * 0.06, fy - h * 0.17, w * 0.12, h * 0.11); c.fillRect(fx - w * 0.02, fy - h * 0.24, w * 0.06, h * 0.08); c.fillRect(fx - w * 0.012, fy - h * 0.33, w * 0.018, h * 0.1); c.fillStyle = '#ffdc90'; for (let i = 0; i < 8; i++) c.fillRect(fx - w * 0.052 + i * w * 0.0135, fy - h * 0.135, w * 0.008, h * 0.035);
    for (let i = 0; i < 6; i++) { const u = (t * 0.12 + i / 6) % 1; c.fillStyle = 'rgba(70,34,66,' + (0.34 * (1 - u)).toFixed(2) + ')'; c.beginPath(); c.arc(fx - u * w * 0.12, fy - h * 0.35 - u * h * 0.16, 1.6 + u * 6, 0, TAU); c.fill(); }
    c.strokeStyle = '#3a1a3c'; c.lineWidth = 1.2; for (let i = 0; i < 4; i++) { const bx = w * (0.44 + i * 0.045) + Math.sin(t * 0.4 + i) * 5, by = h * (0.2 + (i % 2) * 0.09), f = Math.sin(t * 5 + i * 2) * 2; c.beginPath(); c.moveTo(bx - 5, by - f); c.quadraticCurveTo(bx - 2, by - 2, bx, by); c.quadraticCurveTo(bx + 2, by - 2, bx + 5, by - f); c.stroke(); }
    c.fillStyle = '#22102a'; c.fillRect(w * 0.3, h * 0.86, w * 0.2, h * 0.035); [0.33, 0.4, 0.47].forEach((q) => c.fillRect(w * q, h * 0.86, 2, h * 0.14)); cbFig(c, w * 0.47, h * 0.862, h * 0.33, { coat: '#22102a', long: true, hat: 'fedora', hatCol: '#22102a' }, 'stand', 1, t, { ink: '#22102a', rim: 'rgba(255,220,150,0.7)' });
  },
  // the shooter and the spotter, close, on the ridge as the sun comes up
  spotter(c, w, h, t) {
    t = t || 0; cbSky3(c, w, h, '#33386e', '#e08a6c', '#ffd89a'); const sx = w * 0.88; cbGlow(c, sx, h * 0.62, h * 1.1, '#fff2c0', 0.6); c.fillStyle = '#fff4d0'; c.beginPath(); c.arc(sx, h * 0.62, h * 0.15, 0, TAU); c.fill(); ccRidge(c, w, h, h * 0.56, 12, 40, '#8a6a86'); ccRidge(c, w, h, h * 0.7, 9, 17, '#5a4468');
    c.fillStyle = '#17111f'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.84); c.quadraticCurveTo(w * 0.5, h * 0.8, w * 0.8, h * 0.84); c.lineTo(w, h * 0.96); c.lineTo(w, h); c.fill(); const m = h * 0.33; uiSniper(c, w * 0.6, h * 0.825, m, 'fenwick');
    c.save(); c.translate(w * 0.6 - m * 1.35, h * 0.83); c.strokeStyle = c.fillStyle = '#17111f'; c.lineCap = c.lineJoin = 'round'; const L = (p, wd) => { c.lineWidth = wd * m; c.beginPath(); p.forEach((q) => c.lineTo(q[0] * m, -q[1] * m)); c.stroke(); }; L([[-1.7, 0.06], [-1.1, 0.1], [-0.6, 0.15], [-0.02, 0.4]], 0.12); L([[-0.02, 0.4], [0.16, 0.05], [0.38, 0.44]], 0.08); c.beginPath(); c.arc(0.12 * m, -0.6 * m, 0.15 * m, 0, TAU); c.fill(); L([[0.32, 0.55], [0.68, 0.58]], 0.11); L([[0.5, 0.5], [0.44, 0.02]], 0.03); L([[0.5, 0.5], [0.6, 0.02]], 0.03); c.restore();
    c.strokeStyle = '#17111f'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 22; i++) { const x = w * (0.3 + i * 0.033), s = Math.sin(t * 1.5 + i) * 1.5; c.moveTo(x, h * 0.86); c.quadraticCurveTo(x + 1, h * 0.8, x + 3 + s, h * (0.76 + (i % 3) * 0.02)); } c.stroke();
  },
  // two men, one line: a single round crossing both at once
  doubletap(c, w, h, t) {
    t = t || 0; cbSky3(c, w, h, '#1c1630', '#5a2e4a', '#c85a4a'); cbGlow(c, w * 0.72, h * 0.95, h * 1.1, '#ffa060', 0.35); ccBuildings(c, w, h, 12, '#1d1428', 'rgba(255,190,120,0.3)', 0.35); c.fillStyle = '#0f0a16'; c.fillRect(0, h * 0.92, w, h); const y = h * 0.36, u = (t * 0.5) % 1.6, hd = u * w * 1.05;
    [[0.62, 'fedora', 1], [0.82, 'beanie', -1]].forEach((q, i) => { const hit = hd > w * q[0] && u < 1.55; cbFig(c, w * q[0], h * 0.93, h * 0.74, { hat: q[1], hatCol: i ? '#c8372d' : '#1a1420', coat: i ? '#2a2f38' : '#3a2f2a', long: !i }, i ? 'arms' : 'smoke', q[2], t, { rim: 'rgba(255,190,140,0.75)' }); if (hit) { cbReticle(c, w * q[0], y, h * 0.11, 'rgba(255,90,74,0.95)', 1.4); } });
    c.strokeStyle = 'rgba(255,220,190,0.25)'; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); c.setLineDash([]); if (hd < w * 1.3) { const g = c.createLinearGradient(hd - w * 0.4, 0, hd, 0); g.addColorStop(0, 'rgba(255,120,70,0)'); g.addColorStop(1, 'rgba(255,236,200,1)'); c.fillStyle = g; c.fillRect(hd - w * 0.4, y - 1.2, w * 0.4, 2.4); }
  },
  // a hook, a load and somebody about to be very unlucky
  actofgod(c, w, h, t) {
    t = t || 0; const cyc = t % 3.6, fl = cyc < 0.1 || (cyc > 0.18 && cyc < 0.36) ? 1 : 0; cbSky3(c, w, h, fl ? '#6a78a8' : '#0e1424', fl ? '#a8b4dc' : '#26304a', fl ? '#dfe6fa' : '#4a5470'); const k = '#080b12', gy = h * 0.9, x = w * 0.66, sw = Math.sin(t * 1.3) * h * 0.05; ccBuildings(c, w, gy, 27, fl ? '#3a466a' : '#141b2c', 'rgba(255,214,140,0.4)', 0.25);
    c.strokeStyle = k; c.lineWidth = h * 0.03; c.beginPath(); c.moveTo(w * 0.92, gy); c.lineTo(w * 0.92, h * 0.06); c.moveTo(w * 0.97, gy); c.lineTo(w * 0.97, h * 0.06); c.moveTo(w * 0.52, h * 0.1); c.lineTo(w, h * 0.1); c.stroke(); c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 12; i++) { const y = gy - i * h * 0.075; c.moveTo(w * 0.92, y); c.lineTo(w * 0.97, y - h * 0.075); } for (let i = 0; i < 13; i++) { c.moveTo(w * (0.53 + i * 0.031), h * 0.1); c.lineTo(w * (0.545 + i * 0.031), h * 0.035); c.lineTo(w * (0.561 + i * 0.031), h * 0.1); } c.moveTo(w * 0.53, h * 0.035); c.lineTo(w * 0.92, h * 0.035); c.moveTo(x, h * 0.1); c.lineTo(x + sw, h * 0.27); c.stroke();
    c.save(); c.translate(x + sw, h * 0.27); c.rotate(-sw / h * 1.2); c.fillStyle = k; c.beginPath(); c.moveTo(0, -1); c.lineTo(-h * 0.17, h * 0.1); c.lineTo(h * 0.17, h * 0.1); c.fill(); c.fillStyle = '#7a4a22'; c.fillRect(-h * 0.19, h * 0.1, h * 0.38, h * 0.2); c.fillStyle = '#c98a45'; c.fillRect(-h * 0.19, h * 0.1, h * 0.38, 2); c.fillStyle = k; c.fillRect(-h * 0.1, h * 0.1, 1.6, h * 0.2); c.fillRect(h * 0.08, h * 0.1, 1.6, h * 0.2); c.restore();
    c.fillStyle = k; c.fillRect(0, gy, w, h); cbFig(c, x, gy + 1, h * 0.27, { hat: 'fedora', hatCol: '#1a1f2a', coat: '#7a2438', long: true }, 'phone', 1, t, { rim: 'rgba(220,230,255,0.7)' });
    if (fl) { const R = makeRng(Math.floor(t / 3.6) + 3); c.strokeStyle = '#ffffff'; c.lineCap = 'round'; c.lineWidth = 2; c.beginPath(); let px = w * 0.47, y = 0; c.moveTo(px, y); while (y < h * 0.62) { px += R.r(-6, 6); y += R.r(3, 7); c.lineTo(px, y); } c.stroke(); cbGlow(c, px, y, h * 0.4, '#dfe8ff', 0.7); }
  },
  // the owl, close, turning its head
  owl(c, w, h, t) {
    t = t || 0; cbSky3(c, w, h, '#070d20', '#14244a', '#2a3a62'); cbStars(c, w, h, 40, 77, t, 0.9); const mx = w * 0.52, my = h * 0.36; cbGlow(c, mx, my, h * 0.7, '#dfe6ff', 0.35); c.fillStyle = '#eceadb'; c.beginPath(); c.arc(mx, my, h * 0.2, 0, TAU); c.fill(); c.fillStyle = 'rgba(150,150,150,0.35)'; [[-0.06, -0.04, 0.05], [0.07, 0.05, 0.035], [-0.01, 0.1, 0.03]].forEach((q) => { c.beginPath(); c.arc(mx + q[0] * h, my + q[1] * h, q[2] * h, 0, TAU); c.fill(); });
    c.strokeStyle = '#0a0d14'; c.lineCap = 'round'; c.lineWidth = h * 0.06; c.beginPath(); c.moveTo(w * 0.42, h * 0.97); c.quadraticCurveTo(w * 0.72, h * 0.84, w * 1.03, h * 0.88); c.stroke(); c.lineWidth = h * 0.025; c.beginPath(); c.moveTo(w * 0.58, h * 0.9); c.lineTo(w * 0.52, h * 0.72); c.moveTo(w * 0.93, h * 0.87); c.lineTo(w * 0.98, h * 0.64); c.stroke();
    const x = w * 0.77, y = h * 0.5, s = h * 0.36; c.fillStyle = '#4a3a2c'; c.beginPath(); c.ellipse(x, y + s * 0.35, s * 0.62, s * 0.8, 0, 0, TAU); c.fill(); c.fillStyle = '#c9b08a'; c.beginPath(); c.ellipse(x, y + s * 0.5, s * 0.4, s * 0.58, 0, 0, TAU); c.fill(); c.fillStyle = '#5a4634'; for (let r = 0; r < 4; r++) for (let i = -2; i <= 2; i++) { const px = x + i * s * 0.15 + (r % 2) * s * 0.07, py = y + s * (0.2 + r * 0.2); if (Math.abs(px - x) < s * 0.34) { c.beginPath(); c.moveTo(px - 2, py); c.lineTo(px + 2, py); c.lineTo(px, py + 3); c.fill(); } } c.fillStyle = '#33271d'; [-1, 1].forEach((d) => { c.beginPath(); c.ellipse(x + d * s * 0.52, y + s * 0.4, s * 0.17, s * 0.66, d * -0.12, 0, TAU); c.fill(); });
    const tn = clamp(Math.sin(t * 0.7) * 1.8, -1, 1) * s * 0.1; c.fillStyle = '#4a3a2c'; c.beginPath(); c.ellipse(x, y - s * 0.3, s * 0.6, s * 0.5, 0, 0, TAU); c.fill(); cbPoly(c, '#33271d', [x - s * 0.56, y - s * 0.45, x - s * 0.5 + tn * 0.4, y - s * 1.02, x - s * 0.16, y - s * 0.72]); cbPoly(c, '#33271d', [x + s * 0.56, y - s * 0.45, x + s * 0.5 + tn * 0.4, y - s * 1.02, x + s * 0.16, y - s * 0.72]);
    const bk = t % 4.3 < 0.16 ? 0.12 : 1; [-1, 1].forEach((d) => { const ex = x + d * s * 0.25 + tn, ey = y - s * 0.3; c.fillStyle = '#c9b08a'; c.beginPath(); c.arc(ex, ey, s * 0.27, 0, TAU); c.fill(); c.fillStyle = '#ffb81e'; c.beginPath(); c.ellipse(ex, ey, s * 0.17, s * 0.17 * bk, 0, 0, TAU); c.fill(); c.fillStyle = '#0a0806'; c.beginPath(); c.ellipse(ex + tn * 0.25, ey, s * 0.09, s * 0.09 * bk, 0, 0, TAU); c.fill(); if (bk === 1) { c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + tn * 0.25 + s * 0.035, ey - s * 0.035, s * 0.028, 0, TAU); c.fill(); } }); cbPoly(c, '#2a2018', [x + tn - s * 0.06, y - s * 0.2, x + tn + s * 0.06, y - s * 0.2, x + tn, y - s * 0.02]); c.fillStyle = '#d8a040'; [-0.24, -0.14, 0.12, 0.22].forEach((q) => c.fillRect(x + q * s, y + s * 1.02, 2, s * 0.14));
  },
});
{ const old = CB.cardMoves, more = { harbour: 1, ashlock: 1, towers: 1, ridge: 1, moon: 1, kestrel: 1, storm: 1, coil: 1, aurora: 1, coldbore: 1, duck: 1, ghostcard: 1, kilometre: 1, shelfneon: 1, shelfsunset: 1, spotter: 1, doubletap: 1, actofgod: 1, owl: 1 };
  CB.cardMoves = function (id) { return !!more[id] || old(id); }; }
