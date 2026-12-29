import type { Rng } from '../rng.ts';
import type { LifeState, StoryData, Topic } from './types.ts';

const KEPT = 40;
/** Weeks in which the same sentence is not printed again. */
const FRESH = 26;

/**
 * Prints headlines about topics of this week and lets supporters comment on them. The first topics
 * matter most.
 */
export function print(
  life: LifeState,
  data: readonly StoryData[],
  topics: readonly Topic[],
  now: number,
  rng: Rng,
  headlines = 3,
): void {
  const recent = new Set(life.stories.filter(({ week }) => now - week < FRESH).map(({ id }) => id));
  const { media } = life.relations;
  const choose = ({ on }: Topic, fan: boolean): StoryData | null => {
    const fitting = data.filter(
      (story) =>
        story.on === on &&
        story.fan === fan &&
        (story.tone === null || (story.tone === 'kind' ? media >= 40 : media < 55)),
    );
    const fresh = fitting.filter(({ id }) => !recent.has(id));
    const list = fresh.length > 0 ? fresh : fitting;
    return list.length === 0 ? null : rng.pick(list);
  };
  const add = (topic: Topic, fan: boolean): boolean => {
    const story = choose(topic, fan);
    if (!story) return false;
    recent.add(story.id);
    life.stories.push({ id: story.id, week: now, values: topic.values ?? {} });
    return true;
  };
  let printed = 0;
  for (const topic of topics) if (printed < headlines && add(topic, false)) printed++;
  let comments = 0;
  for (const topic of topics) if (comments < 2 && add(topic, true)) comments++;
  if (life.stories.length > KEPT) life.stories = life.stories.slice(-KEPT);
}
