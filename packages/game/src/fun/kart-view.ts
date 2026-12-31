import {
  KART_SPEED,
  RACE_METRES,
  SEGMENT,
  type FunEvent,
  type Karting,
  type KartInput,
} from '@pk/core';
import { INK, type Brush } from '../art/brush.ts';
import { css } from '../art/palette.ts';
import { darker } from '../art/people.ts';
import { tree } from '../city/buildings.ts';
import type { Look } from '../city/themes.ts';
import { box, figures, oval, show, sprite, type Screen, type Sprite } from './canvas.ts';
import type { FunView, Touch } from './view.ts';

/** Metres from the middle of the road to its edge, and where the camera is. */
const ROAD_HALF = 4.4;
const BEHIND = 5.4;
const HEIGHT = 3;
const SEEN = 46;
const HORIZON = 0.36;

function kartBack(b: Brush, color: number, turn: number): void {
  const lean = turn * 2;
  b.oval(INK.black, 5, 19, 5, 6);
  b.oval(INK.black, 33, 19, 5, 6);
  b.box(INK.grey, 3, 18, 4, 2);
  b.box(INK.grey, 31, 18, 4, 2);
  b.box(INK.steel, 9, 20, 20, 3);
  b.shape(color, 9, 13, 29, 13, 31, 21, 7, 21);
  b.box(darker(color), 8, 18, 22, 2);
  b.box(INK.white, 16, 15, 6, 4);
  b.oval(darker(color), 19 + lean * 0.4, 12, 7, 5);
  b.oval(INK.white, 19 + lean, 6, 5.4, 5.6);
  b.box(color, 13.6 + lean, 5, 10.8, 3);
  b.box(INK.black, 17 + lean + turn * 3, 5, 4, 2);
  b.box(INK.red, 9, 21, 3, 1);
  b.box(INK.red, 26, 21, 3, 1);
}

interface Projected {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

/** The race seen from behind the kart, as old racing games did it: slice by slice. */
export class KartView implements FunView<KartInput> {
  readonly #game: Karting;
  readonly #look: Look;
  readonly #mine: readonly Sprite[];
  readonly #rivals: readonly Sprite[];
  readonly #tree: Sprite;
  readonly #tyres: Sprite;
  #wheel: { id: number; from: number; now: number } | null = null;
  #brake: number | null = null;
  #keys = 0;
  #dust = 0;
  #flash = 0;

