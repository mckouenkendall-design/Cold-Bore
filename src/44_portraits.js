// ---------------------------------------------------------------------------
// Portraits of the people in the story, drawn in code in the game's own style: the same black
// heads and pale eyes the figures have up close (03b_faces.js), seen three quarters on and lit
// from one side. Who it is comes from the shape of the head, the hair or the hat, the clothes
// (what they wear in the contracts), and a face of their own: each has a resting expression that
// the mood is added to. They breathe, blink and glance about; Dutch's cigar smokes, Varga's rain falls.
//
//   CB.portrait(ctx, who, x, y, size, mood)
//     ctx    a 2D canvas context, in CSS pixels (any transform already on it is respected)
//     who    'marlow', 'pip', 'varga', 'rook', 'aurel', 'reyes', 'kestrel', 'august', 'maeve',
//            'dutch', 'brandt', 'rusk', or a speaker name as missions write it ('Marlow', 'Pip',
//            'Detective Varga'); anyone else gets a plain person
//     x, y   the top left corner of a size x size square; the portrait fills it, rounded corners
//            and backing included
//     mood   'calm' (the default), 'talk' (the mouth moves), 'grim' (cold light, brows down),
//            'alarm' (red light, wide eyes), 'warm' (softer eyes, half a smile), 'gone' (eyes shut,
//            the colour drained). Or an object: { mood, t: seconds, frame: false for no backing }
//            Without t it is a still picture.
//   Everything that does not move is drawn once per size (backing, body, head) and copied; only
//   the eyes, the mouth and the smoke are drawn each time, so it is cheap enough for every frame.
//
//   CB.portraitLive(canvas, who, size, mood)   keep a portrait in a canvas of its own alive for as
//                         long as it is on the page (the caption in the scope)
//   CB.portraitKey(who)   the id a name resolves to ('Detective Varga' gives 'varga'), or null
//   CB.portraitName(who)  how to write that person's name ('Marlow', 'Detective Varga')
//   CB.portraitCol(who)   the person's light colour, for a matching accent next to the portrait
// ---------------------------------------------------------------------------
// head: w half width, h half height, jw half width of the jaw, ch how far down the chin is
// face: lid (how far the upper lids are down), brow (above 0 is stern, below is worried), lift (brows
//       up), odd (one brow higher), curve (the mouth: above 0 up at the corners), wide (eye size)
const PORTRAITS = {
  // the handler: silver hair drawn back in a knot, thin glasses, a headset, a high grey collar
  marlow: { name: 'Marlow', key: '#ffb35c', bg: '#202833', head: [0.176, 0.215, 0.105, 0.225], hair: 'knot', hairCol: '#c9ced4', coat: '#7c838c', collar: 'high', props: ['glasses', 'headset'], glass: 'slim', face: { lid: 0.42, brow: 0.12, odd: 0.5, curve: -0.12 } },
  // the armourer: curls tied up, amber goggles pushed up on her forehead, an ochre work coat, a pencil
  pip: { name: 'Pip', key: '#ffc46b', bg: '#2a2620', head: [0.182, 0.2, 0.11, 0.205], hair: 'curls', hairCol: '#3b2a1f', coat: '#c98a2b', collar: 'work', props: ['goggles', 'pencil'], face: { lid: 0.14, brow: -0.1, lift: 0.35, curve: 0.55, wide: 1.1 } },
  // the detective: dark hair pinned up, glasses, a tan trench coat with the collar up, an umbrella, rain
  varga: { name: 'Detective Varga', key: '#9cc8ff', bg: '#1b2430', head: [0.176, 0.212, 0.112, 0.22], hair: 'pinned', hairCol: '#4a3426', coat: '#b89a6a', collar: 'trench', props: ['umbrella', 'rain', 'glasses'], glass: 'square', face: { lid: 0.34, brow: 0.2, curve: -0.2 } },
  // the spotter: a white snow smock with the hood up, a grey beard, eyes used to distance
  rook: { name: 'Rook', key: '#cfe2f5', bg: '#24303c', head: [0.178, 0.212, 0.125, 0.225], hat: 'hood', hatCol: '#e9eef3', beard: '#8f969e', hairCol: '#8a8f96', coat: '#e2e8ee', collar: 'smock', props: [], face: { lid: 0.5, low: 0.18, brow: 0.12, curve: -0.1 } },
  // the client: white hair swept back, a black coat, a red scarf, a gold pin
  aurel: { name: 'Caspian Aurel', key: '#ffd27a', bg: '#1d1a22', head: [0.172, 0.222, 0.1, 0.235], hair: 'swept', hairCol: '#e4e6ea', coat: '#20232b', collar: 'scarf', scarfCol: '#c8372d', props: ['pin'], face: { lid: 0.46, brow: 0.05, odd: 0.7, curve: 0.3 } },
  // the dock worker: a yellow hard hat, a dark beard, an orange vest
  reyes: { name: 'Tomas Reyes', key: '#ffb35c', bg: '#1d2630', head: [0.188, 0.205, 0.13, 0.215], hat: 'hardhat', hatCol: '#e2b33c', beard: '#4a3426', hairCol: '#4a3426', coat: '#e07b2a', collar: 'vest', props: [], face: { lid: 0.16, brow: -0.4, lift: 0.15, curve: 0 } },
  // you: a cap pulled low, a scarf over the mouth, a rifle sling
  kestrel: { name: 'Kestrel', key: '#ffaa3c', bg: '#1a2029', head: [0.18, 0.21, 0.115, 0.22], hat: 'cap', hatCol: '#3b424b', hairCol: '#4a4038', coat: '#4c5a42', collar: 'wrap', scarfCol: '#7a6450', props: ['sling'], face: { lid: 0.4, low: 0.1, brow: 0.22, curve: 0 } },
  // the old man of the Calloway family: thin white hair, a white moustache, a green coat
  august: { name: 'August Calloway', key: '#e9d6a6', bg: '#1f2620', head: [0.18, 0.21, 0.12, 0.225], hair: 'thin', hairCol: '#e8e8e2', tash: '#e8e8e2', coat: '#3f7a48', collar: 'suit', props: ['tie'], face: { lid: 0.5, low: 0.08, brow: 0.25, curve: -0.3 } },
  // his daughter, who ran the docks: a sharp white bob, a red coat, an earring
  maeve: { name: 'Maeve Calloway', key: '#ffb3a0', bg: '#2a1f22', head: [0.17, 0.208, 0.095, 0.222], hair: 'bob', hairCol: '#eeeeea', coat: '#c8372d', collar: 'high', lip: '#c8372d', props: ['earring'], face: { lid: 0.4, brow: 0.35, odd: 0.4, curve: 0.25 } },
  // the street boss: a big bald head, a grey beard, a black coat and a red scarf, a cigar
  dutch: { name: 'Dutch Pell', key: '#ffb35c', bg: '#22201c', head: [0.205, 0.215, 0.16, 0.225], hairCol: '#9a9fa6', beard: '#9a9fa6', coat: '#2a2c32', collar: 'scarf', scarfCol: '#c8372d', props: ['cigar', 'scar'], face: { lid: 0.44, low: 0.1, brow: 0.55, curve: -0.35 } },
  // the journalist: long red hair, round glasses, a teal coat and a yellow scarf
  brandt: { name: 'Nadia Brandt', key: '#b8d8ff', bg: '#1d2430', head: [0.174, 0.205, 0.102, 0.215], hair: 'long', hairCol: '#a8492d', coat: '#2a9d8f', collar: 'scarf', scarfCol: '#e2b33c', props: ['glasses'], glass: 'round', face: { lid: 0.08, brow: -0.15, lift: 0.3, curve: 0.12, wide: 1.08 } },
  // the councillor: grey hair in a careful parting, heavy glasses, a suit
  rusk: { name: 'Edwin Rusk', key: '#ffd27a', bg: '#1f222a', head: [0.192, 0.2, 0.135, 0.205], hair: 'part', hairCol: '#9aa0a6', coat: '#3a4456', collar: 'suit', props: ['glasses', 'tie'], glass: 'square', face: { lid: 0.3, brow: -0.3, lift: 0.1, curve: -0.1 } },
  // anyone else on the radio
  someone: { name: '', key: '#c3ccd6', bg: '#1d242e', head: [0.18, 0.208, 0.115, 0.218], hair: 'short', hairCol: '#5a5048', coat: '#4a5564', collar: 'high', props: [], face: { lid: 0.26, brow: 0, curve: 0 } },
};
const PORTRAIT_ALIAS = { kestrel: 'kestrel', you: 'kestrel', 'detective varga': 'varga', 'ines varga': 'varga', 'caspian aurel': 'aurel', 'tomas reyes': 'reyes', 'august calloway': 'august', 'maeve calloway': 'maeve', 'dutch pell': 'dutch', 'nadia brandt': 'brandt', 'edwin rusk': 'rusk', 'philippa okoro': 'pip', 'councillor rusk': 'rusk' };
const PORTRAIT_INK = '#13161b';
const portraitCache = {};
const portraitKeys = [];

