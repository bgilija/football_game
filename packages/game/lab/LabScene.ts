import {
  BALL_RADIUS,
  BAR_Z,
  copyBall,
  FixedStepper,
  GOAL_DEPTH,
  GOAL_LINE,
  Net,
  PITCH_WIDTH,
  POST_Y,
  stepBall,
  STEPS_PER_SECOND,
  SURFACES,
  type Ball,
  type BallEvent,
  type BallWorld,
  type NetFace,
  type SurfaceName,
} from '@pk/core';
import Phaser from 'phaser';
import { PIXELS_PER_METRE, screenX, screenY } from '../src/index.ts';
import { scenarios, SIDE_VIEW_HEIGHT, startBall, type Scenario } from './scenarios.ts';

const COLOR = {
  grass: 0x2f6b3c,
  grassLight: 0x33734a,
  chalk: 0xf4f1de,
  night: 0x14251c,
  gold: 0xf2c14e,
  net: 0xb9c9b4,
  red: 0xd1495b,
};

/** Pixels of the pitch shown behind the goal line. */
const BEHIND_GOAL = 44;
const SIDE_VIEW = 74;
/** The real dent is only 2-3 pixels deep, so it is drawn larger to be seen. */
const NET_EXAGGERATION = 3;
const LONGEST = 8 * STEPS_PER_SECOND;

interface Point {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Readout {
  readonly scenario: string;
  readonly surface: SurfaceName;
  readonly seconds: number;
  readonly speed: number;
  readonly height: number;
  readonly events: readonly BallEvent['type'][];
}

export class LabScene extends Phaser.Scene {
  scenario: Scenario = scenarios[0] as Scenario;
  surface: SurfaceName = 'dry';
  timeScale = 1;
  /** Stops at this moment, for repeatable screenshots. */
  freezeAt = Infinity;
  onReadout: (readout: Readout) => void = () => {};

  #ball!: Ball;
  #previous!: Ball;
  #net = new Net(1);
  #stepper = new FixedStepper();
  #steps = 0;
  #path: Point[] = [];
  #events: BallEvent['type'][] = [];
  #marks!: Phaser.GameObjects.Graphics;
  #action!: Phaser.GameObjects.Graphics;
  #side!: Phaser.GameObjects.Graphics;

  constructor() {
    super('Lab');
  }

