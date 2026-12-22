// ---------------------------------------------------------------------------
// Chapter 7: THE BACK ROOM. Six contracts after the ending, run from the back of Pip's locksmith
// shop. The Auditor has picked up the Ledger's old client book and hired a marksman, Shrike.
// None of it depends on how the story ended (who speaks changes, what happens does not), and it
// sets no story switches.
//
// Each contract is one new idea:
//   c7m1 two men, one round        c7m2 cut the rope, not the man     c7m3 find the one who stops
//   c7m4 a round off a steel plate  c7m5 a passenger on a moving train  c7m6 a duel in fog, by flash and bang
// ---------------------------------------------------------------------------
const C7 = {
  still: (sim, id) => { const a = sim.byId[id]; return !a.dead && !a.hidden && !a.gone && a.goal === null; },
  lead: (st) => (st.action === 'charge' ? 0.85 : 0),
  tof: (st, d) => Bal.dope(st, st.zeroAng, d, 0).tof,
  // how long until a round fired now (or already charging) gets to d metres
  eta: (sim, d) => { const st = sim.st; return C7.tof(st, d) + (st.action === 'charge' ? (sim.sh.chargeT > 0 ? sim.sh.chargeT : 0.85) : 0); },
};

// ---------------------------------------------------------------------------
mission({
  id: 'c7m1', ch: 7, title: 'Two Birds', range: 310, needs: { pen: 1.4 },
  objective: 'The seller and the buyer. One round, both men.',
  brief: 'Kettle is on. Here is the first one. When the Ledger fell apart, somebody walked off with its client book: every name that ever paid for a killing. Tonight he sells it on the old quay. The seller is the thin man in the yellow cap, by the bollard. The buyer is the big man in the long red coat, back by the sheds, and he works for somebody who calls himself the Auditor. They do not trust each other an inch. If one sees the other fall, the book goes in the harbour. So you get one round for the pair of them. The big man cannot keep still. Wait until he walks behind the thin one.',
  intel: ['SELLER: thin, YELLOW cap, standing on the edge of the quay.', 'BUYER: big, long RED coat, pacing seven metres behind him.', 'If only one falls, the other throws the book away. One round has to do both.', 'The buyer stops right behind the seller for five seconds at a time. Fire then.', 'The job comes with armour-piercing rounds: they go on through the first man.'],
  guide: [
    'One round has to take both men. The seller (thin, YELLOW cap) stands still at the edge of the quay, and the buyer (big, long RED coat) paces behind him.',
    'Wait until the buyer stops exactly behind the seller, about 13 seconds in. He stays there for five seconds, and does it again about every 21 seconds.',
    'Shoot the seller in the middle of the chest. The round goes through him and into the man behind.',
    'HOLD reads about 2.0 up (about 60 cm) and a touch into the wind. Never fire while you can see daylight between them.',
  ],
  wind: { v: 1.6, gust: 0.6 }, par: 1,
  rules: { kill: ['seller', 'buyer'] },
  vantages: [{ name: 'Moored coaster', desc: '300 m across the basin, low on the water, so the two men line up.', eye: [0, 7, 0] }],
  look: [6, 3],
  setup() {
    const H = SCN.docks({ z: 300, time: 'dusk', seed: 12, end: 26, crane: false, lamps: [-26, -4, 18], shipX: -66 });
    K.thing(H.S, H.PQ, 'duck', 24.6, 0.25);
    H.back = (x, extra) => Object.assign({ plane: H.PB, x, y: 0, zone: 'yard', behind: false, room: null }, extra || {});
    return H;
  },
  cast(H) {
    const X = 5, behind = X * (H.PB.z / H.PQ.z);
    H.behindX = behind;
    return [
      Object.assign(H.quay(X), { id: 'seller', role: 'target', face: -1, anim: 'stand', look: { build: 'thin', hat: 'cap', hatCol: '#e2b33c', coat: '#4c5a66', bag: 'case', bagCol: '#7b5a36' },
        escapeText: 'He saw the other man drop and threw the book as far as he could. The Auditor has divers.', routine: [['wait', 999, 'stand', -1]] }),
      Object.assign(H.back(17), { id: 'buyer', role: 'target', face: -1, look: { build: 'big', h: 1.1, coat: '#a8322a', long: true, hair: 'short', hairCol: '#2a2320', beard: '#2a2320' },
        escapeText: 'He was round the back of the sheds before the thin man hit the ground. The Auditor will find another seller.',
        routine: [['wait', 3.5, 'look', -1], ['walk', behind], ['wait', 5.2, 'arms', -1], ['walk', -4], ['wait', 1.6, 'look', 1], ['walk', behind], ['wait', 5.2, 'arms', 1], ['walk', 15], ['wait', 1.6, 'look', -1], ['loop', 1]] }),
      Object.assign(H.quay(-24), { id: 'net', role: 'civ', face: -1, anim: 'work', look: { hat: 'beanie', hatCol: '#27365a', coat: COL.olive, beard: '#d9d9d2' }, routine: [['wait', 999, 'work', -1]], failText: 'You shot an old man mending a net. He was nobody\'s business but the fish.' }),
    ];
  },
  tick(sim) {
    // one down and the other still standing: the deal, and the book, are gone
    const s = sim.byId.seller, b = sim.byId.buyer;
    if (s.dead === b.dead || sim.failInfo || sim.oneT) return;
    sim.oneT = sim.t;
    sim.after(0.7, () => { if (s.dead !== b.dead) sim.fail('one', s.dead ? 'The buyer saw the seller fall and ran. The book went into the harbour with the case.' : 'The seller saw the buyer fall and threw the case into the harbour.', 1.2); });
  },
  triggers() { return [
    hint(1.5, 'One round for both. It goes through the first man and keeps going, but only into somebody standing right behind him.', 9),
    say(6, 'Pip', 'Yellow cap in front, red coat behind. Let the big one wander. He always comes back to look over the thin one\'s shoulder.'),
    { at: 104, do(sim) { if (!sim.winAt) sim.fail('escaped', 'They shook hands at last and walked off in two directions. The Auditor has the book.', 0.8); } },
  ]; },
  challenge: { id: 'head', text: 'Take the front man with a headshot, and the other with the same round', test: (sim) => sim.kills.some((k) => k.id === 'seller' && k.part === 'head') && sim.stats.shots === 1 },
  after: 'Two men, one round, and the case standing on the quay between them. The book is on my bench. Three pages have been cut out of it with a razor. Somebody already has those.',
  solve(H, st) {
    const tf = C7.tof(st, 300) + C7.lead(st);
    return [['until', (s) => { const b = s.byId.buyer; return C7.still(s, 'buyer') && Math.abs(b.x - H.behindX) < 0.06 && b.wait > tf + 0.6 && b.wait < 4.6; }, 100], ['hold'], ['shoot', 'seller', 'torso']];
  },
  reward: { cr: 6000, xp: 1100 },
});

