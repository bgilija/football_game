/**
 * Plain signs of 9 x 9 pixels in the colour of the text, for buttons that do something: back, plus,
 * minus. What a menu is about is shown by a coloured `Picture`.
 */
const PICTURES = {
  back: [
    '....##...',
    '...##....',
    '..##.....',
    '.##......',
    '##.......',
    '.##......',
    '..##.....',
    '...##....',
    '....##...',
  ],
  sound: [
    '...######',
    '...######',
    '...#....#',
    '...#....#',
    '...#....#',
    '.###..###',
    '####.####',
    '####.####',
    '.##...##.',
  ],
  muted: [
    '#..#####.',
    '.#.#####.',
    '..##...#.',
    '...#...#.',
    '...##..#.',
    '.###.###.',
    '####.###.',
    '####..#..',
    '.##....#.',
  ],
  card: [
    '..#####..',
    '..#####..',
    '..#####..',
    '..#####..',
    '..#####..',
    '..#####..',
    '..#####..',
    '..#####..',
    '..#####..',
  ],
  forward: [
    '...##....',
    '....##...',
    '.....##..',
    '......##.',
    '.......##',
    '......##.',
    '.....##..',
    '....##...',
    '...##....',
  ],
  pen: [
    '......##.',
    '.....####',
    '....####.',
    '...####..',
    '..####...',
    '.####....',
    '.###.....',
    '##.......',
    '.........',
  ],
  up: [
    '....#....',
    '...###...',
    '..#####..',
    '.#######.',
    '#########',
    '...###...',
    '...###...',
    '...###...',
    '...###...',
  ],
  plus: [
    '...###...',
    '...###...',
    '...###...',
    '#########',
    '#########',
    '#########',
    '...###...',
    '...###...',
    '...###...',
  ],
  minus: [
    '.........',
    '.........',
    '.........',
    '#########',
    '#########',
    '#########',
    '.........',
    '.........',
    '.........',
  ],
} as const satisfies Record<string, readonly string[]>;

export type IconName = keyof typeof PICTURES;

interface Props {
  readonly name: IconName;
  readonly size?: number;
}

export function Icon({ name, size = 18 }: Props) {
  const path = PICTURES[name]
    .flatMap((row, y) => [...row].map((cell, x) => (cell === '#' ? `M${x} ${y}h1v1h-1z` : '')))
    .join('');
  return (
    <svg class="icon-picture" width={size} height={size} viewBox="0 0 9 9" aria-hidden="true">
      <path d={path} fill="currentColor" shape-rendering="crispEdges" />
    </svg>
  );
}