CB.portraitKey = function (who) {
  if (!who) return null;
  const s = String(who).trim().toLowerCase();
  if (PORTRAITS[s]) return s;
  if (PORTRAIT_ALIAS[s]) return PORTRAIT_ALIAS[s];
  for (const k in PORTRAITS) if (k !== 'someone' && s.indexOf(k) >= 0) return k; // "Varga (radio)", "Pip, on the radio"
  return null;
};
CB.portraitName = function (who) { const k = CB.portraitKey(who); return k ? PORTRAITS[k].name : String(who || ''); };
CB.portraitCol = function (who) { const k = CB.portraitKey(who); return (PORTRAITS[k] || PORTRAITS.someone).key; };

// A colour a little darker or lighter, for shading cloth.
function ptShade(hex, k) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex); if (!m) return hex;
  const n = parseInt(m[1], 16); let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
}
function ptRgba(hex, a) { const m = /^#([0-9a-f]{6})$/i.exec(hex); if (!m) return 'rgba(255,255,255,' + a + ')'; const n = parseInt(m[1], 16); return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
function ptRound(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

// What each mood does to a resting face, and to the light.
const PT_MOODS = {
  calm: {}, talk: { lift: 0.1 }, radio: {},
  grim: { lid: 0.12, brow: 0.35, curve: -0.35, light: '#7fa6d6' }, alarm: { lid: -0.4, brow: -0.15, lift: 0.4, curve: -0.3, open: 0.35, pup: 0.75, light: '#ff5a48' },
  warm: { lid: 0.06, brow: -0.1, lift: 0.12, curve: 0.45 }, gone: { shut: 1, brow: -0.1, curve: -0.1, light: '#5d6a78' },
};
const PT_EYE = '#efeadf', PTX = 0.5, PTY = 0.43; // the middle of the head
// The outline of the head, chin and all, turned a little to the right.
function ptHead(c, P, g) {
  const [w, h, jw, ch] = P.head, x = PTX, y = PTY; g = g || 0;
  c.beginPath(); c.moveTo(x - w - g, y);
  c.bezierCurveTo(x - w * 1.04 - g, y - h * 1.32 - g, x + w * 1.04 + g, y - h * 1.32 - g, x + w + g, y - h * 0.02);
  c.bezierCurveTo(x + w * 0.99 + g, y + h * 0.4, x + jw + 0.05 + g, y + ch * 0.72, x + jw * 0.62 + 0.035, y + ch * 0.95 + g);
  c.quadraticCurveTo(x + 0.03, y + ch * 1.08 + g, x - jw * 0.5 + 0.02, y + ch * 0.96 + g);
  c.bezierCurveTo(x - jw - 0.02 - g, y + ch * 0.76, x - w * 0.96 - g, y + h * 0.5, x - w - g, y); c.closePath();
}
const ptLine = (c, col, w, fn) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); fn(c); c.stroke(); };
const ptFill = (c, col, fn) => { c.fillStyle = col; c.beginPath(); fn(c); c.fill(); };
function ptGrad(c, y0, y1, a, b) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

