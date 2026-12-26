import {
  dmath,
  evenAttributes,
  GOAL_LINE,
  hashState,
  Moment,
  POST_Y,
  Rng,
  WALL_DISTANCE,
  type Command,
  type MomentEvent,
  type MomentKind,
  type MomentSetup,
} from '@pk/core';
import { BOTS, heightAt, planShot, type BotName, type PlannedShot } from './shooter.ts';

export function momentSetup(kind: MomentKind, bot: BotName, seed: number): MomentSetup {
  const { skill } = BOTS[bot];
  return {
    kind,
    seed,
    attributes: evenAttributes(skill),
    foot: 'right',
    energy: 1,
    keeperSkill: skill,
    defenderSkill: skill,
    surface: 'dry',
    windX: 0,
    windY: 0,
    penaltyHistory: [],
  };
}

/** The hardest free kick that still clears the wall and dips under the bar. */
function planOverWall(moment: Moment, targetY: number): PlannedShot {
  const { ball, me } = moment.state;
  const wallX = ball.x + WALL_DISTANCE * dmath.cos(me.facing);
  let plan = planShot(moment, targetY, 2, 0.5);
  for (let power = 0.95; power >= 0.5; power -= 0.05) {
    plan = planShot(moment, targetY, 2, power);
    if (heightAt(moment, plan, wallX) > 2.45) break;
  }
  return plan;
}

/** Plays a whole moment: runs at the goal, dodges, shoots. Returns the finished moment. */
export function playMoment(
  setup: MomentSetup,
  bot: BotName,
  onEvent: (event: MomentEvent) => void = () => {},
): Moment {
  const moment = new Moment(setup);
  const profile = BOTS[bot];
  const hand = Rng.fromSeed(setup.seed).fork('bot play');
  const shootFrom = hand.range(10, 15);
  let thinkIn = 0;
  let aimFor = -1;
  let contact: Command | null = null;

  for (let step = 0; step < 60 * 120 && moment.state.phase !== 'over'; step++) {
    const commands: Command[] = [];
    const { phase, me, keeper, defenders, feintIn } = moment.state;
    if (phase === 'live' && --thinkIn <= 0) {
      thinkIn = 24; // decides five times a second, like a quick human
      const distance = dmath.length(GOAL_LINE - me.x, me.y);
      const closest = Math.min(
        9,
        ...defenders.map((d) => dmath.length(d.x - me.x, d.y - me.y) + d.offBalance / 60),
      );
      const keeperAway = dmath.length(keeper.x - me.x, keeper.y - me.y);
      if (moment.setPiece || distance < shootFrom || keeperAway < 4.5) {
        // Over the wall, or to the emptier side of the keeper.
        const near = me.y >= 0 ? 1 : -1;
        const side = setup.kind === 'freeKick' ? near : keeper.y > me.y * 0.4 ? -1 : 1;
        const targetY = side * (POST_Y - profile.margin);
        const plan =
          setup.kind === 'freeKick'
            ? planOverWall(moment, targetY)
            : planShot(moment, targetY, hand.range(0.3, 1.8), 0.9);
        const heading = plan.heading + (hand.normal(0, profile.aimError) * dmath.PI) / 180;
        commands.push({
          type: 'aim',
          heading,
          power: dmath.clamp(plan.power + hand.normal(0, profile.powerError), 0.2, 1),
        });
        contact = {
          type: 'contact',
          cx: hand.normal(0, profile.contactError),
          cy: plan.cy + hand.normal(0, profile.contactError),
        };
        aimFor = 60;
      } else {
        if (closest < 1.6 && feintIn === 0) {
          commands.push({ type: 'feint', side: hand.pick([-1, 1]) });
        }
        const away = dmath.length(GOAL_LINE - me.x, me.y);
        commands.push({ type: 'move', x: (GOAL_LINE - me.x) / away, y: -me.y / away });
      }
    }
    if (phase === 'aim' && --aimFor <= 0) commands.push({ type: 'release' });
    if (phase === 'contact' && contact) commands.push(contact);
    moment.step(commands, onEvent);
  }
  return moment;
}

/** Fingerprint of many complete moments, to compare engines. */
export function hashMoments(seed: number, count: number): string {
  const kinds: readonly MomentKind[] = ['oneOnOne', 'freeKick', 'penalty'];
  return hashState(
    Array.from({ length: count }, (_, i) => {
      const kind = kinds[i % 3] ?? 'oneOnOne';
      return playMoment(momentSetup(kind, 'avg', seed + i), 'avg').state as unknown as object;
    }),
  );
}
