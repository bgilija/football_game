import { CONFEDERATIONS, type Confederation, type World } from '@pk/core';
import { useState } from 'preact/hooks';
import { translate, type MessageKey } from '../i18n/index.ts';
import { roundName } from './CountryPage.tsx';
import type { Names } from './names.ts';
import { LeagueTable, Page, Results, Tabs } from './parts.tsx';

interface Props {
  readonly world: World;
  readonly names: Names;
  readonly confederation: Confederation;
  readonly onClub: (club: number) => void;
  readonly onBack: () => void;
}

/** Both cups of a confederation and the tournaments of nations. */
export function ContinentPage({ world, names, confederation, onClub, onBack }: Props) {
  const [cup, setCup] = useState<0 | 1 | 2>(0);
  const { club } = world.state;
  const text = (key: MessageKey): string => translate(names.language, key);
  const stage = cup === 2 ? null : world.groups(confederation, cup);
  const ties = cup === 2 ? [] : world.knockouts(confederation, cup);
  const final = cup === 2 ? 0 : Math.log2(Math.max(1, stage?.tables.length ?? 1));
  const nations = world.state.honours.flatMap(({ year, nations: results }) =>
    results
      .filter((each) => each.confederation === null || each.confederation === confederation)
      .map((result) => ({ year, ...result })),
  );
  return (
    <Page
      language={names.language}
      name="continent"
      title={text(`confederation.${confederation}`)}
      onBack={onBack}
    >
      <Tabs
        values={[0, 1, 2] as const}
        chosen={cup}
        label={(value) => text(`continent.${value}`)}
        onChoose={setCup}
      />
      {cup !== 2 && <h3>{text(`competition.continental.${confederation}.${cup}`)}</h3>}
      {[...ties].reverse().map((round, index) => (
        <section key={`tie ${index}`}>
          <h3>{roundName(text, final - ties.length + index)}</h3>
          <Results names={names} matches={round} club={club} />
        </section>
      ))}
      {stage?.tables.map((rows, group) => (
        <section key={group}>
          <h3>
            {text('continent.group')} {String.fromCharCode(65 + group)}
          </h3>
          <LeagueTable names={names} rows={rows} up={2} club={club} onClub={onClub} />
        </section>
      ))}
      {cup === 2 &&
        (nations.length === 0 ? (
          <p class="empty">{text('continent.noNations')}</p>
        ) : (
          <ul class="winners">
            {nations.reverse().map(({ year, confederation: where, winner, finalist }) => (
              <li key={year}>
                <time>{year + 1}</time>
                <span>
                  {text(where === null ? 'competition.world' : `competition.nations.${where}`)}
                </span>
                <span>
                  <b>{names.country(winner)}</b> – {names.country(finalist)}
                </span>
              </li>
            ))}
          </ul>
        ))}
    </Page>
  );
}

/** Choice of a confederation. */
export function ConfederationTabs({
  names,
  chosen,
  onChoose,
}: {
  readonly names: Names;
  readonly chosen: Confederation;
  readonly onChoose: (value: Confederation) => void;
}) {
  return (
    <Tabs
      values={CONFEDERATIONS}
      chosen={chosen}
      label={(value) => translate(names.language, `confederation.${value}`)}
      onChoose={onChoose}
    />
  );
}
