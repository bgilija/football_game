import { drawResultPicture, type Mood } from '@pk/game/picture';
import { useEffect, useRef } from 'preact/hooks';

/** The players after the final whistle. They stand still for people who prefer less motion. */
export function ResultPicture({ mood }: { readonly mood: Mood }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let frame = 0;
    const draw = (): void => {
      if (canvas.current) drawResultPicture(canvas.current, mood, frame++);
    };
    draw();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(draw, 320);
    return () => clearInterval(timer);
  }, [mood]);
  return <canvas class="result-picture" ref={canvas} aria-hidden="true" />;
}
