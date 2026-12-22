// Every menu screen in one go: a picture of each at one or more sizes, plus the same layout audit
// test/ui_wide.js uses (words spilling, things cut off, too small to tap, outside the safe area).
// Quicker than ui_wide.js because it jumps straight to each screen instead of tapping its way there.
//
// usage: node test/menus.js [prefix] [sizes] [names]
//   prefix  start of each picture's name in shots/ (default "m")
//   sizes   844,667,932 (default all three). 667 is also run with no notch, as "667f"
//   names   only these screens, e.g. board,bench
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const src = fs.readFileSync(path.join(__dirname, 'ui_wide.js'), 'utf8');
const grab = (name) => { const i = src.indexOf('function ' + name), j = src.indexOf('\n}\n', i); return '(' + src.slice(i, j + 2) + ')'; };
const AUDIT = grab('auditInPage'), RICH = grab('richSaveInPage');
const SIZES = { tall: [390, 844, 0, 20], 844: [844, 390, 50, 21], 667: [667, 375, 50, 21], '667f': [667, 375, 0, 0], 932: [932, 430, 59, 21] };

const fakeRes = (o) => Object.assign({ win: true, stars: 3, clean: true, precise: true, challenge: true, shots: 1, par: 1, time: 74.3, retryAt: 31, kills: [{ how: 'shot', id: 't', part: 'head', t: 70 }], outcome: null, stats: { longest: 487, heads: 1, kills: 1, duck: true } }, o || {});
const SCREENS = {
  title: () => { CB.UI.title(); },
  titlenew: () => { const d = CB.Save.data, m = d.missions, p = d.seen.prologue; d.missions = {}; d.seen.prologue = 0; CB.UI.title(); d.missions = m; d.seen.prologue = p; },
  howto: () => { CB.UI.title(); CB.UI.howTo(); },
  board: () => { CB.UI.closeOverlay(); CB.UI.attractStop(); CB.UI.tab = 'contracts'; CB.UI.chapter = 3; CB.UI._chSet = true; CB.UI.hub(); },
  board1: () => { CB.UI.chapter = 1; CB.UI.hub(); },
  board6: () => { CB.UI.chapter = 6; CB.UI.hub(); },
  boardend: () => { CB.UI.chapter = 3; CB.UI.hub(); document.querySelector('#ui .scroll').scrollTop = 9999; },
  brief: () => { CB.UI.brief(CB.MISSIONS[15]); },
  brief2: () => { const m = CB.MISSIONS.find((x) => x.vantages && x.vantages.length > 1); CB.UI.brief(m); },
  briefend: () => { document.querySelector('.brief .main.scroll').scrollTop = 9999; },
  showhow: () => { CB.UI.brief(CB.MISSIONS[1]); CB.UI.showHow(CB.MISSIONS[1]); },
  gunpick: () => { CB.UI.closeOverlay(); CB.UI.gunPicker(CB.MISSIONS[1]); },
  armory: () => { CB.UI.closeOverlay(); CB.UI.tab = 'armory'; CB.UI.hub(); },
  armoryend: () => { document.querySelector('#ui .scroll').scrollTop = 9999; },
  bench: () => { CB.UI.bench('halden'); },
  benchmid: () => { document.querySelector('.bench .main.scroll').scrollTop = 260; },
  benchend: () => { document.querySelector('.bench .main.scroll').scrollTop = 9999; },
  benchbuy: () => { CB.UI.bench('corvid'); },
  benchlock: () => { CB.UI.bench('aria'); },
  pick: () => { CB.UI.bench('halden'); CB.UI.partPicker('halden', 'muzzle'); },
  pickscope: () => { CB.UI.closeOverlay(); CB.UI.partPicker('halden', 'scope'); },
  preview: () => { CB.UI.partPreview('halden', 'barrel', 'br_heavy'); },
  skins: () => { CB.UI.closeOverlay(); CB.UI.skinFilter = null; CB.UI.skinPicker('halden'); },
  inspect: () => { CB.UI.inspectSkin('kintsugi', 'halden', () => CB.UI.closeOverlay()); },
  gunroom: () => { CB.UI.closeOverlay(); CB.UI.gallery(); },
  collection: () => { CB.UI.tab = 'collection'; CB.UI.colTab = 'skins'; CB.UI.hub(); },
  caches: () => { CB.UI.closeOverlay(); CB.UI.tab = 'collection'; CB.UI.colTab = 'caches'; CB.UI.hub(); },
  cachesend: () => { document.querySelector('#ui .scroll').scrollTop = 9999; },
  medals: () => { CB.UI.colTab = 'medals'; CB.UI.hub(); },
  progress: () => { CB.UI.colTab = 'progress'; CB.UI.hub(); },
  cacheready: () => { CB.UI.colTab = 'caches'; CB.UI.hub(); CB.UI.openCache('vault'); },
  cacheopen: () => { document.querySelector('#overlay [data-a="skip"]').click(); },
  dossier: () => { CB.UI.closeOverlay(); CB.UI.tab = 'dossier'; CB.UI.hub(); },
  dossierend: () => { document.querySelector('#ui .scroll').scrollTop = 9999; },
  looks: () => { CB.UI.looks(); },
  range: () => { CB.UI.closeOverlay(); CB.UI.tab = 'range'; CB.UI.rangeTab = 'free'; CB.UI.hub(); },
  goals: () => { CB.UI.tab = 'contracts'; CB.UI.chapter = 3; CB.UI.hub(); CB.UI.goalSheet(); },
  drills: () => { CB.UI.rangeTab = 'drills'; CB.UI.hub(); },
  drillres: () => { CB.UI.drillResult(CB.drillMission('plates'), { win: true, time: 15, shots: 6, stats: { dhits: 5, dLast: 13.2 } }, {}); },
  settings: () => { CB.UI.tab = 'settings'; CB.UI.hub(); },
  settingsend: () => { document.querySelector('#ui .scroll').scrollTop = 9999; },
  results: (R) => { const M = CB.MISSIONS[17]; CB.UI.results(M, R, { missionId: M.id, log: [], opts: { gun: 'halden' } }); if (CB.UI.pay) { CB.UI.pay.end(); } CB.UI.closeOverlay(); },
  resultsend: () => { document.querySelector('.results .main.scroll').scrollTop = 9999; },
  resultsmess: (R) => { const M = CB.MISSIONS[16]; CB.UI.results(M, Object.assign({}, R, { clean: false, precise: false, challenge: false, stars: 1, shots: 4, alarmBy: 'witness', seenBy: { who: 'a night watchman on the gantry', what: 'he found the body', where: 'by the crane', t: 51 }, stats: { longest: 1204, heads: 0 } }), { missionId: M.id, log: [], opts: { gun: 'halden' } }); CB.UI.pay.end(); CB.UI.closeOverlay(); },
  lose: (R) => { const M = CB.MISSIONS[18]; CB.UI.results(M, Object.assign({}, R, { win: false, stars: 0, fail: { code: 'civ', text: 'You shot a bystander. The Ledger does not pay for mistakes, and the police do not forget them.' } }), { missionId: M.id, log: [], opts: { gun: 'halden' } }); CB.UI.pay.end(); },
  rankup: () => { const w = CB.RANKS ? null : null; CB.Save.data.xp = 0; const p = CB.UI._fakeRank(); CB.UI.rankUp(p); },
  unbox: () => { CB.UI.closeOverlay(); CB.UI.unbox('corvid', 'Bought from Pip', true); },
  rank: () => { CB.UI.closeOverlay(); CB.UI.tab = 'contracts'; CB.UI.hub(); CB.UI.rankInfo(); },
  chend: () => { CB.UI.closeOverlay(); CB.UI.chapterBoard(2, () => CB.UI.hub()); },
  story: () => { CB.UI.closeOverlay(); CB.UI.chapterIntro(4, () => CB.UI.hub()); },
  prologue: () => { CB.UI.prologue(); },
  outro: () => { CB.UI.chapterOutro(1, () => CB.UI.hub()); },
  epilogue: () => { CB.UI.epilogue(() => CB.UI.hub()); },
  decided: (R) => { const M = CB.MISSIONS.find((m) => m.id === 'c4m5'); CB.UI.results(M, Object.assign({}, R, { outcome: M.outcomes[1] }), { missionId: M.id, log: [], opts: { gun: 'halden' } }); },
};
const WAIT = { board: 2200, board1: 2200, board6: 1500, brief: 1600, brief2: 1600, showhow: 1200, chend: 3800, story: 4200, prologue: 3000, outro: 4000, epilogue: 5000, decided: 7000, title: 1200, titlenew: 900, cacheready: 1300, cacheopen: 1600, unbox: 1800, rankup: 1300, results: 1500, resultsmess: 900, lose: 1200, bench: 900, collection: 900 };

