// Пиксельные значки 12x12
const PAL = { k: '#1c2430', w: '#fff4e0', b: '#a8582c', y: '#ffd54a', g: '#b9bec8', r: '#e2401f', o: '#ff8a1e', c: '#8fe3ff', W: '#2f8fe0', L: '#bfe6ff', s: '#e2c37a', S: '#c39f55', G: '#8d929c', D: '#6b707a', m: '#8a5a32', t: '#c08a4e', i: '#d3dbe6', R: '#a82a1c' };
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
export function drawIcon(canvas, id) {
  canvas.width = canvas.height = 12; const x = canvas.getContext('2d');
  ART[id].forEach((row, j) => [...row].forEach((c, i) => { if (PAL[c]) { x.fillStyle = PAL[c]; x.fillRect(i, j, 1, 1); } }));
}
export const ICONS = Object.keys(ART);
