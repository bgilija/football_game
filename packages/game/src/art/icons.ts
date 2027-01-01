import { Brush, INK } from './brush.ts';
import { darker } from './people.ts';

/** Head and shoulders. The head is `size` pixels wide to each side. */
function bust(b: Brush, x: number, y: number, size: number, shirt: number, hair: number): void {
  b.oval(shirt, x, y + size * 3.1, size * 1.7, size * 1.9);
  b.box(darker(INK.skin), x - size * 0.4, y + size * 0.6, size * 0.8, size * 0.7);
  b.oval(INK.skin, x, y, size, size * 1.1);
  b.oval(hair, x, y - size * 0.55, size * 1.08, size * 0.75);
  const eyes = Math.round(y + size * 0.25);
  b.box(INK.black, Math.round(x - size * 0.5), eyes, 1, 2);
  b.box(INK.black, Math.round(x + size * 0.5) - 1, eyes, 1, 2);
}

function heart(b: Brush, x: number, y: number, size: number, color: number = INK.red): void {
  b.oval(color, x - size * 0.5, y, size * 0.56);
  b.oval(color, x + size * 0.5, y, size * 0.56);
  b.shape(color, x - size, y + size * 0.2, x + size, y + size * 0.2, x, y + size * 1.35);
  b.box(0xf6b3bd, x - size * 0.7, y - size * 0.25, size * 0.35, size * 0.35);
}

function football(b: Brush, x: number, y: number, size: number): void {
  b.oval(INK.white, x, y, size);
  const patch = size * 0.36;
  b.oval(INK.black, x, y, patch);
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    b.line(INK.grey, x + dx * patch, y + dy * patch, x + dx * size * 0.7, y + dy * size * 0.7, 1);
  }
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const [dx, dy] = [Math.cos(angle) * size * 0.88, Math.sin(angle) * size * 0.88];
    b.oval(INK.black, x + dx, y + dy, size * 0.24);
  }
}

function coin(b: Brush, x: number, y: number, size: number): void {
  b.oval(INK.gold, x, y, size);
  b.ring(INK.amber, x, y, size * 0.82, size * 0.68);
  b.dots(
    0x7a5314,
    Math.round(x - 3),
    Math.round(y - 3.5),
    '  ### ',
    ' #    ',
    '####  ',
    ' #    ',
    '####  ',
    ' #    ',
    '  ### ',
  );
}

function star(b: Brush, color: number, x: number, y: number, size: number): void {
  b.shape(
    color,
    ...Array.from({ length: 10 }, (_, i) => {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const far = i % 2 === 0 ? size : size * 0.46;
      return [x + Math.cos(angle) * far, y + Math.sin(angle) * far];
    }).flat(),
  );
}

function medal(b: Brush, metal: number, ribbon: number): void {
  b.shape(ribbon, 4, 0, 10, 0, 14, 11, 9, 11);
  b.shape(darker(ribbon), 20, 0, 14, 0, 10, 11, 15, 11);
  b.oval(metal, 12, 16, 7.6);
  b.ring(darker(metal), 12, 16, 6.2, 5);
  star(b, 0xfff3c4, 12, 16.2, 4.2);
}

export function trophy(b: Brush, color: number = INK.gold): void {
  b.ring(color, 5.5, 7, 4.5, 2.6);
  b.ring(color, 18.5, 7, 4.5, 2.6);
  b.shape(color, 5, 1, 19, 1, 18, 10, 14.5, 14, 9.5, 14, 6, 10);
  b.box(0xfbe6a6, 8, 3, 2, 6);
  b.box(darker(color), 11, 14, 2, 4);
  b.shape(color, 8, 19, 10, 17, 14, 17, 16, 19);
  b.box(INK.brown, 6, 19, 12, 4);
  b.box(INK.gold, 10, 20, 4, 2);
}

