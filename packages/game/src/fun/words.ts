import { figures, type Screen } from './canvas.ts';

interface Word {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly color: number;
  readonly size: number;
  age: number;
}

/** Points that fly up from where they were made. Places are shares of the screen. */
export class Words {
  #all: Word[] = [];

  say(text: string, x: number, y: number, color: number, size = 4): void {
    this.#all.push({ text, x, y, color, size, age: 0 });
  }

  draw(screen: Screen, seconds: number): void {
    for (const word of this.#all) {
      word.age += seconds;
      figures(
        screen,
        word.text,
        word.x * screen.width,
        word.y * screen.height - word.age * 46,
        word.size,
        word.color,
        Math.max(0, Math.min(1, 2 - word.age * 2)),
      );
    }
    this.#all = this.#all.filter(({ age }) => age < 1);
  }
}
