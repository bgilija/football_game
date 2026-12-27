import type { CDPSession, Page } from '@playwright/test';
import { fullPull } from '@pk/game';

/**
 * Plays by real touches only, like a thumb on the glass. It reads where things are from
 * attributes on the canvas container and never calls into the game.
 */
export class Thumb {
  readonly #page: Page;
  readonly #session: CDPSession;

  private constructor(page: Page, session: CDPSession) {
    this.#page = page;
    this.#session = session;
  }

  /** From the title screen into the first moment. */
  static async start(page: Page): Promise<Thumb> {
    const thumb = new Thumb(page, await page.context().newCDPSession(page));
    await page.getByRole('button', { name: /^(Play|Igraj)$/ }).tap();
    return thumb;
  }

  async waitFor(...phases: string[]): Promise<void> {
    const selector = phases.map((phase) => `.pitch[data-phase="${phase}"]`).join(',');
    await this.#page.locator(selector).waitFor({ timeout: 15_000 });
  }

  /** Waits until a kick can start, or until the moment is over. */
  async ready(): Promise<boolean> {
    const pitch = '.pitch[data-phase="live"][data-ready="true"]';
    await this.#page.locator(`${pitch}, .pitch[data-phase="over"]`).waitFor({ timeout: 15_000 });
    return (await this.phase()) === 'live';
  }

  /** Runs up or down the screen, or to a side, and lifts the thumb. */
  async push(
    dx: number,
    dy: number,
    milliseconds: number,
    during?: () => Promise<void>,
  ): Promise<void> {
    const { width, height } = this.#page.viewportSize() ?? { width: 390, height: 844 };
    const x = width / 2;
    const y = height * 0.9;
    await this.#touch('touchStart', x, y);
    for (let i = 1; i <= 4; i++) await this.#touch('touchMove', x + (dx * i) / 4, y + (dy * i) / 4);
    await this.#page.waitForTimeout(milliseconds / 2);
    await during?.();
    await this.#page.waitForTimeout(milliseconds / 2);
    await this.#touch('touchEnd');
  }

  async phase(): Promise<string> {
    return (await this.#page.locator('.pitch').getAttribute('data-phase')) ?? '';
  }

  /** Pushes the stick towards the goal for a while. */
  async run(milliseconds: number, during?: () => Promise<void>): Promise<void> {
    const { width, height } = this.#page.viewportSize() ?? { width: 390, height: 844 };
    const x = width / 2;
    const y = height * 0.92;
    const [playerX = x] = await this.#read('player');
    const [goalX = x] = await this.#read('goal');
    const side = Math.max(-18, Math.min(18, (goalX - playerX) * 0.15));
    await this.#touch('touchStart', x, y);
    for (let i = 1; i <= 4; i++) await this.#touch('touchMove', x + (side * i) / 4, y - i * 15);
    await this.#page.waitForTimeout(milliseconds / 2);
    await during?.();
    await this.#page.waitForTimeout(milliseconds / 2);
    await this.#touch('touchEnd');
  }

  /** Draws the shot back. corner is -1 for the left post on the screen and 1 for the right. */
  async pull(power: number, corner: -1 | 1, during?: () => Promise<void>): Promise<void> {
    const [playerX = 0, playerY = 0] = await this.#read('player');
    const [x = 0, y = 0] = await this.#read('kick');
    const [goalX = 0, goalY = 0] = await this.#read('goal');
    const [metre = 8] = await this.#read('metre');
    const dx = playerX - (goalX + corner * 2.9 * metre);
    const dy = playerY - goalY;
    const size = Math.hypot(dx, dy);
    const screen = this.#page.viewportSize() ?? { width: 390, height: 844 };
    const length = 14 + power * (fullPull({ x, y }, dx, dy, screen) - 14);
    await this.#touch('touchStart', x, y);
    for (let i = 1; i <= 6; i++) {
      const part = (length * i) / 6;
      await this.#touch('touchMove', x + (dx / size) * part, y + (dy / size) * part);
    }
    await this.#page.waitForTimeout(90);
    await during?.();
    await this.#touch('touchEnd');
  }

  /** Runs into the circle where the ball comes down and waits there for it. */
  async meet(during?: () => Promise<void>): Promise<void> {
    const { width, height } = this.#page.viewportSize() ?? { width: 390, height: 844 };
    const x = width / 2;
    const y = height * 0.9;
    let down = false;
    let shown = false;
    for (let i = 0; i < 200 && (await this.phase()) === 'live'; i++) {
      const [playerX = 0, playerY = 0] = await this.#read('player');
      const [spotX, spotY] = await this.#read('spot');
      if (spotX === undefined || spotY === undefined) break;
      const dx = spotX - playerX;
      const dy = spotY - playerY;
      const away = Math.hypot(dx, dy);
      if (!down) await this.#touch('touchStart', x, y);
      down = true;
      const push = away < 6 ? 0 : Math.min(45, 8 + away * 0.8) / away;
      await this.#touch('touchMove', x + dx * push, y + dy * push);
      if (during && !shown && away < 10) {
        shown = true;
        // Stands still meanwhile, or he would run out of the circle again.
        await this.#touch('touchMove', x, y);
        await during();
      }
      await this.#page.waitForTimeout(16);
    }
    if (down) await this.#touch('touchEnd');
  }

  /** Taps the big ball when it is near the middle of the screen. */
  async tapBall(cx: number, cy: number, before?: () => Promise<void>): Promise<void> {
    const { width } = this.#page.viewportSize() ?? { width: 390, height: 844 };
    for (let i = 0; i < 100; i++) {
      const [x = 0, y = 0, radius = 0] = await this.#read('pad');
      if (Math.abs(x - width / 2) < width * 0.12) {
        await before?.();
        const [nowX = x, nowY = y] = await this.#read('pad');
        await this.#touch('touchStart', nowX + cx * radius, nowY - cy * radius);
        await this.#touch('touchEnd');
        return;
      }
      await this.#page.waitForTimeout(8);
    }
  }

  /** Holds a point on the big ball, then lifts. */
  async strike(cx: number, cy: number, during?: () => Promise<void>): Promise<void> {
    const [x = 0, y = 0, radius = 0] = await this.#read('pad');
    await this.#touch('touchStart', x + cx * radius, y - cy * radius);
    await during?.();
    await this.#touch('touchEnd');
  }

  async #read(name: string): Promise<number[]> {
    const text = await this.#page.locator('.pitch').getAttribute(`data-${name}`);
    return text ? text.split(',').map(Number) : [];
  }

  async #touch(type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0): Promise<void> {
    await this.#session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    });
  }
}
