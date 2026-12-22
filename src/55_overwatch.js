// ---------------------------------------------------------------------------
// Overwatch: one position over a living scene, and short jobs called in one after another. They
// get harder as they go. A streak multiplies the points; three mistakes and the run is over.
//
// It is an ordinary mission (owMission) played by the ordinary simulation, on the scenes the
// contracts use, with ordinary actors and vehicles. It is a practice mission as far as the rest
// of the game knows, so no alarm ends it and its result comes to UI.owResult (56_ui_overwatch.js).
//
//   owMission({ seed, daily })   the mission for a seed. The same seed gives the same place, the
//                                same jobs in the same order, the same people and the same wind.
//   owJob(seed, n, arena)        job number n of that run as plain data. It depends on nothing
//                                but its arguments, never on how the player is doing.
//   sim.ow                       the run as it stands: { n, state, job, lives, streak, score ... }
//
// The people of a job walk in while the job before it is still going on, so when it is called
// they are already part of the crowd. If anything happens to one of them first (a stray round, a
// panic), somebody dressed the same walks in to take the place.
//
// Seven kinds of job:
//   find     one person in a line-up, from a description; the others share part of it
//   drop     a courier on the way to hand a bag over
//   protect  a walker to keep alive: somebody in the crowd is going to draw on them
//   crowd    somebody standing still behind a stream of people, and one round to do it with
//   car      a car to stop, by a tyre or by its driver
//   run      somebody sprinting for the corner
//   window   a lookout who keeps showing himself at a window for a few seconds
// ---------------------------------------------------------------------------
const OW_LIVES = 3, OW_MULT_MAX = 5, OW_STEP = 3; // three clean jobs in a row raise the multiplier by one
const OW_DAILY_JOBS = 6;
const owMult = (streak) => Math.min(OW_MULT_MAX, 1 + Math.floor(streak / OW_STEP));
// How hard job n is, from 0 (the first) to 1 (from about the twentieth on).
const owHard = (n) => clamp((n - 1) / 19, 0, 1);

// ---- the places ----------------------------------------------------------------------------
// line(H, x): somebody on foot at x. half: how far either side of the middle jobs take place.
// edge: where people come in and leave. road(H): the plane cars use, or null. wins(H): windows a
// lookout can use, each { at(dx), x, say }. No parked cars on the road: traffic uses it.
function owStreetRow() {
  const row = [
    { w: 17, floors: 5, wall: '#8a5444', tank: 0.7, wins: { '2,2': { open: true, blind: 0, lit: true } } },
    { w: 15, floors: 4, wall: '#a0876e', shop: { sign: 'LAUNDRY', awning: '#3b6ea5' }, antenna: 0.3, wins: { '2,1': { open: true, blind: 0, lit: true } } },
    { w: 19, floors: 6, wall: '#6d727c', hut: 0.15, door: 2, wins: { '3,2': { open: true, blind: 0, lit: true } } },
    { w: 14, floors: 4, wall: '#94614c', shop: { sign: 'DELI', awning: '#b33a3a', door: true }, wins: { '1,1': { open: true, blind: 0, lit: true } } },
    { w: 16, floors: 5, wall: '#7c6a5a', tank: 0.3, wins: { '2,1': { open: true, blind: 0, lit: true } } },
  ];
  return row;
}
const OW_FLOOR = ['ground floor', 'second floor', 'third floor', 'fourth floor', 'fifth floor'];
function owStreetWins(H) {
  return [['b1', 2, 2, 'far left'], ['b2', 2, 1, 'over the LAUNDRY'], ['b3', 3, 2, 'in the middle'], ['b4', 1, 1, 'over the DELI'], ['b5', 2, 1, 'far right']]
    .filter((w) => H[w[0]] && H[w[0]].win(w[1], w[2])).map((w) => ({ at: (dx) => H.inWin(H[w[0]], w[1], w[2], dx), x: H[w[0]].winX(w[2]), say: OW_FLOOR[w[1]] + ', ' + w[3] }));
}
const owStreet = (o) => ({
  setup() { return SCN.street(Object.assign({ cars: [], row: owStreetRow() }, o)); }, line: (H, x) => H.street(x), front: (H) => H.PS, half: 22, edge: [-47, 47], road: (H) => ({ plane: H.PR, y: 0, x: 74 }), wins: owStreetWins,
});
const OW_ARENAS = [
  Object.assign(owStreet({ z: 155, time: 'dusk', seed: 3 }), { id: 'brick', name: 'Tannery roof', place: 'Brickworks, dusk', eye: [0, 16, 0], look: [0, 3] }),
  { id: 'quay', name: 'Fish market roof', place: 'The docks, sunset', eye: [0, 20, 0], look: [-14, 3], setup() { return SCN.docks({ z: 190, time: 'dusk', seed: 4 }); }, line: (H, x) => H.quay(x), front: (H) => H.PQ, mid: -10, half: 20, edge: [-56, 34], road: () => null, wins: () => [], windy: 1.25 },
  Object.assign(owStreet({ z: 150, time: 'day', seed: 11 }), { id: 'noon', name: 'Print works roof', place: 'Brickworks, midday', eye: [0, 17, 0], look: [0, 3] }),
  { id: 'yard', name: 'Water tower', place: 'The rail yard, evening', eye: [0, 26, 0], look: [6, 3], setup() { return SCN.yard({ z: 230, time: 'dusk', seed: 5 }); }, line: (H, x) => H.strip(x), front: (H) => H.PM, half: 22, edge: [-48, 48], road: () => null, wins: () => [] },
  Object.assign(owStreet({ z: 150, time: 'night', weather: 'rain', seed: 8, lampReach: 14 }), { id: 'rain', name: 'Tannery roof', place: 'Brickworks, night rain', eye: [0, 18, 0], look: [0, 3] }),
  { id: 'lawn', name: 'Chapel tower', place: 'The estate, a garden party', eye: [0, 40, 0], look: [6, 3], setup() { return SCN.estate({ z: 280, time: 'day', seed: 7, party: true, cams: false }); }, line: (H, x) => H.lawn(x), front: (H) => H.PG, mid: 8, half: 20, edge: [-38, 54], road: () => null, wins: () => [] },
];
const OW_ARENA_BY_ID = {}; OW_ARENAS.forEach((A) => { OW_ARENA_BY_ID[A.id] = A; });
const owArenaOf = (seed) => OW_ARENAS[owRng(seed, 0, 5).i(0, OW_ARENAS.length - 1)];

