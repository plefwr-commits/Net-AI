// How every move of her stage is done, as a drawing that moves. Each one is a few
// points along the way (where her hips, hands and feet are, art/moveFigure.ts),
// with what she holds on to: a chair, a wall, a step, a band. The words beside
// the drawing say the same thing, so a drawing never has to be seen to be used.
//
// The spots are on a 200-unit stage, the floor at 176. She faces right.

import type { MoveStage } from '@core/stageMoves.ts';

import { ankleUp, between, FIGURE_PARTS, type FigurePart, figureOf, FLOOR, type Leg, type Pose, type Pt, type Rig, rigOf, SHOE_TIP, type StageShape, THIGH, type View, way } from './moveFigure.ts';

export interface MoveArt {
  view: View;
  /** The points along the way. */
  poses: readonly Pose[];
  /** How long the way to the next point takes, and how long she stays there first (thousandths of a second). */
  go: number;
  stay?: number;
  /** After the last point it carries on to the first one (a walk). Otherwise it goes back the way it came. */
  round?: true;
  /** How far `prop` has gone after a whole time round, for a ground that keeps going by. */
  goesBy?: number;
  /** The part of the stage to show: left, top, width and height. The whole of it when there's nothing here. */
  frame?: readonly [number, number, number, number];
  /** The point that shows the move best in one picture. The second one when there's nothing here. */
  still?: number;
  /** What stands behind her, between her knees and in front of her. Things she moves follow her hands and feet. */
  behind?: (rig: Rig) => readonly StageShape[];
  among?: (rig: Rig) => readonly StageShape[];
  front?: (rig: Rig) => readonly StageShape[];
}

// ---------- shapes on the stage

const n = (x: number) => String(Math.round(x * 100) / 100 || 0);
const box = (x: number, y: number, w: number, h: number, r = 2): string =>
  `M${n(x + r)} ${n(y)}H${n(x + w - r)}Q${n(x + w)} ${n(y)} ${n(x + w)} ${n(y + r)}V${n(y + h - r)}Q${n(x + w)} ${n(y + h)} ${n(x + w - r)} ${n(y + h)}H${n(x + r)}Q${n(x)} ${n(y + h)} ${n(x)} ${n(y + h - r)}V${n(y + r)}Q${n(x)} ${n(y)} ${n(x + r)} ${n(y)}Z`;
const dot = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}A${n(r)} ${n(r)} 0 1 1 ${n(x + r)} ${n(y)}A${n(r)} ${n(r)} 0 1 1 ${n(x - r)} ${n(y)}Z`;
const oval = (x: number, y: number, rx: number, ry: number) => `M${n(x - rx)} ${n(y)}A${n(rx)} ${n(ry)} 0 1 1 ${n(x + rx)} ${n(y)}A${n(rx)} ${n(ry)} 0 1 1 ${n(x - rx)} ${n(y)}Z`;
const line = (...points: readonly Pt[]) => points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${n(x)} ${n(y)}`).join('');

const floor = (from = 16, to = 184): StageShape => ['lineSoft', `M${from} ${FLOOR + 0.6}H${to}`];
/** A mat to lie on. */
const mat = (from: number, to: number): StageShape => ['soft', box(from, FLOOR, to - from, 5, 2.5)];
/** From above: a mat with her on it, and how much of the stage that takes. */
const matAbove: StageShape = ['soft', box(14, 84, 172, 104, 8)];
const FROM_ABOVE = [0, 62, 200, 138] as const;
/** A chair from the side. `x` is the middle of the seat, `back` the side its back is on. */
const chair = (x: number, back: 1 | -1, seat = 136): readonly StageShape[] => [
  ['marble', box(x + back * 14 - 2, seat - 40, 4, 40, 2)],
  ['marble', box(x - 16, seat + 4, 4, FLOOR - seat - 4, 1.5)],
  ['marble', box(x + 12, seat + 4, 4, FLOOR - seat - 4, 1.5)],
  ['cream', box(x - 18, seat - 1, 36, 6, 3)],
];
/** From the front, with her on it. */
const chairFront = (x = 100, seat = 136): readonly StageShape[] => [
  ['marble', box(x - 22, seat - 46, 44, 26, 7)],
  ['marble', box(x - 20, seat - 22, 4, 20, 1.5) + box(x + 16, seat - 22, 4, 20, 1.5)],
  ['marble', box(x - 23, seat, 4, FLOOR - seat, 1.5) + box(x + 19, seat, 4, FLOOR - seat, 1.5)],
  ['cream', box(x - 26, seat - 5, 52, 8, 3.5)],
];
/** A wall. She's on the side `room` points to. */
const wall = (x: number, room: 1 | -1): StageShape => ['marble', room === 1 ? box(x - 9, 14, 9, FLOOR - 14, 1.5) : box(x, 14, 9, FLOOR - 14, 1.5)];
const wallBehind = (from = 34, to = 166): StageShape => ['marble', box(from, 6, to - from, FLOOR - 6, 6)];
/** A kitchen counter or the back of a bench. */
const counter = (x: number, top: number): readonly StageShape[] => [
  ['marble', box(x + 4, top + 5, 34, FLOOR - top - 5, 1.5)],
  ['cream', box(x, top, 42, 6, 2.5)],
];
const step = (x: number, high: number, wide = 46): StageShape => ['cream', box(x, FLOOR - high, wide, high, 2)];
/** A weight seen from its end, in a fist, and one held level across. */
const weightEnd = ([x, y]: Pt): StageShape => ['bright', dot(x, y, 5.6)];
const weightLong = ([x, y]: Pt): readonly StageShape[] => [
  ['dark', box(x - 8, y - 1.6, 16, 3.2, 1.4)],
  ['bright', box(x - 12.5, y - 5, 5.6, 10, 2)],
  ['bright', box(x + 6.9, y - 5, 5.6, 10, 2)],
];
const past = ([ax, ay]: Pt, [bx, by]: Pt, more: number): Pt => {
  const d = Math.max(0.01, Math.hypot(bx - ax, by - ay));
  return [bx + ((bx - ax) / d) * more, by + ((by - ay) / d) * more];
};
/** The middle of a hand, just past the wrist. */
const palm = (rig: Rig, i: 0 | 1): Pt => past(rig.elbows[i], rig.hands[i], 2.5);
/** Hills far away, for a walk outside. */
const hills: readonly StageShape[] = [['softFlat', 'M6 176C34 142 62 134 96 158C124 128 164 134 194 176Z']];
/** Little marks on the ground that go by as she walks. */
const ground = (rig: Rig, apart: number): StageShape => ['lineSoft', Array.from({ length: 10 }, (_, i) => `M${n(18 + i * apart - rig.prop)} ${FLOOR + 5}h9`).join('')];
/** Steps up to the right, `by` of them already behind her. */
function stairs(by: number): StageShape {
  let d = 'M-60 230';
  for (let k = -3; k < 7; k++) d += `L${n(74 + 32 * k - 32 * by)} ${n(164 - 16 * k + 16 * by)}H${n(106 + 32 * k - 32 * by)}`;
  return ['cream', `${d}L330 230Z`];
}
/** A flower that closes (0) and opens (1). */
function bud(x: number, y: number, open: number): readonly StageShape[] {
  const petals = Array.from({ length: 6 }, (_, i) => {
    const at = (deg: number, r: number) => `${n(x + Math.sin((deg * Math.PI) / 180) * r)} ${n(y - Math.cos((deg * Math.PI) / 180) * r)}`;
    const turn = i * 60;
    const [tip, wide] = [4.5 + 9 * open, 3.6 + 6.4 * open];
    return `M${n(x)} ${n(y)}C${at(turn - 42, wide)} ${at(turn - 24, tip)} ${at(turn, tip)}C${at(turn + 24, tip)} ${at(turn + 42, wide)} ${n(x)} ${n(y)}Z`;
  });
  return [['marble', petals.join('')], ['bright', dot(x, y, 2.4)]];
}

