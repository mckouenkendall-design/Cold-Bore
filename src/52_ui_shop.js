// ---------------------------------------------------------------------------
// What changes every day: the daily contract's line on the title (the contract itself is six
// Overwatch jobs, 56_ui_overwatch.js) and Pip's shelf (on the Caches page). Both turn over at midnight.
// ---------------------------------------------------------------------------
UI.isDaily = function () { return false; }; // (no story contract is ever the daily one any more; the briefing still asks)
UI.dailyPay = function () { return ''; };
// One line for the title card.
UI.dailyLine = function () {
  if (!CB.Overwatch || !CB.Overwatch.open()) return '';
  const T = CB.Overwatch.daily(); if (T.done) return 'Daily contract done. ' + (T.streak > 1 ? T.streak + ' days in a row.' : 'A new one at midnight.');
  return 'Daily contract: ' + fmtCr(T.cr) + ' credits' + (T.cache ? ' and a cache' : '') + (T.streak ? '. Day ' + T.next + ' in a row.' : '.');
};

// Pip's shelf, at the top of the Caches page.
UI.shelfHtml = function () {
  const d = Save.data, S = Progress.shelf(); if (!S.items.length) return '';
  const cell = (it, i) => {
    const sold = !!S.sold[i] || Progress.shelfOwned(it), can = !sold && d.credits >= it.price;
    let pic, name, kind;
    if (it.k === 'skin') { const s = SKIN_BY_ID[it.id], g = uiSkinGroup(s); pic = `<span class="sh-pic bed"><canvas data-swatch="${s.id}" data-rifle data-gun="${d.equipped}" data-lazy></canvas></span>`; name = s.name; kind = `<i class="${g.cls}">${RAR[s.r]} skin</i>`; }
    else if (it.k === 'card') { pic = `<span class="sh-pic"><canvas data-card="${it.id}" data-lazy></canvas></span>`; name = COS_CARD_BY_ID[it.id].name; kind = '<i>Calling card</i>'; }
    else { pic = `<span class="sh-pic tint"><canvas data-tint="${it.id}" data-lazy></canvas></span>`; name = COS_TINT_BY_ID[it.id].name; kind = '<i>Reticle tint</i>'; }
    const cls = it.k === 'skin' ? uiSkinGroup(SKIN_BY_ID[it.id]).cls : 'rt';
    return `<div class="shelfi ${cls} ${sold ? 'sold' : ''}">${pic}<b>${esc(name)}</b>${kind}
      ${sold ? `<span class="sh-sold">${ICON.check} Yours</span>` : `<button class="btn ${can ? 'pri' : 'ghost off'}" data-a="buyshelf" data-i="${i}" data-quiet="1">${fmtCr(it.price)} cr</button>`}</div>`;
  };
  return `<div class="shelf"><div class="sh-hd"><div><h4>Pip's shelf</h4><p class="dim">Fixed prices, no luck. New stock in ${Progress.hoursLeft()} h.</p></div></div>
    <div class="shelfrow">${S.items.map(cell).join('')}</div></div>`;
};
// The handler the Caches page adds for the shelf's buttons.
UI.shelfBuy = function (ds) {
  const S = Progress.shelf(), it = S.items[+ds.i], err = Progress.buyShelf(+ds.i);
  if (err) { Sfx.ui('deny'); UI.toast(err, 'bad'); return; }
  Sfx.ui('buy');
  const name = it.k === 'skin' ? SKIN_BY_ID[it.id].name : it.k === 'card' ? 'Calling card: ' + COS_CARD_BY_ID[it.id].name : 'Reticle tint: ' + COS_TINT_BY_ID[it.id].name;
  UI.toast(name + ' is yours.' + (it.k === 'skin' ? ' Fit it from the Skins page or the workbench.' : ' Choose it in the Dossier, under Looks.'), 'good');
  (Progress.lastSets || []).forEach((s, i) => setTimeout(() => UI.toast('Set complete: ' + s.name + '. +' + fmtCr(s.cr) + ' cr and a ' + CACHE_NAME[s.cache].toLowerCase() + '.', 'good'), 900 + i * 900));
  UI.keepScroll(); UI.collection();
};
