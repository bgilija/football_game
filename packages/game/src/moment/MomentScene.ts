import {
  BALL_RADIUS,
  BAR_Z,
  CONTACT_SECONDS,
  FixedStepper,
  isSuccess,
  MEET_RADIUS,
  MEET_SECONDS,
  GOAL_DEPTH,
  GOAL_LINE,
  Moment,
  Net,
  POST_Y,
  SLIDE_STEPS,
  STEPS_PER_SECOND,
  type Command,
  type Cause,
  type Player,
  type MomentEvent,
  type MomentSetup,
  type MomentState,
  type Outcome,
  type Phase,
} from '@pk/core';
import Phaser from 'phaser';
import { drawBall } from '../art/ball.ts';
import { createFigureTexture, FEET_ORIGIN, KITS, slidePose, type KitName } from '../art/figure.ts';
import { drawFrame, drawNet } from '../art/goal.ts';
import { createPadTexture, PAD_GRID } from '../art/pad.ts';
import { drawCourse } from '../art/course.ts';
import { COLOR } from '../art/palette.ts';
import { createCrowd, createStadium, STADIUM_TOP, type Board } from '../art/stadium.ts';
import { HEIGHT_PIXELS_PER_METRE, PIXELS_PER_METRE, screenX, screenY } from '../projection.ts';
import type { GestureReader, TouchContext } from './gestures.ts';
import { vibrate } from './haptics.ts';
import { meetPath } from './meet-path.ts';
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
/** World pixels from the goal line up to the top of the net. */
const NET_TOP = GOAL_LINE_Y - screenY(GOAL_LINE + GOAL_DEPTH, BAR_Z) + 2;
/** Logical pixels taken by the score at the top. */
const HUD = 54;
const STAND_SHOWN = 46;
/**
 * Controls are measured in CSS pixels, so that they fit a thumb on every screen however large
 * the pixels of the picture are. From the bottom edge up to the middle of both controls:
 */
const CONTROLS = 86;
/** From the edges to the middle of the controls. */
const BESIDE = 76;
const STICK_RADIUS = 42;
const BUTTON_RADIUS = 40;
/** Room for a hint right above them, where no thumb covers it. The style sheet uses it too. */
const HINT = 72;
/** How far the played person may be from the middle of the picture, as a share of its width. */
const OFF_CENTRE = 0.16;

type Snapshot = Pick<MomentState, 'me' | 'ball' | 'keeper' | 'others'>;

function snapshot({ me, ball, keeper, others }: MomentState): Snapshot {
  return {
    me: { ...me },
    ball: { ...ball },
    keeper: { ...keeper },
    others: others.map((player) => ({ ...player })),
  };
}

export class MomentScene extends Phaser.Scene {
  readonly #gestures: GestureReader;
  readonly #sound: Sound;
  readonly #callbacks: MomentCallbacks;
  readonly #boards: readonly Board[];
  readonly #queue: Command[] = [];
  #moment: Moment | null = null;
  #before!: Snapshot;
  #net = new Net(1);
  /** The net hangs still and is already drawn that way. */
  #netStill = false;
  #stepper = new FixedStepper();
  #phase: Phase | null = null;

  #figures: Phaser.GameObjects.Image[] = [];
  #crowd!: Phaser.GameObjects.Image;
  #marks!: Phaser.GameObjects.Graphics;
  #netBehind!: Phaser.GameObjects.Graphics;
  #netFront!: Phaser.GameObjects.Graphics;
  #ball!: Phaser.GameObjects.Graphics;
  #ring!: Phaser.GameObjects.Graphics;
  /** The target of an exercise hangs in front of the net. */
  #target!: Phaser.GameObjects.Graphics;
  #overlay!: Phaser.GameObjects.Graphics;
  #padImage!: Phaser.GameObjects.Image;

  #overlayCamera!: Phaser.Cameras.Scene2D.Camera;
  #clock = 0;
  #strideOf = new Map<string, number>();
  #bits: Bit[] = [];
  #trail: { x: number; y: number; z: number }[] = [];
  /** He is on the ground because of a slide and not because he was knocked over. */
  #slid = false;
  /** Places where a slide tore the grass, on the pitch. */
  #skid: { x: number; y: number }[] = [];
  /** Seconds of standstill that give weight to a hit. */
  #freeze = 0;
  #slowFor = 0;
  #shake = 0;
  /** Canvas pixels per logical pixel. */
  density: 1 | 2 = 1;
  /** Middle of the view in world pixels, before shaking. */
  #view = { x: 0, y: 0 };
  #zoom = 2;
  /** Size of the picture while he plays. Behind a shot it grows a little. */
  #playZoom = 2;
  #kickedAt = -1;
  #calledAt = -10;
  #roll = 0;
  #result: Outcome | null = null;
  /** Side from which the big ball flies in. */
  #fromLeft = false;

  constructor(
    gestures: GestureReader,
    sound: Sound,
    callbacks: MomentCallbacks,
    boards: readonly Board[] = [],
  ) {
    super('Moment');
    this.#boards = boards;
    this.#gestures = gestures;
    this.#sound = sound;
    this.#callbacks = callbacks;
  }

