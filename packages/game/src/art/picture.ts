import { BAR_Z, GOAL_DEPTH, GOAL_LINE, POST_Y } from '@pk/core';
import { screenX, screenY } from '../projection.ts';
import { CELL_HEIGHT, CELL_WIDTH, drawFigure, FEET_ORIGIN, type KitName } from './figure.ts';
import { COLOR, css } from './palette.ts';
import { drawStadium, STADIUM_LEFT, STADIUM_TOP } from './stadium.ts';

/**
 * A still scene for menus, drawn without the game engine: the player looks at the goal
 * from the edge of the area. The canvas shows it at a whole number of pixels.
 */
export function drawTitlePicture(canvas: HTMLCanvasElement): void {
  const ratio = devicePixelRatio;
  const zoom = 2 * Math.max(1, Math.floor((canvas.clientWidth * ratio) / 270));
  canvas.width = Math.ceil((canvas.clientWidth * ratio) / zoom);
  canvas.height = Math.ceil((canvas.clientHeight * ratio) / zoom);
  const g = canvas.getContext('2d');
  if (!g) return;
  const left = -Math.floor(canvas.width / 2);
  const top = screenY(GOAL_LINE) - 132;
  g.save();
  g.translate(STADIUM_LEFT - left, STADIUM_TOP - top);
  drawStadium(g);
  g.restore();
  g.translate(-left, -top);

  // Net and frame.
  const [l, r] = [Math.round(screenX(POST_Y)), Math.round(screenX(-POST_Y))];
  const [bar, line] = [Math.round(screenY(GOAL_LINE, BAR_Z)), Math.round(screenY(GOAL_LINE))];
  const back = Math.round(screenY(GOAL_LINE + GOAL_DEPTH, BAR_Z));
  g.fillStyle = 'rgba(185,201,180,0.55)';
  for (let x = l; x <= r; x += 4) g.fillRect(x, back, 1, line - back);
  for (let y = back; y < line; y += 4) g.fillRect(l, y, r - l, 1);
  g.fillStyle = css(COLOR.night);
  g.fillRect(l - 2, bar - 2, r - l + 5, 4);
  g.fillRect(l - 2, bar, 4, line - bar + 1);
  g.fillRect(r - 1, bar, 4, line - bar + 1);
  g.fillStyle = css(COLOR.white);
  g.fillRect(l - 1, bar - 1, r - l + 3, 2);
  g.fillRect(l - 1, bar, 2, line - bar + 1);
  g.fillRect(r, bar, 2, line - bar + 1);

  const stand = (name: KitName, pose: string, x: number, y: number): void => {
    const sx = Math.round(screenX(y));
    const sy = Math.round(screenY(x));
    g.fillStyle = 'rgba(20,37,28,0.4)';
    g.fillRect(sx - 6, sy - 2, 13, 4);
    const cellTop = sy - Math.round(CELL_HEIGHT * FEET_ORIGIN);
    drawFigure(g, name, pose, sx - CELL_WIDTH / 2, cellTop);
  };
  stand('keeper', 'ready', GOAL_LINE - 0.8, 0.2);
  stand('me', 'back-stand', GOAL_LINE - 5.8, 0.6);
  const [bx, by] = [Math.round(screenX(-0.9)), Math.round(screenY(GOAL_LINE - 5.4))];
  g.fillStyle = css(COLOR.night);
  g.fillRect(bx - 2, by - 6, 5, 7);
  g.fillRect(bx - 3, by - 5, 7, 5);
  g.fillStyle = css(COLOR.white);
  g.fillRect(bx - 1, by - 5, 3, 5);
  g.fillRect(bx - 2, by - 4, 5, 3);
  g.fillStyle = css(COLOR.night);
  g.fillRect(bx, by - 3, 1, 1);
}

export type Mood = 'win' | 'draw' | 'loss';

/** The played person and two teammates after the match, in front of the stand. */
export function drawResultPicture(canvas: HTMLCanvasElement, mood: Mood, frame: number): void {
  const ratio = devicePixelRatio;
  const zoom = 2 * Math.max(1, Math.floor((canvas.clientWidth * ratio) / 270));
  canvas.width = Math.ceil((canvas.clientWidth * ratio) / zoom);
  canvas.height = Math.ceil((canvas.clientHeight * ratio) / zoom);
  const g = canvas.getContext('2d');
  if (!g) return;
  const left = -Math.floor(canvas.width / 2);
  // Behind the goal line, where the boards and the first rows are right behind them.
  const feet = Math.round(screenY(GOAL_LINE)) - 12;
  const top = feet + 6 - canvas.height;
  g.save();
  g.translate(STADIUM_LEFT - left, STADIUM_TOP - top);
  drawStadium(g);
  g.restore();
  g.translate(-left, -top);
  const jump = frame % 2;
  const stand = (name: KitName, pose: string, x: number): void => {
    g.fillStyle = 'rgba(20,37,28,0.4)';
    g.fillRect(x - 6, feet - 2, 13, 4);
    drawFigure(g, name, pose, x - CELL_WIDTH / 2, feet - Math.round(CELL_HEIGHT * FEET_ORIGIN));
  };
  if (mood === 'win') {
    for (const [name, x] of [
      ['mate2', -50],
      ['mate1', -25],
      ['mate0', 25],
      ['mate3', 50],
    ] as const) {
      stand(name, `cheer${(jump + (Math.abs(x) > 30 ? 0 : 1)) % 2}`, x);
    }
    stand('me', `cheer${jump}`, 0);
    const colors = [COLOR.gold, COLOR.white, COLOR.red];
    for (let i = 0; i < 40; i++) {
      g.fillStyle = css(colors[i % 3] ?? COLOR.gold);
      const x = left + ((i * 47 + frame * 3) % canvas.width);
      g.fillRect(x, top + ((i * 31 + frame * 7) % canvas.height), 2, 2);
    }
  } else if (mood === 'loss') {
    stand('mate1', 'front-stand', -48);
    stand('mate0', 'sad', -24);
    stand('me', 'sad', 0);
    stand('opponent1', `cheer${jump}`, 30);
    stand('opponent0', `cheer${1 - jump}`, 52);
  } else {
    stand('mate2', 'front-stand', -50);
    stand('mate1', 'back-stand', -25);
    stand('me', 'front-stand', 0);
    stand('opponent1', 'front-stand', 25);
    stand('opponent0', 'back-stand', 50);
  }
}