  constructor(game: Karting, look: Look) {
    this.#game = game;
    this.#look = look;
    this.#mine = [-1, 0, 1].map((turn) =>
      sprite(38, 25, (b) => {
        kartBack(b, INK.red, turn);
      }),
    );
    const colors = [INK.blue, INK.gold, INK.green, INK.purple, INK.orange];
    this.#rivals = colors.map((color) =>
      sprite(38, 25, (b) => {
        kartBack(b, color, 0);
      }),
    );
    this.#tree = sprite(18, 22, (b) => {
      tree(b, look.tree, look.leaf, 8, 22);
    });
    this.#tyres = sprite(16, 12, (b) => {
      for (const [x, y] of [
        [4, 9],
        [12, 9],
        [8, 4],
      ] as const) {
        b.oval(x === 8 ? INK.red : INK.white, x, y, 4, 3);
        b.oval(INK.black, x, y, 1.6, 1);
      }
    });
  }

  // Touch -------------------------------------------------------------------------------

  /** The brake lies under the right thumb. Everywhere else a finger turns the wheel. */
  static brake(width: number, height: number): { x: number; y: number; radius: number } {
    return { x: width - 62, y: height - 78, radius: 42 };
  }

  touch({ kind, id, x, y, width, height }: Touch): void {
    if (kind === 'down') {
      const { x: bx, y: by, radius } = KartView.brake(width, height);
      if (Math.hypot(x - bx, y - by) < radius + 8) this.#brake = id;
      else this.#wheel ??= { id, from: x, now: x };
    } else if (kind === 'move') {
      if (this.#wheel?.id === id) {
        this.#wheel.now = x;
        // The middle follows a finger that goes far, so that it can always turn back at once.
        const far = x - this.#wheel.from;
        if (Math.abs(far) > 56) this.#wheel.from = x - Math.sign(far) * 56;
      }
    } else {
      if (this.#wheel?.id === id) this.#wheel = null;
      if (this.#brake === id) this.#brake = null;
    }
  }

  input(): KartInput {
    const turned = this.#wheel ? (this.#wheel.now - this.#wheel.from) / 48 : 0;
    this.#keys = Math.max(-1, Math.min(1, turned));
    return { steer: this.#keys, brake: this.#brake !== null };
  }

  hear(event: FunEvent): void {
    if (event.type === 'boost') this.#flash = 1;
    if (event.type === 'grass' || event.type === 'bump') this.#dust = 1;
  }

  // Picture -----------------------------------------------------------------------------

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    const { state, road } = this.#game;
    const horizon = Math.round(height * HORIZON);
    const base = Math.floor(state.z / SEGMENT);
    const part = (state.z % SEGMENT) / SEGMENT;
    this.#sky(screen, horizon, state.z);

    const heightAt = (index: number): number => road.heights[Math.max(0, index)] ?? 0;
    const own = heightAt(base) + (heightAt(base + 1) - heightAt(base)) * part;
    const focus = height * 0.62;
    const points: Projected[] = [];
    // Every curve bends everything that lies behind it a little more.
    let bend = 0;
    let turn = -(road.curves[base] ?? 0) * part;
    for (let i = 0; i <= SEEN; i++) {
      const away = i * SEGMENT - part * SEGMENT + BEHIND - SEGMENT * 0.6;
      const scale = focus / Math.max(0.8, away);
      points.push({
        x: width / 2 + (bend - state.x * ROAD_HALF * 0.86) * scale,
        y: horizon + (HEIGHT + own - heightAt(base + i)) * scale,
        scale,
      });
      turn += (road.curves[base + i] ?? 0) * 0.17;
      bend += turn;
    }
    this.#road(screen, points, base, horizon);
    this.#things(screen, points, base);
    this.#me(screen, seconds);
    this.#controls(screen);
  }

  #sky(screen: Screen, horizon: number, z: number): void {
    const { width, height } = screen;
    const bands = [0x5fa8dc, 0x74b6e2, 0x8fc7e8, 0xb5dcf0];
    bands.forEach((color, i) => {
      const top = (horizon * i) / bands.length;
      box(screen, color, 0, top, width, horizon / bands.length + 1);
    });
    const shift = this.#game.road.curves
      .slice(0, Math.floor(z / SEGMENT))
      .reduce((sum, curve) => sum + curve, 0);
    for (let i = 0; i < 5; i++) {
      const x = ((i * 97 - shift * 5) % (width + 90)) - 40;
      const at = x < -40 ? x + width + 90 : x;
      oval(screen, 0xf4f1de, at, 40 + ((i * 37) % 60), 22, 6);
      oval(screen, 0xf4f1de, at + 10, 34 + ((i * 37) % 60), 12, 7);
    }
    // The roofs of the city far away.
    const [near = 0, far = 0] = this.#look.walls;
    for (let i = 0; i < 26; i++) {
      const wide = 14 + ((i * 7) % 11);
      const x = ((i * 19 - shift * 9) % 480) - 60;
      const at = x < -60 ? x + 480 : x;
      const tall = 12 + ((i * 13) % 22);
      box(screen, darker(i % 2 ? near : far, 0.8), at, horizon - tall, wide, tall);
      box(screen, darker(this.#look.roofs[0], 0.9), at - 1, horizon - tall - 3, wide + 2, 4);
    }
    box(screen, darker(this.#look.ground, 0.85), 0, horizon - 4, width, height - horizon + 4);
  }

  #road(screen: Screen, points: readonly Projected[], base: number, horizon: number): void {
    const { g, width, height } = screen;
    const { ground, ground2 } = this.#look;
    let highest = height;
    for (let i = 0; i < points.length - 1; i++) {
      const [near, far] = [points[i], points[i + 1]];
      if (!near || !far || far.y >= highest) continue;
      const index = base + i;
      const light = Math.floor(index / 2) % 2 === 0;
      const metres = index * SEGMENT;
      const finish = metres >= RACE_METRES && metres < RACE_METRES + SEGMENT;
      const start = metres < 6 && metres >= 2;
      const [top, bottom] = [
        Math.max(horizon - 60, Math.ceil(far.y)),
        i === 0 ? height : Math.min(highest, near.y),
      ];
      for (let y = top; y < bottom; y++) {
        const share = (near.y - y) / Math.max(0.01, near.y - far.y);
        const x = near.x + (far.x - near.x) * share;
        const half = (near.scale + (far.scale - near.scale) * share) * ROAD_HALF;
        g.fillStyle = css(light ? ground : ground2);
        g.fillRect(0, y, width, 1);
        const edge = Math.max(1, Math.round(half * 0.13));
        g.fillStyle = css(light ? INK.red : INK.white);
        g.fillRect(Math.round(x - half - edge), y, Math.round(half * 2 + edge * 2), 1);
        g.fillStyle = css(light ? 0x5b616b : 0x565c66);
        g.fillRect(Math.round(x - half), y, Math.round(half * 2), 1);
        if (finish || start) {
          for (let k = 0; k < 10; k++) {
            g.fillStyle = css((k + Math.floor(share * 3)) % 2 ? INK.white : INK.black);
            g.fillRect(Math.round(x - half + k * half * 0.2), y, Math.ceil(half * 0.2), 1);
          }
        } else if (light) {
          g.fillStyle = css(0xe9e2cf);
          for (const lane of [-0.34, 0.34]) {
            g.fillRect(Math.round(x + lane * half), y, Math.max(1, Math.round(half * 0.03)), 1);
          }
        }
      }
      highest = Math.min(highest, top);
    }
  }

  #things(screen: Screen, points: readonly Projected[], base: number): void {
    const { state } = this.#game;
    const at = (z: number): Projected | null => {
      const place = z / SEGMENT - base;
      const i = Math.floor(place);
      const [near, far] = [points[i], points[i + 1]];
      if (i < 0 || !near || !far) return null;
      const share = place - i;
      return {
        x: near.x + (far.x - near.x) * share,
        y: near.y + (far.y - near.y) * share,
        scale: near.scale + (far.scale - near.scale) * share,
      };
    };
    // What a hill hides is not drawn: the ground in front of it is higher on the screen.
    const hidden = (z: number, y: number): boolean => {
      const last = Math.floor(z / SEGMENT) - base;
      return points.slice(1, Math.max(1, last)).some((point) => point.y < y - 3);
    };
    for (let i = points.length - 2; i >= 0; i--) {
      const index = base + i;
      const from = index * SEGMENT;
      for (const pad of state.pads) {
        if (pad.used || pad.z < from || pad.z >= from + SEGMENT) continue;
        const spot = at(pad.z);
        if (!spot || hidden(pad.z, spot.y)) continue;
        const half = spot.scale * ROAD_HALF * 0.24;
        const x = spot.x + pad.x * spot.scale * ROAD_HALF;
        const tall = Math.max(1, spot.scale * 0.34);
        for (let k = 0; k < 3; k++) {
          const glow = Math.floor(state.steps / 10 + k) % 3 === 0;
          const y = spot.y - k * tall * 0.9;
          box(screen, glow ? INK.white : INK.cyan, x - half, y - tall * 0.6, half * 2, tall * 0.5);
        }
      }
      if (index % 3 === 0 && index > 0) {
        for (const side of [-1, 1]) {
          const spot = at(from + 1);
          if (!spot || hidden(from, spot.y)) continue;
          const wide = 1.55 + ((index * 7 + side) % 5) * 0.32;
          const curve = Math.abs(this.#game.curveAt(from)) > 0.4;
          const picture = curve && index % 2 === 0 ? this.#tyres : this.#tree;
          const zoom = (spot.scale * (picture === this.#tree ? 4.4 : 1.7)) / picture.height;
          const x = spot.x + side * spot.scale * ROAD_HALF * (picture === this.#tree ? wide : 1.3);
          if (x > -60 && x < screen.width + 60) show(screen, picture, x, spot.y, zoom);
        }
      }
      state.rivals.forEach((rival, k) => {
        if (rival.z < from || rival.z >= from + SEGMENT) return;
        const spot = at(rival.z);
        const picture = this.#rivals[k];
        if (!spot || !picture || hidden(rival.z, spot.y)) return;
        const x = spot.x + rival.x * spot.scale * ROAD_HALF;
        const zoom = (spot.scale * 1.5) / picture.width;
        oval(screen, INK.black, x, spot.y, spot.scale * 0.75, spot.scale * 0.12, 0.3);
        show(screen, picture, x, spot.y + 1, zoom);
      });
    }
  }

  #me(screen: Screen, seconds: number): void {
    const { state } = this.#game;
    const { width, height } = screen;
    const feet = Math.round(height * 0.735);
    // The camera follows him, but not quite.
    const x = width / 2 + state.x * width * 0.07 + state.steer * 4;
    const shake = state.v > 3 && Math.floor(state.steps / 5) % 2 ? 1 : 0;
    const lift = state.shaken > 0 ? 2 : 0;
    oval(screen, INK.black, x, feet, 46, 7, 0.3);
    if (state.boost > 0) {
      for (const side of [-15, 15]) {
        const long = 7 + ((state.steps >> 2) % 3) * 4;
        box(screen, INK.orange, x + side - 3, feet - 6, 7, long);
        box(screen, INK.yellow, x + side - 1, feet - 6, 3, long - 4);
      }
    }
    if (Math.abs(state.x) > 1 && state.v > 2) {
      for (let i = 0; i < 6; i++) {
        const side = (i % 2 ? 1 : -1) * (24 + ((state.steps * 3 + i * 17) % 18));
        oval(screen, this.#look.ground2, x + side, feet - ((state.steps + i * 5) % 14), 4, 3);
      }
    }
    if (state.braking && state.v > 4) {
      for (const side of [-30, 30]) oval(screen, INK.steel, x + side, feet - 2, 7, 4, 0.7);
    }
    const pose = this.#mine[state.steer < -0.35 ? 0 : state.steer > 0.35 ? 2 : 1];
    if (pose) show(screen, pose, x, feet - shake - lift, 2.4);
    this.#flash = Math.max(0, this.#flash - seconds * 2);
    this.#dust = Math.max(0, this.#dust - seconds * 3);
    if (state.phase === 'ready') {
      const { lights } = this.#game;
      box(screen, INK.black, width / 2 - 50, height * 0.18, 100, 36);
      for (let i = 0; i < 3; i++) {
        const color = i < lights ? INK.red : 0x4a2329;
        oval(screen, color, width / 2 - 30 + i * 30, height * 0.18 + 18, 11);
      }
    } else if (this.#game.seconds < 0.9) {
      for (let i = 0; i < 3; i++) {
        oval(screen, INK.leaf, width / 2 - 30 + i * 30, height * 0.18 + 18, 11);
      }
    }
    // Lines that fly past show the speed.
    const fast = Math.max(0, state.v / KART_SPEED - 0.95);
    if (fast > 0) {
      for (let i = 0; i < 10; i++) {
        const y = height * 0.4 + ((i * 53 + state.steps * 6) % (height * 0.5));
        const side = i % 2 ? width - 26 + (i % 5) * 4 : (i % 5) * 4;
        box(screen, INK.white, side, y, 2, 16, 0.5);
      }
    }
  }

  #controls(screen: Screen): void {
    const { width, height } = screen;
    const zoom = this.#zoom;
    const { x, y, radius } = KartView.brake(width * zoom, height * zoom);
    const [bx, by, size] = [x / zoom, y / zoom, radius / zoom];
    const held = this.#brake !== null;
    oval(screen, INK.black, bx, by, size, size, 0.55);
    oval(screen, held ? INK.red : INK.white, bx, by, size - 2, size - 2, held ? 0.9 : 0.25);
    // A pedal.
    box(screen, INK.black, bx - 10, by - 13, 20, 26);
    box(screen, held ? INK.white : INK.red, bx - 8, by - 11, 16, 22);
    for (let i = 0; i < 4; i++) box(screen, INK.black, bx - 6, by - 8 + i * 5, 12, 2);
    if (this.#wheel) {
      const wheelX = this.#wheel.from / zoom;
      box(screen, INK.black, wheelX - 30, by - 3, 60, 6, 0.5);
      oval(screen, INK.gold, wheelX + this.#keys * 24, by, 9);
    }
    if (this.#flash > 0) {
      figures(screen, '+', width / 2, height * 0.55, 5, INK.cyan, this.#flash);
    }
  }

  #zoom = 1;
  scaled(zoom: number): void {
    this.#zoom = zoom;
  }
}
