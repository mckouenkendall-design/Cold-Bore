// ---------------------------------------------------------------------------
// The story wrapper: prologue, chapter cards, and the epilogue, which is built
// from the choices the player made.
// ---------------------------------------------------------------------------
// Every page is a few short sentences: each sentence comes up on its own (40b_cine.js), so a page
// is also a shot of the film that goes with it (40c_films.js). About twenty words is right.
const PROLOGUE = [
  { k: 'Three years ago', h: 'Harrow Ridge', p: 'Rook called the target. You found him in the glass.' },
  { p: 'His hands were up. They gave the order twice. You put the round a metre wide.' },
  { p: 'Then the ridge lit up. They told you Rook died there.' },
  { p: 'The army called it failure to engage, and sent you home.' },
  { k: 'Now', h: 'Port Calder', who: 'marlow', p: 'You work for the Ledger. There is no sign on the door. Marlow reads you a name, and you do the rest. She calls you Kestrel.' },
];

// intro and outro are lists of pages (one string is one page). A page may be a function of the
// story switches, so that a chapter can open on something you did.
const CHAPTERS = [
  { n: 1, title: 'Cold Start', place: 'Brickworks, Port Calder',
    intro: ['The Calloways have run these streets for forty years. Every Friday, every shop pays.', 'Marlow has a list. You start at the bottom of it.'],
    outro: ['Dutch Pell is dead and Brickworks is quiet. Detective Varga has a name for you: the Brickworks Ghost.', 'The money came in by sea. The docks belong to the old man\'s daughter.'] },
  { n: 2, title: 'Harbour Lights', place: 'The docks',
    intro: ['Maeve Calloway runs the harbour. The customs clerk is hers. So are the boats that come in dark.', 'There is wind off the water here. It moves the bullet.'],
    outro: ['Maeve is gone. One of her crates had a name on it: AUREL.', 'You asked Marlow about it. She changed the subject. Old August Calloway has run for the mountains.'] },
  { n: 3, title: 'High Country', place: 'The Ashlock mountains',
    intro: ['August Calloway has a lodge, a private road and nothing left to lose.', 'The shots are long up here. A bullet falls a long way before it lands.'],
    outro: ['The Calloways are finished. Pip found a page from the old man\'s accounts.', 'Somebody paid the Ledger to remove them. The name on the page is Aurel.'] },
  { n: 4, title: 'Glass Towers', place: 'Downtown Port Calder',
    intro: ['The work has moved downtown. Accountants. Engineers. People with lanyards.', 'Marlow calls them Calloway loose ends. Pip has stopped making jokes.'],
    outro: ['The Ledger sent men to kill its own armourer. They missed.', 'The prototype is in the back of her van. You both know who you work against now.'] },
  { n: 5, title: 'Dead Letters', place: 'Rail yard, estate, river',
    intro: ['No handler. No fee. You write the list now.', 'Caspian Aurel bought this city with other people\'s hands, yours included.',
      (f) => (f.sparedReyes ? 'Tomas Reyes lived, and he talked. So Detective Varga listens.' : f.savedBrandt ? 'Nadia Brandt lived, and she talked. So Detective Varga listens.' : 'Nobody is left to speak for you. Detective Varga is hunting you too.')],
    outro: ['Aurel is in the air, heading north.', 'The man who covered him shoots a way you know. He used to lie beside you and call the wind. Rook is alive.'] },
  { n: 6, title: 'Harrow Ridge', place: 'The proving ground',
    intro: ['It ends where it started. Aurel owns Harrow Ridge now.', 'Every shot here is the first from a cold barrel. You do not get it back.'],
    outro: '' },
  // After the ending. A set of extra contracts, not part of the five choices.
  { n: 7, title: 'The Back Room', place: 'After Harrow Ridge',
intro: ['Pip\'s locksmith shop has a good back room. People with nowhere else to go find their way to it.', 'A man called the Auditor has the Ledger\'s old client book. He wants every name in it to pay again.', 'He has hired a marksman of his own.'],
    outro: ['The book is ash. The Auditor\'s chair is empty.', 'Pip has hung a bell on the shop door. The rifle is under the bench. It will be cold again by morning.'] },
];
const CHAPTER_BY_N = {}; CHAPTERS.forEach((c) => { CHAPTER_BY_N[c.n] = c; });

