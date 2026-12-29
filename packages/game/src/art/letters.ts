/** Letters of 3 x 5 pixels for the boards around the pitch. */
const LETTERS: Readonly<Record<string, string>> = {
  A: '.#.#.#####.##.#',
  B: '##.#.###.#.###.',
  C: '.###..#..#...##',
  D: '##.#.##.##.###.',
  E: '####..##.#..###',
  F: '####..##.#..#..',
  G: '.###..#.##.#.##',
  H: '#.##.#####.##.#',
  I: '###.#..#..#.###',
  J: '..#..#..##.#.#.',
  K: '#.##.###.#.##.#',
  L: '#..#..#..#..###',
  M: '#.#####.##.##.#',
  N: '##.#.##.##.##.#',
  O: '.#.#.##.##.#.#.',
  P: '##.#.###.#..#..',
  Q: '.#.#.##.##.#.##',
  R: '##.#.###.#.##.#',
  S: '.###...#...###.',
  T: '###.#..#..#..#.',
  U: '#.##.##.##.####',
  V: '#.##.##.##.#.#.',
  W: '#.##.##.#####.#',
  X: '#.##.#.#.#.##.#',
  Y: '#.##.#.#..#..#.',
  Z: '###..#.#.#..###',
  '&': '.#.#...#.#.#.##',
  '-': '......###......',
};
const HOOKS = new Set('ČŠŽ');
const STROKES = new Set('Ć');
const PLAIN: Readonly<Record<string, string>> = { Č: 'C', Ć: 'C', Š: 'S', Ž: 'Z', Đ: 'D' };

export const LETTER_HEIGHT = 7;

export const textWidth = (text: string): number => text.length * 4 - 1;

/** Calls `dot` for every pixel of a text, two rows for accents included. */
export function eachPixel(text: string, dot: (x: number, y: number) => void): void {
  [...text.toLocaleUpperCase('hr')].forEach((letter, index) => {
    const left = index * 4;
    const picture = LETTERS[PLAIN[letter] ?? letter] ?? '';
    [...picture].forEach((cell, i) => {
      if (cell === '#') dot(left + (i % 3), 2 + Math.floor(i / 3));
    });
    if (HOOKS.has(letter)) {
      dot(left, 0);
      dot(left + 2, 0);
    } else if (STROKES.has(letter)) dot(left + 2, 0);
    if (letter === 'Đ') dot(left - 1, 4);
  });
}
