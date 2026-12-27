import type { Command, Phase } from '@pk/core';

/** What a touch can mean right now. All positions are CSS pixels inside the canvas. */
export interface TouchContext {
  readonly phase: Phase;
  readonly setPiece: boolean;
  /** The ball is at the feet, so a kick can be drawn back. */
  readonly canStrike: boolean;
  /** The button on the right makes a slide tackle instead of a kick. */
  readonly canSlide: boolean;
  readonly hasBall: boolean;
  readonly defending: boolean;
  readonly player: { readonly x: number; readonly y: number };
  /** Direction the player faces, radians in the pitch frame. */
  readonly facing: number;
  readonly pad: { readonly x: number; readonly y: number; readonly radius: number };
  /** The stick for running. Like the button it has a fixed place. */
  readonly stick: { readonly x: number; readonly y: number; readonly radius: number };
  /** The button from which a kick is drawn back, or that starts a slide. */
  readonly action: { readonly x: number; readonly y: number; readonly radius: number };
  readonly width: number;
  readonly height: number;
}

/** Thumbs do not look where they land, so the areas are larger than what is drawn. */
const ACTION_REACH = 1.7;
/** Shares of the picture in which a touch belongs to the stick. */
const STICK_AREA = { width: 0.55, top: 0.45 };
const STICK_DEAD_ZONE = 7;
const PULL_START = 14;
export const PULL_FULL = 120;
/** Near an edge of the screen the pull is shorter, but never shorter than this. */
const PULL_LEAST = 44;
const EDGE = 8;
/** Movement in the last moments before the finger leaves the glass is not intended. */
const LIFT_MS = 45;
const LIFT_DISTANCE = 12;
const FLICK_MS = 100;
const FLICK_DISTANCE = 38;
const FLICK_PAUSE_MS = 450;
const TAP_MS = 220;
const DOUBLE_TAP_MS = 380;

interface Sample {
  readonly x: number;
  readonly y: number;
  readonly time: number;
}

/**
 * How far the finger has to go in this direction for a full kick. A pull towards a near
 * edge of the screen has less room, so there the same power takes a shorter way.
 */
export function fullPull(
  from: { readonly x: number; readonly y: number },
  dx: number,
  dy: number,
  { width, height }: { readonly width: number; readonly height: number },
): number {
  const size = Math.hypot(dx, dy);
  if (size === 0) return PULL_FULL;
  const room = (start: number, step: number, end: number): number =>
    step === 0
      ? Infinity
      : ((step > 0 ? end - EDGE - start : start - EDGE) * size) / Math.abs(step);
  const free = Math.min(room(from.x, dx, width), room(from.y, dy, height));
  return Math.min(PULL_FULL, Math.max(PULL_LEAST, free));
}

/**
 * Turns touches into commands. One finger runs and another may kick, or the same thumb does
 * both in turn. It knows nothing about the DOM, so it is unit tested.
 */
export class GestureReader {
  /** The finger on the stick. */
  #runner: number | null = null;
  /** The finger that draws a kick back or rests on the big ball. */
  #kicker: number | null = null;
  /** early: the finger already waits on the button for the ball to arrive. */
  #mode: 'early' | 'pull' | 'ball' | null = null;
  #pad = { x: 0, y: 0, radius: 1 };
  /** Point on the big ball under the finger. Lifting the finger strikes there. */
  contact: { cx: number; cy: number } | null = null;
  #origin = { x: 0, y: 0 };
  #radius = 1;
  #landed = { x: 0, y: 0 };
  #now = { x: 0, y: 0 };
  #samples: Sample[] = [];
  #pullFrom = { x: 0, y: 0 };
  #pullAt = { x: 0, y: 0 };
  #pulls: Sample[] = [];
  #size = { width: 0, height: 0 };
  #lastFlick = -Infinity;
  #lastTap = -Infinity;
  #startedAt = 0;
  /** The stick has left its middle since the finger came down. */
  #pushed = false;
  #context: TouchContext | null = null;
  /** 0-1 */
  pull = 0;

