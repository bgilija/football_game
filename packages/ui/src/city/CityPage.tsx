import type { Career, PlaceName } from '@pk/core';
import { visitsOf } from '@pk/core';
import { CITY_HEIGHT, citySpots, drawCity, driveThrough } from '@pk/game/city';
import { useEffect, useRef, useState } from 'preact/hooks';
import { format, translate, type MessageKey } from '../i18n/index.ts';
import { Picture } from '../Picture.tsx';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';
import { themeOf, townName, townSeed } from './words.ts';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly onPlace: (place: PlaceName) => void;
  readonly onBack: () => void;
}

/** CSS pixels for every pixel of the map. */
const ZOOM = 2;

/** The map of the city where he lives, plan section 10.8. */
export function CityPage({ career, names, onPlace, onBack }: Props) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const map = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLCanvasElement>(null);
  const cars = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const theme = themeOf(career);
  const seed = townSeed(career);
  useEffect(() => {
    if (!map.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.ceil(entry.contentRect.width / ZOOM));
    });
    observer.observe(map.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (width === 0 || !ground.current || !cars.current) return;
    drawCity(ground.current, theme, width, seed);
    return driveThrough(cars.current, width, seed);
  }, [width, theme, seed]);
  const size = { width: `${width * ZOOM}px` };
  const { life } = career;
  const { left } = life.state.actions;
  return (
    <Page language={names.language} name="city" title={townName(career)} onBack={onBack}>
      <p class="empty">
        <b data-actions={left}>{format(names.language, 'life.actions', { count: String(left) })}</b>
        <br />
        {text('city.about')}
      </p>
      <div class="city" ref={map} style={{ height: `${CITY_HEIGHT * ZOOM}px` }} data-theme={theme}>
        <canvas ref={ground} style={size} aria-hidden="true" />
        <canvas ref={cars} style={size} aria-hidden="true" />
        {width > 0 &&
          citySpots(width).map(({ place, x, y, width: wide, height }) => {
            const closed = life.lockOf(place) !== null;
            const game = visitsOf(place).some((visit) => visit.game !== null);
            return (
              <button
                key={place}
                type="button"
                class={closed ? 'closed' : ''}
                data-place={place}
                style={{
                  left: `${x * ZOOM}px`,
                  top: `${y * ZOOM}px`,
                  width: `${wide * ZOOM}px`,
                  height: `${height * ZOOM}px`,
                }}
                onClick={() => onPlace(place)}
              >
                {(closed || game) && <Picture name={closed ? 'lock' : 'gamepad'} />}
                <span>{text(`place.${place}`)}</span>
              </button>
            );
          })}
      </div>
    </Page>
  );
}