// ---------- ways to stand

const flat = (x: number, toe = 0): Leg => ({ at: [x, 171], toe });
/** Up on the ball of a foot, which stays where it is. */
function tip(x: number, deg: number, low = FLOOR): Leg {
  const r = (deg * Math.PI) / 180;
  return { at: [x + SHOE_TIP - (Math.cos(r) * SHOE_TIP - Math.sin(r) * 5), low - ankleUp(deg)], toe: deg };
}
/** Toes up, on the heel. */
const heel = (x: number, deg = -28): Leg => ({ at: [x, FLOOR - ankleUp(deg)], toe: deg });
/** On a knee: where her hips are when the knee is on the floor here and the thigh leans this way. */
const overKnee = (x: number, thigh: number): Pt => [x - way(thigh)[0] * THIGH, 171 - way(thigh)[1] * THIGH];

const HANG = { turn: [-3, 9] } as const;
const HANG_FAR = { turn: [3, 13] } as const;
const REST = [HANG, HANG_FAR] as const;
const FEET = [flat(102), flat(97)] as const;
const UP: Pt = [100, 98.4];
/** Hands on her hips, from the side and from the front. */
const ON_HIPS = [{ at: [2, -9], of: 'hip' }, { at: [4, -9], of: 'hip' }] as const;
const ON_HIPS_FRONT = [{ at: [-12.5, -8], of: 'hip' }, { at: [12.5, -8], of: 'hip' }] as const;
const DOWN_FRONT = { turn: [11, 6] } as const;
const FEET_FRONT = [{ at: [92, 171] }, { at: [108, 171] }] as const;
/** Sitting: hips on a seat that's 136 high. */
const SEAT_Y = 127;
/** From the front, on a chair: her thighs come toward us. */
const SEATED_FRONT = [{ at: [90, 171], size: [0.32, 1] }, { at: [110, 171], size: [0.32, 1] }] as const;

const standing = (change: Partial<Pose> = {}): Pose => ({ hip: UP, arms: REST, legs: FEET, ...change });
const facing = (change: Partial<Pose> = {}): Pose => ({ hip: UP, arms: [DOWN_FRONT, DOWN_FRONT], legs: FEET_FRONT, ...change });

