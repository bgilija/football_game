import type { CDPSession, Page } from '@playwright/test';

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
    const [x = 0, y = 0] = await this.#read('player');
    const [goalX = 0, goalY = 0] = await this.#read('goal');
    const [metre = 8] = await this.#read('metre');
    const dx = x - (goalX + corner * 2.9 * metre);
    const dy = y - goalY;
    const size = Math.hypot(dx, dy);
    const length = 14 + power * 106;
    await this.#touch('touchStart', x, y);
    for (let i = 1; i <= 6; i++) {
      const part = (length * i) / 6;
      await this.#touch('touchMove', x + (dx / size) * part, y + (dy / size) * part);
    }
    await this.#page.waitForTimeout(90);
    await during?.();
    await this.#touch('touchEnd');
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
    return (text ?? '').split(',').map(Number);
  }

  async #touch(type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0): Promise<void> {
    await this.#session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    });
  }
}
