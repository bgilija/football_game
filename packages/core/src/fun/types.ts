/** Small games of the city, plan section 10.8. Each has its own rules and is played with a thumb. */
export const FUN_GAMES = [
  'karting',
  'bowling',
  'fishing',
  'juggling',
  'basketball',
  'pool',
  'golf',
  'bricks',
  'cooking',
  'drums',
  'chess',
  'futsal',
  'rowing',
  'photos',
  'drone',
  'quiz',
] as const;
export type FunName = (typeof FUN_GAMES)[number];

/** What happens in a small game. Sounds and vibration follow from it. */
export type FunEvent =
  | { readonly type: 'light' | 'go' | 'bump' | 'grass' | 'boost' | 'overtake' | 'finish' }
  | { readonly type: 'roll' | 'gutter' | 'pin' | 'strike' | 'spare' }
  | { readonly type: 'cast' | 'splash' | 'nibble' | 'bite' | 'hooked' | 'escape' | 'snap' }
  | { readonly type: 'landed'; readonly fish: string; readonly grams: number }
  | { readonly type: 'kick' | 'swing' | 'star' | 'combo' | 'drop' }
  | { readonly type: 'throw' | 'ring' | 'bounce' | 'cue' | 'click' | 'cushion' | 'potted' | 'foul' }
  | { readonly type: 'basket'; readonly clean: boolean }
  | { readonly type: 'putt' | 'holed' | 'brick' }
  | { readonly type: 'pour' | 'ready' | 'turn' | 'served' | 'plate' | 'burnt' | 'beat' }
  | { readonly type: 'drum'; readonly drum: number }
  | { readonly type: 'oar' }
  | { readonly type: 'photo'; readonly points: number }
  | { readonly type: 'over' };

export type Tell = (event: FunEvent) => void;

export interface FunGame {
  readonly name: FunName;
  /** Null while it goes on, then what was reached: seconds, points or grams. */
  readonly result: number | null;
  /** 0-1 of the time that is left, or null when nobody is in a hurry. */
  readonly timeLeft: number | null;
}
