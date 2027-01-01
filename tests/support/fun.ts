import { expect, type CDPSession, type Page } from '@playwright/test';
import { BASKET_GRAVITY, BASKET_SPEED, HALL, HANDS, HOOP_HEIGHT, type FunName } from '@pk/core';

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

  /** Pulls back and lets go, as the throwing games want it. */
  async #pull(angle: number, power: number, during?: () => Promise<void>): Promise<void> {
    const { width, height } = this.#size();
    const [x, y] = [width / 2, height * 0.55];
    const long = Math.min(170, width * 0.42) * power;
    await this.touch('touchStart', x, y);
    for (const share of [0.4, 0.8, 1]) {
      const [dx, dy] = [Math.cos(angle) * long * share, Math.sin(angle) * long * share];
      await this.touch('touchMove', x - dx, y + dy);
      await this.#page.waitForTimeout(20);
    }
    await during?.();
    await this.touch('touchEnd');
    await this.#page
      .locator('.fun-stage:not([data-phase="aim"])')
      .waitFor({ timeout: 1000 })
      .catch(() => {});
  }

  async #ready(): Promise<boolean> {
    await this.#page
      .locator('.fun-stage[data-phase="aim"], [data-result]')
      .first()
      .waitFor({ timeout: 20_000 });
    return !(await this.#over());
  }

  async #spots(name: string): Promise<[x: number, y: number][]> {
    const text = await this.#read(name);
    return text.split(';').map((each) => {
      const [x = 0, y = 0] = each.split(',').map(Number);
      return [x, y];
    });
  }

  async basketball(during: () => Promise<void>): Promise<void> {
    for (let ball = 0; await this.#ready(); ball++) {
      const far = Number(await this.#read('distance'));
      const angle = 1.05;
      const up = HOOP_HEIGHT - HANDS;
      const room = 2 * Math.cos(angle) ** 2 * (far * Math.tan(angle) - up);
      const speed = Math.sqrt((BASKET_GRAVITY * far * far) / room);
      await this.#pull(angle, speed / BASKET_SPEED, ball === 1 ? during : undefined);
    }
  }

  async pool(during: () => Promise<void>): Promise<void> {
    for (let shot = 0; await this.#ready(); shot++) {
      const [white = [0, 0], ...others] = await this.#spots('balls');
      const [x, y] = others[shot % others.length] ?? [0.5, 1];
      const angle = Math.atan2(y - white[1], x - white[0]);
      await this.#pull(angle, 0.75, shot === 1 ? during : undefined);
    }
  }

  async golf(during: () => Promise<void>): Promise<void> {
    for (let stroke = 0; await this.#ready(); stroke++) {
      const [ball = [0, 0], cup = [0, 0]] = await this.#spots('balls');
      const [dx, dy] = [cup[0] - ball[0], cup[1] - ball[1]];
      // Straight at first, then a little to one side and to the other to get around walls.
      const aside = [0, 0.35, -0.35, 0.9, -0.9][stroke % 5] ?? 0;
      const power = Math.min(1, 0.22 + Math.hypot(dx, dy) * 0.07);
      await this.#pull(Math.atan2(dy, dx) + aside, power, stroke === 0 ? during : undefined);
    }
  }

  async bricks(during: () => Promise<void>): Promise<void> {
    const { width, height } = this.#size();
    const unit = Math.min((width * 0.94) / HALL.width, (height * 0.82) / HALL.height);
    await this.touch('touchStart', width / 2, height * 0.9);
    let moves = 0;
    while (!(await this.#over())) {
      const [[x] = [HALL.width / 2]] = await this.#spots('ball');
      const aside = ((moves % 50) / 50 - 0.5) * 1.2;
      await this.touch('touchMove', width / 2 + (x + aside - HALL.width / 2) * unit, height * 0.9);
      await this.#page.waitForTimeout(25);
      if (++moves === 250) await during();
    }
    await this.touch('touchEnd');
  }

  async cooking(during: () => Promise<void>): Promise<void> {
    const { width, height } = this.#size();
    let touches = 0;
    while (!(await this.#over())) {
      const pans = (await this.#read('pans')).split(';');
      const due = pans.findIndex((brown) => brown === '' || Number(brown) > 0.66);
      if (due >= 0) {
        const x = width * (due % 2 === 0 ? 0.28 : 0.72);
        await this.touch('touchStart', x, height * (due < 2 ? 0.33 : 0.59));
        await this.touch('touchEnd');
        if (++touches === 14) await during();
        await this.#page.waitForTimeout(60);
      }
      await this.#page.waitForTimeout(25);
    }
  }

  async drums(during: () => Promise<void>): Promise<void> {
    const { width, height } = this.#size();
    let struck = 0;
    while (!(await this.#over())) {
      const notes = await this.#spots('notes');
      const due = notes.find(([left]) => left < 4 && left > -14);
      if (!due) {
        await this.#page.waitForTimeout(8);
        continue;
      }
      await this.touch('touchStart', (width * (due[1] + 0.5)) / 4, height * 0.8);
      await this.touch('touchEnd');
      if (++struck === 20) await during();
      await this.#page.waitForTimeout(16);
    }
  }

  async #tap(x: number, y: number): Promise<void> {
    await this.touch('touchStart', x, y);
    await this.touch('touchEnd');
  }

  async chess(during: () => Promise<void>): Promise<void> {
    const { width, height } = this.#size();
    const size = Math.floor(Math.min((width * 0.94) / 8, (height * 0.66) / 8));
    const square = (at: number): Promise<void> =>
      this.#tap(
        (width - size * 8) / 2 + ((at % 8) + 0.5) * size,
        height * 0.53 + size * 4 - (Math.floor(at / 8) + 0.5) * size,
      );
    let moves = 0;
    while (!(await this.#over())) {
      const answer = await this.#read('answer');
      const [from = '', to = '', chosen = ''] = answer.split(',');
      if (from !== '') {
        await square(Number(chosen === from ? to : from));
        if (++moves === 7) await during();
      }
      await this.#page.waitForTimeout(600);
    }
  }

  async futsal(during: () => Promise<void>): Promise<void> {
    const { width, height } = this.#size();
    const [x, y] = [width / 2, height * 0.7];
    let held = false;
    let turns = 0;
    while (!(await this.#over())) {
      const [me = [0, 0], him = [0, 0], ball = [0, 0]] = await this.#spots('balls');
      const mine = (await this.#read('owner')) === 'me';
      const near = Math.hypot(him[0] - me[0], him[1] - me[1]) < 2.6 && him[1] > me[1];
      const goal = !mine ? ball : near ? [me[0] + (me[0] < 4.5 ? 3 : -3), me[1] + 1] : [4.5, 14];
      const way = Math.atan2((goal[1] ?? 0) - me[1], (goal[0] ?? 0) - me[0]);
      if (!held) await this.touch('touchStart', x, y);
      held = true;
      await this.touch('touchMove', x + Math.cos(way) * 44, y - Math.sin(way) * 44);
      if (mine && !near && me[1] > 7) {
        await this.#page.waitForTimeout(90);
        await this.touch('touchEnd');
        held = false;
      }
      if (++turns === 60) await during();
      await this.#page.waitForTimeout(40);
    }
    if (held) await this.touch('touchEnd');
  }

  async rowing(during: () => Promise<void>): Promise<void> {
    const { width, height } = this.#size();
    let strokes = 0;
    while (!(await this.#over())) {
      const [x = 0, turn = 0, rock = 0, away = 99, side = 0, since = 0] = (await this.#read('boat'))
        .split(',')
        .map(Number);
      if ((await this.#read('phase')) === 'row' && since >= 56) {
        const beside = away < 9 && Math.abs(rock - x) < 1.4;
        const goal = beside ? rock + (rock > 0 ? -1.9 : 1.9) : away < 9 ? x : 0;
        const wanted = (goal - x) * 0.2 - turn;
        const next = Math.abs(wanted) > 0.2 ? (wanted > 0 ? -1 : 1) : side === 1 ? -1 : 1;
        await this.#tap(width * (next < 0 ? 0.2 : 0.8), height * 0.85);
        if (++strokes === 12) await during();
      }
      await this.#page.waitForTimeout(16);
    }
  }

  async photos(during: () => Promise<void>): Promise<void> {
    const { width, height } = this.#size();
    let [held, shown] = [false, false];
    while (!(await this.#over())) {
      const [, ...animals] = await this.#spots('balls');
      const [animal] = animals.filter(([x]) => x > 1 && x < 9);
      if (animal) {
        const [x, y] = [(animal[0] / 10) * width, (1 - (animal[1] - 2) / 15) * height];
        await this.touch(held ? 'touchMove' : 'touchStart', x, Math.min(height - 2, y));
        held = true;
        if (Number(await this.#read('look')) >= 8) {
          if (!shown) await during();
          shown = true;
          await this.touch('touchEnd');
          held = false;
          await this.#page.waitForTimeout(700);
        }
      }
      await this.#page.waitForTimeout(30);
    }
    if (held) await this.touch('touchEnd');
  }

  async drone(during: () => Promise<void>): Promise<void> {
    const { width, height } = this.#size();
    const [x, y] = [width / 2, height * 0.7];
    await this.touch('touchStart', x, y);
    let turns = 0;
    while (!(await this.#over())) {
      const [me = [0, 0], ring = [0, 0]] = await this.#spots('balls');
      const way = (from: number, to: number): number =>
        Math.max(-44, Math.min(44, (to - from) * 50));
      await this.touch('touchMove', x + way(me[0], ring[0]), y - way(me[1], ring[1]));
      await this.#page.waitForTimeout(30);
      if (++turns === 150) await during();
    }
    await this.touch('touchEnd');
  }

  async quiz(during: () => Promise<void>): Promise<void> {
    for (let round = 0; !(await this.#over()); round++) {
      const next = this.#page.locator('.quiz button:enabled');
      await next.or(this.#page.locator('[data-result]')).first().waitFor({ timeout: 10_000 });
      if (await this.#over()) return;
      // Mostly right, and sometimes not.
      await this.#page
        .locator(`.quiz button[data-right="${round % 4 !== 3}"]`)
        .first()
        .tap();
      await this.#page.waitForTimeout(300);
      if (round === 3) await during();
      await this.#page.locator('.quiz button:disabled').first().waitFor({ state: 'detached' });
    }
  }
}
