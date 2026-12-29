import type { Career, Story } from '@pk/core';
import { format, translate, type MessageKey } from '../i18n/index.ts';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';
import { Logo } from './SponsorsPage.tsx';
import { storyLine } from './words.ts';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly onBack: () => void;
}

const ISSUES = 8;

/** Headlines and comments about what he really did, plan section 10.7. */
export function PaperPage({ career, names, onBack }: Props) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { life } = career;
  const { stories, deals } = life.state;
  const fans = new Set(life.data.stories.filter(({ fan }) => fan).map(({ id }) => id));
  const weeks = [...new Set(stories.map(({ week }) => week))].reverse().slice(0, ISSUES);
  const line = (story: Story): string => storyLine(names, career, story);
  return (
    <Page language={names.language} name="paper" title={text('life.paper')} onBack={onBack}>
      <h2 class="masthead">{text('paper.name')}</h2>
      {weeks.length === 0 && <p class="empty">{text('paper.empty')}</p>}
      {weeks.map((week, issue) => {
        const mine = stories.filter((story) => story.week === week);
        const comments = mine.filter(({ id }) => fans.has(id));
        const sponsor = deals[issue % Math.max(1, deals.length)];
        return (
          <article key={week} class="issue" data-issue={issue}>
            <time>{format(names.language, 'paper.week', { count: String((week % 52) + 1) })}</time>
            {mine
              .filter(({ id }) => !fans.has(id))
              .map((story, index) => (
                <p key={story.id} class={index === 0 ? 'headline' : ''}>
                  {line(story)}
                </p>
              ))}
            {comments.length > 0 && (
              <blockquote>
                <small>{text('paper.fans')}</small>
                {comments.map((story) => (
                  <p key={story.id}>„{line(story)}“</p>
                ))}
              </blockquote>
            )}
            {sponsor && issue < 3 && <Logo id={sponsor.sponsor} />}
          </article>
        );
      })}
    </Page>
  );
}
