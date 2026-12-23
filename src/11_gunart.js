// ---------------------------------------------------------------------------
// Rifle artwork, drawn in code. Each rifle is built from the parts actually
// fitted (scope, muzzle, barrel, stock, support, magazine) and painted with
// the chosen skin. Units are roughly centimetres; the muzzle points right.
// ---------------------------------------------------------------------------
const RAR = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
const RAR_COL = ['#a9b4c0', '#5fd38a', '#6fb6ff', '#c58bff', '#ffb84a'];

// How a skin is written.
//   furn  = stock and handguard, metal = barrel and action, acc = scope,
//           magazine and small parts. Each one is a "paint" (see below).
//   line    colour of the outline around every piece (optional)
//   lineW   width of that outline, for neon outlines (optional, default 0.28)
//   rubber  colour of the butt pad, vent slots and scope mounts (optional)
//   lens    three colours for the scope glass, top to bottom (optional)
//   shimmer colour of a band of light that sweeps along the rifle (optional)
//   glow    colour of a soft halo around the whole rifle (optional)
// A paint is one of:
//   '#rrggbb'                       a flat colour
//   { grad: [colours] }             a blend along the length of the rifle
//   { pat: kind, ... }              a repeating texture (kinds are in PAT_KINDS)
//   { anim: kind, ... }             a moving paint (kinds are in ANIM_PAINTS and ANIM_GRADS)
// Any paint written as an object can also carry:
//   over: paint                     a second coat drawn on top (give its texture a: 'none' for a clear background)
//   s, rot, off                     texture size multiplier, turn in degrees, shift in texture pixels
//   drift: [x, y]                   texture pixels per second, makes any texture move
//   alpha, blend                    how strongly and how a coat is laid on ('lighter' adds light)
//   pulse: [low, high, perSecond]   the coat fades in and out
//   flash: [every, lasts]           the coat flickers on now and then (lightning)
const SKINS = [
  { id: 'factory', name: 'Factory finish', r: 0, kind: 'factory', desc: 'As it left the bench.' },
  // common: plain colours
  { id: 'matte', name: 'Matte Black', r: 0, furn: '#23262b', metal: '#17191d', acc: '#101216' },
  { id: 'earth', name: 'Flat Earth', r: 0, furn: '#a08a63', metal: '#2a2c2f', acc: '#1b1d20' },
  { id: 'ranger', name: 'Ranger Green', r: 0, furn: '#55603f', metal: '#24272a', acc: '#17191b' },
  { id: 'wolf', name: 'Wolf Grey', r: 0, furn: '#7b838c', metal: '#2a2e33', acc: '#1a1c20' },
  { id: 'bone', name: 'Bone', r: 0, furn: '#ddd5c0', metal: '#3a3d42', acc: '#24262a' },
  { id: 'brick', name: 'Brickworks Red', r: 0, furn: '#8d3a2c', metal: '#23252a', acc: '#15171a' },
  { id: 'navy', name: 'Harbour Navy', r: 0, furn: '#27365a', metal: '#1c1f25', acc: '#111317' },
  { id: 'rust', name: 'Rust Belt', r: 0, furn: '#9a5a30', metal: '#3a3531', acc: '#221f1d' },
  // common, second batch: coated metal, anodised sheen, two-tone and worn finishes
  { id: 'bronze', name: 'Smoked Bronze', r: 0, furn: '#1f2023', metal: { grad: ['#8a6c4c', '#a5845c', '#7a5e40'] }, acc: '#5e4a35' },
  { id: 'stainless', name: 'Satin Stainless', r: 0, furn: '#1c1e21', metal: { grad: ['#c9cdd2', '#8f959c', '#dde1e5', '#9aa0a7'] }, acc: '#2c2f33' },
  { id: 'plum', name: 'Plum Anodised', r: 0, furn: '#4f2c66', metal: { grad: ['#8a4fb0', '#5a2a7a', '#a068c8', '#63308a'] }, acc: '#241630' },
  { id: 'rose', name: 'Dusty Rose', r: 0, furn: '#c98f9b', metal: '#3a3337', acc: '#241f22' },
  { id: 'glacier', name: 'Glacier Blue', r: 0, furn: '#9cc7dc', metal: '#2c3743', acc: '#1a2029' },
  { id: 'mustard', name: 'Field Mustard', r: 0, furn: '#c9a227', metal: '#2b2925', acc: '#191815' },
  { id: 'racing', name: 'Racing Green', r: 0, furn: '#17402f', metal: '#1f2326', acc: '#b89355' },
  { id: 'trail', name: 'Trailhead', r: 0, furn: '#5e4129', metal: '#5c6846', acc: '#b99a68' },
  { id: 'benchworn', name: 'Bench Worn', r: 0, furn: { pat: 'worn', a: '#34383d', b: '#aab0b6' }, metal: { pat: 'worn', a: '#25282c', b: '#b9bec4' }, acc: '#17191c' },
  { id: 'mint', name: 'Mint Condition', r: 0, furn: '#9fdcc0', metal: '#e9edeb', acc: '#33443d' },
  { id: 'oxblood', name: 'Oxblood', r: 0, furn: '#5c1f22', metal: { grad: ['#33373d', '#4b5057', '#2b2f35'] }, acc: '#1b1d21' },
  // uncommon: woods and simple camouflage
  { id: 'walnut', name: 'Oiled Walnut', r: 1, furn: { pat: 'wood', a: '#6b4026', b: '#4a2a17' }, metal: '#1d2024', acc: '#131518' },
  { id: 'birch', name: 'Birch Laminate', r: 1, furn: { pat: 'laminate', a: '#c9a36b', b: '#8a6238' }, metal: '#2b2e33', acc: '#17191c' },
  { id: 'woodland', name: 'Woodland', r: 1, furn: { pat: 'camo', cols: ['#4a5d3a', '#2e3a26', '#6b5a3c', '#1d2219'] }, metal: { pat: 'camo', cols: ['#4a5d3a', '#2e3a26', '#6b5a3c', '#1d2219'] }, acc: '#1a1c1a' },
  { id: 'desert', name: 'Dune', r: 1, furn: { pat: 'camo', cols: ['#c8b083', '#a88d5f', '#8a7350', '#ddcba4'] }, metal: { pat: 'camo', cols: ['#c8b083', '#a88d5f', '#8a7350', '#ddcba4'] }, acc: '#3b352b' },
  { id: 'snowcam', name: 'Whiteout', r: 1, furn: { pat: 'camo', cols: ['#eef2f5', '#cfd8df', '#9aa7b3', '#ffffff'] }, metal: { pat: 'camo', cols: ['#eef2f5', '#cfd8df', '#9aa7b3', '#ffffff'] }, acc: '#59626b' },
  { id: 'urban', name: 'Concrete', r: 1, furn: { pat: 'camo', cols: ['#6f767e', '#4a5058', '#9aa1a8', '#2b2f35'] }, metal: { pat: 'camo', cols: ['#6f767e', '#4a5058', '#9aa1a8', '#2b2f35'] }, acc: '#17191c' },
  { id: 'twotone', name: 'Signal Orange', r: 1, furn: '#e07b2a', metal: '#1c1e22', acc: '#101114' },
  { id: 'teal', name: 'Tidewater', r: 1, furn: '#2a9d8f', metal: '#20242a', acc: '#121418' },
  // uncommon, second batch: new woods and laminates, simple camouflage, textured finishes
  { id: 'maple', name: 'Flame Maple', r: 1, furn: { pat: 'maple', a: '#d9a650', b: '#7a4a14', c: '#f6dc9a' }, metal: '#1f2227', acc: '#14161a' },
  { id: 'ebony', name: 'Ebony and Steel', r: 1, furn: { pat: 'wood', a: '#2b2420', b: '#0c0a09' }, metal: { pat: 'brushed', a: '#a4abb3', b: '#6c737b', c: '#e3e7ea' }, acc: '#1a1c1f' },
  { id: 'midlam', name: 'Midnight Laminate', r: 1, furn: { pat: 'ply', cols: ['#2f55b0', '#141826', '#4a78d8', '#0d1018'] }, metal: '#1b1e25', acc: '#101218' },
  { id: 'autumn', name: 'Autumn Ply', r: 1, furn: { pat: 'ply', cols: ['#c8862f', '#7a3a1a', '#e2b45a', '#3a2212'] }, metal: '#2c2622', acc: '#1a1614' },
  { id: 'burl', name: 'Burl Walnut', r: 1, furn: { pat: 'burl', a: '#8a5527', b: '#2f1708' }, metal: '#2a2420', acc: '#171310' },
  { id: 'stipple', name: 'Grip Stipple', r: 1, furn: { pat: 'stipple', a: '#4b5340', b: '#262b20' }, metal: { pat: 'parker', a: '#43474a', b: '#2b2e31', c: '#62676b' }, acc: '#1d201c' },
  { id: 'robin', name: 'Robin Egg', r: 1, furn: { pat: 'speckle', a: '#7fc6cc', cols: ['#3a2c20', '#5a4634', '#f4f1e8'] }, metal: '#2a2e33', acc: '#3a2c20' },
  { id: 'refurb', name: 'Arsenal Refurb', r: 1, furn: { pat: 'laminate', a: '#b0492a', b: '#7c2c16' }, metal: { pat: 'parker', a: '#565c54', b: '#3a3f39', c: '#767d73' }, acc: '#2a2d29' },
  { id: 'brush', name: 'Brushstroke', r: 1, furn: { pat: 'brush', cols: ['#b9a877', '#3f5230', '#6a3f24', '#26301d'] }, metal: { pat: 'brush', cols: ['#b9a877', '#3f5230', '#6a3f24', '#26301d'] }, acc: '#26301d' },
  { id: 'frog', name: 'Pond Skipper', r: 1, furn: { pat: 'spots', cols: ['#8ba57c', '#35552f', '#6b4a2a', '#e6dca8'] }, metal: '#262b24', acc: '#35552f' },
  { id: 'rattle', name: 'Rattle Can', r: 1, furn: { pat: 'rattle', a: '#5f6a44', cols: ['#cbb88a', '#3a2e20', '#8c7c54'] }, metal: { pat: 'rattle', a: '#5f6a44', cols: ['#cbb88a', '#3a2e20', '#8c7c54'] }, acc: '#2a2f20' },
  { id: 'blaze', name: 'Hunter\'s Blaze', r: 1, furn: { pat: 'camo', cols: ['#f07a1c', '#c4500c', '#2a1a10', '#ffa64a'] }, metal: '#1f1c1a', acc: '#141210' },
  { id: 'cedar', name: 'Charred Cedar', r: 1, furn: { pat: 'char' }, metal: { pat: 'brushed', a: '#5d646c', b: '#33383e', c: '#9aa3ac' }, acc: '#1b1c1f' },
  { id: 'tweed', name: 'Gamekeeper\'s Tweed', r: 1, furn: { pat: 'tweed', cols: ['#7d7a55', '#3c3f2c', '#a8532c', '#c9b98a', '#4f6a78'] }, metal: '#2c2b28', acc: '#4a3323' },
  // rare: patterns
  { id: 'digital', name: 'Pixel Storm', r: 2, furn: { pat: 'digital', cols: ['#3b4a5c', '#232c38', '#6d7f93', '#141a22'] }, metal: { pat: 'digital', cols: ['#3b4a5c', '#232c38', '#6d7f93', '#141a22'] }, acc: '#0f1217' },
  { id: 'tiger', name: 'Tiger Stripe', r: 2, furn: { pat: 'tiger', a: '#b98a3a', b: '#1f1a12' }, metal: { pat: 'tiger', a: '#6b5a2e', b: '#15120c' }, acc: '#15120c' },
  { id: 'carbon', name: 'Carbon Weave', r: 2, furn: { pat: 'carbon', a: '#2b2f35', b: '#14161a' }, metal: { pat: 'carbon', a: '#2b2f35', b: '#14161a' }, acc: '#0d0e11' },
  { id: 'hex', name: 'Hive', r: 2, furn: { pat: 'hex', a: '#e2b33c', b: '#2a2414' }, metal: '#1c1c1e', acc: '#121214' },
  { id: 'topo', name: 'Contour', r: 2, furn: { pat: 'topo', a: '#1f3a35', b: '#7fd6b8' }, metal: { pat: 'topo', a: '#182826', b: '#4f9a84' }, acc: '#101816' },
  { id: 'hazard', name: 'Hazard', r: 2, furn: { pat: 'stripes', a: '#f2c318', b: '#18181a' }, metal: '#232326', acc: '#f2c318' },
  { id: 'splat', name: 'Paint Shop', r: 2, furn: { pat: 'splat', base: '#e9e4d6', cols: ['#e0413a', '#2f6db5', '#f2c318', '#3f8f4f'] }, metal: { col: '#26282c', over: { pat: 'splat', base: 'none', sparse: 1, seed: 'm', cols: ['#e0413a', '#2f6db5', '#f2c318', '#f4f1e8'] } }, acc: { col: '#16181b', over: { pat: 'splat', base: 'none', sparse: 1, seed: 'a', s: 0.7, cols: ['#e0413a', '#2f6db5', '#f2c318', '#f4f1e8'] } } },
  { id: 'zebra', name: 'Savannah', r: 2, furn: { pat: 'tiger', a: '#efe9da', b: '#121214', vertical: 1 }, metal: '#1a1b1e', acc: '#0f1012' },
  { id: 'plaid', name: 'Lumberjack', r: 2, furn: { pat: 'plaid', a: '#a8312b', b: '#1c1c1e' }, metal: '#2a2c30', acc: '#18191c' },
  // rare, second batch: new kinds of pattern
  { id: 'terrain', name: 'Mixed Terrain', r: 2, furn: { pat: 'terrain', cols: ['#a39669', '#c9bf93', '#73804c', '#4d3b26', '#39492b', '#e0d8b6'] }, metal: { pat: 'terrain', cols: ['#a39669', '#c9bf93', '#73804c', '#4d3b26', '#39492b', '#e0d8b6'] }, acc: '#2e3222' },
  { id: 'scalemail', name: 'Scale Mail', r: 2, furn: { pat: 'scales', cols: ['#6c7256', '#a3a682', '#2c3122'], line: '#171a11' }, metal: { pat: 'scales', cols: ['#4b5040', '#74785f', '#1f2219'], line: '#0f110b' }, acc: '#1a1c14' },
  { id: 'diamond', name: 'Diamondback', r: 2, furn: { pat: 'snake', a: '#b99a68', b: '#3f2c18', c: '#ead9b0', s: 1.3 }, metal: '#2b2620', acc: '#3f2c18' },
  { id: 'splinter', name: 'Nordic Splinter', r: 2, furn: { pat: 'splinter', cols: ['#a3aeb1', '#56656d', '#27333b', '#dfe5e7'] }, metal: { pat: 'splinter', cols: ['#a3aeb1', '#56656d', '#27333b', '#dfe5e7'] }, acc: '#1c2329' },
  { id: 'fleck', name: 'Forest Fleck', r: 2, furn: { pat: 'fleck', cols: ['#6b7a45', '#2f4226', '#7d5a34', '#161b13', '#b2aa78'] }, metal: { pat: 'fleck', cols: ['#6b7a45', '#2f4226', '#7d5a34', '#161b13', '#b2aa78'] }, acc: '#161b13' },
  { id: 'cards', name: 'Full House', r: 2, furn: { pat: 'cards', a: '#f1ead8', b: '#c0212b', c: '#17171a' }, metal: '#1a1a1d', acc: '#c0212b' },
  { id: 'hound', name: 'Houndstooth', r: 2, furn: { pat: 'hound', a: '#e9e2d0', b: '#1c2a4a' }, metal: '#2a2d33', acc: '#141a2a' },
  { id: 'bandana', name: 'Bandana', r: 2, furn: { pat: 'paisley', a: '#b3202a', b: '#f4efe6', c: '#16161a' }, metal: '#1c1c1f', acc: '#16161a' },
  { id: 'leopard', name: 'Spotted Cat', r: 2, furn: { pat: 'leopard', a: '#dba95a', b: '#24170c', c: '#a96a26' }, metal: '#2a2118', acc: '#1c150e' },
  { id: 'giraffe', name: 'Tall Order', r: 2, furn: { pat: 'giraffe', a: '#8f5324', b: '#f1e3bf' }, metal: '#3b2c1d', acc: '#241a10' },
  { id: 'graffiti', name: 'Back Alley', r: 2, furn: { pat: 'graffiti', a: '#8f9499', s: 0.55, off: [-4, -24] }, metal: { col: '#232427', over: { pat: 'graffiti', only: 'tags', a: 'none', s: 0.8 } }, acc: '#f2d21a' },
  { id: 'dazzle', name: 'Razzle Dazzle', r: 2, furn: { pat: 'dazzle', cols: ['#e6eaed', '#15171a', '#6f8799', '#2f4a66'] }, metal: { pat: 'dazzle', cols: ['#e6eaed', '#15171a', '#6f8799', '#2f4a66'] }, acc: '#15171a' },
  { id: 'koi', name: 'Koi Pond', r: 2, furn: { pat: 'koi', a: '#1d4c86', b: '#bfe0f5', c: '#f2702a', d: '#fff6ea' }, metal: '#16283c', acc: '#f2702a' },
  { id: 'litter', name: 'Leaf Litter', r: 2, furn: { pat: 'leaves', seed: 'l1' }, metal: { pat: 'leaves', seed: 'l2', s: 0.8 }, acc: { pat: 'leaves', seed: 'l2', s: 0.7 }, line: 'rgba(12,8,4,0.7)' },
  { id: 'fang', name: 'Cobalt Fang', r: 2, furn: { pat: 'fang', seed: 'g1' }, metal: { pat: 'fang', seed: 'g2', s: 0.75 }, acc: '#0c1220', line: 'rgba(2,6,20,0.75)' },
  { id: 'shelf', name: 'Ice Shelf', r: 2, furn: { pat: 'shards', seed: 'i1' }, metal: { pat: 'shards', seed: 'i2', s: 0.7 }, acc: '#1b2f45', line: 'rgba(10,24,44,0.65)' },
  // epic
  { id: 'damascus', name: 'Damascus', r: 3, furn: { pat: 'wood', a: '#3a2418', b: '#1f120b' }, metal: { pat: 'damascus', a: '#8d98a3', b: '#3d454e' }, acc: { pat: 'damascus', a: '#8d98a3', b: '#3d454e' } },
  { id: 'circuit', name: 'Motherboard', r: 3, furn: { pat: 'circuit', a: '#0f3d2a', b: '#52e0a0' }, metal: { grad: ['#1d2622', '#2c3a34', '#18201c'] }, acc: { grad: ['#f0d592', '#b88f33', '#f6e3a1', '#a07c28'] } },
  { id: 'galaxy', name: 'Dark Sky', r: 3, furn: { pat: 'galaxy' }, metal: { pat: 'galaxy' }, acc: '#1a1430' },
  { id: 'sunset', name: 'Port Calder Sunset', r: 3, furn: { grad: ['#2a2a5c', '#b0447a', '#f2925a'], over: { pat: 'dusk', a: 'none', seed: 's1' } }, metal: { grad: ['#1a1a3c', '#70305a', '#b2603a'], over: { pat: 'dusk', a: 'none', seed: 's2', s: 0.7 } }, acc: '#15152c' },
  { id: 'ivory', name: 'Ivory and Brass', r: 3, furn: { pat: 'ivoryg', a: '#efe6cf', b: '#b79a68' }, metal: { grad: ['#d9b65a', '#a8822f', '#e8cc7a'], over: { pat: 'scroll', a: 'none', b: '#5f430e', s: 0.65 } }, acc: { grad: ['#a8822f', '#d9b65a', '#8f6c22'] }, line: '#7a5c1c' },
  { id: 'frost', name: 'Black Ice', r: 3, furn: { pat: 'frost', a: '#0e1a26', b: '#9fd8ff' }, metal: { pat: 'frost', a: '#0b141d', b: '#6fb6ff' }, acc: '#08111a' },
  // epic, second batch: every zone gets its own treatment
  { id: 'casehard', name: 'Case Hardened', r: 3, furn: { pat: 'wood', a: '#5a3319', b: '#2c160a' }, metal: { pat: 'casehard' }, acc: { pat: 'casehard', s: 0.8 }, line: 'rgba(10,10,30,0.6)' },
  { id: 'oilslick', name: 'Oil Slick', r: 3, furn: { pat: 'stipple', a: '#1b1c20', b: '#0c0d10' }, metal: { grad: ['#3344dd', '#8f3fe3', '#e2488f', '#f28b3a', '#e9d44a', '#49d18b', '#3a9de9', '#7b50e2'], over: { pat: 'brushed', a: 'none', b: '#1a1030', c: '#ffffff', alpha: 0.5 } }, acc: { grad: ['#49d18b', '#3a9de9', '#7b50e2', '#e2488f', '#f28b3a'], over: { pat: 'brushed', a: 'none', b: '#1a1030', c: '#ffffff', alpha: 0.5 } }, rubber: '#15161a' },
  { id: 'jade', name: 'Imperial Jade', r: 3, furn: { pat: 'jade', a: '#2f9a6c', b: '#a8e6c4', c: '#12573a' }, metal: { grad: ['#f0d88a', '#b88f33', '#f6e3a1', '#9a7526'], over: { pat: 'scroll', a: 'none', b: '#5c3f0a', s: 0.75 } }, acc: { pat: 'jade', a: '#17603f', b: '#58b98c', c: '#0a3823' }, line: '#3a2a08' },
  { id: 'verdigris', name: 'Verdigris', r: 3, furn: { pat: 'stipple', a: '#3c2a1f', b: '#21160f' }, metal: { pat: 'patina', a: '#b46a3a', b: '#3fb7a4' }, acc: { grad: ['#d99a68', '#8f5029', '#e3ad7c', '#a05e33'] }, line: '#1c110a' },
  { id: 'neon', name: 'Neon Grid', r: 3, furn: { pat: 'neongrid', a: '#0b0618', b: '#ff3df0', c: '#22e6ff' }, metal: { grad: ['#1a0b3a', '#42106a', '#0b1a4a'], over: { pat: 'neongrid', a: 'none', b: '#22e6ff', c: '#ffffff', s: 0.55 } }, acc: '#150a26', line: '#ff5cf4', lineW: 0.42, rubber: '#22e6ff', lens: ['#ff9df8', '#5a1a8a', '#22e6ff'] },
  { id: 'engraved', name: 'Engraver\'s Proof', r: 3, furn: { col: '#131418', over: { pat: 'scroll', a: 'none', b: '#c9ced4' } }, metal: { grad: ['#e6e9ec', '#a9b0b8', '#f4f6f8', '#9aa1a9'], over: { pat: 'scroll', a: 'none', b: '#2c3138', s: 0.75 } }, acc: { grad: ['#c9ced4', '#8d949c', '#e6e9ec'] }, line: '#22262b' },
  { id: 'marble', name: 'Marble Hall', r: 3, furn: { pat: 'marble', a: '#efebe5', b: '#6f727a', c: '#c9a24a' }, metal: { pat: 'marble', a: '#17181c', b: '#9a9da5', c: '#e0b23a' }, acc: { grad: ['#f0d88a', '#b88f33', '#f6e3a1'] }, line: '#3a3320' },
  { id: 'pearl', name: 'Mother of Pearl', r: 3, furn: { pat: 'pearl' }, metal: { grad: ['#eef1f5', '#aeb6c1', '#f8fafc', '#9aa3ae'] }, acc: { grad: ['#e9c9c0', '#c99a94', '#f3ddd6'] }, line: 'rgba(60,50,90,0.5)' },
  { id: 'sakura', name: 'Cherry Blossom', r: 3, furn: { pat: 'sakura', a: '#1b2150' }, metal: { grad: ['#14121c', '#33203c', '#14121c'], over: { pat: 'sakura', a: 'none', sparse: 1 } }, acc: '#f2a7c3', line: 'rgba(8,8,24,0.65)' },
  { id: 'deco', name: 'Jazz Age', r: 3, furn: { pat: 'deco', a: '#4a0f1e', b: '#e2b84a' }, metal: { grad: ['#f0d88a', '#b88f33', '#f6e3a1', '#9a7526'], over: { pat: 'deco', a: 'none', b: '#6a4a10', s: 0.6 } }, acc: { pat: 'deco', a: '#16080d', b: '#c9a03c', s: 0.6 }, line: '#2a1606' },
  { id: 'stained', name: 'Cathedral Glass', r: 3, furn: { pat: 'stained', cols: ['#d1342f', '#2f62c9', '#e8b72e', '#2f9a5a', '#7a3fb5', '#e8742e', '#2fb0c4'] }, metal: { pat: 'parker', a: '#34373c', b: '#1f2125', c: '#4d5157' }, acc: { grad: ['#f0d88a', '#b88f33', '#f6e3a1'] }, line: '#0c0c0e', lineW: 0.36 },
  // epic, third batch
  { id: 'meteor', name: 'Meteorite', r: 3, furn: { pat: 'stipple', a: '#1d1f24', b: '#0f1013' }, metal: { pat: 'meteor', seed: 'w1' }, acc: { pat: 'meteor', seed: 'w1', s: 0.8, off: [40, 20] }, line: 'rgba(8,9,12,0.7)' },
  { id: 'mokume', name: 'Mokume', r: 3, furn: { pat: 'wood', a: '#2b1c16', b: '#140c09' }, metal: { pat: 'mokume', seed: 'k1', s: 1.35 }, acc: { pat: 'mokume', seed: 'k1', s: 1.2, off: [30, 40] }, line: 'rgba(24,10,6,0.7)' },
  { id: 'dragonhide', name: 'Dragonhide', r: 3, furn: { pat: 'hide', seed: 'd1' }, metal: { col: '#17110f', over: { pat: 'scroll', a: 'none', b: '#c08a34', s: 0.7 } }, acc: { grad: ['#d9a648', '#8a5a1c', '#e8c070', '#a87428'] }, line: '#1c0806', lens: ['#ffd27a', '#8a1a10', '#ff5a2a'] },
  // legendary
  { id: 'midas', name: 'Midas', r: 4, furn: { pat: 'relief', a: '#d9a92e', b: '#fff0b0', seed: 'm1' }, metal: { grad: ['#fff2b8', '#d9aa2e', '#8a6412', '#f4d568', '#b98a22', '#fff2b8'], over: { pat: 'brushed', a: 'none', b: '#6a4a08', c: '#fffbe0', alpha: 0.4 } }, acc: { pat: 'relief', a: '#c2942a', b: '#ffeeb0', seed: 'm2', s: 0.75 }, line: '#5a3f08', shimmer: '#fff8d8' },
  { id: 'kintsugi', name: 'Kintsugi', r: 4, furn: { pat: 'kintsugi', a: '#121316', b: '#f0c14a', seed: 'f1', over: { pat: 'kintsugi', gleam: 1, a: '#121316', b: '#f0c14a', seed: 'f1', blend: 'lighter', pulse: [0.2, 1, 0.21] } },
    metal: { pat: 'kintsugi', a: '#0c0d10', b: '#e9b843', seed: 'm1', s: 0.8, over: { pat: 'kintsugi', gleam: 1, a: '#0c0d10', b: '#e9b843', seed: 'm1', s: 0.8, blend: 'lighter', pulse: [0.2, 1, 0.21, 0.5] } },
    acc: { pat: 'kintsugi', a: '#0e0f12', b: '#f0c14a', seed: 'a1', s: 0.65, over: { pat: 'kintsugi', gleam: 1, a: '#0e0f12', b: '#f0c14a', seed: 'a1', s: 0.65, blend: 'lighter', pulse: [0.2, 1, 0.21, 0.25] } }, line: 'rgba(40,28,6,0.7)', shimmer: '#ffe9a8' },
  { id: 'aurora', name: 'Aurora', r: 4, furn: { anim: 'aurora' }, metal: { anim: 'aurora' }, acc: '#0b1420', line: 'rgba(120,255,210,0.3)', shimmer: '#d8fff0', lens: ['#a8ffe0', '#1a6a7a', '#a05cff'] },
  { id: 'obsidian', name: 'Magma', r: 4, furn: { pat: 'magma', a: '#161012', seed: 'mf', over: { pat: 'magma', glowOnly: 1, group: 0, a: 'none', seed: 'mf', blend: 'lighter', pulse: [0, 0.8, 0.33, 0], over: { pat: 'magma', glowOnly: 1, group: 1, a: 'none', seed: 'mf', blend: 'lighter', pulse: [0, 0.8, 0.33, 0.33], over: { pat: 'magma', glowOnly: 1, group: 2, a: 'none', seed: 'mf', blend: 'lighter', pulse: [0, 0.8, 0.33, 0.66] } } } },
    metal: { pat: 'magma', a: '#161012', seed: 'mm', cool: 1, s: 0.8, over: { pat: 'magma', glowOnly: 1, group: 0, a: 'none', seed: 'mm', cool: 1, s: 0.8, blend: 'lighter', pulse: [0, 0.8, 0.33, 0], over: { pat: 'magma', glowOnly: 1, group: 1, a: 'none', seed: 'mm', cool: 1, s: 0.8, blend: 'lighter', pulse: [0, 0.8, 0.33, 0.33], over: { pat: 'magma', glowOnly: 1, group: 2, a: 'none', seed: 'mm', cool: 1, s: 0.8, blend: 'lighter', pulse: [0, 0.8, 0.33, 0.66] } } } }, acc: '#1a0f0c', line: 'rgba(30,6,0,0.7)', glow: '#ff5a1f', shimmer: '#ffd0a0', lens: ['#fff0a8', '#ff7a1a', '#7a1404'] },
  { id: 'blueprint', name: 'Blueprint', r: 4, furn: { pat: 'draft', a: '#1c4fa0', b: '#dbe9ff', seed: 'b1' }, metal: { pat: 'draft', a: '#173f82', b: '#dbe9ff', seed: 'b2', s: 0.8 }, acc: { pat: 'draft', a: '#123368', b: '#dbe9ff', seed: 'b3', plain: 1, s: 0.8 }, line: '#eaf2ff', shimmer: '#ffffff' },
  // legendary, second batch: every one of these moves
  { id: 'eruption', name: 'Eruption', r: 4, furn: { anim: 'lava' }, metal: { anim: 'lava', cool: 1 }, acc: '#1a0d0a', line: 'rgba(20,4,0,0.7)', glow: '#ff6a1f', shimmer: '#ffe2a8', lens: ['#fff0a8', '#ff7a1a', '#7a1404'] },
  { id: 'prism', name: 'Prism Foil', r: 4, furn: { anim: 'holo', over: { pat: 'prism', a: 'none' } }, metal: { anim: 'holo', lit: 80, sat: 70, cycles: 5, over: { pat: 'prism', a: 'none', s: 0.5 } }, acc: '#f1f3f8', line: 'rgba(40,30,80,0.55)', rubber: '#2a2c36', shimmer: '#ffffff' },
  { id: 'coderain', name: 'Falling Code', r: 4, furn: { anim: 'coderain' }, metal: { anim: 'coderain', dim: 1 }, acc: '#04140b', line: '#1c8a47', rubber: '#020a05', glow: '#2bff7a', lens: ['#c8ffd8', '#0e6a30', '#2bff7a'] },
  { id: 'livewire', name: 'Live Wire', r: 4, furn: { pat: 'plasma', a: '#0b0911', seed: 'w1', over: { pat: 'treeglow', a: 'none', b: '#c86bff', seed: 'w1', blend: 'lighter', pulse: [0.3, 1, 0.55, 0], over: { pat: 'treeglow', part: 1, a: 'none', b: '#c86bff', seed: 'w1', blend: 'lighter', pulse: [0.25, 1, 0.55, 0.12], over: { pat: 'arcs', a: 'none', b: '#d98cff', seed: 'a1', blend: 'lighter', crackle: [0.19, 0.75, 'a1'], over: { pat: 'arcs', a: 'none', b: '#9fd8ff', n: 2, seed: 'b1', blend: 'lighter', crackle: [0.29, 0.7, 'b1'] } } } } },
    metal: { pat: 'plasma', a: '#08070d', seed: 'w2', over: { pat: 'treeglow', a: 'none', b: '#c86bff', seed: 'w2', blend: 'lighter', pulse: [0.3, 1, 0.55, 0], over: { pat: 'treeglow', part: 1, a: 'none', b: '#c86bff', seed: 'w2', blend: 'lighter', pulse: [0.25, 1, 0.55, 0.12], over: { pat: 'arcs', a: 'none', b: '#d98cff', seed: 'a2', blend: 'lighter', crackle: [0.19, 0.75, 'a2'], over: { pat: 'arcs', a: 'none', b: '#9fd8ff', n: 2, seed: 'b2', blend: 'lighter', crackle: [0.29, 0.7, 'b2'] } } } } }, acc: '#0c0a12', line: 'rgba(210,120,255,0.35)', glow: '#c04dff', shimmer: '#f1d6ff', lens: ['#f3d6ff', '#6a1aa8', '#ff5ce0'] },
  { id: 'deepfield', name: 'Deep Field', r: 4, furn: { anim: 'starfield' }, metal: { anim: 'starfield', far: 1 }, acc: '#0a1024', line: 'rgba(150,190,255,0.4)', shimmer: '#cfe6ff' },
  { id: 'quicksilver', name: 'Quicksilver', r: 4, furn: { anim: 'chrome' }, metal: { anim: 'chrome', fast: 1 }, acc: '#15181c', line: 'rgba(0,0,0,0.7)', shimmer: '#ffffff' },
  { id: 'thunder', name: 'Thunderhead', r: 4, furn: { anim: 'storm' }, metal: { anim: 'storm', dark: 1 }, acc: '#0d0f18', line: 'rgba(170,160,255,0.35)', glow: '#8f7dff', shimmer: '#f2ecff' },
  { id: 'lagoon', name: 'Lagoon', r: 4, furn: { anim: 'caustic' }, metal: { anim: 'caustic', deep: 1 }, acc: '#efe2b8', line: 'rgba(0,40,60,0.6)', shimmer: '#eaffff' },
  { id: 'bloom', name: 'Damascus Bloom', r: 4, furn: { pat: 'bloom', seed: 'f', over: { pat: 'bloom', lines: 1, a: 'none', seed: 'f', blend: 'lighter', pulse: [0.15, 0.85, 0.3] } }, metal: { pat: 'bloom', seed: 'm', over: { pat: 'bloom', lines: 1, a: 'none', seed: 'm', blend: 'lighter', pulse: [0.15, 0.85, 0.3] } }, acc: { pat: 'bloom', seed: 'a', over: { pat: 'bloom', lines: 1, a: 'none', seed: 'a', blend: 'lighter', pulse: [0.15, 0.85, 0.3] } }, line: 'rgba(10,4,30,0.75)', rubber: '#120a24', shimmer: '#bfe8ff', lens: ['#ffb08a', '#3a1a9a', '#25c4d8'] },
  // legendary, third batch: their pictures change as you watch
  { id: 'living', name: 'Living Damascus', r: 4, furn: { anim: 'living' }, metal: { anim: 'living', off: [50, 30] }, acc: { anim: 'living', off: [20, 60], s: 0.85 }, line: 'rgba(4,8,16,0.7)', rubber: '#12161d', lens: ['#a8fff0', '#1a3a7a', '#c86bff'] },
  { id: 'crucible', name: 'Crucible', r: 4, furn: { anim: 'crucible' }, metal: { anim: 'crucible', off: [0, 40] }, acc: { anim: 'crucible', off: [0, 64], s: 0.9 }, line: 'rgba(16,6,2,0.75)', rubber: '#17110f', lens: ['#fff0a8', '#ff7a1a', '#5a1004'] },
  { id: 'inkfloat', name: 'Floating Ink', r: 4, furn: { anim: 'ink' }, metal: { anim: 'ink', off: [60, 40], s: 0.8 }, acc: { col: '#14151a', over: { pat: 'scroll', a: 'none', b: '#c2402c', s: 0.6 } }, line: 'rgba(16,16,24,0.75)', rubber: '#17181d', lens: ['#ffe9dc', '#c2402c', '#1b1b28'] },
  { id: 'clockwork', name: 'Clockwork', r: 4, furn: { anim: 'clockwork' }, metal: { grad: ['#e6c375', '#a87a2c', '#f0d592', '#8f6420'], over: { pat: 'brushed', a: 'none', b: '#4a300a', c: '#fff4d0', alpha: 0.35, over: { pat: 'scroll', a: 'none', b: '#4a300a', s: 0.7 } } }, acc: { anim: 'clockwork', off: [64, 20], s: 0.85 }, line: 'rgba(24,14,4,0.75)', rubber: '#1a1512', lens: ['#ffe9b0', '#3a5a9a', '#c23a5a'] },
  { id: 'opal', name: 'Black Opal', r: 4, furn: { anim: 'opal' }, metal: { anim: 'opal', off: [70, 48], s: 0.8 }, acc: { grad: ['#d7dce3', '#8c95a1', '#eef1f5', '#a1aab6'] }, line: 'rgba(4,6,14,0.75)', rubber: '#0e1016', lens: ['#9dfbff', '#3a2a9a', '#ff7ac0'] },
];
const SKIN_BY_ID = {}; SKINS.forEach((s) => { SKIN_BY_ID[s.id] = s; });

