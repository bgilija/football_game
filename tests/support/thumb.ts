import type { CDPSession, Page } from '@playwright/test';
import { MOMENT_KINDS, type MomentKind } from '@pk/core';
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

  /** From the title screen into the first moment of practice. */
  static async start(page: Page): Promise<Thumb> {
    const thumb = new Thumb(page, await page.context().newCDPSession(page));
    await page.getByRole('button', { name: /^(Practice|Vežba)$/ }).tap();
    return thumb;
  }

  /** For a screen that is already open. */
  static async on(page: Page): Promise<Thumb> {
    return new Thumb(page, await page.context().newCDPSession(page));
  }

  /** Plays any kind of moment in a simple way until its result is shown. */
  async playMoment(kind: MomentKind): Promise<void> {
    const info = MOMENT_KINDS[kind];
    const over = async (): Promise<boolean> => (await this.phase()) === 'over';
    await this.waitFor('live', 'over');
    if (info.meetAt !== null) {
      await this.meet();
      if ((await this.phase()) === 'meet') await this.tapBall(-0.45, 0.2);
    } else if (info.side === 'defence') {
      await this.push(0, 45, 500);
      if (!(await over())) await this.tapAction();
    } else if (info.group === 'movement') {
      await this.push(kind === 'getOpen' ? -45 : 0, -45, 1500);
    } else {
      if (kind === 'oneOnOne' || kind === 'counter') await this.run(1000);
      if (!(await over()) && (await this.ready())) {
        const high = kind === 'freeKick' || kind === 'corner' || kind === 'cross';
        await this.pull(high ? 0.78 : 0.88, -1);
        await this.waitFor('contact', 'over', 'live');
        if ((await this.phase()) === 'contact') await this.strike(0, high ? -0.4 : 0.05);
      }
    }
    await this.waitFor('over');
  }

  async waitFor(...phases: string[]): Promise<void> {
    const selector = phases.map((phase) => `.pitch[data-phase="${phase}"]`).join(',');
    // Attached, not visible: in a match the pitch may already be covered by the next screen.
    await this.#page.locator(selector).waitFor({ state: 'attached', timeout: 45_000 });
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
    const [x = 0, y = 0] = await this.#read('stick');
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
    const [x = 0, y = 0] = await this.#read('stick');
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

  /** Taps the button on the right, which slides in defence. */
  async tapAction(): Promise<void> {
    const [x = 0, y = 0] = await this.#read('action');
    await this.#touch('touchStart', x, y);
    await this.#touch('touchEnd');
  }

  /** Draws the shot back. corner is -1 for the left post on the screen and 1 for the right. */
  async pull(power: number, corner: -1 | 1, during?: () => Promise<void>): Promise<void> {
    const [playerX = 0, playerY = 0] = await this.#read('player');
    const [x = 0, low = 0] = await this.#read('action');
    // At a set piece the pull may start anywhere, so it stays clear of the hint.
    const still = (await this.#page.locator('.pitch').getAttribute('data-still')) === 'true';
    const y = still ? low - 190 : low;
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
    const [x = 0, y = 0] = await this.#read('stick');
    const [metre = 8] = await this.#read('metre');
    let down = false;
    let shown = false;
    let last = { dx: 0, dy: 0, time: 0 };
    let speed = { x: 0, y: 0, delay: 0 };
    const end = Date.now() + 20_000;
    while (Date.now() < end) {
      // Both places from the same picture: the view moves between two of them.
      const seen = await this.#page.locator('.pitch').evaluate((pitch) => {
        const { phase, player = '', spot = '' } = (pitch as HTMLElement).dataset;
        return { phase, player: player.split(',').map(Number), spot: spot.split(',').map(Number) };
      });
      const [playerX = 0, playerY = 0] = seen.player;
      const [spotX, spotY] = seen.spot;
      if (seen.phase !== 'live' || spotX === undefined || spotY === undefined) break;
      const dx = spotX - playerX;
      const dy = spotY - playerY;
      const away = Math.hypot(dx, dy);
      const time = Date.now();
      if (last.time > 0 && (dx !== last.dx || dy !== last.dy)) {
        const delay = Math.max(1, time - last.time);
        speed = { x: (dx - last.dx) / delay, y: (dy - last.dy) / delay, delay };
      }
      if (last.time === 0 || dx !== last.dx || dy !== last.dy) last = { dx, dy, time };
      // Where he will be when this touch shows: a slow computer draws only a few pictures.
      const ahead = Math.min(1000, speed.delay + 60);
      const restX = dx + speed.x * ahead;
      const restY = dy + speed.y * ahead;
      const rest = Math.hypot(restX, restY);
      if (!down) await this.#touch('touchStart', x, y);
      down = true;
      // The circle has a radius of 1.6 m, so there is no need to be exact.
      const push = rest < 0.8 * metre ? 0 : Math.min(50, 8 + rest * 0.8) / rest;
      await this.#touch('touchMove', x + restX * push, y + restY * push);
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
