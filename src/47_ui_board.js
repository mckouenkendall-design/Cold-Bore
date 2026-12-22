// ---------------------------------------------------------------------------
// Contracts as a contact sheet: a photograph for each one, taken where it happens, with whoever it
// is about standing large in the front of it. The next one to play is the wide one with the amber
// edge. Finished ones are crossed out in red pencil and carry their stars. A chapter fits on one
// screen. When a chapter ends, its sheet comes up with every target crossed out, the chapter's
// totals and the choice you made, before its last page. Above the photographs is one slim strip: the
// goal that matters now, the daily contract and Overwatch (57_goals.js).
// ---------------------------------------------------------------------------

// How bright a picture is, 0 to 255, from a tiny copy of it.
function boardLight(cv) {
  const t = document.createElement('canvas'); t.width = 12; t.height = 8; const x = t.getContext('2d'); x.drawImage(cv, 0, 0, 12, 8);
  const p = x.getImageData(0, 0, 12, 8).data; let s = 0; for (let i = 0; i < p.length; i += 4) s += p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11;
  return s / 96;
}
// The photograph of a contract: the place, exposed so that even a night can be read, a glow of its
// own light behind the target, and the target close to the camera. Drawn once per size and kept.
UI.tphotos = {};
UI.targetPhoto = function (M, w, h, empty) { // empty: the place without the target, for a contract not open yet
  w = Math.round(w); h = Math.round(h);
  const key = M.id + '/' + w + 'x' + h + '/' + JSON.stringify(Save.data.flags || {}) + (empty ? '-' : '');
  if (UI.tphotos[key]) return UI.tphotos[key];
  const dpr = Math.min(2, window.devicePixelRatio || 1), cv = document.createElement('canvas');
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const x = cv.getContext('2d'); x.scale(dpr, dpr);
  const shot = UI.shoot(M, 0, w, h, true), sim = shot && shot.sim;
  let T = [];
  if (sim && !empty) {
    let ids = (sim.rules.kill || []).slice(); if (!ids.length) ids = sim.actors.filter((a) => a.role === 'target').map((a) => a.id);
    T = ids.map((id) => sim.byId[id]).filter((a) => a && a.plane).slice(0, 3);
  }
  x.fillStyle = '#3a444f'; x.fillRect(0, 0, w, h);
  if (shot) {
    x.drawImage(shot.cv, 0, 0, w, h);
    // expose it: add the picture to itself until a night reads like a long exposure
    let need = clamp(104 / Math.max(10, boardLight(shot.cv)) - 1, 0, 2.4);
    x.globalCompositeOperation = 'lighter';
    for (; need > 0.02; need -= 1) { x.globalAlpha = Math.min(1, need); x.drawImage(shot.cv, 0, 0, w, h); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  const tm = sim ? sim.S.time : 'day', air = { night: '150,184,240', dusk: '255,190,140', dawn: '255,206,170', day: '232,240,246', overcast: '218,228,236', snow: '236,242,250' }[tm] || '225,232,240';
  const n = Math.max(1, T.length), mid = n > 1 ? 0.5 : 0.62;
  const hz = x.createLinearGradient(0, h * 0.25, 0, h); hz.addColorStop(0, 'rgba(' + air + ',0)'); hz.addColorStop(1, 'rgba(' + air + ',0.3)'); x.fillStyle = hz; x.fillRect(0, 0, w, h);
  const gl = x.createRadialGradient(w * mid, h * 0.42, 2, w * mid, h * 0.42, h * 0.75); gl.addColorStop(0, 'rgba(' + air + ',0.62)'); gl.addColorStop(1, 'rgba(' + air + ',0)'); x.fillStyle = gl; x.fillRect(0, 0, w, h);
  if (T.length) {
    const k = (h * (n > 1 ? 1.05 : 1.2)) / 2.05, step = Math.min(k * 0.85, (w * 0.86) / n);
    T.forEach((A, i) => {
      const C = Object.assign(Object.create(Object.getPrototypeOf(A)), A, { inVeh: null, hidden: false, gone: false, dead: false, anim: 'stand', animCur: 'stand', animFrom: null, faceS: undefined, face: i === n - 1 && n > 1 ? -1 : 1, seat: undefined, y: A.inVeh ? 0 : A.y });
      x.save(); x.translate(w * mid + (i - (n - 1) / 2) * step, h * 0.08 + k * 1.98); x.scale(k, -k); x.translate(-C.x, -C.y);
      try { drawFigure(x, C, { px: 1 / k, t: 1, ink: '#12151a', light: 1, rim: 'rgba(255,246,228,0.7)', wind: 0 }); } catch (e) { /* drawn without */ }
      x.restore();
    });
  } else if (!empty && sim && sim.rules.destroy && sim.rules.destroy.length) { // a job against a thing: ringed in red pencil where it stands
    const cx = w / 2, cy = h * 0.45, r = h * 0.24;
    x.strokeStyle = '#e8402f'; x.lineWidth = 2.5; x.lineCap = 'round'; x.beginPath();
    for (let a = -0.4; a < TAU + 0.35; a += 0.15) { const q = r * (1 + 0.04 * Math.sin(a * 2.3) + a * 0.008); x.lineTo(cx + Math.cos(a) * q * 1.15, cy + Math.sin(a) * q); } x.stroke();
  }
  const R = makeRng(hashStr(M.id)); x.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 160; i++) x.fillRect(R.f() * w, R.f() * h, 1, 1);
  cv._mid = T.length ? mid : 0.5; UI.tphotos[key] = cv;
  return cv;
};
// Two strokes of red pencil across a finished contract.
const BOARD_X = '<svg class="xout" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M9 13C30 33 58 62 90 88"/><path d="M89 10C66 36 38 63 10 91"/></svg>';

// The three stars.
function boardStars(n) { let s = ''; for (let i = 0; i < 3; i++) s += '<i class="' + (i < n ? 'on' : '') + '">' + ICON.star + '</i>'; return s; }

UI.contracts = function () {
  const d = Save.data;
  // open on the furthest chapter reached the first time
  if (!UI._chSet) { UI._chSet = true; for (let n = CHAPTERS.length; n >= 1; n--) if (Progress.chapterOpen(n)) { UI.chapter = n; break; } }
  const n = UI.chapter, c = CHAPTER_BY_N[n], list = MISSIONS.filter((m) => m.ch === n), open = Progress.chapterOpen(n);
  if (open && !d.seen['ch' + n]) return UI.chapterIntro(n, () => UI.contracts());
  const st = list.reduce((s, m) => s + ((d.missions[m.id] && d.missions[m.id].stars) || 0), 0);
  const nch = list.filter((m) => d.missions[m.id] && d.missions[m.id].ch).length, ndk = list.filter((m) => d.ducks[m.id]).length;
  const chips = CHAPTERS.map((k) => { const o = Progress.chapterOpen(k.n); return `<button class="chip ${k.n === n ? 'on' : ''} ${o ? '' : 'locked'}" data-a="chap" data-n="${k.n}" aria-label="Chapter ${k.n}, ${esc(k.title)}${o ? '' : ', not open yet'}"><b>${ROMAN[k.n]}</b></button>`; }).join('');
  const next = open ? list.find((m) => Progress.missionOpen(m) && !(d.missions[m.id] && d.missions[m.id].done)) : null;
  const closed = open && Progress.chapterDone(n), wide = list.length % 4 === 3 ? next || list[list.length - 1] : null; // one wide picture squares off a chapter of seven
  const cards = open ? list.map((m) => {
    const rec = d.missions[m.id] || { stars: 0 }, ok = Progress.missionOpen(m), done = !!rec.done;
    const isChoice = m.outcomes && m.outcomes.some((o) => o.set), cls = m === wide ? 'wide' : '';
    if (!ok) return `<button class="mrow shut ${cls}" data-a="mission" data-id="${m.id}" data-snd="deny" aria-label="Not open yet"><canvas data-tphoto="${m.id}" data-empty data-lazy></canvas>${ICON.lock}</button>`;
    return `<button class="mrow ${done ? 'done' : ''} ${next === m ? 'next' : ''} ${cls}" data-a="mission" data-id="${m.id}">
      <canvas data-tphoto="${m.id}" data-lazy></canvas>${done ? BOARD_X : ''}
      ${next === m ? '<em class="mflag">Next</em>' : isChoice ? '<em class="mflag pick">A choice</em>' : ''}
      <span class="mt"><b>${esc(m.title)}</b><span class="mm"><i>${m.range} m</i>${done ? `<span class="stars">${boardStars(rec.stars || 0)}</span>` : ''}${rec.ch ? `<i class="medal" title="Challenge done">${ICON.medal}</i>` : ''}${d.ducks[m.id] ? `<i class="duck" title="Rubber duck found">${ICON.duck}</i>` : ''}</span></span></button>`;
  }).join('') : `<div class="empty">${ICON.lock}<p>Finish chapter ${ROMAN[n - 1]} to open this one.</p></div>`;
  UI.render(UI.shell(`<div class="chips">${chips}</div><div class="ch-t"><h2>${esc(c.title)}</h2><p>${open ? `${st} of ${list.length * 3}<i style="font-style:normal"> stars</i>` : 'Not open yet'}</p></div>`, `${UI.goalStrip()}
    <div class="scroll board">
      <div class="mlist n${list.length}">${cards}</div>
      ${open ? `<div class="chfoot"><button class="lnk" data-a="story">Watch the chapter opening</button>${closed && c.outro ? '<button class="lnk" data-a="outro">How it ended</button>' : ''}${d.seen.ending && n === 6 ? '<button class="lnk" data-a="epi">Read the ending again</button>' : ''}<span>${nch} of ${list.length} challenges, ${ndk} of ${list.length} ducks</span></div>` : ''}
    </div>`), UI.shellHandlers(Object.assign({}, UI.goalHandlers, {
    chap(ds) { UI.chapter = +ds.n; UI.contracts(); },
    story() { UI.chapterIntro(n, () => UI.contracts()); },
    outro() { UI.cards([{ h: c.title, p: c.outro }], () => UI.contracts(), 'End of chapter ' + ROMAN[n], [STORY_ART.outro[n]]); },
    epi() { UI.epilogue(() => UI.contracts()); },
    mission(ds) { const M = MISSION_BY_ID[ds.id]; if (!Progress.missionOpen(M)) { UI.toast('Finish the contract before it first.'); return; } UI.brief(M); },
  })), 'is-contracts');
  CB.Goals.sweep();
};

// The end of a chapter: the board with every target crossed out one after another, a CLOSED stamp,
// the chapter's totals and the choice made in it. Continue goes on to the chapter's last page.
UI.chapterBoard = function (n, go) {
  const d = Save.data, c = CHAPTER_BY_N[n], list = MISSIONS.filter((m) => m.ch === n);
  const st = list.reduce((s, m) => s + ((d.missions[m.id] && d.missions[m.id].stars) || 0), 0);
  const nch = list.filter((m) => d.missions[m.id] && d.missions[m.id].ch).length, ndk = list.filter((m) => d.ducks[m.id]).length;
  const cr = list.reduce((s, m) => s + m.reward.cr, 0);
  const dec = DECISIONS.filter((k) => MISSION_BY_ID[k.m] && MISSION_BY_ID[k.m].ch === n);
  const decHtml = dec.map((k) => { const o = (d.missions[k.m] || {}).outcome, yes = !!d.flags[k.flag]; return `<div class="ce-dec"><canvas data-portrait="${k.who}"></canvas><div><b>${esc(o && k.ways[o] ? k.ways[o] : yes ? k.yes : k.no)}</b><span>It changes what comes later.</span></div></div>`; }).join('');
  const cards = list.map((m, i) => `<div class="mrow done ce" style="--d:${(0.25 + i * 0.18).toFixed(2)}s"><canvas data-tphoto="${m.id}"></canvas>${BOARD_X}<span class="mt"><span class="mm"><span class="stars">${boardStars((d.missions[m.id] || {}).stars || 0)}</span></span></span></div>`).join('');
  const tStamp = 0.25 + list.length * 0.18 + 0.2;
  UI.render(`<div class="scr chend">
    <div class="ce-board"><div class="mlist n${list.length}">${cards}</div></div>
    <div class="ce-side">
      <h2>${esc(c.title)}</h2>
      <div class="ce-stamp" style="animation-delay:${tStamp.toFixed(2)}s">Closed</div>
      <div class="ce-tot"><div><b>${st}<small>/${list.length * 3}</small></b><i>stars</i></div><div><b>${nch}<small>/${list.length}</small></b><i>challenges</i></div><div><b>${ndk}<small>/${list.length}</small></b><i>ducks</i></div><div><b>${fmtCr(cr)}</b><i>credits</i></div></div>
      ${decHtml ? '' + decHtml : ''}
      <div class="cta"><button class="btn pri big wide" data-a="next" data-snd="go">Continue</button></div>
    </div></div>`, {
    next() { const f = () => go(); if (c.outro) UI.cards([{ h: c.title, p: c.outro }], f, 'End of chapter ' + ROMAN[n], [STORY_ART.outro[n]]); else f(); },
  }, 'is-chend');
};
