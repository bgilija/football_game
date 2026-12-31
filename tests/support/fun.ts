import { expect, type CDPSession, type Page } from '@playwright/test';
import type { FunName } from '@pk/core';

/** Plays the small games by real touches. It reads where things are from attributes only. */
export class FunThumb {
  readonly #page: Page;
  readonly #session: CDPSession;

  private constructor(page: Page, session: CDPSession) {
    this.#page = page;
    this.#session = session;
  }

  static async on(page: Page): Promise<FunThumb> {
    return new FunThumb(page, await page.context().newCDPSession(page));
  }

  async touch(type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0): Promise<void> {
    await this.#session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
    });
  }

  async #read(name: string): Promise<string> {
    const stage = this.#page.locator('.fun-stage');
    return (await stage.getAttribute(`data-${name}`, { timeout: 5000 })) ?? '';
  }

  async #over(): Promise<boolean> {
    return (await this.#page.locator('[data-result]').count()) > 0;
  }

  #size(): { width: number; height: number } {
    return this.#page.viewportSize() ?? { width: 390, height: 844 };
  }

  /** From the rules to the result. `during` is called once in the middle of the game. */
  async play(game: FunName, during: () => Promise<void> = async () => {}): Promise<number> {
    await this.#page.locator('.fun[data-state="ready"] [data-start]').tap();
    await this[game](during);
    const result = this.#page.locator('[data-result]');
    await expect(result).toBeVisible({ timeout: 75_000 });
    return Number(await result.getAttribute('data-result'));
  }

  async karting(during: () => Promise<void>): Promise<void> {
    const { width, height } = this.#size();
    const [x, y] = [width * 0.35, height * 0.7];
    await this.touch('touchStart', x, y);
    let turns = 0;
    while (!(await this.#over())) {
      const [place = 0, curve = 0] = (await this.#read('road')).split(',').map(Number);
      const wheel = Math.max(-1, Math.min(1, curve * 1.5 - place * 1.6));
      await this.touch('touchMove', x + wheel * 46, y);
      await this.#page.waitForTimeout(50);
      if (++turns === 90) await during();
    }
    await this.touch('touchEnd');
  }

  async bowling(during: () => Promise<void>): Promise<void> {
    const { width, height } = this.#size();
    for (let ball = 0; !(await this.#over()) && ball < 25; ball++) {
      await this.#page
        .locator('.fun-stage[data-phase="aim"], [data-result]')
        .first()
        .waitFor({ timeout: 20_000 });
      if (await this.#over()) return;
      const [x, y] = [width / 2, height * 0.82];
      await this.touch('touchStart', x, y);
      for (let i = 1; i <= 6; i++) {
        await this.touch('touchMove', x + (ball % 3) - 1, y - i * height * 0.05);
        await this.#page.waitForTimeout(16);
      }
      await this.touch('touchEnd');
      // The ball leaves with the next picture. A swing that was too slow is simply tried again.
      await this.#page
        .locator('.fun-stage:not([data-phase="aim"])')
        .waitFor({ timeout: 1000 })
        .catch(() => {});
      if (ball === 0) {
        await this.#page.waitForTimeout(2700);
        await during();
      }
    }
  }

  async fishing(during: () => Promise<void>): Promise<void> {
    const { width, height } = this.#size();
    const down = (): Promise<void> => this.touch('touchStart', width / 2, height * 0.6);
    const up = (): Promise<void> => this.touch('touchEnd');
    let [held, shown] = [false, false];
    const hold = async (wanted: boolean): Promise<void> => {
      if (wanted !== held) await (wanted ? down() : up());
      held = wanted;
    };
    while (!(await this.#over())) {
      const phase = await this.#read('phase');
      if (phase === 'aim') await hold(!held || Number(await this.#read('target')) < 15);
      else if (phase === 'bite') await hold(true);
      else if (phase === 'reel') {
        await hold(Number(await this.#read('tension')) < 0.6);
        if (!shown) {
          shown = true;
          await this.#page.waitForTimeout(100);
          await during();
        }
      } else await hold(false);
      await this.#page.waitForTimeout(25);
    }
    await hold(false);
  }

  /** Keeps the ball up for some touches, and then lets it fall. */
  async juggling(during: () => Promise<void>, touches = 9): Promise<void> {
    const { width, height } = this.#size();
    const metre = Math.min(width / 3.5, (height * 0.74) / 5.2);
    let done = 0;
    while (!(await this.#over())) {
      const [x = 0, y = 9, speed = 0] = (await this.#read('ball')).split(',').map(Number);
      const reachable = y < 1.7 && speed < 0;
      if (reachable && done < touches) {
        await this.touch('touchStart', width / 2 + x * metre, height * 0.84 - (y - 0.1) * metre);
        await this.touch('touchEnd');
        if (++done === 5) await during();
        await this.#page.waitForTimeout(120);
      }
      await this.#page.waitForTimeout(20);
    }
  }
}
