import { REFERENCE_SHOTS, shoot, type Shot } from '@pk/bots';
import { BALL_RADIUS, BAR_Z, createBall, GOAL_LINE, POST_Y, type Ball, type Body } from '@pk/core';

export interface Scenario {
  readonly id: string;
  readonly name: string;
  /** Starting position on the ground, metres before the goal line and to the left. */
  readonly distance: number;
  readonly side: number;
  readonly height?: number;
  readonly shot: Shot;
  readonly bodies?: readonly Body[];
}

/** Heading that sends a straight ball from the start to a point on the goal line. */
function towards(distance: number, side: number, target: number): number {
  return (Math.atan2(target - side, distance) * 180) / Math.PI;
}

const straight = { backspin: 0, sidespin: 0 };
const player = (distance: number, y: number): Body => ({
  x: GOAL_LINE - distance,
  y,
  vx: 0,
  vy: 0,
});

export const scenarios: readonly Scenario[] = [
  {
    id: 'curl',
    name: 'Free kick, curled',
    distance: 25,
    side: -4,
    shot: { ...REFERENCE_SHOTS.freeKick, headingDegrees: 5 },
    bodies: [-3.2, -2.5, -1.8, -1.1].map((y) => player(15.85, y)),
  },
  {
    id: 'straight',
    name: 'Free kick, no spin',
    distance: 25,
    side: 1,
    shot: REFERENCE_SHOTS.freeKickNoSpin,
  },
  { id: 'long', name: 'Long pass', distance: 46, side: 2, shot: REFERENCE_SHOTS.longPass },
  { id: 'pass', name: 'Ground pass 10 m/s', distance: 34, side: 5, shot: REFERENCE_SHOTS.pass10 },
  {
    id: 'post',
    name: 'Off the post',
    distance: 16,
    side: -2,
    shot: {
      speed: 24,
      elevationDegrees: 5,
      ...straight,
      headingDegrees: towards(16, -2, POST_Y - 0.08),
    },
  },
  {
    id: 'bar',
    name: 'Off the bar',
    distance: 11,
    side: 0,
    shot: { speed: 27, elevationDegrees: 14.8, ...straight, headingDegrees: 2 },
  },
  {
    id: 'rocket',
    name: 'Shot 34 m/s',
    distance: 18,
    side: 3,
    shot: {
      speed: 34,
      elevationDegrees: 5.5,
      ...straight,
      headingDegrees: towards(18, 3, -2.4),
    },
  },
  {
    id: 'sidenet',
    name: 'Side net from outside',
    distance: 7,
    side: 12,
    shot: { speed: 22, elevationDegrees: 6, ...straight, headingDegrees: -45 },
  },
  {
    id: 'drop',
    name: 'Drop from 2 m',
    distance: 20,
    side: 0,
    height: 2 + BALL_RADIUS,
    shot: { speed: 0, elevationDegrees: 0, ...straight },
  },
  {
    id: 'body',
    name: 'Blocked by a player',
    distance: 18,
    side: 0,
    shot: { speed: 22, elevationDegrees: 4, ...straight },
    bodies: [player(9, 0.15)],
  },
];

export function startBall({ distance, side, height, shot }: Scenario): Ball {
  const ball = createBall(GOAL_LINE - distance, side, height);
  shoot(ball, shot);
  return ball;
}

/** Highest point the side view has to show. */
export const SIDE_VIEW_HEIGHT = Math.max(9.5, BAR_Z);