  create(): void {
    createStadium(this, this.#boards).setDepth(0);
    this.#crowd = createCrowd(this).setDepth(1);
    this.#marks = this.add.graphics().setDepth(5);
    this.#netBehind = this.add.graphics().setDepth(ACTION + screenY(GOAL_LINE + 2.5));
    this.#netFront = this.add.graphics().setDepth(ACTION + GOAL_LINE_Y + 0.5);
    this.#ball = this.add.graphics();
    this.#ring = this.add.graphics();
    this.#target = this.add.graphics().setDepth(ACTION + GOAL_LINE_Y + 0.6);
    this.#overlay = this.add.graphics().setDepth(OVERLAY);
    createPadTexture(this, true);
    this.#padImage = this.add.image(0, 0, createPadTexture(this)).setDepth(OVERLAY + 1);
    // Overlays are drawn at one logical pixel, whatever the zoom of the pitch.
    const overlayCamera = this.cameras.add();
    overlayCamera.ignore(
      this.children.list.filter((item) => item !== this.#overlay && item !== this.#padImage),
    );
    overlayCamera.setOrigin(0, 0);
    this.cameras.main.ignore([this.#overlay, this.#padImage]).setOrigin(0, 0);
    this.#overlayCamera = overlayCamera;
    for (const name of Object.keys(KITS) as KitName[]) createFigureTexture(this, name);
  }

  start(setup: MomentSetup): void {
    this.#moment = new Moment(setup);
    this.#before = snapshot(this.#moment.state);
    this.#net = new Net(1);
    this.#netStill = false;
    this.#stepper = new FixedStepper();
    this.#phase = null;
    this.#queue.length = 0;
    this.#gestures.reset();
    this.#bits = [];
    this.#trail = [];
    this.#skid = [];
    this.#slid = false;
    this.#freeze = this.#slowFor = this.#shake = 0;
    this.#kickedAt = -1;
    this.#result = null;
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
      canStrike: this.#moment.canStrike,
      canSlide: this.#moment.canSlide,
      hasBall: this.#moment.state.owner === 0,
      defending: this.#moment.defending,
      player,
      facing: me.facing,
      pad: this.#pad(),
      stick: this.#stick(),
      action: this.#button(),
      width: this.#width,
      height: this.#height,
    };
  }

  /** The place to stand for a ball from the air, in logical pixels. */
  get spot(): { x: number; y: number } | null {
    const place = this.#moment?.meetingPlace;
    return place ? this.#toView(screenX(place.y), screenY(place.x)) : null;
  }

  /** Size of the picture in logical pixels. */
  get #width(): number {
    return this.scale.width / this.density;
  }

  get #height(): number {
    return this.scale.height / this.density;
  }

  /** CSS pixels, in which fingers are measured, per logical pixel. */
  get fingerScale(): number {
    return this.scale.zoom * this.density;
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
    const { worldSteps, phase, phaseSteps } = moment.state;
    const held = this.#gestures.contact;
    if (phase === 'contact' && held && phaseSteps >= CONTACT_SECONDS * STEPS_PER_SECOND - 2) {
      // Time is up with the finger still on the ball: strike where it is.
      this.#gestures.reset();
      this.#queue.push({ type: 'contact', ...held });
    }
    const before = snapshot(moment.state);
    const { me } = moment.state;
    if (me.sliding > 0) this.#tearGrass(me);
    else if (me.offBalance === 0) this.#slid = false;
    moment.step(this.#queue.splice(0), (event) => this.#react(moment, event));
    if (moment.state.worldSteps !== worldSteps) {
      this.#before = before;
      this.#net.step();
      if (moment.state.owner === null) {
        const { x, y, z } = moment.state.ball;
        this.#trail.push({ x, y, z });
        if (this.#trail.length > 34) this.#trail.shift();
      }
    }
  }

  /** Grass flies up behind the boots and leaves a track. */
  #tearGrass(me: Player): void {
    this.#slid = true;
    const boots = { x: me.x + Math.cos(me.facing) * 0.6, y: me.y + Math.sin(me.facing) * 0.6 };
    const last = this.#skid.at(-1);
    if (last && Math.hypot(boots.x - last.x, boots.y - last.y) < 0.28) return;
    this.#skid.push(boots);
    if (this.#skid.length > 120) this.#skid.shift();
    const [x, y] = [screenX(boots.y), screenY(boots.x)];
    this.#burst(x, y, 3, [COLOR.grassLight, COLOR.grassDark, COLOR.grassTorn], 45);
  }

  #announcePhase(): void {
    const moment = this.#moment;
    if (!moment || moment.state.phase === this.#phase) return;
    this.#phase = moment.state.phase;
    if (this.#phase === 'meet') {
      this.#fromLeft = moment.state.ball.vy < 0;
      this.#sound.play('feint');
      this.#sound.tension(1);
    }
    this.#callbacks.onPhase(this.#phase, moment);
  }

  #react(moment: Moment, event: MomentEvent): void {
    const { ball } = moment.state;
    const x = screenX(ball.y);
    const y = screenY(ball.x, ball.z);
    switch (event.type) {
      case 'whistle':
        if (moment.setPiece) this.#sound.play('whistle');
        this.#sound.tension(0.15);
        return;
      case 'touch':
        this.#sound.play('touch');
        return;
      case 'control':
        this.#sound.play('touch');
        return;
      case 'slide':
        this.#sound.play('tackle', 0.5);
        vibrate(10);
        this.#burst(x, y, 8, [COLOR.grassLight, COLOR.grassDark], 40);
        return;
      case 'call':
        this.#calledAt = this.#clock;
        this.#sound.play('call');
        return;
      case 'kick': {
        const strength = event.speed / 32;
        this.#sound.play('kick', strength);
        vibrate(Math.round(12 + 22 * strength));
        this.#freeze = 0.035 + 0.03 * strength;
        if (event.by === 0) this.#kickedAt = this.#clock;
        this.#sound.tension(event.shot ? 1 : 0.5);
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
    if (outcome === 'goal' || outcome === 'assist') {
      this.#sound.play('goal');
      vibrate([40, 40, 90]);
      this.#slowFor = 0.9;
      this.#shake = 0.5;
      const width = this.#width;
      const { scrollX, scrollY } = this.cameras.main;
      for (let i = 0; i < 120; i++) {
        this.#bits.push({
          x: scrollX + (Math.random() * width) / this.#zoom,
          y: scrollY + Math.random() * (this.#height / this.#zoom) * 0.7 - 40,
          vx: (Math.random() - 0.5) * 30,
          vy: 14 + Math.random() * 40,
          gravity: 8,
          life: 2 + Math.random() * 2,
          color: [COLOR.gold, COLOR.red, COLOR.white, COLOR.blue][i % 4] ?? COLOR.gold,
        });
      }
    } else if (isSuccess(outcome)) {
      this.#sound.play('success');
      vibrate([20, 30, 20]);
    } else {
      this.#sound.play(outcome === 'conceded' ? 'against' : 'miss');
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

  /** Everybody who matters now: the played person, the ball, and the target of the script. */
  #keyPlaces(state: MomentState): { x: number; y: number }[] {
    const { me, ball, script, others } = state;
    const places: { x: number; y: number }[] = [me, ball];
    const objective = this.#moment?.info.objective;
    const spot = this.#moment?.meetingPlace;
    if (spot) places.push(spot);
    if (script && script.to > 0) places.push(others[script.to - 1] ?? ball);
    if (objective === 'feed') places.push(...others.filter(({ side }) => side === me.side));
    if (state.course) places.push(...state.course.marks.slice(0, 2));
    return places;
  }

  /** Logical pixels from the top within which the action must stay, clear of the thumbs. */
  get #floor(): number {
    // At set pieces only the hint is at the bottom.
    if (this.#moment?.setPiece) return this.#height - (HINT + 38) / this.fingerScale;
    return this.#height - (CONTROLS + STICK_RADIUS + HINT) / this.fingerScale;
  }

  /** The largest whole-pixel size at which the start and the goal fit into the picture. */
  #chooseZoom(): void {
    const moment = this.#moment;
    if (!moment) return;
    const places = this.#keyPlaces(moment.state);
    const { me } = moment.state;
    const ys = places.map(({ y }) => y);
    const wide = (Math.max(...ys) - Math.min(...ys)) * PIXELS_PER_METRE + 26;
    // He stays near the middle, so somebody far to one side needs more width.
    const aside = Math.max(...ys.map((y) => Math.abs(y - me.y))) * PIXELS_PER_METRE + 13;
    const lowest = Math.max(...places.map(({ x }) => screenY(x)));
    const choices = this.density === 2 ? [2, 1.5, 1] : [2, 1];
    this.#playZoom =
      choices.find((zoom) => {
        const tall = lowest - (GOAL_LINE_Y - NET_TOP - HUD / zoom);
        const width = this.#width / zoom;
        const fits = moment.setPiece || aside <= width * (0.5 + OFF_CENTRE);
        return wide <= width && fits && tall <= this.#floor / zoom;
      }) ?? 1;
    this.#zoom = this.#playZoom;
    this.#overlayCamera.setZoom(this.density);
  }

  /** A shot is on its way or has just ended, so the ball matters more than the player. */
  get #followsBall(): boolean {
    const state = this.#moment?.state;
    if (!state?.shot || state.owner !== null || state.phase === 'live') return false;
    return state.lastKicker === 0 || state.phase === 'over';
  }

  /** Zooms in half a step behind a shot. Coarse screens have no steps in between. */
  get #wantedZoom(): number {
    return this.#playZoom + (this.#followsBall && this.density === 2 ? 0.5 : 0);
  }

  /** Middle of the view that shows best what matters now. */
  #wantedView(): { x: number; y: number } {
    const state = this.#moment?.state;
    if (!state) return this.#view;
    const zoom = this.#wantedZoom;
    const width = this.#width / zoom;
    const height = this.#height / zoom;
    const centre = (middle: number, top: number): { x: number; y: number } => ({
      x: Phaser.Math.Clamp(middle, -300 + width / 2, 300 - width / 2),
      y: Math.max(STADIUM_TOP, top) + height / 2,
    });
    // The goal is whole and below the score. With room to spare, more of the stand shows.
    const tight = GOAL_LINE_Y - NET_TOP - HUD / zoom;
    if (this.#followsBall) {
      const { x, y, z } = state.ball;
      // The goal stays in the picture from the first moment.
      return centre(screenX(y) * 0.8, Math.min(tight, screenY(x, z * 0.5) - height * 0.42));
    }
    // After a rebound the played person runs again, so the view belongs to him.
    const flying = state.owner === null && state.strikes > 0 && state.phase !== 'live';
    const focus = flying ? state.ball : state.me;
    const player = screenY(state.me.x);
    // On tall phones the action moves down from the top edge, towards the thumb.
    const room = Math.max(STAND_SHOWN / zoom, height * 0.5 - (player - tight));
    const roomy = Math.max(STADIUM_TOP, tight - room);
    // The big ball needs the lower part of the picture, so the player moves up for it. For a pass
    // he may go higher, because then the goal matters less than he does.
    const contact = state.phase === 'contact';
    const above = player - height * (this.#moment?.info.objective === 'score' ? 0.62 : 0.55);
    const high = contact ? Math.max(roomy, above) : roomy;
    const top = contact ? Math.max(tight, above) : tight;
    // Neither he nor the ball may get under the thumbs, even if that cuts off the goal. A ball
    // far behind him counts only as long as he stays in the middle part of the picture.
    const floor = this.#floor / zoom;
    const ball = Math.min(screenY(state.ball.x) - floor, player - height * 0.38);
    const y = Math.max(player - floor, flying ? -Infinity : ball, Math.min(high, top));
    // Sideways, the goal pulls the view more the closer it is.
    const near = Phaser.Math.Clamp(1 - (GOAL_LINE - focus.x) / 30, 0, 1);
    let middle = screenX(focus.y) * (1 - 0.55 * near);
    if (!flying) {
      // Room for everybody who matters, but never without the played person.
      const xs = this.#keyPlaces(state).map((place) => screenX(place.y));
      const low = Math.min(...xs);
      const high = Math.max(...xs);
      if (high - low > width * 0.35) middle = (low + high) / 2;
      const mine = screenX(state.me.y);
      // Where even the smallest size cannot show the receivers of a pass, they matter more.
      const wide = zoom === 1 && this.#moment?.info.objective === 'feed';
      const share = wide ? 0.32 : OFF_CENTRE;
      const aside = this.#moment?.setPiece ? width / 2 - 24 : width * share;
      middle = Phaser.Math.Clamp(middle, mine - aside, mine + aside);
    }
    return centre(middle, y);
  }

  #aimCamera(seconds: number): void {
    const wanted = this.#wantedView();
    const pace = Math.min(1, seconds * (this.#followsBall ? 9 : 6));
    const missing = this.#wantedZoom - this.#zoom;
    this.#zoom = Math.abs(missing) < 0.01 ? this.#wantedZoom : this.#zoom + missing * pace;
    this.cameras.main.setZoom(this.#zoom * this.density);
    this.#view.x += (wanted.x - this.#view.x) * pace;
    this.#view.y += (wanted.y - this.#view.y) * pace;
    let dx = 0;
    let dy = 0;
    if (this.#shake > 0) {
      this.#shake -= seconds;
      const size = Math.min(3, this.#shake * 10);
      dx = Math.round((Math.random() - 0.5) * 2 * size);
      dy = Math.round((Math.random() - 0.5) * 2 * size);
    }
    const left = this.#view.x - this.#width / this.#zoom / 2;
    const top = Math.max(STADIUM_TOP, this.#view.y - this.#height / this.#zoom / 2);
    this.cameras.main.setScroll(this.#snap(left) + dx, this.#snap(top) + dy);
  }

  /** Nearest world position that falls on a whole logical pixel. */
  #snap(value: number): number {
    const size = this.#zoom * this.density;
    return Math.round(value * size) / size;
  }

  #draw(moment: Moment, seconds: number): void {
    const { state } = moment;
    const part = Math.min(1, state.worldFraction + this.#stepper.alpha * moment.timeScale);
    const mix = (from: number, to: number): number => from + (to - from) * part;
    const { me, ball, keeper, others } = state;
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
    // Torn grass stays until the end of the moment.
    marks.fillStyle(COLOR.grassTorn, 0.75);
    for (const { x, y } of this.#skid) {
      marks.fillRect(Math.round(screenX(y)) - 2, Math.round(screenY(x)) - 2, 4, 3);
    }
    this.#drawOffside(marks, moment);
    this.#drawLanding(marks, moment);
    drawCourse(marks, this.#target.clear(), state.course, this.#clock);
    this.#drawRing(this.#ring.clear(), meX, meY);
    // Above an opponent who stands beside him, below his own feet.
    this.#ring.setDepth(ACTION + screenY(meX) + 23);

    // Me
    if (this.#result !== null && isSuccess(this.#result)) {
      figure('me', this.#clock % 0.5 < 0.25 ? 'cheer0' : 'cheer1', meX, meY, false);
    } else if (this.#slid) {
      // Down over one knee, feet first along the grass, and up again over the knee.
      const goingDown = me.sliding > SLIDE_STEPS * 0.88;
      const gettingUp = me.sliding === 0 && me.offBalance < 0.3 * STEPS_PER_SECOND;
      const stage = goingDown || gettingUp ? 'kneel' : 'slide';
      const [pose, flip] = slidePose(me.facing, stage);
      figure('me', pose, meX, meY, flip);
    } else if (me.offBalance > 0) {
      figure('me', 'fall', meX, meY, Math.sin(me.facing) < 0);
    } else if (this.#kickedAt >= 0 && this.#clock - this.#kickedAt < 0.32) {
      figure('me', 'kick', meX, meY, state.aim.heading > 0.15);
    } else if (state.outcome === 'tackled') {
      figure('me', 'fall', meX, meY, false);
    } else if (this.#result !== null) {
      figure('me', 'sad', meX, meY, false);
    } else {
      const [pose, flip] = this.#running('me', me.vx, me.vy, me.facing, seconds * moment.timeScale);
      figure('me', pose, meX, meY, flip);
    }

    const passTo = this.#passTo(moment);
    others.forEach((player: Player, i) => {
      const from = old.others[i] ?? player;
      const x = mix(from.x, player.x);
      const y = mix(from.y, player.y);
      const kit =
        `${player.side === me.side ? 'mate' : 'opponent'}${(i % 4) as 0 | 1 | 2 | 3}` as const;
      if (player.id === passTo) this.#drawPassTarget(marks, x, y);
      if (player.offBalance > 0) {
        figure(kit, 'fall', x, y, i % 2 === 0);
        return;
      }
      const [pose, flip] = player.inWall
        ? ['front-stand', false]
        : this.#running(`p${i}`, player.vx, player.vy, player.facing, seconds * moment.timeScale);
      figure(kit, pose, x, y, flip, player.z * HEIGHT_PIXELS_PER_METRE);
    });

    // Keeper
    const kx = mix(old.keeper.x, keeper.x);
    const ky = mix(old.keeper.y, keeper.y);
    const lean = mix(old.keeper.leanY, keeper.leanY);
    if (state.course) {
      // Nobody guards the goal in an exercise.
    } else if (keeper.mode === 'hold') figure('keeper', 'hold', kx, ky, false, 0, lean);
    else if (Math.abs(lean) > 0.35) {
      const low = keeper.mode === 'down' || (keeper.plan?.z ?? 1) < 0.9;
      figure('keeper', low ? 'dive-low' : 'dive', kx, ky, lean > 0, keeper.leanZ * 8, lean);
    } else if (Math.hypot(keeper.vx, keeper.vy) > 1.2 && keeper.mode === 'ready') {
      const [pose, flip] = this.#running('k', keeper.vx, keeper.vy, Math.PI, seconds);
      figure('keeper', pose, kx, ky, flip);
    } else figure('keeper', 'ready', kx, ky, false);
    for (const image of this.#figures.slice(used)) image.setVisible(false);

    // Net and frame
    // A still net is drawn once: its many threads are the most expensive thing on the pitch.
    const moving = this.#net.movement() > 0.004;
    if (moving || !this.#netStill) {
      drawNet(this.#netBehind.clear(), this.#net, 'back');
      const front = this.#netFront.clear();
      for (const face of ['left', 'right', 'roof'] as const) drawNet(front, this.#net, face);
      drawFrame(front);
      this.#netStill = !moving;
    }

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
      if (state.owner === null && speed > 9) {
        for (const [i, p] of this.#trail.entries()) {
          if (i % 3 !== 0) continue;
          this.#ball.fillStyle(COLOR.white, (0.35 * i) / this.#trail.length);
          const sy = Math.round(screenY(p.x, p.z - BALL_RADIUS)) - 3;
          this.#ball.fillRect(Math.round(screenX(p.y)) - 1, sy, 3, 3);
        }
      }
      // In the net it is drawn a little further in, or a post would hide the best moment.
      const inside = POST_Y - 0.55;
      const y = ball.inGoal !== 0 ? Phaser.Math.Clamp(point.y, -inside, inside) : point.y;
      // At the feet it lies by the boots, a little nearer to the viewer than its true place.
      const near = state.owner !== null && ball.grounded ? 0.4 : 0;
      drawBall(this.#ball, { ...point, x: point.x - near, y }, this.#roll);
      // Inside the goal it is behind the frame and the roof, but in front of the back net.
      // At the feet it is drawn over the legs, or a running player would hide it.
      const atFeet = state.owner !== null ? 44 : 1;
      this.#ball.setDepth(ACTION + screenY(point.x) + (ball.inGoal !== 0 ? -0.5 : atFeet));
    }
    this.#crowd.setVisible(
      (this.#result === 'goal' || this.#result === 'assist') && this.#clock % 0.4 < 0.2,
    );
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

  /** Dashed line that an attacker must not cross before the pass. */
  #drawOffside(g: Phaser.GameObjects.Graphics, moment: Moment): void {
    const line = moment.offsideX;
    if (line === null || moment.state.phase === 'over' || moment.state.owner === 0) return;
    const beyond = moment.state.me.x > line;
    const y = this.#snap(screenY(line));
    g.fillStyle(beyond ? COLOR.orange : COLOR.gold, 0.85);
    for (let x = -272; x < 272; x += 9) g.fillRect(x, y, 5, 1);
  }

  /**
   * Yellow cross where a flying ball comes down. For a ball that the played person has to
   * meet, a circle around it shows how near he has to be.
   */
  #drawLanding(g: Phaser.GameObjects.Graphics, moment: Moment): void {
    const { landing, phase, worldSteps } = moment.state;
    if (phase === 'over' || phase === 'meet') return;
    const place = moment.meetingPlace;
    const at = place ?? landing;
    if (!at || (!place && landing && landing.at < worldSteps)) return;
    const x = Math.round(screenX(at.y));
    const y = Math.round(screenY(at.x));
    if (place) {
      const inside = Math.hypot(moment.state.me.x - at.x, moment.state.me.y - at.y) < MEET_RADIUS;
      const radius = MEET_RADIUS * PIXELS_PER_METRE;
      const blocks = 20;
      for (let i = 0; i < blocks; i++) {
        // Gaps let the circle read as a mark on the grass and not as a line of the pitch.
        if (!inside && i % 2 === 1) continue;
        const angle = (i / blocks) * Math.PI * 2 + (inside ? 0 : this.#clock * 0.8);
        const bx = Math.round(x + Math.cos(angle) * radius);
        const by = Math.round(y + Math.sin(angle) * radius);
        g.fillStyle(COLOR.night, 0.5).fillRect(bx - 1, by, 3, 3);
        g.fillStyle(inside ? COLOR.white : COLOR.gold).fillRect(bx - 1, by - 1, 3, 2);
      }
    }
    for (const [color, shift] of [
      [COLOR.night, 1],
      [COLOR.gold, 0],
    ] as const) {
      g.fillStyle(color);
      for (let i = -3; i <= 3; i++) {
        g.fillRect(x + i, y + i + shift, 2, 1).fillRect(x + i, y - i + shift, 2, 1);
      }
    }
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

  /** The teammate for whom the ball is meant: while it is aimed, and until he has it. */
  #passTo(moment: Moment): number | null {
    const { phase, aim, owner, lastKicker, intended } = moment.state;
    if (phase === 'over' || phase === 'intro') return null;
    if (phase === 'aim' || phase === 'contact') {
      if (aim.power === 0) return null;
      const { cx, cy } = (phase === 'contact' && this.#gestures.contact) || { cx: 0, cy: 0 };
      return moment.passTarget(cx, cy)?.id ?? null;
    }
    return owner === null && lastKicker === 0 ? intended : null;
  }

  /** Four white corners on the grass around him, unlike the golden ring of the played person. */
  #drawPassTarget(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    const wide = this.#clock % 0.6 < 0.3 ? 11 : 10;
    const sx = this.#snap(screenX(y));
    const sy = this.#snap(screenY(x));
    for (const [color, shift] of [
      [COLOR.night, 1],
      [COLOR.white, 0],
    ] as const) {
      g.fillStyle(color, shift ? 0.5 : 1);
      for (const side of [-1, 1]) {
        const left = side < 0 ? sx - wide : sx + wide - 4;
        const edge = side < 0 ? sx - wide : sx + wide - 1;
        g.fillRect(left, sy - 7 + shift, 5, 2).fillRect(left, sy + 6 + shift, 5, 2);
        g.fillRect(edge, sy - 7 + shift, 2, 5).fillRect(edge, sy + 3 + shift, 2, 5);
      }
    }
  }

  /** Low on the right, under a resting thumb. */
  #button(): { x: number; y: number; radius: number } {
    const { x, y } = this.#stick();
    return { x: this.#width - x, y, radius: BUTTON_RADIUS / this.fingerScale };
  }

  #stick(): { x: number; y: number; radius: number } {
    const size = this.fingerScale;
    return {
      x: Math.round(BESIDE / size),
      y: Math.round(this.#height - CONTROLS / size),
      radius: STICK_RADIUS / size,
    };
  }

  #pad(): { x: number; y: number; radius: number } {
    const width = this.#width;
    const height = this.#height;
    const state = this.#moment?.state;
    if (state?.phase === 'meet') {
      const t = Math.min(1, state.phaseSteps / (MEET_SECONDS * STEPS_PER_SECOND));
      const { x, y } = meetPath(t, this.#fromLeft);
      const radius = Math.floor(Math.min(62, width * 0.17) / (PAD_GRID / 2)) * (PAD_GRID / 2);
      return { x: Math.round(x * width), y: Math.round(y * height), radius };
    }
    return {
      x: Math.round(width / 2),
      y: Math.round(height * 0.84),
      radius:
        Math.floor(Math.min(62, width * 0.22, height * 0.115) / (PAD_GRID / 2)) * (PAD_GRID / 2),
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

    const { sling } = this.#gestures;
    if (!moment.setPiece && (phase === 'live' || phase === 'aim')) {
      this.#drawStick(g);
      this.#drawButton(g, moment);
    }
    if (phase === 'aim' && sling) this.#drawSling(g, sling, aim.power, moment.setPiece);
    if (this.#gestures.idle && phase === 'live') this.#drawFinger(g, moment);
    if (phase === 'live' || phase === 'intro') this.#drawMarker(g, moment);
    if (this.#clock - this.#calledAt < 0.7) this.#drawCall(g);
    if (moment.defending && phase !== 'over') this.#drawTarget(g, moment);
    this.#padImage.setVisible(phase === 'contact' || phase === 'meet');
    if (phase === 'aim' && aim.power > 0) {
      this.#drawPath(g, moment, 0, 0);
      this.#drawPower(g, moment);
    }
    if (phase === 'contact') {
      const { cx, cy } = this.#gestures.contact ?? { cx: 0, cy: 0 };
      g.fillStyle(COLOR.night, 0.22).fillRect(0, 0, this.#width, this.#height);
      this.#drawFocus(g);
      this.#drawPath(g, moment, cx, cy);
      this.#drawPad(g, moment);
    }
    if (phase === 'meet') {
      g.fillStyle(COLOR.night, 0.3).fillRect(0, 0, this.#width, this.#height);
      this.#drawFocus(g);
      this.#drawFlyingPad(g, moment);
    }
  }

  /** Repeats the ring of the played person in full colour above the darkened pitch. */
  #drawFocus(g: Phaser.GameObjects.Graphics): void {
    const context = this.touchContext();
    if (!context) return;
    const size = this.#zoom;
    const x = Math.round(context.player.x);
    const y = Math.round(context.player.y + 10 * size);
    const block = (dx: number, dy: number, wide: number, tall: number): void => {
      g.fillRect(x + dx * size, y + dy * size, wide * size, tall * size);
    };
    g.fillStyle(COLOR.gold);
    block(-6, 5, 13, 1);
    for (const side of [-9, 7]) block(side, 4, 3, 1);
    for (const side of [-10, 10]) block(side, -4, 1, 8);
    for (const side of [-9, 7]) block(side, -5, 3, 1);
  }

  /** The big ball on its way across the screen, with a trail that shows its direction. */
  #drawFlyingPad(g: Phaser.GameObjects.Graphics, moment: Moment): void {
    const { x, y, radius } = this.#pad();
    const now = moment.state.phaseSteps / (MEET_SECONDS * STEPS_PER_SECOND);
    for (let i = 5; i >= 1; i--) {
      if (now - i * 0.035 < 0) continue;
      const at = meetPath(now - i * 0.035, this.#fromLeft);
      const size = Math.round(radius * (0.8 - i * 0.1));
      g.fillStyle(COLOR.white, 0.22 - i * 0.03);
      g.fillCircle(Math.round(at.x * this.#width), Math.round(at.y * this.#height), size);
    }
    g.fillStyle(COLOR.night).fillCircle(x, y, radius + 3);
    this.#padImage
      .setTexture('pad-air')
      .setPosition(x, y)
      .setScale((2 * radius) / PAD_GRID)
      .setAlpha(1);
  }

  /**
   * The button on the right. With the ball it shows a ball, from which a kick is drawn back.
   * Without it, it shows a sliding leg, see-through while he is still on the ground.
   */
  #drawButton(g: Phaser.GameObjects.Graphics, moment: Moment): void {
    const { x, y, radius } = this.#button();
    const slides = moment.state.owner !== 0;
    const held = moment.state.phase === 'aim';
    const active = slides ? moment.canSlide : moment.canStrike;
    const beat = active && !held && this.#clock % 1 < 0.5 ? 1 : 0;
    const strength = active || held ? 1 : 0.35;
    const ring = active || held ? (slides ? COLOR.orange : COLOR.gold) : COLOR.chalk;
    this.#disc(g, COLOR.night, 0.5 * strength, x, y, radius);
    this.#hoop(g, ring, held ? 0.4 : strength, x, y, radius - 1 + beat);
    if (held) return;
    // The pictures are drawn for a radius of 36.
    const size = radius / 36;
    const block = (dx: number, dy: number, wide: number, tall: number): void => {
      const left = Math.round(dx * size);
      const top = Math.round(dy * size);
      const right = Math.round((dx + wide) * size);
      const bottom = Math.max(top + 1, Math.round((dy + tall) * size));
      g.fillRect(x + left, y + top, right - left, bottom - top);
    };
    if (slides) {
      // A stretched leg with a boot, and blades of grass behind it.
      g.fillStyle(COLOR.white, strength);
      for (let i = 0; i < 8; i++) block(-18 + i * 3, -12 + i * 2, 7, 6);
      g.fillStyle(ring, strength);
      block(6, 2, 15, 7);
      block(15, -4, 6, 6);
      g.fillStyle(COLOR.chalk, strength * 0.7);
      block(-22, 4, 10, 2);
      block(-16, 10, 14, 2);
      block(-6, 16, 22, 2);
      return;
    }
    this.#disc(g, COLOR.night, strength, x, y, 19 * size);
    this.#disc(g, COLOR.white, strength, x, y, 16 * size);
    g.fillStyle(COLOR.night, strength);
    block(-5, -5, 10, 10);
    for (const [dx, dy] of [
      [0, -14],
      [13, -4],
      [8, 11],
      [-8, 11],
      [-13, -4],
    ] as const) {
      block(dx - 2, dy - 2, 5, 5);
    }
  }

  /** The band between the place where the pull began and the finger. */
  #drawSling(
    g: Phaser.GameObjects.Graphics,
    sling: { originX: number; originY: number; x: number; y: number },
    power: number,
    anywhere: boolean,
  ): void {
    const zoom = this.fingerScale;
    // In open play the band belongs to the button, wherever exactly the thumb came down.
    const from = anywhere
      ? { x: sling.originX / zoom, y: sling.originY / zoom }
      : { x: this.#button().x, y: this.#button().y };
    const to = {
      x: from.x + (sling.x - sling.originX) / zoom,
      y: from.y + (sling.y - sling.originY) / zoom,
    };
    const color = power > 0.92 ? COLOR.orange : power > 0.6 ? COLOR.gold : COLOR.chalk;
    this.#band(g, COLOR.night, 0.6, from, to, 8);
    this.#band(g, color, 1, from, to, 4);
    this.#disc(g, COLOR.night, 0.8, from.x, from.y, 8);
    this.#disc(g, COLOR.chalk, 1, from.x, from.y, 5);
    this.#disc(g, COLOR.night, 0.8, to.x, to.y, 15);
    this.#disc(g, color, 1, to.x, to.y, 12);
  }

  /** The start of the flight: dots in the air, their shadows, and stems between them. */
  #drawPath(g: Phaser.GameObjects.Graphics, moment: Moment, cx: number, cy: number): void {
    const { power } = moment.state.aim;
    const color = power > 0.92 ? COLOR.orange : power > 0.6 ? COLOR.gold : COLOR.chalk;
    const points = moment
      .preview(cx, cy)
      .filter((_, i) => i % 2 === 0 && i > 0)
      .filter((point) => !this.#behindWall(moment, point));
    for (const [x, y] of points) {
      const at = this.#toView(screenX(y), screenY(x));
      g.fillStyle(COLOR.night, 0.6).fillRect(Math.round(at.x) - 4, Math.round(at.y) - 1, 8, 4);
    }
    for (const [x, y, z] of points) {
      const height = z - BALL_RADIUS;
      const ground = this.#toView(screenX(y), screenY(x));
      const air = this.#toView(screenX(y), screenY(x, height) - 2);
      const sx = Math.round(air.x);
      const sy = Math.round(air.y);
      if (height > 0.08) {
        g.fillStyle(COLOR.white, 0.45).fillRect(sx - 1, sy, 2, Math.round(ground.y) - sy);
      }
      const half = height > 2 ? 4 : height > 1 ? 3 : 2;
      g.fillStyle(COLOR.night).fillRect(sx - half - 2, sy - half - 2, 2 * half + 4, 2 * half + 4);
      g.fillStyle(color).fillRect(sx - half, sy - half, 2 * half, 2 * half);
    }
  }

  /** Whether men of the wall stand in front of this place, seen from the camera. */
  #behindWall(moment: Moment, [x, y, z]: readonly [number, number, number]): boolean {
    return moment.state.others.some((man) => {
      if (!man.inWall || x <= man.x) return false;
      const feet = screenY(man.x);
      const dot = screenY(x, z);
      return Math.abs(screenX(y) - screenX(man.y)) < 6 && dot > feet - 25 && dot < feet;
    });
  }

  /** Arrow above the played person, because teammates wear the same shirt. */
  #drawMarker(g: Phaser.GameObjects.Graphics, moment: Moment): void {
    if (!moment.state.others.some(({ side }) => side === moment.state.me.side)) return;
    const context = this.touchContext();
    if (!context) return;
    const x = Math.round(context.player.x);
    const bob = this.#clock % 0.8 < 0.4 ? 0 : 1;
    const y = Math.round(context.player.y - 21 * this.#zoom) - 4 - bob;
    g.fillStyle(COLOR.night);
    for (let i = 0; i < 6; i++) g.fillRect(x - 6 + i, y + i, 13 - 2 * i, 2);
    g.fillStyle(COLOR.gold);
    for (let i = 0; i < 4; i++) g.fillRect(x - 4 + i, y + 1 + i, 9 - 2 * i, 1);
  }

  /** Marks the opponent who is about to get the ball, or who has it. */
  #drawTarget(g: Phaser.GameObjects.Graphics, moment: Moment): void {
    const { script, others, intended, owner } = moment.state;
    const id = script?.action === 'pass' ? script.to : (intended ?? owner);
    const target = id === null || id === 0 ? null : others[id - 1];
    if (!target || target.side === moment.state.me.side) return;
    const at = this.#toView(screenX(target.y), screenY(target.x) - 32);
    const x = Math.round(at.x);
    const y = Math.round(at.y);
    g.fillStyle(COLOR.night).fillRect(x - 3, y - 12, 7, 12);
    g.fillStyle(COLOR.orange)
      .fillRect(x - 1, y - 10, 3, 5)
      .fillRect(x - 1, y - 4, 3, 2);
  }

  /** The raised arm of somebody who wants the ball, as three short rays. */
  #drawCall(g: Phaser.GameObjects.Graphics): void {
    const context = this.touchContext();
    if (!context) return;
    const x = Math.round(context.player.x) + 9 * this.#zoom;
    const y = Math.round(context.player.y - 16 * this.#zoom);
    g.fillStyle(COLOR.white);
    g.fillRect(x, y, 6, 2)
      .fillRect(x - 2, y - 8, 2, 6)
      .fillRect(x + 2, y - 5, 4, 2);
  }

  /** A moving fingertip shows the next gesture while nobody touches the screen. */
  #drawFinger(g: Phaser.GameObjects.Graphics, moment: Moment): void {
    const context = this.touchContext();
    if (!context) return;
    const t = (this.#clock % 1.5) / 1.5;
    const slide = Math.min(1, Math.max(0, (t - 0.2) / 0.5));
    const eased = slide * slide * (3 - 2 * slide);
    const width = this.#width;
    const height = this.#height;
    // Pull back from the player at set pieces and near the goal, otherwise push the stick.
    const { objective } = moment.info;
    const passes = objective === 'feed' || ['oneTwo', 'gates'].includes(moment.setup.kind);
    const near = GOAL_LINE - moment.state.me.x < 17 && objective !== 'advance';
    const shoot = moment.canStrike && (moment.setPiece || passes || near);
    let from: { x: number; y: number } = context.stick;
    let to = { x: from.x, y: from.y - 40 };
    if (moment.setPiece) {
      // Anywhere on the screen, away from the target. The player himself may be at the edge.
      const { kind } = moment.setup;
      const atGoal = moment.info.objective === 'score' || kind === 'targets';
      const goal = atGoal ? GOAL_LINE : GOAL_LINE - 8;
      const target = this.#toView(screenX(0), screenY(goal));
      const dx = context.player.x - target.x;
      const dy = context.player.y - target.y;
      const size = Math.max(1, Math.hypot(dx, dy));
      const middle = { x: width / 2, y: height * 0.66 };
      const reach = { x: (dx / size) * 45, y: (dy / size) * 45 };
      from = { x: middle.x - reach.x, y: middle.y - reach.y };
      to = { x: middle.x + reach.x, y: middle.y + reach.y };
    } else if (shoot) {
      from = context.action;
      to = { x: from.x, y: from.y + 74 };
    } else if (moment.meetingPlace) {
      // Push the stick towards the circle.
      const spot = this.spot ?? to;
      const dx = spot.x - context.player.x;
      const dy = spot.y - context.player.y;
      const size = Math.hypot(dx, dy);
      if (size < 8) return;
      to = { x: from.x + (dx / size) * 40, y: from.y + (dy / size) * 40 };
    }
    const x = Math.round(from.x + (to.x - from.x) * eased);
    const y = Math.round(from.y + (to.y - from.y) * eased);
    const fade = t > 0.85 ? (1 - t) / 0.15 : 1;
    this.#band(g, COLOR.chalk, 0.55 * fade, from, { x, y }, 4);
    this.#disc(g, COLOR.night, 0.8 * fade, x, y, 14);
    this.#disc(g, COLOR.chalk, fade, x, y, 11);
    this.#disc(g, COLOR.gold, fade, x, y, 6);
  }

  /** A filled circle of coarse blocks, in the same pixel world as the players. */
  #disc(
    g: Phaser.GameObjects.Graphics,
    color: number,
    alpha: number,
    x: number,
    y: number,
    radius: number,
  ): void {
    g.fillStyle(color, alpha);
    const block = 2;
    for (let dy = -radius; dy < radius; dy += block) {
      const half = Math.sqrt(Math.max(0, radius * radius - (dy + block / 2) ** 2));
      const wide = Math.round(half / block) * block;
      if (wide > 0) g.fillRect(Math.round(x) - wide, Math.round(y + dy), 2 * wide, block);
    }
  }

  /** A straight band of blocks. */
  #band(
    g: Phaser.GameObjects.Graphics,
    color: number,
    alpha: number,
    from: { readonly x: number; readonly y: number },
    to: { readonly x: number; readonly y: number },
    wide: number,
  ): void {
    g.fillStyle(color, alpha);
    const away = Math.hypot(to.x - from.x, to.y - from.y);
    const count = Math.max(1, Math.ceil(away / wide));
    for (let i = 0; i <= count; i++) {
      const x = from.x + ((to.x - from.x) * i) / count;
      const y = from.y + ((to.y - from.y) * i) / count;
      g.fillRect(Math.round(x / 2) * 2 - wide / 2, Math.round(y / 2) * 2 - wide / 2, wide, wide);
    }
  }

  /** The edge of such a circle. */
  #hoop(
    g: Phaser.GameObjects.Graphics,
    color: number,
    alpha: number,
    x: number,
    y: number,
    radius: number,
  ): void {
    g.fillStyle(color, alpha);
    const count = Math.ceil(radius * 3.4);
    const seen = new Set<string>();
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const bx = Math.round((Math.cos(angle) * radius) / 2) * 2;
      const by = Math.round((Math.sin(angle) * radius) / 2) * 2;
      if (seen.has(`${bx} ${by}`)) continue;
      seen.add(`${bx} ${by}`);
      g.fillRect(Math.round(x) + bx - 1, Math.round(y) + by - 1, 2, 2);
    }
  }

  /** The stick is always in its place, so that the thumb finds it without looking. */
  #drawStick(g: Phaser.GameObjects.Graphics): void {
    const base = this.#stick();
    const stick = this.#gestures.stick;
    const zoom = this.fingerScale;
    const dx = stick ? stick.x / zoom - base.x : 0;
    const dy = stick ? stick.y / zoom - base.y : 0;
    const away = Math.hypot(dx, dy);
    // The knob stays inside the ring, where it cannot cover the hint above.
    const reach = base.radius * 0.7;
    const share = away > reach ? reach / away : 1;
    const x = Math.round(base.x + dx * share);
    const y = Math.round(base.y + dy * share);
    this.#disc(g, COLOR.night, 0.3, base.x, base.y, base.radius);
    this.#hoop(g, COLOR.chalk, stick ? 0.8 : 0.5, base.x, base.y, base.radius);
    this.#disc(g, COLOR.night, 0.6, x, y, base.radius * 0.42 + 3);
    const fast = away > base.radius * 0.8;
    this.#disc(g, fast ? COLOR.gold : COLOR.chalk, stick ? 0.95 : 0.6, x, y, base.radius * 0.42);
  }

  #drawPower(g: Phaser.GameObjects.Graphics, moment: Moment): void {
    const context = this.touchContext();
    if (!context) return;
    const { power } = moment.state.aim;
    const beside = 14 * this.#zoom;
    const fits = context.player.x + beside + 16 < this.#width;
    const x = Math.round(context.player.x + (fits ? beside : -beside - 13));
    const y = Math.round(context.player.y) - 26;
    g.fillStyle(COLOR.night).fillRect(x, y, 13, 58);
    // Zones: placed, firm, full.
    for (const [low, high, color] of [
      [0, 0.6, COLOR.chalk],
      [0.6, 0.92, COLOR.gold],
      [0.92, 1, COLOR.orange],
    ] as const) {
      const top = Math.round(y + 54 - 50 * high);
      const tall = Math.round(50 * (high - low));
      g.fillStyle(color, 0.25).fillRect(x + 3, top, 7, tall);
      const part = Phaser.Math.Clamp((power - low) / (high - low), 0, 1);
      const filled = Math.round(tall * part);
      g.fillStyle(color).fillRect(x + 3, top + tall - filled, 7, filled);
    }
  }

  #drawPad(g: Phaser.GameObjects.Graphics, moment: Moment): void {
    const { x, y, radius } = this.#pad();
    const left = 1 - moment.state.phaseSteps / (CONTACT_SECONDS * STEPS_PER_SECOND);
    // Time left, as a square ring of blocks around the ball.
    const blocks = 28;
    for (let i = 0; i < blocks; i++) {
      const angle = -Math.PI / 2 - (i / blocks) * Math.PI * 2;
      const bx = Math.round(x + Math.cos(angle) * (radius + 11)) - 3;
      const by = Math.round(y + Math.sin(angle) * (radius + 11)) - 3;
      g.fillStyle(COLOR.night).fillRect(bx - 1, by - 1, 8, 8);
      if (i / blocks < left) {
        g.fillStyle(left < 0.35 ? COLOR.orange : COLOR.gold).fillRect(bx, by, 6, 6);
      }
    }
    g.fillStyle(COLOR.night).fillCircle(x, y, radius + 3);
    this.#padImage
      .setTexture('pad')
      .setPosition(x, y)
      .setScale((2 * radius) / PAD_GRID);
    const { contact } = this.#gestures;
    this.#padImage.setAlpha(contact ? 0.85 : 1);
    if (contact) {
      g.fillStyle(COLOR.gold);
      const px = Math.round(x + contact.cx * radius);
      const py = Math.round(y - contact.cy * radius);
      // Cross hairs reach outside the finger that covers the point.
      g.fillRect(px - 1, y - radius - 20, 3, 14).fillRect(px - 1, y + radius + 6, 3, 14);
      g.fillRect(x - radius - 20, py - 1, 14, 3).fillRect(x + radius + 6, py - 1, 14, 3);
    }
  }
}