// The five decisions, for the case board, the dossier and the moment itself. Each has the two ways
// it can go (the story switch it sets), a line for every way the contract can end that leads there,
// and what it changed later: later.yes when they lived, later.no when they did not.
//   when(sim)  the few seconds in the contract when it is being decided (the edges of the picture close in)
const DECISIONS = [
  { m: 'c2m5', flag: 'sparedReyes', who: 'reyes', q: 'Tomas Reyes saw your muzzle flash. He was walking to the detective.', yes: 'Reyes reached Varga', no: 'Reyes never reached the gate',
    ways: { shot: 'You shot Reyes', silenced: 'You let the gunman do it', spared: 'You shot the gunman', ran: 'Reyes ran for it' },
    later: { yes: 'Varga has a witness. She will remember who sent him to her.', no: 'Varga has a body and no witness. She is looking for you.' },
    when: (sim) => { const g = sim.byId.gun, r = sim.byId.reyes; return !!g && !!r && !g.hidden && !g.gone && !g.dead && !r.dead && !sim.did('reyes_safe'); } },
  { m: 'c4m5', flag: 'savedBrandt', who: 'brandt', q: 'Marlow ordered Nadia Brandt dead. A masked man was on the fire escape.', yes: 'Brandt finished her story', no: 'Brandt never finished it',
    ways: { saved: 'You stopped the masked man', waited: 'You waited, and he did it', toolate: 'You were too late', obeyed: 'You did as Marlow said' },
    later: { yes: 'Brandt went to Varga with everything on that wall. She will be there when you need her.', no: 'By morning the wall was bare. Nobody else is going to print it.' },
    when: (sim) => sim.did('mask_top') && sim.alive('brandt') && sim.alive('mask') },
  { m: 'c5m5', flag: 'sparedMarlow', who: 'marlow', q: 'Marlow was burning the files and leaving.', yes: 'You left Marlow for Varga', no: 'You ended it at the safehouse',
    ways: { spared: 'You wrecked her car and radio', killed: 'You shot Marlow' },
    later: { yes: 'She knows who gave the order at Harrow Ridge. She may tell you.', no: 'She knew who gave the order at Harrow Ridge. She will not tell you now.' },
    when: (sim) => { const v = sim.byId.mcar; return sim.alive('marlow') && !!v && sim.byId.marlow.inVeh === v; } },
  { m: 'c6m5', flag: 'sparedRook', who: 'rook', q: 'Rook stood up with his hands raised, the way the man did three years ago.', yes: 'You let Rook walk away', no: 'Rook stayed on the ridge',
    ways: { back: 'You shot him as he left', killed: 'You shot him, hands raised', early: 'You fired before he stood', rifle: 'You shot his rifle instead', wide: 'You put it wide, on purpose', held: 'You held your fire' },
    later: { yes: 'There is one shot left. Rook will call the wind for it.', no: 'There is one shot left. Nobody will call the wind for it.' },
    when: (sim) => sim.did('stood') && sim.alive('rook') && !sim.did('rookleft') },
  { m: 'c6m6', flag: 'arrestedAurel', who: 'aurel', q: 'Aurel\'s helicopter was lifting off. One shot.', yes: 'Varga arrested Aurel', no: 'Aurel never left Harrow Ridge',
    ways: { killed: 'You shot Aurel through the cabin', arrested: 'You took out the tail rotor' },
    later: { yes: 'He will stand in a courtroom and hear the names read out.', no: 'There will be no trial. There will be no speech.' },
    when: (sim) => sim.did('hover') && sim.alive('aurel') && !sim.did('obj:tail') },
];
const DECISION_BY_M = {}; DECISIONS.forEach((k) => { DECISION_BY_M[k.m] = k; });
// What an earlier decision has done to this contract: { who, text }, or null. Shown on its briefing.
const STORY_ECHO = {
  c5m1: (f) => echoVarga(f), c5m6: (f) => echoVarga(f), c5m7: (f) => echoVarga(f),
  c5m2: (f) => (f.savedBrandt ? { who: 'brandt', text: 'You saved Nadia Brandt. She is a guest here, and she will point him out.' } : echoVarga(f)),
  c5m4: (f) => (f.sparedReyes ? { who: 'reyes', text: 'You let Tomas Reyes live. He is the man in the van.' } : null),
  c6m3: (f) => (f.sparedReyes && f.savedBrandt ? { who: 'reyes', text: 'You let Reyes and Brandt live. They are walking in with Varga.' } : f.sparedReyes ? { who: 'reyes', text: 'You let Tomas Reyes live. He is walking in with Varga.' } : f.savedBrandt ? { who: 'brandt', text: 'You saved Nadia Brandt. She is walking in with Varga.' } : { who: 'varga', text: 'Varga is walking in alone. Nobody else is left to go with her.' }),
  c6m5: (f) => (f.sparedMarlow ? { who: 'marlow', text: 'You left Marlow alive. She has something to say about this.' } : null),
  c6m6: (f) => (f.sparedRook ? { who: 'rook', text: 'You let Rook walk away. He is calling the wind for you.' } : { who: 'rook', text: 'Rook is dead. You read the wind yourself.' }),
};
function echoVarga(f) {
  return f.sparedReyes ? { who: 'varga', text: 'You let Reyes live, so Varga is helping you.' } : f.savedBrandt ? { who: 'varga', text: 'You saved Brandt, so Varga is helping you.' } : { who: 'varga', text: 'Reyes and Brandt are dead. Varga is hunting you too.' };
}
CB.storyEcho = function (M) { const e = STORY_ECHO[M.id]; return e ? e(Save.data.flags || {}) : null; };
const ENDINGS = [
  { title: 'Clean Hands', how: 'Spare all five' }, { title: 'The Wide Shot', how: 'Spare three or four' },
  { title: 'Failure to Engage', how: 'Spare one or two' }, { title: 'Balanced Books', how: 'Spare none' },
];