// A random series for one part of one run: (seed, job number, which part).
function owRng(seed, n, part) { return makeRng(hashStr('ow/' + seed + '/' + n + '/' + (part || 0))); }

// ---- who people are ---------------------------------------------------------------------------
// The crowd wears greys and browns and carries nothing much. Anyone who matters to a job wears
// two of these colours, so a passer-by can never fit a description by accident.
const OW_COL = { red: '#d23a2c', yellow: '#ecbd36', blue: '#2f74c8', green: '#3c9a50', white: '#f2eee2' };
const OW_HATS = [['cap', 'cap'], ['beanie', 'beanie'], ['fedora', 'hat'], ['hardhat', 'hard hat'], ['beret', 'beret']];
const OW_BAGS = [['case', 'a case'], ['duffel', 'a duffel bag'], ['backpack', 'a backpack'], ['guitar', 'a guitar case'], ['flowers', 'flowers']];
const owCap = (s) => s[0].toUpperCase() + s.slice(1);
// what: { hat: [kind index, colour], coat: colour, bag: index or null }
function owLook(w, R) {
  const L = { h: R.r(0.97, 1.05), hat: OW_HATS[w.hat[0]][0], hatCol: OW_COL[w.hat[1]], coat: OW_COL[w.coat], long: !!w.long };
  if (w.bag !== null && w.bag !== undefined) { L.bag = OW_BAGS[w.bag][0]; if (w.bagCol) L.bagCol = OW_COL[w.bagCol]; }
  return L;
}
const owHatSay = (w) => w.hat[1] + ' ' + OW_HATS[w.hat[0]][1];
const owSay = (w) => owHatSay(w) + ', ' + w.coat + ' coat' + (w.bag !== null && w.bag !== undefined ? ', ' + OW_BAGS[w.bag][1] : '');
function owWho(R, o) {
  o = o || {};
  const cols = Object.keys(OW_COL), coat = R.pick(cols.filter((c) => c !== o.notCoat)), hatC = R.pick(cols.filter((c) => c !== coat && c !== o.notHat));
  return { hat: [R.hat || 0, hatC], coat, long: R.chance(0.5), bag: o.bag ? R.i(0, OW_BAGS.length - 1) : null };
}
// Somebody like w, with k things about them different (hat colour, coat colour, what they carry).
function owLike(w, R, k) {
  const cols = Object.keys(OW_COL), q = { hat: w.hat.slice(), coat: w.coat, long: w.long, bag: w.bag }, what = ['hat', 'coat'].concat(w.bag === null ? [] : ['bag']);
  for (let i = 0; i < k && what.length; i++) {
    const f = what.splice(R.i(0, what.length - 1), 1)[0];
    if (f === 'hat') q.hat[1] = R.pick(cols.filter((c) => c !== w.hat[1] && c !== q.coat && c !== w.coat));
    else if (f === 'coat') q.coat = R.pick(cols.filter((c) => c !== w.coat && c !== q.hat[1]));
    else q.bag = R.pick(OW_BAGS.map((b, j) => j).filter((j) => j !== w.bag));
  }
  return q;
}
// A passer-by.
function owPasser(R) {
  const L = { h: R.r(0.93, 1.06) }, hat = R.pick([null, null, null, 'cap', 'fedora', 'beanie', 'sun']);
  if (hat) { L.hat = hat; L.hatCol = R.pick(['#3a3f47', '#5a4634', '#6b7078']); } else L.hair = R.pick(['short', 'long', 'bun', 'short']);
  if (R.chance(0.6)) { L.coat = R.pick(['#5b626b', '#4a4038', '#6e5b46', '#3b414b']); L.long = R.chance(0.3); }
  const bag = R.pick([null, null, null, 'cup', 'paper']); if (bag) L.bag = bag;
  return L;
}

