// Small moving pictures of what a step in Chef mode asks for: a pan that tosses,
// a pot that simmers, an oven that warms. On the food drawings' own 48 by 48 grid
// and in their paints. Each part of a picture is drawn apart and says where it is
// through one round, so the screen only has to play it (screens/cook/StepScene).

import type { StepKind } from '@core/cookStep.ts';

import type { FoodShape } from './foodArt.ts';

/** Points in a round, as shares of it from 0 to 1, and the value at each. */
export type Track = readonly [at: readonly number[], to: readonly number[]];

export interface ScenePart {
  /** `'dish'` is the drawing of what's being made, a little smaller and lower. */
  shapes: readonly FoodShape[] | 'dish';
  /** Moved across and down, on the grid. */
  x?: Track;
  y?: Track;
  /** Turned, in degrees, around `pivot`. */
  turn?: Track;
  /** Its height, as a share, from `pivot`. */
  tall?: Track;
  fade?: Track;
  /** On the grid; the middle when it isn't said. */
  pivot?: readonly [number, number];
}

export interface CookScene {
  /** How long a round takes. */
  round: 'quick' | 'steady' | 'slow';
  /** The point of the round that's shown when nothing may move. */
  still: number;
  parts: readonly ScenePart[];
  /** The whole picture turned, in degrees, around its middle. */
  turn?: Track;
}

