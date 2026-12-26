import { STEP_SECONDS } from '../clock.ts';
import type { Ball, NetFace } from './ball.ts';
import { BAR_Z, GOAL_DEPTH, GOAL_LINE, POST_Y, type GoalEnd } from './pitch.ts';

/** Spacing of the simulated knots is about 0.5 m, which is plenty for a visible wave. */
const SPREAD = 220;
const RETURN = 60;
const DAMPING = 3.5;

interface Sheet {
  readonly columns: number;
  readonly rows: number;
  /** The last row hangs loose instead of being tied to the frame. */
  readonly looseTop: boolean;
  /** Outward displacement of each knot in metres, row by row. */
  readonly offset: number[];
  readonly speed: number[];
}

function createSheet(columns: number, rows: number, looseTop = false): Sheet {
  const size = columns * rows;
  return {
    columns,
    rows,
    looseTop,
    offset: new Array<number>(size).fill(0),
    speed: new Array<number>(size).fill(0),
  };
}

/**
 * The visible movement of a goal net. The ball feels the simple spring in ball.ts;
 * here its dent is copied into a grid of knots, and the wave spreads after it leaves.
 * Columns run along the first axis named below and rows along the second. The edges
 * are tied to the frame and the ground, except the top of the back net, which hangs.
 */
export class Net {
  readonly end: GoalEnd;
  /** back: y by z, left and right: depth by z, roof: y by depth. */
  readonly sheets: Readonly<Record<NetFace, Sheet>> = {
    back: createSheet(15, 6, true),
    left: createSheet(5, 6),
    right: createSheet(5, 6),
    roof: createSheet(15, 5),
  };

  constructor(end: GoalEnd) {
    this.end = end;
  }

  /** Dents a panel at the position of the ball. depth comes from the 'net' event. */
  press(face: NetFace, ball: Ball, depth: number): void {
    const inside = (ball.x - this.end * GOAL_LINE) * this.end;
    const across = (ball.y + POST_Y) / (2 * POST_Y);
    const height = ball.z / BAR_Z;
    const back = inside / GOAL_DEPTH;
    const u = face === 'left' || face === 'right' ? back : across;
    const v = face === 'roof' ? back : height;
    const sheet = this.sheets[face];
    const centreColumn = u * (sheet.columns - 1);
    const centreRow = v * (sheet.rows - 1);
    for (let row = 1; row < (sheet.looseTop ? sheet.rows : sheet.rows - 1); row++) {
      for (let column = 1; column < sheet.columns - 1; column++) {
        const dx = column - centreColumn;
        const dy = row - centreRow;
        const target = depth * Math.max(0, 1 - (dx * dx + dy * dy) / 4);
        const index = row * sheet.columns + column;
        const now = sheet.offset[index] ?? 0;
        if (depth > 0 ? target > now : target < now) {
          sheet.offset[index] = target;
          sheet.speed[index] = 0;
        }
      }
    }
  }

  step(): void {
    for (const sheet of Object.values(this.sheets)) stepSheet(sheet);
  }

  /** Largest displacement anywhere, in metres. */
  movement(): number {
    let most = 0;
    for (const { offset } of Object.values(this.sheets)) {
      for (const value of offset) most = Math.max(most, Math.abs(value));
    }
    return most;
  }
}

function stepSheet({ columns, rows, looseTop, offset, speed }: Sheet): void {
  const at = (index: number): number => offset[index] ?? 0;
  for (let row = 1; row < (looseTop ? rows : rows - 1); row++) {
    for (let column = 1; column < columns - 1; column++) {
      const i = row * columns + column;
      const above = row === rows - 1 ? at(i) : at(i + columns);
      const bend = at(i - 1) + at(i + 1) + at(i - columns) + above - 4 * at(i);
      const v = speed[i] ?? 0;
      speed[i] = v + (SPREAD * bend - RETURN * at(i) - DAMPING * v) * STEP_SECONDS;
    }
  }
  for (const [i, v] of speed.entries()) offset[i] = at(i) + v * STEP_SECONDS;
}
