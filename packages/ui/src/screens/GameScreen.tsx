import { EMPTY_PACK, readPack, writePack, type ClubEdit, type NamePack } from '@pk/content/pack';
import { WORLD, WORLD_CLUBS, WORLD_COUNTRIES } from '@pk/content/world';
import {
  Career,
  COMPUTER_HAND,
  createCareer,
  createWorld,
  HONOURS_PHASE,
  performanceIn,
  World,
  type Confederation,
  type Drill,
  type Engagement,
  type MatchState,
  type SaveGame,
} from '@pk/core';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { DrillScreen } from '../career/DrillScreen.tsx';
import { OffersPage, TalksPage } from '../career/OffersPage.tsx';
import { PlayerPage } from '../career/PlayerPage.tsx';
import { HallPage, RetiredPage } from '../career/RetiredPage.tsx';
import { TrainingPage } from '../career/TrainingPage.tsx';
import { translate, type Language, type MessageKey } from '../i18n/index.ts';
import type { Fixture } from '../match/fixture.ts';
import { LiveMatch } from '../match/LiveMatch.tsx';
import { ClubPage } from '../world/ClubPage.tsx';
import { ContinentPage } from '../world/ContinentPage.tsx';
import { CountriesPage } from '../world/CountriesPage.tsx';
import { CountryPage } from '../world/CountryPage.tsx';
import { careerFixture } from '../world/fixture.ts';
import { Names } from '../world/names.ts';
import { NewGamePage } from '../world/NewGamePage.tsx';
import { SeasonPage, type LastResult } from '../world/SeasonPage.tsx';
import { SlotsPage } from '../world/SlotsPage.tsx';
import {
  addLegend,
  loadHall,
  loadNames,
  saveGame,
  saveNames,
  type Legend,
  type Slot,
} from '../world/storage.ts';

interface Props {
  readonly language: Language;
  readonly onBack: () => void;
}

const FIRST_YEAR = 2026;
const wantedSeed = new URLSearchParams(location.search).get('seed');

type Place =
  | { readonly page: 'slots' }
  | { readonly page: 'hall'; readonly legends: readonly Legend[] }
  | { readonly page: 'new'; readonly slot: Slot }
  | { readonly page: 'game'; readonly slot: Slot; readonly game: SaveGame };

/** Everything that needs the world: saved games, a new game, and the seasons. */
export function GameScreen({ language, onBack }: Props) {
  const [pack, setPack] = useState<NamePack | null>(null);
  const [place, setPlace] = useState<Place>({ page: 'slots' });
  const [problem, setProblem] = useState(false);
  useEffect(() => {
    void loadNames()
      .then((text) => {
        const result = text === null ? null : readPack(text);
        setPack(result?.ok ? result.pack : EMPTY_PACK);
      })
      .catch(() => {
        // Without a database the game can be played but not saved.
        setPack(EMPTY_PACK);
        setProblem(true);
      });
  }, []);
  const names = useMemo(() => pack && new Names(language, pack), [language, pack]);
  if (!names) return <main class="page" data-screen="loading" />;
  const change = (next: NamePack): void => {
    setPack(next);
    saveNames(writePack(next)).catch(() => setProblem(true));
  };
  const warning = problem && (
    <p class="message warning" role="alert">
      {translate(language, 'save.problem')}
    </p>
  );
  if (place.page === 'slots') {
    return (
      <>
        <SlotsPage
          names={names}
          onOpen={(slot, { game }) => setPlace({ page: 'game', slot, game })}
          onNew={(slot) => setPlace({ page: 'new', slot })}
          onHall={() =>
            void loadHall()
              .catch(() => [])
              .then((legends) => setPlace({ page: 'hall', legends }))
          }
          onBack={onBack}
        />
        {warning}
      </>
    );
  }
  if (place.page === 'hall') {
    return (
      <HallPage names={names} legends={place.legends} onBack={() => setPlace({ page: 'slots' })} />
    );
  }
  if (place.page === 'new') {
    return (
      <NewGamePage
        names={names}
        onStart={(club, person) => {
          const seed = wantedSeed === null ? Date.now() >>> 0 : Number(wantedSeed);
          const world = createWorld(WORLD, seed, FIRST_YEAR);
          // Leagues begin in August or in February. The game starts right before the first round.
          const { country } = world.homeOf(club);
          while (world.phase(country) !== 0) world.advance();
          const career = createCareer(world, person, club);
          const game: SaveGame = { world: world.state, career, match: null };
          setPlace({ page: 'game', slot: place.slot, game });
        }}
        onBack={() => setPlace({ page: 'slots' })}
      />
    );
  }
  return (
    <>
      <Season
        names={names}
        game={place.game}
        onPack={change}
        onSave={(game) =>
          saveGame(place.slot, game).then(
            () => setProblem(false),
            () => setProblem(true),
          )
        }
        onBack={onBack}
      />
      {warning}
    </>
  );
}

