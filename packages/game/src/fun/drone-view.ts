import { type Drone, type FunEvent, type Ring } from '@pk/core';
import { INK, type Brush } from '../art/brush.ts';
import { darker } from '../art/people.ts';
import type { Look } from '../city/themes.ts';
import { box, figures, oval, show, sprite, type Screen, type Sprite } from './canvas.ts';
import { Stick } from './stick.ts';
import type { FunView, Touch } from './view.ts';
import { Words } from './words.ts';

/** Metres from the camera to the drone, and how far one sees. */
const NEAR = 4.2;
const FAR = 78;

function drone(b: Brush, lean: number, turn: boolean): void {
  const y = (x: number): number => 9 + (x - 20) * lean * 0.12;
  b.line(INK.dark, 6, y(6), 34, y(34), 2.4);
  for (const x of [6, 34]) {
    b.box(INK.black, x - 1, y(x) - 4, 2, 5);
    if (turn) b.oval(INK.steel, x, y(x) - 5, 6, 1.1);
    else b.oval(INK.steel, x, y(x) - 5, 3.4, 1.1);
  }
  b.oval(INK.red, 20, 10, 7, 4.6);
  b.oval(INK.white, 20, 8.4, 5, 2);
  b.box(INK.black, 17, 12, 6, 3);
  b.oval(INK.cyan, 20, 14.5, 1.8, 1.8);
  b.box(INK.gold, 15, 10, 2, 1);
  b.box(INK.gold, 23, 10, 2, 1);
}

/** The city from behind the drone. */
export class DroneView implements FunView<{ x: number; y: number }> {
  readonly #game: Drone;
  readonly #look: Look;
  readonly #stick = new Stick();
  readonly #words = new Words();
  readonly #pictures: readonly (readonly [Sprite, Sprite])[];
  #camera = { x: 0, y: 2.6 };
  #zoom = 1;
  #points = 0;
  #shake = 0;
  #burst: { x: number; y: number; age: number; color: number } | null = null;

  constructor(game: Drone, look: Look) {
    this.#game = game;
    this.#look = look;
    const make = (lean: number, turn: boolean): Sprite =>
      sprite(41, 18, (b) => {
        drone(b, lean, turn);
      });
    this.#pictures = [-2, -1, 0, 1, 2].map((lean) => [make(lean, true), make(lean, false)]);
  }

  scaled(zoom: number): void {
    this.#zoom = zoom;
  }

  touch(touch: Touch): void {
    this.#stick.touch(touch);
  }

  input(): { x: number; y: number } {
    return this.#stick.way;
  }

  hear(event: FunEvent): void {
    const { points, x, y } = this.#game.state;
    if (event.type === 'bump') this.#shake = 0.3;
    if (event.type !== 'star' && event.type !== 'boost') return;
    const color = event.type === 'star' ? INK.gold : INK.leaf;
    this.#words.say(`+${points - this.#points}`, 0.5, 0.3, color, 6);
    this.#points = points;
    this.#burst = { x, y, age: 0, color };
  }

