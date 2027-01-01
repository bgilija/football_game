import { BEST_STROKE, COURSE, RIVER_HALF, type FunEvent, type Rowing } from '@pk/core';
import { INK, type Brush } from '../art/brush.ts';
import { darker } from '../art/people.ts';
import { tree } from '../city/buildings.ts';
import type { Look } from '../city/themes.ts';
import { box, line, oval, show, sprite, type Screen, type Sprite } from './canvas.ts';
import type { FunView, Touch } from './view.ts';

const WATER = 0x3f8fc4;
const BANK = 2.4;

/** A rower from above with his boat, 16 x 46 pixels. */
function boat(b: Brush, color: number, shirt: number): void {
  b.shape(color, 8, 0, 12, 10, 13, 30, 11, 46, 5, 46, 3, 30, 4, 10);
  b.shape(0xc98a52, 8, 5, 10, 12, 11, 30, 9, 43, 7, 43, 5, 30, 6, 12);
  b.box(0x8a5a34, 5, 18, 6, 2);
  b.box(0x8a5a34, 5, 33, 6, 2);
  b.oval(shirt, 8, 26, 5, 4);
  b.oval(INK.skin, 8, 25, 2.8, 2.8);
  b.oval(INK.hair, 8, 26, 2.6, 2.2);
  b.box(INK.skin, 6, 29, 1.6, 5);
  b.box(INK.skin, 9, 29, 1.6, 5);
}

/** The river from above. Left and right half of the screen are the two oars. */
export class RowingView implements FunView<readonly (-1 | 1)[]> {
  readonly #game: Rowing;
  readonly #look: Look;
  readonly #mine: Sprite;
  readonly #others: readonly Sprite[];
  readonly #tree: Sprite;
  readonly #rock: Sprite;
  #taps: (-1 | 1)[] = [];
  #oars = { left: 1, right: 1 };
  #rings: { x: number; z: number; age: number }[] = [];
  #flow = 0;

