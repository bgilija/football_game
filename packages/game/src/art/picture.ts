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
  const top = screenY(GOAL_LINE) - 115;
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
  for (let x = l; x <= r; x += 4) g.fillRect(x, back, 1, line - back - 14);
  for (let y = back; y < line - 14; y += 4) g.fillRect(l, y, r - l, 1);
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
  stand('me', 'back-stand', GOAL_LINE - 12.4, 0.6);
  const [bx, by] = [Math.round(screenX(-0.9)), Math.round(screenY(GOAL_LINE - 12))];
  g.fillStyle = css(COLOR.night);
  g.fillRect(bx - 2, by - 6, 5, 7);
  g.fillRect(bx - 3, by - 5, 7, 5);
  g.fillStyle = css(COLOR.white);
  g.fillRect(bx - 1, by - 5, 3, 5);
  g.fillRect(bx - 2, by - 4, 5, 3);
  g.fillStyle = css(COLOR.night);
  g.fillRect(bx, by - 3, 1, 1);
}