// The backing: a dark card with a pool of the person's light behind the head.
function ptBack(c, P, key) {
  c.fillStyle = ptGrad(c, 0, 1, ptShade(P.bg, 0.1), ptShade(P.bg, -0.55)); c.fillRect(0, 0, 1, 1);
  const g = c.createRadialGradient(0.7, 0.34, 0, 0.7, 0.34, 0.66); g.addColorStop(0, ptRgba(key, 0.5)); g.addColorStop(0.45, ptRgba(key, 0.16)); g.addColorStop(1, ptRgba(key, 0)); c.fillStyle = g; c.fillRect(0, 0, 1, 1);
}
// Shoulders and clothes.
function ptBody(c, P, key, px) {
  const sh = (k) => ptShade(P.coat, k), big = P.head[2] > 0.14 ? 0.05 : 0;
  // hair that hangs behind the shoulders' line
  if (P.hair === 'long') ptFill(c, ptShade(P.hairCol, -0.35), (k) => { k.moveTo(PTX - 0.17, PTY - 0.1); k.bezierCurveTo(PTX - 0.3, PTY + 0.2, PTX - 0.24, 0.86, PTX - 0.2, 0.92); k.lineTo(PTX + 0.2, 0.9); k.bezierCurveTo(PTX + 0.26, 0.75, PTX + 0.2, PTY + 0.1, PTX + 0.16, PTY - 0.1); k.closePath(); });
  // neck
  ptFill(c, PORTRAIT_INK, (k) => { k.moveTo(0.415 - big, 0.52); k.lineTo(0.405 - big, 0.78); k.lineTo(0.62 + big, 0.78); k.lineTo(0.605 + big, 0.52); k.closePath(); });
  const body = (k) => { k.moveTo(0.02 - big, 1.03); k.bezierCurveTo(0.04 - big, 0.86, 0.16, 0.79, 0.37, 0.735); k.lineTo(0.655, 0.735); k.bezierCurveTo(0.86, 0.79, 0.97 + big, 0.86, 1.0 + big, 1.03); k.closePath(); };
  ptFill(c, ptGrad(c, 0.72, 1.02, sh(0.08), sh(-0.42)), body);
  // the far shoulder in shade, the near one catching the light
  c.save(); c.beginPath(); body(c); c.clip();
  const lg = c.createLinearGradient(0.1, 0, 1, 0); lg.addColorStop(0, 'rgba(6,8,12,0.42)'); lg.addColorStop(0.5, 'rgba(6,8,12,0)'); lg.addColorStop(1, ptRgba(key, 0.22)); c.fillStyle = lg; c.fillRect(0, 0.7, 1, 0.33); c.restore();
  ptLine(c, ptRgba(key, 0.75), Math.max(px * 1.3, 0.011), (k) => { k.moveTo(0.69, 0.75); k.bezierCurveTo(0.86, 0.8, 0.955 + big, 0.87, 0.985 + big, 1.0); });
  const seam = Math.max(px, 0.008), col = P.collar;
  if (col === 'suit') {
    ptFill(c, '#e9ecef', (k) => { k.moveTo(0.415, 0.725); k.lineTo(0.62, 0.725); k.lineTo(0.535, 1.02); k.lineTo(0.5, 1.02); k.closePath(); });
    if (P.props.indexOf('tie') >= 0) ptFill(c, P.coat === '#3f7a48' ? '#7a2438' : '#c9a25a', (k) => { k.moveTo(0.5, 0.755); k.lineTo(0.545, 0.755); k.lineTo(0.535, 0.79); k.lineTo(0.555, 1.02); k.lineTo(0.485, 1.02); k.lineTo(0.51, 0.79); k.closePath(); });
    ptFill(c, sh(-0.24), (k) => { k.moveTo(0.4, 0.715); k.lineTo(0.505, 0.96); k.lineTo(0.47, 1.02); k.lineTo(0.34, 1.02); k.lineTo(0.31, 0.86); k.lineTo(0.35, 0.83); k.closePath(); k.moveTo(0.635, 0.715); k.lineTo(0.55, 0.96); k.lineTo(0.57, 1.02); k.lineTo(0.7, 1.02); k.lineTo(0.74, 0.86); k.lineTo(0.69, 0.83); k.closePath(); });
  } else if (col === 'high') { // a coat collar standing up round the neck
    ptFill(c, sh(-0.3), (k) => { k.moveTo(0.36, 0.78); k.quadraticCurveTo(0.36, 0.68, 0.395, 0.645); k.lineTo(0.63, 0.645); k.quadraticCurveTo(0.67, 0.68, 0.665, 0.78); k.closePath(); });
    ptFill(c, sh(0.02), (k) => { k.moveTo(0.33, 0.77); k.quadraticCurveTo(0.33, 0.67, 0.385, 0.635); k.quadraticCurveTo(0.42, 0.72, 0.515, 0.79); k.lineTo(0.47, 0.9); k.closePath(); k.moveTo(0.7, 0.77); k.quadraticCurveTo(0.7, 0.67, 0.64, 0.635); k.quadraticCurveTo(0.61, 0.72, 0.525, 0.79); k.lineTo(0.57, 0.9); k.closePath(); });
    ptLine(c, sh(-0.5), seam, (k) => { k.moveTo(0.52, 0.8); k.lineTo(0.525, 1.02); }); ptLine(c, ptRgba(key, 0.6), Math.max(px, 0.009), (k) => { k.moveTo(0.645, 0.64); k.quadraticCurveTo(0.7, 0.68, 0.7, 0.77); });
    ptFill(c, sh(-0.55), (k) => { k.arc(0.565, 0.9, 0.011, 0, TAU); k.moveTo(0.58, 0.97); k.arc(0.568, 0.97, 0.011, 0, TAU); });
  } else if (col === 'trench') {
    ptFill(c, sh(-0.35), (k) => { k.moveTo(0.37, 0.8); k.lineTo(0.4, 0.62); k.lineTo(0.63, 0.62); k.lineTo(0.66, 0.8); k.closePath(); });
    ptFill(c, sh(0.1), (k) => { k.moveTo(0.29, 0.79); k.lineTo(0.36, 0.6); k.lineTo(0.43, 0.68); k.lineTo(0.51, 0.83); k.lineTo(0.42, 0.94); k.lineTo(0.35, 0.86); k.closePath(); k.moveTo(0.74, 0.79); k.lineTo(0.675, 0.6); k.lineTo(0.61, 0.68); k.lineTo(0.525, 0.83); k.lineTo(0.61, 0.94); k.lineTo(0.69, 0.86); k.closePath(); });
    ptLine(c, sh(-0.42), seam, (k) => { k.moveTo(0.36, 0.6); k.lineTo(0.43, 0.68); k.lineTo(0.51, 0.83); k.lineTo(0.42, 0.94); k.moveTo(0.675, 0.6); k.lineTo(0.61, 0.68); k.lineTo(0.525, 0.83); k.lineTo(0.61, 0.94); k.moveTo(0.52, 0.84); k.lineTo(0.52, 1.02); k.moveTo(0.16, 0.87); k.lineTo(0.24, 0.85); k.moveTo(0.8, 0.85); k.lineTo(0.88, 0.87); });
    ptFill(c, sh(-0.5), (k) => { [[0.47, 0.98], [0.57, 0.98], [0.2, 0.875], [0.84, 0.875]].forEach((q) => { k.moveTo(q[0] + 0.012, q[1]); k.arc(q[0], q[1], 0.012, 0, TAU); }); });
  } else if (col === 'work') { // a work coat open over a dark jumper, the strap of an apron, pockets with tools
    ptFill(c, '#3a332c', (k) => { k.moveTo(0.4, 0.71); k.lineTo(0.63, 0.71); k.lineTo(0.6, 1.02); k.lineTo(0.43, 1.02); k.closePath(); });
    ptFill(c, sh(-0.2), (k) => { k.moveTo(0.38, 0.715); k.lineTo(0.46, 0.84); k.lineTo(0.43, 1.02); k.lineTo(0.38, 1.02); k.lineTo(0.31, 0.83); k.closePath(); k.moveTo(0.65, 0.715); k.lineTo(0.57, 0.84); k.lineTo(0.6, 1.02); k.lineTo(0.65, 1.02); k.lineTo(0.72, 0.83); k.closePath(); });
    ptFill(c, sh(-0.3), (k) => { k.rect(0.74, 0.9, 0.12, 0.13); }); ptLine(c, '#d6dde4', 0.013, (k) => { k.moveTo(0.775, 0.93); k.lineTo(0.77, 0.845); }); ptLine(c, '#c8372d', 0.017, (k) => { k.moveTo(0.815, 0.93); k.lineTo(0.822, 0.865); });
  } else if (col === 'smock') {
    ptLine(c, 'rgba(110,132,156,0.5)', seam, (k) => { k.moveTo(0.26, 0.83); k.quadraticCurveTo(0.31, 0.92, 0.27, 1.02); k.moveTo(0.78, 0.83); k.quadraticCurveTo(0.72, 0.93, 0.78, 1.02); k.moveTo(0.52, 0.8); k.lineTo(0.525, 1.02); });
    ptLine(c, '#8d99a6', 0.012, (k) => { k.moveTo(0.48, 0.76); k.quadraticCurveTo(0.47, 0.86, 0.49, 0.92); k.moveTo(0.57, 0.76); k.quadraticCurveTo(0.59, 0.85, 0.565, 0.9); });
  } else if (col === 'vest') { // an orange vest with silver bands over a dark jacket
    ptFill(c, '#2c333c', (k) => { k.moveTo(0.36, 0.735); k.lineTo(0.66, 0.735); k.lineTo(0.525, 0.93); k.closePath(); });
    ptFill(c, '#23292f', (k) => { k.moveTo(-0.03, 1.03); k.bezierCurveTo(0.03, 0.87, 0.12, 0.81, 0.19, 0.79); k.quadraticCurveTo(0.14, 0.9, 0.16, 1.03); k.closePath(); k.moveTo(1.03, 1.03); k.bezierCurveTo(0.98, 0.87, 0.9, 0.81, 0.83, 0.79); k.quadraticCurveTo(0.88, 0.9, 0.86, 1.03); k.closePath(); });
    c.fillStyle = '#e6ebe2'; c.fillRect(0.155, 0.945, 0.71, 0.032); ptFill(c, '#e6ebe2', (k) => { k.moveTo(0.27, 0.77); k.lineTo(0.31, 0.758); k.lineTo(0.33, 0.95); k.lineTo(0.29, 0.95); k.closePath(); k.moveTo(0.755, 0.77); k.lineTo(0.715, 0.758); k.lineTo(0.7, 0.95); k.lineTo(0.74, 0.95); k.closePath(); });
    ptLine(c, sh(-0.45), seam, (k) => { k.moveTo(0.525, 0.93); k.lineTo(0.525, 1.02); });
  } else if (col === 'scarf' || col === 'wrap') {
    ptFill(c, sh(-0.26), (k) => { k.moveTo(0.37, 0.75); k.lineTo(0.5, 0.96); k.lineTo(0.44, 1.02); k.lineTo(0.31, 0.88); k.closePath(); k.moveTo(0.665, 0.75); k.lineTo(0.55, 0.96); k.lineTo(0.6, 1.02); k.lineTo(0.73, 0.88); k.closePath(); });
    if (col === 'scarf') {
      const s1 = P.scarfCol, s2 = ptShade(s1, -0.3), y = P.head[3] > 0.22 ? 0.01 : 0;
      ptFill(c, s2, (k) => { k.moveTo(0.43, 0.76); k.lineTo(0.4, 1.02); k.lineTo(0.5, 1.02); k.lineTo(0.51, 0.77); k.closePath(); });
      ptFill(c, s1, (k) => { k.moveTo(0.345 - big, 0.68 + y); k.quadraticCurveTo(0.52, 0.76, 0.675 + big, 0.67 + y); k.quadraticCurveTo(0.71 + big, 0.74, 0.67, 0.785); k.quadraticCurveTo(0.52, 0.85, 0.36, 0.79); k.quadraticCurveTo(0.31 - big, 0.75, 0.345 - big, 0.68 + y); k.closePath(); });
      ptLine(c, s2, seam, (k) => { k.moveTo(0.36, 0.735); k.quadraticCurveTo(0.52, 0.81, 0.68, 0.725); k.moveTo(0.45, 0.83); k.lineTo(0.435, 1.0); });
    }
  }
  if (P.props.indexOf('pin') >= 0) { ptFill(c, '#ffd27a', (k) => k.arc(0.73, 0.885, 0.016, 0, TAU)); ptFill(c, '#fff4d0', (k) => k.arc(0.734, 0.88, 0.006, 0, TAU)); }
  if (P.props.indexOf('sling') >= 0) { ptLine(c, '#241c15', 0.042, (k) => { k.moveTo(0.24, 0.8); k.lineTo(0.74, 1.05); }); ptLine(c, '#4a3a2c', 0.006, (k) => { k.moveTo(0.235, 0.785); k.lineTo(0.74, 1.035); }); ptLine(c, '#aab2ba', 0.01, (k) => k.rect(0.45, 0.885, 0.045, 0.04)); }
}
// The head and everything on it that does not move.
function ptSkull(c, P, key, px) {
  const [w, h, , ch] = P.head, x = PTX, y = PTY, hc = P.hairCol, hd = ptShade(hc, -0.38), rim = Math.max(px * 1.4, 0.013), thin = Math.max(px, 0.008), has = (n) => P.props.indexOf(n) >= 0;
  // ---- behind the head ----
  if (P.hat === 'hood') { ptFill(c, ptShade(P.hatCol, -0.22), (k) => { k.moveTo(x - 0.17, y + 0.37); k.bezierCurveTo(x - 0.33, y + 0.15, x - 0.31, y - 0.33, x - 0.01, y - 0.33); k.bezierCurveTo(x + 0.3, y - 0.33, x + 0.31, y + 0.12, x + 0.19, y + 0.36); k.closePath(); }); }
  if (P.hair === 'knot') ptFill(c, hd, (k) => k.ellipse(x - 0.14, y - 0.2, 0.082, 0.075, -0.5, 0, TAU));
  if (P.hair === 'pinned') ptFill(c, hd, (k) => k.ellipse(x - 0.175, y - 0.075, 0.075, 0.085, 0.2, 0, TAU));
  if (P.hair === 'curls') { ptFill(c, hd, (k) => { [[-0.05, -0.275, 0.075], [0.035, -0.29, 0.068], [-0.105, -0.225, 0.06], [0.085, -0.24, 0.055], [-0.01, -0.225, 0.08]].forEach((q) => { k.moveTo(x + q[0] + q[2], y + q[1]); k.arc(x + q[0], y + q[1], q[2], 0, TAU); }); }); ptFill(c, hc, (k) => { [[-0.04, -0.29, 0.045], [0.045, -0.3, 0.042], [0.0, -0.25, 0.05]].forEach((q) => { k.moveTo(x + q[0] + q[2], y + q[1]); k.arc(x + q[0], y + q[1], q[2], 0, TAU); }); }); }
  if (P.hair === 'bob') ptFill(c, hd, (k) => { k.moveTo(x - w * 0.9, y - 0.1); k.quadraticCurveTo(x - w * 1.5, y + 0.1, x - w * 1.2, y + 0.2); k.lineTo(x + w * 1.05, y + 0.18); k.quadraticCurveTo(x + w * 1.25, y, x + w * 0.95, y - 0.1); k.closePath(); });
  // an ear on the far side of the light
  if (!P.hat && P.hair !== 'long' && P.hair !== 'bob') { ptFill(c, PORTRAIT_INK, (k) => k.ellipse(x - w * 1.0, y + 0.03, 0.032, 0.05, -0.15, 0, TAU)); ptLine(c, 'rgba(150,162,178,0.28)', thin, (k) => k.arc(x - w * 1.0, y + 0.03, 0.022, 1.8, 4.6)); }
  // ---- the head: black, with the light coming round its near side ----
  ptFill(c, PORTRAIT_INK, () => ptHead(c, P));
  c.save(); ptHead(c, P); c.clip();
  const lg = c.createLinearGradient(x - 0.02, 0, x + w * 1.02, 0); lg.addColorStop(0, ptRgba(key, 0)); lg.addColorStop(0.62, ptRgba(key, 0.07)); lg.addColorStop(1, ptRgba(key, 0.42)); c.fillStyle = lg; c.fillRect(x - 0.3, y - 0.3, 0.6, 0.62);
  // the cheek and the hollow under it, and the shade of the brow
  ptFill(c, 'rgba(8,10,14,0.6)', (k) => { k.moveTo(x + w * 1.02, y + h * 0.36); k.quadraticCurveTo(x + w * 0.62, y + h * 0.5, x + w * 0.6, y + ch * 0.95); k.lineTo(x + w * 1.1, y + ch); k.closePath(); });
  ptLine(c, ptRgba(key, 0.95), rim * 2, () => { c.beginPath(); c.moveTo(x + w * 0.55, y - h * 0.93); c.bezierCurveTo(x + w * 0.92, y - h * 0.7, x + w, y - h * 0.4, x + w, y - h * 0.02); c.bezierCurveTo(x + w * 0.99, y + h * 0.4, x + P.head[2] + 0.05, y + ch * 0.72, x + P.head[2] * 0.62 + 0.035, y + ch * 0.95); });
  ptLine(c, 'rgba(150,170,200,0.28)', rim, () => { c.beginPath(); c.moveTo(x - w, y - h * 0.3); c.bezierCurveTo(x - w * 0.98, y + h * 0.3, x - P.head[2] - 0.02, y + ch * 0.76, x - P.head[2] * 0.5 + 0.02, y + ch * 0.96); });
  c.restore();
  // the nose: its lit side and the shade under it
  const nx = x + 0.055, ny = y + 0.075;
  ptFill(c, ptRgba(key, 0.34), (k) => { k.moveTo(nx - 0.004, y - 0.03); k.lineTo(nx + 0.034, ny + 0.012); k.quadraticCurveTo(nx + 0.032, ny + 0.026, nx + 0.012, ny + 0.024); k.lineTo(nx + 0.004, ny); k.closePath(); });
  ptLine(c, ptRgba(key, 0.6), thin, (k) => { k.moveTo(nx + 0.034, ny + 0.01); k.quadraticCurveTo(nx + 0.032, ny + 0.027, nx + 0.008, ny + 0.026); });
  if (has('scar')) ptLine(c, 'rgba(214,190,176,0.75)', thin * 1.1, (k) => { k.moveTo(x + 0.128, y - 0.085); k.lineTo(x + 0.15, y - 0.012); k.moveTo(x + 0.146, y + 0.04); k.lineTo(x + 0.152, y + 0.075); });
  // ---- beards ----
  if (P.beard) {
    ptFill(c, ptGrad(c, y + 0.05, y + ch + 0.04, P.beard, ptShade(P.beard, -0.35)), (k) => { const b = P.head[2]; k.moveTo(x - w * 0.97, y + 0.03); k.bezierCurveTo(x - b - 0.05, y + ch * 0.9, x - b * 0.7, y + ch * 1.2, x + 0.03, y + ch * 1.24); k.bezierCurveTo(x + b * 0.9 + 0.03, y + ch * 1.2, x + b + 0.075, y + ch * 0.8, x + w * 0.985, y + 0.04);
      k.quadraticCurveTo(x + w * 0.86, y + 0.1, x + 0.13, y + 0.105); k.quadraticCurveTo(x + 0.055, y + 0.1, x - 0.03, y + 0.105); k.quadraticCurveTo(x - w * 0.8, y + 0.12, x - w * 0.97, y + 0.03); k.closePath(); });
    ptFill(c, PORTRAIT_INK, (k) => k.ellipse(x + 0.045, y + 0.143, 0.062, 0.02, 0, 0, TAU));
    ptLine(c, ptShade(P.beard, -0.42), thin, (k) => { for (let i = -3; i <= 3; i++) { k.moveTo(x + 0.03 + i * 0.036, y + 0.185 - Math.abs(i) * 0.008); k.lineTo(x + 0.03 + i * 0.03, y + ch * 1.12 - Math.abs(i) * 0.012); } });
    ptLine(c, ptRgba(key, 0.55), rim, (k) => { k.moveTo(x + w * 0.95, y + 0.07); k.quadraticCurveTo(x + P.head[2] + 0.06, y + ch * 0.95, x + 0.09, y + ch * 1.2); });
  }
  if (P.tash) { ptFill(c, P.tash, (k) => { k.moveTo(x + 0.05, y + 0.098); k.quadraticCurveTo(x - 0.03, y + 0.1, x - 0.055, y + 0.15); k.quadraticCurveTo(x, y + 0.14, x + 0.05, y + 0.128); k.quadraticCurveTo(x + 0.1, y + 0.14, x + 0.14, y + 0.145); k.quadraticCurveTo(x + 0.12, y + 0.1, x + 0.05, y + 0.098); }); }
  // ---- hair ----
  const top = (k, d, l, r) => { k.moveTo(x - w * 1.05, y + l); k.bezierCurveTo(x - w * 1.12, y - h * 1.42, x + w * 1.1, y - h * 1.45, x + w * 1.02, y + r); }, H = (fn) => ptFill(c, ptGrad(c, y - h * 1.1, y + 0.05, ptShade(hc, 0.1), hd), fn);
  const strands = (a, list) => ptLine(c, ptRgba('#ffffff', a), thin, (k) => list.forEach((q) => { k.moveTo(x + q[0], y + q[1]); k.quadraticCurveTo(x + q[2], y + q[3], x + q[4], y + q[5]); }));
  if (P.hair === 'knot') { H((k) => { top(k, 0, 0.0, -0.06); k.quadraticCurveTo(x + w * 0.7, y - h * 0.72, x + 0.02, y - h * 0.68); k.quadraticCurveTo(x - w * 0.75, y - h * 0.5, x - w * 0.92, y + 0.0); k.closePath(); }); strands(0.4, [[0.1, -0.165, -0.04, -0.225, -0.13, -0.14], [0.14, -0.14, 0.0, -0.2, -0.155, -0.08], [0.04, -0.2, -0.05, -0.225, -0.11, -0.185]]); }
  else if (P.hair === 'pinned') { H((k) => { top(k, 0, 0.02, -0.05); k.quadraticCurveTo(x + w * 0.75, y - h * 0.62, x + 0.05, y - h * 0.62); k.quadraticCurveTo(x - w * 0.5, y - h * 0.58, x - w * 0.9, y + 0.02); k.closePath(); }); strands(0.22, [[0.09, -0.16, -0.04, -0.2, -0.15, -0.08], [0.13, -0.13, 0.02, -0.19, -0.16, -0.04]]); ptLine(c, hc, 0.012, (k) => { k.moveTo(x + w * 0.93, y - 0.06); k.quadraticCurveTo(x + w * 1.02, y + 0.03, x + w * 0.93, y + 0.09); }); }
  else if (P.hair === 'curls') { H((k) => { top(k, 0, 0.0, -0.05); k.quadraticCurveTo(x + w * 0.7, y - h * 0.62, x + 0.03, y - h * 0.62); k.quadraticCurveTo(x - w * 0.7, y - h * 0.55, x - w * 0.92, y + 0.01); k.closePath(); }); ptLine(c, hc, 0.015, (k) => { k.arc(x - w * 0.98, y + 0.04, 0.022, -1.5, 2.2); k.moveTo(x + w * 0.98, y - 0.02); k.arc(x + w * 0.97, y + 0.0, 0.02, -1.2, 2); }); }
  else if (P.hair === 'swept') { H((k) => { k.moveTo(x - w * 1.06, y + 0.06); k.bezierCurveTo(x - w * 1.3, y - h * 1.35, x + w * 0.7, y - h * 1.62, x + w * 1.02, y - h * 0.42); k.quadraticCurveTo(x + w * 0.55, y - h * 0.86, x - 0.02, y - h * 0.66); k.quadraticCurveTo(x - w * 0.86, y - h * 0.4, x - w * 0.9, y + 0.06); k.closePath(); }); strands(0.6, [[0.14, -0.155, 0.0, -0.26, -0.18, -0.09], [0.09, -0.19, -0.04, -0.27, -0.195, -0.05], [0.16, -0.12, 0.05, -0.23, -0.12, -0.15]]); }
  else if (P.hair === 'thin') { ptFill(c, hc, (k) => { k.moveTo(x - w * 1.08, y + 0.07); k.bezierCurveTo(x - w * 1.24, y - 0.06, x - w * 1.02, y - 0.15, x - w * 0.86, y - 0.13); k.quadraticCurveTo(x - w * 0.95, y - 0.02, x - w * 0.88, y + 0.07); k.closePath(); k.moveTo(x + w * 1.02, y + 0.03); k.quadraticCurveTo(x + w * 1.1, y - 0.1, x + w * 0.9, y - 0.13); k.quadraticCurveTo(x + w * 0.96, y - 0.05, x + w * 0.97, y + 0.03); k.closePath(); }); ptLine(c, ptRgba('#f4f4ee', 0.75), thin, (k) => { [-0.09, -0.04, 0.01].forEach((q) => { k.moveTo(x + q - 0.06, y - h * 0.82 - q * 0.2); k.quadraticCurveTo(x + q + 0.02, y - h * 1.12, x + q + 0.1, y - h * 0.86); }); }); }
  else if (P.hair === 'bob') { H((k) => { k.moveTo(x - w * 1.12, y + 0.17); k.bezierCurveTo(x - w * 1.5, y - h * 0.9, x - w * 0.6, y - h * 1.28, x + 0.02, y - h * 1.16); k.bezierCurveTo(x + w * 1.0, y - h * 1.2, x + w * 1.36, y - 0.1, x + w * 1.05, y + 0.14); k.quadraticCurveTo(x + w * 0.96, y + 0.02, x + w * 0.93, y - 0.075); k.lineTo(x - w * 0.58, y - 0.07); k.quadraticCurveTo(x - w * 0.8, y + 0.04, x - w * 0.72, y + 0.19); k.closePath(); }); strands(0.55, [[0.02, -0.225, 0.13, -0.2, 0.17, -0.09], [-0.03, -0.225, -0.17, -0.17, -0.19, 0.04], [-0.01, -0.22, -0.08, -0.15, -0.09, -0.08]]); }
  else if (P.hair === 'long') { H((k) => { k.moveTo(x - w * 1.0, y + 0.3); k.bezierCurveTo(x - w * 1.62, y + 0.05, x - w * 1.3, y - h * 1.25, x + 0.0, y - h * 1.17); k.bezierCurveTo(x + w * 1.1, y - h * 1.2, x + w * 1.42, y - 0.02, x + w * 1.08, y + 0.25); k.quadraticCurveTo(x + w * 1.06, y + 0.02, x + w * 0.84, y - 0.1); k.quadraticCurveTo(x + w * 0.4, y - h * 0.62, x + 0.05, y - h * 0.8); k.quadraticCurveTo(x - w * 0.55, y - h * 0.5, x - w * 0.86, y - 0.03); k.quadraticCurveTo(x - w * 0.98, y + 0.12, x - w * 1.0, y + 0.3); k.closePath(); }); strands(0.3, [[0.04, -0.2, -0.13, -0.17, -0.2, 0.05], [0.05, -0.21, 0.16, -0.17, 0.19, 0.02], [0.02, -0.225, -0.17, -0.2, -0.235, 0.0]]); }
  else if (P.hair === 'part') { H((k) => { top(k, 0, 0.03, -0.03); k.quadraticCurveTo(x + w * 0.92, y - h * 0.56, x + w * 0.5, y - h * 0.66); k.lineTo(x - w * 0.36, y - h * 0.82); k.quadraticCurveTo(x - w * 0.86, y - h * 0.5, x - w * 0.92, y + 0.03); k.closePath(); }); strands(0.35, [[-0.06, -0.18, 0.06, -0.225, 0.15, -0.12], [-0.05, -0.2, 0.05, -0.24, 0.17, -0.09]]); ptLine(c, PORTRAIT_INK, thin, (k) => { k.moveTo(x - w * 0.36, y - h * 0.82); k.lineTo(x - w * 0.5, y - h * 1.0); }); }
  else if (P.hair === 'short') { H((k) => { top(k, 0, 0.0, -0.04); k.quadraticCurveTo(x + w * 0.8, y - h * 0.62, x + 0.02, y - h * 0.66); k.quadraticCurveTo(x - w * 0.8, y - h * 0.55, x - w * 0.92, y + 0.0); k.closePath(); }); strands(0.18, [[0.1, -0.17, -0.02, -0.22, -0.13, -0.12]]); }
  if (P.hair && P.hair !== 'thin') ptLine(c, ptRgba(key, 0.8), rim, (k) => { k.moveTo(x + w * 0.45, y - h * 1.0); k.bezierCurveTo(x + w * 0.95, y - h * 0.85, x + w * 1.04, y - h * 0.45, x + w * 1.02, y - h * 0.22); });
  // ---- hats ----
  if (P.hat === 'hood') { // the edge of the hood frames the face
    ptFill(c, ptGrad(c, y - 0.34, y + 0.36, ptShade(P.hatCol, 0.2), ptShade(P.hatCol, -0.12)), (k) => { k.moveTo(x - 0.16, y + 0.37); k.bezierCurveTo(x - 0.34, y + 0.12, x - 0.3, y - 0.31, x - 0.01, y - 0.315); k.bezierCurveTo(x + 0.27, y - 0.32, x + 0.3, y + 0.12, x + 0.17, y + 0.36);
      k.quadraticCurveTo(x + 0.215, y + 0.16, x + 0.192, y - 0.02); k.bezierCurveTo(x + 0.17, y - 0.24, x - 0.14, y - 0.24, x - 0.182, y - 0.02); k.quadraticCurveTo(x - 0.2, y + 0.16, x - 0.11, y + 0.31); k.closePath(); });
    ptLine(c, 'rgba(96,118,142,0.6)', thin * 1.2, (k) => { k.moveTo(x + 0.18, y + 0.3); k.quadraticCurveTo(x + 0.215, y + 0.14, x + 0.192, y - 0.02); k.bezierCurveTo(x + 0.17, y - 0.24, x - 0.14, y - 0.24, x - 0.182, y - 0.02); k.quadraticCurveTo(x - 0.2, y + 0.16, x - 0.11, y + 0.31); k.moveTo(x - 0.2, y - 0.17); k.quadraticCurveTo(x - 0.13, y - 0.25, x - 0.02, y - 0.265); });
    ptLine(c, '#ffffff', rim, (k) => { k.moveTo(x + 0.06, y - 0.305); k.bezierCurveTo(x + 0.23, y - 0.27, x + 0.27, y + 0.05, x + 0.205, y + 0.27); });
  } else if (P.hat === 'hardhat') {
    const q = P.hatCol; ptFill(c, ptGrad(c, y - 0.3, y - 0.06, ptShade(q, 0.3), ptShade(q, -0.2)), (k) => { k.moveTo(x - w * 1.12, y - 0.075); k.bezierCurveTo(x - w * 1.15, y - h * 1.6, x + w * 1.15, y - h * 1.62, x + w * 1.1, y - 0.085); k.closePath(); });
    ptFill(c, ptShade(q, 0.12), (k) => { k.moveTo(x - w * 1.18, y - 0.06); k.quadraticCurveTo(x, y - 0.13, x + w * 1.2, y - 0.075); k.quadraticCurveTo(x + w * 1.42, y - 0.045, x + w * 1.3, y - 0.035); k.quadraticCurveTo(x + 0.02, y - 0.095, x - w * 1.18, y - 0.035); k.closePath(); });
    ptLine(c, ptShade(q, -0.4), thin, (k) => { k.moveTo(x - w * 1.18, y - 0.036); k.quadraticCurveTo(x + 0.02, y - 0.096, x + w * 1.3, y - 0.036); });
    ptLine(c, ptShade(q, 0.45), 0.02, (k) => { k.moveTo(x - 0.03, y - 0.125); k.quadraticCurveTo(x - 0.03, y - 0.26, x + 0.02, y - 0.292); k.moveTo(x + 0.055, y - 0.125); k.quadraticCurveTo(x + 0.06, y - 0.25, x + 0.04, y - 0.292); });
    ptLine(c, ptRgba(key, 0.9), rim, (k) => { k.moveTo(x + w * 0.55, y - h * 1.18); k.quadraticCurveTo(x + w * 1.05, y - h * 0.95, x + w * 1.07, y - 0.1); });
    ptFill(c, 'rgba(6,8,12,0.5)', (k) => { k.moveTo(x - w * 0.98, y - 0.045); k.quadraticCurveTo(x, y - 0.1, x + w * 0.98, y - 0.05); k.lineTo(x + w * 0.98, y - 0.03); k.quadraticCurveTo(x, y - 0.075, x - w * 0.98, y - 0.02); k.closePath(); });
  } else if (P.hat === 'cap') {
    const q = P.hatCol; ptFill(c, ptGrad(c, y - 0.27, y - 0.06, ptShade(q, 0.18), ptShade(q, -0.3)), (k) => { k.moveTo(x - w * 1.08, y - 0.03); k.bezierCurveTo(x - w * 1.16, y - h * 1.42, x + w * 1.08, y - h * 1.5, x + w * 1.04, y - 0.08); k.closePath(); });
    ptLine(c, ptShade(q, -0.4), thin, (k) => { k.moveTo(x + 0.03, y - h * 1.09); k.quadraticCurveTo(x + 0.08, y - 0.17, x + 0.07, y - 0.09); k.moveTo(x - w * 0.95, y - 0.13); k.quadraticCurveTo(x - 0.05, y - 0.16, x + 0.07, y - 0.115); });
    ptFill(c, ptGrad(c, y - 0.11, y - 0.02, ptShade(q, 0.1), ptShade(q, -0.45)), (k) => { k.moveTo(x - w * 0.42, y - 0.085); k.quadraticCurveTo(x + 0.08, y - 0.15, x + w * 1.06, y - 0.085); k.quadraticCurveTo(x + w * 1.6, y - 0.03, x + w * 1.45, y - 0.012); k.quadraticCurveTo(x + 0.1, y - 0.075, x - w * 0.5, y - 0.02); k.closePath(); });
    ptLine(c, ptRgba(key, 0.85), rim, (k) => { k.moveTo(x + w * 0.5, y - h * 1.06); k.quadraticCurveTo(x + w * 0.99, y - h * 0.85, x + w * 1.03, y - 0.1); k.quadraticCurveTo(x + w * 1.52, y - 0.035, x + w * 1.45, y - 0.014); });
    ptFill(c, 'rgba(6,8,12,0.55)', (k) => { k.moveTo(x - w * 0.95, y - 0.03); k.quadraticCurveTo(x + 0.1, y - 0.075, x + w * 0.99, y - 0.04); k.lineTo(x + w * 0.99, y - 0.005); k.quadraticCurveTo(x + 0.1, y - 0.03, x - w * 0.95, y + 0.0); k.closePath(); });
  }
  if (P.collar === 'wrap') { // a scarf wound up over the mouth
    const s1 = P.scarfCol, s2 = ptShade(s1, -0.35);
    ptFill(c, ptGrad(c, y + 0.08, y + 0.4, s1, s2), (k) => { k.moveTo(x - w * 0.98, y + 0.115); k.quadraticCurveTo(x + 0.02, y + 0.055, x + w * 0.99, y + 0.09); k.bezierCurveTo(x + w * 1.05, y + 0.2, x + w * 1.0, y + 0.31, x + w * 0.86, y + 0.35); k.quadraticCurveTo(x, y + 0.42, x - w * 0.86, y + 0.36); k.quadraticCurveTo(x - w * 1.12, y + 0.24, x - w * 0.98, y + 0.115); k.closePath(); });
    ptLine(c, s2, thin * 1.2, (k) => { k.moveTo(x - w * 0.95, y + 0.17); k.quadraticCurveTo(x + 0.04, y + 0.125, x + w * 0.98, y + 0.155); k.moveTo(x - w * 0.95, y + 0.25); k.quadraticCurveTo(x + 0.02, y + 0.225, x + w * 0.96, y + 0.225); k.moveTo(x - w * 0.8, y + 0.325); k.quadraticCurveTo(x, y + 0.33, x + w * 0.9, y + 0.29); });
    ptLine(c, ptRgba(key, 0.7), rim, (k) => { k.moveTo(x + w * 0.99, y + 0.095); k.bezierCurveTo(x + w * 1.05, y + 0.2, x + w * 1.0, y + 0.31, x + w * 0.88, y + 0.34); });
  }
  // ---- what each of them always has ----
  if (has('goggles')) {
    ptLine(c, '#3a2e24', 0.03, (k) => { k.moveTo(x - w * 1.04, y - 0.075); k.quadraticCurveTo(x + 0.02, y - 0.155, x + w * 1.03, y - 0.09); });
    [[-0.052, -0.135, 0.058], [0.09, -0.137, 0.052]].forEach((q) => { const gx = x + q[0], gy = y + q[1]; ptFill(c, '#5a4a3c', (k) => k.ellipse(gx, gy, q[2], q[2] * 0.8, 0.05, 0, TAU)); const lg2 = c.createRadialGradient(gx + 0.012, gy - 0.012, 0, gx, gy, q[2]); lg2.addColorStop(0, '#fff0c0'); lg2.addColorStop(0.45, '#ffa53a'); lg2.addColorStop(1, '#8a4a10'); ptFill(c, lg2, (k) => k.ellipse(gx, gy, q[2] * 0.76, q[2] * 0.58, 0.05, 0, TAU)); ptLine(c, 'rgba(255,255,255,0.85)', thin * 1.2, (k) => { k.moveTo(gx - q[2] * 0.4, gy + q[2] * 0.12); k.lineTo(gx - q[2] * 0.05, gy - q[2] * 0.36); }); });
    ptLine(c, '#5a4a3c', 0.016, (k) => { k.moveTo(x + 0.005, y - 0.137); k.lineTo(x + 0.04, y - 0.138); });
  }
  if (has('pencil')) { c.save(); c.translate(x - w * 0.98, y - 0.02); c.rotate(0.95); c.fillStyle = '#e8c45a'; c.fillRect(-0.085, -0.009, 0.13, 0.018); c.fillStyle = '#f4d7b0'; c.fillRect(0.045, -0.009, 0.02, 0.018); c.fillStyle = '#e07a7a'; c.fillRect(-0.1, -0.009, 0.015, 0.018); c.restore(); }
  if (has('headset')) {
    ptLine(c, '#4d5661', 0.024, (k) => { k.moveTo(x - w * 1.03, y - 0.02); k.bezierCurveTo(x - w * 1.12, y - h * 1.38, x + w * 0.5, y - h * 1.32, x + w * 0.7, y - h * 0.98); });
    ptFill(c, '#262c34', (k) => k.ellipse(x - w * 1.0, y + 0.02, 0.046, 0.066, -0.08, 0, TAU)); ptFill(c, '#3b444f', (k) => k.ellipse(x - w * 0.99, y + 0.02, 0.028, 0.045, -0.08, 0, TAU));
    ptLine(c, '#7a8593', 0.013, (k) => { k.moveTo(x - w * 0.95, y + 0.07); k.quadraticCurveTo(x - 0.1, y + 0.2, x - 0.012, y + 0.178); }); ptFill(c, '#4d5661', (k) => k.ellipse(x - 0.002, y + 0.176, 0.024, 0.014, -0.15, 0, TAU)); ptLine(c, 'rgba(255,255,255,0.35)', thin, (k) => { k.moveTo(x - 0.015, y + 0.169); k.lineTo(x + 0.01, y + 0.167); });
  }
  if (has('earring')) { ptFill(c, '#ffd27a', (k) => k.arc(x - w * 0.78, y + 0.15, 0.013, 0, TAU)); }
}
// The eyes, brows and mouth: the part that moves. o: blink 0..1, gx gy where they look, open the mouth.
function ptFace(c, P, M, o, px) {
  const x = PTX + 0.042, y = PTY + (P.hat === 'cap' ? 0.028 : P.hat === 'hardhat' ? 0.018 : 0), F = P.face, add = (k) => (F[k] || 0) + (M[k] || 0), key = o.key;
  const lid = clamp(add('lid'), 0, 0.8), low = clamp(add('low'), 0, 0.4), brow = add('brow'), lift = add('lift'), wide = F.wide || 1, shut = M.shut ? 1 : o.blink || 0;
  const eyes = [[-0.082, 0.04 * wide, -1], [0.07, 0.033 * wide, 1]], ry = 0.043 * wide;
  for (let i = 0; i < 2; i++) {
    const ex = x + eyes[i][0], rx = eyes[i][1], sd = eyes[i][2], L = lid + (1 - lid) * shut, yT = y - ry + 2 * ry * L, yB = y + ry - 2 * ry * low * (1 - shut);
    if (yB - yT > ry * 0.16) {
      c.save(); c.beginPath(); c.ellipse(ex, y, rx, ry, 0, 0, TAU); c.clip();
      const tl = -brow * 0.35 * ry * sd; // the lid's edge tips with the brow
      c.beginPath(); c.moveTo(ex - rx * 1.1, yT - tl); c.lineTo(ex + rx * 1.1, yT + tl); c.lineTo(ex + rx * 1.1, yB); c.lineTo(ex - rx * 1.1, yB); c.closePath(); c.fillStyle = PT_EYE; c.fill(); c.clip();
      const pr = 0.0185 * (M.pup || 1) * wide, pxx = ex + (0.008 + o.gx * 0.013), pyy = clamp(y + o.gy * 0.012, yT + pr * 0.7, Math.max(yT + pr * 0.7, yB - pr * 0.5));
      ptFill(c, '#0b0d11', (k) => k.arc(pxx, pyy, pr, 0, TAU)); if (o.size > 60) ptFill(c, 'rgba(255,255,255,0.95)', (k) => k.arc(pxx + pr * 0.4, pyy - pr * 0.4, pr * 0.28, 0, TAU));
      c.fillStyle = 'rgba(20,24,32,0.35)'; c.fillRect(ex - rx, yT - 0.002, rx * 2, ry * 0.22); // the lid's shade on the eye
      c.restore();
    } else ptLine(c, 'rgba(239,234,223,0.6)', Math.max(px, 0.01), (k) => { k.moveTo(ex - rx * 0.95, y + ry * 0.2); k.quadraticCurveTo(ex, y + ry * 0.62, ex + rx * 0.95, y + ry * 0.2); });
    // brow
    if (P.hat !== 'cap' || o.size > 60) {
      const up = (lift + (sd > 0 && !M.shut ? add('odd') || 0 : 0) * 0.6) * 0.022, by = y - ry - 0.024 - up, t2 = -brow * 0.03 * sd, bw = rx * 1.2, bc = ptShade(P.hairCol, P.hairCol === '#3b2a1f' ? 0.18 : 0.04);
      if (P.hat !== 'cap') ptLine(c, bc, Math.max(px * 1.2, 0.017), (k) => { k.moveTo(ex - bw, by - t2 + (sd < 0 ? 0.006 : 0)); k.quadraticCurveTo(ex, by - 0.009, ex + bw, by + t2 + (sd > 0 ? 0.006 : 0)); });
    }
  }
  // glasses over the eyes
  if (P.glass) {
    const fr = P.glass === 'round' ? '#e2b33c' : P.glass === 'slim' ? '#c8d0d8' : '#5a6470', lw = Math.max(px * 1.1, P.glass === 'square' ? 0.013 : 0.009);
    const lens = (k, ex, rx) => { const ph = P.glass === 'round' ? 0.056 : P.glass === 'slim' ? 0.036 : 0.044, w2 = P.glass === 'round' ? rx * 1.42 : rx * 1.5; if (P.glass === 'round') k.ellipse(ex, y + 0.002, w2, ph, 0, 0, TAU); else { k.moveTo(ex - w2 + 0.012, y - ph); k.arcTo(ex + w2, y - ph, ex + w2, y + ph, 0.013); k.arcTo(ex + w2, y + ph, ex - w2, y + ph, 0.018); k.arcTo(ex - w2, y + ph, ex - w2, y - ph, 0.018); k.arcTo(ex - w2, y - ph, ex + w2, y - ph, 0.013); k.closePath(); } };
    c.lineJoin = 'round'; for (let i = 0; i < 2; i++) { c.beginPath(); lens(c, x + eyes[i][0], eyes[i][1]); c.fillStyle = 'rgba(170,205,240,0.1)'; c.fill(); c.strokeStyle = fr; c.lineWidth = lw; c.stroke(); }
    ptLine(c, fr, lw, (k) => { k.moveTo(x - 0.082 + 0.057, y - 0.006); k.quadraticCurveTo(x - 0.005, y - 0.016, x + 0.07 - 0.047, y - 0.006); k.moveTo(x - 0.082 - 0.058, y - 0.008); k.lineTo(PTX - P.head[0] * 0.98, y + 0.004); });
    ptLine(c, ptRgba('#ffffff', 0.55), Math.max(px, 0.007), (k) => { const g = o.glint; k.moveTo(x + 0.055 + g, y + 0.02); k.lineTo(x + 0.08 + g, y - 0.024); });
  }
  // the mouth (none under a scarf)
  if (P.collar === 'wrap') return;
  const mx = PTX + 0.048, my = PTY + (P.beard ? 0.143 : P.tash ? 0.156 : 0.142), mw = 0.05, cv = add('curve') * 0.022, op = Math.max(M.open || 0, o.open || 0);
  if (op > 0.08) {
    const mh = 0.009 + 0.028 * op, ow = mw * (1 - 0.22 * op); ptFill(c, '#3a1216', (k) => k.ellipse(mx, my + mh * 0.3, ow, mh, 0, 0, TAU)); if (o.size > 60) { c.save(); c.beginPath(); c.ellipse(mx, my + mh * 0.3, ow, mh, 0, 0, TAU); c.clip(); c.fillStyle = '#e6e1d4'; c.fillRect(mx - ow, my - mh, ow * 2, mh * 0.75); c.restore(); }
    ptLine(c, P.lip || 'rgba(190,176,166,0.8)', Math.max(px * 0.9, 0.009), (k) => k.ellipse(mx, my + mh * 0.3, ow, mh, 0, 0, TAU));
  } else ptLine(c, P.lip || (P.beard ? 'rgba(190,170,158,0.6)' : 'rgba(214,202,190,0.85)'), Math.max(px, P.lip ? 0.016 : 0.012), (k) => { k.moveTo(mx - mw, my - cv * 0.6 - (F.odd ? 0 : 0)); k.quadraticCurveTo(mx, my + cv, mx + mw, my - cv * 0.8 - (F.odd && F.curve > 0 ? 0.008 : 0)); });
}
// Things in the air: rain, and the smoke of a cigar.
function ptAir(c, P, t, front, px) {
  if (!front && P.props.indexOf('rain') >= 0) ptLine(c, 'rgba(207,224,245,0.3)', Math.max(px * 0.8, 0.006), (k) => { for (let i = 0; i < 18; i++) { const u = ((i * 0.611 + t * (1.5 + (i % 4) * 0.2)) % 1), rx = ((i * 0.377) % 1) * 1.15 - 0.05; k.moveTo(rx - u * 0.1, 0.1 + u); k.lineTo(rx - u * 0.1 - 0.014, 0.2 + u); } });
  if (front && P.props.indexOf('umbrella') >= 0) { c.fillStyle = 'rgba(207,224,245,0.75)'; for (let i = 0; i < 5; i++) { const u = (t * 0.7 + i * 0.37) % 1, dx = [0.03, 0.225, 0.42, 0.61, 0.8][i]; c.beginPath(); c.arc(dx, 0.215 + 0.8 * u * u, 0.0065, 0, TAU); c.fill(); } }
  if (front && P.props.indexOf('cigar') >= 0) {
    const tx = PTX + 0.21, ty = PTY + 0.15, glow = 0.6 + 0.4 * Math.sin(t * 1.1);
    ptLine(c, '#6b4427', 0.024, (k) => { k.moveTo(PTX + 0.085, PTY + 0.146); k.lineTo(tx - 0.012, ty); }); ptLine(c, '#c9b27a', 0.025, (k) => { k.moveTo(PTX + 0.12, PTY + 0.147); k.lineTo(PTX + 0.132, PTY + 0.1475); }); ptLine(c, '#b9b4ac', 0.022, (k) => { k.moveTo(tx - 0.014, ty); k.lineTo(tx - 0.004, ty); }); ptFill(c, 'rgba(255,' + Math.round(100 + 60 * glow) + ',50,' + (0.6 + 0.4 * glow).toFixed(2) + ')', (k) => k.arc(tx + 0.002, ty, 0.012, 0, TAU));
    for (let i = 0; i < 9; i++) { const u = (t * 0.16 + i / 9) % 1, sx = tx + Math.sin(u * 6 + t * 0.7 + i) * 0.022 * (0.3 + u) + u * 0.03, sy = ty - 0.02 - u * 0.52; c.fillStyle = 'rgba(214,218,224,' + (0.2 * (1 - u) * Math.min(1, u * 8)).toFixed(3) + ')'; c.beginPath(); c.arc(sx, sy, 0.012 + u * 0.05, 0, TAU); c.fill(); }
  }
}
// The umbrella over her, cut off by the top of the card.
function ptBrolly(c, key, px) {
  ptLine(c, '#39414b', 0.014, (k) => { k.moveTo(0.86, 0.1); k.lineTo(0.875, 1.02); });
  ptFill(c, '#14181d', (k) => { k.moveTo(-0.08, 0.17); k.quadraticCurveTo(0.5, -0.19, 1.08, 0.12); for (let i = 6; i > 0; i--) { const a = -0.08 + i * 0.1933, b = a - 0.1933, ya = 0.12 + (6 - i) * 0.0083; k.quadraticCurveTo((a + b) / 2, ya + 0.075 - 0.03, b, ya + 0.0083); } k.closePath(); });
  ptLine(c, 'rgba(120,140,165,0.35)', Math.max(px, 0.007), (k) => { [0.115, 0.305, 0.5, 0.695, 0.89].forEach((q) => { k.moveTo(q, 0.158); k.quadraticCurveTo(lerp(q, 0.5, 0.4), 0.04, 0.5, -0.05); }); });
  ptLine(c, ptRgba(key, 0.7), Math.max(px * 1.3, 0.011), (k) => { k.moveTo(0.52, -0.012); k.quadraticCurveTo(0.8, 0.0, 1.06, 0.115); });
}
// One of the layers that never move, drawn once for each size and light.
function ptLayer(id, px, fn) {
  let cv = portraitCache[id]; if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d'); c.scale(px, px);
  try { fn(c); } catch (e) { /* a portrait is a nicety */ }
  portraitCache[id] = cv; portraitKeys.push(id); if (portraitKeys.length > 150) delete portraitCache[portraitKeys.shift()];
  return cv;
}
CB.portrait = function (ctx, who, x, y, size, mood) {
  if (!ctx || !(size > 4)) return;
  const o = mood && typeof mood === 'object' ? mood : { mood };
  const id = CB.portraitKey(who) || 'someone', P = PORTRAITS[id], m = PT_MOODS[o.mood] ? o.mood : 'calm', M = PT_MOODS[m], key = M.light || P.key, framed = o.frame !== false, live = o.t !== undefined, t = live ? o.t : 1;
  let dpr = 2; try { const tr = ctx.getTransform(); dpr = Math.min(3, Math.max(1, Math.hypot(tr.a, tr.b) || 1)); } catch (e) { /* older browsers */ }
  const px = Math.max(8, Math.round(size * dpr)), u = 1 / size, k = id + '/' + key + '/' + px, sd = hashStr(id) % 97;
  const L = (n, fn) => ptLayer(n + '/' + k, px, fn);
  // breath: the shoulders rise and fall, the head rides on them and is never quite still
  const br = live ? Math.sin(t * 1.35 + sd) : 0, rise = -0.0055 * (br + 1) / 2, nod = live ? 0.0045 * Math.sin(t * 0.43 + sd * 2) + (m === 'talk' ? 0.006 * Math.sin(t * 5.1) * Math.sin(t * 1.3) : 0) : 0, sway = live ? 0.004 * Math.sin(t * 0.31 + sd) : 0;
  ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
  if (framed) { ptRound(ctx, 0, 0, 1, 1, 0.12); ctx.clip(); ctx.drawImage(L('bk', (c) => ptBack(c, P, key)), 0, 0, 1, 1); }
  if (size < 60) { ctx.translate(0.5, 0.5); ctx.scale(1.26, 1.26); ctx.translate(-0.515, -0.47); } // small: closer in, so the face still reads
  ptAir(ctx, P, t, false, u);
  if (P.props.indexOf('umbrella') >= 0) ctx.drawImage(L('um', (c) => ptBrolly(c, key, u)), 0, 0, 1, 1);
  ctx.drawImage(L('bd', (c) => ptBody(c, P, key, u)), 0, rise, 1, 1 - rise);
  ctx.save(); ctx.translate(sway, rise * 1.2 + nod);
  ctx.drawImage(L('hd', (c) => ptSkull(c, P, key, u)), 0, 0, 1, 1);
  // a blink every few seconds (now and then twice), a glance to one side, the mouth when talking
  const per = 3.1 + (sd % 5) * 0.4, bt = (t + sd) % per, two = Math.floor((t + sd) / per) % 4 === 0, b1 = bt < 0.15 ? Math.sin((bt / 0.15) * Math.PI) : two && bt > 0.24 && bt < 0.39 ? Math.sin(((bt - 0.24) / 0.15) * Math.PI) : 0;
  const gk = Math.floor(t * 0.55 + sd), away = Math.sin(gk * 5.3 + sd) > 0.45, op = m === 'talk' ? Math.max(0, Math.sin(t * 11.5) * 0.7 + Math.sin(t * 7.3 + 1) * 0.5) * (Math.sin(t * 2.1) > -0.75 ? 1 : 0) : 0;
  ptFace(ctx, P, M, { blink: live ? b1 : 0, gx: live && away ? Math.sin(gk * 2.9) : 0.15, gy: live && away ? Math.sin(gk * 1.7) * 0.6 : 0, open: op, key, size, glint: live ? 0.012 * Math.sin(t * 0.5) : 0 }, u);
  if (P.props.indexOf('headset') >= 0) { const on = m === 'talk' ? 1 : 0.55 + 0.45 * Math.sin(t * 2); ptFill(ctx, 'rgba(255,90,74,' + on.toFixed(2) + ')', (c) => c.arc(PTX - P.head[0] * 0.99, PTY + 0.02, 0.011, 0, TAU)); }
  if (P.props.indexOf('cigar') >= 0) ptAir(ctx, P, t, true, u);
  ctx.restore();
  if (P.props.indexOf('umbrella') >= 0) ptAir(ctx, P, t, true, u);
  ctx.restore();
  ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
  if (m === 'gone') { ptRound(ctx, 0, 0, 1, 1, 0.12); ctx.fillStyle = 'rgba(16,20,26,0.55)'; ctx.fill(); }
  if (framed) ctx.drawImage(ptLayer('fr/' + key + '/' + px, px, (c) => {
    const vg = c.createRadialGradient(0.5, 0.42, 0.36, 0.5, 0.5, 0.78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)'); c.fillStyle = vg; ptRound(c, 0, 0, 1, 1, 0.12); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.13)'; c.lineWidth = Math.max(u, 0.007); ptRound(c, u * 0.5, u * 0.5, 1 - u, 1 - u, 0.12); c.stroke();
  }), 0, 0, 1, 1);
  ctx.restore();
};
// A portrait in a canvas of its own that goes on living while it is on the page.
CB.portraitLive = function (cv, who, size, mood) {
  const dpr = cv.width / size, c = cv.getContext('2d'); let was = false;
  const draw = () => { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, size, size); CB.portrait(c, who, 0, 0, size, { mood: mood || 'calm', t: performance.now() / 1000 }); };
  const end = performance.now() + 2600; // the mouth moves for as long as it takes to say a short line
  const go = () => { if (cv.isConnected) was = true; else if (was) return; if (mood === 'talk' && performance.now() > end) mood = 'calm'; draw(); setTimeout(go, 50); };
  draw(); if (!UI.calm()) setTimeout(go, 50);
};
// The stick figures, for the briefing's close-up of the target (drawn by src/03_figures.js).
CB.drawFigure = drawFigure;