// The films themselves are staged in 40c_films.js. A page of a chapter that has no film there gets a
// plain one made from this: the scene of contract m (from its position v), seen wide with its own
// people in it, and who the page is about.
const STORY_ART = {
  intro: {
    1: [{ m: 'c1m1' }, { m: 'c1m6', who: 'marlow' }],
    2: [{ m: 'c2m1', who: 'maeve' }, { m: 'c2m4', who: 'pip' }],
    3: [{ m: 'c3m1', who: 'august' }, { m: 'c3m3' }],
    4: [{ m: 'c4m1' }, { m: 'c4m3', who: 'pip' }],
    5: [{ m: 'c5m1', who: 'aurel' }, { m: 'c5m2', who: 'varga' }],
    6: [{ m: 'c6m1' }, { m: 'c6m6' }],
    7: [{ m: 'c7m3', who: 'pip' }, { m: 'c7m1' }],
  },
  outro: { 1: { m: 'c1m7', who: 'marlow' }, 2: { m: 'c2m7', who: 'aurel' }, 3: { m: 'c3m7', who: 'aurel' }, 4: { m: 'c4m7', who: 'pip' }, 5: { m: 'c5m7', who: 'rook' }, 6: { m: 'c6m6' }, 7: [{ m: 'c7m5' }, { m: 'c7m3', who: 'pip' }] },
};