// Factory colours per rifle and the basic layout of each one.
const GUN_ART = {
  fenwick: { type: 'classic', barrel: 54, furn: { pat: 'wood', a: '#7a4a2a', b: '#55301a' }, metal: '#2a2e33', acc: '#1d2024' },
  ratter: { type: 'classic', barrel: 40, small: true, semi: true, mod: 12, furn: { pat: 'wood', a: '#9a6a3c', b: '#6f4724' }, metal: '#303439', acc: '#1f2226' },
  kessler: { type: 'classic', barrel: 60, military: true, furn: { pat: 'wood', a: '#5c3a22', b: '#3c2414' }, metal: '#373a3e', acc: '#27292d' },
  lark: { type: 'ar', barrel: 44, hg: 30, mag: 'curved', furn: '#2a2d32', metal: '#282b30', acc: '#1c1f23' },
  whisper: { type: 'classic', barrel: 20, can: 34, synth: true, furn: '#3b4047', metal: '#222529', acc: '#191b1e' },
  orlov: { type: 'svd', barrel: 60, furn: { pat: 'laminate', a: '#8a5a30', b: '#5a361a' }, metal: '#2b2e32', acc: '#1f2124' },
  halden: { type: 'chassis', barrel: 56, hg: 32, heavy: 1.3, furn: '#4b5158', metal: '#292d32', acc: '#1d2024' },
  hush: { type: 'svd', barrel: 8, can: 36, short: true, furn: { pat: 'laminate', a: '#6b4526', b: '#472b15' }, metal: '#26292d', acc: '#1b1d20' },
  marrow: { type: 'classic', barrel: 56, synth: true, slim: true, furn: '#6a7352', metal: '#363a3f', acc: '#212428' },
  corvid: { type: 'ar', barrel: 50, hg: 38, mag: 'straight', big: true, furn: '#3a3f37', metal: '#282b2f', acc: '#1b1e21' },
  ibex: { type: 'chassis', barrel: 58, hg: 22, take: true, furn: '#8a6f4a', metal: '#32363b', acc: '#1f2226' },
  vantage: { type: 'chassis', barrel: 64, hg: 36, heavy: 1.2, furn: '#2e3a4a', metal: '#272a2f', acc: '#1b1e22' },
  northwind: { type: 'chassis', barrel: 70, hg: 40, heavy: 1.35, big: true, furn: '#5d6b74', metal: '#2c3035', acc: '#1d2024' },
  anvil: { type: 'chassis', barrel: 78, hg: 30, heavy: 1.75, big: true, amr: true, furn: '#4a4f3c', metal: '#2e3135', acc: '#1e2023' },
  aria: { type: 'chassis', barrel: 80, hg: 44, heavy: 1.4, big: true, elr: true, furn: '#22262c', metal: '#40454c', acc: '#212428' },
  stormglass: { type: 'rail', barrel: 62, furn: '#dfe5ea', metal: '#32373e', acc: '#1e2227' },
};

// ---------------------------------------------------------------------------
// Textures. Each kind is drawn once onto a small tile that repeats, then kept.
// A tile pixel is 0.22 rifle units, so on a phone it is about one screen
// pixel: details smaller than two or three tile pixels turn to mush, and
// shapes wider than about sixty do not fit on a stock.
// ---------------------------------------------------------------------------
const _patCache = {}; let _patPx = 0;
// res: pixels per texture pixel. The fine textures (11b_skintex.js) are drawn at three times the
// usual detail so they stay sharp on a phone when the rifle is shown close; paintFill scales them back.
function patTile(key, w, h, fn, seed, res) {
  if (_patCache[key]) return _patCache[key];
  res = res || 1;
  const c = document.createElement('canvas'); c.width = Math.round(w * res); c.height = Math.round(h * res);
  const x = c.getContext('2d'); if (res !== 1) x.scale(res, res);
  fn(x, w, h, makeRng(hashStr(seed === undefined ? key : seed)), res);
  c._res = res; _patCache[key] = c; _patPx += c.width * c.height;
  if (_patPx > 22e6) for (const k in _patCache) { if (k === key || _patPx < 18e6) break; _patPx -= _patCache[k].width * _patCache[k].height; delete _patCache[k]; } // oldest first (they are quick to draw again)
  return c;
}

// ---- helpers for drawing tiles ----
// Background, unless the paint asks for a clear one (a: 'none') so that it can be laid over another coat.
const txBg = (x, w, h, c) => { if (c && c !== 'none') { x.fillStyle = c; x.fillRect(0, 0, w, h); } };
// Draw the same thing shifted by whole tiles in every direction, so anything that crosses an edge comes back in on the other side and the tile repeats without a seam.
const txRep = (x, w, h, fn, n) => { n = n || 1; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { x.save(); x.translate(i * w, j * h); fn(); x.restore(); } };
// Corner points of a lumpy blob.
const txBlob = (R, cx, cy, rx, ry, n, jag, rot) => { const pts = [], c = Math.cos(rot || 0), s = Math.sin(rot || 0); for (let k = 0; k < n; k++) { const an = (k / n) * TAU, rr = 1 + R.r(-jag, jag), px = Math.cos(an) * rx * rr, py = Math.sin(an) * ry * rr; pts.push(cx + px * c - py * s, cy + px * s + py * c); } return pts; };
// Closed path through points: rounded or sharp.
const txRound = (x, pts) => { const n = pts.length / 2; x.beginPath(); for (let k = 0; k <= n; k++) { const i = (k % n) * 2, j = ((k + 1) % n) * 2, mx = (pts[i] + pts[j]) / 2, my = (pts[i + 1] + pts[j + 1]) / 2; if (k === 0) x.moveTo(mx, my); else x.quadraticCurveTo(pts[i], pts[i + 1], mx, my); } x.closePath(); };
const txSharp = (x, pts) => { x.beginPath(); x.moveTo(pts[0], pts[1]); for (let k = 2; k < pts.length; k += 2) x.lineTo(pts[k], pts[k + 1]); x.closePath(); };
// Open line through points, optionally smoothed.
const txLine = (x, pts, soft) => { x.beginPath(); x.moveTo(pts[0], pts[1]); if (soft && pts.length > 4) { for (let k = 2; k < pts.length - 2; k += 2) x.quadraticCurveTo(pts[k], pts[k + 1], (pts[k] + pts[k + 2]) / 2, (pts[k + 1] + pts[k + 3]) / 2); x.lineTo(pts[pts.length - 2], pts[pts.length - 1]); } else for (let k = 2; k < pts.length; k += 2) x.lineTo(pts[k], pts[k + 1]); };
// A line that wanders but keeps its general heading.
const txWander = (R, x0, y0, an, n, step, turn) => { const pts = [x0, y0]; let a = an, cx = x0, cy = y0; for (let k = 0; k < n; k++) { a += R.r(-turn, turn) + (an - a) * 0.25; cx += Math.cos(a) * step; cy += Math.sin(a) * step; pts.push(cx, cy); } return pts; };
// Soft clouds of colour scattered over the tile.
const txClouds = (x, w, h, R, n, cols, r0, r1, a0, a1, stretch) => { for (let i = 0; i < n; i++) { const cx = R.r(0, w), cy = R.r(0, h), r = R.r(r0, r1), col = cols[i % cols.length], al = R.r(a0, a1), sx = stretch ? R.r(1, stretch) : 1, rot = R.r(0, Math.PI); txRep(x, w, h, () => { x.translate(cx, cy); x.rotate(rot); x.scale(sx, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, rgba(col, al)); g.addColorStop(0.5, rgba(col, al * 0.7)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2); }); } };
// Distance between two points on a tile that wraps round.
const txWrapDist = (ax, ay, bx, by, w, h) => { let dx = Math.abs(ax - bx), dy = Math.abs(ay - by); if (dx > w / 2) dx = w - dx; if (dy > h / 2) dy = h - dy; return Math.sqrt(dx * dx + dy * dy); };
// Blend two [r, g, b] colours.
const txMix3 = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
// Cell textures (cracked plates, giraffe hide, leaded glass, light on water).
// For every pixel find the nearest and second nearest of a scattered grid of
// points; the grid wraps at the edges so the tile repeats cleanly. shade gets
// (distance to the middle of the cell, distance to the edge of the cell, a
// random number for the cell, the cell number) and returns [r, g, b, a].
// This runs once when the tile is built, never per frame.
function cellTile(x, w, h, R, nx, ny, jit, shade) {
  const pts = [], cw = w / nx, ch = h / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) pts.push([(i + 0.5 + R.r(-jit, jit)) * cw, (j + 0.5 + R.r(-jit, jit)) * ch, R.f()]);
  const res = x.getTransform().a || 1, W = Math.round(w * res), H = Math.round(h * res), img = x.createImageData(W, H), d = img.data;
  for (let qy = 0; qy < H; qy++) for (let qx = 0; qx < W; qx++) {
    const px = (qx + 0.5) / res, py = (qy + 0.5) / res, gi = Math.floor(px / cw), gj = Math.floor(py / ch); let d1 = 1e18, d2 = 1e18, id = 0;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      const ii = (gi + a + nx * 2) % nx, jj = (gj + b + ny * 2) % ny, q = pts[jj * nx + ii];
      const dx = px - (q[0] + (gi + a - ii) * cw), dy = py - (q[1] + (gj + b - jj) * ch), dd = dx * dx + dy * dy;
      if (dd < d1) { d2 = d1; d1 = dd; id = jj * nx + ii; } else if (dd < d2) d2 = dd;
    }
    d1 = Math.sqrt(d1); const c = shade(d1, (Math.sqrt(d2) - d1) / 2, pts[id][2], id), o = (qy * W + qx) * 4;
    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = c[3] === undefined ? 255 : c[3];
  }
  x.putImageData(img, 0, 0);
}
// Card suits and a paisley drop, used by the patterns below.
const txSuit = (x, kind, cx, cy, s) => {
  x.beginPath();
  if (kind === 0) { x.moveTo(cx, cy - s); x.bezierCurveTo(cx + s * 1.5, cy - s * 0.1, cx + s * 0.8, cy + s * 0.95, cx, cy + s * 0.3); x.bezierCurveTo(cx - s * 0.8, cy + s * 0.95, cx - s * 1.5, cy - s * 0.1, cx, cy - s); x.moveTo(cx, cy + s * 0.1); x.lineTo(cx + s * 0.42, cy + s); x.lineTo(cx - s * 0.42, cy + s); x.closePath(); }
  else if (kind === 1) { x.moveTo(cx, cy + s); x.bezierCurveTo(cx - s * 1.5, cy + s * 0.1, cx - s * 0.8, cy - s * 0.95, cx, cy - s * 0.3); x.bezierCurveTo(cx + s * 0.8, cy - s * 0.95, cx + s * 1.5, cy + s * 0.1, cx, cy + s); }
  else if (kind === 2) { x.moveTo(cx, cy - s); x.lineTo(cx + s * 0.75, cy); x.lineTo(cx, cy + s); x.lineTo(cx - s * 0.75, cy); x.closePath(); }
  else { x.arc(cx, cy - s * 0.45, s * 0.45, 0, TAU); x.moveTo(cx - s * 0.05, cy + s * 0.15); x.arc(cx - s * 0.5, cy + s * 0.15, s * 0.45, 0, TAU); x.moveTo(cx + s * 0.95, cy + s * 0.15); x.arc(cx + s * 0.5, cy + s * 0.15, s * 0.45, 0, TAU); x.moveTo(cx, cy); x.lineTo(cx + s * 0.4, cy + s); x.lineTo(cx - s * 0.4, cy + s); x.closePath(); }
  x.fill();
};
const txDrop = (L, W, k) => { // outline of a paisley drop: round at the bottom, tapering to a hooked tip
  const l = [], r = [];
  for (let i = 0; i <= 10; i++) { const u = i / 10, sx = W * 1.5 * u * u, sy = -L * u, tx = W * 3 * u, ty = -L, tl = Math.sqrt(tx * tx + ty * ty), hw = W * Math.pow(1 - u, 0.75) * k; l.push(sx + (ty / tl) * hw, sy - (tx / tl) * hw); r.unshift(sx - (ty / tl) * hw, sy + (tx / tl) * hw); }
  const out = l.concat(r); for (let i = 1; i < 6; i++) { const an = Math.PI * (i / 6); out.push(Math.cos(an) * W * k, Math.sin(an) * W * k); }
  return out;
};