// ---------------------------------------------------------------------------
// A man hanging on a rope from the dock crane, swinging. `K.dangle` moves him; the knot is what to hit.
K.dangle = function (S, P, o) {
  const D = { px: o.px, py: o.py, L: o.L, A: o.A, T: o.T, knot: o.knot, cut: null, who: o.who };
  D.th = (t) => D.A * Math.sin((t / D.T) * TAU);
  D.at = (t, d) => { const a = D.th(t); return { x: D.px + Math.sin(a) * d, y: D.py - Math.cos(a) * d }; };
  const rope = S.tone('#e6d3a4', P, true), ropeD = S.tone('#5a4a30', P), red = S.tone('#ff4a30', P, true), k0 = D.at(0, D.knot);
  D.ob = S.obj({ kind: 'rope', id: o.id || 'knot', plane: P, x: k0.x, y: k0.y, r: o.r || 0.24, readR: 2.2, mat: 'wood', layer: 2, draw(ctx, env) {
    const t = env.t, c = D.cut, a = D.at(c ? c.t : t, D.knot), lw = Math.max(0.07, env.px * 1.3);
    ctx.lineCap = 'round';
    const seg = (x0, y0, x1, y1) => { ctx.strokeStyle = ropeD; ctx.lineWidth = lw * 1.7; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = rope; ctx.lineWidth = lw; ctx.stroke(); };
    if (!c) {
      const h = D.at(t, D.L); seg(D.px, D.py, h.x, h.y);
      // the splice: a fat knot bound with red tape
      const an = D.th(t); ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(an); ctx.fillStyle = ropeD; ctx.beginPath(); ctx.ellipse(0, 0, 0.17, 0.26, 0, 0, TAU); ctx.fill(); R4(ctx, -0.16, -0.12, 0.32, 0.24, red); if (env.s > 14) { R4(ctx, -0.16, -0.02, 0.32, 0.03, ropeD); } ctx.restore();
    } else { // the end left on the crane whips about and settles
      const u = t - c.t, w = Math.sin(u * 7) * 0.9 * Math.exp(-u * 0.9), an = D.th(c.t) * Math.exp(-u * 0.5) * Math.cos(u * 1.3);
      ctx.strokeStyle = rope; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(D.px, D.py); ctx.quadraticCurveTo(D.px + Math.sin(an) * D.knot * 0.6 + w, D.py - D.knot * 0.6, D.px + Math.sin(an) * D.knot - w, D.py - D.knot * 0.94); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  } });
  // hands a little above the head hold the rope's end
  D.place = (sim) => {
    const a = sim.byId[D.who], reach = 2.02 * ((a.look && a.look.h) || 1);
    if (!D.cut) { const h = D.at(sim.t, D.L), k = D.at(sim.t, D.knot); a.x = h.x; a.y = h.y - reach; D.ob.x = k.x; D.ob.y = k.y; a.anim = a.idle = 'hands'; }
  };
  return D;
};
mission({
  id: 'c7m2', ch: 7, title: 'The Long Drop', range: 290,
  objective: 'Cut the rope at the red knot while he is over the water.',
  brief: 'You will remember Wendell Pike, the records clerk who keeps a second copy of everything. The Auditor remembers him too. His men have Wendell hanging off the dock crane by his wrists, and they are swinging him over the stone to help him think about where he put the missing pages. When the clock runs out they let the brake go. I do not want them dead, I want them in front of a judge, and I want Wendell wet and alive. There is a splice in that rope, bound in red tape. Cut it there while he is out over the water. If he is over the quay when it goes, you have done their job for them.',
  intel: ['WENDELL PIKE hangs from the crane, swinging between the stone quay and the open water.', 'The RED KNOT in the rope is the weak point. It swings too, and it is still for a moment at each end.', 'Cut it at the RIGHT end of the swing, over the water. On the left he falls on stone.', 'Nobody dies tonight: not him, not the two men on the quay.', 'A ship\'s horn sounds every ten seconds or so and covers a loud shot.'],
  guide: [
    'Nobody is to be shot. Wendell swings on a rope from the crane, and the target is the RED knot in that rope, a few metres above his hands.',
    'He swings left over the stone and right over the water. Only cut the rope at the right-hand end of the swing.',
    'The knot stops for a moment at each end. Put the crosshair where it stops on the right and let it come to you.',
    'A ship\'s horn sounds every ten seconds or so and covers a loud rifle. Each horn takes in one right-hand swing: fire about a second after it starts.',
    'HOLD reads about 1.8 up (about 50 cm). The round takes just under half a second, so fire a moment before the knot stops.',
  ],
  wind: { v: 1.8, gust: 0.5 }, par: 1,
  rules: { destroy: ['knot'], until: 'splash', protect: ['pike'], noKills: true, time: 62, timeText: 'They let the brake go over the stone. Wendell never told them where the pages were.', noKillsText: 'No bodies, Pip said. Now it is a murder scene, and Wendell is still on the hook.', aftermath: 4.2 },
  vantages: [{ name: 'Net loft', desc: '290 m across the basin, level with the crane.', eye: [0, 17, 0] }],
  look: [20, 9],
  setup() {
    const H = SCN.docks({ z: 290, time: 'night', seed: 21, end: 20, pier: 0, crane: { x: 10, reach: 11, load: false }, lamps: [-30, -8, 15], shipX: -62, bounds: { x0: -46, x1: 58, y0: -7, y1: 30 } });
    H.dangle = K.dangle(H.S, H.PQ, { who: 'pike', px: H.crane.tipX, py: H.crane.tipY - 0.4, L: 11.5, A: 0.3, T: 5.2, knot: 7.2 });
    H.dangle.ob.onHit = (sim) => {
      const D = H.dangle, a = sim.byId.pike, w = TAU / D.T, v = D.A * w * Math.cos(w * sim.t) * D.L, th = D.th(sim.t);
      D.cut = { t: sim.t }; a.state = 'alert'; a.anim = a.idle = 'panic'; a.routine = [['wait', 999, 'panic']]; a.pc = 0; a.wait = 0;
      a.fall = { vx: v * Math.cos(th), vy: v * Math.sin(th) };
      sim.ev.push({ k: 'snap', x: D.ob.x, y: D.ob.y, plane: H.PQ });
    };
    K.thing(H.S, H.PQ, 'duck', -19.5, 0.25);
    return H;
  },
  start(sim, H) { H.dangle.place(sim); },
  cast(H) {
    const heavy = (id, x, look, routine) => Object.assign(H.quay(x), { id, role: 'guard', look, routine });
    return [
      Object.assign(H.quay(20), { id: 'pike', role: 'hostage', face: -1, anim: 'hands', look: { build: 'thin', glasses: true, coat: COL.brown, hair: 'short', hairCol: '#3a2a20' }, failText: 'You cut him loose over the stone. Eleven metres is a long way down.', routine: [['wait', 999, 'hands', -1]] }),
      heavy('g1', 7.2, { hat: 'beanie', hatCol: '#2a2d33', coat: '#39404a', build: 'big' }, [['wait', 999, 'point', 1]]),
      heavy('g2', 3.4, { hat: 'cap', hatCol: '#7a2438', coat: '#22262d' }, [['wait', 9, 'arms', 1], ['walk', 5], ['wait', 6, 'stand', 1], ['walk', 3.4], ['loop']]),
    ];
  },
  tick(sim, H, dt) {
    const D = H.dangle, a = sim.byId.pike;
    if (!D.cut) { D.place(sim); return; }
    if (!a.fall || a.dead) return;
    const f = a.fall; f.vy -= GRAV * dt; a.x += f.vx * dt; a.y += f.vy * dt;
    if (a.x < H.end + 0.25 && a.y <= 0) { a.y = 0; a.fall = null; sim.killActor(a, 'torso', 'accident', null); return; }
    if (a.y <= H.wy - 0.7) { // into the harbour, and up again by the steps
      a.fall = null; a.hidden = true; H.wetX = a.x;
      for (let i = 0; i < 3; i++) sim.ev.push({ k: 'impact', x: a.x + (i - 1) * 0.5, y: H.wy, z: H.PQ.z, plane: null, mat: 'water', tof: 0, dist: 290 });
      sim.emit('splash');
      sim.after(1.8, () => { a.hidden = false; a.y = H.wy - 1.25; a.anim = a.idle = 'wave'; a.routine = [['wait', 999, 'wave', -1]]; a.pc = 0; sim.bubble(a, '!', 1.5); });
    }
  },
  triggers() { return [
    { at: 4.9, every: 10.4, do(sim) { sim.cover(4.2, 'ship horn'); } },
    hint(1.5, 'Shoot the red knot in the rope, not the man. Only when he is out over the water: the right-hand end of the swing.', 10),
    say(12, 'Pip', 'He is still at the end of each swing, just for a moment. Do not chase him. Wait where he is going to be.'),
    onEv('splash', (sim) => sim.msg('Pip', 'He is in! He is up! He is swearing! I did not know he knew those words.'), 1.9),
    { at: 44, do(sim) { if (!sim.did('splash')) sim.msg('Pip', 'They are getting bored of asking. You have a few swings left.'); } },
  ]; },
  challenge: { id: 'first', text: 'Cut him loose inside twenty seconds', test: (sim) => sim.did('splash') && sim.emitted.splash < 20 },
  after: 'Wendell is wrapped in four towels in my back room, reading my invoices and correcting them. The missing pages are safe. He gave them to a woman called Ada Finch to carry to the detective. He is only now wondering if anybody followed her.',
  solve(H, st) {
    const D = H.dangle, w = TAU / D.T;
    // where the knot will be when the round gets there, fired so that it gets there at the right-hand end
    const at = (s) => { const q = D.at(s.t + C7.eta(s, 290), D.knot); return { x: q.x, y: q.y, z: H.PQ.z }; };
    const top = (s) => { const q = s.t + C7.tof(s.st, 290) + C7.lead(st), v = Math.cos(w * q), up = Math.sin(w * q) > 0; return up && Math.abs(v) < 0.14 && v > 0; };
    return [['wait', 3], ['until', (s) => (st.quiet || (s.coverUntil - s.t > C7.lead(st) + 0.4 && s.covered())) && Math.sin(w * (s.t + C7.tof(st, 290) + C7.lead(st) + 0.5)) > 0 && top({ t: s.t + 0.3, st: s.st }), 40], ['hold'], ['shootPt', at]];
  },
  reward: { cr: 6400, xp: 1140 },
});

// ---------------------------------------------------------------------------
mission({
  id: 'c7m3', ch: 7, title: 'The Tail', range: 240,
  objective: 'Somebody is following Ada Finch. Find out who, and stop him.',
  brief: (f) => 'Ada Finch is walking across Brickworks with the missing pages in her bag. ' + (f.savedBrandt ? 'Nadia Brandt is waiting for her at the far end with a camera. ' : 'The detective is waiting for her at the far end. ') + 'White hat, blue coat. She is not alone. One of the people behind her works for the Auditor, and I cannot tell you which: no hat to look for, no gun you can see. But I told Ada to stop now and then, to look in a window, for no reason at all. Honest people walk on past. The one who is following her has to stop when she stops. Watch her feet, then watch theirs. When you are sure, wait until he is the last one in the street.',
  intel: ['ADA FINCH: WHITE hat, long BLUE coat. She must get across the street.', 'One of the people behind her is a killer. Nothing in how he looks gives him away.', 'She stops three times. Whoever stops every time she does is the tail.', 'At her third stop he will close in and draw. Do not let it get that far.', 'The church bells ring from about half a minute in, and cover a loud shot.'],
  guide: [
    'Ada (WHITE hat, long BLUE coat) crosses from left to right and must live. One of the four people behind her is the killer.',
    'She stops at a shop window about 11 seconds in. The man in the brown hat with a newspaper stops too, but so does the woman in the green coat, so do not decide yet.',
    'Ada stops again at about 30 seconds. This time everybody walks past except the man with the newspaper: he is the tail.',
    'Wait until the others have gone by him, so that nobody behind sees him fall. The church bells cover a loud rifle.',
    'Shoot him in the chest while he stands reading. HOLD reads about 1.3 up (about 30 cm) and the wind is light.',
  ],
  wind: { v: 1.2, gust: 0.6 }, par: 1,
  rules: { kill: ['tail'], protect: ['ada'], aftermath: 3.4 },
  vantages: [{ name: 'Tannery roof', desc: 'Straight across the street, 240 m.', eye: [0, 19, 0] }],
  look: [-24, 3],
  testFlags: [{}, { savedBrandt: true }],
  setup() {
    const H = SCN.street({ z: 240, time: 'day', seed: 14, flag: false, cars: [['van', -33, 1, '#d9dde2'], ['sedan', 31, -1, '#7a2e2e']] });
    K.thing(H.S, H.PB, 'duck', H.b3.x + 9.5, H.b3.roofY + 0.25);
    return H;
  },
  cast(H) {
    const st = (x, o) => Object.assign(H.street(x), o);
    return [
      st(-30, { id: 'ada', role: 'vip', face: 1, look: { hat: 'sun', hatCol: '#f4f1e6', coat: '#2f6db5', long: true, bag: 'shopping' }, failText: 'You shot Ada Finch. She was the one you were there to walk home.', lostText: 'He got to Ada Finch at the last window. The pages went with him.',
        routine: [['walk', -16], ['emit', 'stop1'], ['wait', 5.5, 'look', 1], ['walk', 2], ['emit', 'stop2'], ['wait', 6.5, 'look', 1], ['walk', 21], ['emit', 'stop3'], ['wait', 7.5, 'look', 1], ['walk', 47], ['emit', 'ada_safe'], ['gone']],
        flee: [['run', 47], ['emit', 'ada_safe'], ['gone']] }),
      // the tail: stops when she stops
      st(-37.5, { id: 'tail', role: 'target', face: 1, look: { hat: 'fedora', hatCol: '#7b5a36', coat: '#7a8088', bag: 'paper' }, escapeText: 'He folded his newspaper and was gone. He will try again tomorrow, and you will not be there.',
        routine: [['walk', -24], ['wait', 5.4, 'stand', 1], ['walk', -6.5], ['wait', 6.6, 'stand', 1], ['walk', 13], ['wait', 1.2, 'stand', 1], ['walk', 18.6], ['threat', 'ada', 4.5], ['run', 50], ['gone']], flee: [['run', -50], ['gone']] }),
      // honest people, each with a reason of their own to stop somewhere
      st(-33.4, { id: 'p1', role: 'civ', face: 1, look: { hair: 'long', hairCol: '#5a3a22', coat: '#3f8f4f', long: true, bag: 'backpack' }, routine: [['walk', -20.5], ['wait', 3.8, 'phone', 1], ['walk', 47], ['gone']], speed: 1.12, failText: 'She had stopped to answer her phone. That was all it was.' }),
      st(-41, { id: 'p2', role: 'civ', face: 1, look: { hat: 'cap', hatCol: '#27365a', coat: COL.wine, bag: 'case' }, routine: [['walk', 47], ['gone']], speed: 1.1, failText: 'He was late for his train. Somebody else was following Ada Finch.' }),
      st(-45.5, { id: 'p3', role: 'civ', face: 1, look: { hat: 'fedora', hatCol: '#2a2d33', coat: '#b89a6a', long: true, bag: 'umbrella', bagCol: '#16181c' }, routine: [['walk', -12], ['wait', 4, 'smoke', 1], ['walk', 47], ['gone']], speed: 1.25, failText: 'He had stopped to light a cigarette. The tail walked on behind her.' }),
      st(38, { id: 'news', role: 'civ', face: 1, anim: 'arms', look: { hat: 'beret', hatCol: '#7a2438', coat: COL.olive, scarf: COL.yellow }, routine: [['wait', 999, 'arms', 1]] }),
    ];
  },
  tick(sim) { const a = sim.byId.tail; sim.clock = !a.dead && a.threat ? () => fmtTime(Math.ceil(a.threat.t)) : null; },
  triggers() { return [
    hint(1.5, 'Do not look for a gun or a hat. Watch who stops when Ada stops. One stop can be chance. Two is not.', 10),
    onEv('stop1', (sim) => sim.msg('Pip', 'There. She has stopped at the window. Who else has?'), 0.4),
    { at: 28.5, do(sim) { sim.cover(22, 'church bells'); } },
    onEv('stop2', (sim) => { if (sim.alive('tail')) sim.msg('Pip', 'Second window. Anybody still standing about behind her is no window shopper.'); }, 0.6),
    onEv('stop3', (sim) => { if (sim.alive('tail')) sim.msg('Pip', 'Last window, and he is walking right up to her. Now, Kestrel!'); }, 1),
    onEv('dead:tail', (sim) => { sim.msg('Pip', 'That was him. There is a pistol under the newspaper. Walk on, Ada, dear, walk on.'); }, 1),
  ]; },
  challenge: { id: 'early', text: 'Stop him before Ada reaches her second window', test: (sim, res) => res.clean && sim.kills.some((k) => k.id === 'tail' && (!sim.did('stop2') || k.t < sim.emitted.stop2)) },
  after: 'Ada handed over the pages and asked why the bells were ringing on a weekday. I said I would look into it. The pages name the man who pays the Auditor\'s people. He never stands where a window can see him.',
  solve(H, st) {
    const need = C7.lead(st) + 0.6;
    return [['until', (s) => { const a = s.byId.tail; return s.did('stop2') && C7.still(s, 'tail') && a.wait > need + 0.8 && ['p1', 'p2', 'p3'].every((id) => s.byId[id].gone || s.byId[id].x > a.x + 3) && (st.quiet || s.covered()); }, 60], ['hold'], ['shoot', 'tail', 'torso']];
  },
  reward: { cr: 6600, xp: 1160 },
});

// ---------------------------------------------------------------------------
// A slab of steel that turns a round aside. Everything that hits it leaves at the same angle, so
// it lands `dx` metres to the side on plane `to`, wherever on the steel it struck.
K.steel = function (S, P, o) {
  const rust = S.tone('#6d5648', P), face = S.tone('#aeb9c3', P, true), hi = S.tone('#e4ebf0', P, true), dk = S.tone('#2a2e36', P), paint = S.tone('#f0c040', P, true);
  const ob = S.obj({ kind: 'steel', id: o.id || 'steel', plane: P, x: o.x, y: o.y, w: o.w, h: o.h, r: 0.5, mat: 'metal', rehit: true, pass: true, layer: 0, onHit(sim, q, b) {
    if (!b) return;
    const v = Math.hypot(b.vx, b.vy, b.vz), dz = o.to.z - P.z, k = o.dx / dz, c = (v * 0.82) / Math.hypot(k, 1);
    b.vy = 0.01 * c; // (the slab leans back a little, so it leaves level)
    b.vx = k * c; b.vz = c; b.turned = true;
    sim.ev.push({ k: 'spark', x: b.x, y: b.y, plane: P });
  } });
  ob.draw = null;
  P.add({ x0: o.x - o.w, x1: o.x + o.w, layer: 2, draw(ctx, env) {
    const x0 = o.x - o.w / 2, y0 = o.y - o.h / 2, s = env.s;
    R4(ctx, x0 - 0.08, y0 - 0.08, o.w + 0.16, o.h + 0.16, dk); R4(ctx, x0, y0, o.w, o.h, face);
    poly(ctx, [x0, y0 + o.h, x0 + o.w * 0.3, y0 + o.h, x0 + o.w * 0.12, y0, x0, y0], hi);
    if (s > 6) { R4(ctx, x0, y0, o.w, 0.07, rust); R4(ctx, x0, y0 + o.h - 0.1, o.w, 0.1, paint); ctx.fillStyle = dk; for (let i = 0; i < Math.round(o.w / 0.25); i += 2) ctx.fillRect(x0 + i * 0.25, y0 + o.h - 0.1, 0.25, 0.1); }
    if (s > 10) { ctx.fillStyle = dk; ctx.beginPath(); for (const q of [[0.1, 0.12], [o.w - 0.1, 0.12]]) { ctx.moveTo(x0 + q[0] + 0.035, y0 + q[1]); ctx.arc(x0 + q[0], y0 + q[1], 0.035, 0, TAU); } ctx.fill(); }
  } });
  return ob;
};
// A tall mirror on a glazier's rack, showing somebody who stands out of sight. He appears in it `dx`
// metres to the side of where he is: straight above the spot on the steel that sends a round to him.
K.rackMirror = function (S, P, o) {
  const wood = S.tone('#7a5c3c', P), woodD = S.tone('#4d3824', P), glass = S.tone('#c3dcea', P, true), glass2 = S.tone('#93b4c8', P, true), hole = S.tone('#14171c', P);
  const M = { alive: true }, x0 = o.x - o.w / 2, y0 = o.y;
  S.obj({ kind: 'mirror', id: o.id || 'mirror', plane: P, x: o.x, y: o.y + o.h / 2, w: o.w, h: o.h, r: 0.6, mat: 'glass', breakable: true, layer: 0, onHit(sim, ob) { M.alive = false; sim.ev.push({ k: 'smash', x: ob.x, y: ob.y, plane: P }); } });
  P.add({ x0: x0 - 1, x1: x0 + o.w + 1, layer: 2, draw(ctx, env) {
    R4(ctx, x0 - 0.14, 0, 0.16, y0 + o.h + 0.16, wood); R4(ctx, x0 + o.w - 0.02, 0, 0.16, y0 + o.h + 0.16, wood); R4(ctx, x0 - 0.14, y0 + o.h, o.w + 0.28, 0.16, woodD);
    if (!M.alive) { R4(ctx, x0, y0, o.w, o.h, hole); ctx.fillStyle = glass; for (let i = 0; i < 6; i++) { const a = x0 + (i / 6) * o.w, hh = 0.2 + kxH(i, 3) * 0.7; ctx.beginPath(); ctx.moveTo(a, y0); ctx.lineTo(a + o.w / 6, y0); ctx.lineTo(a + o.w / 12, y0 + hh); ctx.closePath(); ctx.fill(); } return; }
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, o.w, o.h); ctx.clip();
    R4(ctx, x0, y0, o.w, o.h, glass); R4(ctx, x0, y0, o.w, 0.35, glass2);
    const sim = o.H.sim, L = sim ? o.who(sim) : [];
    L.forEach((a) => {
      if (!a || a.gone || a.hidden) return;
      const px = a.x + o.dx; if (px < x0 - 1 || px > x0 + o.w + 1) return;
      drawFigure(ctx, Object.assign(Object.create(a), { x: px, y: y0 + 0.04, face: -a.face, faceS: -(a.faceS === undefined ? a.face : a.faceS) }), Object.assign({}, env, { light: 1, night: false, dim: 0 }));
    });
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.beginPath(); ctx.moveTo(x0 + o.w * 0.12, y0); ctx.lineTo(x0 + o.w * 0.3, y0); ctx.lineTo(x0 + o.w * 0.55, y0 + o.h); ctx.lineTo(x0 + o.w * 0.37, y0 + o.h); ctx.closePath(); ctx.fill();
    ctx.restore();
  } });
  return M;
};
const C7M4 = { dx: -8, z: 12, px: 9.5 }; // the steel sends a round 8 m left, 12 m further on
mission({
  id: 'c7m4', ch: 7, title: 'Mirror, Mirror', range: 400,
  objective: 'The paymaster is behind the iron wagon. Bounce a round off the steel.',
  brief: 'The man who pays the Auditor\'s people is careful. He counts the money in Calder Yard, behind an iron wagon, and he has picked the one spot that no roof in the city can see. No window, no gap, and nothing you own goes through that wagon. But a glazier has left his rack beside it for the night: a big mirror, and under it a slab of steel leaning at an angle. In the mirror you can see him. And I have done the sums twice. A round that hits the steel comes off it the same way every time, round the back of the wagon, to the spot you see in the mirror right above. So do not aim at him. Aim at the steel, straight under his reflection.',
  intel: ['The PAYMASTER (dark coat, ORANGE scarf) stands behind the wagon. You only ever see him in the mirror.', 'The STEEL under the mirror turns every round aside by the same amount.', 'Hit the steel straight below his reflection and the round finds him.', 'His clerk (white shirt) is back there too. Leave him out of it.', 'A freight train passes on the far line now and then, and covers a loud shot.'],
  guide: [
    'You cannot see the target himself: he is behind the iron wagon in the middle. You see him in the big mirror to the right of it, in a dark coat and an ORANGE scarf.',
    'Under the mirror is a slab of steel with a striped top edge. A round that hits it glances off behind the wagon.',
    'Wait until he stands still, about 9 seconds in, and wait for the train on the far line if your rifle is loud (about 20 seconds in).',
    'Shoot the steel straight below his reflection. Not the mirror: break that and you are blind.',
    'HOLD reads about 3 up (about 1.2 m) and a little left for the wind.',
  ],
  wind: { v: 1.6, gust: 0.6 }, par: 1,
  rules: { kill: ['pay'], time: 90, timeText: 'He locked the cash box and left by the back gate. Friday comes round again, and so do the envelopes.' },
  vantages: [{ name: 'Grain elevator', desc: '400 m. High over the yard, and still no line to him.', eye: [0, 27, 0] }],
  look: [6, 4],
  setup() {
    const H = SCN.yard({ z: 412, time: 'dusk', seed: 9 });
    const S = H.S, PC = H.PC = S.plane(412 - C7M4.z, 'wagon');
    K.ground(S, PC, { col: '#6c645c', noEdge: true });
    K.wagons(S, PC, -9.5, ['cont'], { seed: 3 }); // an iron wagon, taller than a man, from -9.5 to about 7
    PC.solid(-9.5, 0, 16.6, 4.1, 'hard');
    H.steel = K.steel(S, PC, { x: C7M4.px, y: 1.12, w: 3.6, h: 0.9, dx: C7M4.dx, to: H.PM });
    H.mirror = K.rackMirror(S, PC, { x: C7M4.px, y: 1.68, w: 3.6, h: 2.1, dx: C7M4.px - (C7M4.px + C7M4.dx), H, who: (sim) => [sim.byId.pay, sim.byId.clerk] });
    H.f1 = H.train({ id: 'f1', track: 'far', at: 11, dir: -1, speed: 13, col: '#7a3a2e', seed: 1 });
    H.f2 = H.train({ id: 'f2', track: 'far', at: 45, dir: 1, speed: 13, col: '#3d5a80', seed: 2 });
    K.thing(S, H.PW, 'duck', H.tank.x + 3.4, H.tank.rim + 0.3);
    return H;
  },
  start(sim, H) { H.sim = sim; },
  cast(H) {
    return [
      Object.assign(H.strip(1.5, { zone: 'back' }), { id: 'pay', role: 'target', face: 1, anim: 'work', look: { coat: '#1f232b', long: true, scarf: '#ff8a2a', hat: 'fedora', hatCol: '#1d2026' }, escapeText: 'He heard the round ring off the steel and went out through the wagon\'s blind side at a run.',
        routine: [['wait', 4, 'work', 1], ['walk', 0.7], ['wait', 9, 'look', -1], ['walk', 2.3], ['wait', 9, 'work', 1], ['walk', 1.5], ['wait', 4, 'phone', 1], ['loop', 1]], flee: [['run', -70], ['gone']] }),
      Object.assign(H.strip(-1.4, { zone: 'back2' }), { id: 'clerk', role: 'civ', face: -1, anim: 'type', look: { hat: 'cap', hatCol: '#ece8dc', vest: '#ece8dc', glasses: true }, routine: [['wait', 999, 'work', -1]], failText: 'That was his clerk. He only did the adding up.' }),
      Object.assign(H.strip(-26, { zone: 'west' }), { id: 'g1', role: 'guard', face: -1, look: { hat: 'beanie', coat: '#22262d', build: 'big', gun: 'rifle' }, routine: pace(-34, -22, 5, 6, 'guard') }),
    ];
  },
  vehicles(H) { return [H.f1.veh, H.f2.veh]; },
  triggers(H) { return [H.f1.trig, H.f2.trig,
    hint(1.5, 'He is behind the wagon. You can see him in the mirror. Shoot the steel straight under his reflection and the round will glance off round the back.', 11),
    say(13, 'Pip', 'Under the reflection, on the steel. Not the glass, please. It belongs to somebody.'),
    onEv('obj:mirror', (sim) => { if (sim.alive('pay')) sim.msg('Pip', 'That was the mirror. Seven years, and now neither of us can see him.'); }, 0.4),
  ]; },
  challenge: { id: 'moving', text: 'Catch him with the ricochet while he is walking', test: (sim) => sim.kills.some((k) => k.id === 'pay' && k.moving) },
  after: 'He never knew which way it came from, and nor will anybody else. They are measuring angles down there with string. There was a train ticket in the cash box: the night mail, first class, one way. The Auditor is leaving town.',
  solve(H, st) {
    const at = (s) => { const a = s.byId.pay; return { x: a.x - C7M4.dx, y: 1.18, z: H.PC.z }; };
    return [['until', (s) => { const a = s.byId.pay; return C7.still(s, 'pay') && a.wait > 2.4 && (st.quiet && st.silent || (s.covered() && s.coverUntil - s.t > C7.lead(st) + 0.6)); }, 80], ['wait', 0.4], ['hold'], ['shootPt', at]];
  },
  reward: { cr: 7000, xp: 1200 },
});

