/** Words that clubs add to their names and that tell nothing about who they are. */
const FILLER = new Set(
  `fc fk sc ac cf cd sd ud ca afc cfc sv vfb vfl tsv fsv ssv sk nk hnk ofk rfk gfk kf bk if ik ff gd ad us as ss rc
  sporting_club club clube futbol football futebol fussball calcio de do da of the ec se cr aa`.split(
    /\s+/,
  ),
);
const SPECIAL: Readonly<Record<string, string>> = {
  đ: 'd',
  ø: 'o',
  ł: 'l',
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
  ı: 'i',
  ð: 'd',
  þ: 'th',
  ħ: 'h',
  ə: 'e',
};

/** Small letters without accents, spaces and abbreviations such as FC and FK. */
export function normalize(name: string): string {
  const plain = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^ -~]/g, (letter) => SPECIAL[letter] ?? letter);
  const words = plain.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const telling = words.filter((word) => !FILLER.has(word) && !/^\d+$/.test(word));
  return (telling.length > 0 ? telling : words).join('');
}

/** Whether two words differ in at most `limit` letters (Levenshtein). */
export function within(a: string, b: string, limit: number): boolean {
  if (Math.abs(a.length - b.length) > limit) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    let least = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = Math.min(
        (row[j] ?? 0) + 1,
        (next[j - 1] ?? 0) + 1,
        (row[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      next.push(cost);
      least = Math.min(least, cost);
    }
    if (least > limit) return false;
    row = next;
  }
  return (row[b.length] ?? limit + 1) <= limit;
}

export const LIMIT = 2;

/** The letters of a word as bits, to tell most different words apart without comparing them. */
function lettersOf(word: string): number {
  let bits = 0;
  for (let i = 0; i < word.length; i++) bits |= 1 << (word.charCodeAt(i) % 31);
  return bits;
}

function countBits(bits: number): number {
  let count = 0;
  for (let rest = bits; rest !== 0; rest &= rest - 1) count++;
  return count;
}

interface Known {
  readonly name: string;
  readonly letters: number;
}

/** Answers whether a name is too near to one of a long list. */
export class NameGuard {
  readonly #byLength = new Map<number, Known[]>();
  readonly #names: ReadonlySet<string>;

  /** @param names already normalized */
  constructor(names: Iterable<string>) {
    this.#names = new Set([...names].filter((name) => name.length > 3));
    for (const name of this.#names) {
      const same = this.#byLength.get(name.length) ?? [];
      same.push({ name, letters: lettersOf(name) });
      this.#byLength.set(name.length, same);
    }
  }

  /** The real name that is too near, or null. */
  match(name: string): string | null {
    const wanted = normalize(name);
    if (this.#names.has(wanted)) return wanted;
    const letters = lettersOf(wanted);
    for (let length = wanted.length - LIMIT; length <= wanted.length + LIMIT; length++) {
      for (const real of this.#byLength.get(length) ?? []) {
        // One change removes at most one letter from a word and adds at most one.
        if (countBits(letters ^ real.letters) > 2 * LIMIT) continue;
        if (within(wanted, real.name, LIMIT)) return real.name;
      }
    }
    return null;
  }
}
