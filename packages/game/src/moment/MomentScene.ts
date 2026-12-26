import {
  BALL_RADIUS,
  FixedStepper,
  GOAL_LINE,
  Moment,
  Net,
  STEPS_PER_SECOND,
  type Command,
  type Cause,
  type Defender,
  type MomentEvent,
  type MomentSetup,
  type MomentState,
  type Outcome,
  type Phase,
} from '@pk/core';
import Phaser from 'phaser';
import { drawBall } from '../art/ball.ts';
import { createFigureTexture, FEET_ORIGIN, type KitName } from '../art/figure.ts';
import { drawFrame, drawNet } from '../art/goal.ts';
import { COLOR } from '../art/palette.ts';
import { createCrowd, createStadium, STADIUM_TOP } from '../art/stadium.ts';
import { PIXELS_PER_METRE, screenX, screenY } from '../projection.ts';
import type { GestureReader, TouchContext } from './gestures.ts';
import { vibrate } from './haptics.ts';
import type { Sound } from './sound.ts';

export interface MomentCallbacks {
  onPhase(phase: Phase, moment: Moment): void;
  onResult(outcome: Outcome, cause: Cause | null): void;
  onFeint(fooled: boolean): void;
}

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  color: number;
}

/** Everything on the grass is sorted by how near it is to the viewer. */
const ACTION = 10_000;
const OVERLAY = 30_000;
const GOAL_LINE_Y = screenY(GOAL_LINE);

type Snapshot = Pick<MomentState, 'me' | 'ball' | 'keeper' | 'defenders'>;

function snapshot({ me, ball, keeper, defenders }: MomentState): Snapshot {
  return {
    me: { ...me },
    ball: { ...ball },
    keeper: { ...keeper },
    defenders: defenders.map((d) => ({ ...d })),
  };
}

export class MomentScene extends Phaser.Scene {
  readonly #gestures: GestureReader;
  readonly #sound: Sound;
  readonly #callbacks: MomentCallbacks;
  readonly #queue: Command[] = [];
  #moment: Moment | null = null;
  #before!: Snapshot;
  #net = new Net(1);
  #stepper = new FixedStepper();
  #phase: Phase | null = null;

  #figures: Phaser.GameObjects.Image[] = [];
  #crowd!: Phaser.GameObjects.Image;
  #marks!: Phaser.GameObjects.Graphics;
  #netBehind!: Phaser.GameObjects.Graphics;
  #netFront!: Phaser.GameObjects.Graphics;
  #ball!: Phaser.GameObjects.Graphics;
  #overlay!: Phaser.GameObjects.Graphics;

  #overlayCamera!: Phaser.Cameras.Scene2D.Camera;
  #clock = 0;
  #strideOf = new Map<string, number>();
  #bits: Bit[] = [];
  #trail: { x: number; y: number; z: number }[] = [];
  /** Seconds of standstill that give weight to a hit. */
  #freeze = 0;
  #slowFor = 0;
  #shake = 0;
  /** Top left corner of the view in world pixels, before shaking. */
  #view = { x: 0, y: 0 };
  #zoom = 2;
  #opening = 0;
  #kickedAt = -1;
  #roll = 0;
  #result: Outcome | null = null;

  constructor(gestures: GestureReader, sound: Sound, callbacks: MomentCallbacks) {
    super('Moment');
    this.#gestures = gestures;
    this.#sound = sound;
    this.#callbacks = callbacks;
  }