// ---- the jobs ------------------------------------------------------------------------------------
// Every kind once before any comes round again. The first job of a run is always a line-up.
function owKind(seed, n, A) {
  const all = ['find', 'drop', 'protect', 'crowd', 'run'].concat(A.road ? ['car'] : [], A.win ? ['window'] : []);
  const len = all.length, bag = Math.floor((n - 1) / len), R = owRng(seed, bag, 1), b = all.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = R.i(0, i), t = b[i]; b[i] = b[j]; b[j] = t; }
  if (bag === 0) { b.splice(b.indexOf('find'), 1); b.unshift('find'); }
  else { const P = owKind(seed, bag * len, A); if (b[0] === P) { b.push(b.shift()); } } // never the same kind twice running
  return b[(n - 1) % len];
}
// Three jobs are on the street at once (the one being played and the two after it). Each keeps to its
// own third of the standing places, so nobody waiting for a later job ever stands in front of this one's man.
const OW_CELL = 1.25;
const owSnap = (x, n) => (Math.round((x / OW_CELL - (n % 3)) / 3) * 3 + (n % 3)) * OW_CELL;
// Spots along the line at least `gap` metres apart, in a random order.
function owSpots(R, m, half, gap) {
  const w = (half * 2) / m, out = [];
  for (let i = 0; i < m; i++) out.push(-half + w * (i + 0.5) + R.r(-1, 1) * Math.max(0, (w - gap) / 2));
  for (let i = m - 1; i > 0; i--) { const j = R.i(0, i), t = out[i]; out[i] = out[j]; out[j] = t; }
  return out;
}
// A: { mid, half, road (yes or no), win (the windows' descriptions, or null) }. lv: how far up the
// ladder it is pitched (the job's own number, unless it is the daily contract).
function owJob(seed, n, A, lv) {
  lv = lv || n;
  const R = owRng(seed, n, 2); R.hat = (n + (seed % 5)) % OW_HATS.length; // (everybody in one job wears one kind of hat, and the next four jobs four other kinds: nobody waiting for a later job can fit this one)
  const h = owHard(lv), kind = owKind(seed, n, A), J = { n, lv, kind, cast: [], pts: 100 + 10 * Math.min(lv - 1, 20) };
  const half = A.half, put = (id, w, x, o) => { const c = Object.assign({ id, w, look: owLook(w, R), x: A.mid + owSnap(x, n) }, o); J.cast.push(c); return c; };
  const idle = () => R.pick(['stand', 'phone', 'smoke', 'talk', 'look']);
  if (kind === 'find') {
    const m = 3 + Math.round(h * 4), w = owWho(R, { bag: true }), sp = owSpots(R, m, half, 3.8);
    put('t', w, sp[0], { part: 't', anim: idle() });
    const seen = [owSay(w)];
    for (let i = 1; i < m; i++) { let q, g = 0; do { q = owLike(w, R, lv < 6 && i > 1 ? 2 : 1); } while (seen.indexOf(owSay(q)) >= 0 && g++ < 20); seen.push(owSay(q)); put('d' + i, q, sp[i], { part: 'x', anim: idle(), pace: h > 0.3 && R.chance(0.5) ? R.r(1.5, 3) : 0 }); }
    if (h > 0.45 && R.chance(0.6)) J.cast[0].pace = R.r(1.5, 3);
    J.time = lerp(24, 13, h); J.head = 'Find him'; J.text = owCap(owSay(w)) + '.'; J.bad = 'He is gone';
  } else if (kind === 'drop') {
    const w = owWho(R, { bag: false }), b = owWho(R, { notCoat: w.coat, notHat: w.hat[1] }), dir = R.chance(0.5) ? 1 : -1, v = lerp(1.0, 1.4, h);
    w.bag = 1; w.bagCol = R.pick(['red', 'yellow', 'green', 'blue'].filter((c) => c !== b.hat[1])); // (always a duffel bag; its colour is the clue)
    const bx = dir * R.r(2, half * 0.55), D = lerp(17, 14.5, h);
    put('b', b, bx, { part: 'b', anim: 'phone', face: -dir });
    put('t', w, bx - dir * D, { part: 't', anim: 'smoke', face: dir, go: { x: bx - dir * 0.8, v } });
    const others = h > 0.2 ? (h > 0.55 ? 2 : 1) : 0, cols = ['red', 'yellow', 'green', 'blue'].filter((c) => c !== w.bagCol);
    for (let i = 0; i < others; i++) { const q = owWho(R, { notCoat: w.coat }); q.bag = 1; q.bagCol = cols.splice(R.i(0, cols.length - 1), 1)[0]; put('d' + i, q, bx - dir * (D + (i ? 5.6 : -5.6)), { part: 'x', anim: idle(), face: dir, go: { x: bx + dir * (9 + i * 4), v: v * (i ? 0.85 : 1.12) } }); }
    J.dist = D; J.time = D / (WALK * v) + 1.5; J.head = 'Stop the drop'; J.text = owCap(w.bagCol) + ' duffel bag. Drop him before he reaches the ' + owHatSay(b) + '.'; J.bad = 'The bag changed hands';
  } else if (kind === 'protect') {
    const v = owWho(R, {}), dir = R.chance(0.5) ? 1 : -1, m = 2 + Math.round(h * 3), sp = owSpots(R, m, half * 0.66, 3.8);
    put('v', v, -dir * (half - 1), { part: 'v', anim: 'stand', face: dir, go: { x: dir * (half + 12), v: 1.2 } });
    for (let i = 0; i < m; i++) put(i ? 'd' + i : 't', owWho(R, { notCoat: v.coat, notHat: v.hat[1] }), sp[i], { part: i ? 'x' : 'g', anim: R.pick(['stand', 'phone', 'smoke']) });
    J.near = R.r(5.5, 8); J.draw = lerp(5.4, 3.1, h); J.time = (half * 2) / (WALK * 1.2) + 3; J.head = 'Keep them alive'; J.text = owCap(v.hat[1]) + ' ' + OW_HATS[v.hat[0]][1] + ', ' + v.coat + ' coat is ours. Someone here is about to draw on them.'; J.bad = 'You were too slow';
  } else if (kind === 'crowd') {
    const w = owWho(R, {}), m = 3 + Math.round(h * 3), x = R.r(-half * 0.6, half * 0.6);
    put('t', w, x, { part: 't', anim: idle() });
    J.stream = []; for (let i = 0; i < m; i++) { const a = R.r(3.4, 6.5), b2 = R.r(3.4, 6.5), d = i % 2 ? 1 : -1; J.stream.push({ look: owPasser(R), x0: A.mid + x - d * a, x1: A.mid + x + d * b2, v: R.r(0.75, 1.15), from: d }); }
    J.time = lerp(20, 13, h); J.head = 'One round'; J.text = owCap(owHatSay(w)) + ', ' + w.coat + ' coat, standing behind the crowd. You get one shot.'; J.bad = 'He is gone'; J.one = true;
  } else if (kind === 'car') {
    const kinds = [['van', 'van'], ['sedan', 'car'], ['pickup', 'pickup'], ['suv', 'jeep']], cols = [['white', '#eef0ee'], ['red', '#c23428'], ['yellow', '#e6b830'], ['green', '#3a8a4c'], ['blue', '#2f6db5']];
    const k = R.pick(kinds), c = R.pick(cols), dir = owRng(seed, 0, 7).chance(0.5) ? 1 : -1, m = 1 + Math.round(h * 2), at = R.i(0, m - 1);
    J.cars = []; for (let i = 0; i < m; i++) {
      if (i === at) { J.cars.push({ t: true, kind: k[0], col: c[1] }); continue; }
      const same = R.chance(0.5), k2 = same ? k : R.pick(kinds.filter((q) => q !== k)), c2 = same ? R.pick(cols.filter((q) => q !== c)) : R.chance(h) ? c : R.pick(cols.filter((q) => q !== c)); J.cars.push({ kind: k2[0], col: c2[1] });
    }
    J.dir = dir; J.v = lerp(6.5, 10, h); J.gap = 13; J.lookD = owPasser(R); J.time = 150 / J.v + (at * J.gap) / J.v; J.head = 'Stop the ' + k[1]; J.text = 'A ' + c[0] + ' ' + k[1] + ', coming from the ' + (dir > 0 ? 'left' : 'right') + '. A tyre or the driver.'; J.bad = 'It got through';
  } else if (kind === 'run') {
    const w = owWho(R, {}), dir = R.chance(0.5) ? 1 : -1, x = -dir * R.r(half * 0.55, half * 0.95), v = lerp(0.72, 1.12, h);
    put('t', w, x, { part: 't', anim: 'stand', face: dir, go: { x: null, v, run: dir } });
    J.dir = dir; J.v = v; J.end = A.mid + dir * (half + 13); J.time = Math.abs(J.end - A.mid - x) / (RUN * v) + 0.7; J.head = 'He is running'; J.text = owCap(owHatSay(w)) + ', ' + w.coat + ' coat, going ' + (dir > 0 ? 'right' : 'left') + '. Aim ahead of him.'; J.bad = 'He reached the corner';
  } else { // window
    const k = R.i(0, A.win.length - 1), w = owWho(R, {});
    J.win = k; J.up = lerp(4.6, 2.7, h); J.away = R.r(2.2, 3.2); J.shows = 3; J.lookT = owLook(w, R); J.side = R.chance(0.5) ? 1 : -1; J.anim = R.pick(['look', 'phone', 'smoke']);
    J.others = h > 0.35 ? [(k + R.i(1, A.win.length - 1)) % A.win.length] : []; J.lookO = J.others.map(() => owLook(owWho(R, { notHat: w.hat[1] }), R));
    J.time = (J.up + J.away + 1.6) * J.shows; J.head = 'The lookout'; J.text = owCap(owHatSay(w)) + '. ' + owCap(A.win[k]) + '. He keeps ducking back.'; J.bad = 'He saw enough and left';
  }
  return J;
}
// The wind for job n: it gets up as the run goes on.
function owWind(seed, n, A, lv) {
  lv = lv || n;
  const R = owRng(seed, 0, 3), dir = R.chance(0.5) ? 1 : -1, k = A.windy || 1, r = owRng(seed, n, 4);
  return { v: dir * k * (lerp(0.4, 6, owHard(lv)) + r.r(-0.3, 0.3)), gust: lerp(0.2, 1.1, owHard(lv)) };
}