// Every kind of texture: [tile width, tile height, how to draw it, options].
// The draw function gets (context, width, height, random numbers, the paint, res).
// options.res draws the tile at that many pixels per texture pixel (the context is already scaled,
// so vector drawing needs no change; code that writes pixels directly must use width * res). Default 3.
const PAT_KINDS = {
  // ---- the original set (kept exactly as it was) ----
  wood: [160, 48, (x, w, h, R, p) => { x.fillStyle = p.a; x.fillRect(0, 0, w, h); x.strokeStyle = p.b; for (let i = 0; i < 16; i++) { x.globalAlpha = R.r(0.25, 0.8); x.lineWidth = R.r(0.6, 2.2); const y = R.r(0, h); x.beginPath(); x.moveTo(-5, y); x.bezierCurveTo(w * 0.3, y + R.r(-5, 5), w * 0.6, y + R.r(-5, 5), w + 5, y); x.stroke(); } x.globalAlpha = 0.5; x.fillStyle = p.b; for (let i = 0; i < 3; i++) { x.beginPath(); x.ellipse(R.r(0, w), R.r(0, h), R.r(5, 12), R.r(1.5, 3), 0, 0, TAU); x.fill(); } }],
  laminate: [80, 48, (x, w, h, R, p) => { for (let y = 0; y < h; y += 4) { x.fillStyle = (y / 4) % 2 ? p.a : p.b; x.fillRect(0, y, w, 4); } x.strokeStyle = 'rgba(0,0,0,0.2)'; for (let i = 0; i < 9; i++) { const y = R.r(0, h); x.beginPath(); x.moveTo(0, y); x.lineTo(w, y + R.r(-2, 2)); x.stroke(); } }],
  digital: [96, 96, (x, w, h, R, p) => { x.fillStyle = p.cols[0]; x.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) { x.fillStyle = p.cols[R.i(1, p.cols.length - 1)]; const s = 6; x.fillRect(R.i(0, w / s) * s, R.i(0, h / s) * s, s * R.i(1, 3), s * R.i(1, 2)); } }],
  carbon: [16, 16, (x, w, h, R, p) => { x.fillStyle = p.b; x.fillRect(0, 0, 16, 16); x.fillStyle = p.a; x.fillRect(0, 0, 8, 8); x.fillRect(8, 8, 8, 8); x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(0, 0, 8, 3); x.fillRect(8, 8, 8, 3); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, 6, 8, 2); x.fillRect(8, 14, 8, 2); }],
  hex: [42, 48, (x, w, h, R, p) => { x.fillStyle = p.b; x.fillRect(0, 0, w, h); x.strokeStyle = p.a; x.lineWidth = 2.2; const hx = (cx, cy) => { x.beginPath(); for (let k = 0; k < 6; k++) { const an = (k / 6) * TAU + Math.PI / 6; x.lineTo(cx + Math.cos(an) * 13, cy + Math.sin(an) * 13); } x.closePath(); x.stroke(); }; hx(0, 0); hx(w, 0); hx(0, h); hx(w, h); hx(w / 2, h / 2); }],
  stripes: [40, 40, (x, w, h, R, p) => { x.fillStyle = p.a; x.fillRect(0, 0, 40, 40); x.fillStyle = p.b; x.beginPath(); x.moveTo(0, 40); x.lineTo(20, 40); x.lineTo(40, 20); x.lineTo(40, 0); x.closePath(); x.fill(); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 20); x.lineTo(20, 0); x.closePath(); x.fill(); }],
  plaid: [48, 48, (x, w, h, R, p) => { x.fillStyle = p.a; x.fillRect(0, 0, 48, 48); x.fillStyle = p.b; x.globalAlpha = 0.55; x.fillRect(0, 0, 24, 48); x.fillRect(0, 0, 48, 24); x.globalAlpha = 0.35; x.fillStyle = '#fff'; x.fillRect(34, 0, 3, 48); x.fillRect(0, 34, 48, 3); }],
  circuit: [96, 96, (x, w, h, R, p) => { x.fillStyle = p.a; x.fillRect(0, 0, w, h); x.strokeStyle = p.b; x.fillStyle = p.b; x.lineWidth = 1.4; for (let i = 0; i < 16; i++) { let cx = R.i(0, 11) * 8 + 4, cy = R.i(0, 11) * 8 + 4; x.beginPath(); x.moveTo(cx, cy); for (let k = 0; k < 3; k++) { if (R.chance(0.5)) cx += R.pick([-16, 16, 24]); else cy += R.pick([-16, 16, 24]); x.lineTo(cx, cy); } x.stroke(); x.beginPath(); x.arc(cx, cy, 2.2, 0, TAU); x.fill(); } }],
  galaxy: [128, 96, (x, w, h, R) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0b0820'); g.addColorStop(0.5, '#2a1650'); g.addColorStop(1, '#0b0820'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { const gg = x.createRadialGradient(R.r(0, w), R.r(0, h), 0, R.r(0, w), R.r(0, h), 40); gg.addColorStop(0, R.pick(['rgba(180,80,220,0.35)', 'rgba(60,140,255,0.3)', 'rgba(255,120,160,0.25)'])); gg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gg; x.fillRect(0, 0, w, h); } x.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { x.globalAlpha = R.r(0.3, 1); x.fillRect(R.r(0, w), R.r(0, h), R.r(0.5, 1.6), R.r(0.5, 1.6)); } }],
  filigree: [64, 64, (x, w, h, R, p) => { x.fillStyle = p.a; x.fillRect(0, 0, w, h); x.strokeStyle = p.b; x.lineWidth = 1.3; x.globalAlpha = 0.8; for (const q of [[16, 16, 1], [48, 48, 1], [48, 16, -1], [16, 48, -1]]) { x.beginPath(); for (let a = 0; a < TAU * 1.6; a += 0.2) { const r = 1.5 + a * 1.7; x.lineTo(q[0] + Math.cos(a * q[2]) * r, q[1] + Math.sin(a * q[2]) * r); } x.stroke(); } }],
  grid: [40, 40, (x, w, h, R, p) => { x.fillStyle = p.a; x.fillRect(0, 0, 40, 40); x.strokeStyle = p.b; x.globalAlpha = 0.5; x.lineWidth = 0.7; for (let i = 0; i <= 40; i += 10) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 40); x.moveTo(0, i); x.lineTo(40, i); x.stroke(); } x.globalAlpha = 0.9; x.lineWidth = 1.2; x.strokeRect(0, 0, 40, 40); }],

  // ---- finishes (common and uncommon) ----
  // Worn finish: bare metal showing through as scuffs, scratches and rubbed patches.
  worn: [128, 64, (x, w, h, R, p) => {
    txBg(x, w, h, p.a); txClouds(x, w, h, R, 6, [p.b], 7, 15, 0.1, 0.24, 2.4);
    x.lineCap = 'round';
    for (let i = 0; i < 46; i++) { const cx = R.r(0, w), cy = R.r(0, h), l = R.r(3, 20), an = R.r(-0.3, 0.3) + (R.chance(0.12) ? 1.1 : 0), lw = R.r(0.6, 1.4), al = R.r(0.3, 0.9); txRep(x, w, h, () => { x.globalAlpha = al; x.strokeStyle = p.b; x.lineWidth = lw; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(an) * l, cy + Math.sin(an) * l); x.stroke(); }); }
    for (let i = 0; i < 30; i++) { const cx = R.r(0, w), cy = R.r(0, h), r = R.r(0.6, 1.3); txRep(x, w, h, () => { x.fillStyle = 'rgba(0,0,0,0.4)'; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); }); }
  }],
  // Brushed metal: fine lines along the grain. a is the base, b the dark lines, c the light ones.
  brushed: [128, 32, (x, w, h, R, p) => {
    txBg(x, w, h, p.a);
    for (let y = 0; y < h; y += 0.35) { x.globalAlpha = R.r(0.04, 0.42); x.fillStyle = R.chance(0.5) ? p.b : (p.c || '#ffffff'); x.fillRect(0, y, w, 0.36); }
    for (let i = 0; i < 150; i++) { const cx = R.r(0, w), y = R.r(0, h), l = R.r(8, 60), al = R.r(0.1, 0.42), c = R.chance(0.5) ? p.b : (p.c || '#ffffff'); txRep(x, w, h, () => { x.globalAlpha = al; x.fillStyle = c; x.fillRect(cx, y, l, R.r(0.2, 0.5)); }); }
  }],
  // Parkerised: a flat grainy coat.
  parker: [64, 64, (x, w, h, R, p) => { txBg(x, w, h, p.a); for (let i = 0; i < 620; i++) { x.globalAlpha = R.r(0.2, 0.7); x.fillStyle = R.chance(0.55) ? p.b : (p.c || p.a); x.fillRect(R.i(0, w - 1), R.i(0, h - 1), R.chance(0.25) ? 2 : 1, 1); } }],
  // Stippling: rows of small raised bumps for grip.
  stipple: [16, 16, (x, w, h, R, p) => { txBg(x, w, h, p.a); for (const q of [[4, 4], [12, 12]]) { x.fillStyle = p.b; x.beginPath(); x.arc(q[0], q[1], 2.5, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,0.2)'; x.beginPath(); x.arc(q[0] - 0.7, q[1] - 0.8, 1.1, 0, TAU); x.fill(); } }],
  // Speckle: flecks of paint flicked over a plain coat.
  speckle: [96, 96, (x, w, h, R, p) => { txBg(x, w, h, p.a); for (let i = 0; i < 150; i++) { const cx = R.r(0, w), cy = R.r(0, h), r = R.chance(0.16) ? R.r(1.8, 3) : R.r(0.7, 1.5), c = R.pick(p.cols), al = R.r(0.6, 1), rot = R.r(0, 3); txRep(x, w, h, () => { x.globalAlpha = al; x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, r, r * 0.75, rot, 0, TAU); x.fill(); }); } }],
  // Flame maple: pale wood with soft bands running across the grain.
  maple: [96, 48, (x, w, h, R, p) => {
    txBg(x, w, h, p.a);
    for (let i = 0; i < 12; i++) { const bx = (i / 12) * w + R.r(-2.5, 2.5), k1 = R.r(-6, 6), k2 = R.r(-6, 6), lw = R.r(2, 4.6), al = R.r(0.28, 0.6), lite = i % 3 === 1; txRep(x, w, h, () => { x.globalAlpha = lite ? al * 0.8 : al; x.strokeStyle = lite ? p.c : p.b; x.lineWidth = lw; x.beginPath(); x.moveTo(bx, -1); x.bezierCurveTo(bx + k1, h * 0.33, bx + k2, h * 0.66, bx, h + 1); x.stroke(); }); }
    for (let i = 0; i < 14; i++) { const y = R.r(0, h), k1 = R.r(-3, 3), k2 = R.r(-3, 3), al = R.r(0.15, 0.4); txRep(x, w, h, () => { x.globalAlpha = al; x.strokeStyle = p.b; x.lineWidth = 0.7; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * 0.3, y + k1, w * 0.7, y + k2, w, y); x.stroke(); }); }
  }],
  // Plywood laminate in several colours with wavy glue lines.
  ply: [96, 48, (x, w, h, R, p) => {
    const n = 12, bh = h / n, ph = [], am = [];
    for (let k = 0; k < n; k++) { ph.push(R.r(0, TAU)); am.push(R.r(0.5, 1.9)); }
    const edge = (k, xx) => { const kk = ((k % n) + n) % n; return k * bh + Math.sin((xx / w) * TAU * (1 + (kk % 2)) + ph[kk]) * am[kk]; };
    txBg(x, w, h, p.cols[0]);
    for (let k = -1; k <= n; k++) { x.fillStyle = p.cols[(((k % n) + n) % n) % p.cols.length]; x.beginPath(); for (let xx = 0; xx <= w; xx += 4) x.lineTo(xx, edge(k, xx) - 0.3); for (let xx = w; xx >= 0; xx -= 4) x.lineTo(xx, edge(k + 1, xx) + 0.3); x.closePath(); x.fill(); }
    for (let i = 0; i < 20; i++) { const cx = R.r(0, w), y = R.r(0, h), l = R.r(10, 40), al = R.r(0.1, 0.3); txRep(x, w, h, () => { x.globalAlpha = al; x.fillStyle = '#000'; x.fillRect(cx, y, l, 0.7); }); }
  }],
  // Burl: swirling grain full of small eyes.
  burl: [96, 96, (x, w, h, R, p) => {
    txBg(x, w, h, p.a); txClouds(x, w, h, R, 10, [p.b], 9, 20, 0.2, 0.5, 1.8);
    x.strokeStyle = p.b; x.fillStyle = p.b; x.lineCap = 'round';
    for (let i = 0; i < 30; i++) { const cx = R.r(0, w), cy = R.r(0, h), l = R.r(12, 30), an = R.r(-0.6, 0.6), k = R.r(-9, 9), lw = R.r(0.7, 1.6), al = R.r(0.3, 0.65), ca = Math.cos(an), sa = Math.sin(an); txRep(x, w, h, () => { x.globalAlpha = al; x.lineWidth = lw; x.beginPath(); x.moveTo(cx, cy); x.quadraticCurveTo(cx + ca * l / 2 - sa * k, cy + sa * l / 2 + ca * k, cx + ca * l, cy + sa * l); x.stroke(); }); }
    for (let i = 0; i < 17; i++) { const cx = R.r(0, w), cy = R.r(0, h), r = R.r(2.4, 5.5), rot = R.r(0, Math.PI), sq = R.r(0.55, 0.9), al = R.r(0.5, 0.9); txRep(x, w, h, () => { for (let q = 0; q < 3; q++) { x.globalAlpha = al * (1 - q * 0.25); x.lineWidth = 1.2 - q * 0.2; x.beginPath(); x.ellipse(cx, cy, r * (1 + q * 0.6), r * sq * (1 + q * 0.6), rot, 0, TAU); x.stroke(); } x.globalAlpha = al; x.beginPath(); x.ellipse(cx, cy, r * 0.4, r * 0.32, rot, 0, TAU); x.fill(); }); }
  }],

  // ---- camouflage ----
  // Brushstroke: dry swipes of a wide brush over a plain base.
  brush: [128, 96, (x, w, h, R, p) => {
    txBg(x, w, h, p.cols[0]); x.lineCap = 'round';
    for (let i = 0; i < 22; i++) { const c = p.cols[1 + (i % (p.cols.length - 1))], cx = R.r(0, w), cy = R.r(0, h), an = R.r(-0.5, 0.1), l = R.r(22, 44), n = R.i(4, 7), st = []; for (let q = 0; q < n; q++) st.push([R.r(-5, 5), R.r(-7, 7), R.r(-3, 3), R.r(1.8, 3.2)]);
      txRep(x, w, h, () => { x.translate(cx, cy); x.rotate(an); x.strokeStyle = c; for (let q = 0; q < n; q++) { x.lineWidth = st[q][3]; const yy = (q - n / 2) * 2.4; x.beginPath(); x.moveTo(-l / 2 + st[q][0], yy); x.quadraticCurveTo(0, yy + st[q][2], l / 2 + st[q][1], yy + st[q][2] * 0.3); x.stroke(); } }); }
  }],
  // Spots: rounded blobs with smaller spots dropped on and around them.
  spots: [96, 96, (x, w, h, R, p) => {
    txBg(x, w, h, p.cols[0]);
    for (let i = 0; i < 18; i++) { const c = p.cols[1 + (i % 2)], pts = txBlob(R, ((i * 0.618) % 1) * w + R.r(-5, 5), ((i * 0.382 + 0.1) % 1) * h + R.r(-5, 5), R.r(7, 12), R.r(5, 9), 8, 0.22, R.r(0, 3)); txRep(x, w, h, () => { x.fillStyle = c; txRound(x, pts); x.fill(); }); }
    for (let i = 0; i < 26; i++) { const c = p.cols[i % 3 === 0 ? 3 : 1 + (i % 2)], cx = R.r(0, w), cy = R.r(0, h), r = R.r(1.8, 3.6); txRep(x, w, h, () => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); }); }
  }],
  // Rattle can: spray paint through a net, soft stripes with the net left behind in the base colour.
  rattle: [96, 96, (x, w, h, R, p) => {
    txBg(x, w, h, p.a);
    for (let i = 0; i < 10; i++) { const c = p.cols[i % p.cols.length], cx = R.r(0, w), cy = R.r(0, h), r = R.r(9, 17), rot = R.r(-1, -0.3), al = R.r(0.8, 1); txRep(x, w, h, () => { x.translate(cx, cy); x.rotate(rot); x.scale(2.6, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, rgba(c, al)); g.addColorStop(0.6, rgba(c, al)); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2); }); }
    x.strokeStyle = rgba(p.a, 0.7); x.lineWidth = 1.3; x.beginPath(); for (let k = -96; k <= 96; k += 12) { x.moveTo(k, 0); x.lineTo(k + 96, 96); x.moveTo(k + 96, 0); x.lineTo(k, 96); } x.stroke();
  }],
  // Mixed terrain: soft fades between the main tones with stretched hard-edged blobs on top.
  terrain: [128, 96, (x, w, h, R, p) => {
    const c = p.cols; txBg(x, w, h, c[0]); txClouds(x, w, h, R, 10, [c[1], c[2]], 14, 28, 0.6, 0.95, 2.2);
    for (let i = 0; i < 34; i++) { const col = c[3 + (i % (c.length - 3))], big = i < 13, pts = txBlob(R, R.r(0, w), R.r(0, h), big ? R.r(8, 16) : R.r(3, 6), big ? R.r(3, 6) : R.r(1.5, 3), 9, 0.32, R.r(-0.4, 0.4)); txRep(x, w, h, () => { x.fillStyle = col; txRound(x, pts); x.fill(); }); }
  }],
  // Scales: a soft two-tone fade under a net of reptile scales.
  scales: [96, 72, (x, w, h, R, p) => {
    const c = p.cols; txBg(x, w, h, c[0]); txClouds(x, w, h, R, 11, [c[1], c[2]], 12, 24, 0.6, 0.95, 1.8);
    const rnd = []; for (let i = 0; i < 64; i++) rnd.push(R.f());
    for (let j = -1; j <= 8; j++) for (let i = -1; i <= 8; i++) { const cx = i * 12 + (j & 1 ? 6 : 0), cy = j * 9, v = rnd[((j + 8) % 8) * 8 + ((i + 8) % 8)];
      x.beginPath(); x.moveTo(cx, cy - 6); x.lineTo(cx + 6, cy - 3); x.lineTo(cx + 6, cy + 3); x.lineTo(cx, cy + 6); x.lineTo(cx - 6, cy + 3); x.lineTo(cx - 6, cy - 3); x.closePath();
      if (v < 0.22) { x.fillStyle = rgba(c[2], 0.55); x.fill(); } else if (v > 0.84) { x.fillStyle = rgba(c[1], 0.4); x.fill(); }
      x.strokeStyle = p.line || '#000'; x.globalAlpha = 0.7; x.lineWidth = 1.1; x.stroke();
      x.strokeStyle = '#fff'; x.globalAlpha = 0.16; x.lineWidth = 0.8; x.beginPath(); x.moveTo(cx - 5, cy - 2); x.lineTo(cx, cy - 4.6); x.lineTo(cx + 5, cy - 2); x.stroke(); x.globalAlpha = 1; }
  }],
  // Splinter: long sharp shards.
  splinter: [128, 96, (x, w, h, R, p) => {
    const c = p.cols; txBg(x, w, h, c[0]);
    for (let i = 0; i < 28; i++) { const col = c[1 + (i % (c.length - 1))], cx = R.r(0, w), cy = R.r(0, h), an = R.r(-0.5, 0.5) + (R.chance(0.3) ? R.r(0.6, 1.2) : 0), l = R.r(14, 34), wd = R.r(4, 11), k = R.r(-0.6, 0.6), ca = Math.cos(an), sa = Math.sin(an);
      const pts = [cx - ca * l, cy - sa * l, cx + ca * l * k - sa * wd, cy + sa * l * k + ca * wd, cx + ca * l, cy + sa * l]; if (R.chance(0.5)) pts.push(cx - ca * l * k * 0.5 + sa * wd * 0.6, cy - sa * l * k * 0.5 - ca * wd * 0.6);
      txRep(x, w, h, () => { x.fillStyle = col; txSharp(x, pts); x.fill(); }); }
  }],
  // Fleck: clusters of dots in several colours.
  fleck: [96, 96, (x, w, h, R, p) => {
    const c = p.cols; txBg(x, w, h, c[0]);
    for (let L = 1; L < c.length; L++) for (let i = 0; i < 9; i++) { const cx = R.r(0, w), cy = R.r(0, h), n = R.i(9, 17), sp = R.r(4, 8), dots = []; for (let q = 0; q < n; q++) dots.push([cx + R.gauss() * sp * 1.3, cy + R.gauss() * sp * 0.8, R.r(1.5, 3.3)]);
      txRep(x, w, h, () => { x.fillStyle = c[L]; dots.forEach((d) => { x.beginPath(); x.arc(d[0], d[1], d[2], 0, TAU); x.fill(); }); }); }
  }],
  // Dazzle: bold stripes at clashing angles, as painted on old warships.
  dazzle: [128, 96, (x, w, h, R, p) => {
    const c = p.cols; txBg(x, w, h, c[2]);
    for (let i = 0; i < 17; i++) { const cx = R.r(0, w), cy = R.r(0, h), pts = txBlob(R, 0, 0, R.r(16, 30), R.r(12, 22), R.i(3, 5), 0.25, R.r(0, TAU)), an = R.r(0, Math.PI), sw = R.r(4.5, 8), solid = i % 5 === 4;
      txRep(x, w, h, () => { x.translate(cx, cy); txSharp(x, pts); if (solid) { x.fillStyle = c[3]; x.fill(); return; } x.fillStyle = c[0]; x.fill(); x.clip(); x.rotate(an); x.fillStyle = c[1]; for (let s = -44; s < 44; s += sw * 2) x.fillRect(s, -44, sw, 88); }); }
  }],

  // ---- animals ----
  // Diamondback: a row of dark diamonds with pale borders under a fine net of scales.
  snake: [64, 48, (x, w, h, R, p) => {
    txBg(x, w, h, p.a);
    const dia = (cx, cy, rx, ry, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(cx - rx, cy); x.lineTo(cx, cy - ry); x.lineTo(cx + rx, cy); x.lineTo(cx, cy + ry); x.closePath(); x.fill(); };
    txRep(x, w, h, () => { dia(32, 24, 26, 19.5, p.c); dia(32, 24, 22.5, 16.5, p.b); dia(32, 24, 12, 8.5, mix(p.a, p.b, 0.3)); dia(32, 24, 4, 2.8, p.b); dia(0, 0, 8, 5.5, p.b); dia(0, 24, 5, 3.5, p.b); });
    for (const q of [['rgba(0,0,0,0.42)', 0], ['rgba(255,255,255,0.14)', 1]]) { x.strokeStyle = q[0]; x.lineWidth = 0.8; x.beginPath(); for (let k = -48; k <= 96; k += 6) { x.moveTo(0, k + q[1]); x.lineTo(64, k + 48 + q[1]); x.moveTo(0, k + q[1]); x.lineTo(64, k - 48 + q[1]); } x.stroke(); }
  }],
  // Leopard: broken dark rings round a darker centre, with small solid spots between.
  leopard: [96, 96, (x, w, h, R, p) => {
    txBg(x, w, h, p.a); txClouds(x, w, h, R, 8, [p.c], 12, 22, 0.25, 0.5, 1.6);
    const ros = []; for (let t = 0; ros.length < 17 && t < 700; t++) { const cx = R.r(0, w), cy = R.r(0, h), r = R.r(4.6, 7.4); if (ros.every((q) => txWrapDist(q[0], q[1], cx, cy, w, h) > q[2] + r + 3.5)) ros.push([cx, cy, r]); }
    x.lineCap = 'round';
    ros.forEach((q) => { const segs = [], n = R.i(2, 4), sq = R.r(0.72, 1), rot = R.r(0, Math.PI); let a0 = R.r(0, TAU); for (let k = 0; k < n; k++) { const len = (TAU / n) * R.r(0.5, 0.72); segs.push([a0, a0 + len, R.r(1.9, 3)]); a0 += TAU / n; }
      txRep(x, w, h, () => { x.translate(q[0], q[1]); x.rotate(rot); x.scale(1, sq); x.fillStyle = p.c; x.beginPath(); x.arc(0, 0, q[2] * 0.85, 0, TAU); x.fill(); x.strokeStyle = p.b; segs.forEach((s) => { x.lineWidth = s[2]; x.beginPath(); x.arc(0, 0, q[2], s[0], s[1]); x.stroke(); }); }); });
    for (let i = 0, t = 0; i < 16 && t < 500; t++) { const cx = R.r(0, w), cy = R.r(0, h), r = R.r(1.2, 2.2); if (!ros.every((q) => txWrapDist(q[0], q[1], cx, cy, w, h) > q[2] + r + 2.5)) continue; i++; txRep(x, w, h, () => { x.fillStyle = p.b; x.beginPath(); x.ellipse(cx, cy, r * 1.3, r, i, 0, TAU); x.fill(); }); }
  }],
  // Giraffe: big uneven patches with pale lines between them.
  giraffe: [120, 96, (x, w, h, R, p) => {
    const A = rgbOf(p.a), B = rgbOf(p.b), D = txMix3(A, [0, 0, 0], 0.35);
    cellTile(x, w, h, R, 5, 4, 0.36, (dm, de, v) => { if (de < 1.5) return B; const c = txMix3(txMix3(A, D, v * 0.7), B, 0.12 * clamp(1 - (de - 1.5) / 4, 0, 1)); return de < 2.4 ? txMix3(B, c, (de - 1.5) / 0.9) : c; });
  }],
  // Koi pond: wave scales with fish swimming over them.
  koi: [96, 72, (x, w, h, R, p) => {
    txBg(x, w, h, p.a);
    for (let j = -3; j <= 14; j++) for (let i = -1; i <= 4; i++) { const cx = i * 24 + (j & 1 ? 12 : 0), cy = j * 6 + 6; x.fillStyle = p.a; x.beginPath(); x.arc(cx, cy, 12, 0, TAU); x.fill(); x.strokeStyle = p.b; for (const q of [[11.3, 1.3, 0.85], [7.8, 0.9, 0.5], [4.4, 0.9, 0.35]]) { x.globalAlpha = q[2]; x.lineWidth = q[1]; x.beginPath(); x.arc(cx, cy, q[0], 0, TAU); x.stroke(); } x.globalAlpha = 1; }
    for (let i = 0; i < 3; i++) { const cx = [18, 66, 50][i] + R.r(-4, 4), cy = [16, 30, 60][i] + R.r(-3, 3), an = R.r(-0.5, 0.5) + (i === 1 ? Math.PI : 0), s = R.r(1.3, 1.55);
      txRep(x, w, h, () => { x.translate(cx, cy); x.rotate(an); x.scale(s, s); x.fillStyle = p.d; x.strokeStyle = 'rgba(0,0,0,0.4)'; x.lineWidth = 0.6;
        x.beginPath(); x.moveTo(-9, 0); x.quadraticCurveTo(-15, -6, -20, -5.5); x.quadraticCurveTo(-15.5, 0, -20, 5.5); x.quadraticCurveTo(-15, 6, -9, 0); x.fill(); x.stroke();
        x.beginPath(); x.ellipse(1, -4.4, 3.6, 1.7, -0.5, 0, TAU); x.fill(); x.beginPath(); x.ellipse(1, 4.4, 3.6, 1.7, 0.5, 0, TAU); x.fill();
        x.beginPath(); x.moveTo(-10, 0); x.bezierCurveTo(-4, -5.6, 6, -5.2, 11.5, 0); x.bezierCurveTo(6, 5.2, -4, 5.6, -10, 0); x.fill(); x.stroke();
        x.save(); x.clip(); x.fillStyle = p.c; x.beginPath(); x.arc(5.5, -1.5, 4.2, 0, TAU); x.arc(-3.5, 2.2, 3.6, 0, TAU); x.arc(-8.5, -1, 2.2, 0, TAU); x.fill(); x.restore();
        x.fillStyle = '#111'; x.beginPath(); x.arc(9, -1.7, 0.8, 0, TAU); x.fill(); }); }
  }],

  // ---- cloth, cards and walls ----
  // Houndstooth: worked out the way the cloth is woven (four dark, four light threads, each over two and under two).
  hound: [24, 24, (x, w, h, R, p) => { txBg(x, w, h, p.a); x.fillStyle = p.b; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (((i + j) % 4) < 2 ? i < 4 : j < 4) x.fillRect(i * 3, j * 3, 3, 3); }],
  // Bandana: paisley drops with dotted edges, small flowers between them.
  paisley: [128, 96, (x, w, h, R, p) => {
    txBg(x, w, h, p.a);
    const drops = []; for (let t = 0; drops.length < 7 && t < 3000; t++) { const cx = R.r(0, w), cy = R.r(0, h); if (drops.every((q) => txWrapDist(q[0], q[1], cx, cy, w, h) > 33)) drops.push([cx, cy, R.r(0, TAU), R.chance(0.5) ? 1 : -1]); }
    const o1 = txDrop(21, 7.6, 1), o2 = txDrop(21, 7.6, 0.66), o3 = txDrop(21, 7.6, 0.34), o0 = txDrop(21, 7.6, 1.4);
    drops.forEach((q) => txRep(x, w, h, () => { x.translate(q[0], q[1]); x.rotate(q[2]); x.scale(q[3], 1); x.translate(-3, 6);
      x.fillStyle = p.b; for (let k = 0; k < o0.length; k += 2) { x.beginPath(); x.arc(o0[k], o0[k + 1] - 1.4, 1.2, 0, TAU); x.fill(); }
      txRound(x, o1); x.fill(); x.fillStyle = p.a; txRound(x, o2); x.fill(); x.fillStyle = p.c; txRound(x, o3); x.fill(); x.fillStyle = p.b; x.beginPath(); x.arc(0, 0.5, 1.4, 0, TAU); x.fill(); }));
    const fl = []; for (let i = 0, t = 0; i < 16 && t < 2000; t++) { const cx = R.r(0, w), cy = R.r(0, h); if (!drops.every((q) => txWrapDist(q[0], q[1], cx, cy, w, h) > 20) || !fl.every((q) => txWrapDist(q[0], q[1], cx, cy, w, h) > 9)) continue; fl.push([cx, cy]); i++; const rot = R.r(0, 1.5), blk = i % 3 === 0;
      txRep(x, w, h, () => { x.fillStyle = blk ? p.c : p.b; for (let k = 0; k < 4; k++) { const an = rot + k * Math.PI / 2; x.beginPath(); x.arc(cx + Math.cos(an) * 2.7, cy + Math.sin(an) * 2.7, 1.5, 0, TAU); x.fill(); } x.fillStyle = blk ? p.b : p.c; x.beginPath(); x.arc(cx, cy, 1, 0, TAU); x.fill(); }); }
  }],
  // Card suits on a card-white base.
  cards: [64, 64, (x, w, h, R, p) => {
    txBg(x, w, h, p.a);
    txRep(x, w, h, () => { x.fillStyle = p.c; txSuit(x, 0, 16, 16, 7.5); txSuit(x, 3, 32, 48, 7.5); x.fillStyle = p.b; txSuit(x, 1, 48, 16, 7.5); txSuit(x, 2, 0, 48, 7.5); });
    x.fillStyle = rgba(p.c, 0.35); for (const q of [[0, 16], [32, 16], [16, 48], [48, 48], [16, 32], [48, 32], [0, 0], [32, 0], [32, 32], [0, 32]]) txRep(x, w, h, () => { x.beginPath(); x.arc(q[0], q[1], 1.1, 0, TAU); x.fill(); });
  }],

  // ---- fine materials (epic) ----
  // Case hardening: mottled blues, purples and straw yellows from the heat treatment.
  casehard: [128, 96, (x, w, h, R, p) => {
    txBg(x, w, h, '#77808a');
    const C = p.cols || ['#2450b4', '#6a3aa6', '#cda44a', '#262b78', '#b56c3a', '#93a6ba', '#3a82c4', '#dcc67c'];
    txClouds(x, w, h, R, 38, C, 6, 16, 0.6, 1, 2.6);
    for (let i = 0; i < 26; i++) { const pts = txBlob(R, R.r(0, w), R.r(0, h), R.r(4, 13), R.r(2.5, 7), 8, 0.3, R.r(0, 3)), c = C[i % C.length], lw = R.r(0.7, 1.5), al = R.r(0.35, 0.7); txRep(x, w, h, () => { x.globalAlpha = al; x.strokeStyle = c; x.lineWidth = lw; txRound(x, pts); x.stroke(); }); }
  }],
  // Jade: cloudy green stone with fine veins.
  jade: [128, 96, (x, w, h, R, p) => {
    txBg(x, w, h, p.a); txClouds(x, w, h, R, 14, [p.b, p.c], 11, 28, 0.35, 0.75, 2.2); txClouds(x, w, h, R, 6, ['#ffffff'], 5, 12, 0.15, 0.35, 2.6);
    for (let i = 0; i < 12; i++) { const pts = txWander(R, R.r(0, w), R.r(0, h), R.r(0, TAU), R.i(5, 10), 6, 0.7), c = i % 3 ? p.b : p.c, al = R.r(0.3, 0.65), lw = R.r(0.6, 1.2); txRep(x, w, h, () => { x.globalAlpha = al; x.strokeStyle = c; x.lineWidth = lw; txLine(x, pts, true); x.stroke(); }); }
  }],
  // Copper going green: blooms of verdigris over brown copper.
  patina: [128, 96, (x, w, h, R, p) => {
    txBg(x, w, h, p.a);
    for (let y = 0; y < h; y++) { x.globalAlpha = R.r(0.03, 0.2); x.fillStyle = R.chance(0.5) ? '#3a1c0c' : '#f0b78a'; x.fillRect(0, y, w, 1); } x.globalAlpha = 1;
    txClouds(x, w, h, R, 7, ['#3a1e10'], 9, 20, 0.3, 0.55, 2);
    const lite = mix(p.b, '#ffffff', 0.5);
    for (let i = 0; i < 22; i++) { const cx = R.r(0, w), cy = R.r(0, h), rx = R.r(7, 17), ry = R.r(4, 10), rot = R.r(0, 3), pts = txBlob(R, cx, cy, rx, ry, 10, 0.35, rot), inner = txBlob(R, cx + R.r(-2, 2), cy + R.r(-1, 1), rx * 0.5, ry * 0.5, 8, 0.4, rot), dots = []; for (let q = 0; q < 30; q++) dots.push([cx + R.gauss() * rx * 0.3, cy + R.gauss() * ry * 0.3, R.r(0.6, 1.7)]);
      txRep(x, w, h, () => { x.fillStyle = p.b; x.globalAlpha = 0.92; txRound(x, pts); x.fill(); dots.forEach((d) => { x.beginPath(); x.arc(d[0], d[1], d[2], 0, TAU); x.fill(); }); x.globalAlpha = 0.6; x.fillStyle = lite; txRound(x, inner); x.fill(); }); }
  }],
  // Neon grid: glowing lines on the dark, a few cells lit.
  neongrid: [64, 64, (x, w, h, R, p) => {
    txBg(x, w, h, p.a);
    if (p.a !== 'none') for (let i = 0; i < 5; i++) { x.fillStyle = rgba(i % 2 ? p.b : (p.c || p.b), 0.22); x.fillRect(R.i(0, 3) * 16, R.i(0, 3) * 16, 16, 16); }
    const lines = (col, lw, al) => { x.strokeStyle = col; x.globalAlpha = al; x.lineWidth = lw; x.beginPath(); for (let k = 0; k <= 64; k += 16) { x.moveTo(k, 0); x.lineTo(k, 64); x.moveTo(0, k); x.lineTo(64, k); } x.stroke(); };
    lines(p.b, 5.5, 0.1); lines(p.b, 3, 0.25); lines(p.b, 1.3, 1); lines('#ffffff', 0.5, 0.6);
    x.globalAlpha = 1; x.fillStyle = p.c || '#ffffff'; for (let j = 0; j <= 64; j += 16) for (let i = 0; i <= 64; i += 16) { x.beginPath(); x.arc(i, j, 1.6, 0, TAU); x.fill(); }
  }],
  // Engraving: a running vine of scrolls and leaves, as cut into a fine action. Clear background by default so it can go over any metal.
  // Marble: pale clouds and wandering veins. c is an optional second vein colour.
  // Mother of pearl: soft pastel clouds with fine pale growth lines.
  pearl: [128, 96, (x, w, h, R) => {
    txBg(x, w, h, '#f4f0ea');
    txClouds(x, w, h, R, 34, ['#f3a9cc', '#93e6d6', '#c3aef6', '#f6e59a', '#98ccfb', '#ffffff'], 8, 20, 0.55, 0.95, 2.6);
    for (let i = 0; i < 16; i++) { const y0 = R.r(0, h), A = R.r(1.5, 5), n = R.i(1, 3), ph = R.r(0, TAU), dark = i % 4 === 0; txRep(x, w, h, () => { x.strokeStyle = dark ? 'rgba(110,100,160,0.3)' : 'rgba(255,255,255,0.65)'; x.lineWidth = 0.8; x.beginPath(); for (let xx = 0; xx <= w; xx += 4) x.lineTo(xx, y0 + Math.sin((xx / w) * TAU * n + ph) * A); x.stroke(); }); }
  }],
  // Cherry blossom: branches, five-petal flowers and loose petals. sparse: 1 gives loose petals only.
  sakura: [128, 96, (x, w, h, R, p) => {
    txBg(x, w, h, p.a);
    const pink = p.b || '#f7bcd3', deep = p.c || '#e0709a';
    if (!p.sparse) { x.lineCap = 'round'; for (let i = 0; i < 3; i++) { const pts = txWander(R, R.r(0, w), R.r(0, h), R.r(-0.4, 0.4) + (i % 2 ? Math.PI : 0), 10, 8, 0.5), twig = txWander(R, pts[8], pts[9], R.r(0.6, 1.3) * (i % 2 ? 1 : -1), 4, 6, 0.4); txRep(x, w, h, () => { x.strokeStyle = p.d || '#4a2c24'; x.lineWidth = 2.2; txLine(x, pts, true); x.stroke(); x.lineWidth = 1.3; txLine(x, twig, true); x.stroke(); }, 2); } }
    const placed = [];
    if (!p.sparse) for (let t = 0; placed.length < 11 && t < 600; t++) { const cx = R.r(0, w), cy = R.r(0, h), r = R.r(4.6, 7.2); if (!placed.every((q) => txWrapDist(q[0], q[1], cx, cy, w, h) > q[2] + r + 2)) continue; placed.push([cx, cy, r]); const rot = R.r(0, TAU);
      txRep(x, w, h, () => { x.fillStyle = pink; for (let k = 0; k < 5; k++) { const an = rot + (k / 5) * TAU; x.beginPath(); x.ellipse(cx + Math.cos(an) * r * 0.56, cy + Math.sin(an) * r * 0.56, r * 0.5, r * 0.36, an, 0, TAU); x.fill(); } x.fillStyle = deep; x.beginPath(); x.arc(cx, cy, r * 0.3, 0, TAU); x.fill(); x.fillStyle = '#ffe9a0'; x.beginPath(); x.arc(cx, cy, r * 0.13, 0, TAU); x.fill(); }); }
    for (let i = 0; i < (p.sparse ? 18 : 14); i++) { const cx = R.r(0, w), cy = R.r(0, h), rot = R.r(0, Math.PI), r = R.r(1.8, 2.8), c = i % 3 ? pink : deep; txRep(x, w, h, () => { x.fillStyle = c; x.globalAlpha = 0.95; x.beginPath(); x.ellipse(cx, cy, r, r * 0.55, rot, 0, TAU); x.fill(); }); }
  }],
  // Art deco fans: rows of scallops with rays.
  deco: [32, 32, (x, w, h, R, p) => {
    txBg(x, w, h, p.a); x.strokeStyle = p.b; x.lineCap = 'butt';
    for (let j = -1; j <= 2; j++) for (let i = -1; i <= 2; i++) { const cx = i * 32 + (j & 1 ? 16 : 0), cy = j * 16 + 16;
      x.lineWidth = 1.6; x.beginPath(); x.arc(cx, cy, 15.1, Math.PI, TAU); x.stroke();
      x.lineWidth = 0.9; x.beginPath(); x.arc(cx, cy, 10.4, Math.PI, TAU); x.stroke(); x.beginPath(); x.arc(cx, cy, 5.4, Math.PI, TAU); x.stroke();
      x.beginPath(); for (let k = 1; k <= 5; k++) { const an = Math.PI + k * (Math.PI / 6); x.moveTo(cx + Math.cos(an) * 5.4, cy + Math.sin(an) * 5.4); x.lineTo(cx + Math.cos(an) * 14.6, cy + Math.sin(an) * 14.6); } x.stroke(); }
  }],
  // Stained glass: jewel-coloured panes held in dark lead.
  stained: [96, 96, (x, w, h, R, p) => {
    const C = p.cols.map(rgbOf), lead = [14, 14, 17];
    cellTile(x, w, h, R, 5, 5, 0.4, (dm, de, v, id) => { if (de < 1.1) return lead; const c0 = C[(id * 4 + Math.floor(v * 2)) % C.length], lit = clamp(1 - dm / 13, 0, 1), c = txMix3(txMix3(c0, [0, 0, 0], 0.3), txMix3(c0, [255, 255, 255], 0.35), lit); return de < 1.9 ? txMix3(lead, c, (de - 1.1) / 0.8) : c; });
  }],

  // ---- tiles for the moving paints (legendary) ----
  // Lava: plates of dark crust with molten seams, and a few plates melted right through. cool: 1 gives mostly rock.
  lavat: [128, 96, (x, w, h, R, p) => {
    const hot = [255, 240, 170], org = [255, 128, 22], red = [176, 30, 8], crust = p.cool ? [22, 16, 18] : [46, 16, 10], k = p.cool ? 0.32 : 0.55;
    cellTile(x, w, h, R, 6, 5, 0.4, (dm, de, v) => {
      if (!p.cool && v < 0.2) { const t = clamp(dm / 12, 0, 1); return txMix3(hot, org, t); }
      const dark = txMix3(crust, [0, 0, 0], v * 0.45);
      if (de < 1.1 * k) return hot; if (de < 3 * k) return txMix3(hot, org, (de - 1.1 * k) / (1.9 * k)); if (de < 6 * k) return txMix3(org, red, (de - 3 * k) / (3 * k)); if (de < 10 * k) return txMix3(red, dark, (de - 6 * k) / (4 * k)); return dark;
    });
  }],
  // Code rain: columns of invented glyphs, bright at the leading end and fading behind. thin: 1 leaves gaps for a second coat.
  code: [128, 192, (x, w, h, R, p) => {
    txBg(x, w, h, p.a); x.lineCap = 'round';
    const rows = h / 8, col = p.b || '#2fe86a', head = p.c || '#e6ffe9';
    for (let i = 0; i < w / 8; i++) {
      const skip = p.thin && R.chance(0.5), hd = R.i(0, rows - 1), len = R.i(9, 16), hd2 = (hd + R.i(12, 16)) % rows, len2 = R.i(5, 9);
      for (let j = 0; j < rows; j++) {
        const k1 = (hd - j + rows) % rows, k2 = (hd2 - j + rows) % rows, b = Math.max(k1 < len ? 1 - k1 / len : 0, k2 < len2 ? 1 - k2 / len2 : 0), lead = k1 === 0 || k2 === 0;
        const n = R.i(2, 4), segs = []; for (let q = 0; q < n; q++) { const ax = R.i(0, 2) * 2.4, ay = R.i(0, 3) * 1.9, flat = R.chance(0.5); segs.push([ax, ay, flat ? R.i(0, 2) * 2.4 : ax, flat ? ay : R.i(0, 3) * 1.9]); }
        if (skip || b <= 0) continue;
        const gx = i * 8 + 1.6, gy = j * 8 + 1.2; x.strokeStyle = lead ? head : col; x.globalAlpha = lead ? 1 : 0.34 + b * 0.66; x.lineWidth = lead ? 1.6 : 1.3;
        x.beginPath(); segs.forEach((s) => { x.moveTo(gx + s[0], gy + s[1]); x.lineTo(gx + s[2], gy + s[3]); }); x.stroke();
      }
    }
  }],
  // Energy veins: a branching network. glow: 1 adds a halo and a white-hot core.
  veins: [128, 96, (x, w, h, R, p) => {
    txBg(x, w, h, p.a);
    const paths = [], grow = (x0, y0, an, n, lw) => { const pts = [x0, y0]; let cx = x0, cy = y0, a = an; for (let k = 0; k < n; k++) { a += R.r(-0.7, 0.7); const st = R.r(5, 9); cx += Math.cos(a) * st; cy += Math.sin(a) * st; pts.push(cx, cy); if (lw > 0.75 && R.chance(0.32)) grow(cx, cy, a + R.pick([-1, 1]) * R.r(0.6, 1.2), R.i(2, 5), lw * 0.62); } paths.push({ pts, lw }); };
    for (let i = 0; i < 7; i++) grow(((i * 0.618) % 1) * w + R.r(-8, 8), ((i * 0.382 + 0.15) % 1) * h + R.r(-6, 6), R.r(0, TAU), R.i(6, 9), R.r(1.3, 2));
    x.lineCap = 'round'; x.lineJoin = 'round';
    const pass = (mul, add, al, col) => paths.forEach((q) => txRep(x, w, h, () => { x.globalAlpha = al; x.strokeStyle = col; x.lineWidth = q.lw * mul + add; txLine(x, q.pts, true); x.stroke(); }));
    if (p.glow) { pass(1, 7, 0.09, p.b); pass(1, 3.4, 0.2, p.b); }
    pass(1, 0, 1, p.b);
    if (p.glow) { pass(0.4, 0, 0.9, '#ffffff'); paths.forEach((q) => { if (q.lw > 1.2) txRep(x, w, h, () => { x.globalAlpha = 0.9; x.fillStyle = '#ffffff'; x.beginPath(); x.arc(q.pts[0], q.pts[1], 1.5, 0, TAU); x.fill(); }); }); }
  }],
  // Stars. n = how many, big = share that get a flare, neb = colours for faint clouds behind them.
  stars: [128, 96, (x, w, h, R, p) => {
    txBg(x, w, h, p.a);
    if (p.neb) txClouds(x, w, h, R, 8, p.neb, 16, 34, 0.25, 0.55, 2);
    for (let i = 0, n = p.n || 60; i < n; i++) { const cx = R.r(0, w), cy = R.r(0, h), big = R.chance(p.big || 0), r = big ? R.r(1.2, 1.9) : R.r(0.55, 1.05), col = R.pick(p.cols || ['#ffffff', '#cfe2ff', '#fff1c9']), al = big ? 1 : R.r(0.45, 1);
      txRep(x, w, h, () => { x.fillStyle = col; if (big) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r * 4.5); g.addColorStop(0, rgba(col, 0.5)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(cx - r * 5, cy - r * 5, r * 10, r * 10); x.strokeStyle = col; x.lineWidth = 0.7; x.globalAlpha = 0.8; x.beginPath(); x.moveTo(cx - r * 4.5, cy); x.lineTo(cx + r * 4.5, cy); x.moveTo(cx, cy - r * 4.5); x.lineTo(cx, cy + r * 4.5); x.stroke(); x.fillStyle = '#ffffff'; } x.globalAlpha = al; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); }); }
  }],
  // Liquid chrome: bands of sky and ground bent as if seen in a wobbling mirror. hi: 1 gives the bright streaks only.
  chromet: [128, 96, (x, w, h, R, p) => {
    const res = x.getTransform().a || 1, W = Math.round(w * res), H = Math.round(h * res), img = x.createImageData(W, H), d = img.data, ramp = [[0, [16, 21, 27]], [0.18, [74, 85, 96]], [0.4, [201, 211, 220]], [0.5, [255, 255, 255]], [0.54, [226, 240, 255]], [0.6, [120, 162, 200]], [0.76, [42, 58, 76]], [0.9, [12, 16, 22]], [1, [16, 21, 27]]];
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const u = px / W, v = py / H, o = (py * W + px) * 4;
      const f = p.hi ? v * 2 + 0.3 * Math.sin(TAU * (u * 2 + 0.4 * Math.sin(TAU * v))) + 0.15 * Math.sin(TAU * (u - 2 * v)) : v * 3 + 0.33 * Math.sin(TAU * (u + 0.5 * Math.sin(TAU * v))) + 0.2 * Math.sin(TAU * (2 * u - v)) + 0.08 * Math.sin(TAU * (3 * u + 2 * v));
      const t = f - Math.floor(f);
      if (p.hi) { const e = (t - 0.5) / 0.07; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = 255 * Math.exp(-e * e); continue; }
      let k = 0; while (ramp[k + 1][0] < t) k++;
      const c = txMix3(ramp[k][1], ramp[k + 1][1], (t - ramp[k][0]) / (ramp[k + 1][0] - ramp[k][0])); d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
  }],
  // Storm clouds: billows lit from above.
  clouds: [160, 96, (x, w, h, R, p) => {
    txBg(x, w, h, p.a);
    for (let i = 0; i < 30; i++) { const cx = R.r(0, w), cy = R.r(0, h), n = R.i(4, 7), puffs = []; for (let q = 0; q < n; q++) puffs.push([R.r(-18, 18), R.r(-5, 5), R.r(6, 12)]);
      txRep(x, w, h, () => puffs.forEach((q) => { const px = cx + q[0], py = cy + q[1], g = x.createRadialGradient(px, py - q[2] * 0.4, 0, px, py, q[2]); g.addColorStop(0, rgba(p.b, 0.6)); g.addColorStop(0.55, rgba(p.c, 0.4)); g.addColorStop(1, rgba(p.c, 0)); x.fillStyle = g; x.beginPath(); x.arc(px, py, q[2], 0, TAU); x.fill(); })); }
  }],
  // Rain: thin slanting streaks.
  rain: [64, 64, (x, w, h, R, p) => { txBg(x, w, h, p.a); x.strokeStyle = p.b; x.lineCap = 'round'; x.lineWidth = 0.9; for (let i = 0; i < 26; i++) { const cx = R.r(0, w), cy = R.r(0, h), l = R.r(5, 12), al = R.r(0.25, 0.75); txRep(x, w, h, () => { x.globalAlpha = al; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx - l * 0.28, cy + l); x.stroke(); }); } }],
  // Light on shallow water: a bright net of ripples. With a: 'none' only the net is drawn.
  caustic: [128, 96, (x, w, h, R, p) => {
    const clear = !p.a || p.a === 'none', A = clear ? [255, 255, 255] : rgbOf(p.a), B = rgbOf(p.b || '#ffffff'), D = txMix3(A, [0, 20, 60], 0.35);
    cellTile(x, w, h, R, 5, 4, 0.42, (dm, de) => { const l = clamp(Math.exp(-(de * de) / 2.6) + 0.3 * Math.exp(-de / 4), 0, 1); if (clear) return [B[0], B[1], B[2], 255 * l]; return txMix3(txMix3(A, D, clamp(dm / 18, 0, 1)), B, l); });
  }],
  // Foil facets: a mosaic of faint light and dark triangles, to lay over a rainbow.
  prism: [64, 64, (x, w, h, R, p) => {
    txBg(x, w, h, p.a);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x0 = i * 16, y0 = j * 16, x1 = x0 + 16, y1 = y0 + 16, tris = R.chance(0.5) ? [[x0, y0, x1, y0, x0, y1], [x1, y0, x1, y1, x0, y1]] : [[x0, y0, x1, y0, x1, y1], [x0, y0, x1, y1, x0, y1]];
      tris.forEach((t) => { const v = R.r(-1, 1); x.fillStyle = v > 0 ? 'rgba(255,255,255,' + (v * 0.42).toFixed(3) + ')' : 'rgba(30,10,80,' + (-v * 0.24).toFixed(3) + ')'; x.beginPath(); x.moveTo(t[0], t[1]); x.lineTo(t[2], t[3]); x.lineTo(t[4], t[5]); x.closePath(); x.fill(); }); }
  }],
};