// ---------------------------------------------------------------------------
// The night mail: an engine and two lit coaches. Seat 0 is the driver (in the engine, not seen).
const C7_WINS = [-0.445, -0.375, -0.305, -0.235, -0.165, -0.035, 0.035, 0.105, 0.175, 0.245];
CARS.nightmail = { len: 46, h: 3.55, body: 1.45, cab: [-0.5, 0.5], win: C7_WINS.map((u) => [u - 0.026, u + 0.026]), seats: [0.42].concat(C7_WINS), wheel: 0, train: true,
  draw(ctx, env, S, P, x, y, dir, colHex, st) {
    if (y + 5 < env.y0 || y - 0.3 > env.y1) return;
    const c = CARS.nightmail, L = c.len, s = env.s, T = (h, l) => S.tone(h, P, l), col = T(colHex || '#5a1f2a'), lo = T(darken(colHex || '#5a1f2a', 0.35)), cream = T('#e8dcc0'), dk = T('#15171c'), iron = T('#2a2e36'), glow = T('#ffdf9a', true), dark = T('#3a4656'), gold = T('#d9b25a');
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
    [[-0.485, -0.125], [-0.075, 0.285]].forEach((q) => { // the coaches
      const a = q[0] * L, w = (q[1] - q[0]) * L;
      R4(ctx, a + 0.3, 0.35, w - 0.6, 0.45, dk);
      for (const wx of [a + 1.6, a + 3.1, a + w - 3.1, a + w - 1.6]) { circ(ctx, wx, 0.42, 0.42, iron); if (s > 8) circ(ctx, wx, 0.42, 0.16, lo); }
      R4(ctx, a, 0.75, w, 2.55, col); R4(ctx, a, 1.38, w, 0.08, gold); R4(ctx, a, 1.5, w, 1.65, cream);
      ctx.fillStyle = iron; ctx.beginPath(); ctx.moveTo(a - 0.1, 3.28); ctx.quadraticCurveTo(a, 3.72, a + 0.7, 3.74); ctx.lineTo(a + w - 0.7, 3.74); ctx.quadraticCurveTo(a + w, 3.72, a + w + 0.1, 3.28); ctx.closePath(); ctx.fill();
      R4(ctx, a, 3.12, w, 0.18, lo);
      if (s > 5) { R4(ctx, a + 0.12, 0.85, 0.06, 2.3, lo); R4(ctx, a + w - 0.18, 0.85, 0.06, 2.3, lo); }
    });
    R4(ctx, -0.125 * L, 0.9, 0.05 * L, 1.9, dk); R4(ctx, 0.285 * L, 0.9, 0.03 * L, 0.3, dk); // the corridor between them, and the coupling
    // windows
    for (let i = 0; i < c.win.length; i++) { const w0 = c.win[i][0] * L, ww = (c.win[i][1] - c.win[i][0]) * L, wy = c.body + 0.06, wh = c.h - c.body - 0.2, br = st && st.glass && st.glass[i]; R4(ctx, w0 - 0.07, wy - 0.07, ww + 0.14, wh - 0.18, lo); R4(ctx, w0, wy, ww, wh - 0.32, br ? dark : glow); if (s > 9 && !br) { R4(ctx, w0 + ww - 0.24, wy, 0.24, 0.5, T('#a8322a', true)); R4(ctx, w0 + ww - 0.3, wy + 0.5, 0.36, 0.05, T('#7a2a22', true)); } }
    // the engine
    const e0 = 0.315 * L, e1 = 0.495 * L;
    R4(ctx, e0, 0.45, e1 - e0, 0.5, dk);
    for (let i = 0; i < 4; i++) { const wx = e0 + 1.2 + i * 1.65; circ(ctx, wx, 0.62, 0.62, iron); if (s > 6) { const an = (-x * dir) / 0.62; line(ctx, wx, 0.62, wx + Math.cos(an) * 0.5, 0.62 + Math.sin(an) * 0.5, lo, 0.07, env); } }
    R4(ctx, e0, 0.95, 2.6, 2.6, T('#1f3a34')); R4(ctx, e0 - 0.15, 3.5, 2.9, 0.18, dk); R4(ctx, e0 + 0.7, 2.1, 1.1, 0.95, glow);
    ctx.fillStyle = T('#264a42'); ctx.beginPath(); ctx.moveTo(e0 + 2.6, 1.0); ctx.lineTo(e1 - 0.2, 1.0); ctx.lineTo(e1 - 0.2, 2.75); ctx.lineTo(e0 + 2.6, 2.85); ctx.closePath(); ctx.fill();
    if (s > 5) for (let i = 0; i < 3; i++) R4(ctx, e0 + 3.4 + i * 1.5, 1.0, 0.09, 1.8, gold);
    R4(ctx, e1 - 1.4, 2.75, 0.55, 0.95, dk); R4(ctx, e0 + 3.6, 2.8, 0.6, 0.45, gold); circ(ctx, e1 - 0.15, 2.2, 0.24, '#fff3c4');
    ctx.restore();
    kxPlume(ctx, env, x + dir * (e1 - 1.1), y + 3.8, { rise: 7, r0: 0.4, r1: 2.4, n: 8, speed: 0.5, a: 0.4, col: T('#b9bec8'), drift: -dir * (4 + (st && st.moving ? 7 : 0)), ph: 0.2 });
    if (S.pal.dark > 0.3) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,214,140,0.10)'; ctx.beginPath(); for (let i = 0; i < c.win.length; i++) { const w0 = x + dir * C7_WINS[i] * L; if (w0 < env.x0 - 3 || w0 > env.x1 + 3) continue; ctx.moveTo(w0 - 1.1, y); ctx.lineTo(w0 + 1.1, y); ctx.lineTo(w0 + 1.6, y - 1.4); ctx.lineTo(w0 - 1.6, y - 1.4); ctx.closePath(); } ctx.fill(); ctx.restore(); }
  } };