// ---- the run ----------------------------------------------------------------------------------------
const OW_DRV = 'owdrv';
function owBegin(sim, H, o) {
  const A = o.arena, W = sim.ow = { seed: o.seed, daily: !!o.daily, A, shape: owShape(A, H), n: 0, state: 'gap', nextAt: 2.6, job: null, jobs: {}, lives: o.lives || OW_LIVES, streak: 0, bestStreak: 0, mult: 1, score: 0, done: 0, clean: 0, mistakes: [], log: [], news: [], over: false, uid: 0, amb: owRng(o.seed, 0, 6), ambAt: 0, carAt: 5, gate: 0 };
  // nothing in here ends the run by itself: what would fail a contract is a mistake
  sim.fail = function (code, text) { if (code !== 'ammo' && !W.over) W.oops = W.oops || { code, text }; };
  const startle0 = sim.startle, suspect0 = sim.suspect;
  sim.startle = function (a, why, body) { if (a.owFirm === true || (a.owFirm === 1 && why !== 'impact' && why !== 'hit')) return; return startle0.call(sim, a, why, body); };
  sim.suspect = function (a, d) { if (a.owFirm) return; return suspect0.call(sim, a, d); };
  W.dir = owRng(o.seed, 0, 7).chance(0.5) ? 1 : -1; // (the road is one way, all run)
  // the crowd that is already there, then the people for the first jobs already in their places
  for (let i = 0; i < 3; i++) owAmbient(sim, true);
  owPrepare(sim, 1, true); owPrepare(sim, 2, true); owPrepare(sim, 3, true);
  const w = owWind(W.seed, 1, A, owLv(W, 1)); sim.windBase = w.v; sim.windGust = w.gust;
}
// What the job generator needs to know about the place, without the scene itself.
function owShape(A, H) { return { mid: A.mid || 0, half: A.half, road: !!A.road(H), win: (() => { const w = A.wins(H); return w.length ? w.map((q) => q.say) : null; })(), windy: A.windy }; }
// The daily contract is six jobs that start further up the ladder and climb it faster.
function owLv(W, n) { return W.daily ? 2 + (n - 1) * 3 : n; }
function owPrepare(sim, n, first) {
  const W = sim.ow; if (W.jobs[n] || (W.daily && n > OW_DAILY_JOBS)) return;
  const J = W.jobs[n] = owJob(W.seed, n, W.shape, owLv(W, n));
  J.k = n; J.who = {};
  J.cast.forEach((c) => owEnter(sim, J, c, first));
  if (J.stream) J.stream.forEach((s, i) => owStream(sim, J, s, i, first));
}
const owPlaceAt = (sim, x) => sim.ow.A.line(sim.A, x);
// Somebody walks in for a job (or, at the very start, is already there).
function owEnter(sim, J, c, first) {
  const W = sim.ow, A = W.A, id = 'j' + J.k + c.id + (W.uid++), side = c.go ? (c.face > 0 ? 0 : 1) : Math.abs(c.x - A.edge[0]) < Math.abs(c.x - A.edge[1]) ? 0 : 1, x0 = first ? c.x : A.edge[side];
  const idle = c.pace ? [['walk', c.x + c.pace, 0.9], ['wait', 1.6, c.anim], ['walk', c.x - c.pace, 0.9], ['wait', 1.6, c.anim], ['loop', first ? 0 : 1]] : [['wait', 9999, c.anim, c.face || (c.x > (A.mid || 0) ? -1 : 1)]];
  const a = sim.addActor(Object.assign(owPlaceAt(sim, x0), { id, role: 'civ', look: Object.assign({}, c.look), anim: c.anim, face: c.face || (x0 < c.x ? 1 : -1), routine: first ? idle : [['walk', c.x, 1.7]].concat(idle) }));
  a.owJob = J.k; a.owFirm = true; a.blind = true; J.who[c.id] = id;
  return a;
}
// One of the people passing in front of somebody, on a plane a little nearer.
function owStream(sim, J, s, i, first) {
  const W = sim.ow, E = W.A.edge, x0 = first ? lerp(s.x0, s.x1, (i * 0.37) % 1) : s.from > 0 ? E[0] : E[1];
  const a = sim.addActor(Object.assign(owPlaceAt(sim, x0), { id: 'j' + J.k + 's' + i + '_' + (W.uid++), role: 'civ', look: s.look, face: s.from, plane: sim.A.PCrowd, speed: s.v, routine: [['walk', s.x1], ['walk', s.x0], ['loop']] }));
  if (!first) { a.routine = [['walk', (s.x0 + s.x1) / 2, 1.7], ['speed', s.v], ['walk', s.x1], ['walk', s.x0], ['loop', 2]]; }
  a.owJob = J.k; a.owFirm = true; a.blind = true; J.who['s' + i] = a.id;
}
// A passer-by, on either pavement line.
function owAmbient(sim, first) {
  const W = sim.ow, R = W.amb, E = W.A.edge, d = R.chance(0.5) ? 1 : -1, x0 = first ? R.r(E[0] * 0.8, E[1] * 0.8) : d > 0 ? E[0] : E[1], to = d > 0 ? E[1] : E[0];
  const stop = R.chance(0.3) ? [['walk', lerp(x0, to, R.r(0.3, 0.7))], ['wait', R.r(1.5, 3), R.pick(['phone', 'stand', 'smoke'])]] : [];
  const p = owPlaceAt(sim, x0); if (R.chance(0.45)) p.plane = sim.A.PCrowd;
  sim.addActor(Object.assign(p, { id: 'pb' + (W.uid++), role: 'civ', look: owPasser(R), face: d, speed: R.r(0.85, 1.2), owAmb: true, routine: stop.concat([['walk', to], ['gone']]) }));
}
function owTraffic(sim) {
  const W = sim.ow, R = W.amb, road = W.A.road(sim.A); if (!road) return;
  const d = W.dir, v = R.r(7, 9), id = 'tc' + (W.uid++), drv = OW_DRV + id;
  sim.addActor({ id: drv, role: 'civ', look: owPasser(R), plane: road.plane, x: -d * road.x, hidden: false, owAmb: true });
  sim.addVehicle({ id, kind: R.pick(['sedan', 'sedan', 'suv', 'van']), plane: road.plane, x: -d * road.x, y: road.y, dir: d, col: R.pick(['#3a4048', '#4c4238', '#59616b', '#2c3a34']), seats: [drv], owAmb: true, routine: [['drive', d * road.x, v], ['gone']] });
}
// Is x (on plane P) outside the glass, with a little to spare?
function owUnseen(sim, x, P) {
  const e = sim.eye(), sh = sim.sh, m = ((x - e.x) / (P.z - e.z)) * 1000;
  return Math.abs(m - sh.ax) > (FOV_AT_1X / Math.max(1, sh.zoom)) * 0.95 + 14;
}
// Clear away what is finished with: people long gone, and bodies and stopped cars once nobody is
// looking at them (or after a while in any case, so the road is never blocked for good).
function owTidy(sim) {
  const t = sim.t, live = sim.ow.job;
  for (let i = sim.actors.length - 1; i >= 0; i--) {
    const a = sim.actors[i];
    if (a.dead && !a.gone) {
      const old = t - a.deathAtT; if (old > 6) a.bodyGone = true; // (nobody new stops to find it)
      if (!a.inVeh && a.plane && ((old > 5 && owUnseen(sim, a.x, a.plane)) || old > 26)) { a.gone = true; a.hidden = true; }
    }
    if (a.gone) { if (a.goneAt === undefined) a.goneAt = t; else if (t - a.goneAt > 4 && (!live || a.owJob !== live.k)) { sim.actors.splice(i, 1); delete sim.byId[a.id]; } }
  }
  for (let i = sim.vehicles.length - 1; i >= 0; i--) {
    const v = sim.vehicles[i], mine = live && live.car === v.id;
    if (v.owHold && !sim.vehicles.some((q) => !q.gone && (q.flatTire || q.crashed))) { v.maxV = v.owHold; v.owHold = 0; }
    if (!v.gone && (v.flatTire || v.crashed || v.owHold) && v.v < 0.05 && !mine) {
      if (v.owStop === undefined) v.owStop = t;
      if ((t - v.owStop > 2 && owUnseen(sim, v.x, v.plane)) || t - v.owStop > 22) { v.gone = true; v.seats.forEach((id) => { const a = sim.byId[id]; if (a) { a.gone = true; a.hidden = true; } }); }
    }
    if (v.gone && !mine) { sim.vehicles.splice(i, 1); delete sim.byId[v.id]; }
  }
}
// Nothing is stopped in the road, and what is still on it is well ahead of whatever comes next.
const owRoadClear = (sim) => { const X = sim.ow.A.road(sim.A).x; return !sim.vehicles.some((v) => !v.gone && (v.flatTire || v.crashed || v.owHold || v.v < 1 || v.x * v.dir < -X + 45)); };
const owFit = (a) => !!a && !a.dead && !a.gone && a.state === 'calm';
// Everybody the job needs is on the scene and near enough (somebody missing is sent in again).
function owReady(sim, J) {
  const W = sim.ow, lo = (W.A.mid || 0) - W.A.half - 9, hi = (W.A.mid || 0) + W.A.half + 9; let ok = true;
  J.cast.forEach((c) => {
    let a = sim.byId[J.who[c.id]];
    if (!owFit(a)) { a = owEnter(sim, J, c, false); ok = false; }
    // somebody on his way anywhere can be called as he comes in; the man waiting for the bag, and one who
    // is to be standing still, have to be standing there
    if (c.part === 'b' || (J.one && c.part === 't') ? Math.abs(a.x - c.x) > 0.3 : c.go ? (c.x - a.x) * c.face > 4 : a.x < lo + 4 || a.x > hi - 4) { ok = false; if (a.goal !== null) a.speed = 2.2; } // (late: they step it out)
  });
  if (J.stream) J.stream.forEach((s, i) => { const a = sim.byId[J.who['s' + i]]; if (!owFit(a)) { owStream(sim, J, s, i, false); ok = false; } else if (a.x < lo - 4 || a.x > hi + 4) ok = false; });
  if (J.kind === 'car' && !owRoadClear(sim)) ok = false;
  return ok;
}
const owGet = (sim, J, k) => sim.byId[J.who[k]];
// The call comes in.
function owStart(sim, J) {
  const W = sim.ow; W.job = J; W.state = 'live'; J.t0 = sim.t; J.until = sim.t + J.time; J.shots0 = sim.stats.shots; J.b0 = sim.bullets.length;
  sim.sh.ammo = Math.max(sim.sh.ammo, sim.sh.reloadT > 0 ? 0 : sim.st.mag); sim.sh.reserve = 90;
  J.cast.forEach((c) => {
    const a = owGet(sim, J, c.id); if (!a) return;
    if (c.part === 't' || c.part === 'g' || c.part === 'b') a.role = 'hostile';
    if (c.part === 'v') a.role = 'vip';
    if (c.part === 't' && J.kind !== 'run') a.owFirm = 1; // (only a round that lands beside him moves him)
    if (c.go) sim.setRoutine(a, c.go.run ? [['wait', 0.7, 'look'], ['speed', c.go.v], ['run', c.go.run > 0 ? W.A.edge[1] : W.A.edge[0]], ['gone']] : [['walk', c.go.x, c.go.v]].concat(c.part === 'v' ? [['speed', 1.5], ['walk', c.go.x > 0 ? W.A.edge[1] : W.A.edge[0]], ['gone']] : [['wait', 9999, 'stand']]));
  });
  if (J.kind === 'car') {
    const road = W.A.road(sim.A), d = J.dir;
    J.cars.forEach((c, i) => {
      const id = 'j' + J.k + 'c' + i, drv = OW_DRV + id;
      sim.addActor({ id: drv, role: c.t ? 'hostile' : 'civ', look: owPasser(owRng(W.seed, J.k, 10 + i)), plane: road.plane, x: -d * road.x, owJob: J.k });
      sim.addVehicle({ id, kind: c.kind, plane: road.plane, x: -d * (road.x + i * J.gap), y: road.y, dir: d, col: c.col, seats: [drv], routine: [['drive', d * road.x, J.v], ['gone']], owJob: J.k });
      if (!i) sim.vehicles.forEach((v) => { if (v.owAmb) v.maxV = Math.max(v.maxV, J.v); });
      if (c.t) { J.car = id; J.who.t = drv; }
    });
  } else if (J.kind === 'window') {
    const wins = W.A.wins(sim.A), mk = (k, look, id, role, n, wait) => {
      const w = wins[k], off = 2.1 * J.side, show = [];
      for (let i = 0; i < n; i++) show.push(['walk', w.x], ['wait', J.up, J.anim, -J.side], ['walk', w.x + off], ['wait', J.away]);
      const a = sim.addActor(Object.assign(w.at(off), { id: 'j' + J.k + id, role, look, face: -J.side, anim: 'stand', speed: 1.25, routine: [['wait', wait]].concat(show, [['duck']]), flee: [['walk', w.x + off], ['duck']] }));
      a.owJob = J.k; a.blind = true; a.owFirm = 1; J.who[id] = a.id; return a;
    };
    mk(J.win, J.lookT, 't', 'hostile', J.shows, 0.3); J.others.forEach((k, i) => mk(k, J.lookO[i], 'd' + i, 'civ', 9, 1.1 + i));
  }
  W.news.push({ k: 'job', head: J.head, text: J.text });
}
// How the job stands: null while it goes on, { ok: true } or { ok: false, why }.
function owCheck(sim, J) {
  const W = sim.ow, T = owGet(sim, J, 't'), landed = !sim.bullets.some((b) => b.alive);
  if (W.oops) { const o = W.oops; return { ok: false, why: o.code === 'civ' ? 'You hit a bystander' : o.code === 'lost' ? J.bad : o.code === 'protect' ? 'You hit the one you were guarding' : 'Mistake' }; }
  if (J.kind === 'car') {
    const v = sim.byId[J.car];
    if (sim.vehicles.some((q) => q.owJob === J.k && q.id !== J.car && q.flatTire)) return { ok: false, why: 'Wrong car' };
    if (v && (v.flatTire || v.crashed)) return { ok: true, tyre: !!(T && !T.dead) };
    if (!v || v.gone) return { ok: false, why: J.bad };
    return null;
  }
  if (T && T.dead) return { ok: true };
  if (J.kind === 'run' && T && (T.x - J.end) * J.dir > 0) return { ok: false, why: J.bad };
  if (J.kind === 'drop') { const b = owGet(sim, J, 'b'); if (b && b.dead) return { ok: true }; if (T && b && T.state === 'calm' && Math.abs(T.x - b.x) < 1.05) return { ok: false, why: J.bad }; }
  if (!T || T.gone) return { ok: false, why: J.kind === 'run' || J.kind === 'window' ? J.bad : 'He got away' };
  if (J.one && sim.stats.shots > J.shots0 && landed) return { ok: false, why: 'That was your one shot' };
  if (J.kind === 'protect') {
    const v = owGet(sim, J, 'v');
    if (!J.drawAt && v && Math.abs(v.x - T.x) < J.near) { J.drawAt = sim.t; J.until = Math.max(J.until, sim.t + J.draw + 1); sim.setRoutine(T, [['threat', v.id, J.draw]]); sim.bubble(T, '!', J.draw); }
    return null; // (his shot, if it comes, is reported by the world itself)
  }
  if (sim.t >= J.until && landed) return { ok: false, why: J.bad };
  return null;
}
function owFinish(sim, J, r) {
  const W = sim.ow, T = owGet(sim, J, 't'), left = clamp((J.until - sim.t) / J.time, 0, 1); W.oops = null;
  const used = sim.stats.shots - J.shots0, k = sim.kills[sim.kills.length - 1], head = r.ok && k && T && k.id === T.id && k.part === 'head', took = sim.t - J.t0;
  if (r.ok) {
    W.streak++; W.bestStreak = Math.max(W.bestStreak, W.streak); W.done++; W.mult = owMult(W.streak - 1);
    const pts = Math.round((J.pts * (1 + 0.5 * left) + (head ? 50 : 0) + (used <= 1 ? 25 : 0)) * W.mult / 5) * 5; W.score += pts; W.maxMult = Math.max(W.maxMult || 1, W.mult);
    W.news.push({ k: 'ok', pts, mult: W.mult, head, next: owMult(W.streak) > W.mult ? owMult(W.streak) : 0 });
    W.mult = owMult(W.streak);
  } else { W.lives--; W.streak = 0; W.mult = 1; W.mistakes.push({ n: J.k, kind: J.kind, why: r.why }); W.news.push({ k: 'bad', why: r.why, left: W.lives }); }
  W.log.push({ n: J.k, kind: J.kind, ok: r.ok, why: r.why || '', took, used, left: Math.max(0, J.until - sim.t) });
  // whoever is left over goes back to being part of the street
  Object.keys(J.who).forEach((id) => {
    const a = sim.byId[J.who[id]]; if (!a || a.dead || a.gone) return;
    if (a.inVeh) { a.role = 'civ'; return; }
    a.threat = null; a.role = 'civ'; a.owFirm = false; a.blind = false; a.owJob = 0; a.bubble = null;
    if (a.room) { sim.setRoutine(a, [['walk', a.x + 2.1 * J.side], ['duck']]); return; }
    if (a.state === 'calm') sim.setRoutine(a, [['wait', 0.4 + (a.seed % 1.6)], ['speed', 1.15], ['walk', a.x + (a.seed > 5 ? 1 : -1) > (W.A.mid || 0) ? W.A.edge[1] : W.A.edge[0]], ['gone']]);
  });
  // a car that is stopped holds up the ones behind it
  if (J.kind === 'car') { const c = sim.byId[J.car]; if (c && !c.gone && r.ok) sim.vehicles.forEach((v) => { if (v !== c && !v.gone && v.owJob === J.k && (c.x - v.x) * J.dir > 0) { v.owHold = v.maxV; v.maxV = 0; } }); }
  delete W.jobs[J.k]; W.job = null; W.state = 'gap'; W.nextAt = sim.t + 1.9; W.gate = 0;
  if (W.lives <= 0 || (W.daily && J.k >= OW_DAILY_JOBS)) { W.over = true; W.won = W.daily && W.lives > 0; }
}
function owTick(sim, H) {
  const W = sim.ow; if (!W) return;
  if (W.over) return;
  if (W.state === 'live') { const r = owCheck(sim, W.job); if (r) owFinish(sim, W.job, r); }
  else {
    // between jobs: a bystander hit now is a mistake as well
    if (W.oops) { const why = W.oops.code === 'civ' ? 'You hit a bystander' : 'Mistake'; W.oops = null; W.lives--; W.streak = 0; W.mult = 1; W.mistakes.push({ n: W.n, kind: 'gap', why }); W.news.push({ k: 'bad', why, left: W.lives }); if (W.lives <= 0) { W.over = true; return; } }
    if (sim.t >= W.nextAt) {
      const n = W.n + 1; owPrepare(sim, n, false);
      const J = W.jobs[n];
      if (owReady(sim, J)) {
        const w = owWind(W.seed, n, W.A, owLv(W, n)), was = Math.abs(sim.windBase); sim.windBase = w.v; sim.windGust = w.gust;
        W.n = n; owStart(sim, J); owPrepare(sim, n + 1, false); owPrepare(sim, n + 2, false);
        [2.5, 4.5].forEach((q) => { if (was < q && Math.abs(w.v) >= q && !W['w' + q]) { W['w' + q] = 1; W.news.push({ k: 'wind', v: Math.abs(w.v) }); } });
      }
    }
  }
  if (sim.t >= W.ambAt) { W.ambAt = sim.t + 1.7; owTidy(sim); if (sim.actors.reduce((k, a) => k + (a.owAmb && !a.dead && !a.gone && !a.inVeh ? 1 : 0), 0) < 4) owAmbient(sim, false); }
  if (W.shape.road && sim.t >= W.carAt) { const nx = W.jobs[W.n + 1], busy = (W.job && W.job.kind === 'car') || (nx && nx.kind === 'car') || sim.vehicles.some((v) => !v.gone && (v.flatTire || v.crashed || v.v < 1)); W.carAt = sim.t + (busy ? 2 : W.amb.r(8, 14)); if (!busy) owTraffic(sim); }
}
// Seconds left on the job, for the clock (a runner and a car are their own clock).
function owLeft(sim) { const W = sim.ow, J = W && W.job; if (!J) return null; if (J.kind === 'run' || J.kind === 'car') return null; if (J.kind === 'protect') return J.drawAt ? Math.max(0, J.drawAt + J.draw - sim.t) : null; return Math.max(0, J.until - sim.t); }