  get stick(): { originX: number; originY: number; x: number; y: number } | null {
    if (this.#runner === null) return null;
    return { originX: this.#origin.x, originY: this.#origin.y, x: this.#now.x, y: this.#now.y };
  }

  get idle(): boolean {
    return this.#runner === null && this.#kicker === null;
  }

  /** The drawn back finger and the place where it started. */
  get sling(): { originX: number; originY: number; x: number; y: number } | null {
    if (this.#mode !== 'pull') return null;
    const { x, y } = this.#pullAt;
    return { originX: this.#pullFrom.x, originY: this.#pullFrom.y, x, y };
  }

  down(id: number, x: number, y: number, time: number, context: TouchContext): Command[] {
    if (context.phase === 'meet') {
      // The ball flies past, so touching it is already the hit.
      this.#pad = context.pad;
      const point = this.#onBall(x, y);
      return point ? [{ type: 'contact', ...point }] : [];
    }
    if (context.phase === 'contact') {
      if (this.#kicker !== null) return [];
      this.#pad = context.pad;
      const point = this.#onBall(x, y);
      if (!point) return [];
      this.#kicker = id;
      this.#mode = 'ball';
      this.contact = point;
      return [];
    }
    const { stick, action, width, height } = context;
    const onAction = Math.hypot(x - action.x, y - action.y) < action.radius * ACTION_REACH;
    if (context.phase === 'live' && (context.setPiece || onAction)) {
      if (this.#kicker !== null) return [];
      if (context.defending && !context.hasBall) {
        return context.canSlide
          ? [{ type: 'slide', heading: this.#runningTo(context.facing) }]
          : [];
      }
      this.#kicker = id;
      this.#mode = context.canStrike ? 'pull' : 'early';
      this.#pullFrom = this.#pullAt = { x, y };
      this.#pulls = [{ x, y, time }];
      this.#size = { width, height };
      this.pull = 0;
      if (this.#mode === 'early') return [];
      // Time slows as soon as the button is touched, before any pull.
      return [{ type: 'aim', heading: context.facing, power: 0 }];
    }
    const onStick = x < width * STICK_AREA.width && y > height * STICK_AREA.top;
    if (context.setPiece || onAction || !onStick || this.#runner !== null) return [];
    this.#runner = id;
    this.#origin = stick;
    this.#radius = stick.radius;
    this.#landed = { x, y };
    this.#now = { x, y };
    this.#samples = [{ x, y, time }];
    this.#startedAt = time;
    this.#pushed = false;
    this.#context = context;
    // Two quick taps ask a teammate for the ball.
    const again = time - this.#lastTap < DOUBLE_TAP_MS;
    this.#lastTap = -Infinity;
    const calls = again && !context.hasBall && !context.defending;
    return [...(calls ? [{ type: 'call' } as const] : []), ...this.#steer()];
  }

  /** Tells the reader about changes while a finger is down, such as getting the ball. */
  update(context: TouchContext): Command[] {
    if (this.#runner !== null) this.#context = context;
    if (this.#mode !== 'early' || !context.canStrike || context.phase !== 'live') return [];
    this.#mode = 'pull';
    const aim = this.#aimAt(this.#pullAt.x, this.#pullAt.y);
    this.pull = aim?.power ?? 0;
    return [aim ?? { type: 'aim', heading: context.facing, power: 0 }];
  }

  move(id: number, x: number, y: number, time: number): Command[] {
    if (id === this.#kicker) {
      if (this.#mode === 'ball') {
        this.contact = this.#onBall(x, y, Infinity);
        return [];
      }
      this.#pullAt = { x, y };
      this.#pulls.push({ x, y, time });
      if (this.#pulls.length > 60) this.#pulls.shift();
      if (this.#mode === 'early') return [];
      const aim = this.#aimAt(x, y);
      this.pull = aim?.power ?? 0;
      return aim ? [aim] : [];
    }
    if (id !== this.#runner) return [];
    this.#now = { x, y };
    const commands: Command[] = [];
    const flick = this.#flick(x, y, time);
    if (flick && !this.#context?.defending && Math.abs(flick.dx) > 1.8 * Math.abs(flick.dy)) {
      commands.push({ type: 'feint', side: flick.dx > 0 ? -1 : 1 });
    }
    commands.push(...this.#steer());
    return commands;
  }

  /** The run for the place of the finger on the stick. */
  #steer(): Command[] {
    const dx = this.#now.x - this.#origin.x;
    const dy = this.#now.y - this.#origin.y;
    const distance = Math.hypot(dx, dy);
    if (distance < STICK_DEAD_ZONE) {
      // Back in the middle he stops. A finger that has just come down changes nothing yet.
      return this.#pushed ? [{ type: 'move', x: 0, y: 0 }] : [];
    }
    this.#pushed = true;
    const push = Math.min(1, distance / this.#radius) / distance;
    return [{ type: 'move', x: -dy * push, y: -dx * push }];
  }

  /** Direction of the stick, or the one he faces when it rests. */
  #runningTo(facing: number): number {
    if (this.#runner === null) return facing;
    const dx = this.#now.x - this.#origin.x;
    const dy = this.#now.y - this.#origin.y;
    return Math.hypot(dx, dy) < STICK_DEAD_ZONE ? facing : Math.atan2(-dx, -dy);
  }

  up(id: number, time: number): Command[] {
    if (id === this.#kicker) {
      const mode = this.#mode;
      const steady = this.#steadyAim(time);
      this.#kicker = null;
      this.#mode = null;
      if (mode === 'ball') {
        const { contact } = this;
        this.contact = null;
        return contact ? [{ type: 'contact', ...contact }] : [];
      }
      if (mode === 'early') return [];
      if (this.pull <= 0) return [{ type: 'cancel' }];
      return steady ? [steady, { type: 'release' }] : [{ type: 'release' }];
    }
    if (id !== this.#runner) return [];
    this.#runner = null;
    const moved = Math.hypot(this.#now.x - this.#landed.x, this.#now.y - this.#landed.y);
    if (time - this.#startedAt < TAP_MS && moved < STICK_DEAD_ZONE * 2) this.#lastTap = time;
    // He stops. Without the ball he then goes for one that is meant for him.
    return [{ type: 'move', x: 0, y: 0 }];
  }

  /** The kick for a finger at this place, or null while it is hardly drawn back. */
  #aimAt(x: number, y: number): { type: 'aim'; heading: number; power: number } | null {
    const dx = x - this.#pullFrom.x;
    const dy = y - this.#pullFrom.y;
    const distance = Math.hypot(dx, dy);
    if (distance < PULL_START) return null;
    const full = fullPull(this.#pullFrom, dx, dy, this.#size);
    const power = Math.min(1, (distance - PULL_START) / (full - PULL_START));
    // The shot goes the opposite way: down on the screen is up the pitch.
    return { type: 'aim', heading: Math.atan2(dx, dy), power };
  }

  /** A lifting finger rolls a few pixels. The shot uses the aim from just before that. */
  #steadyAim(time: number): Command | null {
    const before = this.#pulls.findLast((sample) => sample.time <= time - LIFT_MS);
    if (this.#mode !== 'pull' || !before) return null;
    const rolled = Math.hypot(before.x - this.#pullAt.x, before.y - this.#pullAt.y);
    if (rolled === 0 || rolled > LIFT_DISTANCE) return null;
    return this.#aimAt(before.x, before.y);
  }

  reset(): void {
    this.contact = null;
    this.#runner = null;
    this.#kicker = null;
    this.#mode = null;
    this.pull = 0;
  }

  #onBall(x: number, y: number, reach = 1.35): { cx: number; cy: number } | null {
    const cx = (x - this.#pad.x) / this.#pad.radius;
    const cy = -(y - this.#pad.y) / this.#pad.radius;
    const away = Math.hypot(cx, cy);
    if (away > reach) return null;
    const inside = Math.max(1, away);
    return { cx: cx / inside, cy: cy / inside };
  }

  /** A quick jerk of the thumb in the last moments, or null. */
  #flick(x: number, y: number, time: number): { dx: number; dy: number } | null {
    this.#samples.push({ x, y, time });
    while ((this.#samples[1]?.time ?? time) < time - FLICK_MS) this.#samples.shift();
    const [old, next] = this.#samples;
    // A resting thumb sends nothing, so the place where it rested counts if it left from there.
    const rested = old && next && Math.hypot(next.x - old.x, next.y - old.y) < 14;
    if (old && old.time < time - FLICK_MS && !rested) this.#samples.shift();
    const first = this.#samples[0];
    if (!first || time - this.#lastFlick < FLICK_PAUSE_MS) return null;
    const dx = x - first.x;
    const dy = y - first.y;
    // The first push of the stick is as quick as a jerk, but it starts from rest.
    const settled = time - this.#startedAt > FLICK_MS * 1.5;
    if (Math.hypot(dx, dy) < FLICK_DISTANCE || !settled) return null;
    this.#lastFlick = time;
    return { dx, dy };
  }
}
