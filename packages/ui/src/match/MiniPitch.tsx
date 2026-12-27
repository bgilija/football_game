import type { Match, Position, TeamSide } from '@pk/core';
import { useEffect, useRef } from 'preact/hooks';

/** Size of the drawing in its own pixels. The browser enlarges it without smoothing. */
const WIDTH = 176;
const HEIGHT = 112;
const MARGIN = 9;

/** Places of a 4-3-3, from the own goal (0) to the other one (1) and across the pitch. */
const PLACES: Readonly<Record<Position, readonly (readonly [number, number])[]>> = {
  keeper: [[0.03, 0.5]],
  fullBack: [
    [0.24, 0.12],
    [0.24, 0.88],
  ],
  centreBack: [
    [0.18, 0.37],
    [0.18, 0.63],
  ],
  midfielder: [
    [0.4, 0.25],
    [0.36, 0.5],
    [0.4, 0.75],
  ],
  winger: [
    [0.62, 0.12],
    [0.62, 0.88],
  ],
  striker: [[0.68, 0.5]],
};

export interface Scene {
  /** Where the ball is going, 0-1 from the goal of the home team and across. */
  readonly x: number;
  readonly y: number;
}

interface Props {
  readonly match: Match;
  readonly scene: Scene;
}

interface Dot {
  x: number;
  y: number;
}

/** Both teams from high above, moving with the ball. */
export function MiniPitch({ match, scene }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wanted = useRef(scene);
  wanted.current = scene;

  useEffect(() => {
    const g = canvas.current?.getContext('2d');
    if (!g) return;
    const ball: Dot = { x: 0.5, y: 0.5 };
    const dots = new Map<string, Dot>();
    let frame = 0;
    let before = performance.now();
    const draw = (now: number): void => {
      const seconds = Math.min(0.1, (now - before) / 1000);
      before = now;
      const follow = (dot: Dot, x: number, y: number, pace: number): void => {
        const part = Math.min(1, seconds * pace);
        dot.x += (x - dot.x) * part;
        dot.y += (y - dot.y) * part;
      };
      follow(ball, wanted.current.x, wanted.current.y, 3.2);
      drawPitch(g);
      const me = match.setup.me;
      for (const side of [0, 1] as const) {
        const seen = new Map<Position, number>();
        for (const number of match.state.teams[side].on) {
          const { position } = match.player(side, number);
          const nth = seen.get(position) ?? 0;
          seen.set(position, nth + 1);
          const places = PLACES[position];
          const [depth, across] = places[nth % places.length] ?? [0.5, 0.5];
          const key = `${side} ${number}`;
          const home = place(side, depth, across, ball, position, now / 1000 + number * 1.9);
          const dot = dots.get(key) ?? { ...home };
          dots.set(key, dot);
          follow(dot, home.x, home.y, 2.4);
          const mine = me?.side === side && me.number === number;
          drawMan(g, dot, me?.side === side, mine, number);
        }
      }
      const [x, y] = toPixels(ball);
      g.fillStyle = '#14251c';
      g.fillRect(x - 2, y - 3, 5, 7);
      g.fillRect(x - 3, y - 2, 7, 5);
      g.fillStyle = '#ffffff';
      g.fillRect(x - 1, y - 2, 3, 5);
      g.fillRect(x - 2, y - 1, 5, 3);
      g.fillStyle = '#14251c';
      g.fillRect(x, y, 1, 1);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [match]);

  return (
    <canvas class="mini-pitch" ref={canvas} width={WIDTH} height={HEIGHT} aria-hidden="true" />
  );
}

/** The own team before the match, with the place of the played person. */
export function FormationPicture({ position }: { readonly position: Position }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = canvas.current?.getContext('2d');
    if (!g) return;
    drawPitch(g);
    for (const [each, places] of Object.entries(PLACES)) {
      places.forEach(([x, y], index) => {
        drawMan(g, { x: x * 1.2, y }, true, each === position && index === 0, index);
      });
    }
  }, [position]);
  return (
    <canvas class="mini-pitch" ref={canvas} width={WIDTH} height={HEIGHT} aria-hidden="true" />
  );
}

/** Everybody moves up and across with the ball, the goalkeeper only a little. */
function place(
  side: TeamSide,
  depth: number,
  across: number,
  ball: Dot,
  position: Position,
  time: number,
): Dot {
  const ahead = side === 0 ? ball.x : 1 - ball.x;
  const loose = position === 'keeper' ? 0.06 : 0.55;
  const x = depth + (ahead - 0.45) * loose;
  const y = across + (ball.y - across) * (position === 'keeper' ? 0.1 : 0.25);
  // Everybody has his own way of keeping the place, so the lines are never straight.
  const drift = position === 'keeper' ? 0.01 : 0.035;
  const away = Math.sin(time * 0.6 + depth * 9 + side * 2) * drift;
  const sway = Math.sin(time * 0.8 + across * 7 + side) * drift * 1.6;
  return { x: (side === 0 ? x : 1 - x) + away, y: y + sway };
}

