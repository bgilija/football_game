import type { CityTheme } from '@pk/content/cities';
import { PLACES, Rng, type PlaceName } from '@pk/core';
import { Brush, INK, type Pen } from '../art/brush.ts';
import { css } from '../art/palette.ts';
import { darker } from '../art/people.ts';
import { drawHouse, drawSite, SITE_HEIGHT, SITE_WIDTH, tree } from './buildings.ts';
import { LOOKS, type Look } from './themes.ts';

/** From the hills above the city down to the water. Three places stand in every row. */
const ROWS: readonly (readonly PlaceName[])[] = [
  ['golf', 'park', 'arena'],
  ['museum', 'concert', 'auction'],
  ['restaurant', 'cinema', 'mall'],
  ['gym', 'spa', 'charity'],
  ['arcade', 'billiards', 'bowling'],
  ['beach', 'karting', 'airport'],
];
/** Pixels of the map: a row with its houses, its place, the name of the place and its street. */
const ROW_HEIGHT = 74;
const SITE_TOP = 13;
const ROAD_TOP = 64;
const ROAD_HEIGHT = 10;
export const CITY_HEIGHT = ROWS.length * ROW_HEIGHT;

export interface Spot {
  readonly place: PlaceName;
  /** The part of the map that belongs to the place, in pixels of the map. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Where the places are on a map of this width. */
export function citySpots(width: number): readonly Spot[] {
  const column = Math.floor(width / 3);
  const left = Math.floor((width - column * 3) / 2);
  return ROWS.flatMap((row, y) =>
    row.map((place, x) => ({
      place,
      x: left + x * column,
      y: y * ROW_HEIGHT + SITE_TOP - 3,
      width: column,
      height: ROAD_TOP - SITE_TOP + 2,
    })),
  );
}

/** The whole city from above and the front. The same seed gives the same houses and trees. */
export function drawCity(
  canvas: HTMLCanvasElement,
  theme: CityTheme,
  width: number,
  seed: number,
): void {
  canvas.width = width;
  canvas.height = CITY_HEIGHT;
  const g = canvas.getContext('2d');
  if (!g) return;
  const look = LOOKS[theme];
  const rng = Rng.fromSeed(seed).fork('city');
  const fill = (color: number, x: number, y: number, w: number, h: number): void => {
    g.fillStyle = css(color);
    g.fillRect(x, y, w, h);
  };
  fill(look.ground, 0, 0, width, CITY_HEIGHT);
  for (let i = 0; i < width * 2; i++) {
    fill(look.ground2, rng.int(0, width), rng.int(0, CITY_HEIGHT), rng.int(1, 3), 1);
  }
  const column = Math.floor(width / 3);
  const left = Math.floor((width - column * 3) / 2);
  streets(fill, look, width, left, column);
  ROWS.forEach((row, y) => {
    const top = y * ROW_HEIGHT;
    // Houses look out between the places, and trees stand where there is room.
    const street = y === 0 ? -1 : sideOf(y - 1);
    for (let x = 0; x <= 3; x++) {
      if (y === ROWS.length - 1 || x === street) continue;
      const at = left + x * column - 9 + rng.int(-2, 2);
      const wall = rng.pick(look.walls);
      if (y > 0) drawHouse(look.house, wall, rng.pick(look.roofs)).stamp(g, at, top + 2);
      else plant(g, look, at + 3, top + 4);
    }
    row.forEach((place, x) => {
      const at = left + x * column + Math.floor((column - SITE_WIDTH - 2) / 2);
      drawSite(place, look).stamp(g, at, top + SITE_TOP - 2);
    });
    for (let x = 1; x < 3; x++) {
      if (x === street) continue;
      plant(g, look, left + x * column - 7 + rng.int(-1, 1), top + SITE_TOP + SITE_HEIGHT - 16);
    }
  });
}

/** The gap between two places through which the street below a row goes down. */
const sideOf = (row: number): 1 | 2 => (row % 2 === 0 ? 1 : 2);

type Fill = (color: number, x: number, y: number, w: number, h: number) => void;

function streets(fill: Fill, look: Look, width: number, left: number, column: number): void {
  const line = 0xe9e2cf;
  for (let row = 0; row < ROWS.length; row++) {
    const y = row * ROW_HEIGHT + ROAD_TOP;
    fill(look.pavement, 0, y - 2, width, ROAD_HEIGHT + 4);
    fill(darker(look.pavement), 0, y + ROAD_HEIGHT + 1, width, 1);
    fill(look.road, 0, y, width, ROAD_HEIGHT);
    for (let x = 3; x < width; x += 12) fill(line, x, y + ROAD_HEIGHT / 2, 5, 1);
    // A side street leads down to the next row, once on the left and once on the right.
    if (row === ROWS.length - 1) continue;
    const x = left + column * sideOf(row) - 4;
    fill(look.pavement, x - 2, y + ROAD_HEIGHT, 12, ROW_HEIGHT - ROAD_HEIGHT);
    fill(look.road, x, y + ROAD_HEIGHT, 8, ROW_HEIGHT - ROAD_HEIGHT);
    for (let i = 4; i < ROW_HEIGHT - ROAD_HEIGHT - 4; i += 10) {
      fill(line, x + 4, y + ROAD_HEIGHT + i, 1, 5);
    }
    for (let i = 0; i < 4; i++) fill(line, x + i * 2, y + ROAD_HEIGHT - 2, 1, 2);
  }
}

function plant(g: Pen, look: Look, x: number, y: number): void {
  const b = new Brush(16, 20);
  tree(b, look.tree, look.leaf, 7, 19);
  b.stamp(g, x, y);
}

const CARS = [INK.red, INK.gold, INK.blue, INK.white, INK.green, INK.purple, INK.orange];

/** Cars on the streets, on a canvas of their own above the map. Returns how to stop them. */
export function driveThrough(canvas: HTMLCanvasElement, width: number, seed: number): () => void {
  canvas.width = width;
  canvas.height = CITY_HEIGHT;
  const g = canvas.getContext('2d');
  if (!g || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const rng = Rng.fromSeed(seed).fork('cars');
  const cars = ROWS.flatMap((_, row) =>
    [1, -1].map((way) => ({
      way,
      y: row * ROW_HEIGHT + ROAD_TOP + (way > 0 ? 6 : 1),
      from: rng.int(0, width + 60),
      speed: rng.range(9, 20),
      color: rng.pick(CARS),
      long: rng.chance(0.2),
    })),
  );
  let frame = 0;
  let last = 0;
  const draw = (time: number): void => {
    frame = requestAnimationFrame(draw);
    // Twenty pictures a second are enough for cars and spare the battery.
    if (time - last < 50) return;
    last = time;
    g.clearRect(0, 0, width, CITY_HEIGHT);
    for (const { way, y, from, speed, color, long } of cars) {
      const round = width + 60;
      const way1 = (from + (time / 1000) * speed) % round;
      const x = Math.round(way > 0 ? way1 - 30 : width + 30 - way1);
      const size = long ? 12 : 8;
      g.fillStyle = css(INK.black);
      g.fillRect(x, y, size, 4);
      g.fillStyle = css(color);
      g.fillRect(x + 1, y, size - 2, 3);
      g.fillStyle = css(INK.sky);
      g.fillRect(way > 0 ? x + size - 4 : x + 2, y, 2, 2);
    }
  };
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}

/** The place alone, larger, for its own page. */
export function drawPlace(canvas: HTMLCanvasElement, place: PlaceName, theme: CityTheme): void {
  drawSite(place, LOOKS[theme]).paint(canvas);
}

if (ROWS.flat().length !== PLACES.length) throw new Error('a place is not on the map');
