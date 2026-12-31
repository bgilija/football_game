import {
  FARTHEST,
  FISH,
  NEAREST,
  STEPS_PER_SECOND,
  type Fishing,
  type FunEvent,
  type Shadow,
} from '@pk/core';
import { INK } from '../art/brush.ts';
import { darker } from '../art/people.ts';
import { drawHouse, tree } from '../city/buildings.ts';
import type { Look } from '../city/themes.ts';
import { box, figures, line, oval, show, sprite, type Screen, type Sprite } from './canvas.ts';
import { fishPictures } from './fish-pictures.ts';
import type { FunView, Touch } from './view.ts';

const SHORE = 0.2;
const PIER = 0.8;

/** A lake seen from the pier: shadows of fish, the float, and how tight the line is. */
export class FishingView implements FunView<boolean> {
  readonly #game: Fishing;
  readonly #look: Look;
  readonly #fish = fishPictures();
  readonly #house: Sprite;
  readonly #tree: Sprite;
  readonly #angler: Sprite;
  readonly #fingers = new Set<number>();
  /** A short touch lasts at least one step. */
  #tapped = false;
  #rings: { x: number; y: number; age: number }[] = [];
  #dip = 0;
  #jerk = 0;

  constructor(game: Fishing, look: Look) {
    this.#game = game;
    this.#look = look;
    this.#house = sprite(18, 24, (b) => {
      b.box(INK.black, 0, 0, 0, 0);
    });
    const house = drawHouse(look.house, look.walls[0], look.roofs[0]);
    const g = this.#house.getContext('2d');
    if (g) house.stamp(g as unknown as CanvasRenderingContext2D, 0, 0);
    this.#tree = sprite(18, 22, (b) => {
      tree(b, look.tree, look.leaf, 8, 22);
    });
    // From behind, on a stool.
    this.#angler = sprite(26, 34, (b) => {
      b.box(INK.wood, 5, 27, 16, 3);
      b.box(INK.brown, 6, 30, 2, 4);
      b.box(INK.brown, 18, 30, 2, 4);
      b.shape(INK.green, 6, 14, 20, 14, 23, 28, 3, 28);
      b.box(darker(INK.green), 12.5, 15, 1, 12);
      b.line(INK.green, 19, 16, 23, 22, 4);
      b.oval(INK.skin, 13, 9, 5, 5);
      b.oval(INK.sand, 13, 6, 9, 3);
      b.oval(INK.sand, 13, 4, 5, 4);
      b.box(INK.red, 8, 5, 10, 1);
    });
  }

  scaled(): void {}

  touch({ kind, id }: Touch): void {
    if (kind === 'down') {
      this.#fingers.add(id);
      this.#tapped = true;
    } else if (kind === 'up') this.#fingers.delete(id);
  }

  input(): boolean {
    const held = this.#fingers.size > 0 || this.#tapped;
    this.#tapped = false;
    return held;
  }

  hear(event: FunEvent): void {
    if (event.type === 'nibble') this.#dip = 0.35;
    if (event.type === 'bite' || event.type === 'hooked') this.#jerk = 1;
    if (event.type === 'splash' || event.type === 'snap' || event.type === 'escape') {
      this.#rings.push({ x: 0, y: this.#game.state.float, age: 0 });
    }
  }

  /** The place on the screen of something in the lake. */
  #at({ width, height }: Screen, away: number, side = 0): { x: number; y: number; size: number } {
    const share = Math.max(0, Math.min(1.15, (away - NEAREST) / (FARTHEST - NEAREST)));
    // Farther things move together, as they do for the eye.
    const eased = 1 - (1 - share) ** 1.45;
    const y = height * (PIER - 0.09 - (PIER - 0.09 - SHORE - 0.05) * (share > 1 ? share : eased));
    const size = 1.25 - 0.65 * share;
    return { x: width / 2 + side * (width / 17) * (0.75 + size * 0.35), y, size };
  }

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    const { state } = this.#game;
    const time = state.steps / STEPS_PER_SECOND;
    const shore = Math.round(height * SHORE);
    this.#dip = Math.max(0, this.#dip - seconds);
    this.#jerk = Math.max(0, this.#jerk - seconds * 2);
    // Evening above the city on the other side.
    [0x4a7fb8, 0x6fa6d0, 0xf0c79a, 0xf3a873].forEach((color, i) => {
      box(screen, color, 0, (shore * i) / 4, width, shore / 4 + 1);
    });
    oval(screen, 0xfbe6a6, width * 0.72, shore - 18, 15);
    box(screen, this.#look.ground, 0, shore - 8, width, 9);
    for (let i = 0; i < 9; i++) {
      const picture = i % 3 === 1 ? this.#house : this.#tree;
      show(screen, picture, (i + 0.4) * (width / 8.6), shore - 3, i % 3 === 1 ? 1 : 1.1);
    }
    [0x5a9fcf, 0x4a90c4, 0x3f82b8, 0x3574a8, 0x2d6698].forEach((color, i) => {
      const top = shore + ((height - shore) * i) / 5;
      box(screen, color, 0, top, width, (height - shore) / 5 + 1);
    });
    for (let i = 0; i < 34; i++) {
      const y = shore + 6 + ((i * 47) % (height * PIER - shore - 12));
      const share = (y - shore) / (height - shore);
      const x = (i * 71 + Math.sin(time + i) * 6) % width;
      box(screen, 0xa9d4ee, x, y, 6 + share * 16, 1, 0.55);
    }
    for (const shadow of state.shadows) this.#shadow(screen, shadow, time);
    if (state.fish && (state.phase === 'wait' || state.phase === 'bite')) {
      this.#shadow(screen, state.fish, time);
    }
    this.#ripples(screen, seconds);
    this.#pier(screen);
    this.#line(screen, time);
    if (state.phase === 'reel') this.#tension(screen);
    if (state.phase === 'aim') this.#target(screen);
    if (state.phase === 'show') this.#catch(screen);
  }

  #shadow(screen: Screen, { away, side, swim, grams, kind }: Shadow, time: number): void {
    const { x, y, size } = this.#at(screen, away, side);
    const long = (5 + Math.sqrt(grams) * 0.19 + (kind === 1 ? 5 : 0)) * size;
    const way = swim >= 0 ? 1 : -1;
    const wave = Math.sin(time * 7 + away) * 2;
    oval(screen, 0x173a5c, x, y, long, long * 0.34, 0.55);
    oval(screen, 0x173a5c, x - way * long * 1.1, y + wave * 0.4, long * 0.34, long * 0.3, 0.55);
  }

  #ripples(screen: Screen, seconds: number): void {
    for (const ring of this.#rings) {
      ring.age += seconds;
      const { x, y } = this.#at(screen, ring.y, ring.x);
      const wide = 6 + ring.age * 34;
      const alpha = Math.max(0, 0.8 - ring.age);
      for (let i = 0; i < 20; i++) {
        const angle = (i * Math.PI) / 10;
        box(
          screen,
          INK.white,
          x + Math.cos(angle) * wide,
          y + Math.sin(angle) * wide * 0.4,
          3,
          1,
          alpha,
        );
      }
    }
    this.#rings = this.#rings.filter(({ age }) => age < 0.8);
  }

  #pier(screen: Screen): void {
    const { width, height } = screen;
    const top = Math.round(height * PIER);
    box(screen, INK.black, 0, top - 1, width, height - top + 1);
    for (let y = top; y < height; y += 13) {
      box(screen, (y - top) % 26 ? 0xa06a3c : INK.wood, 0, y, width, 12);
      for (let x = (y % 3) * 31; x < width; x += 90) box(screen, 0x6f4a2a, x, y, 1, 12);
    }
    box(screen, 0xc78f58, 0, top, width, 2);
    show(screen, this.#angler, width / 2 - 22, top + 52, 2);
    // A bucket with what he has.
    const { caught } = this.#game.state;
    box(screen, INK.black, width - 57, top + 15, 40, 36);
    box(screen, INK.steel, width - 55, top + 17, 36, 32);
    box(screen, INK.sea, width - 53, top + 19, 32, 6);
    caught.slice(-3).forEach(({ kind }, i) => {
      const picture = this.#fish[kind];
      if (picture) show(screen, picture, width - 46 + i * 9, top + 27 - i * 3, 0.5);
    });
  }

  #line(screen: Screen, time: number): void {
    const { state } = this.#game;
    const { width, height } = screen;
    const hand = { x: width / 2 + 2, y: height * PIER + 14 };
    const pulled = state.phase === 'reel' ? state.tension : this.#jerk * 0.4;
    const tip = { x: width / 2 + 34 - pulled * 14, y: height * (PIER - 0.13) + pulled * 26 };
    line(screen, INK.black, hand.x, hand.y, tip.x, tip.y, 4);
    line(screen, INK.wood, hand.x, hand.y, tip.x, tip.y, 2);
    if (state.phase === 'aim' || state.phase === 'over') return;
    if (state.phase === 'show') return;
    const flown = state.phase === 'fly' ? Math.min(1, state.since / (0.7 * STEPS_PER_SECOND)) : 1;
    const { x, y, size } = this.#at(
      screen,
      state.float,
      state.phase === 'reel' ? (state.fish?.side ?? 0) * 0.5 : 0,
    );
    const bob = state.phase === 'bite' ? 7 : this.#dip > 0 ? 3 : Math.sin(time * 3) * 1.2;
    const at = {
      x: tip.x + (x - tip.x) * flown,
      y:
        tip.y +
        (y - tip.y) * flown -
        Math.sin(flown * Math.PI) * height * 0.16 +
        (flown === 1 ? bob : 0),
    };
    const color = state.tension > 0.8 ? INK.red : INK.white;
    const sag = state.phase === 'reel' ? (1 - state.tension) * 16 : 22;
    const middle = { x: (tip.x + at.x) / 2, y: (tip.y + at.y) / 2 + sag * flown };
    line(screen, color, tip.x, tip.y, middle.x, middle.y, 1, 0.8);
    line(screen, color, middle.x, middle.y, at.x, at.y, 1, 0.8);
    const float = 4 * size;
    if (state.phase === 'reel') {
      for (let i = 0; i < 5; i++) {
        const splash = Math.sin(time * 20 + i * 2) * 6;
        box(screen, INK.white, at.x - 10 + i * 5, at.y - Math.abs(splash), 2, 2);
      }
    }
    oval(screen, INK.black, at.x, at.y - float, float + 1, float * 1.6 + 1);
    oval(screen, INK.white, at.x, at.y - float, float, float * 1.6);
    box(screen, INK.red, at.x - float, at.y - float * 2.4, float * 2, float * 1.5);
    if (state.phase === 'bite') figures(screen, '!', at.x, at.y - 58, 7, INK.gold);
  }

  #target(screen: Screen): void {
    const { state, target } = this.#game;
    const { x, y } = this.#at(screen, target);
    const { x: fromX, y: fromY } = this.#at(screen, NEAREST);
    const { y: endY } = this.#at(screen, FARTHEST);
    for (let at = fromY; at > endY; at -= 9) box(screen, INK.white, fromX - 1, at, 2, 4, 0.4);
    if (!state.holding) return;
    for (let i = 0; i < 24; i++) {
      const angle = (i * Math.PI) / 12;
      box(screen, INK.black, x + Math.cos(angle) * 17 - 2, y + Math.sin(angle) * 8 - 1, 5, 4, 0.5);
    }
    for (let i = 0; i < 24; i++) {
      const angle = (i * Math.PI) / 12;
      box(screen, INK.gold, x + Math.cos(angle) * 17 - 1, y + Math.sin(angle) * 8 - 1, 3, 2);
    }
  }

  /** Green in the middle is good, red means that the line will tear. */
  #tension(screen: Screen): void {
    const { width, height } = screen;
    const { tension, pulling } = this.#game.state;
    const tall = Math.round(height * 0.36);
    const [x, y] = [width - 34, Math.round(height * 0.3)];
    box(screen, INK.black, x - 3, y - 3, 24, tall + 6);
    const part = (color: number, from: number, to: number): void => {
      box(screen, color, x, y + tall * (1 - to), 18, tall * (to - from));
    };
    part(INK.sea, 0, 0.18);
    part(INK.green, 0.18, 0.68);
    part(INK.gold, 0.68, 0.85);
    part(INK.red, 0.85, 1);
    const at = y + tall * (1 - Math.min(1, tension));
    box(screen, INK.black, x - 9, at - 5, 36, 10);
    box(screen, INK.white, x - 7, at - 3, 32, 6);
    if (pulling && Math.floor(this.#game.state.steps / 12) % 2) {
      figures(screen, '!', x + 9, y - 44, 6, INK.red);
    }
  }

  #catch(screen: Screen): void {
    const { state } = this.#game;
    const { width, height } = screen;
    if (state.last !== 'landed') return;
    const last = state.caught.at(-1);
    const picture = last && this.#fish[last.kind];
    if (!last || !picture) return;
    const rise = Math.min(1, state.since / 30);
    const y = height * 0.5 - rise * 20;
    oval(screen, INK.gold, width / 2, y - 34, 92 * rise, 60 * rise, 0.9);
    oval(screen, 0xfbe6a6, width / 2, y - 34, 78 * rise, 48 * rise, 0.9);
    show(screen, picture, width / 2, y, 2 + (last.kind / FISH.length) * 0.9);
  }
}