  create(): void {
    this.#marks = this.add.graphics();
    this.#action = this.add.graphics();
    this.#side = this.add.graphics().setScrollFactor(0);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.#layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.#layout, this);
    });
    this.#layout();
    this.restart();
  }

  restart(): void {
    this.#ball = startBall(this.scenario);
    this.#previous = copyBall(this.#ball);
    this.#net = new Net(1);
    this.#stepper = new FixedStepper();
    this.#steps = 0;
    this.#events = [];
    // The whole path is known in advance, because the simulation is deterministic.
    const ghost = copyBall(this.#ball);
    this.#path = [{ x: ghost.x, y: ghost.y, z: ghost.z }];
    for (let i = 0; i < LONGEST && (ghost.vx !== 0 || ghost.vy !== 0 || !ghost.grounded); i++) {
      stepBall(ghost, this.#world());
      this.#path.push({ x: ghost.x, y: ghost.y, z: ghost.z });
    }
  }

  override update(_time: number, delta: number): void {
    if (this.freezeAt !== Infinity) {
      while (this.#steps < this.freezeAt * STEPS_PER_SECOND) this.#step();
      this.#previous = copyBall(this.#ball);
    } else {
      this.#stepper.advance(Math.min(delta / 1000, 0.25), () => this.#step(), this.timeScale);
    }
    this.#draw();
    const { vx, vy, vz, z } = this.#ball;
    this.onReadout({
      scenario: this.scenario.name,
      surface: this.surface,
      seconds: this.#steps / STEPS_PER_SECOND,
      speed: Math.hypot(vx, vy, vz),
      height: z - BALL_RADIUS,
      events: this.#events,
    });
  }

  #world(): BallWorld {
    return {
      surface: SURFACES[this.surface],
      windX: 0,
      windY: 0,
      curlGain: 1,
      bodies: this.scenario.bodies ?? [],
    };
  }

  #step(): void {
    if (this.#steps >= LONGEST) return;
    this.#previous = copyBall(this.#ball);
    stepBall(this.#ball, this.#world(), (event) => {
      if (event.type === 'net') this.#net.press(event.face, this.#ball, event.depth);
      if (this.#events.at(-1) !== event.type) this.#events.push(event.type);
    });
    this.#net.step();
    this.#steps++;
  }

  #layout(): void {
    const { width, height } = this.scale;
    this.cameras.main.setScroll(-Math.floor(width / 2), screenY(GOAL_LINE) - BEHIND_GOAL);
    const g = this.#marks.clear();
    const stripe = 5.5;
    const left = -Math.floor(width / 2) - 1;
    const rows = Math.ceil(height / PIXELS_PER_METRE / stripe) + 2;
    for (let i = -1; i < rows; i++) {
      g.fillStyle(i % 2 === 0 ? COLOR.grass : COLOR.grassLight);
      const top = screenY(GOAL_LINE - i * stripe);
      g.fillRect(left, top, width + 2, stripe * PIXELS_PER_METRE);
    }
    g.fillStyle(COLOR.chalk, 0.75);
    const across = (x: number, half: number): void => {
      g.fillRect(screenX(half), screenY(x), 2 * half * PIXELS_PER_METRE + 1, 1);
    };
    const along = (y: number, from: number, to: number): void => {
      g.fillRect(screenX(y), screenY(from), 1, (from - to) * PIXELS_PER_METRE + 1);
    };
    across(GOAL_LINE, PITCH_WIDTH / 2);
    for (const [half, depth] of [
      [20.16, 16.5],
      [9.16, 5.5],
    ] as const) {
      across(GOAL_LINE - depth, half);
      along(half, GOAL_LINE, GOAL_LINE - depth);
      along(-half, GOAL_LINE, GOAL_LINE - depth);
    }
    g.fillRect(-1, screenY(GOAL_LINE - 11) - 1, 3, 3);
    for (let degrees = -53; degrees <= 53; degrees += 0.8) {
      const angle = (degrees * Math.PI) / 180;
      const x = GOAL_LINE - 11 - 9.15 * Math.cos(angle);
      g.fillRect(Math.round(screenX(9.15 * Math.sin(angle))), Math.round(screenY(x)), 1, 1);
    }
  }

  #draw(): void {
    const alpha = this.freezeAt === Infinity ? this.#stepper.alpha : 1;
    const mix = (key: 'x' | 'y' | 'z'): number =>
      this.#previous[key] + (this.#ball[key] - this.#previous[key]) * alpha;
    const ball = { x: mix('x'), y: mix('y'), z: mix('z') };
    const g = this.#action.clear();
    const dot = (p: Point, color: number, opacity: number): void => {
      g.fillStyle(color, opacity);
      g.fillRect(Math.round(screenX(p.y)), Math.round(screenY(p.x, p.z)), 2, 2);
    };
    for (let i = 0; i < this.#path.length; i += 6) {
      const point = this.#path[i] as Point;
      if (point.z > BALL_RADIUS + 0.05) dot({ ...point, z: 0 }, COLOR.night, 0.6);
      dot(point, i <= this.#steps ? COLOR.gold : COLOR.chalk, 1);
    }
    for (const body of this.scenario.bodies ?? []) this.#drawPlayer(g, body.x, body.y);

    const inside = this.#ball.inGoal === 1;
    this.#drawNet(g, 'back');
    if (inside) this.#drawBall(g, ball);
    this.#drawNet(g, 'left');
    this.#drawNet(g, 'right');
    this.#drawNet(g, 'roof');
    this.#drawFrame(g);
    if (!inside) this.#drawBall(g, ball);
    this.#drawSideView(ball);
  }

  #drawPlayer(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    const cx = Math.round(screenX(y));
    const feet = Math.round(screenY(x));
    g.fillStyle(COLOR.night, 0.45).fillRect(cx - 4, feet - 2, 9, 4);
    g.fillStyle(COLOR.night).fillRect(cx - 3, feet - 13, 7, 14);
    g.fillStyle(COLOR.red).fillRect(cx - 2, feet - 9, 5, 5);
    g.fillStyle(COLOR.chalk).fillRect(cx - 2, feet - 4, 5, 2);
    g.fillStyle(0xd9a066).fillRect(cx - 1, feet - 12, 3, 3);
  }

  #drawBall(g: Phaser.GameObjects.Graphics, ball: Point): void {
    const cx = Math.round(screenX(ball.y));
    const ground = Math.round(screenY(ball.x));
    const height = ball.z - BALL_RADIUS;
    const cy = Math.round(screenY(ball.x, height)) - 2;
    // The shadow stays on the grass and spreads a little as the ball rises.
    const half = height > 3 ? 3 : 2;
    g.fillStyle(COLOR.night, 0.55).fillRect(cx - half, ground - 1, 2 * half + 1, 3);
    if (height > 1) g.fillStyle(COLOR.chalk, 0.5).fillRect(cx, cy, 1, ground - cy);
    // 5 pixels on the ground, 7 above 2 m, 9 above 6 m.
    const r = height > 6 ? 4 : height > 2 ? 3 : 2;
    g.fillStyle(COLOR.night);
    g.fillRect(cx - r, cy - r - 1, 2 * r + 1, 2 * r + 3);
    g.fillRect(cx - r - 1, cy - r, 2 * r + 3, 2 * r + 1);
    g.fillStyle(0xffffff);
    g.fillRect(cx - r + 1, cy - r, 2 * r - 1, 2 * r + 1);
    g.fillRect(cx - r, cy - r + 1, 2 * r + 1, 2 * r - 1);
    g.fillStyle(COLOR.night).fillRect(cx, cy, r > 2 ? 2 : 1, r > 2 ? 2 : 1);
  }

  #drawFrame(g: Phaser.GameObjects.Graphics): void {
    const top = Math.round(screenY(GOAL_LINE, BAR_Z));
    const bottom = Math.round(screenY(GOAL_LINE));
    const left = Math.round(screenX(POST_Y));
    const right = Math.round(screenX(-POST_Y));
    g.fillStyle(COLOR.night);
    g.fillRect(left - 2, top - 2, right - left + 5, 4);
    g.fillRect(left - 2, top, 4, bottom - top + 1);
    g.fillRect(right - 1, top, 4, bottom - top + 1);
    g.fillStyle(0xffffff);
    g.fillRect(left - 1, top - 1, right - left + 3, 2);
    g.fillRect(left - 1, top, 2, bottom - top + 1);
    g.fillRect(right, top, 2, bottom - top + 1);
  }

  #drawNet(g: Phaser.GameObjects.Graphics, face: NetFace): void {
    const { columns, rows, offset } = this.#net.sheets[face];
    // The back edge of the roof moves with the loose top of the back net.
    const back = this.#net.sheets.back;
    const pull = (column: number): number =>
      (back.offset[(back.rows - 1) * back.columns + column] ?? 0) * NET_EXAGGERATION;
    const place = (column: number, row: number): Phaser.Math.Vector2 => {
      const u = column / (columns - 1);
      const v = row / (rows - 1);
      const push = (offset[row * columns + column] ?? 0) * NET_EXAGGERATION;
      const across = (2 * u - 1) * POST_Y;
      const x = GOAL_LINE + GOAL_DEPTH * (face === 'back' ? 1 : face === 'roof' ? v : u);
      switch (face) {
        case 'back':
          return new Phaser.Math.Vector2(screenX(across), screenY(x + push, v * BAR_Z));
        case 'roof':
          return new Phaser.Math.Vector2(
            screenX(across),
            screenY(x + pull(column) * v, BAR_Z + push),
          );
        case 'left':
          return new Phaser.Math.Vector2(screenX(POST_Y + push), screenY(x, v * BAR_Z));
        case 'right':
          return new Phaser.Math.Vector2(screenX(-POST_Y - push), screenY(x, v * BAR_Z));
      }
    };
    g.lineStyle(1, COLOR.net, face === 'back' ? 0.8 : 0.5);
    // Roof threads run only backwards, so the back net stays visible through them.
    const lengthwise = face === 'roof';
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column += lengthwise ? 2 : 1) {
        const from = place(column, row);
        for (const to of [
          column + 1 < columns && !lengthwise ? place(column + 1, row) : null,
          row + 1 < rows ? place(column, row + 1) : null,
        ]) {
          if (to) g.lineBetween(from.x, from.y, to.x, to.y);
        }
      }
    }
  }

  /** Height against distance along the pitch, so that the arc can be judged. */
  #drawSideView(ball: Point): void {
    const { width, height } = this.scale;
    const g = this.#side.clear();
    const top = height - SIDE_VIEW;
    const base = height - 8;
    g.fillStyle(COLOR.night).fillRect(0, top, width, SIDE_VIEW);
    g.fillStyle(COLOR.gold).fillRect(0, top, width, 1);
    const first = this.#path[0] as Point;
    const start = Math.min(first.x, ...this.#path.map(({ x }) => x)) - 1;
    const scale = (width - 16) / (GOAL_LINE + GOAL_DEPTH + 1 - start);
    const tall = Math.min(scale, (SIDE_VIEW - 16) / SIDE_VIEW_HEIGHT);
    const at = (p: Point): [number, number] => [
      Math.round(8 + (p.x - start) * scale),
      Math.round(base - p.z * tall),
    ];
    g.fillStyle(COLOR.grassLight).fillRect(0, base + 1, width, 2);
    const [goalX, barY] = at({ x: GOAL_LINE, y: 0, z: BAR_Z });
    g.fillStyle(0xffffff).fillRect(goalX, barY, 2, base - barY + 1);
    g.fillRect(goalX, barY, Math.round(GOAL_DEPTH * scale), 1);
    for (let i = 0; i < this.#path.length; i += 3) {
      const [x, y] = at(this.#path[i] as Point);
      g.fillStyle(i <= this.#steps ? COLOR.gold : COLOR.chalk).fillRect(x, y, 1, 1);
    }
    const [x, y] = at(ball);
    g.fillStyle(0xffffff).fillRect(x - 1, y - 1, 3, 3);
  }
}
