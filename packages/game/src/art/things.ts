import { COLOR, css } from './palette.ts';
import { darker, PAINTS } from './people.ts';

/**
 * Small pictures of everything that can be bought, 12 x 12 pixels. `a` is the colour of the thing and
 * `b` its shade. The other letters are fixed colours.
 */
const INKS: Readonly<Record<string, number>> = {
  w: PAINTS.white,
  k: 0x3a3f4a,
  g: PAINTS.grey,
  y: PAINTS.gold,
  n: PAINTS.brown,
  l: 0x8fc7e8,
  r: PAINTS.red,
  e: PAINTS.green,
  s: 0xe0ac7e,
};

const PICTURES: Readonly<Record<string, string>> = {
  boots:
    '............' +
    '....aa......' +
    '...aaaa.....' +
    '...aaaa.....' +
    '...aaaaa....' +
    '...aaawaaa..' +
    '..aaaaawaaa.' +
    '.aaaaaaaaaaa' +
    '.bbbbbbbbbbb' +
    '.wwwwwwwwwww' +
    '.k..k..k..k.' +
    '............',
  shins:
    '............' +
    '..aaa..aaa..' +
    '..awa..awa..' +
    '..aaa..aaa..' +
    '..awa..awa..' +
    '..aaa..aaa..' +
    '..awa..awa..' +
    '..aaa..aaa..' +
    '..awa..awa..' +
    '..bbb..bbb..' +
    '...b....b...' +
    '............',
  gloves:
    '............' +
    '...a.a.a....' +
    '...a.a.a.a..' +
    '...a.a.a.a..' +
    '...aaaaaaa..' +
    '.a.aaaaaaa..' +
    '.aaaaaaaaa..' +
    '..aaaaaaaa..' +
    '...aaaaaa...' +
    '...wwwwww...' +
    '...bbbbbb...' +
    '............',
  headband:
    '............' +
    '............' +
    '..aaaaaaaa..' +
    '.aaaaaaaaaa.' +
    '.awwaaaawwa.' +
    '.aaaaaaaaaa.' +
    '.bbbbbbbbbb.' +
    '...........a' +
    '..........a.' +
    '.........aa.' +
    '............' +
    '............',
  socks:
    '............' +
    '....aaaa....' +
    '....wwww....' +
    '....aaaa....' +
    '....wwww....' +
    '....aaaa....' +
    '....aaaa....' +
    '...aaaaa....' +
    '.aaaaaaa....' +
    '.aaaaaab....' +
    '.bbbbbb.....' +
    '............',
  tape:
    '............' +
    '...aaaaaa...' +
    '..aaaaaaaa..' +
    '.aaabbbbaaa.' +
    '.aab....baa.' +
    '.aab....baa.' +
    '.aab....baa.' +
    '.aaabbbbaaa.' +
    '..aaaaaaaaaa' +
    '...aaaaaaaaa' +
    '.........bbb' +
    '............',
  sleeve:
    '............' +
    '.....aaaa...' +
    '....aaaaa...' +
    '....aaaaa...' +
    '...aaaaa....' +
    '...aaaaa....' +
    '..aaaaa.....' +
    '..aaaaa.....' +
    '.aaaaa......' +
    '.bbbbb......' +
    '..sss.......' +
    '............',
  insoles:
    '............' +
    '...aa...aa..' +
    '..aaaa.aaaa.' +
    '..aaaa.aaaa.' +
    '..aaaa.aaaa.' +
    '..abaa.aaba.' +
    '...aaa.aaa..' +
    '...aaa.aaa..' +
    '..aaaa.aaaa.' +
    '..abba.abba.' +
    '...aa...aa..' +
    '............',
  wristband:
    '............' +
    '............' +
    '...aaaaaa...' +
    '..aaaaaaaa..' +
    '.aa......aa.' +
    '.aa......aa.' +
    '.aaaaaaaaaa.' +
    '.awawawawaa.' +
    '.aaaaaaaaaa.' +
    '..bbbbbbbb..' +
    '............' +
    '............',
  hair:
    '............' +
    '...aaaaaa...' +
    '..aaaaaaaa..' +
    '.aaaaaaaaaa.' +
    '.aabaabaaba.' +
    '.aasssssaaa.' +
    '.aasksskaaa.' +
    '..sssssssa..' +
    '...ssrrss...' +
    '....ssss....' +
    '............' +
    '............',
  glasses:
    '............' +
    '............' +
    '............' +
    'a..........a' +
    'aaaaa..aaaaa' +
    'alllaaaallla' +
    'alllaaaallla' +
    'aaaaa..aaaaa' +
    '.aaa....aaa.' +
    '............' +
    '............' +
    '............',
  tattoo:
    '............' +
    '...ssssss...' +
    '..ssssssss..' +
    '..ssasssss..' +
    '..saaassss..' +
    '..ssassass..' +
    '..ssssaaas..' +
    '..sssssass..' +
    '..ssssssss..' +
    '...ssssss...' +
    '...ssssss...' +
    '............',
  watch:
    '............' +
    '....kkkk....' +
    '....kkkk....' +
    '...aaaaaa...' +
    '..aawwwwaa..' +
    '..awwkwwwa..' +
    '..awwkkwwb..' +
    '..aawwwwaa..' +
    '...aaaaaa...' +
    '....kkkk....' +
    '....kkkk....' +
    '............',
  jacket:
    '............' +
    '...aa..aa...' +
    '..aaawwaaa..' +
    '.aaaawwaaaa.' +
    '.aaaaakaaaa.' +
    '.aabaakaaba.' +
    '.aabaayaaba.' +
    '.aabaakaaba.' +
    '.ssbaayaabs.' +
    '...aaakaaa..' +
    '...bbbbbbb..' +
    '............',
  shirt:
    '............' +
    '...aa..aa...' +
    '..aaa..aaa..' +
    '.aaaaaaaaaa.' +
    '.aaaaaaaaaa.' +
    '.aa.aaaa.aa.' +
    '....aaaa....' +
    '....aaaa....' +
    '....aaaa....' +
    '....aaaa....' +
    '....bbbb....' +
    '............',
  trousers:
    '............' +
    '...aaaaaa...' +
    '...bbyybb...' +
    '...aaaaaa...' +
    '...aaabaa...' +
    '...aa..aa...' +
    '...aa..aa...' +
    '...aa..aa...' +
    '...aa..aa...' +
    '...aa..aa...' +
    '...bb..bb...' +
    '............',
  shoes:
    '............' +
    '............' +
    '............' +
    '...aaa......' +
    '...aaaa.....' +
    '...aawaa....' +
    '..aaaaawaaa.' +
    '.aaaaaaaaaaa' +
    '.aaaaaaaaaaa' +
    '.wwwwwwwwwww' +
    '............' +
    '............',
  hat:
    '............' +
    '............' +
    '....aaaa....' +
    '...aaaaaa...' +
    '..aaaaaaaa..' +
    '..aawaaaaa..' +
    '..aaaaaaaa..' +
    '..bbbbbbbbbb' +
    '.........bbb' +
    '............' +
    '............' +
    '............',
  chain:
    '............' +
    '.a........a.' +
    '.a........a.' +
    '..a......a..' +
    '..a......a..' +
    '...a....a...' +
    '....a..a....' +
    '.....aa.....' +
    '....aaaa....' +
    '....awwa....' +
    '.....aa.....' +
    '............',
  bag:
    '............' +
    '....bbbb....' +
    '...b....b...' +
    '...b....b...' +
    '.aaaaaaaaaa.' +
    '.aaaaaaaaaa.' +
    '.bbbbyybbbb.' +
    '.aaaaaaaaaa.' +
    '.aaaaaaaaaa.' +
    '.aaaaaaaaaa.' +
    '.bbbbbbbbbb.' +
    '............',
  earring:
    '............' +
    '.....gg.....' +
    '.....gg.....' +
    '....g..g....' +
    '....g..g....' +
    '.....aa.....' +
    '....aaaa....' +
    '...awwaaa...' +
    '...awaaaa...' +
    '....aaab....' +
    '.....ab.....' +
    '............',
  tie:
    '............' +
    '....aaaa....' +
    '....aaaa....' +
    '.....aa.....' +
    '.....aa.....' +
    '....aaaa....' +
    '....aawa....' +
    '....awaa....' +
    '...aaaaaa...' +
    '...aawaaa...' +
    '....abba....' +
    '.....bb.....',
  bicycle:
    '............' +
    '............' +
    '...aa...gg..' +
    '....a...a...' +
    '....aaaaa...' +
    '...aba.aa...' +
    '.ggabaa.ggg.' +
    'g..ga.ag...g' +
    'g..ggggg...g' +
    '.gg.....ggg.' +
    '............' +
    '............',
  motorbike:
    '............' +
    '........gg..' +
    '.......a....' +
    '..gggaaaa...' +
    '..aaaaaaaa..' +
    '.aaaaabbaa..' +
    '.ggg.gg.ggg.' +
    'gwwwggggwwwg' +
    'gwwwg..gwwwg' +
    '.ggg....ggg.' +
    '............' +
    '............',
  car:
    '............' +
    '............' +
    '............' +
    '...aaaaaa...' +
    '..allalla...' +
    '.aallallaaa.' +
    'aaaaaaaaaaay' +
    'aaaaaaaaaaaa' +
    'bbkkbbbbkkbb' +
    '..kk....kk..' +
    '............' +
    '............',
  camper:
    '............' +
    '............' +
    '.aaaaaaaaaa.' +
    '.allaallaaaa' +
    '.allaallalla' +
    '.aaaaaaaalla' +
    '.wwwwwwwwwww' +
    '.aaaaaaaaaaa' +
    '.bbkkbbbbkkb' +
    '...kk....kk.' +
    '............' +
    '............',
  boat:
    '............' +
    '.....k......' +
    '.....kw.....' +
    '.....kww....' +
    '.....kwww...' +
    '.....kwwww..' +
    '.....k......' +
    'aaaaaaaaaaaa' +
    '.aaaaaaaaaa.' +
    '..bbbbbbbb..' +
    'llllllllllll' +
    '............',
  aircraft:
    '............' +
    '......aa....' +
    '......aaa...' +
    'a......aaa..' +
    'aa..aaaaaaa.' +
    'aaaaaalalaaa' +
    '.aaaaaaaaaaa' +
    '.....baaa...' +
    '....baa.....' +
    '...bb.......' +
    '............' +
    '............',
  flat:
    '............' +
    '..aaaaaaaa..' +
    '..alallala..' +
    '..aaaaaaaa..' +
    '..alallala..' +
    '..aaaaaaaa..' +
    '..alallala..' +
    '..aaaaaaaa..' +
    '..alannala..' +
    '..aaannaaa..' +
    '..bbbnnbbb..' +
    '............',
  house:
    '............' +
    '.....rr.....' +
    '....rrrr.rr.' +
    '...rrrrrrrr.' +
    '..rrrrrrrr..' +
    '.rrrrrrrrrr.' +
    '..aaaaaaaa..' +
    '..allannaa..' +
    '..allannaa..' +
    '..aaaannaa..' +
    '..bbbbnnbb..' +
    '............',
  villa:
    '............' +
    '............' +
    '.rrrrr......' +
    '.aaaaarrrrr.' +
    '.alalaaaaaa.' +
    '.aaaaalalaa.' +
    '.alalaaaaaa.' +
    '.aaaaannaaa.' +
    '.bbbbbnnbbb.' +
    'llllllllllll' +
    '.llllllllll.' +
    '............',
  cottage:
    '............' +
    '.....nn.....' +
    '....nnnn.g..' +
    '...nnnnnng..' +
    '..nnnnnnnn..' +
    '.nnnnnnnnnn.' +
    '..aaaaaaaa..' +
    '..bllbbkkb..' +
    '..allaakka..' +
    '..bbbbbkkb..' +
    '.eeeeeeeeee.' +
    '............',
  island:
    '............' +
    '...ee.ee....' +
    '..eeeeeeee..' +
    '.ee.enee.ee.' +
    '.....n......' +
    '....nn......' +
    '....n.......' +
    '...yyyyyy...' +
    '..yyyyyyyyy.' +
    'llyyyyyyyyll' +
    'llllllllllll' +
    '............',
  castle:
    '............' +
    '.g.g....g.g.' +
    '.ggg....ggg.' +
    '.ggg.g.gggg.' +
    '.glgggggglg.' +
    '.gggggggggg.' +
    '.ggglgglggg.' +
    '.gggggggggg.' +
    '.ggggnngggg.' +
    '.ggggnngggg.' +
    '.eeeennneee.' +
    '............',
  bed:
    '............' +
    '............' +
    'n...........' +
    'n...........' +
    'nww.........' +
    'nwwaaaaaaaa.' +
    'naaaaaaaaaan' +
    'naaaaaaaaaan' +
    'nbbbbbbbbbbn' +
    'nnnnnnnnnnnn' +
    'n..........n' +
    '............',
  sofa:
    '............' +
    '............' +
    '............' +
    '..aaaaaaaa..' +
    '..aaabaaaa..' +
    'aaaaabaaaaaa' +
    'aabbbbbbbbaa' +
    'aaaaaaaaaaaa' +
    'bbbbbbbbbbbb' +
    '.k........k.' +
    '............' +
    '............',
  table:
    '............' +
    '............' +
    '............' +
    'aaaaaaaaaaaa' +
    'aaaaaaaaaaaa' +
    'bbbbbbbbbbbb' +
    '.b........b.' +
    '.b........b.' +
    '.b........b.' +
    '.b........b.' +
    '............' +
    '............',
  lamp:
    '............' +
    '...aaaaaa...' +
    '...aaaaaa...' +
    '..aaaaaaaa..' +
    '..aaaaaaaa..' +
    '....yyyy....' +
    '.....kk.....' +
    '.....kk.....' +
    '.....kk.....' +
    '.....kk.....' +
    '...kkkkkk...' +
    '............',
  rug:
    '............' +
    '............' +
    'w.w.w.w.w.w.' +
    'aaaaaaaaaaa.' +
    'awwwwwwwwwa.' +
    'awaaaaaaawa.' +
    'awabbbbbawa.' +
    'awaaaaaaawa.' +
    'awwwwwwwwwa.' +
    'aaaaaaaaaaa.' +
    'w.w.w.w.w.w.' +
    '............',
  plant:
    '............' +
    '.....e..ee..' +
    '..ee.ee.ee..' +
    '..eeeeeee...' +
    '...eeeeeee..' +
    '....eeee.ee.' +
    '.....ee.....' +
    '...rrrrrr...' +
    '...rrrrrr...' +
    '....rrrr....' +
    '....rrrr....' +
    '............',
  screen:
    '............' +
    '............' +
    'kkkkkkkkkkkk' +
    'keeeeeweeeek' +
    'keeeewwweeek' +
    'keeeeeweeeek' +
    'keeeeeweeeek' +
    'kkkkkkkkkkkk' +
    '.....aa.....' +
    '...aaaaaa...' +
    '............' +
    '............',
  sound:
    '............' +
    '..aaaaaaaa..' +
    '..aakkkkaa..' +
    '..akggggka..' +
    '..akggggka..' +
    '..aakkkkaa..' +
    '..aaaaaaaa..' +
    '..aakkkkaa..' +
    '..akgwwgka..' +
    '..akgwwgka..' +
    '..aakkkkaa..' +
    '............',
  shelf:
    '............' +
    'nnnnnnnnnnnn' +
    'nr.l.y.eaa.n' +
    'nr.l.yreaa.n' +
    'nnnnnnnnnnnn' +
    'n.yy.aarl..n' +
    'n.yy.aarle.n' +
    'nnnnnnnnnnnn' +
    'nl.rr.yy.e.n' +
    'nl.rra.y.e.n' +
    'nnnnnnnnnnnn' +
    '............',
  kitchen:
    '............' +
    '............' +
    '..kk...kk...' +
    '..kkkk.kk...' +
    'aaaaaaaaaaaa' +
    'aakaakaakaaa' +
    'aaaaaaaaaaaa' +
    'aakkkkkkkkaa' +
    'aaklyyrrlkaa' +
    'aakkkkkkkkaa' +
    'bbbbbbbbbbbb' +
    '............',
  bath:
    '............' +
    '..gg........' +
    '..g.g.......' +
    '..g...w.w...' +
    '..g..w.w.ww.' +
    'aaaawwwwwwaa' +
    'aaaaaaaaaaaa' +
    'aaaaaaaaaaaa' +
    '.aaaaaaaaaa.' +
    '.bbbbbbbbbb.' +
    '..k......k..' +
    '............',
  game:
    '............' +
    '...aaaaaa...' +
    '..aayyyyaa..' +
    '..akkkkkka..' +
    '..aklkkrka..' +
    '..akkekkka..' +
    '..aaaaaaaa..' +
    '.aaraakaeaa.' +
    '.aaaaaaaaaa.' +
    '..aaaaaaaa..' +
    '..bbbbbbbb..' +
    '............',
  wallart:
    '............' +
    'yyyyyyyyyyyy' +
    'ywwwwwwwwwwy' +
    'ywllllllllwy' +
    'ywlllyylllwy' +
    'ywlllyylllwy' +
    'ywlaallllewy' +
    'ywaaaaleeewy' +
    'ywaaaeeeeewy' +
    'ywwwwwwwwwwy' +
    'yyyyyyyyyyyy' +
    '............',
  window:
    '............' +
    'aawwwwwwwwaa' +
    'aawllwwllwaa' +
    'aawllwwllwaa' +
    'aawllwwllwaa' +
    'aawwwwwwwwaa' +
    'aawllwwllwaa' +
    'aawllwwllwaa' +
    'bbwllwwllwbb' +
    'bbwwwwwwwwbb' +
    '..gggggggg..' +
    '............',
  gym:
    '............' +
    '............' +
    '............' +
    '.aa......aa.' +
    'aaa......aaa' +
    'aaaggggggaaa' +
    'aaaggggggaaa' +
    'aaa......aaa' +
    '.bb......bb.' +
    '............' +
    '............' +
    '............',
  clock:
    '............' +
    '....aaaa....' +
    '..aaaaaaaa..' +
    '.aawwwwwwaa.' +
    '.aawwkwwwaa.' +
    '.aawwkwwwaa.' +
    '.aawwkkkwaa.' +
    '.aawwwwwwaa.' +
    '.aaawwwwaaa.' +
    '..bbbbbbbb..' +
    '....bbbb....' +
    '............',
  robot:
    '............' +
    '.....r......' +
    '.....g......' +
    '...aaaaaa...' +
    '..akkaakka..' +
    '..aaaaaaaa..' +
    '...awwwwa...' +
    '.gaaaaaaaag.' +
    '.g.aaaaaa.g.' +
    '...abbbba...' +
    '...kk..kk...' +
    '............',
  cards:
    '............' +
    '............' +
    '..rrrrr.....' +
    '..rwwwr.....' +
    '..rwaaaaaa..' +
    '..rwawwwwa..' +
    '..rwawsska..' +
    '..rrawsska..' +
    '....awrrra..' +
    '....aaaaaa..' +
    '............' +
    '............',
  balls:
    '............' +
    '....wwww....' +
    '..wwwkkwww..' +
    '..wwkkkkww..' +
    '.wwwwkkwwww.' +
    '.kkwwwwwwkk.' +
    '.kkwwwwwwkk.' +
    '.wwwkwwkwww.' +
    '..wkkwwkkw..' +
    '..wwwwwwww..' +
    '....gggg....' +
    '............',
  coins:
    '............' +
    '....yyyy....' +
    '...yyyyyy...' +
    '..yynyynyy..' +
    '..yynnnnyy..' +
    '..yyynnyyy..' +
    '...yyyyyy...' +
    '.yy.yyyy.yy.' +
    'yyyy....yyyy' +
    'yyyy....yyyy' +
    '.yy......yy.' +
    '............',
  stamps:
    '............' +
    '............' +
    '.w.w.w.w.w..' +
    'wwwwwwwwwww.' +
    '.wllllllllw.' +
    'wwllrrllllw.' +
    '.wlrrrrlllw.' +
    'wwllrrlleew.' +
    '.wleeeeeeew.' +
    'wwwwwwwwwww.' +
    '.w.w.w.w.w..' +
    '............',
  horse:
    '............' +
    '.......n....' +
    '......nnnn..' +
    '.....knnnnn.' +
    '....knnnkn..' +
    '.nnnnnnn....' +
    'knnnnnnn....' +
    'knnnnnnn....' +
    'k.nn..nn....' +
    '..nn..nn....' +
    '..n....n....' +
    '............',
  music:
    '............' +
    '.........nn.' +
    '........nn..' +
    '.......nn...' +
    '...nn.nn....' +
    '..nnnnn.....' +
    '.nnnkknn....' +
    '.nnnkknn....' +
    '.nnnnnnn....' +
    '..nnnnn.....' +
    '...nnn......' +
    '............',
  books:
    '............' +
    '............' +
    '..rrrrrrr...' +
    '..rwwwwwr...' +
    '..rrrrrrr...' +
    '.lllllllll..' +
    '.lwwwwwwwl..' +
    '.lllllllll..' +
    '..eeeeeeeee.' +
    '..ewwwwwwwe.' +
    '..eeeeeeeee.' +
    '............',
  toys:
    '............' +
    '............' +
    '.......kk...' +
    '..aa...kk...' +
    '..aa..rrrr..' +
    '.rrrrrrllr..' +
    '.rrrrrrllr..' +
    '.rrrrrrrrrr.' +
    '.kkkkkkkkkk.' +
    '..kk.kk.kk..' +
    '............' +
    '............',
  fossils:
    '............' +
    '..wwww......' +
    '.wwkwww.....' +
    '.wwwwwwww...' +
    '..wwww.ww...' +
    '...w.w..ww..' +
    '........ww..' +
    '....ww.www..' +
    '...wwwwww...' +
    '....wwww....' +
    '....w..w....' +
    '............',
  fish:
    '............' +
    '............' +
    '............' +
    'a...aaaaa...' +
    'aa.aaaaaaa..' +
    'aaaaaaaaka..' +
    'aaaaaaaaaaa.' +
    'aa.aaaaaaa..' +
    'a...bbbbb...' +
    '............' +
    '............' +
    '............',
  hamster:
    '............' +
    '............' +
    '...a....a...' +
    '...aaaaaa...' +
    '..akaaaaka..' +
    '..aaawwaaa..' +
    '..aawrrwaa..' +
    '.aaawwwwaaa.' +
    '.aawwwwwwaa.' +
    '.aaawwwwaaa.' +
    '..bb....bb..' +
    '............',
  turtle:
    '............' +
    '............' +
    '....nnnn....' +
    '..nneenenn..' +
    '.nneneeennn.' +
    '.neeeneeenaa' +
    '.nnneeennnka' +
    '..nnnnnnnaaa' +
    '..aa...aa...' +
    '..aa...aa...' +
    '............' +
    '............',
  rabbit:
    '............' +
    '...aa..aa...' +
    '...ar..ar...' +
    '...ar..ar...' +
    '...aaaaaa...' +
    '..aakaaakaa.' +
    '..aaaarraaa.' +
    '...aaaaaaa..' +
    '..aaaaaaaaa.' +
    '..aaaaaaaaaw' +
    '..bbb..bbb..' +
    '............',
  cat:
    '............' +
    '..a....a....' +
    '..aa..aa....' +
    '..aaaaaa....' +
    '..akaaka..a.' +
    '..aarraa..a.' +
    '...aaaaaaaa.' +
    '...aaaaaaa..' +
    '...aaaaaaa..' +
    '...aa...aa..' +
    '...bb...bb..' +
    '............',
  dog:
    '............' +
    '.bb.........' +
    '.bbaaa......' +
    '.bbakaa.....' +
    '..baaaak...a' +
    '...aaaa...aa' +
    '...aaaaaaaa.' +
    '...aaaaaaaa.' +
    '...aawwaaaa.' +
    '...aa....aa.' +
    '...bb....bb.' +
    '............',
  parrot:
    '............' +
    '....aaa.....' +
    '...aakaa....' +
    '..yyaaaa....' +
    '...yaaaaa...' +
    '....aabbaa..' +
    '....aabbbaa.' +
    '....aaabbba.' +
    '.....aaab.r.' +
    '.nnnnnnnnnrn' +
    '.........rr.' +
    '............',
  goat:
    '............' +
    '..k.k.......' +
    '..k.k.......' +
    '..aaaa......' +
    '.aakaa......' +
    '.aaaaa....a.' +
    '..w.aaaaaaa.' +
    '..w.aaaaaaa.' +
    '....aaaaaaa.' +
    '....aa...aa.' +
    '....kk...kk.' +
    '............',
  donkey:
    '............' +
    '..a..a......' +
    '..a..a......' +
    '..aaaak.....' +
    '.aakaak.....' +
    '.wwaaakk....' +
    '.ww.aaaaaaa.' +
    '....aaaaaaaa' +
    '....aaaaaa.a' +
    '....aa..aa.k' +
    '....kk..kk..' +
    '............',
  alpaca:
    '............' +
    '..aa........' +
    '.aaaa.......' +
    '.kaka.......' +
    '.aaaa.......' +
    '..aaa.......' +
    '..aaaaaaaa..' +
    '..aaaaaaaaa.' +
    '..aaaaaaaaa.' +
    '...bb...bb..' +
    '...bb...bb..' +
    '............',
  stand:
    '............' +
    '.rwrwrwrwrw.' +
    '.rwrwrwrwrw.' +
    '.rwrwrwrwrw.' +
    '..n......n..' +
    '..n..yy..n..' +
    '..n.yyyy.n..' +
    '.nnnnnnnnnn.' +
    '.aaaaaaaaaa.' +
    '.aawwwwwwaa.' +
    '.bbbbbbbbbb.' +
    '............',
  shop:
    '............' +
    '.rwrwrwrwrw.' +
    '.rwrwrwrwrw.' +
    '..aaaaaaaa..' +
    '..allllaaa..' +
    '..allllann..' +
    '..allllann..' +
    '..aaaaaann..' +
    '..aaaaaann..' +
    '..bbbbbbnn..' +
    'gggggggggggg' +
    '............',
  service:
    '............' +
    '..g.....gg..' +
    '..gg...ggg..' +
    '...ggggg.g..' +
    '....gggg....' +
    '....ggnn....' +
    '...ggnnn....' +
    '..gg.nnnn...' +
    '.gg...nnnn..' +
    '.g.....nnnn.' +
    '........nn..' +
    '............',
  food:
    '............' +
    '.w.w.w...ww.' +
    '.w.w.w...www' +
    '.w.w.w...www' +
    '.wwwww...www' +
    '..www....ww.' +
    '...w......w.' +
    '...w......w.' +
    '...w......w.' +
    '...w......w.' +
    '...w......w.' +
    '............',
  sport:
    '............' +
    '.yyyyyyyyyy.' +
    '.y.yyyyyy.y.' +
    '.y.yyyyyy.y.' +
    '..yyyyyyyy..' +
    '....yyyy....' +
    '.....yy.....' +
    '.....yy.....' +
    '....yyyy....' +
    '...nnnnnn...' +
    '...nnnnnn...' +
    '............',
  brand:
    '............' +
    '......yy....' +
    '.....y..y...' +
    '.........y..' +
    '........y...' +
    '......yy....' +
    '.....yyyy...' +
    '...yyy..yyy.' +
    '.yyy......yy' +
    '.yyyyyyyyyyy' +
    '............' +
    '............',
  tech:
    '............' +
    '...kkkkkk...' +
    '...kllllk...' +
    '...kllllk...' +
    '...klwllk...' +
    '...kwwwlk...' +
    '...klwllk...' +
    '...kllllk...' +
    '...kllllk...' +
    '...kkggkk...' +
    '...kkkkkk...' +
    '............',
  travel:
    '............' +
    '....nnnn....' +
    '....n..n....' +
    '.rrrrrrrrrr.' +
    '.rrwwrrrrrr.' +
    '.rrwwrrrllr.' +
    '.rrrrrrrllr.' +
    '.ryyrrrrrrr.' +
    '.ryyrrrrrrr.' +
    '.bbbbbbbbbb.' +
    '..k......k..' +
    '............',
  film:
    '............' +
    '.kwwkkwwkkw.' +
    '.wkkwwkkwwk.' +
    '............' +
    '.kkkkkkkkkk.' +
    '.kkkkkkkkkk.' +
    '.kkkkyykkkk.' +
    '.kkkkyyykkk.' +
    '.kkkkyykkkk.' +
    '.kkkkkkkkkk.' +
    '.kkkkkkkkkk.' +
    '............',
};
/** Kinds that look like another one. */
const SAME: Readonly<Record<string, string>> = { shirts: 'shirt', art: 'wallart' };

export const THING_SIZE = 14;

export const hasPicture = (kind: string): boolean => (SAME[kind] ?? kind) in PICTURES;

export function drawThing(canvas: HTMLCanvasElement, kind: string, color: number): void {
  canvas.width = THING_SIZE;
  canvas.height = THING_SIZE;
  const g = canvas.getContext('2d');
  const picture = PICTURES[SAME[kind] ?? kind];
  if (!g || !picture) return;
  const inks: Readonly<Record<string, number>> = { ...INKS, a: color, b: darker(color) };
  const at = (x: number, y: number): string =>
    x < 0 || y < 0 || x > 11 || y > 11 ? '.' : (picture[y * 12 + x] ?? '.');
  for (let y = -1; y <= 12; y++) {
    for (let x = -1; x <= 12; x++) {
      const ink = inks[at(x, y)];
      const edge = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some((n) => n !== '.');
      if (ink === undefined && !edge) continue;
      g.fillStyle = css(ink ?? COLOR.night);
      g.fillRect(x + 1, y + 1, 1, 1);
    }
  }
}