const dot = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0 ${r} ${r} 0 1 0-${r * 2} 0Z`;
const wisp = (x: number, y: number) => `M${x} ${y}c-2.4-2.3 2.4-3.9 0-6.4`;
const flake = (x: number, y: number) => `M${x} ${y - 3}v6M${x - 2.6} ${y - 1.5}l5.2 3M${x - 2.6} ${y + 1.5}l5.2-3`;

/** Up and away, once in a round, starting at `from`. */
const rising = (shape: string, from: number): ScenePart => ({
  shapes: [['line', shape]],
  y: [
    [0, from, from + 0.5, 1],
    [2.5, 2.5, -3.5, -3.5],
  ],
  fade: [
    [0, from, from + 0.15, from + 0.35, from + 0.5, 1],
    [0, 0, 1, 1, 0, 0],
  ],
});

/** Let go over the dish at `at`, and part of it once it lands. */
const landing = (shape: FoodShape, at: number, spin: number, pivot: readonly [number, number]): ScenePart => ({
  shapes: [shape],
  y: [
    [0, at, at + 0.2, 1],
    [-4, -4, 15, 15],
  ],
  turn: [
    [0, at, at + 0.2, 1],
    [0, 0, spin, spin],
  ],
  fade: [
    [0, at, at + 0.05, at + 0.17, at + 0.21, 1],
    [0, 0, 1, 1, 0, 0],
  ],
  pivot,
});

/** Tossed up out of the pan and back, a little later than the one before. */
const tossed = (shape: FoodShape, pivot: readonly [number, number], late: number, high: number, spin: number): ScenePart => ({
  shapes: [shape],
  y: [
    [0, 0.12 + late, 0.32 + late, 0.52 + late, 1],
    [0, 0, -high, 0, 0],
  ],
  turn: [
    [0, 0.12 + late, 0.52 + late, 1],
    [0, 0, spin, spin],
  ],
  pivot,
});

const POT: CookScene = {
  round: 'steady',
  still: 0.3,
  parts: [
    rising(wisp(9.5, 14), 0.05),
    rising(wisp(38.5, 14), 0.3),
    rising(wisp(24, 7.6), 0.5),
    {
      shapes: [
        ['line', 'M9 28H6a2.1 2.1 0 0 0 0 4.4h3M39 28h3a2.1 2.1 0 0 1 0 4.4h-3'],
        ['bright', 'M8.5 22.4h31v14.8a5.4 5.4 0 0 1-5.4 5.4H13.9a5.4 5.4 0 0 1-5.4-5.4Z'],
        ['creamFlat', 'M12.4 26.4a1.3 1.3 0 0 1 2.6 0v9.2a1.3 1.3 0 0 1-2.6 0Z'],
        ['amber', 'M7.7 20h32.6a1.4 1.4 0 0 1 0 2.9H7.7a1.4 1.4 0 0 1 0-2.9Z'],
        ['line', 'M13 45.6h22'],
      ],
    },
    {
      shapes: [
        ['amber', dot(24, 10, 2)],
        ['bright', 'M10 19.9c1.1-5.4 6.7-8 14-8s12.9 2.6 14 8Z'],
        ['creamFlat', 'M14.6 17.4c1.1-1.9 3-2.9 5.4-3.4.9-.2 1.2.9.4 1.3-1.7.6-3 1.4-4 2.7-.7.9-2.3.4-1.8-.6Z'],
      ],
      y: [
        [0, 0.1, 0.16, 0.22, 0.28, 0.34, 0.6, 0.66, 0.72, 0.78, 1],
        [0, 0, -1.2, 0, -0.9, 0, 0, -1.2, 0, 0, 0],
      ],
      turn: [
        [0, 0.1, 0.16, 0.22, 0.28, 0.34, 0.6, 0.66, 0.72, 0.78, 1],
        [0, 0, -3, 0, 2.6, 0, 0, 3, 0, 0, 0],
      ],
      pivot: [24, 20],
    },
  ],
};

const PAN: CookScene = {
  round: 'steady',
  still: 0.3,
  parts: [
    tossed(['cream', dot(11.2, 25.4, 2.9)], [11.2, 25.4], 0, 11, 180),
    tossed(['amber', 'M15.6 22.6h4.8a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4.8a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1Z'], [18, 25.6], 0.05, 15, 270),
    tossed(['bright', 'M22.4 28.4c-.4-3.4 1.6-6 5.2-6.2.5 3.6-1.5 6.2-5.2 6.2Z'], [25, 25.4], 0.02, 12, -200),
    {
      shapes: [
        ['dark', 'M33.4 27.9l10.4-2.8a1.75 1.75 0 0 1 .9 3.4L34.2 31.4Z'],
        ['bright', 'M4.7 30.4h28.2c-.7 5.5-4.3 8.6-9.2 8.6h-9.8c-4.9 0-8.5-3.1-9.2-8.6Z'],
        ['creamFlat', 'M8.6 32.6c.8 1.9 2.1 3.1 4 3.7.9.3.7 1.5-.3 1.4-2.8-.4-4.7-2-5.5-4.6-.3-1.1 1.3-1.5 1.8-.5Z'],
        ['amber', 'M3.9 27.7h29.8a1.4 1.4 0 0 1 0 2.9H3.9a1.4 1.4 0 0 1 0-2.9Z'],
      ],
      turn: [
        [0, 0.08, 0.18, 0.34, 0.52, 0.6, 1],
        [0, 3, -9, -2, 2, 0, 0],
      ],
      pivot: [38, 29],
    },
    { shapes: [['line', 'M8 44.6h21']] },
  ],
};

const OVEN: CookScene = {
  round: 'slow',
  still: 0.5,
  parts: [
    {
      shapes: [
        ['line', 'M10 42.6v2.2M38 42.6v2.2'],
        ['marble', 'M7.2 4.4h33.6A3.2 3.2 0 0 1 44 7.6v31.8a3.2 3.2 0 0 1-3.2 3.2H7.2A3.2 3.2 0 0 1 4 39.4V7.6a3.2 3.2 0 0 1 3.2-3.2Z'],
        ['amber', dot(10.8, 10.4, 2)],
        ['amber', dot(17.6, 10.4, 2)],
        ['cream', 'M25 8.4h12.4a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H25a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1Z'],
        ['line', 'M4 16h40M15 19.2h18'],
        ['cream', 'M10.4 22.4h27.2a1.8 1.8 0 0 1 1.8 1.8v12.6a1.8 1.8 0 0 1-1.8 1.8H10.4a1.8 1.8 0 0 1-1.8-1.8V24.2a1.8 1.8 0 0 1 1.8-1.8Z'],
      ],
    },
    {
      shapes: [['brightFlat', 'M10.8 23.2h26.4a1.4 1.4 0 0 1 1.4 1.4v11.8a1.4 1.4 0 0 1-1.4 1.4H10.8a1.4 1.4 0 0 1-1.4-1.4V24.6a1.4 1.4 0 0 1 1.4-1.4Z']],
      fade: [
        [0, 0.5, 1],
        [0.1, 0.75, 0.1],
      ],
    },
    {
      shapes: [
        ['amber', 'M15.6 35c0-5 3.6-7.7 8.4-7.7s8.4 2.7 8.4 7.7Z'],
        ['line', 'M20.4 30.3l1.3 2M24 29.6l1.3 2M27.6 30.3l1.3 2'],
      ],
      tall: [
        [0, 0.5, 1],
        [0.86, 1.06, 0.86],
      ],
      pivot: [24, 35],
    },
    { shapes: [['line', 'M11.6 35.4h24.8']] },
    rising(wisp(12.6, 33.4), 0.05),
    rising(wisp(35.4, 33.4), 0.4),
  ],
};

const MIX: CookScene = {
  round: 'quick',
  still: 0,
  parts: [
    {
      shapes: [
        ['line', 'M24 13v18M22.4 13c-4.8 4.8-5.4 11.2-2.8 18M25.6 13c4.8 4.8 5.4 11.2 2.8 18'],
        ['amber', 'M22.6 2h2.8a1.3 1.3 0 0 1 1.3 1.3v9.9h-5.4V3.3A1.3 1.3 0 0 1 22.6 2Z'],
      ],
      x: [
        [0, 0.5, 1],
        [5, -5, 5],
      ],
      turn: [
        [0, 0.5, 1],
        [13, -13, 13],
      ],
      pivot: [24, 31],
    },
    {
      shapes: [['amber', dot(9.6, 17.4, 1.3)]],
      y: [
        [0, 0.6, 0.78, 0.95, 1],
        [5, 5, -2.5, 5, 5],
      ],
      fade: [
        [0, 0.62, 0.68, 0.9, 0.95, 1],
        [0, 0, 1, 1, 0, 0],
      ],
    },
    {
      shapes: [['bright', dot(38.6, 16.6, 1.6)]],
      y: [
        [0, 0.1, 0.28, 0.46, 1],
        [5, 5, -3, 5, 5],
      ],
      fade: [
        [0, 0.12, 0.18, 0.4, 0.46, 1],
        [0, 0, 1, 1, 0, 0],
      ],
    },
    {
      shapes: [
        ['amber', 'M17.4 40.6h13.2l1.2 3.4H16.2Z'],
        ['marble', 'M5.8 24.2h36.4c0 8.5-4.9 14.3-12.2 16.4H18C10.7 38.5 5.8 32.7 5.8 24.2Z'],
        ['line', 'M10.4 29.4c1 3.2 3 5.6 5.9 7.2'],
        ['amber', 'M5 21.4h38a1.5 1.5 0 0 1 0 3H5a1.5 1.5 0 0 1 0-3Z'],
      ],
    },
  ],
};

const CHOP: CookScene = {
  round: 'quick',
  still: 0.3,
  parts: [
    {
      shapes: [
        ['bright', 'M10 20.6h20.4a6.4 8 0 0 1 0 16H10Z'],
        ['cream', 'M10 20.6a4.6 8 0 1 0 0 16 4.6 8 0 1 0 0-16Z'],
        ['line', 'M10 25.2v6.8M7.8 27l4.4 3.4M12.2 27l-4.4 3.4'],
        ['amber', 'M4.4 37h39.2a1.8 1.8 0 0 1 1.8 1.8v2.6a1.8 1.8 0 0 1-1.8 1.8H4.4a1.8 1.8 0 0 1-1.8-1.8v-2.6A1.8 1.8 0 0 1 4.4 37Z'],
        ['lineSoft', 'M8 40.1h13M26 40.1h9'],
      ],
    },
    {
      shapes: [
        ['marble', 'M4.6 36.6C9.4 30.4 17.4 27 27.6 26.6v10Z'],
        ['line', 'M12.4 33.4c3.6-2 7.4-3.2 11.6-3.6'],
        ['dark', 'M30.4 26.6h12a2.7 2.7 0 0 1 2.7 2.7v.4a2.3 2.3 0 0 1-2.3 2.3H30.4Z'],
        ['amber', 'M27.6 26h2.8v7.4h-2.8Z'],
      ],
      turn: [
        [0, 0.08, 0.3, 0.42, 0.5, 0.58, 0.8, 0.92, 1],
        [0, 0, -24, 0, 0, 0, -24, 0, 0],
      ],
      x: [
        [0, 0.5, 1],
        [0, 1.6, 0],
      ],
      pivot: [4.6, 36.6],
    },
  ],
};

const BLEND: CookScene = {
  round: 'quick',
  still: 0.2,
  parts: [
    {
      shapes: [
        ['cream', 'M12.8 9.4h22.4l-2.9 24.2H15.7Z'],
        ['brightFlat', 'M14.2 19.6c3.2-1.8 6.4 1.6 9.8 0s6.6-1.6 9.8 0l-1.6 13.3H15.8Z'],
        ['line', 'M14.2 19.6c3.2-1.8 6.4 1.6 9.8 0s6.6-1.6 9.8 0'],
        ['line', 'M12.8 9.4h22.4l-2.9 24.2H15.7Z'],
        ['line', 'M35 12.6h3.4a2.2 2.2 0 0 1 2.2 2.6l-1.4 8a2.2 2.2 0 0 1-2.2 1.8h-3.4'],
        ['amber', 'M14.6 4.4h18.8a1.4 1.4 0 0 1 1.4 1.4v3.6H13.2V5.8a1.4 1.4 0 0 1 1.4-1.4Z'],
      ],
      x: [
        [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
        [0, 0.6, -0.6, 0.6, -0.6, 0.6, -0.6, 0.6, -0.6, 0.6, 0],
      ],
    },
    {
      shapes: [['line', 'M19.4 26.6c1.6-2.6 6.2-3 8 0s-1.6 4.6-4 3']],
      turn: [
        [0, 1],
        [0, 360],
      ],
      pivot: [24, 26.8],
    },
    {
      shapes: [
        ['marble', 'M13.6 33.6h20.8l3 9a1.4 1.4 0 0 1-1.3 1.8H11.9a1.4 1.4 0 0 1-1.3-1.8Z'],
        ['amber', dot(24, 39, 2.1)],
      ],
    },
  ],
};

const falling = (x: number, at: number, far: number): ScenePart => ({
  shapes: [['line', flake(x, 6)]],
  y: [
    [0, at, at + 0.6, 1],
    [0, 0, far, far],
  ],
  fade: [
    [0, at, at + 0.12, at + 0.45, at + 0.6, 1],
    [0, 0, 1, 1, 0, 0],
  ],
});

const CHILL: CookScene = {
  round: 'slow',
  still: 0.4,
  parts: [
    {
      shapes: [
        ['line', 'M15.4 43.4v2M32.6 43.4v2'],
        ['marble', 'M13.6 3h20.8a3 3 0 0 1 3 3v34.4a3 3 0 0 1-3 3H13.6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z'],
        ['line', 'M10.6 17.4h26.8'],
        ['amber', 'M15.2 8.4a1.1 1.1 0 0 1 2.2 0v4.4a1.1 1.1 0 0 1-2.2 0Z'],
        ['amber', 'M15.2 22.4a1.1 1.1 0 0 1 2.2 0v8a1.1 1.1 0 0 1-2.2 0Z'],
        ['lineSoft', flake(29.4, 10.2)],
      ],
    },
    falling(4.6, 0, 26),
    falling(43.4, 0.18, 28),
    falling(5.6, 0.38, 32),
  ],
};

const REST: CookScene = {
  round: 'slow',
  still: 0.35,
  // Run out, it's turned over, and it starts again.
  turn: [
    [0, 0.84, 0.97, 1],
    [0, 0, 180, 180],
  ],
  parts: [
    {
      shapes: [['marble', 'M14.4 7.6h19.2c0 8.2-4.2 11.6-7.2 16.4 3 4.8 7.2 8.2 7.2 16.4H14.4c0-8.2 4.2-11.6 7.2-16.4-3-4.8-7.2-8.2-7.2-16.4Z']],
    },
    {
      shapes: [['brightFlat', 'M17 13.6h14c-1.5 4-4.6 6.8-7 10.2-2.4-3.4-5.5-6.2-7-10.2Z']],
      tall: [
        [0, 0.8, 1],
        [1, 0, 0],
      ],
      pivot: [24, 24],
    },
    {
      shapes: [['brightFlat', 'M24 28.6c3 2.8 6.6 6 7.6 11H16.4c1-5 4.6-8.2 7.6-11Z']],
      tall: [
        [0, 0.8, 1],
        [0, 1, 1],
      ],
      pivot: [24, 39.6],
    },
    {
      shapes: [['line', 'M24 23.4v15']],
      fade: [
        [0, 0.04, 0.74, 0.8, 1],
        [0, 0.7, 0.7, 0, 0],
      ],
    },
    {
      shapes: [
        ['amber', 'M12.4 4h23.2a1.8 1.8 0 0 1 0 3.6H12.4a1.8 1.8 0 0 1 0-3.6Z'],
        ['amber', 'M12.4 40.4h23.2a1.8 1.8 0 0 1 0 3.6H12.4a1.8 1.8 0 0 1 0-3.6Z'],
      ],
    },
  ],
};

const BUILD: CookScene = {
  round: 'slow',
  still: 0.19,
  parts: [
    { shapes: 'dish' },
    landing(['bright', 'M12.4 8.6c-.5-3.8 1.8-6.7 5.8-6.9.5 4-1.8 6.9-5.8 6.9Z'], 0.02, 70, [15.3, 5.2]),
    landing(['amber', dot(31.4, 5.4, 2.7)], 0.14, 0, [31.4, 5.4]),
    landing(['cream', 'M22.2 3h4.6a1 1 0 0 1 1 1v4.4a1 1 0 0 1-1 1h-4.6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z'], 0.28, 120, [24.5, 6.2]),
    landing(['bright', 'M31.4 8.6c-.5-3.8 1.8-6.7 5.8-6.9.5 4-1.8 6.9-5.8 6.9Z'], 0.42, -80, [34.3, 5.2]),
    landing(['amber', dot(18.4, 5.4, 2.7)], 0.56, 0, [18.4, 5.4]),
    landing(['cream', dot(27, 5.4, 2.2)], 0.7, 0, [27, 5.4]),
  ],
};

/** `serve` has no picture of its own: it's the dish. */
export const COOK_SCENES: Record<Exclude<StepKind, 'serve'>, CookScene> = {
  oven: OVEN,
  pan: PAN,
  pot: POT,
  mix: MIX,
  chop: CHOP,
  blend: BLEND,
  chill: CHILL,
  build: BUILD,
  rest: REST,
};