// Fields that say how a coat is laid on, not what its tile looks like. Two paints that differ only in these share one tile.
const TILE_SKIP = { over: 1, drift: 1, s: 1, rot: 1, off: 1, alpha: 1, blend: 1, pulse: 1, flash: 1, crackle: 1 };
const _tileKeys = typeof WeakMap === 'function' ? new WeakMap() : null;
function tileKey(p) {
  let k = _tileKeys && _tileKeys.get(p);
  if (!k) { k = JSON.stringify(p, (name, v) => (TILE_SKIP[name] ? undefined : v)); if (_tileKeys) _tileKeys.set(p, k); }
  return k;
}
// Build (or fetch) the repeating texture for a paint. Returns null for a paint that has none.
function paintTile(p) {
  const kind = p && PAT_KINDS[p.pat];
  if (!kind) return null;
  return patTile(tileKey(p), kind[0], kind[1], (x, w, h, R, res) => kind[2](x, w, h, R, p, res), p.seed === undefined ? undefined : p.pat + ':' + p.seed, (kind[3] && kind[3].res) || 3);
}

// ---- moving paints ----
// Each of these is a short recipe: one or more tiles laid over each other and
// slid along at different speeds. Nothing is redrawn per frame except the
// rifle itself; the tiles are built once.
const ANIM_PAINTS = {
  // Molten rock creeping along the rifle, with a slow heat pulse.
  lava: (p) => ({ pat: 'lavat', cool: p.cool, drift: p.cool ? [3, 0.5] : [6, 1], over: { col: '#ff7a1f', blend: 'lighter', pulse: [0, p.cool ? 0.1 : 0.2, 0.4] } }),
  // Green glyphs falling, a second sparser layer falling faster in front.
  coderain: (p) => ({ pat: 'code', a: p.a || '#03170c', b: p.dim ? '#1c9a48' : (p.b || '#2fe86a'), c: p.dim ? '#9dffb9' : '#e6ffe9', seed: p.dim ? 'r3' : 'r1', drift: [0, 30], over: { pat: 'code', a: 'none', b: p.b || '#2fe86a', c: '#c8ffd6', thin: 1, seed: 'r2', off: [4, 0], drift: [0, 52], alpha: p.dim ? 0.45 : 0.7 } }),
  // Dim veins that brighten and fade like a slow heartbeat.
  veins: (p) => ({ pat: 'veins', a: p.a || '#110c1a', b: p.dim || '#43226a', seed: p.seed || 'v1', over: { pat: 'veins', a: 'none', b: p.b || '#d470ff', glow: 1, seed: p.seed || 'v1', blend: 'lighter', pulse: [0.18, 1, 0.45] } }),
  // Three depths of stars sliding past at different speeds.
  starfield: (p) => ({ pat: 'stars', a: p.far ? '#04060f' : '#060a1c', neb: p.far ? ['#10224a', '#2a1446'] : ['#17347a', '#43206a', '#0f5262'], n: 70, drift: [2.5, 0], over: { pat: 'stars', a: 'none', n: 24, big: 0.3, seed: 's2', drift: [9, 0.6], over: { pat: 'stars', a: 'none', n: 5, big: 1, seed: 's3', cols: ['#ffffff', '#9fd0ff', '#ffd9a0'], drift: [21, -1], pulse: [0.45, 1, 0.7] } } }),
  // Mirror bands flowing one way with bright streaks flowing the other.
  chrome: (p) => ({ pat: 'chromet', drift: p.fast ? [11, -5] : [7, 4], over: { pat: 'chromet', hi: 1, drift: p.fast ? [-8, 4] : [-5, 6], blend: 'lighter', alpha: 0.5 } }),
  // Cloud drifting, rain slanting through it, and lightning now and then.
  storm: (p) => ({ pat: 'clouds', a: p.dark ? '#0d101b' : '#151a2b', b: p.dark ? '#6a7092' : '#9a9fc2', c: p.dark ? '#2a2e48' : '#3c4264', drift: [3, 0], over: { pat: 'rain', a: 'none', b: '#cfdcff', drift: [-17, 60], over: { pat: 'bolts', a: 'none', b: '#a58cff', seed: p.dark ? 'b2' : 'b1', blend: 'lighter', flash: [2.3, 0.55] } } }),
  // Two nets of light on water crossing each other.
  caustic: (p) => ({ pat: 'caustic', a: p.deep ? '#0b5f9a' : '#11a5b5', b: p.deep ? '#b8f0ff' : '#eafff6', drift: [4, 2], over: { pat: 'caustic', a: 'none', b: '#ffffff', seed: 'c2', drift: [-5, 3], blend: 'lighter', alpha: 0.6 } }),
};
// Paints whose own picture changes from frame to frame (the recipes are in 11c_skins2.js).
Object.assign(ANIM_PAINTS, {
  living: (p) => ({ cyc: 'living', off: p.off, s: p.s }),
  crucible: (p) => ({ cyc: 'crucible', off: p.off, s: p.s }),
  ink: (p) => ({ cyc: 'ink', off: p.off, s: p.s }),
  opal: (p) => ({ cyc: 'opal', off: p.off, s: p.s }),
  clockwork: (p) => ({ cyc: 'clockwork', off: p.off, s: p.s }),
  // The northern lights: a night sky with stars, and two curtains of light swaying past each other.
  aurora: (p) => ({ pat: 'nightsky', over: { pat: 'curtain', a: 'none', cols: ['#1fe0a0', '#2ad0c8', '#5a8cff'], seed: 'c1', drift: [3.5, 0], blend: 'lighter', pulse: [0.75, 1, 0.11], over: { pat: 'curtain', a: 'none', cols: ['#7a5cff', '#d05cff', '#1fe0a0'], seed: 'c2', drift: [-5, 0], blend: 'lighter', pulse: [0.35, 0.85, 0.16] } } }),
});
// Moving paints that are a blend of colours rather than a tile.
const ANIM_GRADS = {
  // A slow rainbow sweeping down the rifle on a slant, like foil tilted in the light.
  holo: (ctx, p, b, t) => { const span = b.x1 - b.x0, g = ctx.createLinearGradient(b.x0, -span * 0.35, b.x1, span * 0.35), n = 30, cyc = p.cycles || 3.4, sat = p.sat || 90, lit = p.lit || 68; for (let i = 0; i <= n; i++) { const u = i / n, hue = (((u * cyc - t * (p.speed || 0.2)) % 1) + 1) % 1; g.addColorStop(u, 'hsl(' + Math.round(hue * 360) + ',' + sat + '%,' + Math.round(lit + 9 * Math.sin(u * cyc * TAU * 2.5 + t)) + '%)'); } return g; },
};
const _animCache = {};
function animPaint(p) { const k = JSON.stringify(p); return _animCache[k] || (_animCache[k] = Object.assign(ANIM_PAINTS[p.anim](p), p.over ? { over: p.over } : null)); }

