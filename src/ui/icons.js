// Пиксельные значки 12x12
const PAL = { k: '#1c2430', w: '#fff4e0', b: '#a8582c', y: '#ffd54a', g: '#b9bec8', r: '#e2401f', o: '#ff8a1e', c: '#8fe3ff', W: '#2f8fe0', L: '#bfe6ff', s: '#e2c37a', S: '#c39f55', G: '#8d929c', D: '#6b707a', m: '#8a5a32', t: '#c08a4e', i: '#d3dbe6', R: '#a82a1c', T: '#1fa39a', p: '#aebcd0' };
const block = (a, b, c) => Array.from({ length: 12 }, (_, y) => y < 1 || y > 10 ? '............' : '.' + Array.from({ length: 10 }, (_, x) => x === 0 || x === 9 || y === 1 || y === 10 ? c : (x * 3 + y * 5) % 7 < 2 ? b : a).join('') + '.');
const ART = {
  hand: ['............', '.....kk.....', '....kwwk.k..', '...kkwwkkwk.', '..kwkwwkwwk.', '..kwwwwwwwk.', '.kkwwwwwwwk.', 'kwwkwwwwwwk.', 'kwwwwwwwwk..', '.kwwwwwwwk..', '..kwwwwwk...', '...kkkkk....'],
  hammer: ['............', '..kkkkkkk...', '.kgggggggk..', '.kgGGGGGgk..', '.kgggggggk..', '..kkkmkkk...', '....kmk.....', '....kmk.....', '....kmk.....', '....kmk.....', '....kkk.....', '............'],
  fire: ['.....r......', '....rr......', '....rrr.r...', '...rroor.r..', '..rrooorrr..', '..rooyoorr..', '.rrooyyoor..', '.rooyyyoorr.', '.rooywyyoor.', '.rroyywyor..', '..rrooyorr..', '...rrrrrr...'],
  cold: ['.....cc.....', '..c..cc..c..', '...c.cc.c...', '....cccc....', '.....cc.....', 'cccccwwccccc', 'cccccwwccccc', '.....cc.....', '....cccc....', '...c.cc.c...', '..c..cc..c..', '.....cc.....'],
  water: ['.....W......', '....WWW.....', '....WWW.....', '...WWWWW....', '..WWWWWWW...', '..WLWWWWW...', '.WWLWWWWWW..', '.WLLWWWWWW..', '.WLWWWWWWW..', '..WWWWWWW...', '...WWWWW....', '............'],
  sand: ['............', '............', '.....s......', '....sss.....', '....sSs.....', '...sssSs....', '..sSsssss...', '..sssSsss...', '.sssssssSs..', 'sSssSssssss.', 'ssssssSsssSs', '............'],
  lava: ['............', '..oo....oo..', '.oyyo..oyyo.', '.oyyyooyyyo.', '.oyyyyyyyyo.', 'roorroyyorro', 'rrkrrooorrkr', 'krrrkrrrrrrk', 'kkrrrrrkkrrr', 'rrrkkrrrrrkk', 'krrrrrrkrrrr', '............'],
  stone: block('g', 'G', 'D'), crate: ['............', '.mmmmmmmmmm.', '.mtttttttmm.', '.mmtttttmtm.', '.mtmtttmttm.', '.mttmtmtttm.', '.mtttmttttm.', '.mttmtmtttm.', '.mtmtttmttm.', '.mmtttttmtm.', '.mmmmmmmmmm.', '............'],
  ice: block('L', 'w', 'c'), iron: block('i', 'g', 'G'),
  steam: ['............', '....ww......', '...wwww.ww..', '..wwwwwwwww.', '.wwiwwwwwww.', '.wwwwwwiwww.', '..wwwwwwww..', '....w..w....', '...w..w..w..', '....w..w....', '...w..w..w..', '............'],
  oil: ['.....y......', '....yoy.....', '....yoo.....', '...yoooo....', '..yooooob...', '..oyooooob..', '.ooyoooobb..', '.oyyoooobb..', '.oyooooobb..', '..oooooob...', '...bbbbb....', '............'],
  powder: ['.......y....', '......ywy...', '.......y....', '......D.....', '.....D......', '.....DD.....', '....kDDk....', '...kkkDkk...', '..kDkkkkkk..', '.kkkkDkkDkk.', 'kDkkkkkkkkkk', '............'],
  domino: ['............', '...wwwwww...', '...wkwwkw...', '...wwwwww...', '...wkwwkw...', '...wwwwww...', '...gggggg...', '...wwwwww...', '...wwkkww...', '...wwkkww...', '...wwwwww...', '............'],
  barrel: ['......y.....', '.....yo.....', '...rrkkrr...', '..rRrrRrrR..', '..DDDDDDDD..', '..rRrrRrrR..', '..yyyyyyyy..', '..rRrrRrrR..', '..DDDDDDDD..', '..rRrrRrrR..', '...rrRrrR...', '............'],
  star: ['.....yy.....', '.....yy.....', '....yyyy....', 'yyyyyyyyyyyy', '.yyyyyyyyyy.', '..yyyyyyyy..', '..yyyyyyyy..', '..yyyyyyyy..', '.yyyy..yyyy.', '.yyy....yyy.', '.yy......yy.', '............'],
  back: ['............', '............', '.....w....w.', '....ww...ww.', '...www..www.', '..wwww.wwww.', '..wwww.wwww.', '...www..www.', '....ww...ww.', '.....w....w.', '............', '............']
};
const KEY = c => ['............', '...kkkk.....', '..kccccck...', '..kckkcck...', '..kck.kck...', '..kckkcck...', '..kccccck...', '...kcck.....', '...kcckk....', '...kccck....', '...kcckk....', '...kccck....'].map(r => r.replace(/c/g, c));
Object.assign(PAL, { 1: '#d0884a', 2: '#ffc63a', 3: '#2fce82', 4: '#4b8bff', 5: '#f0466a', 6: '#b98cff' });
Object.assign(ART, {
  bronze: KEY('1'), gold: KEY('2'), emerald: KEY('3'), sapphire: KEY('4'), ruby: KEY('5'), gem: ['............', '.....66.....', '....6ww6....', '...6w666....', '..6w66666...', '.66w666666..', '.666666666..', '..6666666...', '...66666....', '....666.....', '.....6......', '............'],
  speed: ['............', '............', 'y...y...y...', 'yy..yy..yy..', '.yy..yy..yy.', '..yy..yy..yy', '..yy..yy..yy', '.yy..yy..yy.', 'yy..yy..yy..', 'y...y...y...', '............', '............'], jump: ['.....33.....', '....3333....', '...333333...', '..33333333..', '....3333....', '....3333....', '....3333....', '............', '...wwwwww...', '..w......w..', '...wwwwww...', '............'],
  spikes: ['.....i......', '.i...i...i..', '..i.iii.i...', '...iiiii....', '..iiiiiii...', 'iiiiiiiiiii.', '..iiiiiii...', '...iiiii....', '..i.iii.i...', '.i...i...i..', '.....i......', '............'], dash: ['............', '......rr....', '.......rrr..', 'oooooo.rrrr.', '.......rrrrr', 'ooooooooorrr', '.......rrrrr', 'oooooo.rrrr.', '.......rrr..', '......rr....', '............', '............'],
  hover: ['............', '....wwww....', '...wwwwww...', '...wwwwww...', '...wwwwww...', '....wwww....', '............', '....c..c....', '...c.cc.c...', '....c..c....', '..c..cc..c..', '.....cc.....']
});
Object.assign(ART, { // для книги открытий
  rock: ['............', '............', '.....GG.....', '....GgGD....', '.....DD..GG.', '..GG....GgD.', '.GgGD....DD.', '..DD..GGG...', '.....GggGD..', '.GG..GgGGD..', 'GgGD..GDD...', '.DD.........'], hail: ['............', '....LL......', '...LwcL.....', '....cc..LL..', '.......LwcL.', '..LL....cc..', '.LwcL.......', '..cc..LLL...', '.....LwwcL..', '..LL.LwccL..', '.LwcL.ccc...', '..cc........'],
  smoke: ['............', '....DDD.....', '...DGGGD.DD.', '..DGGGGGDGD.', '..DGGGGGGGD.', '...DGGGGGD..', '..DGGGGGD...', '.DGGGGD.....', '.DGGGD......', '..DGGD......', '...DD.......', '............'], chips: ['............', '...mm.......', '..mttm...m..', '...mm..mttm.', '........mm..', '..m.........', '.mttm..mm...', '..mm..mttm..', '.......mm...', '.mttm....m..', '..mm...mttm.', '........mm..'],
  soil: ['............', '............', '............', '.....mm.....', '....mbbm....', '...mbkbbm...', '..mbbbbkbm..', '..bkbbbbbb..', '.mbbbkbbbbm.', '.bbkbbbbkbb.', 'mbbbbbkbbbbm', '............'], cracked: ['............', '.DDDDDkDDDD.', '.DgggkGgggD.', '.DgGgkggGgD.', '.DggggkgggD.', '.DgGggkkggD.', '.DggggGkggD.', '.DgggGkgggD.', '.DgGgkkggGD.', '.DggkggggGD.', '.DDkDDDDDDD.', '............'],
  boom: ['.....y......', '.y...y...y..', '..y.yoy.y...', '...yoooy....', '..yooroooy..', 'yyoorrrooyyy', '..yooroooy..', '...yoooy....', '..y.yoy.y...', '.y...y...y..', '.....y......', '............'], clock: ['............', '...kkkkkk...', '..kwwwwwwk..', '.kwwwkwwwwk.', '.kwwwkwwwwk.', '.kwwwkwwwwk.', '.kwwwkkkwwk.', '.kwwwwwwwwk.', '.kwwwwwwwwk.', '..kwwwwwwk..', '...kkkkkk...', '............'],
  spark: ['......yyyy..', '.....yyyy...', '....yyyy....', '....yyy.....', '...yyyyyyy..', '...wyyyyy...', '.....yyy....', '....yyy.....', '....yy......', '...yy.......', '...y........', '............'],
  livewater: ['.....T......', '....TTT.....', '....TTTy....', '...TTTyy....', '..TTTyyTT...', '..TLyyyyT...', '.TTLTyyTTT..', '.TLLyyTTTT..', '.TLTyTTTTT..', '..TTTTTTT...', '...TTTTT....', '............'],
  salt: ['............', '.....w......', '....www.....', '....wwp.w...', '..w.wpp.....', '...wwwpw....', '..wwpwwpp...', '..wwwwpwp...', '.wwpwwwwpp..', '.wwwwpwwwp..', 'wwpwwwwpwwp.', 'pppppppppp..'],
  magnet: ['............', '..rrrrrrrr..', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '.rrr....rrr.', '.rrr....rrr.', '.rrr....rrr.', '.rrr....rrr.', '.iii....iii.', '.iii....iii.', '.iii....iii.', '............'],
  wind: ['............', '......ww....', '.....w..w...', '........w...', '.wwwwwwww...', '............', 'cccccccccc..', '..........c.', '.wwwwww.c.c.', '.......w.c..', '....w..w....', '.....ww.....'],
  kick: ['............', '............', '..rrr.......', '.rwwrr...k..', 'rwwrrrr..kk.', 'rwrrrrrkkkkk', 'rrrrrrrkkkkk', 'rrrrrrr..kk.', '.rrrrr...k..', '..rrr.......', '............', '............'],
  copy: ['............', '...wwwwwww..', '...w.....w..', '.wwwwwww.w..', '.w.....w.w..', '.w.www.w.w..', '.w.....w.w..', '.w.www.w.w..', '.w.....www..', '.w.....w....', '.wwwwwww....', '............'], tick: ['............', '............', '..........w.', '.........ww.', '........ww..', '.w.....ww...', '.ww...ww....', '..ww.ww.....', '...www......', '....w.......', '............', '............'],
  play: ['............', '...w........', '...www......', '...wwww.....', '...wwwwww...', '...wwwwwww..', '...wwwwwww..', '...wwwwww...', '...wwww.....', '...www......', '...w........', '............'], pause: ['............', '............', '...ww..ww...', '...ww..ww...', '...ww..ww...', '...ww..ww...', '...ww..ww...', '...ww..ww...', '...ww..ww...', '...ww..ww...', '............', '............'],
  bulb: ['...yyyyy....', '..yywwyyy...', '.yywyyyyyy..', '.yywyyyyyy..', '.yyyyyyyyy..', '.yyyyyyyyy..', '..yyyyyyy...', '...yyyyy....', '...DDDDD....', '...gDgDg....', '...DDDDD....', '....ggg.....'],
  brine: ['.....T......', '....TTT.....', '....TTT.....', '...TTwTT....', '..TTTTTTT...', '..TLTTwTT...', '.TTLTTTTwT..', '.TLLTwTTTT..', '.TLTTTTwTT..', '..TwTTTTT...', '...TTTTT....', '............'],
  liveiron: ['............', '.cccccccccc.', '.cLLLLLyLLc.', '.cLLLLyyLLc.', '.cLLLyyLLLc.', '.cLLyyyyyLc.', '.cLLLLyyLLc.', '.cLLLyyLLLc.', '.cLLLyLLLLc.', '.cLLLLLLLLc.', '.cccccccccc.', '............'],
  book: ['............', '.bbbbb.bbbbb', '.bwwwwbwwwwb', '.bwGGwbwGGwb', '.bwwwwbwwwwb', '.bwGGwbwGGwb', '.bwwwwbwwwwb', '.bwGGwbwGGwb', '.bwwwwbwwwwb', '.bbbbbbbbbbb', '......b.....', '............']
});
export function drawIcon(canvas, id) {
  canvas.width = canvas.height = 12; const x = canvas.getContext('2d');
  ART[id].forEach((row, j) => [...row].forEach((c, i) => { if (PAL[c]) { x.fillStyle = PAL[c]; x.fillRect(i, j, 1, 1); } }));
}
export const ICONS = Object.keys(ART);