// The mission.
function owMission(o) {
  const arena = o.arena ? OW_ARENA_BY_ID[o.arena] : owArenaOf(o.seed);
  const O = { seed: o.seed, daily: !!o.daily, day: o.day, arena, lives: o.lives };
  return {
    id: 'overwatch', practice: true, ow: O, ch: 0, title: o.daily ? 'Daily contract' : 'Overwatch', range: 0,
    objective: o.daily ? 'Six jobs, one after another. Three mistakes and it is over.' : 'Jobs come in one at a time. Three mistakes and you are out.', brief: '',
    intel: ['Each job is called at the top of the glass. It stays there until the job is done.', 'Three clean jobs in a row raise the multiplier, up to x5. A mistake sets it back to x1.', 'A bystander hit, a target lost or a wrong car is a mistake. A plain miss is not, unless you were given one shot.', 'The wind gets up as the run goes on.'],
    wind: { v: 0, gust: 0 }, par: 999, challenge: { text: '', test: () => false }, reward: { cr: 0, xp: 0 }, solve: [],
    vantages: [{ name: arena.name, desc: arena.place, eye: arena.eye }], look: arena.look,
    rules: { done: (sim) => !!(sim.ow && sim.ow.over), civFail: true, reserve: 90, aftermath: 1.5 },
    setup() {
      const H = arena.setup(), P = arena.front(H), m = arena.mid || 0, b = H.S.bounds;
      b.x0 = Math.max(b.x0, m - arena.half - 12); b.x1 = Math.min(b.x1, m + arena.half + 12); // (the scope stays where the work is)
      H.PCrowd = H.S.plane(P.z - 1.3, 'crowd'); return H; },
    cast() { return []; },
    start(sim, H) { owBegin(sim, H, O); },
    tick(sim, H) { owTick(sim, H); if (CB.Game && CB.Game.sim === sim && UI.owTick) UI.owTick(sim); },
  };
}
CB.Overwatch = { mission: owMission, job: owJob, shape: owShape, ARENAS: OW_ARENAS, arenaOf: owArenaOf, wind: owWind, hard: owHard, mult: owMult, DAILY_JOBS: OW_DAILY_JOBS };
// The daily contract: the seed is the date and nothing else, so it is the same for everybody.
CB.Overwatch.dailyFor = function (day) { const seed = hashStr('cold bore daily ' + day) % 1000000; return { day, seed, arena: owArenaOf(seed).id }; };