// crackle: [every, on for, tag]. Electricity: the coat sparks on for a moment in most of its turns,
// each time somewhere else on the rifle (paintFill shifts it), fading in fast and out a little slower.
const _u01 = (s) => (hashStr(s) % 10007) / 10007;
function crackleAlpha(c, t) {
  const per = c[0], tag = c[2] || '', k = Math.floor(t / per), u = (t - k * per) / per;
  if (_u01('c' + tag + k) > 0.82) return 0; // now and then a turn with no spark
  const on = c[1] * (0.55 + 0.45 * _u01('d' + tag + k));
  if (u > on) return 0;
  const a = Math.min(1, u / 0.07) * (1 - smooth((u - on * 0.45) / (on * 0.55)));
  return a * (0.78 + 0.22 * Math.sin(t * 70 + k * 1.7));
}
// How strongly a coat is laid on at a given moment.
function paintAlpha(p, time) {
  if (typeof p === 'string') return 1;
  let a = p.alpha === undefined ? 1 : p.alpha; const t = time || 0;
  if (p.pulse) a *= p.pulse[0] + (p.pulse[1] - p.pulse[0]) * (0.5 + 0.5 * Math.sin(TAU * (p.pulse[2] * t + (p.pulse[3] || 0))));
  if (p.crackle) a *= crackleAlpha(p.crackle, t);
  if (p.flash) { const per = p.flash[0], dur = p.flash[1], k = Math.floor(t / per), u = (t - k * per - 1.1 - (k ? 0.25 * per * ((hashStr('f' + k) % 100) / 100) : 0)) / dur; a *= u < 0 || u > 1 ? 0 : (u > 0.45 && u < 0.6 ? 0.2 : 1 - u * 0.6); }
  return a;
}
// One coat of paint as something the canvas can fill with.
function paintFill(ctx, p, bounds, time) {
  if (typeof p === 'string') return p;
  if (p.col) return p.col;
  if (p.grad) { const g = ctx.createLinearGradient(bounds.x0, 0, bounds.x1, 0); p.grad.forEach((c, i) => g.addColorStop(i / (p.grad.length - 1), c)); return g; }
  if (p.anim && ANIM_GRADS[p.anim]) return ANIM_GRADS[p.anim](ctx, p, bounds, time || 0);
  const tile = p.cyc ? cycTile(p, time || 0) : paintTile(p);
  if (!tile) return p.a || '#444';
  const pt = ctx.createPattern(tile, 'repeat');
  if (pt.setTransform) {
    const m = new DOMMatrix(), t = time || 0, res = tile._res || 1;
    if (p.rot) m.rotateSelf(p.rot);
    m.scaleSelf((0.22 * (p.s || 1)) / res);
    let dx = ((p.off ? p.off[0] : 0) + (p.drift ? p.drift[0] * t : 0)) * res, dy = ((p.off ? p.off[1] : 0) + (p.drift ? p.drift[1] * t : 0)) * res;
    if (p.flash) { const k = Math.floor(t / p.flash[0]); dx += hashStr('x' + k) % tile.width; dy += hashStr('y' + k) % tile.height; } // a different bolt each time
    if (p.crackle) { const k = Math.floor(t / p.crackle[0]), tag = p.crackle[2] || ''; dx += hashStr('cx' + tag + k) % tile.width; dy += hashStr('cy' + tag + k) % tile.height; } // and a different spark
    if (dx || dy) m.translateSelf(((dx % tile.width) + tile.width) % tile.width, ((dy % tile.height) + tile.height) % tile.height);
    pt.setTransform(m);
  }
  return pt;
}
// Resolve a zone's paint to something the canvas can fill with. For a paint
// with several coats this is the bottom coat; zoneLayers gives all of them.
function zoneFill(ctx, paint, bounds, time) {
  if (!paint) return '#333';
  if (typeof paint === 'string') return paint;
  if (paint.anim && ANIM_PAINTS[paint.anim]) paint = animPaint(paint);
  return paintFill(ctx, paint, bounds, time);
}
// Every coat of a zone's paint, bottom first: [{ fill, alpha, blend }].
function zoneLayers(ctx, paint, bounds, time) {
  const out = [];
  for (let p = paint, n = 0; p && n < 5; n++) {
    if (typeof p === 'object' && p.anim && ANIM_PAINTS[p.anim]) p = animPaint(p);
    const alpha = paintAlpha(p, time);
    if (alpha > 0.004 || !out.length) out.push({ fill: paintFill(ctx, p, bounds, time), alpha, blend: (typeof p === 'object' && p.blend) || 'source-over' });
    p = typeof p === 'object' ? p.over : null;
  }
  if (!out.length) out.push({ fill: '#333', alpha: 1, blend: 'source-over' });
  return out;
}
// Fill the current path with every coat.
function fillLayers(ctx, layers, rule) {
  for (let i = 0; i < layers.length; i++) { const L = layers[i]; ctx.globalAlpha = L.alpha; ctx.globalCompositeOperation = L.blend; ctx.fillStyle = L.fill; if (rule) ctx.fill(rule); else ctx.fill(); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

// How each load looks on the rifle, where spare rounds are carried: case, bullet and painted tip.
// The detailed pictures in 12_partart.js use the same colours (paBUL).
function ammoLook(id) {
  const T = (typeof paBUL === 'object' && paBUL[id]) || { cas: '#c9a04a', bul: '#b9713f' };
  return { cas: T.cas || '#c9a04a', bul: T.bul || '#b9713f', tip: T.tip || null, sabot: T.sabot || null };
}
// Points along a sagging strap from (xa, ya) to (xb, yb), hanging d below the straight line.
function sagPts(xa, ya, xb, yb, d, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push(xa + (xb - xa) * t, ya + (yb - ya) * t + d * Math.sin(Math.PI * t)); }
  return pts;
}

// A closed outline with its corners rounded off: each corner is replaced by a short curve (sampled to points).
function roundPts(pts, r, steps) {
  const n = pts.length / 2, out = []; steps = steps || 4;
  for (let i = 0; i < n; i++) {
    const px = pts[((i + n - 1) % n) * 2], py = pts[((i + n - 1) % n) * 2 + 1], cx = pts[i * 2], cy = pts[i * 2 + 1], nx = pts[((i + 1) % n) * 2], ny = pts[((i + 1) % n) * 2 + 1];
    const la = Math.hypot(px - cx, py - cy) || 1, lb = Math.hypot(nx - cx, ny - cy) || 1, ra = Math.min(r, la / 2) / la, rb = Math.min(r, lb / 2) / lb;
    const ax = cx + (px - cx) * ra, ay = cy + (py - cy) * ra, bx = cx + (nx - cx) * rb, bY = cy + (ny - cy) * rb;
    for (let k = 0; k <= steps; k++) { const t = k / steps, u = 1 - t; out.push(u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * bY); }
  }
  return out;
}

// Collect the shapes for a rifle with a given set of parts.
// A shape's zone is 'furn', 'metal', 'acc' (painted by the skin), one of the fixed zones in
// drawGun ('rubber', 'bag', 'carbon', 'glass', 'coil'), or a '#rrggbb' colour that no skin changes
// (leather, brass, wood of a part that is not the rifle's own).
function gunShapesRaw(gunId, cfg) {
  const A = GUN_ART[gunId] || GUN_ART.fenwick, g = GUN_BY_ID[gunId] || GUN_BY_ID.fenwick;
  cfg = cfg || defaultConfig(gunId);
  const sh = [];
  const P = (zone, pts, o) => sh.push(Object.assign({ t: 'p', zone, pts }, o || {}));
  const Rc = (zone, x, y, w, h, r, o) => sh.push(Object.assign({ t: 'r', zone, x, y, w, h, r: r || 0 }, o || {}));
  const C = (zone, x, y, r, o) => sh.push(Object.assign({ t: 'c', zone, x, y, r }, o || {}));
  const Ln = (col, pts, w, o) => sh.push(Object.assign({ t: 'l', col, pts, w: w || 0.35 }, o || {}));
  const big = A.big ? 1.12 : A.small ? 0.86 : 1;
  const stock = cfg.stock, barrelPart = cfg.barrel, muzzle = cfg.muzzle, support = cfg.support, magPart = cfg.mag, ammo = cfg.ammo, trig = cfg.trigger, act = cfg.action;
  let bLen = A.barrel * (barrelPart === 'br_short' ? 0.8 : barrelPart === 'br_long' ? 1.15 : 1);
  let bR = (A.slim ? 0.8 : 1) * (A.heavy || 1) * (barrelPart === 'br_heavy' ? 1.4 : barrelPart === 'br_carbon' ? 1.32 : barrelPart === 'br_flute' ? 0.96 : 1) * 1.05;
  // built-in suppressors come in more than one length
  const canLen = A.can ? A.can * (muzzle === 'mz_wh_short' ? 0.62 : muzzle === 'mz_hs_short' ? 0.66 : 1) : 0;
  const modLen = A.mod ? A.mod * (muzzle === 'mz_rt_long' ? 1.75 : 1) : 0, modR = muzzle === 'mz_rt_long' ? 1.85 : 1.55;
  const by = -3.4, scId0 = cfg.scope || g.scope; // barrel centre line
  let rx1 = 24, hgEnd = 24, stockBack = -36;
  let foreBot = 2.4, cuff = null, sling = null; // underside of the fore-end; where spare rounds ride; the two sling swivels

  const K = (q, d) => sh.push({ t: 'k', q, d }); // small parts, drawn only when a unit is at least q pixels
  const S3 = gdSoft, guard = (y, s2) => Ln('#15171a', gdOpen([1.7, y, 0, 2.3, y + 3.1 * s2, 1.2, 8.6, y + 3.1 * s2, 1.4, 9.6, y, 0]), 0.62);
  const blade = (x, y, h) => Ln('#1b1e22', gdOpen([x, y, 0, x + 0.15, y + h * 0.62, 1.2, x - 0.75, y + h, 0]), 0.55);
  const mark = GUN_MARKS[gunId], bolt = act === 'ac_slick';
  if (A.type === 'rail') {
    // Stormglass: twin rails with coils between, capacitor under, angular stock
    Rc('metal', 20, -7, bLen, 2, 0.4); Rc('metal', 20, -2.2, bLen, 2, 0.4);
    K(2.3, (c) => { gdGroove(c, [24, -5.5, 19 + bLen, -5.5], 0.16, 0.6); gdGroove(c, [24, -0.75, 19 + bLen, -0.75], 0.16, 0.6); for (let x = 27.5; x < 17 + bLen; x += 9) { gdScrew(c, x + 6.5, -6.2, 0.36, 'torx'); gdScrew(c, x + 6.5, -1.4, 0.36, 'torx'); } });
    P('furn', S3([1.5, -6.5, 0, -8, -6.5, 3, -34, -4.7, 1.5, -37, -3.7, 0.3, -37, 8, 0.4, -32, 8.5, 1.5, -22, 1.5, 3, -8, 2, 2.4, -6.2, 9.5, 1.2, -1, 9.5, 1.4, 1.6, 2.2, 2.2, 22, 2.5, 0.8, 22, -0.2, 0.3, 20.4, -0.9, 0.3, 20.4, -4.4, 0.3, 22, -5.2, 0.3, 22, -6.5, 0.4]), stock === 'st_skel' ? { hole: roundPts([-33.4, -1.6, -13.4, -2.6, -22.6, -0.4, -33.4, 6.0], 1.4, 4) } : null);
    if (stock === 'st_cheek' || stock === 'st_chassis') { P('acc', S3([-28.6, -4.9, 0.3, -27.6, -7.8, 1.2, -13, -8.6, 1.2, -11.6, -6.0, 0.3])); K(4, (c) => { gdScrew(c, -24.6, -6.2, 0.42, 'torx'); gdScrew(c, -15.4, -6.9, 0.42, 'torx'); }); }
    if (stock === 'st_chassis' && support !== 'sp_bag') { Rc('metal', -35.4, 7.6, 1.5, 5.2, 0.4, { mono: 1 }); Rc('rubber', -36.1, 12.2, 2.8, 0.9, 0.3); }
    const dense = barrelPart === 'cl_dense', step = dense ? 6.2 : 9, cw = dense ? 4.1 : 5;
    for (let x = 26; x < 20 + bLen - 6; x += step) {
      Rc('coil', x, -5, cw, 2.8, 0.5, { glow: true });
      const n = dense ? 0.55 : 0.8; for (let k = n; k < cw - 0.4; k += n) Ln('rgba(150,80,30,0.75)', [x + k, -4.95, x + k, -2.25], dense ? 0.24 : 0.2);
      Rc('metal', x - 0.6, -5.4, 0.9, 3.6, 0.2); Rc('metal', x + cw - 0.3, -5.4, 0.9, 3.6, 0.2);
    }
    Rc('metal', 20 + bLen - 2, -7.6, 3, 8, 0.6); K(4, (c) => { gdScrew(c, 20 + bLen - 0.5, -6.6, 0.42, 'torx'); gdScrew(c, 20 + bLen - 0.5, -0.7, 0.42, 'torx'); gdSlot(c, 20 + bLen - 1.3, -4.9, 1.6, 2.6, 0.3, '#0b1b22'); });
    if (act === 'cp_fast') { // a deeper capacitor bank with two charge strips
      P('metal', S3([4, 2.0, 0, 33, 2.0, 0, 31, 9.0, 1, 6, 9.0, 1])); Rc('coil', 9, 3.5, 19, 1.1, 0.5, { glow: true }); Rc('coil', 9, 6.0, 19, 1.1, 0.5, { glow: true });
      K(4, (c) => gdCuts(c, 10, 28, 7.6, 1.0, 1.2, 0, 0.4));
    } else { P('metal', S3([6, 2.0, 0, 30, 2.0, 0, 28, 7, 1, 8, 7, 1])); Rc('coil', 11, 3.4, 14, 1.2, 0.5, { glow: true }); K(4, (c) => { gdCuts(c, 11.5, 24.5, 5.3, 0.9, 1.3, 0, 0.36); gdScrew(c, 9, 4.0, 0.4, 'torx'); gdScrew(c, 27, 4.0, 0.4, 'torx'); }); }
    Rc('rubber', -38.2, -3.7, 1.4, 11.8, 0.5);
    P('metal', S3([-1, 1.9, 0, 7, 1.9, 0, 7, 5, 0.8, 5, 6, 0.8, 1, 6, 0.8]));
    K(4, (c) => { gdSlot(c, 0.9, 2.7, 4.9, 2.4, 0.7); c.fillStyle = '#59626c'; gdPath(c, gdSoft([3.0, 2.6, 0, 4.1, 2.6, 0, 3.9, 4.0, 1, 3.2, 4.9, 0.2, 2.6, 4.8, 0.2, 3.2, 3.8, 1]), true); c.fill(); });
    // lab-built panels: seams, a service hatch, vents, status lamps, a bus cable, a warning triangle
    K(2.3, (c) => {
      const cut = stock === 'st_skel'; gdGroove(c, cut ? [19.2, -3.3, 9.2, -3.3, 7.4, -1.4, -9.4, -1.4] : [19.2, -3.3, 9.2, -3.3, 7.4, -1.4, -10, -1.4, -13.5, -3.2, -34, -2.4], 0.2, 0.42); gdGroove(c, [-9.5, -6.2, -9.5, -1.6], 0.16, 0.36); if (!cut) gdGroove(c, [-22.5, 1.4, -24.5, -2.7], 0.16, 0.36);
      gdRR(c, -6.8, -5.4, 10.6, 3.1, 0.5); c.fillStyle = gdK(0.07); c.fill(); c.strokeStyle = gdK(0.4); c.lineWidth = 0.16; c.stroke(); [[-6.1, -4.8], [3.1, -4.8], [-6.1, -2.9], [3.1, -2.9]].forEach((q) => gdScrew(c, q[0], q[1], 0.3, 'torx'));
      if (!cut) for (let i = 0; i < 5; i++) gdSlot(c, -20.4 + i * 1.7, -1.3, 0.95, 2.0, 0.4);
      gdStipple(c, gdSoft([-6.7, 3.2, 0.8, -1.5, 3.2, 0.8, -1.7, 8.7, 0.8, -5.6, 8.7, 0.8]), 0.55, 3);
      if (!cut) { c.fillStyle = '#f2b632'; c.beginPath(); c.moveTo(-30.6, 4.6); c.lineTo(-27.4, 4.6); c.lineTo(-29, 1.8); c.closePath(); c.fill(); c.strokeStyle = '#17181a'; c.lineWidth = 0.22; c.lineJoin = 'round'; c.stroke(); c.fillStyle = '#17181a'; c.beginPath(); c.moveTo(-28.8, 2.6); c.lineTo(-29.4, 3.7); c.lineTo(-29.0, 3.7); c.lineTo(-29.2, 4.4); c.lineTo(-28.5, 3.4); c.lineTo(-28.9, 3.4); c.closePath(); c.fill(); gdText(c, -26, -3.35, 0.85, 'PROTOTYPE 003'); }
      gdText(c, -5.2, -3.35, 1.15, 'AUREL X1'); gdText(c, 10, -4.0, 0.8, 'COIL BUS 1200 V');
      ['#6fe3ff', '#6fe3ff', '#6fe3ff', '#2c4a58'].forEach((q, i) => { gdSlot(c, 10.2 + i * 1.5, -1.9, 1.0, 0.6, 0.3, q); });
    });
    rx1 = 20; hgEnd = 44; foreBot = -0.2; cuff = { x: -31, y: 0.4, len: 6.2 };
  } else if (A.type === 'classic') {
    const s = big;
    const pg = stock === 'st_chassis', thumb = stock === 'st_thumb', skel = stock === 'st_skel';
    // the one-piece stock
    const fore = Math.min(44, 24 + bLen * 0.38) * s, back = [-36 * s, -2.0, 0.2, -36.4 * s, 9.6 * s, 0.3, -34 * s, 10 * s, 1.5], front = [14, 2.5, 0, 24, 2.3, 6, fore - 1, 0.9, 2.4, fore + 1.2, -0.5, 0.9, fore - 0.2, -2.0, 0.6, 24, -2.2, 0, 0, -2.4, 0];
    let pts, hole = null, padTop = -2.1;
    if (thumb) { // a raised comb, an upright grip and a hole for the thumb
      pts = S3([-5, -1.7, 3, -10.5, -3.9, 3, -14, -4.5, 2, -33 * s, -4.0, 1.5, -36 * s, -3.4, 0.2, -36.4 * s, 9.6 * s, 0.3, -34 * s, 10 * s, 1.5, -16.5, 5.2, 4, -8, 7.8, 1.8, -4, 6.8, 1.8, -2, 2.6, 2.4, 1, 2.3, 1.5].concat(front));
      hole = roundPts([-16.4, 0.7, -10.6, -0.7, -8.8, 3.7, -14.6, 4.8], 1.6, 4); padTop = -3.5;
    } else if (skel) pts = S3([-6, -1.6, 4, -13, -3.2, 4, -34 * s, -2.6, 3, -36 * s, -2.0, 0.2, -36.4 * s, 9.2 * s, 0.3, -33.5 * s, 9.4 * s, 1.2, -30.6 * s, 1.2, 2.4, -14, 1.0, 3, -9, 7.2, 1.6, -4.5, 6.6, 1.8, -2, 2.6, 2.4, 1, 2.3, 1.5].concat(front));
    else pts = S3([-6, -1.6, 4, -13, -3.6, 4.5, -34 * s, -2.4, 3].concat(back, [-15, 4.4, 5, -8, 6.3, 2.0, -4.4, 5.4, 2.4, -2, 2.6, 2.4, 1, 2.3, 1.5], front));
    P('furn', pts, hole ? { hole } : null);
    K(3, (c) => { // where the action sits in the stock, and the grip
      gdGroove(c, [-1.5, -1.35, 25, -1.2, fore - 1.5, -1.0], 0.16, 0.34);
      const wood = gunId === 'fenwick' || gunId === 'kessler' || gunId === 'ratter';
      const wrist = skel || thumb ? [-10.6, 3.0, -8.6, 6.3, -5.0, 5.7, -3.2, 2.9] : [-11.6, 0.6, -13.0, 3.8, -8.2, 5.4, -5.2, 4.6, -3.1, 1.6, -5.4, -0.3];
      const fend = [27.5, 0.2, 25.6, 1.0, 27.2, 1.75, fore - 6, 0.95, fore - 4.4, 0.15, fore - 6.4, -0.5];
      if (gunId === 'fenwick') { gdChecker(c, wrist, 0.6); gdChecker(c, fend, 0.6); }
      else if (gunId === 'ratter') gdChecker(c, wrist, 0.8, 0.5);
      else if (gunId === 'kessler') { gdGroove(c, [26.5, 0.7, fore - 3, 0.2], 0.5, 0.36); }
      else if (!wood) { gdStipple(c, S3(wrist.reduce((a, v, i) => (a.push(v), i & 1 && a.push(1.2), a), [])), gunId === 'marrow' ? 0.46 : 0.6, 5); if (fore > 38) gdStipple(c, S3(fend.reduce((a, v, i) => (a.push(v), i & 1 && a.push(0.7), a), [])), gunId === 'marrow' ? 0.46 : 0.6, 6); }
    });
    if (gunId === 'fenwick') { P('#21150e', S3([fore - 3.4, -2.05, 0, fore - 0.2, -2.0, 0.6, fore + 1.2, -0.5, 0.9, fore - 1, 0.9, 2.2, fore - 3.4, 1.1, 0])); Ln('#e8dfc8', [fore - 3.45, -1.95, fore - 3.45, 1.0], 0.3); }
    if (stock === 'st_cheek') { P('acc', S3([-28, -2.7, 0.4, -27, -5.6, 1.2, -12.6, -6.0, 1.2, -11, -3.0, 0.4])); K(4, (c) => { gdGroove(c, [-26.6, -4.1, -12.6, -4.4], 0.16, 0.4); gdScrew(c, -24.4, -3.5, 0.4, 'hex'); gdScrew(c, -14.6, -3.8, 0.4, 'hex'); }); }
    if (stock === 'st_k_pad') { // laced leather cheek pad
      P('#6b4426', S3([-28.6, -2.3, 0.4, -27.8, -5.5, 1.2, -14.9, -5.2, 1.2, -14, -3.1, 0.4]));
      const lace = []; for (let x = -27.2, k = 0; x < -15; x += 1.5, k++) lace.push(x, k % 2 ? -3.15 : -5.05);
      Ln('#e6d3a4', lace, 0.26); Ln('rgba(0,0,0,0.35)', [-27.9, -4.1, -14.6, -4.0], 0.2);
    }
    if (pg) { if (support !== 'sp_bag') Rc('metal', -30 * s, 9.6 * s, 1.3, 4.5, 0.4, { mono: 1 }); Rc('metal', 19.9, 2.0, fore - 25, 1.1, 0.3); K(4, (c) => { for (let x = 22; x < fore - 4; x += 3.2) gdSlot(c, x, 2.35, 1.9, 0.5, 0.25); }); P('acc', S3([-28, -2.7, 0.4, -27, -5.2, 1, -13, -5.6, 1, -12, -3.0, 0.4])); K(4, (c) => { [-24, -15.6].forEach((x) => gdScrew(c, x, -3.9, 0.42, 'hex')); }); }
    Rc('rubber', -37.8 * s, padTop - 0.1, 1.7, 12.1 * s + (-2.1 - padTop), 0.6);
    K(4, (c) => { const x = -37.8 * s, h = 12.1 * s + (-2.1 - padTop); c.fillStyle = gunId === 'fenwick' ? '#e8dfc8' : gdW(0.12); c.fillRect(x + 1.42, padTop, 0.26, h - 0.3); if (gunId === 'kessler') { gdScrew(c, x + 0.75, padTop + 1.6, 0.36, 'slot', 0); gdScrew(c, x + 0.75, padTop + h - 2, 0.36, 'slot', 0); } else for (let y = padTop + 1.4; y < padTop + h - 1.6; y += 1.25) { c.fillStyle = gdW(0.1); c.fillRect(x + 0.1, y, 1.0, 0.3); } });
    stockBack = -37.8 * s;
    // action: the cocking piece behind, the receiver, the port with the bolt in it
    P('metal', S3([-1, -4.7, 0.2, -2.6, -4.6, 0.5, -3.9, -3.9, 0.6, -3.9, -3.0, 0.6, -2.4, -2.3, 0.4, -1, -2.2, 0.2]));
    P('metal', S3([-1.2, -4.9, 0.8, 1, -5.25, 1, 24.4, -5.2, 0.6, 25.2, -4.8, 0.5, 25.2, -1.8, 0.4, -1.2, -1.8, 0.8]));
    K(2.3, (c) => {
      gdGroove(c, [-1.0, -2.55, 24.8, -2.5], 0.13, 0.36);
      if (A.semi) { gdPort(c, 11.4, -4.65, 5.4, 1.5, { open: 0.9 }); c.fillStyle = gdK(0.5); c.fillRect(16.9, -4.2, 3.6, 0.42); }
      else { gdPort(c, 8.2, -4.75, 7.6, 1.7, { flute: gunId === 'marrow' || bolt, brass: 0, open: 0.8 }); gdGroove(c, [3.2, -4.5, 6.0, -4.5], 0.3, 0.4); }
      gdCuts(c, -3.3, -2.0, -4.2, 1.5, 0.45, 0, 0.18);
      if (A.semi) gdScrew(c, 2.6, -3.6, 0.42, 'pin'); else { gdSlot(c, 0.4, -4.4, 1.7, 0.7, 0.3, '#4e555d'); c.fillStyle = '#d2452f'; c.beginPath(); c.arc(2.75, -4.05, 0.2, 0, TAU); c.fill(); } // the safety, with its red dot showing
      gdScrew(c, 22.9, -3.6, 0.4, A.military ? 'slot' : 'hex');
    });
    if (A.military) {
      Rc('metal', 20.6, -6.3, 5.6, 1.4, 0.3); K(4, (c) => { gdCuts(c, 21.3, 25.4, -6.2, 0.5, 0.5, 0, 0.16); gdScrew(c, 25, -5.5, 0.28, 'pin'); }); // the old open sight
      P('furn', S3([fore - 0.4, -2.1, 0, fore + 14, -2.5, 0.4, fore + 14, -0.9, 0.5, fore - 0.4, 0.75, 0]));
      Rc('metal', fore + 13, -4.9, 1.8, 4.5, 0.3); Rc('metal', fore + 1.6, -4.9, 1.4, 5.7, 0.3); Ln('#2a2d31', [fore + 14.6, -1.2, fore + 19.5, -1.35], 0.5, { under: true });
      K(4, (c) => { gdScrew(c, fore + 13.9, -1.4, 0.34, 'slot', 0.4); gdScrew(c, fore + 2.3, -0.1, 0.34, 'slot', -0.6); gdSwivel(c, fore + 2.3, 0.6); });
    } else if (support !== 'sp_sling') K(4, (c) => { c.fillStyle = '#767e87'; [[fore - 5, 1.55], [-27 * s, 0]].forEach((q, i) => { if (i && (skel || support === 'sp_bag' || support === 'sp_rearbag')) return; const y = i ? 7.6 * s : q[1]; gdSwivel(c, q[0], y); }); });
    // trigger guard and floorplate
    guard(2.4, 1);
    if (trig === 'tr_set') { Ln('#1b1e22', gdOpen([4.6, 2.5, 0, 4.6, 3.6, 0.8, 4.0, 4.4, 0]), 0.45); blade(7.4, 2.5, 2.3); } // the set trigger in front, the setting trigger behind it
    else blade(5.75, 2.4, 2.2);
    if (A.semi) {
      if (magPart === 'mg_ext') Rc('acc', 10.6, 2.8, 5.6, 4.6, 0.5);
      if (magPart === 'mg_quick') { Rc('acc', 11.0, 3.2, 4.4, 2.0, 0.5); Ln('#d6a12a', [11.9, 3.7, 13.2, 4.7, 14.5, 3.7], 0.5); } // the quick-change magazine's release block, with its yellow mark
      Rc('metal', 10, 2.2, 7, 1.4, 0.4); K(4, (c) => { gdScrew(c, 16.1, 2.9, 0.34, 'slot'); gdCuts(c, 11, 14.4, 2.55, 0.7, 0.5, 0, 0.16); if (magPart === 'mg_ext') gdCuts(c, 11.4, 15.6, 5.6, 1.4, 0.7, 0, 0.2); });
      Rc('acc', 13.3, -4.0, 0.75, 1.5, 0.3);
    } else {
      const dp = magPart === 'mg_ext' ? 2.2 : 0.95; Rc('metal', 10.3, 2.15, 9.4, dp, 0.35);
      K(4, (c) => { gdScrew(c, 18.9, 2.15 + dp / 2, 0.3, gunId === 'fenwick' || A.military ? 'slot' : 'hex'); gdGroove(c, [11.2, 2.2, 11.2, 2.0 + dp], 0.16, 0.5); if (dp > 2) gdGroove(c, [12, 3.4, 18, 3.4], 0.2, 0.4); });
      if (magPart === 'mg_quick') { Rc('acc', 12.8, 2.7, 4.4, 2.0, 0.5); Ln('#d6a12a', [13.7, 3.2, 15, 4.2, 16.3, 3.2], 0.5); }
      if (magPart === 'mg_k_trench') { // the old twenty-round drum, hung under the rifle
        Rc('metal', 11.2, 2.6, 6.6, 3.2, 0.4); C('metal', 14.6, 8.2, 3.7); C('acc', 14.6, 8.2, 1.3); Rc('metal', 17.6, 7.4, 2.4, 1.6, 0.4);
        K(4, (c) => { c.strokeStyle = gdK(0.4); c.lineWidth = 0.2; c.beginPath(); c.arc(14.6, 8.2, 2.9, 0, TAU); c.stroke(); gdDial(c, 14.6, 8.2, 1.3, 10); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; gdScrew(c, 14.6 + Math.cos(a) * 3.3, 8.2 + Math.sin(a) * 3.3, 0.22, 'pin'); } });
        Ln('rgba(255,255,255,0.14)', [12.2, 5.6, 17.0, 5.6], 0.3);
      }
      const kn = act === 'ac_k_bent' ? [2.1, 2.3, 1.0] : [2.2, 0.7, 1.15];
      if (act === 'ac_k_bent') Ln('#23262b', gdOpen([4.6, -3.8, 0, 4.1, -1.4, 1.5, 2.5, 1.7, 0]), 0.95); // bent down out of the scope's way
      else Ln('#23262b', gdOpen([4.6, -3.9, 0, 4.0, -2.6, 1, 2.4, 0.2, 0]), 0.95);
      K(4, (c) => { c.fillStyle = '#3a3f46'; gdRR(c, 3.6, -4.5, 1.9, 1.3, 0.5); c.fill(); c.strokeStyle = gdK(0.5); c.lineWidth = 0.16; c.stroke(); });
      C('metal', kn[0], kn[1], kn[2]); K(4, (c) => { if (gunId === 'marrow' || gunId === 'whisper') gdDial(c, kn[0], kn[1], kn[2], 14); c.fillStyle = gdW(0.5); c.beginPath(); c.ellipse(kn[0] - kn[2] * 0.35, kn[1] - kn[2] * 0.42, kn[2] * 0.26, kn[2] * 0.16, -0.7, 0, TAU); c.fill(); });
    }
    if (mark) K(5, (c) => mark(c, { s, fore, stock }));
    hgEnd = fore; foreBot = 1.9;
    cuff = { x: -31.6 * s, y: 0.7, len: 6.4 * s };
    sling = [fore - 5, 1.5, -27 * s, 7.4 * s];
  } else if (A.type === 'chassis') {
    const s = big, hg = Math.min((A.hg || 32) * s, bLen - 9);
    // magazine first: it goes up into its well
    if (!A.take) {
      const ml = (magPart === 'mg_ext' ? 12.5 : 8.5) * s, q = [10, 0.6, 18.5, 0.6, 17.6, 1 + ml, 9.4, 1 + ml];
      P('acc', S3([q[0], q[1], 0, q[2], q[3], 0, q[4], q[5], 0.5, q[6], q[7], 0.5])); Rc('acc', 9.0, 0.7 + ml, 9.1, 0.95, 0.35);
      K(3, (c) => { const n = magPart === 'mg_ext' ? 6 : 4; if (A.amr) { gdPath(c, [11.4, 3.4, 16.8, 3.4, 16.3, ml - 0.6, 11.0, ml - 0.6, 11.4, 3.4]); c.strokeStyle = gdK(0.45); c.lineWidth = 0.24; c.stroke(); gdGroove(c, [11.5, 3.6, 16.2, ml - 0.8], 0.24, 0.4); gdGroove(c, [16.6, 3.6, 11.2, ml - 0.8], 0.24, 0.4); } else gdRibs(c, q, 0.36, 0.86, n, 0.14, 0.26); gdText(c, 10.2, 0.45 + ml, 0.7, A.elr ? '7' : A.big ? '5' : gunId === 'vantage' ? '4' : '5'); });
      if (magPart === 'mg_quick') Ln('#d6a12a', [11.5, ml - 1.6, 13.5, ml - 0.2, 15.5, ml - 1.6], 0.6);
    }
    // grip
    P('furn', S3([-2.6, 0.4, 0.3, 3.4, 0.4, 0.3, 2.6, 3.2, 1.6, 1.9, 6.2 * s, 2.5, 1.3, 10.3 * s, 0.9, -5.2, 10.7 * s, 1.1, -4.6, 7 * s, 3, -2.7, 3.4, 2]));
    K(4, (c) => { gdStipple(c, S3([-2.0, 3.6, 0.8, 1.7, 3.6, 0.8, 1.3, 6.4 * s, 1, 0.7, 9.3 * s, 0.7, -4.0, 9.6 * s, 0.7, -3.6, 6.8 * s, 1.4]), 0.58, 9); gdScrew(c, -1.0, 2.2, 0.38, 'hex'); });
    // adjustable stock
    const thin = stock === 'st_skel', bx = -31 * s, chk = (stock === 'st_cheek' ? -7.8 : -6.6) * s, chh = (stock === 'st_cheek' ? 3.0 : 1.9) * s;
    if (!thin) P('furn', S3([-29.4 * s, 6.2 * s, 0.4, -29.4 * s, 8.3 * s, 0.4, -1.4, 1.5, 0.3, -1.4, -0.3, 0.3])); else Ln('#1c1f23', [-28.8 * s, 7.5 * s, -1.6, 0.4], 0.9);
    if (support !== 'sp_bag' && support !== 'sp_rearbag' && (stock === 'st_chassis' || A.amr || A.elr)) { Rc('metal', -30.6 * s, 8.0 * s, 1.5, 4.9, 0.4, { mono: 1 }); Rc('rubber', -31.3 * s, 12.6 * s, 2.8, 0.9, 0.3); }
    [-19.4 * s, -12.4 * s].forEach((x) => Rc('metal', x, chk + chh - 0.6, 0.9, -4.2 * s - chk - chh + 1.0, 0.2)); // the two posts under the cheek rest
    Rc('furn', bx, -4.2 * s, 29 * s, thin ? 1.5 : 2.4, 0.5);
    K(4, (c) => { if (!thin) for (let i = 0; i < 6; i++) gdSlot(c, -26 * s + i * 2.9 * s, -3.4 * s, 1.5, 0.75, 0.35); gdScrew(c, -7.4 * s, -3.2 * s, 0.42, 'hex'); });
    Rc('acc', -22 * s, chk, 13 * s, chh, 0.8); K(4, (c) => { gdGroove(c, [-21 * s, chk + chh * 0.66, -10 * s, chk + chh * 0.66], 0.16, 0.42); });
    P('furn', S3([bx, -5.2 * s, 0.4, -28.6 * s, -5.2 * s, 0.6, -28.6 * s, 8.4 * s, 0.6, bx, 8.4 * s, 0.4]));
    K(4, (c) => { const x = -29.8 * s; [-3.6, 6.8].forEach((y) => gdScrew(c, x, y * s, 0.45, 'hex')); gdSlot(c, x - 0.5, -0.6 * s, 1.0, 4.2 * s, 0.5); });
    Rc('rubber', -32.6 * s, -5.4 * s, 1.8, 14 * s, 0.6); K(4, (c) => { for (let y = -4.4 * s; y < 7.6 * s; y += 1.3) { c.fillStyle = gdW(0.1); c.fillRect(-32.5 * s, y, 1.1, 0.3); } });
    stockBack = -32.6 * s;
    Rc('metal', -3.2, -4.4 * s, 3.8, 5.4, 0.5); K(4, (c) => { gdScrew(c, -1.4, -3.3 * s, 0.5, 'pin'); gdScrew(c, -1.4, -0.3, 0.5, 'pin'); gdGroove(c, [-2.9, -1.7 * s, -0.1, -1.7 * s], 0.18, 0.5); });
    Rc('metal', -2.6, -5.4 * s, 3.2, 1.9 * s, 0.7); K(4, (c) => gdCuts(c, -2.0, -0.5, -5.1 * s, 1.3 * s, 0.5, 0, 0.18)); // the back of the bolt
    // forend tube with slots
    Rc('furn', 26, -6.0 * s, hg, 5.4 * s, 0.9);
    const pitch = gunId === 'northwind' ? 5.2 : 6.5;
    K(2.3, (c) => gdGroove(c, [27, -1.55 * s, 25.4 + hg, -1.55 * s], 0.16, 0.36));
    for (let x = 30, i = 0; x < 26 + hg - 5; x += pitch, i++) {
      if (gunId === 'aria') P('rubber', S3([x + 1.0, -5.0 * s, 0.5, x + 5.4, -5.0 * s, 0.5, x + 4.4, -2.2 * s, 0.5, x, -2.2 * s, 0.5]));
      else if (gunId === 'northwind') { const yy = (i % 2 ? -3.0 : -4.2) * s; P('rubber', S3([x, yy, 0.15, x + 0.8, yy - 0.95, 0.15, x + 3.2, yy - 0.95, 0.15, x + 4, yy, 0.15, x + 3.2, yy + 0.95, 0.15, x + 0.8, yy + 0.95, 0.15])); }
      else if (gunId === 'vantage') P('rubber', S3([x + 0.9, -4.5 * s, 0.4, x + 4.6, -4.5 * s, 0.4, x + 3.7, -3.0 * s, 0.4, x, -3.0 * s, 0.4]));
      else if (gunId === 'anvil') C('rubber', x + 2, -3.4 * s, 1.15);
      else Rc('rubber', x, -4.1 * s, 4.2, 1.3 * s, 0.6);
    }
    K(3, (c) => {
      const e = 26 + hg; if (A.amr) for (let x = 30.4; x < e; x += 6.5) { gdScrew(c, x - 1.6, -5.4 * s, 0.4, 'hex'); gdScrew(c, x - 1.6, -1.1 * s, 0.4, 'hex'); }
      else { gdScrew(c, 27.6, -1.0 * s, 0.36, 'torx'); gdScrew(c, e - 1.5, -1.0 * s, 0.36, 'torx'); gdScrew(c, e - 1.5, -5.2 * s, 0.36, 'torx'); }
      if (A.elr) { c.fillStyle = '#c9a24a'; c.fillRect(e - 0.75, -5.8 * s, 0.4, 5.0 * s); }
      if (gunId === 'vantage' || gunId === 'aria' || gunId === 'northwind') gdRail(c, 36, e - 2, -0.95 * s, 0.55, 1.6);
    });
    hgEnd = 26 + hg; foreBot = -0.6 * s;
    guard(1.0, 1.05); blade(6.15, 0.8, 2.5);
    P('metal', A.take ? S3([0, -5.6 * s, 0.9, 26, -5.6 * s, 0.5, 26, 1.0 * s, 0.7, 0, 1.0 * s, 0.7]) : S3([0, -5.6 * s, 0.9, 26, -5.6 * s, 0.5, 26, 0.6 * s, 0.7, 20.2, 1.0 * s, 0.4, 19.5, 2.2, 0.3, 9.1, 2.2, 0.3, 8.6, 1.0 * s, 0.5, 0, 1.0 * s, 0.7]));
    Rc('acc', 1, -6.5 * s, 24, 1.15, 0.2); // top rail
    K(2.3, (c) => {
      gdRail(c, 1.4, 24.8, -6.5 * s, 1.0); gdGroove(c, [0.4, -1.45 * s, 25.7, -1.45 * s], 0.18, 0.5);
      if (A.take) { gdPort(c, 11, -4.7 * s, 8.4, 2.0 * s, { open: 0.5, brass: 1 }); }
      else { gdPort(c, 10.2, -4.75 * s, 7.8, 2.1 * s, { flute: A.big || gunId === 'vantage' || bolt }); c.fillStyle = gdK(0.6); gdRR(c, 18.4, -3.75 * s, 4.2, 0.9 * s, 0.4); c.fill(); }
      gdScrew(c, 2.6, -3.6 * s, 0.52, 'hex'); gdScrew(c, 24.2, -3.6 * s, 0.52, 'hex'); gdScrew(c, 24.2, -0.4, 0.46, 'torx');
      gdGroove(c, [5.4, -5.2 * s, 5.4, -1.7 * s], 0.14, 0.3); gdSlot(c, 6.6, -2.7 * s, 1.9, 0.7, 0.3, '#50575f'); c.fillStyle = '#d2452f'; c.beginPath(); c.arc(8.95, -2.35 * s, 0.22, 0, TAU); c.fill();
      if (!A.take) { gdGroove(c, [9.6, 1.1, 19.0, 1.1], 0.16, 0.4); c.fillStyle = '#4a515a'; gdRR(c, 8.1, 0.1, 0.8, 1.5, 0.3); c.fill(); c.strokeStyle = gdK(0.6); c.lineWidth = 0.14; c.stroke(); }
    });
    if (A.take) { // the collar that lets the barrel off: a knurled ring with a cam lever and lining-up marks
      Rc('acc', 24.3, -6.6, 2.8, 7.9, 0.5); K(3, (c) => { gdKnurl(c, 24.4, -6.4, 2.6, 7.5, 15); c.fillStyle = '#c9a24a'; c.fillRect(24.3, -2.9, 2.8, 0.34); }); Rc('metal', 27.4, -1.6, 5.2, 1.0, 0.45); K(4, (c) => gdScrew(c, 28.2, -1.1, 0.34, 'hex'));
    }
    if (A.amr) { P('metal', S3([4, -6.5 * s, 0, 8, -10.5 * s, 1.6, 18, -10.5 * s, 1.6, 22, -6.5 * s, 0, 20.5, -6.5 * s, 0, 17, -9.3 * s, 1, 9, -9.3 * s, 1, 5.5, -6.5 * s, 0])); K(4, (c) => gdCuts(c, 9.6, 16.8, -10.4 * s, 0.9, 0.9, 0, 0.24)); }
    if (mark) K(5, (c) => mark(c, { s, hgEnd: 26 + hg, stock }));
    if (!A.take) { Ln('#2b2f35', gdOpen([20, -3.2, 0, 19.2, -1.2, 1.4, 17.7, 1.2, 0]), 1.0 * s); C('metal', 17.4, 1.8, 1.25 * s); K(4, (c) => { if (A.big) gdDial(c, 17.4, 1.8, 1.25 * s, 14); c.fillStyle = gdW(0.5); c.beginPath(); c.ellipse(17.0, 1.25, 0.34, 0.2, -0.7, 0, TAU); c.fill(); gdScrew(c, 20, -3.25, 0.5, 'pin'); }); }
    else {
      Ln('#2b2f35', gdOpen([8, -3.2, 0, 7.6, -1.6, 1, 6.6, -0.2, 0]), 0.9); C('metal', 6.4, 0.3, 1.0); K(4, (c) => { gdDial(c, 6.4, 0.3, 1.0, 12); gdScrew(c, 8, -3.2, 0.46, 'pin'); });
      if (act === 'ac_ib_breech') { Ln('#3a3f46', gdOpen([10.2, 1.0, 0, 11.0, 5.6, 1.6, 8.6, 7.6, 2, 2.4, 6.2, 1.4, 2.0, 4.6, 0]), 0.9); C('#d6a12a', 10.4, 1.6, 0.55); } // the long loading lever round the trigger guard
    }
    rx1 = 26;
    cuff = { x: 1.8, y: -4.4 * s, len: 6.6 };
  } else if (A.type === 'ar') {
    const s = big, hg = Math.min((A.hg || 30) * s, bLen - 9);
    // magazine first: it goes up into its well
    if (magPart === 'mg_drum') { // a round drum under a short neck
      Rc('acc', 10.2, 2.0 * s, 7, 3.9 * s, 0.4); C('acc', 13.7, 2.5 * s + 8.0, 5.0); C('rubber', 13.7, 2.5 * s + 8.0, 1.5); Rc('metal', 13.2, 2.5 * s + 2.6, 1.0, 1.4, 0.3);
      K(4, (c) => { const y = 2.5 * s + 8.0; c.strokeStyle = gdK(0.4); c.lineWidth = 0.22; [4.2, 2.6].forEach((r) => { c.beginPath(); c.arc(13.7, y, r, 0, TAU); c.stroke(); }); for (let i = 0; i < 10; i++) { const a = i * TAU / 10; gdGroove(c, [13.7 + Math.cos(a) * 2.8, y + Math.sin(a) * 2.8, 13.7 + Math.cos(a) * 4.0, y + Math.sin(a) * 4.0], 0.3, 0.4); } gdScrew(c, 13.7, y, 0.6, 'hex'); });
    } else {
      const ml = (magPart === 'mg_ext' ? 14 : 10) * s, y0 = 2.5 * s;
      if (A.mag === 'curved') { // a polymer magazine: a gentle curve, a window that shows the brass
        const L = [], Rr = [], at = (t) => 0.55 * t + 0.45 * t * t; for (let i = 0; i <= 8; i++) { const t = i / 8, u = at(t); L.push(10 + 2.4 * u, y0 + (ml + 0.8) * t); Rr.unshift([16.3 + 2.1 * u, y0 + ml * t]); }
        P('acc', [10, 1.2 * s, ...L, ...Rr.flat(), 16.3, 1.2 * s]); P('acc', S3([11.9, y0 + ml + 0.2, 0.4, 18.7, y0 + ml - 0.7, 0.4, 19.0, y0 + ml + 0.3, 0.4, 12.1, y0 + ml + 1.3, 0.4]));
        K(3, (c) => { for (let i = 0; i < 6; i++) { const t = 0.52 + i * 0.07, u = at(t); gdGroove(c, [10.9 + 2.4 * u, y0 + (ml + 0.7) * t, 15.6 + 2.1 * u, y0 + (ml + 0.1) * t], 0.3, 0.45); }
          for (let i = 0; i < 4; i++) { const t = 0.16 + i * 0.075, u = at(t), x = 14.1 + 2.1 * u, y = y0 + ml * t; gdSlot(c, x, y, 1.5, 0.62, 0.2, '#15110a'); c.fillStyle = '#c9973c'; c.fillRect(x + 0.12, y + 0.16, 1.1, 0.34); } gdGroove(c, [11.6 + 0.3, y0 + 1.4, 12.2 + 0.5, y0 + ml * 0.5], 0.2, 0.35); });
      } else {
        const q = [10, y0 - 1.2 * s, 17, y0 - 1.2 * s, 17.6, y0 + ml * 0.85, 10.8, y0 + ml * 0.85]; P('acc', S3([q[0], q[1], 0, q[2], q[3], 0, q[4], q[5], 0.4, q[6], q[7], 0.4])); Rc('acc', 10.4, y0 + ml * 0.85 - 0.3, 7.7, 0.9, 0.3);
        K(3, (c) => { [[11.6, 12.0], [13.6, 14.0], [15.5, 15.9]].forEach((x) => gdGroove(c, [x[0], y0 + 1.6, x[1], y0 + ml * 0.85 - 1.2], 0.5, 0.42)); for (let i = 0; i < 4; i++) { c.fillStyle = gdK(0.7); c.beginPath(); c.arc(16.75, y0 + 2.6 + i * 1.5, 0.22, 0, TAU); c.fill(); } });
      }
      if (magPart === 'mg_quick') Ln('#d6a12a', [12.5, ml - 0.2, 14.5, ml + 1.2, 16.5, ml - 0.2], 0.6);
    }
    P('furn', S3([-1.7, 2.0 * s, 0, 3.4, 2.0 * s, 0, 2.9, 4.0 * s, 1.4, 1.8, 6.6 * s, 2, 1.0, 10.7 * s, 0.9, -4.9, 11.1 * s, 1.0, -4.2, 7.4 * s, 3, -2.7, 4.4 * s, 1.4]));
    K(4, (c) => { gdStipple(c, S3([-2.1, 4.8 * s, 0.7, 1.7, 4.8 * s, 0.7, 1.0, 7 * s, 1, 0.4, 9.7 * s, 0.7, -3.8, 10.0 * s, 0.7, -3.3, 7.4 * s, 1.4]), 0.58, 9); });
    // buffer tube and stock
    Rc('metal', -22 * s, -4.6 * s, 22.5 * s, 2.3, 1.0); K(4, (c) => { for (let x = -8.2 * s; x < -2.5; x += 1.5) gdSlot(c, x, -3.3 * s, 0.65, 0.65, 0.33); gdKnurl(c, -1.7, -4.7 * s, 1.2, 2.5, 7); });
    const thin = stock === 'st_skel';
    P('furn', thin ? S3([-27 * s, -5.4 * s, 0.3, -10, -5.4 * s, 0.8, -10, -1.8 * s, 1, -23 * s, -1.4 * s, 1.6, -24.4 * s, 5.8 * s, 0.6, -27 * s, 5.8 * s, 0.3]) : S3([-27 * s, -5.6 * s, 0.3, -9, -5.6 * s, 1, -9, -1.4 * s, 0.9, -14, -1.0 * s, 3, -22.6 * s, 6 * s, 1.4, -27 * s, 6 * s, 0.3]));
    K(4, (c) => {
      if (!thin) { gdGroove(c, [-25.6 * s, -1.4 * s, -15, -1.9 * s, -10.2, -2.2 * s], 0.2, 0.45); for (let i = 0; i < 4; i++) gdGroove(c, [-25.2 * s, (0.4 + i * 1.3) * s, (-17.0 - i * 1.55) * s, (0.4 + i * 1.3) * s], 0.34, 0.4); gdSlot(c, -13.4, -4.6 * s, 1.3, 1.3, 0.65, '#3b4148'); gdScrew(c, -20.4 * s, -3.6 * s, 0.42, 'hex'); }
      else { for (let i = 0; i < 4; i++) gdSlot(c, -22.4 * s + i * 2.8, -4.4 * s, 1.8, 1.6 * s, 0.4); gdScrew(c, -25.6 * s, 4.4 * s, 0.42, 'hex'); }
    });
    if (stock === 'st_cheek') { Rc('acc', -22 * s, -7.6 * s, 11, 2.4 * s, 0.7); K(4, (c) => { [-20.6 * s, -13.6 * s].forEach((x) => gdScrew(c, x, -6.2 * s, 0.4, 'hex')); }); }
    if (stock === 'st_chassis') { if (support !== 'sp_bag') Rc('metal', -26 * s, 5.6 * s, 1.4, 5.0, 0.4, { mono: 1 }); Rc('acc', -22 * s, -7.2 * s, 11, 1.9 * s, 0.6); K(4, (c) => { [-20.6 * s, -13.6 * s].forEach((x) => gdScrew(c, x, -6.2 * s, 0.4, 'hex')); }); }
    Rc('rubber', -28.4 * s, -5.7 * s, 1.7, 11.8 * s, 0.6); K(4, (c) => { for (let y = -4.8 * s; y < 5.2 * s; y += 1.25) { c.fillStyle = gdW(0.1); c.fillRect(-28.3 * s, y, 1.0, 0.3); } });
    stockBack = -28.4 * s;
    guard(2.6 * s, 0.98 * s); blade(6.75, 2.4 * s, 2.3 * s);
    // the fore-end, with its slots
    Rc('furn', 21, -5.9 * s, hg, 5.2 * s, 0.9);
    const lark = A.mag === 'curved';
    for (let x = 24.5; x < 21 + hg - 5; x += 6) { Rc('rubber', x, (lark ? -3.7 : -4.2) * s, 3.8, 1.0 * s, 0.5); if (!lark) Rc('rubber', x + 0.7, -2.3 * s, 2.4, 0.7 * s, 0.35); }
    K(3, (c) => { const e = 21 + hg; gdGroove(c, [22, -5.0 * s, e - 0.6, -5.0 * s], 0.15, 0.34); gdGroove(c, [22, -1.4 * s, e - 0.6, -1.4 * s], 0.15, 0.34); gdScrew(c, 22.5, -1.05 * s, 0.34, 'torx'); gdScrew(c, 22.5, -5.4 * s, 0.3, 'torx'); gdScrew(c, e - 1.3, -1.05 * s, 0.34, 'torx'); if (lark) for (let x = 24.9; x < e - 5; x += 6) gdCuts(c, x, x + 3, -2.3 * s, 0.6, 0.5, 0, 0.18, 0.4); });
    // upper and lower receivers
    P('metal', S3([0, -1.3 * s, 0, 21, -1.3 * s, 0, 21, 0.9 * s, 0.6, 18.2, 1.5 * s, 0.6, 17.8, 3.3 * s, 0.3, 9.6, 3.3 * s, 0.3, 9.3, 2.7 * s, 0.3, 2, 2.6 * s, 1.2, -0.6, 2.3 * s, 0.4, 0, 0.8 * s, 0.8]));
    Rc('metal', -1.6, -5.7 * s, 2.6, 1.2 * s, 0.3); // charging handle
    P('metal', S3([0, -5.8 * s, 0.6, 21, -5.8 * s, 0.4, 21, -1.2 * s, 0.3, 0, -1.2 * s, 0.6]));
    Rc('acc', 1, -6.6 * s, 19.5 + hg, 1.0, 0.2);
    K(2.3, (c) => {
      gdRail(c, 1.3, 20.2 + hg, -6.6 * s, 0.95); gdPort(c, 8.4, -4.7 * s, 6.4, 1.85 * s, { open: 0.86 });
      gdPath(c, S3([8.6, -2.5 * s, 0.1, 14.6, -2.5 * s, 0.1, 14.4, -1.6 * s, 0.3, 8.8, -1.6 * s, 0.3]), true); c.fillStyle = gdK(0.28); c.fill(); c.strokeStyle = gdW(0.14); c.lineWidth = 0.12; c.stroke(); // the dust cover, hanging open
      gdPath(c, S3([7.9, -4.4 * s, 0.2, 7.9, -2.7 * s, 0.2, 6.6, -2.9 * s, 0.6, 7.0, -4.2 * s, 0.4]), true); c.fillStyle = gdW(0.1); c.fill(); c.strokeStyle = gdK(0.45); c.lineWidth = 0.15; c.stroke(); // throws the brass clear
      c.beginPath(); c.arc(4.4, -3.4 * s, 1.05, 0, TAU); c.fillStyle = '#434a52'; c.fill(); c.strokeStyle = gdK(0.6); c.lineWidth = 0.2; c.stroke(); gdDial(c, 4.4, -3.4 * s, 1.0, 14); gdScrew(c, 4.4, -3.4 * s, 0.42, 'pin');
      gdGroove(c, [17.4, -5.4 * s, 17.4, -1.6 * s], 0.16, 0.4); gdScrew(c, 1.5, -0.45 * s, 0.5, 'pin'); gdScrew(c, 19.3, -0.35 * s, 0.55, 'pin');
      gdSlot(c, 9.6, -0.8 * s, 1.6, 0.9, 0.3, '#50575f'); gdCuts(c, 9.9, 10.9, -0.7 * s, 0.7, 0.3, 0, 0.1); // magazine release
      gdScrew(c, 3.6, 0.7 * s, 0.6, 'pin'); c.fillStyle = '#7b838d'; c.strokeStyle = gdK(0.6); c.lineWidth = 0.12; gdRR(c, 3.4, 0.45 * s, 2.5, 0.52, 0.25); c.fill(); c.stroke(); c.fillStyle = '#d2452f'; c.beginPath(); c.arc(5.3, -0.35 * s, 0.2, 0, TAU); c.fill(); c.fillStyle = gdW(0.6); c.beginPath(); c.arc(2.0, 0.75 * s, 0.17, 0, TAU); c.fill();
      gdCuts(c, -1.3, -0.4, -5.4 * s, 0.8 * s, 0.35, 0, 0.13); gdCuts(c, 10.4, 17.0, 2.55 * s, 0.55 * s, 0.8, 0, 0.2, 0.4);
    });
    if (mark) K(5, (c) => mark(c, { s, stock }));
    hgEnd = 21 + hg; foreBot = -0.7 * s;
    rx1 = 21;
    cuff = { x: -25.6 * s, y: -4.9 * s, len: 6.6 };
  } else if (A.type === 'svd') {
    const sk = stock === 'st_skel';
    const ol20 = magPart === 'mg_ol_20', ml = magPart === 'mg_ext' ? 12 : ol20 ? 13.6 : 8.5, mq = [10.5, 0.6, 18, 0.6, 20.2 + (ol20 ? 2 : 0), 1.2 + ml, 13 + (ol20 ? 1.8 : 0), 1.6 + ml];
    { const L = [], Rr = [], e = (t) => 0.5 * t + 0.5 * t * t; for (let i = 0; i <= 8; i++) { const t = i / 8, u = e(t); L.push(lerp(mq[0], mq[6], u), lerp(mq[1], mq[7], t)); Rr.unshift([lerp(mq[2], mq[4], u), lerp(mq[3], mq[5], t)]); } P('acc', L.concat(Rr.flat()));
      const pt = (a, t) => { const u = e(t); return [lerp(lerp(mq[0], mq[6], u), lerp(mq[2], mq[4], u), a), lerp(lerp(mq[1], mq[7], t), lerp(mq[3], mq[5], t), a)]; };
      K(3, (c) => { // pressed ribs, as on a stamped steel magazine
        const n = ol20 ? 5 : magPart === 'mg_ext' ? 4 : 3; for (let i = 0; i < n; i++) { const a = 0.26 + i * (0.62 / n), p = pt(0.16, a), q = pt(0.84, a - 0.02); gdGroove(c, [p[0], p[1], q[0], q[1]], 0.62, 0.4); }
        const f = []; for (let i = 0; i <= 6; i++) { const p = pt(0.9, 0.2 + i * 0.12); f.push(p[0], p[1]); } gdGroove(c, f, 0.18, 0.4); const g0 = pt(0, 0.93), g1 = pt(1, 0.93); gdGroove(c, [g0[0], g0[1], g1[0], g1[1]], 0.2, 0.55); });
      if (magPart === 'mg_quick') Ln('#d6a12a', [14, ml - 0.9, 16, ml + 0.6, 18.4, ml - 1.0], 0.6); }
    if (stock === 'st_ol_fold') {
      // a steel tube stock folding along the side: separate pistol grip, top tube, lower strut, butt plate
      P('poly', S3([-1.0, 1.0, 0, 1.6, 1.0, 0, 0.6, 4, 1.5, -2.4, 9.3, 0.9, -7.8, 9.7, 0.9, -6.6, 5, 2, -5.6, 1.0, 0.6])); K(4, (c) => { gdStipple(c, S3([-5.0, 3.2, 0.7, -0.6, 3.2, 0.7, -2.9, 8.6, 0.7, -6.8, 8.9, 0.7]), 0.58, 4); });
      Ln('#1f2226', [-6.6, 2.4, -33.4, 7.0], 1.15); Ln('#1f2226', [-6.2, 2.6, -5.2, 0.6], 1.0);
      Rc('metal', -33.9, -3.4, 34.2, 1.5, 0.7);
      Rc('acc', -27.5, -4.8, 10.5, 1.7, 0.6); K(4, (c) => { gdCuts(c, -26.6, -18, -4.5, 0.8, 0.9, 0, 0.2); });
      P('acc', S3([-35.4, -3.8, 0.4, -32.6, -3.8, 0.5, -32.2, 8.4, 0.6, -35.0, 8.8, 0.4]));
      C('metal', -0.4, -1.2, 1.3); K(4, (c) => { gdScrew(c, -0.4, -1.2, 0.7, 'slot'); gdScrew(c, -33.8, -2.6, 0.36, 'slot'); gdScrew(c, -33.5, 7.2, 0.36, 'slot'); });
      Rc('rubber', -36.6, -3.6, 1.6, 12.4, 0.5);
      stockBack = -36.6;
      cuff = { x: -31.2, y: -1.7, len: 5.4 }; // strapped under the top tube
    } else if (stock === 'st_ol_poly') {
      // the later black stock: a smaller thumbhole, a cheek riser on two screws, a thick rubber butt
      P('poly', S3([0.6, -2.2, 0, -9, -1.4, 5, -15, -2.5, 3, -33, -2.9, 0, -36.6, -2.9, 0.2, -36.6, 8.3, 0.3, -33, 8.7, 1.4, -20, 4.6, 3, -14.6, 3.8, 2, -8.5, 9.6, 1.3, -3.6, 9.0, 1.2, -1.2, 1.6, 1.6, 0.6, 1.2, 0]), { hole: roundPts([-28.6, -0.3, -16.8, 0.1, -17.4, 2.6, -29.4, 5.0], 1.2, 3) });
      P('acc', S3([-30.6, -2.6, 0.3, -29.9, -6.1, 1, -16.9, -5.8, 1, -16.0, -2.3, 0.3])); K(4, (c) => { gdScrew(c, -27.4, -4.4, 0.5, 'slot'); gdScrew(c, -19.6, -4.2, 0.5, 'slot'); });
      Rc('rubber', -38.4, -3.2, 2.3, 12.0, 0.7);
      stockBack = -38.4;
      cuff = { x: -35.4, y: 1.2, len: 5.4 };
    } else {
      // thumbhole wooden stock with a cut-out
      P('furn', S3([0.6, -2.2, 0, -9, -1.4, 6, -34, -3.4, 0, -36.4, -3.2, 0.2, -36.6, 8.2, 0.3, -33, 8.6, 1.4, -13, 3.8, 2.6, -8.5, 9.6, 1.3, -3.6, 9.0, 1.2, -1.2, 1.6, 1.6, 0.6, 1.2, 0]), { hole: roundPts(sk ? [-29, -0.6, -14, -0.2, -15, 2.8, -30, 5.4] : [-27, 0.2, -15, 0.4, -16, 2.6, -28, 4.6], 1, 4) });
      if (stock === 'st_cheek' || stock === 'st_chassis') { P('acc', S3([-30.2, -2.9, 0.3, -29, -6.0, 1.1, -15, -5.6, 1.1, -13.8, -2.0, 0.3])); K(4, (c) => { gdScrew(c, -26.4, -4.2, 0.42, 'slot'); gdScrew(c, -17.6, -3.9, 0.42, 'slot'); }); }
      if (stock === 'st_chassis' && support !== 'sp_bag') Rc('metal', -31, 8.3, 1.3, 4.4, 0.4, { mono: 1 });
      Rc('rubber', -37.8, -3.3, 1.7, 11.9, 0.6);
      stockBack = -37.8;
      cuff = { x: -35.2, y: 1.2, len: 5.4 };
    }
    if (stock !== 'st_ol_fold') K(4, (c) => { gdChecker(c, [-7.9, 8.6, -9.6, 6.2, -7.2, 4.0, -3.0, 3.6, -4.1, 8.1], 0.72, 0.6); for (let y = -1.6; y < 7.4; y += 1.3) { c.fillStyle = gdW(0.1); c.fillRect(stockBack + 0.1, y, 1.0, 0.3); } });
    guard(1.1, 1.05); blade(6.75, 0.9, 2.5);
    P('metal', S3([0, -5.2, 0.6, 3, -6.2, 0.8, 22, -6.2, 0.8, 26, -5.0, 0.5, 26, 1.0, 0.4, 20.2, 1.2, 0.2, 20, 2.0, 0.2, 9.6, 2.0, 0.2, 9.4, 1.2, 0.2, 0, 1.2, 0.5]));
    K(2.3, (c) => {
      gdGroove(c, [0.4, -3.75, 25.6, -3.75], 0.2, 0.55); for (let x = 4.4; x < 11; x += 1.35) gdGroove(c, [x, -5.8, x, -4.5], 0.34, 0.36); // the pressed cover over the action
      gdPort(c, 12.6, -5.5, 8.2, 1.55, { open: 0.86 }); c.fillStyle = '#7b838d'; gdRR(c, 18.6, -5.35, 1.0, 1.9, 0.4); c.fill(); c.strokeStyle = gdK(0.65); c.lineWidth = 0.16; c.stroke();
      // the big safety lever: down is fire
      gdPath(c, S3([4.6, -3.2, 0.4, 5.8, -3.4, 0.5, 14.9, -2.2, 0.5, 15.1, -1.55, 0.3, 6, -2.1, 0.6, 4.8, -2.3, 0.4]), true); c.fillStyle = '#5a616a'; c.fill(); c.strokeStyle = gdK(0.65); c.lineWidth = 0.16; c.stroke(); gdScrew(c, 5.3, -2.8, 0.4, 'pin'); gdCuts(c, 13.2, 14.6, -2.2, 0.55, 0.36, 0, 0.12);
      [[1.4, -2.8], [1.4, 0.2], [8.2, 0.3], [21.8, 0.2], [24.6, -2.6]].forEach((q) => gdScrew(c, q[0], q[1], 0.38, 'pin')); gdGroove(c, [9.4, 0.9, 20.2, 0.9], 0.14, 0.4); c.fillStyle = '#4a515a'; gdRR(c, 8.4, 0.7, 0.8, 1.4, 0.3); c.fill(); c.strokeStyle = gdK(0.6); c.lineWidth = 0.14; c.stroke();
    });
    if (scId0 !== 'pso') K(4, (c) => gdRail(c, 4, 21, -6.2, 0.7));
    if (A.short) {
      Rc('furn', 25.8, -5.6, 12.2, 5.0, 0.9); K(4, (c) => { [28, 31.4, 34.8].forEach((x) => gdGroove(c, [x, -4.4, x, -1.7], 0.5, 0.42)); gdScrew(c, 36.8, -3.0, 0.36, 'slot'); }); hgEnd = 38; foreBot = -0.8;
    } else {
      Rc('metal', 26, -6.6, 22, 1.3, 0.5); Rc('furn', 26, -5.6, 24, 4.6, 0.8); for (let x = 30; x < 48; x += 4.5) Rc('rubber', x, -4.4, 2.8, 1.0, 0.5);
      K(4, (c) => { gdGroove(c, [26.6, -2.6, 49.4, -2.6], 0.18, 0.4); gdGroove(c, [27.6, -5.3, 27.6, -1.3], 0.16, 0.4); gdScrew(c, 28.6, -1.8, 0.32, 'slot'); }); hgEnd = 50; foreBot = -1.0;
    }
    if (mark) K(5, (c) => { c.save(); c.translate(0, 1.0); mark(c, { stock }); c.restore(); });
    if (support === 'sp_hs_grip') { Rc('metal', 29.8, -1.3, 5.4, 0.9, 0.3); P('acc', S3([30.5, -0.6, 0, 34.4, -0.6, 0, 33.8, 7.6, 0.8, 31.0, 7.6, 0.8])); K(4, (c) => { for (let y = 1.4; y < 7; y += 1.1) gdGroove(c, [31.2, y, 33.7, y], 0.3, 0.45); }); }
    rx1 = 26;
    sling = [hgEnd - 6, foreBot, -29.4, 7.2];
  }

  // barrel
  let tip;
  if (A.type !== 'rail') {
    const bx0 = rx1 - 0.5, r0 = bR * 1.25, r1 = barrelPart === 'br_heavy' || barrelPart === 'br_carbon' ? bR * 1.2 : bR * 0.88, B0 = sh.length; // (what is pushed from here to B1 lies under the rest)
    tip = bx0 + bLen; const tp = tip, flutes = (A.heavy || 1) > 1.25 || barrelPart === 'br_heavy' || gunId === 'halden' || gunId === 'marrow' && barrelPart !== 'br_carbon';
    P(barrelPart === 'br_carbon' ? 'carbon' : 'metal', A.can || A.type === 'svd' ? [bx0, by - r0, tip, by - r1, tip, by + r1, bx0, by + r0] : [bx0, by - r0, hgEnd + 1.6, by - r0 * 0.99, hgEnd + 2.6, by - r1 * 1.06, tip - 0.3, by - r1, tip, by - r1 * 0.82, tip, by + r1 * 0.82, tip - 0.3, by + r1, hgEnd + 2.6, by + r1 * 1.06, hgEnd + 1.6, by + r0 * 0.99, bx0, by + r0], { under: true });
    K(2.3, (c) => {
      c.fillStyle = gdW(0.1); c.fillRect(hgEnd + 3, by - r1 * 0.62, Math.max(0, tp - hgEnd - 5.6), r1 * 0.2);
      if (flutes && barrelPart !== 'br_carbon' && !A.can && barrelPart !== 'br_flute') gdFlutes(c, hgEnd + 4, tp - 6, [by - r1 * 0.3, by + r1 * 0.42], r1 * 0.34);
      if (barrelPart === 'br_flute') { for (let x = hgEnd + 3; x < tp - 7; x += 2.3) gdGroove(c, [x, by + r1 * 0.8, x + 2.6, by - r1 * 0.8], 0.42, 0.5); }
      if (!A.can && !A.mod && muzzle === 'mz_none' && !A.amr && !A.military && A.type !== 'svd') { gdKnurl(c, tp - 2.3, by - r1 * 0.95, 1.9, r1 * 1.9, 9); gdGroove(c, [tp - 2.5, by - r1, tp - 2.5, by + r1], 0.18, 0.6); }
      if (A.military) gdGroove(c, [tp - 0.8, by - r1, tp - 0.8, by + r1], 0.16, 0.5);
    }); sh[sh.length - 1].under = true;
    if (A.military) { Rc('metal', tip - 5.2, by - r1 * 1.25, 3.4, r1 * 2.5, 0.3); P('metal', S3([tip - 4.4, by - r1, 0, tip - 3.6, by - r1 - 1.9, 0.3, tip - 2.9, by - r1 - 1.9, 0.3, tip - 2.5, by - r1, 0])); K(4, (c) => gdScrew(c, tp - 3.5, by, 0.3, 'pin')); }
    if (barrelPart === 'br_k_select') { Rc('#c9a24a', bx0 + 2.2, by - r0 * 1.06, 0.9, r0 * 2.12, 0.2); Rc('#c9a24a', bx0 + 3.6, by - r0 * 1.04, 0.45, r0 * 2.08, 0.15); } // the armourer's rings
    if (barrelPart === 'br_long') { Rc('metal', tip - bLen * 0.15, by - r1 * 1.3, 1.6, r1 * 2.6, 0.4); Ln('rgba(255,255,255,0.22)', [tip - bLen * 0.15 + 0.4, by - r1 * 1.1, tip - bLen * 0.15 + 0.4, by + r1 * 0.2], 0.3); } // the collar where the extra length starts
    if (A.type === 'svd' && !A.short) { // the front sight on its tower, and the gas block
      P('metal', S3([tip - 14.2, by + 1.3, 0.2, tip - 13.6, by - 2.6, 0.6, tip - 13.2, by - 4.0, 0.3, tip - 11.6, by - 4.0, 0.3, tip - 11.0, by - 1.4, 0.8, tip - 9.8, by + 1.3, 0.2])); K(4, (c) => { gdScrew(c, tp - 12.4, by - 0.1, 0.36, 'pin'); gdSlot(c, tp - 12.9, by - 3.5, 1.0, 1.2, 0.4); });
      P('metal', S3([48.3, by - 2.9, 0.4, 51.4, by - 2.9, 0.6, 52.6, by - 1.2, 0.5, 52.6, by + 1.5, 0.3, 48.3, by + 1.7, 0.3])); K(4, (c) => gdScrew(c, 49.6, by - 1.9, 0.4, 'slot'));
    }
    if (A.can) {
      const cx0 = tip - 0.5; Rc('metal', cx0, by - 2.15, canLen, 4.3, 1.4, { under: !!A.short });
      const cd = (c) => { const a = Math.max(cx0, A.short ? hgEnd : cx0); gdKnurl(c, a + 0.8, by - 2.05, 2.0, 4.1, 11); for (let x = a + 5.2; x < cx0 + canLen - 4; x += 5) gdGroove(c, [x, by - 2.1, x, by + 2.1], 0.22, 0.5); if (!A.short) for (let x = a + 6.6; x < cx0 + canLen - 5; x += 5) for (let i = 0; i < 2; i++) { c.fillStyle = gdK(0.5); c.beginPath(); c.arc(x + i * 1.6, by - 0.75 + i * 1.5, 0.36, 0, TAU); c.fill(); } if (A.short) gdText(c, a + 5.8, by + 1.6, 0.75, 'VSK-9'); c.fillStyle = gdW(0.08); c.fillRect(a + 1, by - 1.5, cx0 + canLen - a - 2, 0.4); gdGroove(c, [cx0 + canLen - 1.4, by - 2, cx0 + canLen - 1.4, by + 2], 0.2, 0.5); };
      K(2.3, cd); if (A.short) sh[sh.length - 1].under = true;
      if (canLen < A.can) Rc('metal', tip + canLen - 2.4, by - 2.35, 1.8, 4.7, 0.5); tip += canLen - 0.5;
    }
    if (A.mod) { const t2 = tip; Rc('metal', tip - modLen, by - modR, modLen, modR * 2, 1.0); K(3, (c) => { gdKnurl(c, t2 - modLen + 0.6, by - modR, 1.6, modR * 2, 9); for (let x = t2 - modLen + 3.4; x < t2 - 1.6; x += 1.7) { c.fillStyle = gdK(0.5); c.beginPath(); c.arc(x, by - modR * 0.3, 0.3, 0, TAU); c.arc(x + 0.85, by + modR * 0.35, 0.3, 0, TAU); c.fill(); } gdGroove(c, [t2 - 1.0, by - modR, t2 - 1.0, by + modR], 0.18, 0.5); if (modLen > A.mod) gdGroove(c, [t2 - A.mod, by - modR, t2 - A.mod, by + modR], 0.26, 0.6); }); }
    if (act === 'ac_gas') { // the regulator collar where the gas is taken off, with its gold dial on top
      const gr = Math.max(bR * 1.9, A.can ? 2.6 : 0), gx = A.can ? hgEnd - 0.5 : hgEnd - 0.2;
      Rc('metal', gx, by - gr, 2.8, gr * 2, 0.5); C('#d6a12a', gx + 1.4, by - gr - 0.25, 0.6);
    }
    // muzzle device
    const m0 = tip, wrench = (c) => gdCuts(c, m0 + 0.35, m0 + 0.95, by - r1 * 0.9, r1 * 1.8, 0.4, 0, 0.14);
    if (muzzle === 'mz_flash' || (A.type === 'svd' && !A.short && muzzle === 'mz_none')) { Rc('acc', tip, by - r1 * 1.25, 5, r1 * 2.5, 0.4); K(2.3, (c) => { [-0.72, 0, 0.72].forEach((f) => gdSlot(c, m0 + 1.5, by + r1 * f - r1 * 0.2, 3.0, r1 * 0.4, 0.2)); wrench(c); }); tip += 5; }
    else if (muzzle === 'mz_brake' || (A.amr && muzzle === 'mz_none')) { const k = A.amr ? 1.5 : 1, r0 = r1; { const r1 = Math.min(r0, 1.75); P('acc', S3([tip - 0.3, by - r1, 0, tip + 2 * k, by - r1 * 2.1 * k, 0.8, tip + 7 * k, by - r1 * 2.1 * k, 0.5, tip + 7 * k, by + r1 * 2.1 * k, 0.5, tip + 2 * k, by + r1 * 2.1 * k, 0.8, tip - 0.3, by + r1, 0])); K(2.3, (c) => { [2.6, 4.7].forEach((x) => gdSlot(c, m0 + x * k, by - r1 * 1.35 * k, 1.4 * k, r1 * 2.7 * k, 0.4)); gdScrew(c, m0 + 1.5 * k, by, 0.3 * k, 'hex'); gdGroove(c, [m0 + 6.45 * k, by - r1 * 2 * k, m0 + 6.45 * k, by + r1 * 2 * k], 0.18, 0.4); }); } tip += 7 * k; }
    else if (muzzle === 'mz_supl') { Rc('acc', tip - 1, by - 1.75, 17, 3.5, 1.2); K(2.3, (c) => { gdKnurl(c, m0 - 0.3, by - 1.65, 2.2, 3.3, 10); [2.4, 13.4].forEach((x) => gdGroove(c, [m0 + x, by - 1.7, m0 + x, by + 1.7], 0.2, 0.5)); for (let x = 14; x < 15.6; x += 0.5) gdGroove(c, [m0 + x, by - 1.3, m0 + x, by + 1.3], 0.16, 0.4); gdText(c, m0 + 4, by + 0.4, 0.95, 'FEATHERWEIGHT'); }); tip += 16; }
    else if (muzzle === 'mz_suph') { Rc('acc', tip - 1, by - 2.3, 25, 4.6, 1.4); K(2.3, (c) => { gdKnurl(c, m0 - 0.2, by - 2.2, 2.6, 4.4, 12); for (let x = 3.4; x < 20; x += 6) gdFlutes(c, m0 + x + 0.4, m0 + x + 5, [by - 1.2, by + 1.2], 0.55); for (let x = 3.2; x < 23; x += 6) gdGroove(c, [m0 + x, by - 2.2, m0 + x, by + 2.2], 0.2, 0.5); gdText(c, m0 + 9.8, by + 0.42, 0.95, 'MONOLITH'); }); tip += 24; }
    else if (muzzle === 'mz_comp') { const R = Math.max(r1 * 1.35, 1.3); Rc('acc', tip, by - R, 6, R * 2, 0.5); K(2.3, (c) => { for (let i = 0; i < 3; i++) gdSlot(c, m0 + 1.3 + i * 1.5, by - R + 0.02, 0.85, R * 1.0, 0.3); wrench(c); }); tip += 6; }
    else if (muzzle === 'mz_ol_can') { Rc('acc', tip - 1, by - 2.05, 25, 4.1, 1.3); Rc('metal', tip - 1.4, by - 2.45, 3.4, 4.9, 0.6); K(2.3, (c) => { gdKnurl(c, m0 - 1.2, by - 2.35, 3.0, 4.7, 12); for (let x = 6; x < 23; x += 5.5) gdGroove(c, [m0 + x, by - 2.0, m0 + x, by + 2.0], 0.24, 0.5); gdText(c, m0 + 12, by + 0.4, 0.9, 'OA-74'); }); tip += 24; }
    else if (muzzle === 'mz_rad') { const R = r1 * 1.55; Rc('acc', tip, by - R, 9, R * 2, 0.6); K(2.3, (c) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const y = by - R * 0.72 + j * R * 0.48; c.fillStyle = gdW(0.2); c.beginPath(); c.arc(m0 + 1.9 + i * 1.75 + (j & 1) * 0.8, y + 0.1, 0.38, 0, TAU); c.fill(); c.fillStyle = '#08090b'; c.beginPath(); c.arc(m0 + 1.9 + i * 1.75 + (j & 1) * 0.8, y, 0.36, 0, TAU); c.fill(); } gdKnurl(c, m0 + 0.15, by - R, 0.8, R * 2, 9); }); tip += 9; }
    else if (muzzle === 'mz_av_hammer') { const H = r1 * 2.5; Rc('acc', tip - 0.5, by - r1 * 1.1, 14.5, r1 * 2.2, 0.4); [0, 7.3].forEach((dx) => { Rc('acc', tip + dx, by - H, 6.6, H * 2, 0.7); }); K(2.3, (c) => [0, 7.3].forEach((dx) => { gdSlot(c, m0 + dx + 1.4, by - H * 0.72, 3.8, H * 1.44, 0.8); c.fillStyle = gdW(0.12); c.fillRect(m0 + dx + 1.4, by - 0.2, 3.8, 0.4); [-0.86, 0.86].forEach((f) => gdScrew(c, m0 + dx + 0.75, by + H * f * 0.95, 0.3, 'hex')); })); tip += 14; }
    else if (muzzle === 'mz_av_cone') { Rc('acc', tip - 0.5, by - r1 * 1.3, 2.6, r1 * 2.6, 0.4); P('acc', [tip + 1.8, by - r1 * 1.15, tip + 12.5, by - r1 * 2.7, tip + 12.5, by + r1 * 2.7, tip + 1.8, by + r1 * 1.15]); K(2.3, (c) => { [[4, 1.5], [8, 2.08], [11.6, 2.58]].forEach((q) => gdGroove(c, [m0 + q[0], by - r1 * q[1], m0 + q[0], by + r1 * q[1]], 0.26, 0.5)); gdKnurl(c, m0 - 0.3, by - r1 * 1.2, 1.8, r1 * 2.4, 9); }); tip += 12.5; }
  } else {
    tip = 20 + bLen + 1;
    if (muzzle === 'mz_sg_damper') { const x = 20 + bLen + 0.4; Rc('acc', x, -9.4, 4.4, 11.6, 1.2); Rc('coil', x + 1.3, -4.9, 1.8, 2.6, 0.4, { glow: true }); Rc('metal', x + 0.4, -9.0, 3.6, 1.2, 0.4); Rc('metal', x + 0.4, 0.6, 3.6, 1.2, 0.4); tip = x + 5.4; }
  }

  // scope
  const scId = scId0, sy = (A.type === 'classic' ? -9.3 : A.type === 'rail' ? -11 : -10.6) * (A.big ? 1.06 : 1);
  const SC = { hunter: [28, 1.5, 2.5, 2.1], zf4: [22, 1.15, 1.5, 1.5], ranger: [30, 1.6, 2.9, 2.2], bdc: [30, 1.6, 2.7, 2.2], pso: [21, 1.9, 2.4, 2.3], tac: [34, 1.8, 3.3, 2.5], night: [26, 2.6, 3.4, 2.6], lrf: [34, 1.8, 3.2, 2.5], tree: [36, 1.9, 3.5, 2.6], comp: [41, 1.9, 3.9, 2.6], oracle: [31, 2.7, 3.3, 2.8] }[scId] || [28, 1.5, 2.5, 2.1];
  const sx0 = (A.type === 'classic' ? -3 : 0) + (scId === 'comp' ? -2 : 0), sL = SC[0], tr = SC[1], obj = SC[2], ocu = SC[3], sx1 = sx0 + sL;
  const boxy = scId === 'night' || scId === 'oracle';
  // mounts: a wide foot on the rifle, a post, and (below) a ring clamped round the tube
  const mTop = sy + tr, mBot = A.type === 'classic' ? -5.2 : A.type === 'rail' ? -6.5 : (A.type === 'ar' ? -6.6 : A.type === 'svd' ? -6.2 : -6.5) * (A.big ? 1.12 : 1), mxs = [sx0 + sL * 0.3, sx0 + sL * 0.62];
  mxs.forEach((mx) => { P('rubber', S3([mx - 1.15, mTop - 0.4, 0, mx + 1.15, mTop - 0.4, 0, mx + 1.15, mBot - 0.7, 0.5, mx + 2.1, mBot - 0.5, 0.3, mx + 2.1, mBot + 0.3, 0.2, mx - 2.1, mBot + 0.3, 0.2, mx - 2.1, mBot - 0.5, 0.3, mx - 1.15, mBot - 0.7, 0.5])); K(4, (c) => { gdScrew(c, mx + 1.35, mBot - 0.1, 0.28, 'hex'); gdScrew(c, mx - 1.35, mBot - 0.1, 0.28, 'hex'); }); });
  if (boxy) {
    Rc('acc', sx0 + 2, sy - tr, sL - 8, tr * 2, 0.8);
    P('acc', S3([sx1 - 7.4, sy - tr, 1, sx1 - 0.4, sy - obj, 0.5, sx1, sy - obj, 0.3, sx1, sy + obj, 0.3, sx1 - 0.4, sy + obj, 0.5, sx1 - 7.4, sy + tr, 1])); Rc('acc', sx0, sy - ocu * 0.8, 4, ocu * 1.6, 0.8); Rc('rubber', sx0 - 0.7, sy - ocu * 0.86, 1.5, ocu * 1.72, 0.6);
    K(3, (c) => { gdGroove(c, [sx0 + 4.2, sy + tr * 0.35, sx1 - 7.6, sy + tr * 0.35], 0.18, 0.5); gdKnurl(c, sx0 + 1.4, sy - ocu * 0.76, 1.8, ocu * 1.52, 10); [[sx0 + 5, -0.7], [sx1 - 9, -0.7], [sx0 + 5, 0.75], [sx1 - 9, 0.75]].forEach((q) => gdScrew(c, q[0], sy + tr * q[1], 0.34, 'torx')); gdGroove(c, [sx1 - 1.3, sy - obj * 0.96, sx1 - 1.3, sy + obj * 0.96], 0.2, 0.5); });
    if (scId === 'oracle') { Rc('rubber', sx0 + 8, sy - tr - 1.6, 9, 1.8, 0.4); C('glass', sx0 + 10.5, sy - tr - 0.7, 0.5, { glow: true }); Ln('#1a1c20', [sx0 + 18, sy - tr, sx0 + 19.5, sy - tr - 3.4], 0.4); K(4, (c) => { gdSlot(c, sx0 + 7.4, sy - 1.6, 6.4, 1.9, 0.3, '#0d2530'); c.fillStyle = '#ffb84a'; [0.55, 0.85, 0.4, 0.7].forEach((w, i) => c.fillRect(sx0 + 7.9, sy - 1.35 + i * 0.4, w * 5, 0.16)); [15, 16.6, 18.2].forEach((x) => gdSlot(c, sx0 + x, sy - 1.1, 1.1, 0.9, 0.4, '#3d444c')); gdText(c, sx0 + 8, sy + 2.1, 0.85, 'ORACLE'); }); }
    else { Rc('rubber', sx0 + 9, sy - tr - 1.3, 5, 1.5, 0.4); C('acc', sx0 + 16, sy - 0.4, 1.5); K(4, (c) => { gdDial(c, sx0 + 16, sy - 0.4, 1.5, 14); gdText(c, sx0 + 6.6, sy - 0.3, 0.95, 'NIGHTJAR'); c.fillStyle = '#5fe08a'; c.beginPath(); c.arc(sx0 + 13.6, sy - 1.2, 0.26, 0, TAU); c.fill(); gdCuts(c, sx0 + 9.6, sx0 + 13.4, sy - tr - 1.1, 0.7, 0.5, 0, 0.16); }); }
  } else {
    Rc('acc', sx0 + 4, sy - tr, sL - 10, tr * 2, tr * 0.5);
    P('acc', S3([sx0, sy - ocu, 0.3, sx0 + 5, sy - ocu, 1.6, sx0 + 8, sy - tr, 1.6, sx0 + 8.4, sy - tr, 0, sx0 + 8.4, sy + tr, 0, sx0 + 8, sy + tr, 1.6, sx0 + 5, sy + ocu, 1.6, sx0, sy + ocu, 0.3]));
    P('acc', S3([sx1 - 12.4, sy - tr, 0, sx1 - 11.6, sy - tr, 2, sx1 - 7, sy - obj, 2, sx1, sy - obj, 0.3, sx1, sy + obj, 0.3, sx1 - 7, sy + obj, 2, sx1 - 11.6, sy + tr, 2, sx1 - 12.4, sy + tr, 0]));
    const tx = sx0 + sL * 0.46, big2 = scId === 'tac' || scId === 'tree' || scId === 'comp' || scId === 'lrf';
    K(2.3, (c) => { // eyepiece, power ring, seams, the ring round the front glass
      gdKnurl(c, sx0 + 0.9, sy - ocu, 1.7, ocu * 2, 11); gdGroove(c, [sx0 + 3.2, sy - ocu, sx0 + 3.2, sy + ocu], 0.18, 0.55); gdKnurl(c, sx0 + 6.7, sy - tr * 1.05, 1.3, tr * 2.1, 9);
      gdGroove(c, [sx1 - 1.5, sy - obj * 0.98, sx1 - 1.5, sy + obj * 0.98], 0.2, 0.55); gdGroove(c, [sx1 - 6.6, sy - obj * 0.97, sx1 - 6.6, sy + obj * 0.97], 0.14, 0.34); c.fillStyle = gdW(0.1); c.fillRect(sx0 + 9, sy - tr * 0.66, sL - 21.6, 0.24);
      if (scId !== 'zf4' && scId !== 'pso') gdText(c, sx1 - 5.9, sy + 0.3, 0.8, { hunter: '3-9', ranger: '4-12', bdc: '3-12', tac: '5-20', lrf: '4-16', tree: '6-24', comp: '8-32' }[scId] || '', {}); if (big2) { c.fillStyle = scId === 'tree' ? '#c9a24a' : gdW(0.35); c.fillRect(sx1 - 2.2, sy - obj * 0.98, 0.32, obj * 1.96); }
    });
    if (scId !== 'zf4') {
      const th = big2 ? 3 : 1.8, tw = big2 ? 3.6 : 3.2; Rc('acc', tx - 2.1, sy - tr - 0.35, 4.2, tr * 2 + 0.7, 0.7); Rc('acc', tx - tw / 2, sy - tr - th, tw, th, 0.4); C('acc', tx, sy, tr * 0.95);
      K(3, (c) => { gdKnurl(c, tx - tw / 2, sy - tr - th + 0.3, tw, th * (big2 ? 0.5 : 0.62), big2 ? 12 : 9, true); if (big2) { c.fillStyle = gdW(0.5); for (let i = 0; i < 7; i++) c.fillRect(tx - 1.35 + i * 0.42, sy - tr - 1.15, 0.1, i % 3 ? 0.35 : 0.6); } gdDial(c, tx, sy, tr * 0.95, 16); c.fillStyle = gdW(0.55); c.fillRect(tx - 0.07, sy - tr * 0.6, 0.14, tr * 0.4); });
    } else K(4, (c) => { gdScrew(c, tx, sy - 0.1, 0.5, 'slot'); gdText(c, tx + 1.6, sy + 0.35, 0.7, 'ZF 4'); });
    if (scId === 'pso') { Rc('rubber', sx0 - 3, sy - ocu * 0.9, 3.4, ocu * 1.8, 0.8); K(4, (c) => { for (let i = 0; i < 4; i++) { c.fillStyle = gdW(0.1); c.fillRect(sx0 - 2.5 + i * 0.75, sy - ocu * 0.86, 0.22, ocu * 1.72); } }); Rc('acc', tx - 3, sy + tr, 6, 2.2, 0.4); K(4, (c) => { gdScrew(c, tx - 1.9, sy + tr + 1.2, 0.36, 'slot'); gdScrew(c, tx + 1.9, sy + tr + 1.2, 0.36, 'slot'); }); }
    if (scId === 'lrf') { Rc('rubber', tx + 3, sy - tr - 2.6, 9, 2.9, 0.5); K(4, (c) => { gdText(c, tx + 3.8, sy - tr - 0.8, 0.8, 'LASER', { col: '#9aa4b0' }); [7.4, 8.9].forEach((x) => gdSlot(c, tx + x, sy - tr - 1.7, 0.9, 0.9, 0.4, '#59626c')); }); C('glass', tx + 11.6, sy - tr - 1.4, 0.7); }
    if (scId === 'comp') { Rc('rubber', sx1 - 0.2, sy - obj, 6, obj * 2, 0.5); K(4, (c) => gdGroove(c, [sx1 + 5, sy - obj * 0.96, sx1 + 5, sy + obj * 0.96], 0.2, 0.5)); }
  }
  mxs.forEach((mx) => { if (boxy) return; Rc('rubber', mx - 1.15, sy - tr - 0.32, 2.3, tr * 2 + 0.64, 0.4); K(4, (c) => { c.fillStyle = gdW(0.13); c.fillRect(mx - 0.95, sy - tr - 0.12, 1.9, 0.26); gdGroove(c, [mx - 1.1, sy + 0.1, mx + 1.1, sy + 0.1], 0.18, 0.7); gdScrew(c, mx, sy - tr * 0.52, 0.32, 'torx'); gdScrew(c, mx, sy + tr * 0.62, 0.32, 'torx'); }); });
  C('glass', scId === 'comp' ? sx1 + 5.7 : sx1 - 0.1, sy, obj * 0.82, { lens: true, squash: 0.3 });

  // support
  const fx = Math.min(hgEnd - 5, rx1 + 16);
  const bipod = (fat) => { // a clamp on the fore-end, two legs that slide, rubber feet
    const w = fat ? 1.35 : 1.0, top = foreBot - 0.3; P('rubber', gdSoft([fx - 2.4, top, 0.2, fx + 2.4, top, 0.2, fx + 1.8, top + 1.7, 0.5, fx - 1.8, top + 1.7, 0.5]));
    [[-5.5, 15.5, -1], [3.5, 15.8, 1]].forEach((q) => { const x0 = fx + q[2] * 0.8, y0 = top + 1.2, mx = lerp(x0, fx + q[0], 0.52), my = lerp(y0, q[1], 0.52); Ln('#5c646d', [mx, my, fx + q[0], q[1]], 0.72 * w); Ln('#1f2226', [x0, y0, mx, my], 1.15 * w); Ln('#4b525a', [lerp(x0, mx, 0.86), lerp(y0, my, 0.86), lerp(x0, mx, 0.97), lerp(y0, my, 0.97)], 1.45 * w); Ln('#17191c', [fx + q[0] - 0.9, q[1] + 0.2, fx + q[0] + 0.9, q[1] + 0.2], 1.15 * w); });
    K(4, (c) => { gdScrew(c, fx, top + 0.75, 0.42, 'hex'); [[-5.5, 15.5, -1], [3.5, 15.8, 1]].forEach((q) => { const x0 = fx + q[2] * 0.8, y0 = top + 1.2; for (let t = 0.62; t < 0.93; t += 0.075) { c.fillStyle = gdK(0.7); c.beginPath(); c.arc(lerp(x0, fx + q[0], t), lerp(y0, q[1], t), 0.17, 0, TAU); c.fill(); } }); });
    if (fat) { Ln('#8d949c', [fx - 5.6, 16.2, fx - 5.8, 16.9], 0.35); Ln('#8d949c', [fx + 3.6, 16.4, fx + 3.7, 17], 0.35); } };
  if (support === 'sp_bag') { P('bag', [stockBack + 3, 10.5, stockBack + 13, 9.6, stockBack + 14.5, 14.5, stockBack + 2, 14.8], { rest: 'bag' }); Ln('rgba(0,0,0,0.25)', [stockBack + 8, 10, stockBack + 8.4, 14.6], 0.3); }
  else if (support === 'sp_bipod' || (A.amr && (support === 'sp_none' || support === 'sp_av_mono'))) bipod(support === 'sp_av_mono');
  else if (support === 'sp_tripod') { // a clamp round the rifle, a ball head, three carbon legs in two sections
    const hx2 = A.type === 'rail' ? 38 : rx1 + (A.type === 'classic' ? 3 : 8), y0 = foreBot, C2 = [hx2, 6.4]; const legs = [[-13, 26, '#1f2226'], [12, 26, '#1f2226'], [1.5, 26.5, '#2a2e33']];
    legs.forEach((q) => { const e = [hx2 + q[0], q[1]], m = [lerp(C2[0], e[0], 0.55), lerp(C2[1], e[1], 0.55)]; Ln('#6b737c', [m[0], m[1], e[0], e[1]], 0.75); Ln(q[2], [C2[0], C2[1], m[0], m[1]], 1.25); Ln('#59616a', [lerp(C2[0], m[0], 0.92), lerp(C2[1], m[1], 0.92), m[0], m[1]], 1.55); Ln('#101214', [e[0] - 0.4, e[1], e[0] + 0.4, e[1]], 1.2); });
    Rc('metal', hx2 - 1.0, y0 + 1.4, 2.0, 3.6, 0.4); C('metal', hx2, 5.6, 1.6); Rc('rubber', hx2 - 3.8, y0 - 0.2, 7.6, 2.3, 0.6);
    K(4, (c) => { gdScrew(c, hx2 - 2.7, y0 + 0.95, 0.4, 'hex'); gdScrew(c, hx2 + 2.7, y0 + 0.95, 0.4, 'hex'); gdDial(c, hx2, 5.6, 1.6, 16); gdScrew(c, hx2, 5.6, 0.5, 'hex'); });
  }
  else if (support === 'sp_sticks') { // two crossed poles; the fore-end lies in the fork
    const yc = foreBot + 1.6, sx = fx - 1, wood = '#8a6a44';
    [-1, 1].forEach((d) => { const x0 = sx + d * 6.2, y0 = 16, x1 = sx - d * 6.2 * 0.3, y1 = yc - (y0 - yc) * 0.3; Ln(wood, [x0, y0, x1, y1], 0.75, { under: true }); Ln('#1a1c1f', [x0, y0, x0 + d * 0.25, y0 + 0.7], 0.9); });
    Ln('#c8b48a', [sx - 0.7, yc - 0.4, sx + 0.7, yc + 0.4], 0.5); Ln('#c8b48a', [sx - 0.7, yc + 0.4, sx + 0.7, yc - 0.4], 0.5);
  } else if (support === 'sp_sling' && sling) { // the strap hangs below the rifle between its two swivels
    Ln('#4a2f1a', sagPts(sling[0], sling[1] + 0.6, sling[2], sling[3] + 0.4, 3.6, 10), 1.05, { under: true });
    Ln('rgba(230,210,170,0.35)', sagPts(sling[0], sling[1] + 0.45, sling[2], sling[3] + 0.25, 3.6, 10), 0.18, { under: true });
    C('metal', sling[0], sling[1] + 0.5, 0.55); C('metal', sling[2], sling[3] + 0.3, 0.55);
  } else if (support === 'sp_rearbag') { // a bag with two ears; the butt sits between them
    const x0 = stockBack + 0.6, gc = '#4f5a3c';
    P(gc, [x0, 16, x0 + 12.5, 16, x0 + 12.8, 12.0, x0 + 11.6, 9.9, x0 + 9.6, 11.6, x0 + 3.2, 11.6, x0 + 1.2, 9.9, x0 - 0.2, 12.0], { rest: 'ears', mid: x0 + 6.4 });
    Ln('rgba(0,0,0,0.3)', [x0 + 0.6, 13.6, x0 + 12, 13.6], 0.3); Ln('rgba(230,225,190,0.45)', [x0 + 2, 15, x0 + 10.5, 15], 0.22);
  }
  if (support === 'sp_av_mono') { for (let i = sh.length - 1; i >= 0; i--) if (sh[i].t === 'r' && (sh[i].mono || Math.abs(sh[i].y - 12.6 * big) < 1e-6 && sh[i].x < -30)) sh.splice(i, 1); // a long screw-down leg under the butt
    const mx = -30.8 * big; Rc('metal', mx, 8.0 * big, 1.8, 15.4 - 8.0 * big, 0.4, { mono: 1 }); C('acc', mx + 0.9, 11.6, 1.2); Rc('rubber', mx - 1.2, 15.2, 4.2, 1.1, 0.4);
  }

  // spare rounds: a leather cuff of three (or the Kessler's clip of five), showing which load is in the rifle
  const clip = magPart === 'mg_k_clip';
  if (cuff && ((ammo && ammo !== 'am_ball' && PART_BY_ID[ammo]) || clip)) {
    const L = cuff.len, n = clip ? 5 : 3, pitch = clip ? 0.76 : 0.92, h = clip ? 0.6 : 0.7, look = ammoLook(ammo);
    for (let i = 0; i < n; i++) {
      const y = cuff.y + i * pitch, x = cuff.x;
      if (g.cal === 'crail') { // coil slugs: a grey dart with copper bands
        Rc('#7b838c', x, y, L, h, 0.3); Ln('#c07a44', [x + L * 0.3, y + 0.1, x + L * 0.3, y + h - 0.1], 0.4); Ln('#c07a44', [x + L * 0.5, y + 0.1, x + L * 0.5, y + h - 0.1], 0.4);
        if (ammo === 'am_sg_hollow') C('#101114', x + L - 0.15, y + h / 2, h * 0.28);
        continue;
      }
      Rc(look.cas, x, y, L * 0.6, h, 0.2);
      const bx = x + L * 0.6, bul = look.sabot || look.bul;
      P(bul, [bx - 0.2, y, bx + L * 0.2, y + 0.02, x + L, y + h * 0.42, x + L, y + h * 0.58, bx + L * 0.2, y + h - 0.02, bx - 0.2, y + h]);
      if (look.tip) P(look.tip, [x + L * 0.88, y + h * 0.2, x + L, y + h * 0.42, x + L, y + h * 0.58, x + L * 0.88, y + h * 0.8]);
    }
    if (clip) Rc('#a88436', cuff.x - 0.55, cuff.y - 0.25, 0.75, n * pitch + 0.15, 0.2);
    else Rc('#3b2a1d', cuff.x + L * 0.22, cuff.y - 0.45, L * 0.22, n * pitch + 0.5, 0.3);
  }
  // Anything that holds the rifle up from below (a monopod leg, a bag) is moved to meet the real
  // underside of whatever stock is fitted where it stands, so none of them floats below a slim stock
  // or cuts into a deep one.
  const under = (xq) => {
    let y = -Infinity;
    for (const q of sh) {
      if (q.t === 'l' || q.t === 'k' || q.mono || q.rest || q.zone === 'bag') continue;
      if (q.t === 'r') { if (xq >= q.x && xq <= q.x + q.w && q.y + q.h > y) y = q.y + q.h; }
      else if (q.t === 'c') { const dx = xq - q.x; if (Math.abs(dx) < q.r) y = Math.max(y, q.y + Math.sqrt(q.r * q.r - dx * dx)); }
      else for (let i = 0, n = q.pts.length; i < n; i += 2) { const ax = q.pts[i], ay = q.pts[i + 1], bx = q.pts[(i + 2) % n], by2 = q.pts[(i + 3) % n]; if ((ax - xq) * (bx - xq) <= 0 && ax !== bx) y = Math.max(y, ay + ((xq - ax) / (bx - ax)) * (by2 - ay)); }
    }
    return y;
  };
  for (const q of sh) {
    if (q.mono) { const top = under(q.x + q.w / 2); if (isFinite(top) && top < q.y + q.h - 1) { const bot = q.y + q.h; q.y = top - 0.4; q.h = bot - q.y; } }
    else if (q.rest === 'bag') { for (let i = 0; i < q.pts.length; i += 2) if (q.pts[i + 1] < 12) { const top = under(q.pts[i]); if (isFinite(top) && top < 13.5) q.pts[i + 1] = top + 0.1; } if (q.pts[3] < q.pts[1] - 2.6) q.pts[3] = q.pts[1] - 2.6; }
    else if (q.rest === 'ears') { const top = under(q.mid); if (isFinite(top) && top < 14) { const dy = top + 0.1 - 11.6; for (let i = 1; i < q.pts.length; i += 2) if (q.pts[i] < 13) q.pts[i] += dy; } }
  }
  return { sh, x0: stockBack - 1, x1: tip + 1, art: A };
}