type View =
  | { readonly page: 'season' }
  | { readonly page: 'club'; readonly club: number }
  | { readonly page: 'country'; readonly country: number; readonly level: number }
  | { readonly page: 'world' }
  | { readonly page: 'continent' }
  | { readonly page: 'player' }
  | { readonly page: 'training' }
  | { readonly page: 'drill'; readonly drill: Drill }
  | { readonly page: 'offers' }
  | { readonly page: 'talks'; readonly id: number };

interface SeasonProps {
  readonly names: Names;
  readonly game: SaveGame;
  readonly onPack: (pack: NamePack) => void;
  readonly onSave: (game: SaveGame) => Promise<void>;
  readonly onBack: () => void;
}

interface Playing {
  readonly engagement: Engagement;
  readonly fixture: Fixture;
  readonly saved: MatchState | undefined;
}

function Season({ names, game, onPack, onSave, onBack }: SeasonProps) {
  const [career] = useState(() => {
    const { world, career: state } = structuredClone(game);
    return new Career(new World(WORLD, world), state);
  });
  const { world, state } = career;
  const [interrupted, setInterrupted] = useState(game.match);
  const [last, setLast] = useState<LastResult | null>(null);
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [legends, setLegends] = useState<readonly Legend[]>([]);
  /** Pages that were opened one from another. The last one is shown. */
  const [path, setPath] = useState<readonly View[]>([{ page: 'season' }]);
  /** The career changes in place, so the screen is told to look again. */
  const [, setTurn] = useState(0);
  const refresh = (): void => setTurn((count) => count + 1);
  const [confederation, setConfederation] = useState<Confederation>(
    () => world.country(career.country).confederation,
  );
  const { pack } = names;

  const save = (match = interrupted): void => {
    void onSave({ world: world.state, career: state, match });
    refresh();
  };
  useEffect(() => save(), []);
  useEffect(() => {
    if (state.retired) void showLegends(career, names).then(setLegends);
  }, [state.retired]);

  const open = (view: View): void => setPath([...path, view]);
  const close = (): void => setPath(path.slice(0, -1));
  const home = (): void => setPath([{ page: 'season' }]);

  /** Lets weeks pass until something needs him: a match, news, or a decision. */
  const passWeeks = (): void => {
    while (!career.decision && !state.retired) {
      career.advance();
      const ends = world.phase(career.country) === HONOURS_PHASE;
      if (ends || state.news.length > 0 || career.engagements().length > 0) return;
    }
  };

  const forward = (): void => {
    state.news = [];
    passWeeks();
    setInterrupted(null);
    save(null);
  };

  /** After a match: the next one of this week, or the weeks that follow. */
  const finish = (result: LastResult): void => {
    setLast(result);
    setInterrupted(null);
    if (!career.decision && career.engagements().length === 0) passWeeks();
    save(null);
  };

  if (state.retired) {
    return <RetiredPage career={career} names={names} legends={legends} onBack={onBack} />;
  }

  if (playing) {
    const { engagement, fixture, saved } = playing;
    const { knockout } = engagement.appointment;
    return (
      <LiveMatch
        language={names.language}
        fixture={fixture}
        saved={saved}
        nextLabel="match.continue"
        onSave={(matchState) => {
          const match = { engagement, state: structuredClone(matchState) };
          setInterrupted(match);
          save(match);
        }}
        decide={(score) => (knockout ? career.tieOf(engagement, score).penalties : null)}
        onBack={() => {
          // The match goes on later from the last finished moment.
          setPlaying(null);
        }}
        onNext={(match, penalties) => {
          const tie = career.tieOf(engagement, match.state.score);
          const performance = performanceIn(match);
          state.news = [];
          state.penalties = penalties.slice(-5);
          career.finish(engagement, tie, performance);
          setPlaying(null);
          finish({ engagement, tie, performance });
        }}
      />
    );
  }

  const view = path.at(-1) ?? { page: 'season' };
  const openClub = (club: number): void => open({ page: 'club', club });
  switch (view.page) {
    case 'club':
      return (
        <ClubPage
          key={view.club}
          career={career}
          names={names}
          club={view.club}
          onEdit={(club, edit) => onPack(withClub(pack, club, edit))}
          onPlayer={(club, person, name) => {
            const key = `${WORLD_CLUBS[club]?.id}/${person.id}`;
            onPack({ ...pack, players: withEntry(pack.players, key, name) });
          }}
          onCountry={(country, level) => open({ page: 'country', country, level })}
          onBack={close}
        />
      );
    case 'country':
      return (
        <CountryPage
          key={view.country}
          career={career}
          names={names}
          country={view.country}
          level={view.level}
          onClub={openClub}
          onLeagueName={(country, level, name) => {
            const key = `${WORLD_COUNTRIES[country]?.code}/${level + 1}`;
            onPack({ ...pack, leagues: withEntry(pack.leagues, key, name) });
          }}
          onBack={close}
        />
      );
    case 'world':
      return (
        <CountriesPage
          names={names}
          confederation={confederation}
          onConfederation={setConfederation}
          onCountry={(country) => open({ page: 'country', country, level: 0 })}
          onContinent={() => open({ page: 'continent' })}
          onExport={() => download('pixel-career-names.json', writePack(pack))}
          onImport={async (text): Promise<MessageKey> => {
            const result = readPack(text);
            if (!result.ok) return `import.${result.problem}`;
            onPack(result.pack);
            return 'import.done';
          }}
          onBack={close}
        />
      );
    case 'continent':
      return (
        <ContinentPage
          world={world}
          names={names}
          confederation={confederation}
          onClub={openClub}
          onBack={close}
        />
      );
    case 'player':
      return (
        <PlayerPage
          career={career}
          names={names}
          onName={(name) => {
            const words = name.trim().split(/\s+/);
            const lastName = words.pop() ?? '';
            state.person = { ...state.person, name: { first: words.join(' '), last: lastName } };
            save();
          }}
          onTransfer={() => {
            career.requestTransfer();
            save();
          }}
          onRetire={() => {
            career.retire();
            save(null);
          }}
          onBack={close}
        />
      );
    case 'training':
      return (
        <TrainingPage
          career={career}
          names={names}
          onDrill={(drill) => setPath([{ page: 'season' }, { page: 'drill', drill }])}
          onRoutine={(drill) => {
            career.trainByRoutine(drill);
            save();
            home();
          }}
          onRest={() => {
            career.rest();
            save();
            home();
          }}
          onBack={close}
        />
      );
    case 'drill':
      return (
        <DrillScreen
          language={names.language}
          career={career}
          drill={view.drill}
          onDone={(value) => {
            career.train(view.drill, value);
            save();
            home();
          }}
          onBack={home}
        />
      );
    case 'offers':
      return (
        <OffersPage
          career={career}
          names={names}
          onOffer={(id) => open({ page: 'talks', id })}
          onBack={close}
        />
      );
    case 'talks': {
      const offer = career.offer(view.id);
      if (!offer) return null;
      return (
        <TalksPage
          key={`${offer.id} ${offer.rounds}`}
          career={career}
          names={names}
          offer={offer}
          onClub={() => openClub(offer.club)}
          onPropose={(wish) => {
            career.negotiate(offer.id, wish);
            save();
          }}
          onAccept={() => {
            state.news = [];
            career.accept(offer.id);
            setLast(null);
            save();
            home();
          }}
          onDecline={() => {
            career.decline(offer.id);
            save();
            close();
          }}
          onBack={close}
        />
      );
    }
    case 'season':
      return (
        <SeasonPage
          career={career}
          names={names}
          last={last}
          interrupted={interrupted !== null}
          onPlay={(engagement) => {
            const wanted = interrupted?.engagement ?? engagement;
            setPlaying({
              engagement: wanted,
              fixture: careerFixture(career, wanted, names),
              saved: interrupted?.state,
            });
          }}
          onSkip={(engagement) => {
            state.news = [];
            finish({ engagement, ...career.simulate(engagement, COMPUTER_HAND) });
          }}
          onForward={forward}
          onRecover={(plan) => {
            career.recover(plan);
            save();
          }}
          onTraining={() => open({ page: 'training' })}
          onOffers={() => open({ page: 'offers' })}
          onPlayer={() => open({ page: 'player' })}
          onClub={openClub}
          onCountry={(country, level) => open({ page: 'country', country, level })}
          onWorld={() => open({ page: 'world' })}
          onBack={onBack}
        />
      );
  }
}

