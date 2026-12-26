import {
  BALL_RADIUS,
  BAR_Z,
  copyBall,
  FixedStepper,
  GOAL_DEPTH,
  GOAL_LINE,
  Net,
  PITCH_WIDTH,
  stepBall,
  STEPS_PER_SECOND,
  SURFACES,
  type Ball,
  type BallEvent,
  type BallWorld,
  type SurfaceName,
} from '@pk/core';
import Phaser from 'phaser';
import { drawBall } from '../src/art/ball.ts';
import { drawFrame, drawNet } from '../src/art/goal.ts';
import { COLOR } from '../src/art/palette.ts';
import { PIXELS_PER_METRE, screenX, screenY } from '../src/projection.ts';
import { scenarios, SIDE_VIEW_HEIGHT, startBall, type Scenario } from './scenarios.ts';

/** Pixels of the pitch shown behind the goal line. */
const BEHIND_GOAL = 44;
const SIDE_VIEW = 74;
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
    drawNet(g, this.#net, 'back');
    if (inside) drawBall(g, ball);
    drawNet(g, this.#net, 'left');
    drawNet(g, this.#net, 'right');
    drawNet(g, this.#net, 'roof');
    drawFrame(g);
    if (!inside) drawBall(g, ball);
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
