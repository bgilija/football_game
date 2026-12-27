import clubs from './clubs.json' with { type: 'json' };
import surnames from './surnames.json' with { type: 'json' };

export interface ClubName {
  readonly name: string;
  /** Three letters for the scoreboard. */
  readonly short: string;
}

/** Invented clubs from invented towns for the quick match. */
export const CLUBS: readonly ClubName[] = clubs;

/** Common surnames, used without first names. */
export const SURNAMES: readonly string[] = surnames;

export * from './look.ts';
export { SYMBOLS } from './symbols.ts';
