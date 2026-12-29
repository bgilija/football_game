import { itemsOf } from '@pk/content/life';
import { seedFromText, type Career, type Contact, type ItemData } from '@pk/core';
import { drawPerson, drawPortrait, faceOf, paintOf, type Face } from '@pk/game/people';
import { drawThing } from '@pk/game/things';
import { drawRoom, type RoomStyle } from '@pk/game/room';
import { useEffect, useRef } from 'preact/hooks';
import { ITEM_INFO } from '@pk/content/life';
import { contactFace, moodFace, myFace, myOutfit } from './words.ts';

interface PortraitProps {
  readonly face: Face;
  readonly mood?: number;
  readonly shirt?: number;
  readonly large?: boolean;
}

export function Portrait({ face, mood = 0, shirt = 0x3d6fd6, large }: PortraitProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) drawPortrait(canvas.current, face, shirt, 0x4f7a5c, mood);
  });
  return <canvas class={`portrait ${large ? 'large' : ''}`} ref={canvas} aria-hidden="true" />;
}

const SHIRTS = { coach: 0x2b2b33, agent: 0xf4f1de, partner: 0x7a5cc2 } as const;

export function ContactPortrait({
  contact,
  relation,
  large = false,
}: {
  readonly contact: Contact;
  readonly relation: number;
  readonly large?: boolean;
}) {
  const role = (['coach', 'agent', 'partner'] as const).find((each) => contact.id.startsWith(each));
  return (
    <Portrait
      face={contactFace(contact)}
      mood={moodFace(relation)}
      shirt={role ? SHIRTS[role] : 0xd1495b}
      large={large}
    />
  );
}

export function MyPicture({ career }: { readonly career: Career }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) drawPerson(canvas.current, myFace(career), myOutfit(career));
  });
  return <canvas class="my-picture" ref={canvas} aria-hidden="true" />;
}

const furnitureRank = new Map<string, number>();
for (const kind of new Set(itemsOf('home').map((item) => item.kind))) {
  itemsOf('home')
    .filter((item) => item.kind === kind)
    .forEach(({ id }, rank) => furnitureRank.set(id, rank));
}

export function RoomPicture({ career }: { readonly career: Career }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { life } = career;
  useEffect(() => {
    if (!canvas.current) return;
    const { worn, owned } = life.state;
    const things = Object.values(worn).map((id) => life.item(id));
    const look = ({ id, kind }: { id: string; kind: string }) => ({
      kind,
      color: ITEM_INFO.get(id)?.color ?? 'grey',
      rank: furnitureRank.get(id) ?? 0,
    });
    const home = worn['residence'];
    drawRoom(
      canvas.current,
      home === undefined ? 'lodgings' : (life.item(home).kind as RoomStyle),
      things.filter(({ category }) => category === 'home').map(look),
      owned
        .map(({ id }) => life.item(id))
        .filter(({ category }) => category === 'pets')
        .map(look),
    );
  });
  return <canvas class="room" ref={canvas} aria-hidden="true" />;
}

/** A small picture of a thing in its own colour. People who can be hired show their face. */
export function Thing({ item }: { readonly item: ItemData }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { id, kind, category } = item;
  useEffect(() => {
    if (!canvas.current || category === 'staff') return;
    drawThing(canvas.current, kind, paintOf(ITEM_INFO.get(id)?.color ?? 'grey'));
  }, [id]);
  if (category === 'staff') {
    return <Portrait face={faceOf(seedFromText(id), id === 'w04')} mood={1} shirt={0x4fb3bf} />;
  }
  return <canvas class="thing" ref={canvas} aria-hidden="true" />;
}

/** One kind of thing in a menu. */
export function KindPicture({ kind, color }: { readonly kind: string; readonly color: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) drawThing(canvas.current, kind, paintOf(color));
  }, [kind, color]);
  return <canvas class="thing large" ref={canvas} aria-hidden="true" />;
}