  #project(screen: Screen, x: number, y: number, away: number): [number, number, number] {
    const { width, height } = screen;
    const scale = (Math.min(width, height * 0.6) * 0.98) / Math.max(0.6, away);
    return [
      width / 2 + (x - this.#camera.x) * scale,
      height * 0.42 - (y - this.#camera.y) * scale,
      scale,
    ];
  }

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    const { state } = this.#game;
    const follow = Math.min(1, seconds * 6);
    this.#camera.x += (state.x * 0.72 - this.#camera.x) * follow;
    this.#camera.y += (1 + state.y * 0.72 - this.#camera.y) * follow;
    this.#shake = Math.max(0, this.#shake - seconds);
    this.#sky(screen);
    const rings = [...state.rings].filter(({ z }) => z - state.z < FAR).reverse();
    const behind = rings.filter(({ z }) => z > state.z);
    this.#street(screen, state.z, behind);
    const [x, y, scale] = this.#project(screen, state.x, state.y, NEAR);
    const [sx, sy] = this.#project(screen, state.x, 0, NEAR);
    oval(screen, INK.black, sx, sy, scale * 0.4, scale * 0.08, 0.35);
    const lean = Math.max(-2, Math.min(2, Math.round(state.vx * 0.6)));
    const pair = this.#pictures[lean + 2];
    const picture = pair?.[Math.floor(performance.now() / 40) % 2];
    const shake = this.#shake > 0 ? Math.sin(this.#shake * 80) * 4 : 0;
    if (picture) show(screen, picture, x + shake, y + 10 * (scale / 40), (scale * 0.85) / 41);
    for (const ring of rings.filter(({ z }) => z <= state.z)) this.#ring(screen, ring, state.z);
    if (this.#burst) {
      this.#burst.age += seconds;
      const { age, color } = this.#burst;
      for (let i = 0; i < 14; i++) {
        const angle = (i * Math.PI) / 7;
        const away = scale * (0.5 + age * 2.4);
        const [dx, dy] = [Math.cos(angle) * away, Math.sin(angle) * away];
        box(screen, color, x + dx - 2, y + dy - 2, 4, 4, Math.max(0, 1 - age * 2.4));
      }
      if (age > 0.42) this.#burst = null;
    }
    if (Math.abs(state.wind) > 0.8) {
      // Stripes show from where the wind blows.
      for (let i = 0; i < 7; i++) {
        const way = (performance.now() * 0.25 * state.wind + i * 97) % width;
        box(screen, INK.white, way < 0 ? way + width : way, 110 + i * height * 0.1, 26, 1, 0.5);
      }
    }
    if (state.streak >= 5) {
      const more = 1 + Math.min(2, Math.floor(state.streak / 5));
      figures(screen, `x${more}`, width - 34, height * 0.15, 5, INK.gold);
    }
    this.#drawStick(screen);
    this.#words.draw(screen, seconds);
  }

  #drawStick(screen: Screen): void {
    const place = this.#stick.place;
    if (!place) return;
    const [x, y] = [place.x / this.#zoom, place.y / this.#zoom];
    const reach = 46 / this.#zoom;
    for (let i = 0; i < 28; i++) {
      const angle = (i * Math.PI) / 14;
      const [dx, dy] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
      box(screen, INK.white, x + dx - 1, y + dy - 1, 3, 3, 0.5);
    }
    oval(screen, INK.white, place.toX / this.#zoom, place.toY / this.#zoom, 15, 15, 0.45);
  }

  #ring(screen: Screen, ring: Ring, z: number): void {
    const away = ring.z - z + NEAR;
    if (away < 0.9) return;
    const [x, y, scale] = this.#project(screen, ring.x, ring.y, away);
    const size = ring.radius * scale;
    const next = this.#game.state.rings.find(({ passed }) => passed === null) === ring;
    const color =
      ring.passed === 'missed' || ring.passed === 'edge' ? INK.grey : next ? INK.gold : INK.orange;
    const thick = Math.max(2, scale * 0.13);
    const count = Math.max(16, Math.min(64, Math.round(size)));
    const fade = ring.passed === null ? Math.min(1, Math.max(0.15, 1.5 - away / 42)) : 0.6;
    for (const [paint, grow] of [
      [INK.black, 1.5],
      [color, 0],
    ] as const) {
      for (let i = 0; i < count; i++) {
        const angle = (i * Math.PI * 2) / count;
        const light = paint === color && Math.floor((i / count) * 12) % 2 === 0;
        oval(
          screen,
          light ? INK.white : paint,
          x + Math.cos(angle) * size,
          y + Math.sin(angle) * size,
          thick / 2 + grow,
          thick / 2 + grow,
          fade,
        );
      }
    }
    if (next) {
      box(screen, INK.white, x - 1, y - 4, 2, 9, 0.7);
      box(screen, INK.white, x - 4, y - 1, 9, 2, 0.7);
    }
  }