function house(b: Brush): void {
  b.box(INK.grey, 16, 2, 3, 6);
  b.box(INK.white, 4, 11, 16, 12);
  b.shape(INK.red, 12, 1, 24, 12, 0, 12);
  b.shape(darker(INK.red), 12, 5, 19, 12, 5, 12);
  b.shape(INK.white, 12, 7, 18, 13, 6, 13);
}

/** Pictures for the menus. Everybody should know what they stand for without the text. */
const ICONS = {
  /** Two people beside each other. */
  people(b) {
    bust(b, 16.5, 8.5, 4, INK.blue, INK.blond);
    bust(b, 8, 10.5, 4.8, INK.red, INK.hair);
  },
  /** The played person himself, with a smile. */
  life(b) {
    b.oval(INK.blue, 11, 25, 10, 7);
    b.shape(INK.white, 8, 18, 14, 18, 11, 22);
    b.oval(INK.skin, 11, 11, 7.5, 8.5);
    b.oval(INK.hair, 11, 5.5, 8, 4.8);
    b.box(INK.hair, 3, 6, 2, 5);
    b.box(INK.hair, 17, 6, 2, 5);
    b.box(INK.black, 7, 10, 2, 2);
    b.box(INK.black, 13, 10, 2, 2);
    b.dots(0xa2453f, 7, 14, '#      #', ' ###### ');
    heart(b, 19, 17, 4);
  },
  /** A banknote behind a coin. */
  money(b) {
    b.box(0x4f9d62, 0, 3, 21, 13);
    b.box(0xa9dba5, 2, 5, 17, 9);
    b.oval(0x4f9d62, 8, 9.5, 3);
    b.box(0x4f9d62, 3, 6, 2, 2);
    b.box(0x4f9d62, 16, 6, 2, 2);
    b.oval(INK.black, 16, 16.5, 8);
    coin(b, 16, 16.5, 7);
  },
  coin(b) {
    coin(b, 12, 12, 11);
  },
  /** A full shopping cart. */
  shop(b) {
    b.box(INK.green, 8, 3, 5, 7);
    b.oval(INK.orange, 16, 7, 3.4);
    b.box(INK.gold, 18, 4, 3, 5);
    b.shape(INK.steel, 5, 8, 23, 8, 20, 16, 8, 16);
    for (const x of [9, 13, 17]) b.box(INK.grey, x, 9, 1, 6);
    b.box(INK.grey, 7, 12, 14, 1);
    b.line(INK.red, 1, 4, 4.5, 4, 2);
    b.line(INK.red, 4.5, 4, 8, 18, 2);
    b.line(INK.red, 8, 18, 20, 18, 2);
    b.oval(INK.dark, 9.5, 21.5, 2.4);
    b.oval(INK.dark, 18.5, 21.5, 2.4);
    b.box(INK.steel, 9, 21, 1, 1);
    b.box(INK.steel, 18, 21, 1, 1);
  },
  home(b) {
    house(b);
    b.box(INK.brown, 10, 15, 5, 8);
    b.box(INK.gold, 13, 19, 1, 1);
    b.box(INK.sky, 5, 15, 4, 4);
    b.box(INK.sky, 16, 15, 3, 4);
    b.box(INK.white, 7, 15, 1, 4);
    b.box(INK.leaf, 0, 21, 4, 3);
    b.box(INK.leaf, 20, 21, 4, 3);
  },
  /** A house full of love. */
  family(b) {
    house(b);
    heart(b, 12, 13.5, 5.5);
  },
  /** A shirt on a hanger. */
  wardrobe(b) {
    b.ring(INK.steel, 12, 3, 2.8, 1.4);
    b.box(null, 9, 3, 2, 3);
    b.box(INK.steel, 11, 5, 2, 3);
    b.shape(INK.blue, 8, 7, 16, 7, 23, 11, 20, 16, 18, 15, 18, 23, 6, 23, 6, 15, 4, 16, 1, 11);
    b.shape(INK.white, 9, 7, 15, 7, 12, 11);
    b.box(INK.white, 6, 17, 12, 2);
  },
  /** A loud megaphone. */
  sponsors(b) {
    b.shape(INK.red, 4, 8, 9, 8, 9, 16, 4, 16);
    b.shape(INK.white, 9, 8, 17, 2, 17, 22, 9, 16);
    b.box(INK.red, 16, 1, 3, 22);
    b.box(INK.dark, 1, 10, 3, 4);
    b.shape(INK.dark, 5, 16, 9, 16, 11, 23, 7, 23);
    b.line(INK.gold, 20.8, 12, 23, 12, 1.6);
    b.line(INK.gold, 20.8, 7, 23, 5, 1.6);
    b.line(INK.gold, 20.8, 17, 23, 19, 1.6);
  },
  /** A newspaper with a headline and a photo. */
  paper(b) {
    b.box(INK.steel, 19, 6, 4, 17);
    b.box(INK.white, 1, 1, 19, 22);
    b.box(INK.black, 3, 3, 15, 3);
    b.box(INK.sky, 3, 8, 8, 7);
    b.box(INK.green, 3, 12, 8, 3);
    b.box(INK.skin, 6, 9, 2, 2);
    b.box(INK.red, 5, 11, 4, 3);
    for (const y of [8, 10, 12, 14]) b.box(INK.grey, 12, y, 6, 1);
    for (const y of [17, 19, 21]) b.box(INK.grey, 3, y, y === 21 ? 10 : 15, 1);
  },
  /** A ball beside a cone. */
  training(b) {
    b.shape(INK.orange, 15, 1, 18, 1, 22, 19, 11, 19);
    b.shape(INK.white, 14.1, 6, 18.9, 6, 19.9, 10, 13.2, 10);
    b.shape(INK.white, 12.4, 14, 20.8, 14, 21.4, 16, 11.8, 16);
    b.box(darker(INK.orange), 9, 19, 15, 3);
    football(b, 7.5, 15.5, 7.4);
  },
  ball(b) {
    football(b, 12, 12, 11.4);
  },
  /** Somebody sleeps in a bed. */
  rest(b) {
    b.box(INK.brown, 0, 7, 3, 16);
    b.box(INK.brown, 21, 14, 3, 9);
    b.box(INK.wood, 2, 18, 20, 3);
    b.box(INK.white, 3, 13, 7, 5);
    b.oval(INK.skin, 7, 12.5, 3.4, 3);
    b.oval(INK.hair, 5.4, 11.4, 2.6, 2.4);
    b.box(INK.black, 7, 12, 2, 1);
    b.shape(INK.blue, 10, 12, 18, 12, 22, 15, 22, 19, 9, 19);
    b.box(INK.sky, 10, 12, 3, 7);
    b.dots(INK.white, 10, 5, '#### ', '  #  ', ' #   ', '#### ');
    b.dots(INK.white, 16, 0, '######', '    # ', '   #  ', '  #   ', ' #    ', '######');
  },
  /** Two men in the same shirt with a ball. */
  mates(b) {
    bust(b, 6.5, 6, 4, INK.red, INK.hair);
    bust(b, 17.5, 6, 4, INK.red, INK.blond);
    b.box(darker(INK.red), 11, 12, 2, 8);
    b.shape(INK.white, 4, 11, 9, 11, 6.5, 14);
    b.shape(INK.white, 15, 11, 20, 11, 17.5, 14);
    b.oval(INK.black, 12, 18, 6.2);
    football(b, 12, 18, 5.3);
  },
  partner(b) {
    heart(b, 16, 7, 6, INK.pink);
    heart(b, 9, 11, 8);
  },
  /** A microphone and what is said into it. */
  media(b) {
    b.oval(INK.white, 16, 6.5, 8, 6);
    b.shape(INK.white, 13, 10, 18, 10, 12, 16);
    b.box(INK.dark, 12, 6, 2, 2);
    b.box(INK.dark, 15, 6, 2, 2);
    b.box(INK.dark, 18, 6, 2, 2);
    b.line(INK.dark, 9, 15, 15, 22, 4);
    b.oval(INK.steel, 6.5, 12, 5.4);
    b.line(INK.blue, 7, 17.5, 11.5, 13.5, 2.4);
    b.dots(INK.grey, 3, 9, '# # #', ' # # ', '# # #', ' # # ', '# # #');
  },
  /** A paper bag from a shop. */
  shopping(b) {
    b.ring(INK.white, 12, 7, 5.4, 3.8);
    b.shape(INK.orange, 3, 7, 21, 7, 23, 23, 1, 23);
    b.shape(darker(INK.orange), 17, 7, 21, 7, 23, 23, 18, 23);
    b.box(INK.white, 8, 8, 1, 2);
    b.box(INK.white, 15, 8, 1, 2);
    star(b, INK.white, 10, 16, 5);
  },
  /** A briefcase. */
  business(b) {
    b.box(INK.dark, 7, 2, 10, 5);
    b.box(null, 9, 4, 6, 3);
    b.box(INK.brown, 0, 7, 24, 15);
    b.box(INK.wood, 0, 7, 24, 7);
    b.box(darker(INK.brown), 0, 14, 24, 1);
    b.box(INK.gold, 10, 12, 4, 5);
    b.box(INK.brown, 11, 14, 2, 2);
    b.box(INK.gold, 3, 8, 2, 4);
    b.box(INK.gold, 19, 8, 2, 4);
  },
  week(b) {
    b.box(INK.white, 1, 3, 22, 20);
    b.box(INK.red, 1, 3, 22, 6);
    for (const x of [6, 16]) b.box(INK.steel, x, 0, 2, 6);
    for (const y of [11, 15, 19]) {
      for (const x of [3, 8, 13, 18]) b.box(INK.steel, x, y, 3, 2);
    }
    b.line(INK.green, 9, 16.5, 12, 19.5, 2.4);
    b.line(INK.green, 12, 19.5, 19.5, 11.5, 2.4);
  },
  cup(b) {
    trophy(b);
  },
  star(b) {
    star(b, INK.gold, 12, 12.8, 12.4);
    b.shape(0xfbe6a6, 12, 4, 12, 13, 9.4, 9.4);
  },
  /** The globe on its stand. */
  world(b) {
    b.ring(INK.amber, 11, 10.5, 11.4, 9.9);
    b.shape(null, 11, 10, 0, 0, 24, 0, 24, 4);
    b.oval(INK.blue, 11, 10, 9);
    b.shape(INK.leaf, 5, 4, 10, 2, 12, 5, 9, 8, 10, 11, 6, 11, 3, 8);
    b.shape(INK.leaf, 8, 12, 12, 13, 11, 17, 9, 18);
    b.shape(INK.leaf, 14, 5, 18, 6, 19.5, 11, 17, 15, 15, 12, 13, 9);
    b.box(INK.amber, 10, 20, 2, 2);
    b.box(INK.brown, 5, 21, 12, 3);
  },
  /** A paper that waits for a signature. */
  offers(b) {
    b.box(INK.white, 2, 1, 16, 22);
    b.box(INK.blue, 4, 3, 8, 3);
    for (const y of [8, 10, 12]) b.box(INK.grey, 4, y, 12, 1);
    b.dots(INK.navy, 4, 16, '  #  # ', ' # # ##', '#  #  #');
    b.box(INK.grey, 4, 20, 9, 1);
    b.line(INK.gold, 21, 6, 14.5, 16, 3.6);
    b.line(INK.red, 21.5, 5.2, 22, 4.4, 3.6);
    b.line(INK.black, 13.6, 17.3, 13, 18.3, 1.4);
  },
  /** A decision that waits. */
  question(b) {
    b.oval(INK.gold, 12, 10, 11.8, 9.8);
    b.shape(INK.gold, 4, 16, 11, 18, 3, 24);
    b.dots(
      0x3d2c10,
      8,
      3,
      ' ###### ',
      '########',
      '##    ##',
      '      ##',
      '    ### ',
      '   ###  ',
      '   ##   ',
      '        ',
      '   ##   ',
      '   ##   ',
    );
  },
  /** On and off the pitch. */
  change(b) {
    b.shape(INK.leaf, 6.5, 1, 13, 9, 9, 9, 9, 22, 4, 22, 4, 9, 0, 9);
    b.shape(INK.red, 17.5, 23, 24, 15, 20, 15, 20, 2, 15, 2, 15, 15, 11, 15);
  },
  /** A plaster. */
  injury(b) {
    b.line(0xeec39a, 5.5, 18.5, 18.5, 5.5, 9);
    b.shape(0xfbe3cb, 8, 11.5, 12.5, 7, 16, 11.5, 11.5, 16);
    for (const [x, y] of [
      [4, 17],
      [6, 19],
      [7, 16],
      [17, 6],
      [19, 4],
      [18, 8],
    ] as const) {
      b.box(INK.wood, x, y, 1, 1);
    }
    b.dots(INK.red, 10, 10, ' ## ', '####', '####', ' ## ');
  },
  /** The referee's card. */
  banned(b) {
    b.box(INK.red, 5, 1, 14, 22);
    b.box(0xe88a96, 7, 3, 2, 14);
  },
  /** A warning. */
  booked(b) {
    b.box(INK.gold, 5, 1, 14, 22);
    b.box(0xfbe6a6, 7, 3, 2, 14);
  },
  /** The ball flies past the goal. */
  wide(b) {
    b.box(INK.grey, 3, 10, 12, 13);
    for (const x of [4, 7, 10, 13]) b.box(INK.dark, x, 11, 2, 2);
    for (const y of [14, 17, 20]) for (const x of [4, 7, 10, 13]) b.box(INK.dark, x, y, 2, 2);
    b.box(INK.white, 1, 8, 16, 2);
    b.box(INK.white, 1, 8, 2, 15);
    b.box(INK.white, 15, 8, 2, 15);
    football(b, 18.5, 5.5, 5.4);
  },
  /** It did not work. */
  failed(b) {
    b.line(INK.red, 4.5, 4.5, 19.5, 19.5, 6);
    b.line(INK.red, 19.5, 4.5, 4.5, 19.5, 6);
  },
  dice(b) {
    b.shape(INK.white, 12, 0, 23, 6, 12, 12, 1, 6);
    b.shape(INK.steel, 1, 6, 12, 12, 12, 24, 1, 18);
    b.shape(INK.grey, 23, 6, 12, 12, 12, 24, 23, 18);
    b.oval(INK.red, 12, 6, 2.6, 1.6);
    for (const [x, y] of [
      [4, 11],
      [9, 19],
    ] as const) {
      b.oval(INK.black, x, y, 1.4, 1.8);
    }
    for (const [x, y] of [
      [20, 11],
      [17.5, 15.5],
      [15, 20],
    ] as const) {
      b.oval(INK.black, x, y, 1.4, 1.8);
    }
  },
  /** Tall houses and a tree. */
  /** A palette and a note: whatever one does for its own sake. */
  hobbies(b) {
    b.oval(0xd9a566, 10, 14, 9.4, 7.6);
    b.oval(null, 14, 18, 1.9, 1.7);
    b.oval(INK.red, 5.4, 11.4, 1.9, 1.8);
    b.oval(INK.gold, 10, 9.6, 1.9, 1.8);
    b.oval(INK.blue, 4.8, 16, 1.9, 1.8);
    b.oval(INK.green, 9, 18, 1.9, 1.8);
    b.line(INK.purple, 17, 11, 17, 2, 1.8);
    b.line(INK.purple, 17, 2.6, 22, 4, 2);
    b.oval(INK.purple, 15.4, 11.4, 2.6, 2);
  },
  /** A plane above a postcard. */
  journeys(b) {
    b.box(INK.white, 1, 10, 19, 13);
    b.box(INK.sky, 2, 11, 10, 7);
    b.box(INK.sand, 2, 18, 10, 4);
    b.oval(INK.gold, 9, 13.6, 1.8, 1.8);
    b.box(INK.red, 15, 11, 4, 4);
    b.box(INK.grey, 14, 17, 5, 1);
    b.box(INK.grey, 14, 20, 5, 1);
    b.line(INK.blue, 6, 8, 20, 3, 3);
    b.shape(INK.blue, 11, 6, 9, 0, 12, 0, 16, 5);
    b.shape(INK.blue, 12, 6, 15, 11, 18, 10, 17, 4);
    b.shape(INK.blue, 6, 8, 3, 4, 6, 4, 8, 7);
  },
  city(b) {
    b.box(INK.steel, 2, 8, 7, 16);
    b.box(INK.sea, 8, 1, 8, 23);
    b.box(INK.orange, 15, 11, 8, 13);
    b.box(INK.red, 14, 9, 10, 3);
    for (const y of [10, 14, 18]) for (const x of [3, 6]) b.box(INK.blue, x, y, 2, 2);
    for (const y of [3, 7, 11, 15]) for (const x of [10, 13]) b.box(INK.yellow, x, y, 2, 2);
    for (const y of [14, 18]) for (const x of [17, 20]) b.box(INK.sky, x, y, 2, 2);
    b.box(INK.brown, 10, 20, 3, 4);
  },
  /** A machine for games. */
  arcade(b) {
    b.shape(INK.purple, 6, 0, 18, 0, 19, 13, 22, 16, 21, 24, 3, 24, 2, 16, 5, 13);
    b.box(INK.gold, 7, 1, 10, 3);
    b.box(INK.black, 7, 5, 10, 8);
    b.dots(INK.leaf, 8, 6, ' #    # ', '  ####  ', ' # ## # ', '########');
    b.box(0x5a4296, 4, 15, 16, 1);
    b.line(INK.steel, 8, 19, 8, 16, 1.4);
    b.oval(INK.red, 8, 15, 2);
    b.oval(INK.gold, 14, 18, 1.5);
    b.oval(INK.cyan, 18, 18, 1.5);
  },
  gamepad(b) {
    b.oval(INK.steel, 6.5, 13, 6.4, 7);
    b.oval(INK.steel, 17.5, 13, 6.4, 7);
    b.box(INK.steel, 6, 7, 12, 9);
    b.box(INK.black, 6, 9, 2, 6);
    b.box(INK.black, 4, 11, 6, 2);
    b.oval(INK.red, 19, 10.5, 1.6);
    b.oval(INK.green, 16, 13, 1.6);
  },
  lock(b) {
    b.ring(INK.steel, 12, 8, 6.6, 3.8);
    b.box(INK.steel, 5.4, 8, 2.8, 5);
    b.box(INK.steel, 15.8, 8, 2.8, 5);
    b.box(null, 8.2, 8, 7.6, 4);
    b.box(INK.gold, 3, 11, 18, 12);
    b.box(INK.amber, 3, 20, 18, 3);
    b.oval(INK.black, 12, 15.5, 2);
    b.box(INK.black, 11, 16, 2, 4);
  },
  bronze(b) {
    medal(b, 0xc07a48, INK.blue);
  },
  silver(b) {
    medal(b, INK.steel, INK.red);
  },
  gold(b) {
    medal(b, INK.gold, INK.green);
  },
  rain(b) {
    b.oval(INK.steel, 8, 9, 6);
    b.oval(INK.white, 14, 7.5, 6.5);
    b.oval(INK.white, 18.5, 11, 5, 4.5);
    b.box(INK.white, 5, 10, 14, 5.5);
    b.oval(INK.steel, 5.5, 11.5, 5, 4);
    for (const x of [6, 12, 18]) b.line(INK.sky, x, 18, x - 1.6, 22, 1.8);
  },
} as const satisfies Record<string, (b: Brush) => void>;

export type PictureName = keyof typeof ICONS;
export const PICTURE_NAMES = Object.keys(ICONS) as PictureName[];

export function drawIcon(canvas: HTMLCanvasElement, name: PictureName): void {
  const brush = new Brush();
  ICONS[name](brush);
  brush.paint(canvas);
}