/** One long line from her feet to her head, leaning on her hands. */
function board(x: number, deg: number, hands: Pt, change: Partial<Pose> = {}): Pose {
  const foot = tip(x, 34);
  const [ax, ay] = 'at' in foot ? foot.at : UP;
  const [ux, uy] = [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
  return { hip: [ax + ux * 72.6, ay - uy * 72.6], lean: deg, head: -6, arms: [{ at: hands }, { at: [hands[0] + 1, hands[1]] }], legs: [foot, tip(x - 0.5, 34)], ...change };
}

/** Eight points of one easy step, left and right. `stride` is how far a foot goes ahead. */
function walk({ stride, lift, swing, lean = 2, bob = 1.2, elbow = 16 }: { stride: number; lift: number; swing: number; lean?: number; bob?: number; elbow?: number }): Pose[] {
  const foot = (t: number): Leg => {
    const at = ((t % 1) + 1) % 1;
    // Half of it on the floor, going back under her. The other half through the air.
    if (at < 0.5) {
      const x = 100 + stride * (1 - at * 4);
      const toe = at < 0.08 ? -12 : at > 0.3 ? 24 : 0;
      return { at: [x, FLOOR - ankleUp(toe)], toe };
    }
    const u = (at - 0.5) * 2;
    const toe = 38 - 50 * u;
    return { at: [100 - stride + stride * 2 * u, FLOOR - ankleUp(toe) - Math.sin(u * Math.PI) * lift], toe };
  };
  const arm = (t: number) => {
    const s = Math.cos(t * 2 * Math.PI) * swing;
    return { turn: [-s, -s + elbow + Math.max(0, -s) * 0.6] } as const;
  };
  return Array.from({ length: 8 }, (_, i) => {
    const t = i / 8;
    return { hip: [100, 99.6 + Math.cos(t * 4 * Math.PI) * bob + stride * 0.06], lean, arms: [arm(t), arm(t + 0.5)], legs: [foot(t), foot(t + 0.5)], prop: stride * 4 * t } satisfies Pose;
  });
}

const LOW: MoveArt['frame'] = [0, 82, 200, 112];

// ---------- the moves

const SIT: Pose = { hip: [78, SEAT_Y], lean: 4, arms: [{ turn: [18, 62] }, { turn: [22, 66] }], legs: [flat(112), flat(108)] };
const SQUAT_LEGS = [flat(104), flat(98)] as const;
const CHEST_HOLD = [{ at: [15, 27], of: 'body' }, { at: [17, 28], of: 'body' }] as const;
const FOURS = overKnee(70, 0);
/** With room behind her for a long leg. */
const BIRD = overKnee(96, 0);
const KNEE = { turn: [0, -90], toe: 176 } as const;
/** Lying on her back, her head on the left. */
const BACK: Pose = { hip: [94, 166.5], lean: -91, head: 6, arms: [{ turn: [84, 90] }, { turn: [84, 90] }], legs: [flat(128), flat(125)] };
/** On her side, seen from above, her head on the right. */
const SIDE: Pose = { hip: [78, 118], lean: 92, head: 4, arms: [{ turn: [14, 4] }, { turn: [22, 10] }], legs: [{ turn: [52, -46], toe: 60 }, { turn: [44, -52], toe: 60 }] };

export const MOVE_ART: Readonly<Record<string, MoveArt>> = {
  // ---------- to warm up
  march: {
    view: 'side', go: 420, stay: 90, round: true,
    poses: [
      standing({ arms: [{ turn: [-30, 4] }, { turn: [30, 78] }], legs: [{ at: [128, 146], toe: 14 }, flat(98)] }),
      standing(),
      standing({ arms: [{ turn: [30, 78] }, { turn: [-30, 4] }], legs: [flat(102), { at: [126, 146], toe: 14 }] }),
      standing(),
    ],
    still: 0,
    behind: () => [floor()],
  },
  shoulderRolls: {
    view: 'side', go: 520, round: true, frame: [44, 10, 112, 112], still: 1,
    poses: [
      standing({ shrug: [2.5, 0], round: 3 }),
      standing({ shrug: [0, 6] }),
      standing({ shrug: [-6, 2], round: -3 }),
      standing({ shrug: [-2, -3], round: -1 }),
    ],
    front: () => [['line', 'M84 46C72 48 68 62 76 72M76 72l-6 -1.4M76 72l0.4 -6.2']],
  },
  hipCircles: {
    view: 'front', go: 480, round: true, still: 1,
    poses: ([[-8, 99.8, 5], [0, 98.4, 0], [8, 99.8, -5], [0, 99.8, 0]] as const).map(([x, y, lean]) => ({ hip: [100 + x, y], lean, arms: ON_HIPS_FRONT, legs: [{ at: [86, 171] }, { at: [114, 171] }] })),
    behind: () => [floor()],
    front: () => [['line', 'M70 112A33 9 0 0 0 130 112M130 112l-1.4 6.2M130 112l-6.4 1.4']],
  },
  reach: {
    view: 'front', go: 1900, stay: 250,
    poses: [facing({ arms: [{ turn: [14, 8] }, { turn: [14, 8] }] }), facing({ hip: [100, 98.2], shrug: [0, 2.5], arms: [{ turn: [164, 172] }, { turn: [164, 172] }], belly: 2 })],
    behind: () => [floor()],
  },

  // ---------- legs and hips
  sitStand: {
    view: 'side', go: 620, stay: 160,
    poses: [SIT, { ...SIT, hip: [86, 121], lean: 36, head: -12, arms: [{ turn: [62, 78] }, { turn: [66, 82] }] }, { hip: [110, 98.4], lean: 0, arms: [HANG, HANG_FAR], legs: SIT.legs }],
    still: 1,
    behind: () => [floor(), ...chair(72, -1)],
  },
  goblet: {
    view: 'side', go: 1250, stay: 200,
    poses: [
      { hip: [102, 98.4], arms: CHEST_HOLD, legs: SQUAT_LEGS },
      { hip: [82, 131], lean: 30, head: -14, arms: CHEST_HOLD, legs: SQUAT_LEGS },
    ],
    behind: () => [floor()],
    front: (rig) => {
      const [x, y] = palm(rig, 0);
      return [['bright', box(x - 4, y - 9, 10, 18, 3)]];
    },
  },
  wideSquat: {
    view: 'front', go: 1200, stay: 200,
    poses: ([102.5, 119] as const).map((y) => ({ hip: [92, y], arms: [{ at: [-12.5, -8], of: 'hip' }, { at: [141, 91], bend: 1 }], legs: [{ at: [64, 171] }, { at: [120, 171] }] })),
    behind: () => [floor(), ...counter(135, 94)],
  },
  lunge: {
    view: 'side', go: 1100, stay: 200,
    poses: [
      { hip: [108, 98.4], arms: ON_HIPS, legs: [tip(98, 0), flat(110)] },
      { hip: [94, 124], lean: 4, arms: ON_HIPS, legs: [tip(44, 62), flat(116)] },
    ],
    behind: () => [floor()],
  },
  squat: {
    view: 'side', go: 1200, stay: 200,
    poses: [
      { hip: [102, 98.4], arms: [{ turn: [6, 14] }, { turn: [10, 18] }], legs: SQUAT_LEGS },
      { hip: [82, 131], lean: 34, head: -16, arms: [{ turn: [80, 86] }, { turn: [84, 90] }], legs: SQUAT_LEGS },
    ],
    behind: () => [floor()],
  },
  calfRaise: {
    view: 'side', go: 1000, stay: 300,
    poses: ([0, 40] as const).map((deg) => ({ hip: [100 + deg * 0.09, 98.6 - deg * 0.2], arms: [{ at: [121, 91] }, { at: [122, 91] }], legs: [tip(100, deg), tip(98, deg)] })),
    behind: () => [floor(), ...chair(139, -1, 134)],
  },
  stepUp: {
    view: 'side', go: 640, stay: 120,
    poses: [
      { hip: [92, 98.6], lean: 0, arms: [{ at: [122, 86] }, HANG_FAR], legs: [flat(94), flat(90)] },
      { hip: [104, 100], lean: 14, arms: [{ at: [130, 86] }, HANG_FAR], legs: [{ at: [128, 155] }, flat(90)] },
      { hip: [126, 82.4], lean: 2, arms: [{ at: [138, 86] }, HANG_FAR], legs: [{ at: [128, 155] }, { at: [123, 155] }] },
    ],
    still: 1,
    behind: () => [floor(), ['lineSoft', 'M108 90H176M112 90V176M172 90V160'], step(112, 16, 62)],
  },
  sideLeg: {
    view: 'front', go: 1050, stay: 220,
    poses: ([[90, 171, 0], [52, 155, 36]] as const).map(([x, y, toe]) => ({ hip: [104, 98.4], lean: toe / 18, arms: [{ at: [-12.5, -8], of: 'hip' }, { at: [137, 96] }], legs: [{ at: [x, y], toe }, { at: [111, 171] }] })),
    behind: () => [floor(), ...chair(152, -1)],
  },
  backLeg: {
    view: 'side', go: 1050, stay: 220,
    poses: [
      { hip: [98, 98.4], lean: 3, arms: [{ at: [126, 94] }, { at: [127, 94] }], legs: [flat(100), flat(98)] },
      { hip: [98, 98.6], lean: 9, head: -6, arms: [{ at: [126, 94] }, { at: [127, 94] }], legs: [{ at: [57, 157], toe: 30 }, flat(98)] },
    ],
    behind: () => [floor(), ...chair(144, -1)],
  },
  deadlift: {
    view: 'side', go: 1300, stay: 200,
    poses: [
      { hip: [100, 98.6], arms: [{ turn: [4, 4] }, { turn: [8, 8] }], legs: FEET },
      { hip: [80, 104], lean: 66, head: -12, arms: [{ turn: [0, 0] }, { turn: [4, 4] }], legs: FEET },
    ],
    behind: () => [floor()],
    front: (rig) => [weightEnd(palm(rig, 0))],
  },
  hinge: {
    view: 'side', go: 1300, stay: 200,
    poses: [
      { hip: [100, 98.6], arms: ON_HIPS, legs: FEET },
      { hip: [80, 104], lean: 62, head: -10, arms: ON_HIPS, legs: FEET },
    ],
    behind: () => [floor()],
  },
  clam: {
    view: 'front', go: 1000, stay: 260, frame: FROM_ABOVE,
    poses: ([[134, 146], [138, 102]] as const).map((knee): Pose => ({ hip: [106, 124], lean: -86, head: 2, arms: [{ turn: [92, 96] }, { at: [90, 143], bend: -1 }], legs: [{ at: [160, 139], knee: [131, 152], toe: -76 }, { at: [161, 129], knee, toe: -76 }] })),
    behind: () => [matAbove, ['marble', box(28, 100, 38, 46, 9)]],
  },
  bridge: {
    view: 'side', go: 1100, stay: 320, frame: LOW,
    poses: [BACK, { ...BACK, hip: [89.5, 143.5], lean: -122, head: 36 }],
    behind: () => [mat(18, 182)],
  },

  // ---------- chest and arms
  wallPush: {
    view: 'side', go: 1050, stay: 180,
    poses: [board(84, 11, [146, 74], { legs: [flat(84), flat(81)], hip: [98, 99.6] }), board(84, 21, [146, 74], { legs: [tip(84, 14), tip(81, 14)], hip: [108, 101] })],
    behind: () => [floor(), wall(151, -1)],
  },
  counterPush: {
    view: 'side', go: 1100, stay: 180,
    poses: [board(26, 40, [134, 110]), board(26, 51, [134, 110])],
    behind: () => [floor(), ...counter(126, 113)],
  },
  press: {
    view: 'front', go: 1100, stay: 200,
    poses: [
      { hip: [100, SEAT_Y], arms: [{ turn: [38, 172] }, { turn: [38, 172] }], legs: SEATED_FRONT },
      { hip: [100, SEAT_Y], arms: [{ turn: [160, 176] }, { turn: [160, 176] }], legs: SEATED_FRONT },
    ],
    behind: () => [floor(), ...chairFront()],
    front: (rig) => [...weightLong(palm(rig, 0)), ...weightLong(palm(rig, 1))],
  },
  kneePush: {
    view: 'side', go: 1150, stay: 180, frame: LOW,
    poses: ([[-58, 60], [-74, 76]] as const).map(([thigh, lean]) => ({ hip: overKnee(60, thigh), lean, head: -8, arms: [{ at: [128, 172] }, { at: [130, 172] }], legs: [{ turn: [thigh, -100], toe: 150 }, { turn: [thigh, -100], toe: 150 }] })),
    still: 0,
    behind: () => [mat(18, 182)],
  },

  // ---------- back and posture
  squeeze: {
    view: 'side', go: 850, stay: 420, frame: [30, 14, 130, 130],
    poses: [standing({ round: 2, arms: [{ turn: [6, 88] }, { turn: [12, 90] }] }), standing({ round: -4, lean: -2, shrug: [-3, 0], arms: [{ turn: [-44, 66] }, { turn: [-38, 70] }] })],
  },
  wallAngel: {
    view: 'front', go: 1500, stay: 160,
    poses: [facing({ arms: [{ turn: [72, 172] }, { turn: [72, 172] }] }), facing({ arms: [{ turn: [146, 176] }, { turn: [146, 176] }] })],
    behind: () => [wallBehind(), floor()],
  },
  bandApart: {
    view: 'front', go: 950, stay: 260, frame: [22, 14, 156, 156],
    poses: [facing({ arms: [{ turn: [84, 84], size: [0.36, 0.1] }, { turn: [84, 84], size: [0.36, 0.1] }] }), facing({ arms: [{ turn: [84, 88] }, { turn: [84, 88] }] })],
    front: (rig) => [['cable', line(palm(rig, 0), palm(rig, 1))]],
  },
  bandRow: {
    view: 'side', go: 1000, stay: 240, frame: LOW,
    poses: [
      { hip: [66, 166.5], lean: 8, arms: [{ at: [112, 142] }, { at: [113, 142] }], legs: [{ at: [136, 167], toe: -84 }, { at: [134, 167], toe: -84 }] },
      { hip: [66, 166.5], lean: -4, shrug: [-2, 0], arms: [{ at: [82, 143] }, { at: [84, 143] }], legs: [{ at: [136, 167], toe: -84 }, { at: [134, 167], toe: -84 }] },
    ],
    behind: () => [mat(18, 182)],
    front: (rig) => [['cable', line(palm(rig, 0), [142, 161])]],
  },
  cableRow: {
    view: 'side', go: 1000, stay: 240,
    poses: [
      { hip: [66, 139], lean: 12, arms: [{ at: [114, 108] }, { at: [116, 108] }], legs: [{ at: [130, 158], toe: -50 }, { at: [128, 158], toe: -50 }] },
      { hip: [66, 139], lean: -3, shrug: [-2, 0], arms: [{ at: [82, 113] }, { at: [84, 113] }], legs: [{ at: [130, 158], toe: -50 }, { at: [128, 158], toe: -50 }] },
    ],
    behind: () => [floor(), ['cream', box(40, 148, 58, 6, 3)], ['marble', box(56, 154, 5, 22, 1.5)], ['marble', box(160, 78, 14, 98, 3)], ['marble', 'M134 172L150 146L154 149L140 175Z'], ['bright', dot(160, 108, 5)]],
    front: (rig) => [['cable', line(palm(rig, 0), [158, 107])], ['dark', box(palm(rig, 0)[0] - 1.6, palm(rig, 0)[1] - 6, 3.2, 12, 1.4)]],
  },
  latPull: {
    view: 'front', go: 1100, stay: 240, frame: [0, 16, 200, 169],
    poses: [
      { hip: [100, SEAT_Y], arms: [{ turn: [148, 166] }, { turn: [148, 166] }], legs: SEATED_FRONT },
      { hip: [100, SEAT_Y], arms: [{ turn: [28, 158] }, { turn: [28, 158] }], legs: SEATED_FRONT },
    ],
    behind: (rig) => [floor(), ['marble', box(92, 4, 16, 172, 3)], ['cream', box(74, 131, 52, 8, 3.5)], ['cable', line([100, 6], [100, palm(rig, 0)[1]])]],
    front: (rig) => {
      const [[ax, ay], [bx]] = [palm(rig, 0), palm(rig, 1)];
      return [['bright', box(ax - 10, ay - 2, bx - ax + 20, 4, 2)]];
    },
  },
  row: {
    view: 'side', go: 1050, stay: 220,
    poses: [
      { hip: [78, 106], lean: 62, head: -8, arms: [{ at: [111, 129] }, { at: [134, 125], bend: -1 }], legs: [flat(78), flat(96)] },
      { hip: [78, 106], lean: 60, head: -8, arms: [{ at: [88, 104] }, { at: [134, 125], bend: -1 }], legs: [flat(78), flat(96)] },
    ],
    behind: () => [floor(), ...chair(146, 1, 132)],
    front: (rig) => weightLong(palm(rig, 0)),
  },
  curl: {
    view: 'side', go: 1050, stay: 180,
    poses: [standing({ arms: [{ turn: [2, 12] }, { turn: [6, 16] }] }), standing({ arms: [{ turn: [2, 142] }, { turn: [6, 146] }] })],
    behind: () => [floor()],
    front: (rig) => [weightEnd(palm(rig, 0))],
  },

  // ---------- the middle
  tilt: {
    view: 'side', go: 1100, stay: 420, frame: [40, 14, 150, 172],
    poses: [
      { hip: [84, 101], lean: 1, round: -5, arms: [{ turn: [4, 12] }, { turn: [8, 16] }], legs: [flat(104), flat(100)] },
      { hip: [83.6, 102], lean: -1, round: 2, arms: [{ turn: [4, 12] }, { turn: [8, 16] }], legs: [flat(104), flat(100)] },
    ],
    behind: () => [floor(44, 186), wall(73, 1)],
    front: () => [['line', 'M134 88H118M118 88l5 -4M118 88l5 4']],
  },
  birdDog: {
    view: 'side', go: 950, stay: 420, round: true, frame: LOW,
    poses: [
      { hip: BIRD, lean: 82, head: -8, arms: [{ at: [137, 172] }, { at: [139, 172] }], legs: [KNEE, KNEE] },
      { hip: BIRD, lean: 82, head: -10, arms: [{ at: [137, 172] }, { at: [176, 122] }], legs: [{ turn: [-88, -90], toe: 78 }, KNEE] },
      { hip: BIRD, lean: 82, head: -8, arms: [{ at: [137, 172] }, { at: [139, 172] }], legs: [KNEE, KNEE] },
      { hip: BIRD, lean: 82, head: -10, arms: [{ at: [176, 122] }, { at: [139, 172] }], legs: [KNEE, { turn: [-88, -90], toe: 78 }] },
    ],
    behind: () => [mat(18, 182)],
  },
  counterPlank: {
    view: 'side', go: 1700, stay: 0, still: 0,
    poses: [board(26, 41, [135, 110]), board(26, 41, [135, 110], { belly: 2, round: 0.8 })],
    behind: () => [floor(), ...counter(127, 113)],
  },
  carry: {
    view: 'side', go: 170, round: true, goesBy: 68, still: 0,
    poses: walk({ stride: 17, lift: 6, swing: 10, lean: 0 }).map((pose) => ({ ...pose, arms: [{ turn: [0, 2] }, pose.arms[1]] })),
    behind: (rig) => [floor(), ground(rig, 34)],
    front: (rig) => weightLong(palm(rig, 0)),
  },
  heelSlide: {
    view: 'side', go: 1200, stay: 160, frame: LOW,
    poses: [{ ...BACK, hip: [86, 166.5], legs: [flat(120), flat(117)] }, { ...BACK, hip: [86, 166.5], legs: [{ at: [157, 170], toe: -50 }, flat(117)] }],
    behind: () => [mat(8, 192)],
  },
  deadBug: {
    view: 'side', go: 1100, stay: 200, round: true, frame: LOW,
    poses: [
      { ...BACK, hip: [92, 166.5], arms: [{ turn: [178, 180] }, { turn: [182, 184] }], legs: [{ turn: [176, 92], toe: -84 }, { turn: [180, 90], toe: -84 }] },
      { ...BACK, hip: [92, 166.5], arms: [{ turn: [178, 180] }, { turn: [256, 262] }], legs: [{ turn: [106, 96], toe: -60 }, { turn: [180, 90], toe: -84 }] },
      { ...BACK, hip: [92, 166.5], arms: [{ turn: [178, 180] }, { turn: [182, 184] }], legs: [{ turn: [176, 92], toe: -84 }, { turn: [180, 90], toe: -84 }] },
      { ...BACK, hip: [92, 166.5], arms: [{ turn: [252, 258] }, { turn: [182, 184] }], legs: [{ turn: [176, 92], toe: -84 }, { turn: [106, 96], toe: -60 }] },
    ],
    behind: () => [mat(8, 192)],
  },
  sidePlank: {
    view: 'front', go: 1300, stay: 900, frame: LOW,
    poses: [
      { hip: [104, 157], lean: -67, head: 18, arms: [{ at: [50, 169], bend: -1, size: [1, 0.5] }, { at: [2, -15], of: 'hip' }], legs: [{ turn: [-84, -88], size: [1, 0.55] }, { turn: [84, 88], size: [1, 0.55] }] },
      { hip: [102, 147], lean: -66, head: 18, arms: [{ at: [50, 170], bend: -1, size: [1, 0.5] }, { at: [2, -15], of: 'hip' }], legs: [{ turn: [-62, -88], size: [1, 0.55] }, { turn: [62, 88], size: [1, 0.55] }] },
    ],
    behind: () => [mat(18, 182)],
  },
  plank: {
    view: 'side', go: 1700, stay: 0, still: 0, frame: LOW,
    poses: ([0, 2] as const).map((belly) => ({ hip: [92, 153.4], lean: 81, head: -8, belly, arms: [{ turn: [2, 90] }, { turn: [6, 90] }], legs: [tip(12, 58), tip(10.5, 58)] })),
    behind: () => [mat(8, 192)],
  },
  pelvicFloor: {
    view: 'front', go: 900, stay: 1500, still: 0,
    poses: [
      { hip: [100, SEAT_Y], arms: [{ at: [86, 132.4], bend: 1 }, { at: [114, 132.4], bend: 1 }], legs: SEATED_FRONT, prop: 1 },
      { hip: [100, SEAT_Y - 0.6], arms: [{ at: [86, 132.4], bend: 1 }, { at: [114, 132.4], bend: 1 }], legs: SEATED_FRONT, prop: 0 },
    ],
    behind: () => [floor(), ...chairFront()],
    front: (rig) => bud(100, 116, rig.prop),
  },

  // ---------- balance and bones
  oneLeg: {
    view: 'side', go: 900, stay: 1300,
    poses: [
      { hip: [98, 98.4], arms: [{ at: [126, 94] }, HANG_FAR], legs: [flat(99), flat(98)] },
      { hip: [98, 98.4], arms: [{ at: [123, 90] }, { turn: [40, 60] }], legs: [{ at: [103, 146], toe: 28 }, flat(98)] },
    ],
    behind: () => [floor(), ...counter(130, 98)],
  },
  heelToe: {
    view: 'side', go: 260, round: true, goesBy: 38, still: 0,
    poses: walk({ stride: 9.5, lift: 6, swing: 6, lean: 0, bob: 0.5 }).map((pose) => ({ ...pose, arms: [{ turn: [44, 56] }, { turn: [48, 60] }] })),
    behind: (rig) => [wallBehind(24, 176), floor(), ground(rig, 19)],
  },
  clock: {
    view: 'front', go: 480, stay: 260, round: true, still: 3, frame: [0, 20, 200, 173],
    poses: ([[96, 165], [89, 173], [96, 165], [71, 169], [96, 165], [84, 162]] as const).map((at) => ({ hip: [106, 101], arms: ON_HIPS_FRONT, legs: [{ at }, { at: [111, 171] }] })),
    behind: () => [['soft', oval(104, 176, 58, 13)], ['bright', dot(88, 184, 2.8) + dot(61, 175, 2.8) + dot(78, 167, 2.8)]],
  },
  heelDrop: {
    view: 'side', go: 420, stay: 360, round: true, still: 1,
    poses: [
      standing({ legs: [tip(102, 0), tip(98, 0)], arms: REST, prop: 1 }),
      { hip: [104, 91.2], arms: REST, legs: [tip(102, 40), tip(98.5, 40)] },
    ],
    behind: (rig) => [floor(), ['mark', `M98 170L${n(98 - 16 * rig.prop)} ${n(170 - 5 * rig.prop)}M98 173H${n(98 - 19 * rig.prop)}`]],
  },
  stomp: {
    view: 'side', go: 330, stay: 160, round: true, still: 0,
    poses: [
      standing({ arms: [{ turn: [-24, 10] }, { turn: [26, 74] }], legs: [{ at: [124, 146], toe: 10 }, flat(98)] }),
      standing({ hip: [100, 99.4], legs: [flat(104), flat(97)], prop: 1 }),
      standing({ arms: [{ turn: [26, 74] }, { turn: [-24, 10] }], legs: [flat(102), { at: [122, 146], toe: 10 }] }),
      standing({ hip: [100, 99.4], legs: [flat(104), flat(97)], prop: 1 }),
    ],
    behind: (rig) => [floor(), ['mark', `M106 171L${n(106 + 20 * rig.prop)} ${n(171 - 7 * rig.prop)}M106 173.6H${n(106 + 24 * rig.prop)}`]],
  },
  hop: {
    view: 'side', go: 260, stay: 60, round: true, still: 1,
    poses: [
      { hip: [97, 106], lean: 12, arms: [{ turn: [-24, 14] }, { turn: [-18, 20] }], legs: FEET },
      { hip: [102, 88], lean: 2, arms: [{ turn: [24, 60] }, { turn: [28, 64] }], legs: [{ at: [102, 160], toe: 42 }, { at: [98, 160], toe: 42 }] },
      { hip: [97, 106], lean: 12, arms: [{ turn: [-24, 14] }, { turn: [-18, 20] }], legs: FEET },
      { hip: [100, 99.4], lean: 4, arms: [{ turn: [-8, 14] }, { turn: [-2, 18] }], legs: FEET },
    ],
    behind: () => [floor()],
  },

  // ---------- heart and lungs
  sideStep: {
    view: 'front', go: 420, stay: 40, round: true, still: 1,
    poses: [
      { hip: [82, 99], arms: [{ turn: [10, 30] }, { turn: [10, 30] }], legs: [{ at: [75, 171] }, { at: [89, 171] }] },
      { hip: [100, 102.5], arms: [{ turn: [52, 78] }, { turn: [52, 78] }], legs: [{ at: [75, 171] }, { at: [125, 171] }] },
      { hip: [118, 99], arms: [{ turn: [10, 30] }, { turn: [10, 30] }], legs: [{ at: [111, 171] }, { at: [125, 171] }] },
      { hip: [100, 102.5], arms: [{ turn: [52, 78] }, { turn: [52, 78] }], legs: [{ at: [75, 171] }, { at: [125, 171] }] },
    ],
    behind: () => [floor()],
  },
  punch: {
    view: 'side', go: 330, stay: 110, round: true, still: 0,
    poses: [
      { hip: [97, 101], lean: 7, arms: [{ turn: [84, 92] }, { turn: [24, 146] }], legs: [flat(86), flat(112)] },
      { hip: [94, 101], lean: 3, arms: [{ turn: [20, 140] }, { turn: [26, 146] }], legs: [flat(86), flat(112)] },
      { hip: [97, 101], lean: 7, arms: [{ turn: [20, 140] }, { turn: [86, 94] }], legs: [flat(86), flat(112)] },
      { hip: [94, 101], lean: 3, arms: [{ turn: [20, 140] }, { turn: [26, 146] }], legs: [flat(86), flat(112)] },
    ],
    behind: () => [floor()],
  },
  heelTap: {
    view: 'side', go: 400, stay: 90, round: true, still: 0,
    poses: [
      { hip: [94, 100], lean: -3, arms: [{ turn: [62, 74] }, { turn: [-46, -40] }], legs: [heel(118), flat(93)] },
      { hip: [96, 98.6], arms: [{ turn: [14, 60] }, { turn: [10, 56] }], legs: [flat(99), flat(94)] },
      { hip: [94, 100], lean: -3, arms: [{ turn: [-46, -40] }, { turn: [62, 74] }], legs: [flat(95), heel(117)] },
      { hip: [96, 98.6], arms: [{ turn: [14, 60] }, { turn: [10, 56] }], legs: [flat(99), flat(94)] },
    ],
    behind: () => [floor()],
  },
  kneeLift: {
    view: 'side', go: 430, stay: 80, round: true, still: 0,
    poses: [
      { hip: [98, 98.6], lean: 4, arms: [{ turn: [44, 74] }, { turn: [48, 78] }], legs: [{ at: [128, 134], toe: 20 }, flat(97)] },
      { hip: [98, 98.4], lean: -2, arms: [{ turn: [140, 156] }, { turn: [144, 160] }], legs: [flat(100), flat(97)] },
      { hip: [98, 98.6], lean: 4, arms: [{ turn: [44, 74] }, { turn: [48, 78] }], legs: [flat(100), { at: [126, 134], toe: 20 }] },
      { hip: [98, 98.4], lean: -2, arms: [{ turn: [140, 156] }, { turn: [144, 160] }], legs: [flat(100), flat(97)] },
    ],
    behind: () => [floor()],
  },
  bike: {
    view: 'side', go: 190, round: true, still: 1,
    poses: Array.from({ length: 8 }, (_, i): Pose => {
      const turn = (i * Math.PI) / 4;
      const pedal = (a: number): Leg => ({ at: [111 + Math.cos(a) * 12, 145 + Math.sin(a) * 12], toe: 8 });
      return { hip: [82, 92], lean: 20, head: -10, arms: [{ at: [130, 82] }, { at: [130, 82] }], legs: [pedal(turn), pedal(turn + Math.PI)], };
    }),
    behind: (rig) => {
      const [a, b] = rig.toes;
      return [floor(), ['line', 'M58 174H152M84 174L80 108M80 118L111 150L134 92M111 150V174'], ['marble', dot(140, 150, 20)], ['lineSoft', dot(140, 150, 13)], ['cream', box(68, 101, 26, 6, 3)], ['line', line([128, 86], [138, 84], [136, 96])], ['line', line([a[0] - 3, a[1] + 1.5], [111, 150.5], [b[0] - 3, b[1] + 1.5])], ['bright', dot(111, 150, 5)]];
    },
  },
  treadmill: {
    view: 'side', go: 175, round: true, still: 0,
    poses: walk({ stride: 18, lift: 6, swing: 16 }).map((pose): Pose => ({ ...pose, hip: [pose.hip[0], pose.hip[1] - 8], arms: [{ at: [131, 86] }, { turn: 'turn' in pose.arms[1] ? pose.arms[1].turn : [0, 0] }], legs: [raised(pose.legs[0], 8), raised(pose.legs[1], 8)] })),
    behind: () => [floor(), ['marble', box(56, 170, 96, 6, 3)], ['cream', box(60, 168, 88, 4, 2)], ['line', 'M148 170L156 78M155 89H129'], ['bright', box(150, 68, 14, 12, 3)]],
  },
  briskWalk: {
    view: 'side', go: 135, round: true, goesBy: 92, still: 0,
    poses: walk({ stride: 23, lift: 9, swing: 34, lean: 6, elbow: 70, bob: 1.8 }),
    behind: (rig) => [...hills, floor(), ground(rig, 46)],
  },
  hill: {
    view: 'side', go: 480, round: true, goesBy: 2, still: 0,
    poses: [
      { hip: [98, 91], lean: 13, arms: [{ turn: [-26, 20] }, { turn: [30, 84] }], legs: [{ at: [120, 143] }, { at: [88, 159] }], prop: 0 },
      { hip: [102, 80.6], lean: 9, arms: [{ turn: [2, 52] }, { turn: [2, 52] }], legs: [{ at: [104, 151] }, { at: [106, 130], toe: 18 }], prop: 0.5 },
      { hip: [98, 91], lean: 13, arms: [{ turn: [30, 84] }, { turn: [-26, 20] }], legs: [{ at: [88, 159] }, { at: [120, 143] }], prop: 1 },
      { hip: [102, 80.6], lean: 9, arms: [{ turn: [2, 52] }, { turn: [2, 52] }], legs: [{ at: [106, 130], toe: 18 }, { at: [104, 151] }], prop: 1.5 },
    ],
    behind: (rig) => [['lineSoft', 'M-4 147L204 43'], stairs(rig.prop)],
  },
  easyWalk: {
    view: 'side', go: 210, round: true, goesBy: 68, still: 0,
    poses: walk({ stride: 17, lift: 6, swing: 18, lean: 1, elbow: 12 }),
    behind: (rig) => [...hills, floor(), ground(rig, 34)],
  },

  // ---------- to loosen up and cool down
  neck: {
    view: 'front', go: 1500, stay: 900, frame: [46, 8, 108, 108],
    poses: ([0, 30, 0, -30] as const).map((head) => facing({ head })),
    round: true,
  },
  chest: {
    view: 'side', go: 1600, stay: 900,
    poses: [standing({ round: 3, arms: [{ turn: [-22, -10] }, { turn: [-18, -8] }] }), standing({ lean: -5, round: -5, head: -10, shrug: [-3, 0], belly: 1, arms: [{ turn: [-50, -46] }, { turn: [-46, -44] }] })],
    behind: () => [floor()],
  },
  calfStretch: {
    view: 'side', go: 1500, stay: 1000,
    poses: [
      { hip: [100, 103], lean: 12, arms: [{ at: [146, 77] }, { at: [147, 77] }], legs: [flat(74), flat(116)] },
      { hip: [110, 108.6], lean: 16, arms: [{ at: [146, 77] }, { at: [147, 77] }], legs: [flat(74), flat(122)] },
    ],
    behind: () => [floor(), wall(151, -1)],
  },
  sideStretch: {
    view: 'front', go: 1700, stay: 1000,
    poses: [
      facing({ arms: [{ turn: [150, 176] }, { at: [12.5, -8], of: 'hip' }] }),
      facing({ hip: [98, 99.8], lean: 20, head: 6, arms: [{ turn: [184, 210] }, { at: [12.5, -8], of: 'hip' }] }),
    ],
    behind: () => [floor()],
  },
  hipSeat: {
    view: 'front', go: 1700, stay: 900,
    poses: ([[88, -78, 122], [76, -90, 127]] as const).map(([thigh, shin, hand]): Pose => ({ hip: [100, SEAT_Y], cross: true, arms: [{ at: [73, hand] }, { at: [108, 129] }], legs: [{ turn: [thigh, shin], size: [0.64, 0.98], toe: -90 }, { at: [111, 171], size: [0.32, 1] }] })),
    behind: () => [floor(), ...chairFront()],
  },
  hipFront: {
    view: 'side', go: 1600, stay: 1000,
    poses: [
      { hip: [98, 103], lean: 4, round: -2, arms: ON_HIPS, legs: [tip(56, 30), flat(118)] },
      { hip: [106, 107], lean: -5, round: 2, arms: ON_HIPS, legs: [tip(56, 40), flat(118)] },
    ],
    behind: () => [floor()],
  },
  hamstring: {
    view: 'side', go: 1600, stay: 1000,
    poses: [
      { hip: [90, 101], lean: 6, arms: [{ at: [6, -8], of: 'hip' }, { at: [8, -8], of: 'hip' }], legs: [heel(116.5, -34), flat(92)] },
      { hip: [82, 107], lean: 40, head: -8, arms: [{ at: [19, 19], of: 'hip' }, { at: [21, 19], of: 'hip' }], legs: [heel(116.5, -34), flat(92)] },
    ],
    behind: () => [floor()],
  },
  catCow: {
    view: 'side', go: 1800, stay: 260, frame: LOW,
    poses: [
      { hip: FOURS, lean: 82, round: 0, head: -8, arms: [{ at: [111, 172] }, { at: [113, 172] }], legs: [KNEE, KNEE] },
      { hip: [71, 135], lean: 89, round: 14, head: 42, arms: [{ at: [111, 172] }, { at: [113, 172] }], legs: [KNEE, KNEE] },
    ],
    behind: () => [mat(18, 182)],
  },
  child: {
    view: 'side', go: 2100, stay: 1300, frame: LOW,
    poses: [
      { hip: overKnee(84, 0), lean: 82, head: -8, arms: [{ at: [125, 172] }, { at: [127, 172] }], legs: [KNEE, KNEE] },
      { hip: overKnee(84, 68), lean: 97, head: 6, arms: [{ at: [129, 172] }, { at: [130, 172] }], legs: [{ turn: [68, -91], toe: 176 }, { turn: [68, -91], toe: 176 }] },
    ],
    behind: () => [mat(12, 184)],
  },
  openBook: {
    view: 'side', go: 2000, stay: 800, frame: FROM_ABOVE,
    poses: [SIDE, { ...SIDE, round: -1, arms: [{ turn: [186, 190] }, SIDE.arms[1]] }],
    behind: () => [matAbove, ['marble', box(128, 98, 40, 46, 9)]],
  },
  sideRest: {
    view: 'side', go: 2200, stay: 0, frame: FROM_ABOVE, still: 0,
    poses: [
      { ...SIDE, arms: [{ turn: [30, 96] }, { turn: [40, 100] }] },
      { ...SIDE, belly: 2.5, arms: [{ turn: [30, 96] }, { turn: [40, 100] }] },
    ],
    behind: () => [matAbove, ['marble', box(128, 98, 40, 46, 9)]],
    among: () => [['cream', box(80, 124, 34, 42, 9)]],
  },
  breath: {
    view: 'side', go: 3200, stay: 0, frame: [28, 44, 144, 144],
    poses: [
      { hip: [78, SEAT_Y], lean: 1, arms: [{ at: [11, 13], of: 'body' }, { at: [12, 20], of: 'body' }], legs: SIT.legs, belly: 0 },
      { hip: [78, SEAT_Y], lean: 0, arms: [{ at: [15.5, 13], of: 'body' }, { at: [14, 20], of: 'body' }], legs: SIT.legs, belly: 5.5 },
    ],
    behind: () => [floor(), ...chair(72, -1)],
  },
};

/** A foot on something higher than the floor. */
function raised(leg: Leg, by: number): Leg {
  return 'at' in leg ? { ...leg, at: [leg.at[0], leg.at[1] - by] } : leg;
}

export const artFor = (key: string | undefined): MoveArt | null => (key ? (MOVE_ART[key] ?? null) : null);

/** How far along she looks: her own stage, so the drawing looks like her. Nobody else has a bump. */
export const bumpFor = (stage: MoveStage): number => (stage === 'third' ? 1 : stage === 'second' ? 0.6 : 0);

// ---------- the whole move, moment by moment

const eased = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

/** The point that shows the move best. */
export const stillOf = (art: MoveArt): Pose => art.poses[art.still ?? 1] ?? art.poses[0]!;

/** Where it starts and where it goes, for a picture that stays still. One for a move that holds or goes round. */
export function twoOf(art: MoveArt): readonly Pose[] {
  const key = stillOf(art);
  return key === art.poses[0] ? [key] : [art.poses[0]!, key];
}

/** How long one time through takes, there and back. */
export function lengthOf(art: MoveArt): number {
  const ways = art.round ? art.poses.length : (art.poses.length - 1) * 2;
  return ways * (art.go + (art.stay ?? 0));
}

/** Her, this far (0 to 1) through one time of the move. The end is the start again. */
export function poseAt(art: MoveArt, through: number): Pose {
  const { poses, go, stay = 0 } = art;
  const first = poses[0]!;
  const order = art.round ? [...poses, { ...first, prop: (first.prop ?? 0) + (art.goesBy ?? 0) }] : [...poses, ...poses.slice(0, -1).reverse()];
  const piece = go + stay;
  // A walk never slows down between two points; everything else eases in and out.
  const steady = art.round === true && stay === 0 && poses.length > 4;
  const at = Math.min(1, Math.max(0, through)) * piece * (order.length - 1);
  const from = Math.min(order.length - 2, Math.floor(at / piece + 1e-9));
  const t = Math.min(1, Math.max(0, (at - from * piece - stay) / go));
  return between(order[from]!, order[from + 1]!, steady ? t : eased(t));
}

// ---------- the drawing, back to front

export type FigurePaint = 'marble' | 'cream' | 'bright' | 'dark' | 'soft' | 'skin' | 'skinFar' | 'top' | 'leg' | 'legFar' | 'shoe' | 'hair';

export interface Layer {
  d: string;
  fill?: FigurePaint;
  /** The gold line along it, in line widths. */
  line?: number;
  /** A quiet line: the floor, a rail. */
  faint?: true;
  /** No round ends, so a line with no length isn't a dot. */
  flat?: true;
}

const ofStage = ([paint, d]: StageShape): Layer =>
  paint === 'line' ? { d, line: 1 }
  : paint === 'mark' ? { d, line: 1, flat: true }
  : paint === 'cable' ? { d, line: 1.4 }
  : paint === 'lineSoft' ? { d, line: 0.9, faint: true }
  : paint === 'softFlat' ? { d, fill: 'soft' }
  : { d, fill: paint, line: 0.9 };

// Her outline is a line twice as wide behind each part of her, so where two parts meet there's none.
const OF_HER: Readonly<Record<FigurePart, Omit<Layer, 'd'>>> = {
  farLine: { line: 2 },
  farSkin: { fill: 'skinFar' },
  farLeg: { fill: 'legFar' },
  farShoe: { fill: 'shoe' },
  line: { line: 2 },
  top: { fill: 'top' },
  leg: { fill: 'leg' },
  shoe: { fill: 'shoe' },
  overLine: { line: 2 },
  over: { fill: 'leg' },
  overShoe: { fill: 'shoe' },
  skin: { fill: 'skin' },
  hairLine: { line: 1.6 },
  hair: { fill: 'hair' },
  face: { line: 0.7 },
  armLine: { line: 2 },
  arm: { fill: 'skin' },
};
const FAR: readonly FigurePart[] = ['farLine', 'farSkin', 'farLeg', 'farShoe'];

/** Everything in the picture, back to front: what's behind her, her, and what's in front. */
export function layersOf(art: MoveArt, pose: Pose, bump: number): Layer[] {
  const her = figureOf(pose, { view: art.view, bump });
  const rig = rigOf(pose, art.view);
  const parts = (names: readonly FigurePart[]) => names.map((part): Layer => ({ d: her[part], ...OF_HER[part] }));
  return [
    ...(art.behind?.(rig) ?? []).map(ofStage),
    ...parts(FAR),
    ...(art.among?.(rig) ?? []).map(ofStage),
    ...parts(FIGURE_PARTS.filter((part) => !FAR.includes(part))),
    ...(art.front?.(rig) ?? []).map(ofStage),
  ].filter((layer) => layer.d !== '');
}

type Frame = readonly [number, number, number, number];
/** Up from the middle of her head to the top of her hair, and below the floor. */
const OVER = 26;
const UNDER = 9;
/** The part of the stage a move takes: as wide as the stage, and from the floor up to where she reaches. */
export function frameOf(art: MoveArt): Frame {
  if (art.frame) return art.frame;
  const rigs = art.poses.map((pose) => rigOf(pose, art.view));
  const top = Math.max(0, Math.min(...rigs.flatMap((rig) => [rig.head[1] - OVER, ...rig.hands.map((hand) => hand[1] - UNDER)])));
  return [0, top, 200, FLOOR + UNDER - top];
}

const ROOM = 16;
/** The square around her, for a picture as small as a row's. */
export function closeUp(art: MoveArt): Frame {
  const rig = rigOf(stillOf(art), art.view);
  const spots = [rig.hip, rig.head, ...rig.elbows, ...rig.hands, ...rig.knees, ...rig.ankles, ...rig.toes];
  const [xs, ys] = [spots.map((p) => p[0]), spots.map((p) => p[1])];
  const [left, right, top, foot] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const side = Math.max(right - left, foot - top) + 2 * ROOM;
  return [(left + right - side) / 2, (top + foot - side) / 2, side, side];
}