const CH1_AFTER = {
  c1m1: 'Clean. The shopkeepers of Brickworks keep their Friday takings for the first time in years. One collector is not a crew, though. Follow the money.',
  c1m2: 'The bag never arrived. The Calloways will count it twice tonight and come up short both times.',
  c1m3: 'Both spotters, and the dice game never knew it had been watched over. They will move it again. It will not help them.',
  c1m4: 'The coroner will write "misadventure". The piano was a write-off. Voss was heavily insured, which is funny if you think about it.',
  c1m5: 'The driver took him to the hospital at full speed, which was considerate, and four minutes too late.',
  c1m6: 'No bookkeeper, no books. Nobody in that family now knows who owes what. Dutch Pell will have to come out and sort it in person.',
  c1m7: 'Dutch Pell ran Brickworks for twenty years and it ended in the dark with a phone in his hand. Detective Varga saw a man fall and nothing else. She has opened a file. She is calling you the Brickworks Ghost.',
};

function missionText(M, key) {
  const v = M[key]; const f = Save.data.flags;
  if (typeof v === 'function') return v(f);
  if (v === undefined && key === 'after') return CH1_AFTER[M.id] || '';
  return v;
}
function speakerOf(M) {
  const s = typeof M.speaker === 'function' ? M.speaker(Save.data.flags) : M.speaker;
  return s || (M.ch >= 5 ? 'Pip' : 'Marlow');
}

// The ending, assembled from the five choices. lines are the pages in order (one for each choice,
// then the verdict, then Pip); pages says what each one is about.
function epilogue(f) {
  const kept = ['arrestedAurel', 'sparedRook', 'sparedMarlow', 'savedBrandt', 'sparedReyes'].reduce((n, k) => n + (f[k] ? 1 : 0), 0);
  const E = [
    ['arrestedAurel', 'Caspian Aurel walked off the pad with his hands on his head. The trial took eleven months. He will not see the harbour again.',
      'Caspian Aurel did not leave Harrow Ridge. The Aurel Group denied everything for a week. Then there was no Aurel Group.'],
    ['sparedRook', 'Rook walked down off the ridge and kept walking. Months later a postcard came. No message, only a wind reading. It was correct.',
      'Rook stayed on the ridge. You carried his rifle down yourself and gave it to Varga. Neither of you said anything.'],
    ['sparedMarlow', 'Marlow gave the court every name in the Ledger, in order. Yours was not one of them. Nobody has asked her why.',
      'Marlow\'s files burned with the safehouse. Who paid for what in Port Calder went with her.'],
    ['savedBrandt', 'Nadia Brandt\'s story ran on a Sunday, across six pages. She marked one line in your copy: "A source who cannot be named declined to fire."',
      'Nadia Brandt\'s notes were still on her wall. Somebody else finished the story. Her name went first.'],
    ['sparedReyes', 'Tomas Reyes went back to the docks. He testified twice. He still waves at empty rooftops, in case.',
      'There is a brass plate on the dock gate now. It has a docker\'s name on it. You have read it more than once.'],
  ];
  const pages = E.map((e) => { const D = DECISIONS.find((k) => k.flag === e[0]); return { flag: e[0], who: D.who, m: D.m, yes: !!f[e[0]], p: f[e[0]] ? e[1] : e[2] }; });
  let title, last;
  if (kept === 5) { title = 'Clean Hands'; last = 'Five times the easy answer was the trigger. Five times you found another. Varga closed the Ghost file herself. Under "suspect" she wrote: none.'; }
  else if (kept === 0) { title = 'Balanced Books'; last = 'Every name on every list, yours and theirs. The books balance. Varga keeps the Ghost file open on her desk.'; }
  else if (kept >= 3) { title = 'The Wide Shot'; last = 'You missed on purpose once, and it cost you everything. This time it mostly worked. Varga marked the Ghost file inactive. That is not the same as closed.'; }
  else { title = 'Failure to Engage'; last = 'Some you spared and some you did not. You could not always say why. Varga keeps the Ghost file in a drawer.'; }
  pages.push({ flag: 'verdict', who: 'varga', p: last }, { flag: 'pip', who: 'pip', p: 'Pip opened a locksmith\'s shop with a very good back room. The rifle is in a case under the bench. It has been cold a long time.' });
  return { title, lines: pages.map((q) => q.p), pages, kept };
}
