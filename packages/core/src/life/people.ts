import { clamp } from '../dmath.ts';
import { mixSeed, Rng } from '../rng.ts';
import type { Person } from '../world/people.ts';
import { TRAITS, type Contact, type Memory, type Trait } from './types.ts';

/** How a trait changes what somebody feels: pleasure, anger, and how fast both are forgotten. */
const CHARACTER: Readonly<
  Record<Trait, { readonly joy: number; readonly anger: number; readonly fade: number }>
> = {
  warm: { joy: 1.2, anger: 0.9, fade: 0.9 },
  strict: { joy: 0.9, anger: 1.35, fade: 1 },
  loyal: { joy: 1.05, anger: 0.9, fade: 0.6 },
  proud: { joy: 0.95, anger: 1.25, fade: 1 },
  funny: { joy: 1.15, anger: 0.9, fade: 1 },
  ambitious: { joy: 1.1, anger: 1.15, fade: 1.1 },
  patient: { joy: 1, anger: 0.7, fade: 0.9 },
  jealous: { joy: 1, anger: 1.2, fade: 1.4 },
  thrifty: { joy: 0.95, anger: 1.05, fade: 1 },
  generous: { joy: 1.15, anger: 0.95, fade: 0.9 },
  nervous: { joy: 1.1, anger: 1.2, fade: 1.2 },
  forgiving: { joy: 1, anger: 0.75, fade: 0.8 },
};

const product = (contact: Contact, key: 'joy' | 'anger' | 'fade'): number =>
  contact.traits.reduce((all, trait) => all * CHARACTER[trait][key], 1);

/** What a change of a relation becomes with this person. */
export function feel(contact: Contact, change: number): number {
  return change * product(contact, change > 0 ? 'joy' : 'anger');
}

export function fadeOf(contact: Contact): number {
  return product(contact, 'fade');
}

/** Plan section 10.2 asks for at least ten. */
export const MEMORIES = 12;
const YEAR = 52;

/** Strength with which something is still remembered. Old anger of a forgiving man is gone. */
function strengthOf(contact: Contact, { mood, week }: Memory, now: number): number {
  const years = (now - week) / YEAR;
  const speed = mood < 0 && contact.traits.includes('forgiving') ? 2 : 1;
  return mood / (1 + years * 0.6 * speed);
}

/** Good and bad memories together, -15 to 15. The relation always drifts towards them. */
export function moodOf(contact: Contact, now: number): number {
  const sum = contact.memories.reduce((all, each) => all + strengthOf(contact, each, now), 0);
  return clamp(sum * 1.6, -15, 15);
}

/** The memory that somebody would mention first. */
export function strongestMemory(contact: Contact, now: number): Memory | null {
  const weight = (memory: Memory): number => Math.abs(strengthOf(contact, memory, now));
  return contact.memories.reduce<Memory | null>(
    (best, each) => (best === null || weight(each) >= weight(best) ? each : best),
    null,
  );
}

/** Keeps the newest ones and those that matter most. */
export function remember(contact: Contact, id: string, mood: number, now: number): void {
  const others = contact.memories.filter((memory) => memory.id !== id);
  const all = [...others, { id, week: now, mood }];
  if (all.length > MEMORIES) {
    const old = all.slice(0, -4);
    const least = old.reduce((a, b) =>
      Math.abs(strengthOf(contact, b, now)) < Math.abs(strengthOf(contact, a, now)) ? b : a,
    );
    all.splice(all.indexOf(least), 1);
  }
  contact.memories = all;
}

const pickTraits = (rng: Rng): Trait[] => rng.shuffle(TRAITS).slice(0, 3);

/** Somebody new, always the same for the same place in the world. */
export function meet(seed: number, id: string, country: number, woman: boolean): Contact {
  const rng = Rng.fromSeed(mixSeed(seed, 80)).fork(id);
  return {
    id,
    country,
    first: rng.uint32(),
    last: rng.uint32(),
    woman,
    traits: pickTraits(rng),
    memories: [],
  };
}

/** A teammate from the squad. Names come from him, the character from his place in the world. */
export function befriend(seed: number, club: number, country: number, person: Person): Contact {
  const id = `${club}/${person.id}`;
  const { traits } = meet(seed, id, country, false);
  const { first, last } = person;
  return { id, country, first, last, woman: false, traits, memories: [] };
}

/** Coaches stay for three to five seasons, whatever he does. */
export function coachId(seed: number, club: number, season: number): string {
  const rng = Rng.fromSeed(mixSeed(seed, 81, club));
  const years = rng.int(3, 5);
  return `coach ${club}.${Math.floor((season + 1000 + rng.int(0, years - 1)) / years)}`;
}