// The shapes of a rifle, kept for the last few rifles asked for (a moving skin asks every frame). Also
// works out, once: the order of drawing, and the skinned pieces gathered into as few fills as possible.
const _gunMemo = new Map();
function gunPartsKey(gunId, cfg) { return cfg ? gunId + '|' + cfg.scope + '|' + cfg.muzzle + '|' + cfg.barrel + '|' + cfg.stock + '|' + cfg.support + '|' + cfg.ammo + '|' + cfg.trigger + '|' + cfg.action + '|' + cfg.mag : gunId; }
function gunShapes(gunId, cfg) {
  const key = gunPartsKey(gunId, cfg); let G = _gunMemo.get(key);
  if (G) { _gunMemo.delete(key); _gunMemo.set(key, G); return G; }
  G = gunShapesRaw(gunId, cfg); G.key = key; G.order = G.sh.filter((s) => s.under).concat(G.sh.filter((s) => !s.under));
  _gunMemo.set(key, G); if (_gunMemo.size > 40) _gunMemo.delete(_gunMemo.keys().next().value);
  return G;
}
// One shape as a path with a steady winding, so that overlapping pieces join instead of cutting holes.
function shapeP2(s, into) {
  let q = s; if (s.t === 'p') { let a = 0; for (let i = 0, n = s.pts.length; i < n; i += 2) a += s.pts[i] * s.pts[(i + 3) % n] - s.pts[(i + 2) % n] * s.pts[i + 1]; if (a < 0) { const r = []; for (let i = s.pts.length - 2; i >= 0; i -= 2) r.push(s.pts[i], s.pts[i + 1]); q = Object.assign({}, s, { pts: r }); } }
  shapeTrace(into, q);
}
const SKIN_ZONE = { furn: 1, metal: 1, acc: 1, poly: 1 };
function gunRuns(G) {
  if (G.runs) return G.runs;
  const R = [], all = new Path2D(); let cur = null;
  for (const s of G.order) {
    if (s.t === 'l' || s.t === 'k') continue;
    if (s.zone !== 'rubber' && s.zone !== 'glass') shapeP2(s, all);
    if (!SKIN_ZONE[s.zone]) continue;
    if (!cur || cur.zone !== s.zone || s.hole || cur.hole) { cur = { zone: s.zone, path: new Path2D(), hole: !!s.hole }; R.push(cur); }
    shapeP2(s, cur.path);
  }
  G.all = all; return (G.runs = R);
}