(async () => {
  const [prefix = 'm', sizes = '844,667,667f,932', names = ''] = process.argv.slice(2);
  const only = names ? names.split(',') : null, shots = path.join(__dirname, '..', 'shots'); fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch(); let bad = 0;
  for (const s of sizes.split(',')) {
    const [w, h, side, bot] = SIZES[s];
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage(); let cur = '';
    page.on('pageerror', (e) => { bad++; console.log(s, cur, 'PAGEERROR', e.message, (e.stack || '').split('\n').slice(1, 4).join(' ')); });
    await page.goto('file://' + path.join(__dirname, '..', 'index.html') + '?test'); await page.waitForTimeout(400);
    await page.evaluate((i) => { const r = document.documentElement.style; r.setProperty('--sal', i[0] + 'px'); r.setProperty('--sar', i[0] + 'px'); r.setProperty('--sab', i[1] + 'px'); CB.Game.resize(); }, [side, bot]);
    await page.evaluate('(' + RICH + ')()');
    await page.evaluate(() => { CB.Save.data.flags.sparedReyes = true; if (CB.Medals) CB.Medals.sweep(); });
    for (const n of Object.keys(SCREENS)) {
      if (only && only.indexOf(n) < 0) continue; cur = n;
      if (n === 'rankup') continue; // needs a real result; see ui_wide.js 60b
      try { await page.evaluate('(' + SCREENS[n].toString() + ')(' + JSON.stringify(fakeRes()) + ')'); } catch (e) { bad++; console.log(s, n, 'THREW', e.message.split('\n')[0]); continue; }
      await page.waitForTimeout(WAIT[n] || 600);
      await page.screenshot({ path: path.join(shots, prefix + '_' + s + '_' + n + '.png') });
      const out = (await page.evaluate('(' + AUDIT + ')(null)'));
      out.forEach((o) => { if (o.indexOf('NOTE') !== 0) bad++; console.log(s, n, o); });
    }
    await ctx.close();
  }
  await browser.close();
  console.log(bad ? bad + ' problems' : 'all clean'); process.exitCode = bad ? 1 : 0;
})();