  create(): void {
    createStadium(this).setDepth(0);
    this.#crowd = createCrowd(this).setDepth(1);
    this.#marks = this.add.graphics().setDepth(5);
    this.#netBehind = this.add.graphics().setDepth(ACTION + screenY(GOAL_LINE + 2.5));
    this.#netFront = this.add.graphics().setDepth(ACTION + GOAL_LINE_Y + 0.5);
    this.#ball = this.add.graphics();
    this.#overlay = this.add.graphics().setDepth(OVERLAY);
    // Overlays are drawn at one logical pixel, whatever the zoom of the pitch.
    const overlayCamera = this.cameras.add();
    overlayCamera.ignore(this.children.list.filter((item) => item !== this.#overlay));
    this.cameras.main.ignore(this.#overlay).setOrigin(0, 0);
    this.#overlayCamera = overlayCamera;
    for (const name of ['me', 'opponent', 'keeper'] as const) createFigureTexture(this, name);
  }

  start(setup: MomentSetup): void {
    this.#moment = new Moment(setup);
    this.#before = snapshot(this.#moment.state);
    this.#net = new Net(1);
    this.#stepper = new FixedStepper();
    this.#phase = null;
    this.#queue.length = 0;
    this.#gestures.reset();
    this.#bits = [];
    this.#trail = [];
    this.#freeze = this.#slowFor = this.#shake = 0;
    this.#kickedAt = -1;
    this.#result = null;
    this.#opening = 0;
    this.#chooseZoom();
    this.#view = this.#wantedView();
    for (const figure of this.#figures) figure.destroy();
    this.#figures = [];
    this.#crowd.setVisible(false);
    this.#announcePhase();
  }

  send(commands: readonly Command[]): void {
    this.#queue.push(...commands);
  }

  /** Meaning of a touch right now, in logical pixels. */
  touchContext(): TouchContext | null {
    if (!this.#moment) return null;
    const { me, phase } = this.#moment.state;
    const player = this.#toView(screenX(me.y), screenY(me.x) - 10);
    return {
      phase,
      setPiece: this.#moment.setPiece,
      player,
      facing: me.facing,
      pad: this.#pad(),
    };
  }

  /** World pixels to logical pixels of the picture. */
  #toView(x: number, y: number): { x: number; y: number } {
    const { scrollX, scrollY } = this.cameras.main;
    return { x: (x - scrollX) * this.#zoom, y: (y - scrollY) * this.#zoom };
  }

  /** The middle of the goal line, and the size of a metre, in logical pixels. */
  get goalInView(): { x: number; y: number; metre: number } {
    return { ...this.#toView(screenX(0), GOAL_LINE_Y), metre: PIXELS_PER_METRE * this.#zoom };
  }

  override update(_time: number, delta: number): void {
    const moment = this.#moment;
    if (!moment) return;
    let seconds = Math.min(delta / 1000, 0.1);
    this.#clock += seconds;
    if (this.#freeze > 0) {
      this.#freeze -= seconds;
      seconds = 0;
    }
    if (this.#slowFor > 0) {
      this.#slowFor -= seconds;
      seconds *= 0.35;
    }
    this.#stepper.advance(seconds, () => this.#step(moment));
    this.#announcePhase();
    this.#moveBits(seconds);
    this.#aimCamera(seconds);
    this.#draw(moment, seconds);
  }

  #step(moment: Moment): void {
    const { worldSteps } = moment.state;
    const before = snapshot(moment.state);
    moment.step(this.#queue.splice(0), (event) => this.#react(moment, event));
    if (moment.state.worldSteps !== worldSteps) {
      this.#before = before;
      this.#net.step();
      if (moment.state.strikes > 0) {
        const { x, y, z } = moment.state.ball;
        this.#trail.push({ x, y, z });
        if (this.#trail.length > 34) this.#trail.shift();
      }
    }
  }

  #announcePhase(): void {
    const moment = this.#moment;
    if (!moment || moment.state.phase === this.#phase) return;
    this.#phase = moment.state.phase;
    this.#callbacks.onPhase(this.#phase, moment);
  }

  #react(moment: Moment, event: MomentEvent): void {
    const { ball } = moment.state;
    const x = screenX(ball.y);
    const y = screenY(ball.x, ball.z);
    switch (event.type) {
      case 'whistle':
        if (moment.setPiece) this.#sound.play('whistle');
        this.#sound.tension(0.4);
        return;
      case 'touch':
        this.#sound.play('touch');
        return;
      case 'kick': {
        const strength = event.speed / 32;
        this.#sound.play('kick', strength);
        vibrate(Math.round(12 + 22 * strength));
        this.#freeze = 0.035 + 0.03 * strength;
        this.#kickedAt = this.#clock;
        this.#sound.tension(1);
        this.#burst(x, y + 2, 9, [COLOR.grassLight, COLOR.grassDark, COLOR.chalk], 34);
        return;
      }
      case 'bounce':
        if (event.speed > 1) this.#sound.play('bounce', event.speed / 8);
        return;
      case 'post':
      case 'bar':
        this.#sound.play('post', event.speed / 25);
        vibrate([18, 30, 18]);
        this.#shake = 0.22;
        this.#freeze = 0.05;
        this.#burst(x, y, 8, [COLOR.white, COLOR.gold], 60);
        return;
      case 'net':
        if (Math.abs(event.depth) > 0.02 && this.#net.movement() < 0.02) this.#sound.play('net');
        this.#net.press(event.face, ball, event.depth);
        return;
      case 'body':
        this.#sound.play('tackle', event.speed / 20);
        this.#burst(x, y, 5, [COLOR.white], 40);
        return;
      case 'save':
        this.#sound.play('save');
        vibrate(20);
        this.#burst(x, y, 7, [COLOR.white, COLOR.gold], 50);
        return;
      case 'tackle':
        this.#sound.play('tackle');
        if (event.won) vibrate(40);
        this.#burst(x, y, 8, [COLOR.grassLight, COLOR.grassDark], 40);
        return;
      case 'feint':
        this.#sound.play('feint');
        vibrate(8);
        this.#callbacks.onFeint(event.fooled);
        return;
      case 'goal':
        return;
      case 'result':
        this.#finish(event.outcome, moment.state.cause);
        return;
    }
  }

  #finish(outcome: Outcome, cause: Cause | null): void {
    this.#result = outcome;
    if (outcome === 'goal') {
      this.#sound.play('goal');
      vibrate([40, 40, 90]);
      this.#slowFor = 0.9;
      this.#shake = 0.5;
      const { width } = this.scale;
      const { scrollX, scrollY } = this.cameras.main;
      for (let i = 0; i < 70; i++) {
        this.#bits.push({
          x: scrollX + (Math.random() * width) / this.#zoom,
          y: scrollY - Math.random() * 40,
          vx: (Math.random() - 0.5) * 30,
          vy: 14 + Math.random() * 40,
          gravity: 8,
          life: 2 + Math.random() * 2,
          color: [COLOR.gold, COLOR.red, COLOR.white, COLOR.blue][i % 4] ?? COLOR.gold,
        });
      }
    } else {
      this.#sound.play('miss');
    }
    this.#callbacks.onResult(outcome, cause);
  }

  #burst(x: number, y: number, count: number, colors: readonly number[], speed: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.6);
      this.#bits.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 20,
        gravity: 160,
        life: 0.25 + Math.random() * 0.3,
        color: colors[i % colors.length] ?? COLOR.white,
      });
    }
  }

