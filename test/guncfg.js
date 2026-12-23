// Every rifle with every muzzle, stock, support, magazine and scope that fits it, on contact sheets, to
// look for anything loose or out of place. usage: node test/guncfg.js [guns|all] [slots] [skin] [width]
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
(async () => {
  const [guns = 'all', slots = 'muzzle,barrel,stock,support,mag,scope,action', skin = 'factory', W = '460'] = process.argv.slice(2);
  const b = await chromium.launch(), p = await b.newPage(); let bad = 0; p.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.message); });
  await p.goto('file://' + path.join(__dirname, '..', 'index.html') + '?test'); await p.waitForTimeout(400);
  const list = guns === 'all' ? await p.evaluate(() => CB.GUNS.map((g) => g.id)) : guns.split(',');
  for (const g of list) {
    const url = await p.evaluate(({ g, slots, skin, W }) => {
      const G = CB.GUNS.find((q) => q.id === g), L = []; slots.split(',').forEach((s) => (s === 'scope' ? CB.SCOPES.filter((q) => (!q.only || q.only === g) && (!G.scopeLock || q.id === G.scope)) : CB.PARTS.filter((q) => q.slot === s && CB.partFits(q, G))).forEach((q) => L.push([s, q.id])));
      const cols = 3, h = Math.round(W * 0.4), c = document.createElement('canvas'); c.width = cols * W; c.height = Math.ceil(L.length / cols) * h; const x = c.getContext('2d'); x.fillStyle = '#4a545f'; x.fillRect(0, 0, c.width, c.height);
      L.forEach(([s, id], i) => { const cx = (i % cols) * W, cy = Math.floor(i / cols) * h; CB.drawGun(x, g, Object.assign(CB.defaultConfig(g), { [s]: id, skin }), cx + W / 2, cy + h / 2 + 6, W - 10, h - 14, { time: 1.3, shadow: false }); x.fillStyle = '#fff'; x.font = '11px sans-serif'; x.fillText(g + ' ' + id, cx + 5, cy + 12); });
      return c.toDataURL();
    }, { g, slots, skin, W: +W });
    fs.writeFileSync(path.join(__dirname, '..', 'shots', 'cfg_' + g + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log('sheets for', list.length, 'rifles, errors', bad); await b.close(); process.exit(bad ? 1 : 0);
})();
