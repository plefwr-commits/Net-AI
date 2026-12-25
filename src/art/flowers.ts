// Women part 2: the flowers, as outlines. A petal is one closed curve pointing
// up; a flower is rings of petals turned around its middle. The points are worked
// out here, so the drawings are plain paths that look the same on every phone.

import type { Bloom } from '@core/kindness.ts';

export interface PetalRing {
  /** How long and how wide the petals are (in the drawing's own units), how many, and how far the ring is turned (degrees). */
  long: number;
  wide: number;
  count: number;
  turn: number;
}

/** The peony, outside in. Its outer petals reach 50 from the middle. */
export const PEONY_RINGS: readonly PetalRing[] = [
  { long: 50, wide: 24, count: 8, turn: 0 },
  { long: 39, wide: 19, count: 7, turn: 20 },
  { long: 28, wide: 14, count: 6, turn: 8 },
  { long: 17, wide: 9, count: 5, turn: 30 },
];
export const PEONY_REACH = 50;
/** The gold middle of the peony. */
export const PEONY_EYE = 4.5;

const DAISY: PetalRing = { long: 44, wide: 9, count: 13, turn: 0 };

interface Place {
  x: number;
  y: number;
  scale: number;
  /** Degrees, clockwise. */
  turn: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Moves a drawing to its place: every point is turned, sized and shifted. */
function draw(commands: readonly (readonly [string, ...number[]])[], { x, y, scale, turn }: Place): string {
  const a = (turn * Math.PI) / 180;
  const cos = Math.cos(a) * scale;
  const sin = Math.sin(a) * scale;
  return commands
    .map(([command, ...points]) => {
      const out: number[] = [];
      for (let i = 0; i < points.length; i += 2) out.push(round(x + points[i] * cos - points[i + 1] * sin), round(y + points[i] * sin + points[i + 1] * cos));
      return command + out.join(' ');
    })
    .join('');
}

/** One petal: round shoulders and a small dip at the tip, like a peony's. */
const petal = (l: number, w: number) =>
  [
    ['M', 0, 0],
    ['C', -w * 0.9, -l * 0.25, -w * 1.15, -l * 0.8, -w * 0.5, -l * 0.97],
    ['C', -w * 0.25, -l * 1.03, -w * 0.08, -l * 0.98, 0, -l * 0.93],
    ['C', w * 0.08, -l * 0.98, w * 0.25, -l * 1.03, w * 0.5, -l * 0.97],
    ['C', w * 1.15, -l * 0.8, w * 0.9, -l * 0.25, 0, 0],
    ['Z'],
  ] as const;

/** A ring's petals one by one, so each lies over the one before it. */
export function ringPetals(ring: PetalRing, place: Place): string[] {
  return Array.from({ length: ring.count }, (_, i) => draw(petal(ring.long, ring.wide), { ...place, turn: place.turn + ring.turn + (i * 360) / ring.count }));
}

/** A leaf from its stem end, and its veins. */
export function leafPaths(place: Place): { leaf: string; veins: string } {
  return {
    leaf: draw([['M', 0, 0], ['C', -16, -18, -14, -44, 0, -62], ['C', 14, -44, 16, -18, 0, 0], ['Z']], place),
    veins: draw([['M', 0, 0], ['L', 0, -50], ['M', 0, -16], ['L', -6, -24], ['M', 0, -16], ['L', 6, -24], ['M', 0, -30], ['L', -5, -38], ['M', 0, -30], ['L', 5, -38]], place),
  };
}

/** A tulip: two petals behind, one in front. */
function tulipPaths(place: Place): { back: string; front: string } {
  return {
    back: draw(
      [
        ['M', 0, 26], ['C', -30, 24, -30, -14, -24, -38], ['C', -14, -30, -6, -22, 0, -10], ['C', 6, -22, 14, -30, 24, -38], ['C', 30, -14, 30, 24, 0, 26], ['Z'],
      ],
      place,
    ),
    front: draw([['M', 0, 26], ['C', -20, 14, -18, -22, 0, -42], ['C', 18, -22, 20, 14, 0, 26], ['Z']], place),
  };
}

/** One fill of a flower: which of its paints, outside in. */
export interface BloomPart {
  paint: 'outer' | 'middle' | 'inner' | 'eye';
  d: string;
}

const circle = (x: number, y: number, r: number) => `M${round(x - r)} ${round(y)}a${round(r)} ${round(r)} 0 1 0 ${round(r * 2)} 0a${round(r)} ${round(r)} 0 1 0 ${round(-r * 2)} 0Z`;

export function bloomParts(bloom: Bloom, place: Place): BloomPart[] {
  const { x, y, scale } = place;
  if (bloom === 'tulip') {
    const t = tulipPaths(place);
    return [
      { paint: 'middle', d: t.back },
      { paint: 'outer', d: t.front },
    ];
  }
  if (bloom === 'daisy') {
    return [
      ...ringPetals(DAISY, place).map((d) => ({ paint: 'outer' as const, d })),
      { paint: 'eye', d: circle(x, y, 12 * scale) },
    ];
  }
  return [
    ...(['outer', 'middle', 'inner'] as const).flatMap((paint, i) => ringPetals(PEONY_RINGS[i], place).map((d) => ({ paint, d }))),
    { paint: 'eye', d: circle(x, y, 9 * scale) },
  ];
}

// ---------- the bouquet

/** The drawing's own width and height. */
export const BOUQUET_GRID = 160;

/** One small flower for a day on Progress: few, wide petals, so it still reads as a flower at the size of a fingertip. */
export const DAY_FLOWER_GRID = 104;
const DAY_PLACE: Place = { x: 52, y: 52, scale: 1, turn: 0 };
export const DAY_FLOWER: readonly BloomPart[] = [
  ...ringPetals({ long: 49, wide: 25, count: 6, turn: 0 }, DAY_PLACE).map((d): BloomPart => ({ d, paint: 'outer' })),
  ...ringPetals({ long: 28, wide: 15, count: 6, turn: 30 }, DAY_PLACE).map((d): BloomPart => ({ d, paint: 'inner' })),
  { d: circle(DAY_PLACE.x, DAY_PLACE.y, 9), paint: 'eye' },
];
/** Where the stems are tied. */
const TIE = { x: 80, y: 122 };

/** Where each flower goes, in the order they arrive: a full middle first, then out to the sides. */
const SPOTS: readonly Place[] = [
  { x: 80, y: 58, scale: 0.62, turn: 0 },
  { x: 42, y: 68, scale: 0.52, turn: -24 },
  { x: 118, y: 68, scale: 0.52, turn: 24 },
  { x: 56, y: 32, scale: 0.5, turn: -12 },
  { x: 104, y: 32, scale: 0.5, turn: 12 },
  { x: 22, y: 42, scale: 0.4, turn: -36 },
  { x: 138, y: 42, scale: 0.4, turn: 36 },
];

const LEAVES: readonly Place[] = [
  { x: 74, y: 116, scale: 0.72, turn: -62 },
  { x: 86, y: 116, scale: 0.72, turn: 62 },
  { x: 76, y: 112, scale: 0.86, turn: -34 },
  { x: 84, y: 112, scale: 0.86, turn: 34 },
];

export interface BouquetDrawing {
  stems: string;
  leaves: { leaf: string; veins: string }[];
  /** Back to front: the ones added last sit behind. */
  blooms: BloomPart[][];
  ribbon: string;
}

/** The bouquet with these flowers. With none, it's a sprig of leaves tied with a ribbon. */
export function bouquetDrawing(blooms: readonly Bloom[]): BouquetDrawing {
  const spots = SPOTS.slice(0, blooms.length);
  const { x, y } = TIE;
  const stems = spots.map((s) => `M${s.x} ${s.y}Q${round((s.x + x * 2) / 3)} ${round((s.y + y) / 2)} ${x} ${y}`).join('');
  const ends = [-15, -7, 1, 9, 16].map((dx, i) => `M${x} ${y}L${x + dx} ${y + 24 + (i % 2) * 5}`).join('');
  return {
    stems: stems + ends,
    leaves: LEAVES.map(leafPaths),
    blooms: spots.map((s, i) => bloomParts(blooms[i], s)).reverse(),
    ribbon: `M${x} ${y}C${x - 10} ${y - 13} ${x - 28} ${y - 10} ${x - 25} ${y}C${x - 28} ${y + 10} ${x - 10} ${y + 13} ${x} ${y}C${x + 10} ${y - 13} ${x + 28} ${y - 10} ${x + 25} ${y}C${x + 28} ${y + 10} ${x + 10} ${y + 13} ${x} ${y}Z`,
  };
}

// ---------- the flowers on the page (the blush look)

export interface Spray {
  /** The drawing's own size. */
  width: number;
  height: number;
  leaves: { leaf: string; veins: string }[];
  bloom: BloomPart[];
}

const spray = (width: number, height: number, bloom: Place, leaves: readonly Place[]): Spray => ({ width, height, leaves: leaves.map(leafPaths), bloom: bloomParts('peony', bloom) });

/** For the page's top right corner, which cuts the flower off at the edge. */
export const CORNER_SPRAY = spray(170, 104, { x: 136, y: 20, scale: 1, turn: 12 }, [
  { x: 98, y: 14, scale: 0.8, turn: -100 },
  { x: 102, y: 42, scale: 0.8, turn: -118 },
  { x: 144, y: 62, scale: 0.62, turn: 168 },
]);

/** For the right edge of the page, in the free corner over Home's rings. */
export const RIGHT_SPRAY = spray(120, 146, { x: 106, y: 52, scale: 0.86, turn: 20 }, [
  { x: 74, y: 40, scale: 0.68, turn: -66 },
  { x: 98, y: 90, scale: 0.76, turn: 176 },
]);

/** For the left edge, under them. */
export const LEFT_SPRAY = spray(120, 146, { x: 10, y: 84, scale: 0.6, turn: -8 }, [
  { x: 16, y: 58, scale: 0.72, turn: 14 },
  { x: 34, y: 100, scale: 0.66, turn: 112 },
]);