function toPixels({ x, y }: Dot): [number, number] {
  return [
    Math.round(MARGIN + Math.min(1.02, Math.max(-0.02, x)) * (WIDTH - 2 * MARGIN)),
    Math.round(MARGIN + y * (HEIGHT - 2 * MARGIN)),
  ];
}

const HAIR = ['#3b2417', '#1c1512', '#b5803a', '#7a3b1c'];

/** A player seen from far away, 5 pixels wide. The played person has his yellow ring. */
function drawMan(
  g: CanvasRenderingContext2D,
  dot: Dot,
  own: boolean,
  mine: boolean,
  look: number,
): void {
  const [x, y] = toPixels(dot);
  const paint = (color: string, dx: number, dy: number, w: number, h: number): void => {
    g.fillStyle = color;
    g.fillRect(x + dx, y + dy, w, h);
  };
  paint('rgba(20,37,28,0.45)', -3, 2, 7, 2);
  if (mine) {
    paint('#f2c14e', -4, 1, 9, 1);
    paint('#f2c14e', -4, 4, 9, 1);
    paint('#f2c14e', -5, 2, 1, 2);
    paint('#f2c14e', 5, 2, 1, 2);
    // An arrow above him, as on the pitch seen from near.
    paint('#f2c14e', -2, -12, 5, 1);
    paint('#f2c14e', -1, -11, 3, 1);
    paint('#f2c14e', 0, -10, 1, 1);
  }
  const parts: readonly (readonly [string, number, number, number, number])[] = [
    [HAIR[look % HAIR.length] ?? '#1c1512', -1, -8, 3, 2],
    ['#e0ac7e', -1, -6, 3, 2],
    [own ? '#d1495b' : '#3d6fd6', -2, -4, 5, 4],
    [own ? '#f4f1de' : '#1d2f63', -1, 0, 3, 1],
    ['#e0ac7e', -1, 1, 1, 2],
    ['#e0ac7e', 1, 1, 1, 2],
  ];
  // The edge follows the figure, like on the large pitch.
  for (const [, dx, dy, w, h] of parts) {
    paint('#14251c', dx - 1, dy, w + 2, h);
    paint('#14251c', dx, dy - 1, w, h + 2);
  }
  for (const part of parts) paint(...part);
}

function drawPitch(g: CanvasRenderingContext2D): void {
  const w = WIDTH - 2 * MARGIN;
  const h = HEIGHT - 2 * MARGIN;
  g.fillStyle = '#285c35';
  g.fillRect(0, 0, WIDTH, HEIGHT);
  for (let i = 0; i < 10; i++) {
    g.fillStyle = i % 2 === 0 ? '#2f6b3c' : '#347548';
    g.fillRect(MARGIN + (w / 10) * i, MARGIN, w / 10, h);
  }
  g.strokeStyle = 'rgba(244,241,222,0.75)';
  g.lineWidth = 1;
  const box = (x: number, y: number, width: number, height: number): void =>
    g.strokeRect(MARGIN + x + 0.5, MARGIN + y + 0.5, width, height);
  box(0, 0, w - 1, h - 1);
  box(w / 2, 0, 0, h - 1);
  box(0, h / 2 - 27, 24, 54);
  box(w - 25, h / 2 - 27, 24, 54);
  box(0, h / 2 - 12, 8, 24);
  box(w - 9, h / 2 - 12, 8, 24);
  // The centre circle, one pixel at a time.
  g.fillStyle = 'rgba(244,241,222,0.75)';
  const seen = new Set<string>();
  for (let i = 0; i < 120; i++) {
    const angle = (i / 120) * Math.PI * 2;
    const x = Math.round(MARGIN + w / 2 + Math.cos(angle) * 13);
    const y = Math.round(MARGIN + h / 2 + Math.sin(angle) * 13);
    if (seen.has(`${x} ${y}`)) continue;
    seen.add(`${x} ${y}`);
    g.fillRect(x, y, 1, 1);
  }
  // Goals with their nets.
  for (const x of [MARGIN - 5, MARGIN + w]) {
    g.fillStyle = 'rgba(185,201,180,0.55)';
    g.fillRect(x, MARGIN + h / 2 - 8, 5, 16);
    g.fillStyle = '#ffffff';
    g.fillRect(x, MARGIN + h / 2 - 9, 5, 1);
    g.fillRect(x, MARGIN + h / 2 + 8, 5, 1);
  }
}