// Add one shape to the current path, so several shapes can be outlined in one go (used for the glow).
function shapeTrace(ctx, s) {
  if (s.t === 'p') { ctx.moveTo(s.pts[0], s.pts[1]); for (let i = 2; i < s.pts.length; i += 2) ctx.lineTo(s.pts[i], s.pts[i + 1]); ctx.closePath(); if (s.hole) { const h = s.hole; ctx.moveTo(h[0], h[1]); for (let i = 2; i < h.length; i += 2) ctx.lineTo(h[i], h[i + 1]); ctx.closePath(); } }
  else if (s.t === 'r') { const r = Math.min(s.r, s.w / 2, s.h / 2); ctx.moveTo(s.x + r, s.y); ctx.arcTo(s.x + s.w, s.y, s.x + s.w, s.y + s.h, r); ctx.arcTo(s.x + s.w, s.y + s.h, s.x, s.y + s.h, r); ctx.arcTo(s.x, s.y + s.h, s.x, s.y, r); ctx.arcTo(s.x, s.y, s.x + s.w, s.y, r); ctx.closePath(); }
  else if (s.t === 'c') { ctx.moveTo(s.x + (s.squash ? s.r * s.squash : s.r), s.y); if (s.squash) ctx.ellipse(s.x, s.y, s.r * s.squash, s.r, 0, 0, TAU); else ctx.arc(s.x, s.y, s.r, 0, TAU); }
}
function shapePath(ctx, s) {
  ctx.beginPath();
  if (s.t === 'p') { ctx.moveTo(s.pts[0], s.pts[1]); for (let i = 2; i < s.pts.length; i += 2) ctx.lineTo(s.pts[i], s.pts[i + 1]); ctx.closePath(); if (s.hole) { const h = s.hole; ctx.moveTo(h[0], h[1]); for (let i = 2; i < h.length; i += 2) ctx.lineTo(h[i], h[i + 1]); ctx.closePath(); } }
  else if (s.t === 'r') { const r = Math.min(s.r, s.w / 2, s.h / 2); ctx.moveTo(s.x + r, s.y); ctx.arcTo(s.x + s.w, s.y, s.x + s.w, s.y + s.h, r); ctx.arcTo(s.x + s.w, s.y + s.h, s.x, s.y + s.h, r); ctx.arcTo(s.x, s.y + s.h, s.x, s.y, r); ctx.arcTo(s.x, s.y, s.x + s.w, s.y, r); ctx.closePath(); }
  else if (s.t === 'c') { if (s.squash) ctx.ellipse(s.x, s.y, s.r * s.squash, s.r, 0, 0, TAU); else ctx.arc(s.x, s.y, s.r, 0, TAU); }
}

