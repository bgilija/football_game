import { drawIcon, type PictureName } from '@pk/game/icons';
import { useEffect, useRef } from 'preact/hooks';

export type { PictureName } from '@pk/game/icons';

interface Props {
  readonly name: PictureName;
  /** small beside a line of text, row in a list, tile on a button of its own, huge for a prize. */
  readonly size?: 'small' | 'row' | 'tile' | 'huge';
}

/** A coloured picture that says what a line or a button is about. */
export function Picture({ name, size = 'small' }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) drawIcon(canvas.current, name);
  }, [name]);
  return <canvas class={`picture ${size}`} ref={canvas} data-picture={name} aria-hidden="true" />;
}