mission({
  id: 'c7m5', ch: 7, title: 'The Night Mail', range: 480, needs: { glass: true },
  objective: 'The Auditor is on the moving train. Find his window and lead him.',
  brief: 'The night mail goes through Calder Yard at twenty past nine and it does not stop. The Auditor is on it, with a ticket for the coast and the names of forty frightened people in his head. I have been through the bookings. White beard, green bowler, no scarf. There is an old gentleman with a white beard two windows along who is a retired bandmaster, so look at the hat as well. The signal by the lamp hut will be against them, and the driver will slow to a crawl until it clears. That is your moment. The window moves, so shoot where it is going, not where it is.',
  intel: ['The AUDITOR: WHITE beard, GREEN hat, dark coat. He sits in one of the ten lit windows.', 'Others on board share the beard or the hat. Nobody else has both.', 'The train comes in from the left, slows to a crawl in the middle of the yard, then pulls away.', 'Aim ahead of the window: the round takes well over half a second to arrive.', 'The train is its own noise cover.'],
  guide: [
    'The Auditor has a WHITE beard and a GREEN hat. Leave alone the passenger with the beard and a grey hat, and the one with the green hat and no beard.',
    'The train comes in from the left about 6 seconds in. Look along the ten lit windows and find him: he is in the rear coach, second window from its front end.',
    'About 13 seconds in the train slows to walking pace for about 10 seconds. Shoot then.',
    'Aim ahead of him, to the right, by about a metre and a half while it crawls. HOLD reads about 4.1 up (about 2 m).',
    'Aim at his chest through the glass. The train covers the noise.',
  ],
  wind: { v: 1.4, gust: 0.4 }, par: 1,
  rules: { kill: ['aud'] },
  vantages: [{ name: 'Grain elevator', desc: '480 m, over the whole yard.', eye: [0, 27, 0] }],
  look: [-20, 4],
  setup() {
    const H = SCN.yard({ z: 498, time: 'night', seed: 7 });
    K.thing(H.S, H.PSd, 'duck', H.box.x + 1.2, 0.3);
    return H;
  },
  cast(H) {
    const rider = (id, look, role, extra) => Object.assign({ id, role: role || 'civ', look, x: -200, y: 0, plane: H.PT1 }, extra || {});
    return [
      rider('drv', { hat: 'peaked', hatCol: '#27365a' }),
      rider('r1', { hair: 'long', hairCol: '#8a3b24', coat: COL.teal }), rider('r2', { hat: 'cap', hatCol: '#7a8088', coat: COL.brown }),
      rider('band', { hat: 'fedora', hatCol: '#7a8088', beard: '#ece8dc', coat: '#27365a' }, 'civ', { failText: 'That was the bandmaster. White beard, grey hat. The Auditor finished his soup.' }),
      rider('aud', { hat: 'fedora', hatCol: '#3f8f4f', beard: '#ece8dc', coat: '#1d2026' }, 'target', { escapeText: 'The last lamp of the night mail went round the bend with the Auditor reading by his window.' }),
      rider('r5', { hair: 'bun', hairCol: '#5a3a22', dress: COL.wine }), rider('r6', { hat: 'fedora', hatCol: '#3f8f4f', coat: '#b89a6a' }, 'civ', { failText: 'Green hat, no beard. He sold umbrellas.' }),
      rider('r8', { hat: 'beret', hatCol: '#7a2438', coat: COL.grey, scarf: COL.yellow }), rider('r9', { hair: 'white', coat: COL.olive, glasses: true }),
      Object.assign(H.strip(-22), { id: 'w1', role: 'civ', face: 1, anim: 'stand', look: { hat: 'hardhat', hatCol: '#e2b33c', vest: '#e07b2a', vestStripe: '#f1ede2' }, curious: false, routine: [['wait', 999, 'stand', 1]] }),
    ];
  },
  vehicles(H) {
    return [{ id: 'mail', kind: 'nightmail', plane: H.PT1, x: -150, y: 0.35, dir: 1, col: '#5a1f2a', seats: ['drv', 'r1', 'r2', 'band', 'aud', 'r5', 'r6', null, 'r8', null, 'r9'],
      routine: [['wait', 1], ['drive', 2, 13], ['emit', 'crawl'], ['drive', 22, 2], ['emit', 'clear'], ['drive', 170, 12], ['gone']] }];
  },
  start(sim) { ['r1', 'r5', 'r8'].forEach((id) => { sim.byId[id].anim = 'sit'; }); ['band', 'aud', 'r2', 'r6', 'r9'].forEach((id) => { sim.byId[id].anim = 'sitdrink'; }); },
  triggers(H) { return [
    { at: 0.5, do(sim) { H.sig.near.on = false; } },
    { at: 4, do(sim) { sim.cover(26, 'train'); } },
    hint(1.5, 'The train comes from the left. White beard AND green hat. Two other passengers have one or the other.', 9),
    onEv('crawl', (sim) => { if (!sim.winAt) sim.msg('Pip', 'The signal has them. Walking pace, about ten seconds of it. Shoot ahead of the window.'); }),
    onEv('clear', (sim) => { H.sig.near.on = true; if (!sim.winAt) sim.msg('Pip', 'Signal is clear. He is getting away!'); }),
  ]; },
  challenge: { id: 'fast', text: 'Take him at full speed, before the train slows down', test: (sim) => sim.kills.some((k) => k.id === 'aud' && (!sim.did('crawl') || k.t < sim.emitted.crawl)) },
  after: 'The guard found him at the coast, still upright, with his soup gone cold. That is the Auditor closed. One line left. He hired a marksman, paid in full and in advance, and that man has sent you a note. It says: Harrow Ridge, first fog.',
  solve(H, st) {
    return [['until', (s) => { const v = s.byId.mail; return s.did('crawl') && v.v < 2.3 && v.x > 3 && v.goal !== null && v.goal - v.x > 6; }, 60], ['hold'], ['shoot', 'aud', 'torso']];
  },
  reward: { cr: 7400, xp: 1260 },
});