  #sky(screen: Screen): void {
    const { width, height } = screen;
    const horizon = this.#project(screen, 0, 0, 400)[1];
    [0x5a5fa8, 0x8f6fb5, 0xd0809f, 0xf0a07c, 0xf9cf8e].forEach((color, i) => {
      box(screen, color, 0, (horizon * i) / 5, width, horizon / 5 + 2);
    });
    const sun = width / 2 - this.#camera.x * 4;
    oval(screen, 0xffe9ae, sun, horizon - 12, 34);
    for (let i = 0; i < 16; i++) {
      const tall = 14 + ((i * 37) % 34);
      const x = (i * width) / 15 - this.#camera.x * 5;
      box(screen, 0x6a5688, x - 14, horizon - tall, 27, tall + 2);
    }
    box(screen, darker(this.#look.ground), 0, horizon, width, height - horizon);
  }

  /** Houses on both sides and the road below, from far to near, with the rings between them. */
  #street(screen: Screen, z: number, rings: readonly Ring[]): void {
    const { width } = screen;
    const { road, walls, roofs, pavement } = this.#look;
    const rows: { z: number; draw: () => void }[] = rings.map((ring) => ({
      z: ring.z,
      draw: () => {
        this.#ring(screen, ring, z);
      },
    }));
    const from = Math.floor((z - NEAR + 1) / 8);
    for (let row = from + 9; row >= from; row--) {
      const start = row * 8;
      rows.push({
        z: start + 4,
        draw: () => {
          const near = Math.max(0.9, start - z + NEAR);
          const far = start + 8 - z + NEAR;
          if (far <= 1) return;
          const [nx, ny] = this.#project(screen, 0, 0, near);
          const [fx, fy] = this.#project(screen, 0, 0, far);
          const half = (away: number, metres: number): number =>
            this.#project(screen, this.#camera.x + metres, 0, away)[0] - width / 2;
          for (let y = Math.floor(fy); y < ny; y++) {
            const share = (y - fy) / Math.max(1, ny - fy);
            const x = fx + (nx - fx) * share;
            const wide = half(far, 4.4) + (half(near, 4.4) - half(far, 4.4)) * share;
            box(screen, pavement, x - wide, y, wide * 2, 1);
            box(screen, road, x - wide * 0.72, y, wide * 1.44, 1);
            if (row % 2 === 0) box(screen, INK.white, x - wide * 0.03, y, wide * 0.06, 1, 0.8);
          }
          for (const side of [-1, 1]) {
            const pick = Math.abs(row * 7 + side * 3);
            const tall = 2.6 + (pick % 5) * 1.25;
            const wall = walls[pick % 3] ?? walls[0];
            const [x, low, scale] = this.#project(screen, side * 4.6, 0, near);
            const top = this.#project(screen, side * 4.6, tall, near)[1];
            const [bx, blow] = this.#project(screen, side * 4.6, 0, far);
            const btop = this.#project(screen, side * 4.6, tall, far)[1];
            // The side along the street, column by column, and then the front.
            const count = Math.max(1, Math.round(Math.abs(x - bx)));
            for (let i = 0; i <= count; i++) {
              const share = i / count;
              const [ya, yb] = [btop + (top - btop) * share, blow + (low - blow) * share];
              box(screen, darker(wall, 0.72), bx + (x - bx) * share, ya, 2, yb - ya);
            }
            const wide = scale * 3.6;
            const left = side > 0 ? x : x - wide;
            box(screen, INK.black, left - 1, top - 1, wide + 2, low - top + 2);
            box(screen, wall, left, top, wide, low - top);
            box(screen, roofs[pick % 2] ?? roofs[0], left, top, wide, Math.max(2, scale * 0.3));
            const size = scale * 0.42;
            if (size < 2) continue;
            for (let floor = 1; floor < tall - 0.8; floor += 1.1) {
              for (let k = 0; k < 3; k++) {
                const lit = (pick + k + Math.round(floor)) % 3 !== 0;
                const wx =
                  side > 0
                    ? left + scale * (0.4 + k * 1.1)
                    : left + wide - scale * (0.82 + k * 1.1);
                const wy = low - scale * (floor + 0.5);
                box(screen, lit ? 0xffdf8a : 0x4a5570, wx, wy, size, size * 1.2);
              }
            }
          }
        },
      });
    }
    rows.sort((a, b) => b.z - a.z);
    for (const { draw } of rows) draw();
  }
}