  constructor(game: Rowing, look: Look) {
    this.#game = game;
    this.#look = look;
    this.#mine = sprite(16, 46, (b) => {
      boat(b, INK.red, INK.white);
    });
    this.#others = [INK.blue, INK.gold].map((color) =>
      sprite(16, 46, (b) => {
        boat(b, color, INK.purple);
      }),
    );
    this.#tree = sprite(18, 22, (b) => {
      tree(b, look.tree, look.leaf, 8, 22);
    });
    this.#rock = sprite(20, 15, (b) => {
      b.shape(0x7d8792, 1, 14, 3, 6, 8, 1, 14, 3, 19, 9, 19, 14);
      b.shape(0x9fa9b3, 5, 8, 8, 3, 12, 5, 9, 9);
      b.box(0x5c6570, 4, 12, 12, 2);
    });
  }

  scaled(): void {}

  touch({ kind, x, width }: Touch): void {
    if (kind === 'down') this.#taps.push(x < width / 2 ? -1 : 1);
  }

  input(): readonly (-1 | 1)[] {
    const taps = this.#taps;
    this.#taps = [];
    return taps;
  }

  hear(event: FunEvent): void {
    const { state } = this.#game;
    if (event.type !== 'oar' && event.type !== 'splash') return;
    if (state.side < 0) this.#oars.left = 0;
    else this.#oars.right = 0;
    this.#rings.push({ x: state.x + state.side * 1.1, z: state.z - 0.3, age: 0 });
  }

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    const { state } = this.#game;
    const metre = width / ((RIVER_HALF + BANK) * 2);
    const mine = height * 0.66;
    const at = (x: number, z: number): readonly [number, number] => [
      width / 2 + x * metre,
      mine - (z - state.z) * metre,
    ];
    this.#flow += seconds;
    this.#river(screen, at, metre);
    for (const ring of this.#rings) {
      ring.age += seconds;
      const [x, y] = at(ring.x, ring.z);
      const wide = 5 + ring.age * 20;
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        const [dx, dy] = [Math.cos(angle) * wide, Math.sin(angle) * wide * 0.7];
        box(screen, INK.white, x + dx, y + dy, 2, 2, Math.max(0, 0.9 - ring.age));
      }
    }
    this.#rings = this.#rings.filter(({ age }) => age < 0.9);
    for (const rock of state.rocks) {
      const [x, y] = at(rock.x, rock.z);
      if (y < -40 || y > height + 40) continue;
      const zoom = (rock.size * 1.5 * metre) / 20;
      oval(screen, 0xbfe3f2, x, y + 5, rock.size * metre * 0.9, rock.size * metre * 0.5, 0.7);
      show(screen, this.#rock, x, y + rock.size * metre * 0.5, zoom);
    }
    const zoom = (metre * 2.9) / 48;
    state.rivals.forEach((rival, i) => {
      const picture = this.#others[i];
      const [x, y] = at(rival.x, rival.z);
      const beat = Math.sin(this.#flow * 6 + i * 2);
      if (!picture || y < -60 || y > height + 80) return;
      for (const side of [-1, 1]) this.#oar(screen, x, y, side, (beat + 1) / 2, metre * 0.75);
      show(screen, picture, x, y + 24 * zoom, zoom * 0.85);
    });
    const [x, y] = at(state.x, state.z);
    this.#oars.left = Math.min(1, this.#oars.left + seconds * 2.6);
    this.#oars.right = Math.min(1, this.#oars.right + seconds * 2.6);
    this.#oar(screen, x, y, -1, this.#oars.left, metre);
    this.#oar(screen, x, y, 1, this.#oars.right, metre);
    const { g } = screen;
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.rotate(state.turn * 0.9);
    show({ ...screen, g }, this.#mine, 0, 24 * zoom, zoom);
    g.restore();
    this.#hands(screen);
    this.#way(screen);
  }

  /** An oar: 0 when it goes into the water in front, 1 when it has come back. */
  #oar(screen: Screen, x: number, y: number, side: number, turn: number, metre: number): void {
    const angle = turn < 0.4 ? 0.9 - (turn / 0.4) * 1.8 : -0.9 + ((turn - 0.4) / 0.6) * 1.2;
    const [dx, dy] = [Math.cos(angle) * side, -Math.sin(angle)];
    const long = metre * 1.35;
    line(screen, INK.black, x, y, x + dx * long, y + dy * long, 4);
    line(screen, 0xe0b56a, x, y, x + dx * long, y + dy * long, 2);
    const [ex, ey] = [x + dx * long, y + dy * long];
    line(screen, INK.black, ex, ey, ex + dx * 12, ey + dy * 12, 8);
    line(screen, INK.white, ex, ey, ex + dx * 11, ey + dy * 11, 6);
  }

  /** Two circles that fill until the next stroke fits best. */
  #hands(screen: Screen): void {
    const { width, height } = screen;
    const { state } = this.#game;
    const full = Math.min(1, state.since / BEST_STROKE);
    for (const side of [-1, 1] as const) {
      const next = state.side === 0 || side !== state.side;
      const [x, y] = [width / 2 + side * width * 0.32, height * 0.89];
      const size = Math.min(width, 430) * 0.095;
      oval(screen, INK.black, x, y, size + 3, size + 3, 0.7);
      oval(screen, 0x2a5f83, x, y, size);
      if (next) {
        const ready = full >= 1;
        oval(screen, ready ? INK.gold : INK.cyan, x, y, size * full, size * full, 0.95);
      }
      const way = size * 0.45;
      const color = next ? INK.white : 0x6f9bb8;
      line(screen, color, x - side * way, y + way, x + side * way * 0.7, y - way * 0.7, 3);
      oval(screen, color, x + side * way * 0.8, y - way * 0.8, way * 0.42);
    }
  }

  /** How far everybody is, at the side. */
  #way(screen: Screen): void {
    const { width, height } = screen;
    const { state } = this.#game;
    const [top, tall] = [height * 0.14, height * 0.56];
    const x = width - 13;
    box(screen, INK.black, x - 2, top - 2, 7, tall + 4, 0.7);
    box(screen, INK.white, x, top, 3, tall, 0.6);
    const dot = (z: number, color: number, size: number): void => {
      const y = top + tall * (1 - Math.min(1, z / COURSE));
      oval(screen, INK.black, x + 1, y, size + 1);
      oval(screen, color, x + 1, y, size);
    };
    state.rivals.forEach(({ z }, i) => {
      dot(z, i ? INK.gold : INK.blue, 4);
    });
    dot(state.z, INK.red, 5);
  }

  #river(
    screen: Screen,
    at: (x: number, z: number) => readonly [number, number],
    metre: number,
  ): void {
    const { width, height } = screen;
    const { z } = this.#game.state;
    box(screen, this.#look.ground, 0, 0, width, height);
    const [left] = at(-RIVER_HALF - 2.2, 0);
    const [right] = at(RIVER_HALF + 2.2, 0);
    box(screen, 0xd9c089, left - 5, 0, right - left + 10, height);
    box(screen, WATER, left, 0, right - left, height);
    const from = Math.floor(z) - 8;
    for (let row = from; row < from + 34; row++) {
      // Small waves that stay where they are, so that one sees the speed.
      for (let i = 0; i < 3; i++) {
        const spread = ((row * 37 + i * 53) % 100) / 100;
        const [x, y] = at((spread - 0.5) * 2 * (RIVER_HALF + 1.6), row + i * 0.31);
        const drift = Math.sin(this.#flow * 2 + row) * 2;
        box(screen, 0x7fc0e4, x + drift, y, 11, 2, 0.8);
      }
      if (row % 3 === 0) {
        for (const side of [-1, 1]) {
          const [x, y] = at(side * (RIVER_HALF + 0.1), row);
          for (const dx of [-3, 0, 3]) line(screen, 0x2f6b3f, x + dx, y, x + dx * 1.6, y - 9, 2);
        }
      }
      if (row % 5 === 0) {
        const side = row % 2 === 0 ? -1 : 1;
        const [x, y] = at(side * (RIVER_HALF + BANK - 0.1), row);
        show(screen, this.#tree, x, y, 2.3);
      }
    }
    for (const [row, color] of [
      [0, INK.white],
      [COURSE, INK.gold],
    ] as const) {
      const [, y] = at(0, row);
      if (y < -20 || y > height + 20) continue;
      for (let x = left, i = 0; x < right; x += metre / 2, i++) {
        box(screen, i % 2 ? color : INK.black, x, y, metre / 2, 6);
        box(screen, i % 2 ? INK.black : color, x, y + 6, metre / 2, 6);
      }
    }
    box(screen, darker(WATER), left, 0, 3, height);
  }
}