// ---------------------------------------------------------------------------
// The duel. Shrike cannot be seen at all: fog lies along the ridge in front of him. What gets
// through is the glow of his muzzle flash, and then, 2.6 seconds later, the bang. He hangs flash pans
// in the other hides to draw fire: those glow and make no sound. After each of his own shots he
// stays put for a few seconds, then moves on to the next hide.
const C7M6 = { flash: [8, 24, 41, 58], at: [0, 2, 1, 2], decoy: [[15.5, 1], [31, 0], [35.5, 2], [48, 0], [52.5, 1]], stay: 7.5 };
mission({
  id: 'c7m6', ch: 7, title: 'Shrike', range: 900,
  objective: 'He is somewhere in the fog. Wait for a flash that has a bang.',
  brief: (f) => 'I do not like this one, so I will say it plainly. The Ledger had a man picked to replace you. They called him Shrike. He is good, he has been paid, and he is lying in one of the three old hides at Harrow Ridge with the fog rolled down in front of him. You will not see him. You will see his muzzle flash, a glow in the white. He knows that, so he has hung flash pans in the other hides. They light up just the same. But a pan makes no noise. ' + (f.sparedRook ? 'Rook says: count. At nine hundred metres the bang comes two and a half seconds after the flash. ' : 'So count. At nine hundred metres the bang comes two and a half seconds after the flash. ') + 'A flash and then nothing is a lie. A flash and then a bang is a man, and he needs a few seconds to work his bolt before he moves. He will find his range with the third shot. He will not need a fifth.',
  intel: ['SHRIKE is in one of three hides on the ridge, about 900 m away. The fog hides him completely.', 'His rifle: a glow in the fog, then a BANG two and a half seconds later.', 'His decoys: the same glow, and NO bang.', 'After a real shot he stays where he is for about five seconds after the bang. Fire into the fog where you saw the glow.', 'His third shot hits your scope. His fourth hits you.'],
  guide: [
    'You will never see the target: Shrike is in one of three hides on the ridge, all lost in fog. Point the scope so that all three marker poles are in view.',
    'A glow in the fog is either his rifle or a decoy. His rifle is followed by a bang two and a half seconds later, and a decoy is silent.',
    'His first shot comes about 8 seconds in from the LEFT hide. Remember the exact spot where the fog lit up, beside the pole.',
    'When you hear the bang, shoot that spot, chest high beside the pole. He stays there for about five seconds more, then moves to another hide.',
    'You need a rifle that reaches 900 m. HOLD reads about 6 to 9 up depending on the rifle, and a little left for the wind.',
    'If you miss that chance, wait for his next flash at about 24 seconds. Ignore any glow with no bang.',
  ],
  wind: { v: 2.4, gust: 0.8 }, par: 1,
  rules: { kill: ['shrike'], aftermath: 3.2 },
  vantages: [{ name: 'The cairn', desc: 'The same stones, 900 m from the same ridge.', eye: [0, 96, 0] }],
  look: [2, 66],
  testFlags: [{}, { sparedRook: true }],
  setup() {
    const H = SCN.ridge({ z: 560, ridge: 900, focus: 'ridge', eye: [0, 96, 0], time: 'dawn', weather: 'fog', fog: 1.5, heli: 'parked', seed: 6 });
    const S = H.S, PF = S.plane(H.zr - 6, 'fog bank'), k = PF.z / H.zr, ex = (x) => x * k, ey = (y) => 96 + (y - 96) * k;
    const fog = S.pal.fog, bank = makeRng(77), puffs = [];
    H.hides.forEach((h) => { for (let i = 0; i < 7; i++) puffs.push([h.x + bank.r(-9, 13), h.y + bank.r(-3.5, 5.5), bank.r(6, 10), bank.r(0, TAU)]); });
    for (let i = 0; i < 26; i++) puffs.push([bank.r(-78, 78), bank.r(48, 98), bank.r(8, 17), bank.r(0, TAU)]);
    // the bank is painted once, as two sheets, and only slid about after that
    const fogFlat = mix(fog, '#8d97a6', 0.16), blob = kxBlob(fog), SX = 90, SY0 = 40, SY1 = 106, sheets = [0, 1].map((n) => {
      const cv = document.createElement('canvas'), q = 5; cv.width = SX * 2 * q; cv.height = (SY1 - SY0) * q; const c = cv.getContext('2d'); c.globalAlpha = 0.97;
      puffs.forEach((u, i) => { if (i % 2 === n) c.drawImage(blob, (ex(u[0]) + SX - u[2]) * q, (SY1 - ey(u[1]) - u[2] * 0.62) * q, u[2] * 2 * q, u[2] * 1.24 * q); });
      return cv;
    });
    PF.add({ x0: -140, x1: 140, layer: 0, draw(ctx, env) {
      const t = env.t;
      ctx.fillStyle = fogFlat; ctx.fillRect(env.x0, env.y0, env.x1 - env.x0, env.y1 - env.y0);
      sheets.forEach((cv, n) => { ctx.save(); ctx.translate(-SX + Math.sin(t * 0.11 + n * 2.6) * 1.6, SY1 + Math.sin(t * 0.07 + n) * 0.5); ctx.scale(1, -1); ctx.drawImage(cv, 0, 0, SX * 2, SY1 - SY0); ctx.restore(); });
      // a marker pole beside each hide stands clear of the fog: something to remember a spot by
      H.hides.forEach((h, i) => { const x = ex(h.x - 2.2), y = ey(h.y - 0.6); for (let j = 0; j < 6; j++) R4(ctx, x - 0.13, y + j * 0.9, 0.34, 0.9, j % 2 ? POLE[0] : POLE[1]); for (let j = 0; j <= i; j++) R4(ctx, x + 0.3 + j * 0.42, y + 4.6, 0.28, 0.7, POLE[1]); });
      // the glow of a flash, soaked into the fog
      const L = H.glow; if (!L) return;
      const u = (t - L.t) / 0.85; if (u < 0 || u > 1) return;
      const x = ex(L.x), y = ey(L.y), a = Math.pow(1 - u, 1.3), r = 3.2 + u * 4.2;
      const g = ctx.createRadialGradient(x, y, 0.05, x, y, r); g.addColorStop(0, 'rgba(255,250,225,' + (1 * a).toFixed(3) + ')'); g.addColorStop(0.3, 'rgba(255,150,50,' + (0.85 * a).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    } });
    const POLE = [mix('#ffffff', fog, 0.1), mix('#c8372d', fog, 0.12)];
    // where he lies in each hide
    H.lie = (i) => H.hides[i].at(0.6);
    // through the scope nothing behind the bank can be seen, so it is not drawn. (The kill camera flies
    // round behind it and does see it all.)
    S.planes.forEach((P) => { if (P.z > PF.z) P.items.forEach((it) => { const d0 = it.draw; it.draw = function () { if (Game.view && Game.view._scopeDraw) return; return d0.apply(it, arguments); }; }); });
    C6.duck(H, PF, ex(H.hides[2].x - 2.2), ey(H.hides[2].y - 0.6) + 5.75); // sitting on top of the right-hand pole
    return H;
  },
  cast(H) {
    return [Object.assign(H.lie(0), { id: 'shrike', role: 'target', state: 'alert', face: -1, anim: 'aimrifle', name: 'Shrike', look: { coat: '#4a5560', hat: 'hood', hatCol: '#4a5560', gun: 'rifle' }, calmOnAlarm: true, routine: [['wait', 999, 'aimrifle', -1]] })];
  },
  triggers(H, f) {
    const glow = (sim, i) => { const p = H.lie(i); H.glow = { t: sim.t, x: p.x - 0.7, y: p.y + 1.35 }; };
    const tr = [
      hint(1.2, 'You cannot see him. Watch the fog. A glow followed by a bang is his rifle. A glow with no bang is a decoy.', 9),
      onEv('shot1', (sim) => { if (sim.alive('shrike')) sim.msg(f.sparedRook ? 'Rook' : 'Pip', f.sparedRook ? 'There is your bang. That was him. Send one back before he shifts.' : 'I heard that! That one was real. He is still there, Kestrel, he has to work the bolt!', 4); }, 2.9),
    ];
    C7M6.flash.forEach((T, i) => {
      if (i) tr.push({ at: T - 3.2, do(sim) { const a = sim.byId.shrike; if (!a.dead) { sim.place(a, H.lie(C7M6.at[i])); a.hidden = false; } } });
      tr.push({ at: T, do(sim) {
        const a = sim.byId.shrike; if (a.dead || sim.winAt || sim.failInfo) return;
        glow(sim, C7M6.at[i]); sim.emit('shot' + (i + 1));
        sim.after(1.1, () => { // his round gets here before its sound: rock, rock, your scope, you
          if (sim.winAt || sim.failInfo) return;
          if (i >= 2) sim.huntHit(a, { what: 'found your range in the fog', hitText: 'He has your range now. One more real shot and it is over. Find the flash with the bang.', failText: 'Shrike\'s fourth round came out of the white with nothing in front of it. The Ledger always said you could be replaced.' });
          else sim.ev.push({ k: 'objhit', kind: 'you', id: 'you', x: a.x, y: a.y, plane: a.plane, tof: 0, dist: 1 });
        });
        sim.after(H.zr / SOUND, () => { sim.ev.push({ k: 'npcshot', x: 0, y: -900 }); sim.emit('bang' + (i + 1)); });
        // then he gathers up his rifle and goes
        sim.after(C7M6.stay, () => { if (!a.dead) a.hidden = true; });
      } });
    });
    C7M6.decoy.forEach((d) => tr.push({ at: d[0], do(sim) { if (sim.alive('shrike') && !sim.winAt) glow(sim, d[1]); } }));
    tr.push({ at: 19.2, do(sim) { if (sim.alive('shrike') && !sim.winAt) sim.msg('Pip', 'A flash, and nothing after it. That was one of his pans. Let it go.'); } });
    return tr;
  },
  challenge: { id: 'one', text: 'Answer his very first shot', test: (sim) => sim.kills.some((k) => k.id === 'shrike') && !sim.did('shot2') },
  after: (f) => (f.sparedRook ? 'Rook rang the shop. He said to tell you the count was good. Then he said nothing for a while, and then he said that is everybody, and hung up.' : 'That is everybody. The book, the pages, the man with the money, the man with the list, and the man with the rifle. Come home, Kestrel. I have put the kettle on.'),
  solve(H, st) {
    const spot = (s) => { const a = s.byId.shrike; if (a.dead || a.hidden) return null; const p = s.partPoint(a, 'torso'); return { x: p.x, y: p.y, z: p.z }; };
    const real = (n) => (s) => s.byId.shrike.dead || (s.did('bang' + n) && C6.steady(s, C7.tof(st, 900) + C7.lead(st), 0.8));
    return [['until', real(1), 40], ['hold'], ['shootPt', spot]];
  },
  reward: { cr: 9000, xp: 1500 },
});