// The three paints of a skin as they go on a given rifle.
function skinPaints(skin, A) {
  const fac = !skin || skin.kind === 'factory';
  return { furn: fac ? A.furn : skin.furn, metal: fac ? A.metal : skin.metal, acc: fac ? A.acc : (skin.acc || A.acc) };
}

// Everything on a rifle that its skin does not move: shade, outlines, glass, screws and seams, rubber
// and brass. E: { fills, line, lineW, lens, px (screen pixels to a rifle unit), cut }. With cut, the
// skinned pieces are left as holes, so that the skin's paint can be drawn underneath this layer.
function drawGunBody(ctx, G, E) {
  const px = E.px, fine = px >= 4, fills = E.fills;
  for (let i = 0; i < G.order.length; i++) {
    const s = G.order[i];
    if (s.t === 'k') { if (px >= s.q) { ctx.save(); s.d(ctx); ctx.restore(); } continue; }
    if (s.t === 'l') {
      gdPath(ctx, s.pts); ctx.strokeStyle = s.col; ctx.lineWidth = s.w; ctx.stroke();
      if (fine && s.w > 0.4 && s.col[0] === '#') { ctx.save(); ctx.translate(-s.w * 0.17, -s.w * 0.17); ctx.strokeStyle = 'rgba(255,255,255,0.17)'; ctx.lineWidth = s.w * 0.24; gdPath(ctx, s.pts); ctx.stroke(); ctx.restore(); } // a round bar catches a line of light
      continue;
    }
    const skinned = SKIN_ZONE[s.zone], rule = s.hole ? 'evenodd' : 'nonzero';
    shapePath(ctx, s);
    if (skinned && E.cut) { ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; ctx.fill(rule); ctx.globalCompositeOperation = 'source-over'; }
    else if (s.zone === 'coil' || (s.glow && s.zone === 'glass')) { ctx.fillStyle = s.zone === 'coil' ? 'rgb(111,227,255)' : 'rgb(255,170,60)'; ctx.fill(); if (!E.cut) gunCoil(ctx, s, E.time); }
    else fillLayers(ctx, fills[s.zone] || (s.zone && s.zone[0] === '#' ? gunSolid(s.zone) : gunSolid('#333')), s.hole ? 'evenodd' : null);
    if (s.lens) { const L = E.lens, lg = ctx.createLinearGradient(s.x, s.y - s.r, s.x, s.y + s.r); lg.addColorStop(0, L[0]); lg.addColorStop(0.5, L[1]); lg.addColorStop(1, L[2]); ctx.fillStyle = lg; ctx.fill(); if (fine) { ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(s.x - s.r * 0.1, s.y - s.r * 0.5, s.r * 0.12, s.r * 0.3, 0.2, 0, TAU); ctx.fill(); ctx.restore(); shapePath(ctx, s); } }
    // light from above, shade below, on every piece
    if (s.zone !== 'coil' && !s.lens) {
      let y0 = 1e9, y1 = -1e9; if (s.t === 'r') { y0 = s.y; y1 = s.y + s.h; } else if (s.t === 'c') { y0 = s.y - s.r; y1 = s.y + s.r; } else for (let k = 1; k < s.pts.length; k += 2) { y0 = Math.min(y0, s.pts[k]); y1 = Math.max(y1, s.pts[k]); }
      const k = s.zone === 'rubber' ? 0.5 : 1, sg = ctx.createLinearGradient(0, y0, 0, y1);
      sg.addColorStop(0, 'rgba(255,255,255,' + 0.2 * k + ')'); sg.addColorStop(0.25, 'rgba(255,255,255,0.03)'); sg.addColorStop(0.7, 'rgba(0,0,0,0.05)'); sg.addColorStop(1, 'rgba(0,0,0,' + 0.38 * k + ')');
      ctx.fillStyle = sg; ctx.fill(rule);
      // the edges themselves: a bright hairline inside the upper left, a dark one inside the lower right
      if (fine && Math.min(y1 - y0, s.w || 9) > 0.7) {
        ctx.save(); ctx.clip(rule); const d = 0.2 + E.lineW * 0.5;
        ctx.translate(d, d); shapePath(ctx, s); ctx.strokeStyle = 'rgba(255,255,255,' + 0.2 * k + ')'; ctx.lineWidth = 0.2; ctx.stroke();
        ctx.translate(-d * 2, -d * 2); shapePath(ctx, s); ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 0.26; ctx.stroke(); ctx.restore(); shapePath(ctx, s);
      }
    }
    ctx.strokeStyle = E.line; ctx.lineWidth = E.lineW; ctx.stroke();
  }
}
const _solids = {}, gunSolid = (c) => _solids[c] || (_solids[c] = [{ fill: c, alpha: 1, blend: 'source-over' }]);
// The breathing halo of a glowing part (wide faint strokes laid on as light: no blur, which is slow on phones).
function gunCoil(ctx, s, time) {
  const coil = s.zone === 'coil', p = coil ? 0.7 + 0.3 * Math.sin((time || 0) * 4 + s.x) : 0.85;
  shapePath(ctx, s); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(' + (coil ? '111,227,255' : '255,170,60') + ',' + (0.16 * p).toFixed(3) + ')';
  ctx.lineWidth = 2.6; ctx.stroke(); ctx.lineWidth = 1.2; ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
}
// Pictures of finished layers, kept while they are in use: the body of a rifle that is drawn again and
// again at one size (a moving skin, the inspection view), and the halo of a glowing skin.
const _gunLay = new Map(), _gunNear = { k: '', L: null }; let _gunLayPx = 0;
function gunLayer(key, w, h, make) {
  let L = _gunLay.get(key);
  if (L) { _gunLay.delete(key); _gunLay.set(key, L); }
  else { L = { cv: null, n: 0 }; _gunLay.set(key, L); }
  if (!L.cv && (++L.n > 1 || make.now)) { // only worth it from the second time it is asked for
    const cv = document.createElement('canvas'); cv.width = Math.ceil(w); cv.height = Math.ceil(h); make(cv.getContext('2d')); L.cv = cv; _gunLayPx += cv.width * cv.height;
  }
  for (const k of _gunLay.keys()) { if (_gunLayPx < 11e6 && _gunLay.size < 160 || k === key) break; const o = _gunLay.get(k); if (o.cv) { _gunLayPx -= o.cv.width * o.cv.height; o.cv.width = 0; } _gunLay.delete(k); }
  return L;
}

// Draw a rifle centred in the box (cx, cy, w, h).
function drawGun(ctx, gunId, cfg, cx, cy, w, h, o) {
  o = o || {};
  const G = gunShapes(gunId, cfg), A = G.art;
  const skin = SKIN_BY_ID[(cfg && cfg.skin) || 'factory'] || SKINS[0];
  const paints = skinPaints(skin, A);
  const span = G.x1 - G.x0, hasTri = cfg && cfg.support === 'sp_tripod';
  const top = -15, bot = hasTri ? 28 : 17;
  const sc = Math.min(w / span, h / (bot - top)) * (o.fit || 0.96);
  const ox = cx - ((G.x0 + G.x1) / 2) * sc, oy = cy - ((top + bot) / 2) * sc;
  ctx.save(); ctx.translate(ox, oy); ctx.scale(sc, sc);
  const m = ctx.getTransform(), px = Math.hypot(m.a, m.b), upright = Math.abs(m.b) < 1e-6 && Math.abs(m.c) < 1e-6 && m.a > 0;
  const bounds = { x0: G.x0, x1: G.x1 }, fac = !skin || skin.kind === 'factory', time = o.time || 0;
  const fills = { furn: zoneLayers(ctx, paints.furn, bounds, o.time), metal: zoneLayers(ctx, paints.metal, bounds, o.time), acc: zoneLayers(ctx, paints.acc, bounds, o.time) };
  fills.poly = fac ? gunSolid('#2b2f35') : fills.furn; // black plastic furniture: black on the factory finish, the skin's furniture paint otherwise
  const own = () => { fills.rubber = gunSolid(skin.rubber || '#15171a'); fills.bag = gunSolid('#b9a27e'); fills.glass = gunSolid('#27384a'); fills.carbon = zoneLayers(ctx, { pat: 'carbon', a: '#2b2f35', b: '#14161a' }, bounds); return fills; };
  const E = { fills, line: skin.line || 'rgba(0,0,0,0.55)', lineW: skin.lineW || 0.28, lens: skin.lens || ['#8fd0ff', '#2a4a6a', '#b06cff'], px, time: o.time, cut: false };
  if (o.shadow !== false) { // soft ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse((G.x0 + G.x1) / 2, bot - 1.2, span * 0.46, 1.5, 0, 0, TAU); ctx.fill();
  }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const X0 = G.x0 - 6, Y0 = -22, LW = span + 12, LH = bot + 5 - Y0;
  // glow: a soft halo behind the rifle, built once from many faint outlines (no blur needed), breathing slowly
  if (skin.glow) {
    const q = Math.min(px, 5), mk = (g) => { g.scale(q, q); g.translate(-X0, -Y0); g.lineJoin = 'round'; g.strokeStyle = skin.glow; gunRuns(G); for (let i = 0; i < 12; i++) { g.globalAlpha = 0.04; g.lineWidth = 0.6 + i * 0.44; g.stroke(G.all); } }; mk.now = 1;
    ctx.globalAlpha = 0.72 + 0.28 * Math.sin(time * 1.6); ctx.drawImage(gunLayer(G.key + '|glow' + skin.glow + q.toFixed(2), LW * q, LH * q, mk).cv, X0, Y0, LW, LH); ctx.globalAlpha = 1;
  }
  let L = null;
  if (upright && LW * px * LH * px < 6.5e6) {
    const fx = (m.e + X0 * px) - Math.floor(m.e + X0 * px), fy = (m.f + Y0 * px) - Math.floor(m.f + Y0 * px); // (kept, so that a still rifle lands exactly on the pixels)
    const look = G.key + E.line + E.lineW + (skin.rubber || '') + (skin.lens || '') + (fac ? 'f' : '');
    if (o.zooming && _gunNear.k === look && _gunNear.L.cv && _gunNear.L.cv.width) L = _gunNear.L; // on its way in or out: stretch the last picture, and draw a sharp one on arrival
    else L = gunLayer(look + px.toFixed(3), LW * px + 2, LH * px + 2, (g) => { g.translate(fx, fy); g.scale(px, px); g.translate(-X0, -Y0); g.lineJoin = 'round'; g.lineCap = 'round'; const keep = ctx; ctx = g; own(); ctx = keep; drawGunBody(g, G, Object.assign({}, E, { cut: true })); });
    if (L.cv && L.fx === undefined) { L.fx = fx; L.fy = fy; L.px = px; } if (L.cv && !o.zooming) { _gunNear.k = look; _gunNear.L = L; }
  }
  if (L && L.cv) {
    const R = gunRuns(G);
    for (let i = 0; i < R.length; i++) { const Q = fills[R[i].zone]; for (let k = 0; k < Q.length; k++) { const q = Q[k]; ctx.globalAlpha = q.alpha; ctx.globalCompositeOperation = q.blend; ctx.fillStyle = q.fill; ctx.fill(R[i].path, R[i].hole ? 'evenodd' : 'nonzero'); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    ctx.save(); ctx.scale(1 / L.px, 1 / L.px); ctx.drawImage(L.cv, X0 * L.px - L.fx, Y0 * L.px - L.fy); ctx.restore();
    for (let i = 0; i < G.order.length; i++) { const s = G.order[i]; if (s.zone === 'coil' || (s.glow && s.zone === 'glass')) gunCoil(ctx, s, time); }
  } else { own(); drawGunBody(ctx, G, E); }
  // legendary sheen: every few seconds a thin, soft streak of light slides along part of the rifle
  // (a different stretch each time, never the whole length), fading in and out as it goes
  if (skin.shimmer && o.time !== undefined) {
    const per = 6.5, k = Math.floor(time / per), u = (time - k * per) / 1.5;
    if (u < 1) {
      const h1 = (hashStr('sh' + k) % 1000) / 1000, a0 = 0.05 + 0.5 * h1, a1 = a0 + 0.35, bx = G.x0 + span * lerp(a0, a1, u), al = Math.sin(u * Math.PI);
      gunRuns(G); ctx.save(); ctx.clip(G.all);
      const g2 = ctx.createLinearGradient(bx - 3.2, 0, bx + 3.2, 0); g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(0.5, rgba(skin.shimmer, 0.3 * al)); g2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g2; ctx.transform(1, 0, -0.45, 1, 0, 0); ctx.fillRect(bx - 5, -40, 18, 90);
      ctx.restore();
    }
  }
  ctx.restore();
  return { scale: sc };
}

// A small swatch for a skin (used in the collection grid). It is drawn in
// rifle units, so a pattern shows at the size it has on a real rifle: three
// slanted panels for furniture, metal and small parts, with the skin's own
// outline colour between them.
function drawSwatch(ctx, skin, x, y, w, h, time) {
  const k = h / 12, W = w / k, H = 12, sl = H * 0.28;
  const P = skinPaints(skin, GUN_ART.fenwick), cut = [-sl, W * 0.5, W * 0.82, W + sl], zones = ['furn', 'metal', 'acc'];
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.translate(x, y); ctx.scale(k, k);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(cut[i] + sl, 0); ctx.lineTo(cut[i + 1] + sl, 0); ctx.lineTo(cut[i + 1] - sl, H); ctx.lineTo(cut[i] - sl, H); ctx.closePath();
    fillLayers(ctx, zoneLayers(ctx, P[zones[i]], { x0: Math.max(0, cut[i]), x1: Math.min(W, cut[i + 1]) }, time));
  }
  ctx.strokeStyle = (skin && skin.line) || 'rgba(0,0,0,0.55)'; ctx.lineWidth = Math.max(0.3, (skin && skin.lineW) || 0.28);
  ctx.beginPath(); for (let i = 1; i < 3; i++) { ctx.moveTo(cut[i] + sl, 0); ctx.lineTo(cut[i] - sl, H); } ctx.stroke();
  const sg = ctx.createLinearGradient(0, 0, 0, H); sg.addColorStop(0, 'rgba(255,255,255,0.22)'); sg.addColorStop(0.4, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
  if (skin && skin.glow) { const gg = ctx.createLinearGradient(0, H * 0.55, 0, H); gg.addColorStop(0, rgba(skin.glow, 0)); gg.addColorStop(1, rgba(skin.glow, 0.5)); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}

// Reachable from the page (tests, and other files that want to paint with a skin).
CB.drawGun = drawGun; CB.SKINS = SKINS; CB.SKIN_BY_ID = SKIN_BY_ID; CB.RAR = RAR; CB.RAR_COL = RAR_COL; CB.GUN_ART = GUN_ART;
CB.drawSwatch = drawSwatch; CB.gunShapes = gunShapes; CB.paintTile = paintTile; CB.zoneFill = zoneFill; CB.zoneLayers = zoneLayers; CB.fillLayers = fillLayers; CB.PAT_KINDS = PAT_KINDS; CB.patCache = _patCache;

// ---- mastery skins (added for rifle mastery, see 49_mastery.js) ----
// Three for each rifle, worn only by that rifle and earned only by using it: Engraved (a scroll cut
// into its own steel), Gilded (gold with an engraved scroll, on a figured stock) and Master (the
// rifle's own colour glowing through cracked dark furniture, on Damascus steel, with a sweep of
// light). Built from each rifle's factory colours so every one is different. They never come out
// of a cache (ex says how to earn them) and are listed after the caches' shelves.
const MASTERY_GLOW = { fenwick: '#ff9a3c', ratter: '#9be05a', kessler: '#d9b25a', orlov: '#ff5a4a', halden: '#5ab8ff', corvid: '#7a8cff', lark: '#4fe0c0', whisper: '#c58bff',
  marrow: '#ff7aa8', ibex: '#ffd23c', vantage: '#3cd2ff', northwind: '#e8f4ff', anvil: '#ff6a2a', aria: '#b0ff6a', hush: '#8a9cff', stormglass: '#6af0ff' };
GUNS.forEach((g) => {
  const A = GUN_ART[g.id]; if (!A) return;
  const nm = g.id.charAt(0).toUpperCase() + g.id.slice(1), glow = MASTERY_GLOW[g.id] || '#ffb84a';
  const steel = typeof A.metal === 'string' ? A.metal : '#25282c', furn = A.furn || { pat: 'wood', a: '#5a3a22', b: '#2c180c' };
  const add = (s) => { SKINS.push(s); SKIN_BY_ID[s.id] = s; };
  add({ id: 'm1' + g.id, name: nm + ' Engraved', r: 2, only: g.id, mastery: 1, ex: 'Reach mastery level 4 with the ' + g.name, furn,
    metal: { col: steel, over: { pat: 'scroll', a: 'none', b: '#c9ced4', s: 0.75 } }, acc: { col: A.acc || '#14161a', over: { pat: 'scroll', a: 'none', b: '#9aa1a9', s: 0.6 } } });
  add({ id: 'm2' + g.id, name: nm + ' Gilded', r: 3, only: g.id, mastery: 2, ex: 'Reach mastery level 8 with the ' + g.name, furn: { pat: 'burl', a: '#7a4a22', b: '#24120a' },
    metal: { grad: ['#fff0b8', '#d4a83a', '#8a6412', '#f0cf6a'], over: { pat: 'scroll', a: 'none', b: '#5c3f0a', s: 0.7 } }, acc: { grad: ['#f6e3a1', '#b88f33', '#f0d88a'] }, line: '#3a2a08' });
  add({ id: 'm3' + g.id, name: nm + ' Master', r: 4, only: g.id, mastery: 3, ex: 'Master the ' + g.name + ': every step of its mastery', furn: { pat: 'cracks', a: '#101114', b: glow },
    metal: { pat: 'damascus', a: '#9aa4ae', b: '#2f353c' }, acc: { grad: [mix(glow, '#ffffff', 0.45), glow, mix(glow, '#000000', 0.55), mix(glow, '#000000', 0.2)] }, line: 'rgba(0,0,0,0.5)', shimmer: glow });
});