/** Puts a finished career into the hall of fame and returns everybody in it. */
function showLegends(career: Career, names: Names): Promise<readonly Legend[]> {
  const { person, history, retired, born } = career.state;
  const sum = (key: 'apps' | 'goals'): number =>
    history.reduce((total, line) => total + line[key], 0);
  return addLegend({
    id: `${career.world.state.seed} ${born}`,
    name: names.me(career).full,
    nation: person.nation,
    position: person.position,
    age: retired?.age ?? 0,
    score: retired?.score ?? 0,
    apps: sum('apps'),
    goals: sum('goals'),
  }).catch(() => []);
}

function withEntry(
  entries: Readonly<Record<string, string>>,
  key: string,
  name: string | null,
): Record<string, string> {
  const rest = Object.fromEntries(Object.entries(entries).filter(([each]) => each !== key));
  return name === null ? rest : { ...rest, [key]: name };
}

function withClub(pack: NamePack, club: number, edit: ClubEdit | null): NamePack {
  const id = WORLD_CLUBS[club]?.id ?? '';
  const rest = Object.fromEntries(Object.entries(pack.clubs).filter(([each]) => each !== id));
  return { ...pack, clubs: edit === null ? rest : { ...rest, [id]: edit } };
}

function download(name: string, text: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}
