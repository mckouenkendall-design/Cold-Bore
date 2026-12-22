// ---------------------------------------------------------------------------
// Small parts drawn on the rifles (used by gunShapes in 11_gunart.js): screws, pins, ejection
// ports, rail slots, serrations, checkering, stippling, flutes, stamped lettering.
//
// Everything is drawn in rifle units with see-through darks and lights, so it sits on any skin.
// The light comes from the upper left, as on every other piece of the rifle.
// ---------------------------------------------------------------------------
const gdK = (a) => 'rgba(0,0,0,' + a + ')', gdW = (a) => 'rgba(255,255,255,' + a + ')';
// A closed outline from corners [x, y, radius, ...]: each corner is eased round by its own radius.
function gdSoft(tri, steps) {
  const n = tri.length / 3, out = []; steps = steps || 5;
  for (let i = 0; i < n; i++) {
    const a = ((i + n - 1) % n) * 3, b = i * 3, c = ((i + 1) % n) * 3, cx = tri[b], cy = tri[b + 1], r = tri[b + 2];
    if (!r) { out.push(cx, cy); continue; }
    const la = Math.hypot(tri[a] - cx, tri[a + 1] - cy) || 1, lb = Math.hypot(tri[c] - cx, tri[c + 1] - cy) || 1, ra = Math.min(r, la * 0.48) / la, rb = Math.min(r, lb * 0.48) / lb;
    const ax = cx + (tri[a] - cx) * ra, ay = cy + (tri[a + 1] - cy) * ra, bx = cx + (tri[c] - cx) * rb, by = cy + (tri[c + 1] - cy) * rb;
    for (let k = 0; k <= steps; k++) { const t = k / steps, u = 1 - t; out.push(u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by); }
  }
  return out;
}
// The same for an open line (trigger guards, triggers, levers).
const gdOpen = gdSoft; // (the two ends carry radius 0, so they stay put)
// Light turning round a wheel or a polished spot (older phones without that kind of gradient get a slanted one).
const gdConic = (c, a, x, y, r) => (c.createConicGradient ? c.createConicGradient(a, x, y) : c.createLinearGradient(x - r, y - r, x + r, y + r));
const gdPath = (c, pts, close) => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); if (close) c.closePath(); };
const gdRR = (c, x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
// A line cut into the surface: dark, with its lower lip catching the light.
function gdGroove(c, pts, w, a) {
  w = w || 0.18; a = a === undefined ? 0.5 : a;
  c.save(); c.translate(w * 0.35, w * 0.75); gdPath(c, pts); c.strokeStyle = gdW(a * 0.36); c.lineWidth = w * 0.8; c.stroke(); c.restore();
  gdPath(c, pts); c.strokeStyle = gdK(a); c.lineWidth = w; c.stroke();
}
// A hole or slot milled into the surface, with an optional floor colour.
function gdSlot(c, x, y, w, h, r, floor) {
  gdRR(c, x + 0.05, y + 0.16, w, h, r); c.fillStyle = gdW(0.2); c.fill();
  gdRR(c, x, y, w, h, r); c.fillStyle = floor || '#0b0c0f'; c.fill();
  c.save(); c.clip(); c.fillStyle = gdK(0.55); c.fillRect(x, y, w, h * 0.3); if (w !== h) { c.fillStyle = gdW(0.07); c.fillRect(x, y + h * 0.72, w, h * 0.3); } c.restore();
}
// A screw head in its recess. kind: 'slot' | 'hex' | 'torx' | 'pin'
function gdScrew(c, x, y, r, kind, rot, col) {
  c.beginPath(); c.arc(x + r * 0.08, y + r * 0.16, r * 1.22, 0, TAU); c.fillStyle = gdW(0.16); c.fill();
  c.beginPath(); c.arc(x, y, r * 1.18, 0, TAU); c.fillStyle = gdK(0.62); c.fill();
  const g = c.createLinearGradient(x - r * 0.7, y - r, x + r * 0.6, y + r); g.addColorStop(0, col ? mix(col, '#ffffff', 0.5) : '#a7afb8'); g.addColorStop(0.45, col || '#5b626b'); g.addColorStop(1, col ? mix(col, '#000000', 0.5) : '#2c3036');
  c.beginPath(); c.arc(x, y, r * 0.92, 0, TAU); c.fillStyle = g; c.fill();
  c.strokeStyle = gdK(0.8); c.fillStyle = gdK(0.8); rot = rot === undefined ? x * 1.7 : rot;
  if (kind === 'hex' || kind === 'torx') { const n = kind === 'hex' ? 6 : 12; c.beginPath(); for (let i = 0; i < n; i++) { const a = rot + (i / n) * TAU, q = r * (n === 12 && i % 2 ? 0.34 : 0.5); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
  else if (kind !== 'pin') { c.lineWidth = r * 0.3; c.beginPath(); c.moveTo(x - Math.cos(rot) * r * 0.82, y - Math.sin(rot) * r * 0.82); c.lineTo(x + Math.cos(rot) * r * 0.82, y + Math.sin(rot) * r * 0.82); c.stroke(); }
  else { c.beginPath(); c.arc(x, y, r * 0.3, 0, TAU); c.fillStyle = gdK(0.4); c.fill(); }
}
// A row of small cuts. slant: how far each cut leans.
function gdCuts(c, x0, x1, y, h, pitch, slant, w, a) {
  c.lineWidth = w || pitch * 0.36; slant = slant || 0; a = a || 0.55;
  for (const q of [[pitch * 0.34, gdW(a * 0.34)], [0, gdK(a)]]) { c.strokeStyle = q[1]; c.beginPath(); for (let x = x0; x <= x1 + 1e-6; x += pitch) { c.moveTo(x + q[0] + slant, y); c.lineTo(x + q[0], y + h); } c.stroke(); }
}
// A knurled ring or knob seen from the side: cuts that crowd together toward the top and bottom edges.
function gdKnurl(c, x, y, w, h, n, across) {
  n = n || 9;
  for (const q of [[0.07, gdW(0.2)], [0, gdK(0.6)]]) {
    c.strokeStyle = q[1]; c.lineWidth = Math.min(0.2, (across ? w : h) / n * 0.4); c.beginPath();
    for (let i = 1; i < n; i++) { const t = 0.5 - 0.5 * Math.cos((i / n) * Math.PI); if (across) { c.moveTo(x + w * t + q[0], y); c.lineTo(x + w * t + q[0], y + h); } else { c.moveTo(x, y + h * t + q[0]); c.lineTo(x + w, y + h * t + q[0]); } }
    c.stroke();
  }
}
// The cross slots of a rail for mounting things.
function gdRail(c, x0, x1, y, h, pitch) {
  pitch = pitch || 1.25; const n = Math.max(1, Math.floor((x1 - x0) / pitch)), p = (x1 - x0) / n;
  for (let i = 0; i < n; i++) { const x = x0 + i * p + p * 0.3; c.fillStyle = gdK(0.72); c.fillRect(x, y, p * 0.42, h * 0.62); c.fillStyle = gdW(0.2); c.fillRect(x + p * 0.42, y, p * 0.09, h * 0.62); }
  c.fillStyle = gdW(0.12); c.fillRect(x0, y + h * 0.66, x1 - x0, h * 0.1);
}
// Diamond checkering cut into wood, inside its own border.
function gdChecker(c, pts, pitch, ang) {
  let a = 1e9, b = 1e9, d = -1e9, e = -1e9; for (let i = 0; i < pts.length; i += 2) { a = Math.min(a, pts[i]); d = Math.max(d, pts[i]); b = Math.min(b, pts[i + 1]); e = Math.max(e, pts[i + 1]); }
  c.save(); gdPath(c, pts, true); c.clip(); c.fillStyle = gdK(0.13); c.fill(); pitch = pitch || 0.52; const sl = Math.tan(ang || 0.62), H = e - b, L = H / sl;
  for (const q of [[0.1, gdW(0.17)], [0, gdK(0.5)]]) { c.strokeStyle = q[1]; c.lineWidth = 0.13; c.beginPath(); for (let x = a - L; x < d + L; x += pitch / Math.sin(ang || 0.62) * 0.62) { c.moveTo(x, b + q[0]); c.lineTo(x + L, e + q[0]); c.moveTo(x + L, b + q[0]); c.lineTo(x, e + q[0]); } c.stroke(); }
  c.restore(); gdPath(c, pts.concat(pts[0], pts[1])); c.strokeStyle = gdW(0.2); c.lineWidth = 0.34; c.stroke(); c.strokeStyle = gdK(0.6); c.lineWidth = 0.18; c.stroke();
}
// Rough moulded or stippled grip texture inside an outline.
function gdStipple(c, pts, pitch, seed) {
  let a = 1e9, b = 1e9, d = -1e9, e = -1e9; for (let i = 0; i < pts.length; i += 2) { a = Math.min(a, pts[i]); d = Math.max(d, pts[i]); b = Math.min(b, pts[i + 1]); e = Math.max(e, pts[i + 1]); }
  const R = makeRng(seed || 7); pitch = pitch || 0.5; c.save(); gdPath(c, pts, true); c.clip(); c.fillStyle = gdK(0.16); c.fill();
  const D = []; for (let y = b, j = 0; y < e; y += pitch * 0.86, j++) for (let x = a + (j & 1) * pitch * 0.5; x < d; x += pitch) D.push(x + R.r(-0.12, 0.12) * pitch, y + R.r(-0.12, 0.12) * pitch, pitch * R.r(0.2, 0.3));
  for (const q of [[0.07, gdW(0.2)], [0, gdK(0.5)]]) { c.fillStyle = q[1]; c.beginPath(); for (let i = 0; i < D.length; i += 3) { c.moveTo(D[i] + D[i + 2] + q[0], D[i + 1] + q[0]); c.arc(D[i] + q[0], D[i + 1] + q[0], D[i + 2], 0, TAU); } c.fill(); }
  c.restore(); gdPath(c, pts.concat(pts[0], pts[1])); c.strokeStyle = gdK(0.35); c.lineWidth = 0.16; c.stroke();
}
// An ejection port with the bolt lying in it. o.flute: spiral cuts on the bolt; o.brass: a round part way in.
function gdPort(c, x, y, w, h, o) {
  o = o || {};
  gdRR(c, x - 0.12, y - 0.1, w + 0.32, h + 0.36, 0.5); c.fillStyle = gdW(0.2); c.fill();
  gdRR(c, x, y, w, h, 0.42); c.fillStyle = '#08090b'; c.fill(); c.save(); c.clip();
  const bw = w * (o.open || 0.72), g = c.createLinearGradient(0, y + h * 0.16, 0, y + h * 0.94); g.addColorStop(0, '#6e767f'); g.addColorStop(0.28, '#c3c9d0'); g.addColorStop(0.55, '#7d858e'); g.addColorStop(1, '#33383e');
  c.fillStyle = g; c.fillRect(x, y + h * 0.16, bw, h * 0.8);
  if (o.flute) { c.strokeStyle = 'rgba(20,23,27,0.65)'; c.lineWidth = 0.26; c.beginPath(); for (let q = x - 1; q < x + bw; q += 1.15) { c.moveTo(q, y + h); c.lineTo(q + 1.1, y); } c.stroke(); }
  else { c.fillStyle = 'rgba(20,23,27,0.6)'; c.fillRect(x + bw * 0.2, y + h * 0.5, bw * 0.8, h * 0.14); } // the extractor's groove
  c.fillStyle = 'rgba(10,12,14,0.7)'; c.fillRect(x + bw - 0.14, y + h * 0.16, 0.14, h * 0.8);
  if (o.brass) { const g2 = c.createLinearGradient(0, y + h * 0.3, 0, y + h * 0.86); g2.addColorStop(0, '#f0d489'); g2.addColorStop(0.5, '#c0913a'); g2.addColorStop(1, '#6b4c17'); c.fillStyle = g2; c.fillRect(x + bw, y + h * 0.3, w - bw, h * 0.56); }
  c.fillStyle = gdK(0.5); c.fillRect(x, y, w, h * 0.16); c.restore();
}
// Grooves milled along a barrel.
function gdFlutes(c, x0, x1, ys, w) {
  if (x1 - x0 < 3) return;
  ys.forEach((y) => { gdRR(c, x0 + 0.1, y - w / 2 + 0.12, x1 - x0, w, w / 2); c.fillStyle = gdW(0.2); c.fill(); gdRR(c, x0, y - w / 2, x1 - x0, w, w / 2); c.fillStyle = gdK(0.5); c.fill(); });
}
// Stamped letters, h units tall, baseline at y.
function gdText(c, x, y, h, text, o) {
  o = o || {}; c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); c.scale(h / 20, h / 20); c.font = (o.font || '700 27px "Arial Narrow",Arial,sans-serif'); c.textAlign = o.align || 'left'; c.textBaseline = 'alphabetic';
  if (o.col) { c.fillStyle = o.col; c.fillText(text, 0, 0); } else { c.fillStyle = gdW(0.24); c.fillText(text, 0.8, 1.8); c.fillStyle = gdK(0.62); c.fillText(text, 0, 0); }
  c.restore();
}
// Ribs or cuts between two edges of a magazine: quad = [tl, tr, br, bl] as x, y pairs, from share a to share b of its length.
function gdRibs(c, q, a, b, n, inset, w) {
  const L = []; for (let i = 0; i < n; i++) { const t = a + (b - a) * (i / Math.max(1, n - 1)), lx = lerp(q[0], q[6], t), ly = lerp(q[1], q[7], t), rx = lerp(q[2], q[4], t), ry = lerp(q[3], q[5], t); L.push([lerp(lx, rx, inset), lerp(ly, ry, inset), lerp(rx, lx, inset), lerp(ry, ly, inset)]); }
  L.forEach((p) => gdGroove(c, p, w || 0.22, 0.5));
}
// A steel loop for the sling, on its stud.
function gdSwivel(c, x, y) { c.fillStyle = '#6b727b'; c.fillRect(x - 0.35, y - 0.2, 0.7, 0.7); c.strokeStyle = gdK(0.7); c.lineWidth = 0.62; c.beginPath(); c.ellipse(x, y + 1.15, 1.15, 0.8, 0, 0, TAU); c.stroke(); c.strokeStyle = '#8b939d'; c.lineWidth = 0.34; c.stroke(); }
// Two small stamps a proof house leaves on a barrel.
function gdProof(c, x, y, r) { [[0, 'P'], [r * 2.8, 'V']].forEach((q) => { for (const k of [[0.1, gdW(0.24)], [0, gdK(0.6)]]) { c.strokeStyle = k[1]; c.lineWidth = r * 0.22; c.beginPath(); c.ellipse(x + q[0] + k[0] * 0.6, y + k[0], r * 0.9, r * 1.15, 0, 0, TAU); c.stroke(); } gdText(c, x + q[0], y + r * 0.52, r * 1.05, q[1], { align: 'center' }); }); }
// A round knob or dial seen end on, with a cut edge.
function gdDial(c, x, y, r, n) { c.strokeStyle = gdK(0.55); c.lineWidth = r * 0.16; c.beginPath(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; c.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); c.lineTo(x + Math.cos(a) * r * 0.98, y + Math.sin(a) * r * 0.98); } c.stroke(); c.strokeStyle = gdK(0.5); c.lineWidth = 0.14; c.beginPath(); c.arc(x, y, r * 0.72, 0, TAU); c.stroke(); c.strokeStyle = gdW(0.3); c.beginPath(); c.arc(x, y, r * 0.6, Math.PI * 1.05, Math.PI * 1.6); c.stroke(); }

// ---- what makes each rifle itself -----------------------------------------------------------------
// Each entry is drawn on the finished body of that rifle. d: { K, s, fore, hgEnd, stock } from gunShapes.
const GUN_MARKS = {
  fenwick: (c, d) => { // a gentleman's deer rifle: cut checkering, a silver initial plate, a dark fore-end tip
    if (d.stock !== 'st_thumb') { gdPath(c, [-24.6, 2.1, -23.4, 1.2, -21.2, 1.2, -20, 2.1, -21.2, 3.0, -23.4, 3.0], true); c.fillStyle = '#c9cdd2'; if (d.stock !== 'st_skel') { c.fill(); c.strokeStyle = gdK(0.55); c.lineWidth = 0.16; c.stroke(); gdText(c, -22.3, 2.55, 1.05, 'FS', { align: 'center', font: 'italic 700 26px Georgia,serif' }); } }
    gdText(c, 27.5, -3.05, 0.85, 'FENWICK & SONS   MODEL 77   .308 WIN', { font: '600 25px Georgia,serif' });
  },
  ratter: (c, d) => { // a farm gun: tally marks cut in the stock with a penknife
    gdText(c, 26.4, -3.1, 0.72, 'TARN ARMS  .22 L.R.');
    if (d.stock === 'st_skel') return;
    const L = [[-22, 1.4], [-21.1, 1.3], [-20.2, 1.45], [-19.3, 1.35]]; L.forEach((q) => gdGroove(c, [q[0], q[1], q[0] + 0.15, q[1] + 2.1], 0.22, 0.6)); gdGroove(c, [-22.7, 3.1, -18.6, 1.7], 0.22, 0.6); gdGroove(c, [-17.4, 1.5, -17.2, 3.4], 0.22, 0.6); gdGroove(c, [-16.5, 1.4, -16.4, 3.5], 0.22, 0.6);
  },
  kessler: (c, d) => { // service rifle: takedown disc and sling slot in the butt, cross bolt, a serial and proof marks
    if (d.stock !== 'st_skel') { gdScrew(c, -27.6, 2.6, 1.15, 'pin', 0, '#8a9097'); gdSlot(c, -22.6, 0.9, 1.1, 3.4, 0.5, '#1a100a'); }
    gdScrew(c, 11.4, 0.2, 0.75, 'slot', 0.5); gdText(c, 16.4, -3.15, 0.82, '4417'); gdProof(c, 19.7, -3.5, 0.46);
    gdText(c, -15.5, 1.0, 1.3, 'K', { align: 'center' }); c.strokeStyle = gdK(0.5); c.lineWidth = 0.16; c.beginPath(); c.arc(-15.5, 0.52, 1.15, 0, TAU); c.stroke();
  },
  whisper: (c, d) => { gdText(c, 16.7, -3.2, 0.72, 'VESPER'); if (d.stock === 'st_std' || d.stock === 'st_cheek') { gdGroove(c, [-33.5, -0.2, -17, -1.0, -14.6, 0.6, -17.2, 2.8, -33.4, 6.2], 0.22, 0.42); } },
  marrow: (c, d) => { gdText(c, 16.6, -3.2, 0.62, 'MARROW 6.5'); if (d.stock === 'st_std' || d.stock === 'st_cheek') { c.save(); c.translate(-25, 2.4); c.strokeStyle = gdK(0.5); c.lineWidth = 0.32; c.beginPath(); c.moveTo(-3.6, 1.6); c.lineTo(-1.1, -1.6); c.lineTo(0.3, 0.1); c.lineTo(1.4, -1.0); c.lineTo(3.6, 1.6); c.stroke(); c.restore(); } },
  lark: (c, d) => { gdText(c, 11.6, 0.6 * d.s, 0.82, 'LARK DMR-5'); },
  corvid: (c, d) => { gdText(c, 11.6, 0.6 * d.s, 0.74, 'CORVID SR-10'); if (d.stock === 'st_skel') return; c.save(); c.translate(-16.4 * d.s, -3.5 * d.s); c.rotate(-0.25); c.fillStyle = gdK(0.45); c.beginPath(); c.moveTo(-2.6, 0.1); c.quadraticCurveTo(-0.4, -1.5, 3, -0.1); c.quadraticCurveTo(0.4, 1.0, -2.6, 0.1); c.fill(); c.strokeStyle = gdW(0.3); c.lineWidth = 0.13; c.beginPath(); c.moveTo(-3.4, 0.3); c.quadraticCurveTo(0, -0.3, 2.7, -0.1); for (let i = 0; i < 6; i++) { const x = -1.8 + i * 0.72; c.moveTo(x, -0.05); c.lineTo(x - 0.45, -0.62); c.moveTo(x, -0.02); c.lineTo(x - 0.5, 0.42); } c.stroke(); c.restore(); }, // a black feather on the stock
  orlov: (c) => { c.strokeStyle = gdK(0.6); c.lineWidth = 0.16; c.beginPath(); c.moveTo(3.2, -1.2); c.lineTo(5.0, -1.2); c.lineTo(4.1, -2.75); c.closePath(); c.stroke(); gdText(c, 4.1, -1.38, 0.62, '1', { align: 'center' }); gdText(c, 5.8, -1.3, 0.95, 'SVK 1974  No.0815'); },
  hush: (c) => { c.strokeStyle = gdK(0.6); c.lineWidth = 0.16; c.beginPath(); c.moveTo(3.2, -1.2); c.lineTo(5.0, -1.2); c.lineTo(4.1, -2.75); c.closePath(); c.stroke(); gdText(c, 5.8, -1.3, 0.95, 'VSK-9  0417'); },
  halden: (c, d) => { // police armoury: a property sticker on the fore-end
    const y = -5.35 * d.s; c.fillStyle = '#d8dce0'; gdRR(c, 27.2, y, 7.2, 1.1, 0.15); c.fill(); c.strokeStyle = gdK(0.5); c.lineWidth = 0.1; c.stroke(); gdText(c, 27.5, y + 0.83, 0.7, 'POLICE 07', { col: '#23303f' }); c.fillStyle = '#23303f'; [0, 0.25, 0.42, 0.75, 0.9, 1.15].forEach((q, i) => c.fillRect(32.75 + q, y + 0.18, i % 2 ? 0.08 : 0.15, 0.74)); gdText(c, 3, -0.15, 0.9, 'HALDEN  .308'); },
  ibex: (c) => { gdText(c, 10.5, -0.1, 0.85, 'IBEX  6.5  TAKEDOWN'); c.save(); c.translate(43.8, -3.1); c.scale(1.25, 1.25); [[1, gdW(0.2), 0.12], [1, gdK(0.55), 0]].forEach((q) => { c.strokeStyle = q[1]; c.lineWidth = 0.42; [0, 0.95].forEach((o) => { c.beginPath(); c.arc(o + 0.2, 0.3 + q[2], 1.35 - o * 0.35, Math.PI * 0.95, Math.PI * 1.95); c.stroke(); }); }); c.restore(); },
  vantage: (c, d) => { gdText(c, 3, -0.15, 0.9, 'VANTAGE .300 MAG'); c.fillStyle = '#4a9bff'; c.fillRect(26.6, -5.4 * d.s, 0.45, 4.2 * d.s); },
  northwind: (c) => { gdText(c, 6.3, -0.05, 0.95, 'NORTHWIND 338'); c.save(); c.translate(3.4, -0.5); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.fillStyle = gdK(0.62); c.beginPath(); c.moveTo(0, -1.5); c.lineTo(0.32, -0.32); c.lineTo(0, 0); c.closePath(); c.fill(); c.fillStyle = gdW(0.34); c.beginPath(); c.moveTo(0, -1.5); c.lineTo(-0.32, -0.32); c.lineTo(0, 0); c.closePath(); c.fill(); } c.restore(); },
  anvil: (c, d) => { // plate and bolts, a yellow warning label
    c.save(); c.translate(26.2, 1.55); gdRR(c, 27.2, -6.2, 4.6, 1.7, 0.15); c.clip(); c.fillStyle = '#d9a92a'; c.fillRect(27, -7, 8, 4); c.fillStyle = '#17181a'; for (let x = 25; x < 35; x += 1.3) { c.beginPath(); c.moveTo(x, -4.2); c.lineTo(x + 0.65, -4.2); c.lineTo(x + 2.05, -6.4); c.lineTo(x + 1.4, -6.4); c.fill(); } c.restore();
    gdText(c, 3.0, -0.05, 1.05, 'BISHOP  .50'); },
  aria: (c) => { gdText(c, 3, -0.05, 1.5, 'Aria', { font: 'italic 400 27px Georgia,serif', col: '#c9a24a' }); gdText(c, 7.4, -0.05, 0.75, 'LONGBOW .408'); },
};