  #moveBits(seconds: number): void {
    for (const bit of this.#bits) {
      bit.life -= seconds;
      bit.vy += bit.gravity * seconds;
      bit.x += bit.vx * seconds;
      bit.y += bit.vy * seconds;
    }
    this.#bits = this.#bits.filter(({ life }) => life > 0);
  }

  /** Double size unless the ball and the goal would not fit together. */
  #chooseZoom(): void {
    const moment = this.#moment;
    if (!moment) return;
    this.#zoom = 2;
    const start = screenY(moment.state.me.x);
    const visible = this.scale.height / 2;
    if (moment.setPiece && start - (GOAL_LINE_Y - this.#above()) > visible * 0.86) this.#zoom = 1;
    this.cameras.main.setZoom(this.#zoom);
  }

  /** World pixels kept above the goal line for the stand and the score. */
  #above(): number {
    return Math.min(132, Math.max(92, this.scale.height * 0.23)) / this.#zoom + 14;
  }

  #wantedView(): { x: number; y: number } {
    const state = this.#moment?.state;
    if (!state) return this.#view;
    const width = this.scale.width / this.#zoom;
    const height = this.scale.height / this.#zoom;
    const top = Math.max(STADIUM_TOP, GOAL_LINE_Y - this.#above());
    const flying = state.strikes > 0;
    // The player stays above the thumb; the ball is followed towards the goal.
    const focus = flying ? state.ball : state.me;
    const running = state.phase === 'live' && !this.#moment?.setPiece;
    // While aiming, as much of the goal as possible has to be in the picture.
    const share = running ? (this.scale.height < 560 ? 0.66 : 0.6) : 0.84;
    // Once the whole goal fits above a running player, the view settles on it.
    const fits = screenY(focus.x) - top <= height * (running ? 0.74 : share);
    const y = fits ? top : screenY(focus.x) - height * share;
    // Sideways, the goal pulls the view more the closer it is.
    const near = Phaser.Math.Clamp(1 - (GOAL_LINE - focus.x) / 30, 0, 1);
    const x = screenX(focus.y) * (1 - 0.55 * near) - width / 2;
    return { x: Phaser.Math.Clamp(x, -290, 290 - width), y };
  }

  #aimCamera(seconds: number): void {
    const wanted = this.#wantedView();
    if (this.#phase === 'intro') {
      // Shows the goal first, then travels to the player.
      this.#opening = Math.min(1, this.#opening + seconds / 0.7);
      const t = Math.max(0, this.#opening * 1.5 - 0.5);
      const top = Math.max(STADIUM_TOP, GOAL_LINE_Y - this.#above());
      this.#view = { x: wanted.x, y: top + (wanted.y - top) * t * t * (3 - 2 * t) };
    } else {
      const pace = Math.min(1, seconds * 6);
      this.#view.x += (wanted.x - this.#view.x) * pace;
      this.#view.y += (wanted.y - this.#view.y) * pace;
    }
    let dx = 0;
    let dy = 0;
    if (this.#shake > 0) {
      this.#shake -= seconds;
      const size = Math.min(3, this.#shake * 10);
      dx = Math.round((Math.random() - 0.5) * 2 * size);
      dy = Math.round((Math.random() - 0.5) * 2 * size);
    }
    this.cameras.main.setScroll(this.#snap(this.#view.x) + dx, this.#snap(this.#view.y) + dy);
  }

  /** Nearest world position that falls on a whole logical pixel. */
  #snap(value: number): number {
    return Math.round(value * this.#zoom) / this.#zoom;
  }

  #draw(moment: Moment, seconds: number): void {
    const { state } = moment;
    const part = Math.min(1, state.worldFraction + this.#stepper.alpha * moment.timeScale);
    const mix = (from: number, to: number): number => from + (to - from) * part;
    const { me, ball, keeper, defenders } = state;
    const old = this.#before;
    const marks = this.#marks.clear();

    let used = 0;
    const figure = (
      kit: KitName,
      pose: string,
      x: number,
      y: number,
      flip: boolean,
      lift = 0,
      shift = 0,
    ): void => {
      const sx = this.#snap(screenX(y + shift));
      const sy = this.#snap(screenY(x));
      let image = this.#figures[used];
      if (!image) {
        image = this.add.image(0, 0, `figure-${kit}`).setOrigin(0.5, FEET_ORIGIN);
        this.#overlayCamera.ignore(image);
        this.#figures.push(image);
      }
      used++;
      image
        .setVisible(true)
        .setTexture(`figure-${kit}`, pose)
        .setPosition(sx, sy - Math.round(lift))
        .setFlipX(flip)
        // The player's own figure is never hidden by an opponent beside him.
        .setDepth(ACTION + sy + (kit === 'me' ? 24 : 0));
      marks.fillStyle(COLOR.night, 0.35);
      marks.fillRect(sx - 6, sy - 2, 13, 4).fillRect(sx - 5, sy - 3, 11, 6);
    };

    const meX = mix(old.me.x, me.x);
    const meY = mix(old.me.y, me.y);
    this.#drawRing(marks, meX, meY);

    // Me
    if (this.#result === 'goal') {
      figure('me', this.#clock % 0.5 < 0.25 ? 'cheer0' : 'cheer1', meX, meY, false);
    } else if (this.#kickedAt >= 0 && this.#clock - this.#kickedAt < 0.32) {
      figure('me', 'kick', meX, meY, state.aim.heading > 0.15);
    } else if (state.outcome === 'tackled') {
      figure('me', 'fall', meX, meY, false);
    } else {
      const [pose, flip] = this.#running('me', me.vx, me.vy, me.facing, seconds * moment.timeScale);
      figure('me', pose, meX, meY, flip);
    }

    defenders.forEach((defender: Defender, i) => {
      const from = old.defenders[i] ?? defender;
      const x = mix(from.x, defender.x);
      const y = mix(from.y, defender.y);
      if (defender.offBalance > 0) {
        figure('opponent', 'fall', x, y, i % 2 === 0);
        return;
      }
      const [pose, flip] = defender.inWall
        ? ['front-stand', false]
        : this.#running(`d${i}`, defender.vx, defender.vy, 0, seconds * moment.timeScale);
      figure('opponent', pose, x, y, flip, defender.z * 5);
    });

    // Keeper
    const kx = mix(old.keeper.x, keeper.x);
    const ky = mix(old.keeper.y, keeper.y);
    const lean = mix(old.keeper.leanY, keeper.leanY);
    if (keeper.mode === 'hold') figure('keeper', 'hold', kx, ky, false, 0, lean);
    else if (Math.abs(lean) > 0.35) {
      const low = keeper.mode === 'down' || (keeper.plan?.z ?? 1) < 0.9;
      figure('keeper', low ? 'dive-low' : 'dive', kx, ky, lean > 0, keeper.leanZ * 5, lean);
    } else if (Math.hypot(keeper.vx, keeper.vy) > 1.2 && keeper.mode === 'ready') {
      const [pose, flip] = this.#running('k', keeper.vx, keeper.vy, Math.PI, seconds);
      figure('keeper', pose, kx, ky, flip);
    } else figure('keeper', 'ready', kx, ky, false);
    for (const image of this.#figures.slice(used)) image.setVisible(false);

    // Net and frame
    drawNet(this.#netBehind.clear(), this.#net, 'back');
    const front = this.#netFront.clear();
    for (const face of ['left', 'right', 'roof'] as const) drawNet(front, this.#net, face);
    drawFrame(front);

    // Ball
    const point = {
      x: mix(old.ball.x, ball.x),
      y: mix(old.ball.y, ball.y),
      z: mix(old.ball.z, ball.z),
    };
    this.#ball.clear();
    if (keeper.mode !== 'hold') {
      this.#roll += Math.hypot(ball.vx, ball.vy) * seconds * moment.timeScale * 1.5;
      const speed = Math.hypot(ball.vx, ball.vy, ball.vz);
      if (state.strikes > 0 && speed > 9) {
        for (const [i, p] of this.#trail.entries()) {
          if (i % 3 !== 0) continue;
          this.#ball.fillStyle(COLOR.white, (0.35 * i) / this.#trail.length);
          const sy = Math.round(screenY(p.x, p.z - BALL_RADIUS)) - 3;
          this.#ball.fillRect(Math.round(screenX(p.y)) - 1, sy, 3, 3);
        }
      }
      drawBall(this.#ball, point, this.#roll);
      // Inside the goal it is behind the frame and the roof, but in front of the back net.
      // At the feet it is drawn over the legs, or a running player would hide it.
      const atFeet = me.hasBall ? 44 : 1;
      this.#ball.setDepth(ACTION + screenY(point.x) + (ball.inGoal !== 0 ? -0.5 : atFeet));
    }
    this.#crowd.setVisible(this.#result === 'goal' && this.#clock % 0.4 < 0.2);
    this.#drawOverlay(moment);
  }

  /** Picks the running frame from the distance covered, so that feet do not slide. */
  #running(id: string, vx: number, vy: number, facing: number, seconds: number): [string, boolean] {
    const speed = Math.hypot(vx, vy);
    const heading = speed > 0.5 ? Math.atan2(vy, vx) : facing;
    const sideways = Math.abs(Math.sin(heading)) > 0.8;
    const view = sideways ? 'side' : Math.cos(heading) >= 0 ? 'back' : 'front';
    const flip = sideways && Math.sin(heading) > 0;
    if (speed <= 0.5) return [`${view}-stand`, flip];
    const covered = (this.#strideOf.get(id) ?? 0) + speed * seconds;
    this.#strideOf.set(id, covered);
    return [`${view}${Math.floor((covered / 2.6) * 6) % 6}`, flip];
  }

  #drawRing(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    const sx = this.#snap(screenX(y));
    const sy = this.#snap(screenY(x));
    g.fillStyle(COLOR.gold);
    g.fillRect(sx - 6, sy - 6, 13, 1).fillRect(sx - 6, sy + 5, 13, 1);
    g.fillRect(sx - 9, sy - 5, 3, 1).fillRect(sx + 7, sy - 5, 3, 1);
    g.fillRect(sx - 9, sy + 4, 3, 1).fillRect(sx + 7, sy + 4, 3, 1);
    g.fillRect(sx - 10, sy - 4, 1, 8).fillRect(sx + 10, sy - 4, 1, 8);
  }

  #pad(): { x: number; y: number; radius: number } {
    const { width, height } = this.scale;
    return {
      x: Math.round(width / 2),
      y: Math.round(height * 0.72),
      radius: Math.round(Math.min(58, width * 0.21)),
    };
  }

  #drawOverlay(moment: Moment): void {
    const g = this.#overlay.clear();
    const { phase, aim } = moment.state;
    const size = this.#zoom;

    for (const bit of this.#bits) {
      g.fillStyle(bit.color, Math.min(1, bit.life * 3));
      const at = this.#toView(bit.x, bit.y);
      g.fillRect(Math.round(at.x), Math.round(at.y), 2 * size, 2 * size);
    }

    const stick = this.#gestures.stick;
    if (stick && phase === 'live') {
      const { zoom } = this.scale;
      this.#drawStick(g, {
        originX: stick.originX / zoom,
        originY: stick.originY / zoom,
        x: stick.x / zoom,
        y: stick.y / zoom,
      });
    }

    if (phase === 'aim' && aim.power > 0) {
      const color = aim.power > 0.92 ? COLOR.orange : aim.power > 0.6 ? COLOR.gold : COLOR.chalk;
      moment.preview().forEach(([x, y, z], i) => {
        if (i % 2 === 1) return;
        const at = this.#toView(screenX(y), screenY(x, z - BALL_RADIUS) - 2);
        const sx = Math.round(at.x);
        const sy = Math.round(at.y);
        g.fillStyle(COLOR.night, 0.7).fillRect(sx - 4, sy - 4, 8, 8);
        g.fillStyle(color).fillRect(sx - 2, sy - 2, 4, 4);
      });
    }
    if (phase === 'aim') this.#drawPower(g, moment);
    if (phase === 'contact') this.#drawPad(g, moment);
  }

  #drawStick(
    g: Phaser.GameObjects.Graphics,
    stick: { originX: number; originY: number; x: number; y: number },
  ): void {
    g.lineStyle(2, COLOR.chalk, 0.45).strokeCircle(stick.originX, stick.originY, 34);
    const dx = stick.x - stick.originX;
    const dy = stick.y - stick.originY;
    const away = Math.hypot(dx, dy);
    const share = away > 34 ? 34 / away : 1;
    const x = Math.round(stick.originX + dx * share);
    const y = Math.round(stick.originY + dy * share);
    g.fillStyle(COLOR.night, 0.6).fillCircle(x, y, 15);
    g.fillStyle(away > 27 ? COLOR.gold : COLOR.chalk, 0.9).fillCircle(x, y, 12);
  }

  #drawPower(g: Phaser.GameObjects.Graphics, moment: Moment): void {
    const context = this.touchContext();
    if (!context) return;
    const { power } = moment.state.aim;
    const x = Math.round(context.player.x) + 14 * this.#zoom;
    const y = Math.round(context.player.y) - 26;
    g.fillStyle(COLOR.night).fillRect(x, y, 11, 54);
    const filled = Math.round(48 * power);
    g.fillStyle(power > 0.92 ? COLOR.orange : power > 0.6 ? COLOR.gold : COLOR.chalk);
    g.fillRect(x + 3, y + 51 - filled, 5, filled);
  }

  #drawPad(g: Phaser.GameObjects.Graphics, moment: Moment): void {
    const { x, y, radius } = this.#pad();
    const left = 1 - moment.state.phaseSteps / (1.5 * STEPS_PER_SECOND);
    g.fillStyle(COLOR.night, 0.55).fillRect(0, y - radius - 22, this.scale.width, 2 * radius + 44);
    g.lineStyle(5, COLOR.night, 1).strokeCircle(x, y, radius + 7);
    g.lineStyle(3, left < 0.35 ? COLOR.red : COLOR.gold, 1);
    g.beginPath();
    g.arc(x, y, radius + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
    g.strokePath();
    g.fillStyle(COLOR.night).fillCircle(x, y, radius + 2);
    g.fillStyle(COLOR.white).fillCircle(x, y, radius);
    g.fillStyle(0xd9d6c3).fillRect(x - radius * 0.62, y + radius * 0.72, radius * 1.24, 3);
    // The pattern of a classic ball: one patch in the middle and five around it.
    const patch = (px: number, py: number, size: number, turn: number): void => {
      const points = Array.from({ length: 5 }, (_, i) => {
        const a = turn + (i * Math.PI * 2) / 5;
        return new Phaser.Math.Vector2(px + Math.cos(a) * size, py + Math.sin(a) * size);
      });
      g.fillStyle(COLOR.night).fillPoints(points, true);
    };
    patch(x, y, radius * 0.27, -Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const px = x + Math.cos(a) * radius * 0.72;
      const py = y + Math.sin(a) * radius * 0.72;
      patch(px, py, radius * 0.19, a + Math.PI);
      g.lineStyle(2, COLOR.night, 1);
      g.lineBetween(x + Math.cos(a) * radius * 0.27, y + Math.sin(a) * radius * 0.27, px, py);
    }
  }
}
