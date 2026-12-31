import { COLOR, css } from './palette.ts';
import { darker, PAINTS } from './people.ts';

/** Colours that pictures share, besides the paints of clothes and things. */
export const INK = {
  ...PAINTS,
  dark: 0x3a3f4a,
  steel: 0xc3ccd2,
  sky: 0x8fc7e8,
  leaf: 0x7fc77a,
  skin: 0xe0ac7e,
  hair: 0x3b2417,
  wood: 0xb07a48,
  amber: 0xc8922e,
  sand: 0xe6cf95,
  sea: 0x3f8fc4,
} as const;

/** What a picture is drawn with. */
export type Pen = Pick<CanvasRenderingContext2D, 'fillRect'> & { fillStyle: unknown };

/** Pixels to each side, without the dark edge. */
const GRID = 24;
const lighter = (color: number): number =>
  [16, 8, 0].reduce((all, shift) => {
    const part = (color >> shift) & 255;
    return all | (Math.round(part + (255 - part) * 0.3) << shift);
  }, 0);

/**
 * A pen for small pictures. Shapes cover each other in the order in which they are drawn.
 * A pixel belongs to a shape when its middle lies inside, so that halves make sense.
 */
export class Brush {
  readonly #width: number;
  readonly #height: number;
  readonly #pixels: (number | null)[];

  constructor(width = GRID, height = width) {
    this.#width = width;
    this.#height = height;
    this.#pixels = Array.from({ length: width * height }, () => null);
  }

  #fill(color: number | null, inside: (x: number, y: number) => boolean): void {
    for (let y = 0; y < this.#height; y++) {
      for (let x = 0; x < this.#width; x++) {
        if (inside(x + 0.5, y + 0.5)) this.#pixels[y * this.#width + x] = color;
      }
    }
  }

  #at(x: number, y: number): number | null {
    const outside = x < 0 || y < 0 || x >= this.#width || y >= this.#height;
    return outside ? null : (this.#pixels[y * this.#width + x] ?? null);
  }

  /** A box. Without a colour it is cut out, like all the other shapes. */
  box(color: number | null, x: number, y: number, w: number, h: number): void {
    this.#fill(color, (px, py) => px >= x && py >= y && px < x + w && py < y + h);
  }

  /** An ellipse, or a part of it above the line `until`. */
  oval(color: number | null, x: number, y: number, rx: number, ry = rx, until = Infinity): void {
    this.#fill(color, (px, py) => ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2 <= 1 && py < until);
  }

  ring(color: number, x: number, y: number, outer: number, inner: number): void {
    this.#fill(color, (px, py) => {
      const away = Math.hypot(px - x, py - y);
      return away <= outer && away > inner;
    });
  }

  /** Any shape from its corners: x, y, x, y and so on. */
  shape(color: number | null, ...corners: readonly number[]): void {
    this.#fill(color, (px, py) => {
      let inside = false;
      for (let i = 0; i < corners.length; i += 2) {
        const [ax = 0, ay = 0] = corners.slice(i, i + 2);
        const [bx = 0, by = 0] = corners.slice((i + 2) % corners.length);
        if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
      }
      return inside;
    });
  }

  line(color: number | null, ax: number, ay: number, bx: number, by: number, width = 1.5): void {
    const long = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
    this.#fill(color, (px, py) => {
      const share = Math.min(
        1,
        Math.max(0, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / long),
      );
      return Math.hypot(px - ax - share * (bx - ax), py - ay - share * (by - ay)) <= width / 2;
    });
  }

  /** Pixels one by one, a space for none. Good for eyes, letters and small signs. */
  dots(color: number, x: number, y: number, ...rows: readonly string[]): void {
    rows.forEach((row, dy) => {
      [...row].forEach((sign, dx) => {
        if (sign !== ' ') this.box(color, x + dx, y + dy, 1, 1);
      });
    });
  }

  /** The picture alone on a canvas, which gets its size. */
  paint(canvas: HTMLCanvasElement): void {
    canvas.width = this.#width + 2;
    canvas.height = this.#height + 2;
    const g = canvas.getContext('2d');
    if (g) this.stamp(g, 0, 0);
  }

  /** Light from the upper left on the rim, and a dark edge around everything. */
  stamp(g: Pen, atX: number, atY: number): void {
    for (let y = -1; y <= this.#height; y++) {
      for (let x = -1; x <= this.#width; x++) {
        const color = this.#at(x, y);
        const [left, right] = [this.#at(x - 1, y), this.#at(x + 1, y)];
        const [above, below] = [this.#at(x, y - 1), this.#at(x, y + 1)];
        if (color === null) {
          if ([left, right, above, below].every((each) => each === null)) continue;
          g.fillStyle = css(COLOR.night);
        } else if (below === null || right === null) g.fillStyle = css(darker(color, 0.8));
        else if (above === null || left === null) g.fillStyle = css(lighter(color));
        else g.fillStyle = css(color);
        g.fillRect(atX + x + 1, atY + y + 1, 1, 1);
      }
    }
  }
}
