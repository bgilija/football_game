import { EMPTY_PACK, readPack, writePack, type ClubEdit, type NamePack } from '@pk/content/pack';
import { LIFE } from '@pk/content/life';
import { WORLD, WORLD_CLUBS, WORLD_COUNTRIES } from '@pk/content/world';
import {
  Career,
  COMPUTER_HAND,
  createCareer,
  createWorld,
  mixSeed,
  performanceIn,
  VISITS,
  World,
  type Category,
  type Confederation,
  type Drill,
  type Engagement,
  type FunName,
  type MatchState,
  type PlaceName,
  type SaveGame,
} from '@pk/core';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { giveFile } from '../app/files.ts';
import { ArcadePage } from '../city/ArcadePage.tsx';
import { CityPage } from '../city/CityPage.tsx';
import { FunScreen } from '../city/FunScreen.tsx';
import { PlacePage } from '../city/PlacePage.tsx';
import { themeOf } from '../city/words.ts';
import { DrillScreen } from '../career/DrillScreen.tsx';
import { OffersPage, TalksPage } from '../career/OffersPage.tsx';
import { PlayerPage } from '../career/PlayerPage.tsx';
import { HallPage, RetiredPage } from '../career/RetiredPage.tsx';
import { TrainingPage } from '../career/TrainingPage.tsx';
import { translate, type Language, type MessageKey } from '../i18n/index.ts';
import { EventPage } from '../life/EventPage.tsx';
import { HobbiesPage } from '../life/HobbiesPage.tsx';
import { HomePage, WardrobePage } from '../life/HomePage.tsx';
import { JourneysPage } from '../life/JourneysPage.tsx';
import { LifePage, type LifePlace } from '../life/LifePage.tsx';
import { MoneyPage } from '../life/MoneyPage.tsx';
import { PaperPage } from '../life/PaperPage.tsx';
import { PeoplePage } from '../life/PeoplePage.tsx';
import { CategoryPage, ShopPage } from '../life/ShopPage.tsx';
import { SponsorsPage } from '../life/SponsorsPage.tsx';
import { WeekPage } from '../life/WeekPage.tsx';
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
  | { readonly page: 'week' }
  | { readonly page: 'event' }
  | { readonly page: 'life' }
  | { readonly page: LifePlace }
  | { readonly page: 'place'; readonly place: PlaceName }
  | {
      readonly page: 'fun';
      readonly game: FunName;
      readonly entered: boolean;
      readonly seed: number;
    }
  | { readonly page: 'category'; readonly category: Category; readonly mine: boolean }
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
    return new Career(new World(WORLD, world), state, LIFE);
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

  /** Ends the week, unless somebody still waits for an answer. */
  const forward = (): void => {
    if (career.decision || state.retired) return;
    state.news = [];
    career.advance();
    setInterrupted(null);
    save(null);
  };

  /** After a match: what is left of this week, or the next one when nothing is. */
  const finish = (result: Omit<LastResult, 'week'>): void => {
    setLast({ ...result, week: career.now });
    setInterrupted(null);
    const over = career.engagements().length === 0 && career.life.state.actions.left === 0;
    if (over && !career.decision && !state.retired) career.advance();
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
          onExport={() => void giveFile('pixel-career-names.json', writePack(pack))}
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
    case 'week':
      return (
        <WeekPage
          career={career}
          names={names}
          onAct={(action) => {
            career.life.act(action);
            save();
          }}
          onTraining={() => open({ page: 'training' })}
          onSuggest={() => {
            career.life.suggest();
            save();
          }}
          onCity={() => open({ page: 'city' })}
          onHobbies={() => open({ page: 'hobbies' })}
          onJourneys={() => open({ page: 'journeys' })}
          onProposal={({ kind, id }) => {
            if (kind === 'hobby') open({ page: 'hobbies' });
            else {
              const place = VISITS.find((visit) => visit.id === id)?.place;
              if (place) open({ page: 'place', place });
            }
          }}
          onBack={close}
        />
      );
    case 'event':
      return <EventPage career={career} names={names} onAnswer={() => save()} onBack={home} />;
    case 'life':
      return (
        <LifePage
          career={career}
          names={names}
          onOpen={(place) => open({ page: place })}
          onBack={close}
        />
      );
    case 'city':
      return (
        <CityPage
          career={career}
          names={names}
          onPlace={(place) => open({ page: 'place', place })}
          onBack={close}
        />
      );
    case 'place':
      return (
        <PlacePage
          key={view.place}
          career={career}
          names={names}
          place={view.place}
          onVisit={({ id }) => {
            career.life.visit(id);
            save();
          }}
          onGame={({ id, game }) => {
            if (!game || !career.life.visit(id)) return;
            // Saved before it begins, so that a bad start cannot be undone by closing the app.
            save();
            const seed = mixSeed(world.state.seed, 91, career.now);
            setPath([...path.slice(0, -1), { page: 'fun', game, entered: true, seed }]);
          }}
          onBack={close}
        />
      );
    case 'hobbies':
      return (
        <HobbiesPage
          career={career}
          names={names}
          onPractise={(hobby) => {
            career.life.practise(hobby);
            save();
          }}
          onBack={close}
        />
      );
    case 'journeys':
      return (
        <JourneysPage
          career={career}
          names={names}
          onTravel={(journey, companion) => {
            const gone = career.life.travel(journey, companion);
            save();
            return gone;
          }}
          onEvent={() => setPath([{ page: 'season' }, { page: 'event' }])}
          onBack={close}
        />
      );
    case 'arcade':
      return (
        <ArcadePage
          career={career}
          names={names}
          onGame={(game) => open({ page: 'fun', game, entered: false, seed: Date.now() >>> 0 })}
          onBack={close}
        />
      );
    case 'fun': {
      const record = career.life.state.city.games[view.game];
      return (
        <FunScreen
          key={view.game}
          language={names.language}
          game={view.game}
          theme={themeOf(career)}
          seed={view.seed}
          entered={view.entered}
          best={record && record.played > 0 ? record.best : null}
          onOver={(result) => {
            const end = career.life.finishGame(view.game, result, view.entered);
            save();
            return end;
          }}
          onDone={close}
        />
      );
    }
    case 'people':
      return <PeoplePage career={career} names={names} onBack={close} />;
    case 'paper':
      return <PaperPage career={career} names={names} onBack={close} />;
    case 'money':
      return (
        <MoneyPage
          career={career}
          names={names}
          onSupport={(support) => {
            career.life.state.support = support;
            save();
          }}
          onRescue={(way) => {
            career.life.rescue(way);
            save();
          }}
          onSell={() => open({ page: 'shop' })}
          onBack={close}
        />
      );
    case 'sponsors':
      return (
        <SponsorsPage
          career={career}
          names={names}
          onSign={(sponsor) => {
            career.life.sign(sponsor);
            save();
          }}
          onRefuse={(sponsor) => {
            career.life.refuse(sponsor);
            save();
          }}
          onBack={close}
        />
      );
    case 'shop':
      return (
        <ShopPage
          career={career}
          names={names}
          onCategory={(category) => open({ page: 'category', category, mine: false })}
          onBack={close}
        />
      );
    case 'home':
      return (
        <HomePage
          career={career}
          names={names}
          onCategory={(category, mine) => open({ page: 'category', category, mine })}
          onBack={close}
        />
      );
    case 'wardrobe':
      return (
        <WardrobePage
          career={career}
          names={names}
          onCategory={(category, mine) => open({ page: 'category', category, mine })}
          onBack={close}
        />
      );
    case 'category':
      return (
        <CategoryPage
          key={view.category}
          career={career}
          names={names}
          category={view.category}
          mine={
            view.mine &&
            career.life.state.owned.some(
              ({ id }) => career.life.item(id).category === view.category,
            )
          }
          onChange={() => save()}
          onBack={close}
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
          onWeek={() => open({ page: 'week' })}
          onEvent={() => open({ page: 'event' })}
          onLife={() => open({ page: 'life' })}
          onPaper={() => open({ page: 'paper' })}
          onMoney={() => open({ page: 'money' })}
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
