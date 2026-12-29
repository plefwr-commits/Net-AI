// The figure that shows how a move is done. She's drawn from a handful of joints:
// a move says where her hips, hands and feet are at each point (art/moveArt.ts),
// and this works out how her knees and elbows bend to get there, so her arms and
// legs never stretch and a foot on the floor stays where it is.
//
// She's seen from the side, facing right, or from the front. Everything is on a
// 200-unit stage with the floor at 176. Angles are in degrees: 0 hangs straight
// down, 90 points ahead (or out to the side, from the front) and 180 is up.

export type Pt = readonly [number, number];

/** How a shape on the stage is painted. "line" is the gold line alone, and a "mark" is one that comes and goes. */
export type StagePaint = 'marble' | 'cream' | 'bright' | 'dark' | 'soft' | 'softFlat' | 'line' | 'lineSoft' | 'cable' | 'mark';
export type StageShape = readonly [StagePaint, string];

/** Where a hand is: by the angles of the two halves of the arm, or a spot it holds on to. */
export type Arm =
  | { turn: Pt; size?: Pt }
  | {
      at: Pt;
      /** A spot on the stage, counted from her hips, or on her body (how far in front, how far up). */
      of?: 'stage' | 'hip' | 'body';
      /** 1 bends the elbow behind her (or out to the side), -1 the other way. */
      bend?: 1 | -1;
      /** How long the two halves look, for an arm that points toward us. */
      size?: Pt;
    };

export type Leg = (
  | { turn: Pt }
  | { at: Pt; bend?: 1 | -1 }
  /** Both spots, for a knee that points toward us. It can only look shorter than it is. */
  | { at: Pt; knee: Pt }
) & {
  /** Which way the toes point: 0 is flat on the floor, 90 is straight down, -90 straight up. */
  toe?: number;
  size?: Pt;
};

export interface Pose {
  hip: Pt;
  /** How far she leans ahead (to the right, from the front). -90 lies on her back, 90 faces the floor. */
  lean?: number;
  /** How much her back rounds. */
  round?: number;
  head?: number;
  /** Shoulders moved ahead and up. */
  shrug?: Pt;
  /** A breath in her belly. */
  belly?: number;
  /** From the side: the arm and leg closest to us come first. From the front: the ones on our left. */
  arms: readonly [Arm, Arm];
  legs: readonly [Leg, Leg];
  /** From the front: her first leg crosses over the other one. */
  cross?: true;
  /** Something on the stage that moves by itself (the ground going by, a flower that opens). */
  prop?: number;
}

export interface Rig {
  hip: Pt;
  neck: Pt;
  head: Pt;
  headTurn: number;
  shoulders: readonly [Pt, Pt];
  elbows: readonly [Pt, Pt];
  hands: readonly [Pt, Pt];
  /** Where each leg starts. */
  hips: readonly [Pt, Pt];
  knees: readonly [Pt, Pt];
  ankles: readonly [Pt, Pt];
  toes: readonly [Pt, Pt];
  lean: number;
  prop: number;
}

export type View = 'side' | 'front';

export const STAGE = 200;
export const FLOOR = 176;
export const THIGH = 37;
export const SHIN = 36;
export const UPPER = 23;
export const FORE = 21;
export const TORSO = 43;
/** From the ankle to the floor. */
export const ANKLE = 5;
/** From the ankle to the ball of the foot, and to the end of her shoe. */
const BALL = 10;
export const SHOE_TIP = 12.5;
const NECK = 16.5;
/** Half the width of her hips and her shoulders, from the front. */
const HIPS = 7;
const SHOULDERS = 13.5;
/** How far up her back the arms start. */
const ARM_UP = 0.88;

const rad = (deg: number) => (deg * Math.PI) / 180;
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
const by = (a: Pt, n: number): Pt => [a[0] * n, a[1] * n];
const less = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const far = (a: Pt) => Math.hypot(a[0], a[1]);
/** The way a limb points: 0 is down, 90 is ahead. */
export const way = (deg: number): Pt => [Math.sin(rad(deg)), Math.cos(rad(deg))];
const mixed = (a: number, b: number, t: number) => a + (b - a) * t;
const mixedPt = (a: Pt, b: Pt, t: number): Pt => [mixed(a[0], b[0], t), mixed(a[1], b[1], t)];
const ONE: Pt = [1, 1];

/** How high an ankle is when the foot is on the floor: flat, on its toes (above 0) or on its heel. */
export function ankleUp(toe: number): number {
  const [s, c] = [Math.sin(rad(toe)), Math.cos(rad(toe))];
  return toe > 0 ? s * SHOE_TIP + c * ANKLE : -s * 4 + c * ANKLE;
}

/** Up along her back, and out of her front. */
const upOf = (lean: number): Pt => [Math.sin(rad(lean)), -Math.cos(rad(lean))];
const frontOf = (lean: number): Pt => [Math.cos(rad(lean)), Math.sin(rad(lean))];

/** The joint between two bones, and where the second one ends when the spot is too far to reach. */
function reach(from: Pt, to: Pt, a: number, b: number, side: number): { joint: Pt; end: Pt } {
  const gap = less(to, from);
  const d = Math.max(0.01, far(gap));
  const reached = Math.min(Math.max(d, Math.abs(a - b) + 0.01), a + b - 0.01);
  const u = by(gap, 1 / d);
  const along = (a * a - b * b + reached * reached) / (2 * reached);
  const out = Math.sqrt(Math.max(0, a * a - along * along)) * side;
  return { joint: [from[0] + u[0] * along + u[1] * out, from[1] + u[1] * along - u[0] * out], end: add(from, by(u, reached)) };
}

const spineAt = (hip: Pt, lean: number, round: number, s: number): Pt => {
  const bow = -4 * round * s * (1 - s);
  return add(add(hip, by(upOf(lean), TORSO * s)), by(frontOf(lean), bow));
};

export function rigOf(pose: Pose, view: View): Rig {
  const { hip, lean = 0, round = 0, head = 0, shrug = [0, 0], prop = 0 } = pose;
  const up = upOf(lean);
  const front = frontOf(lean);
  const neck = spineAt(hip, lean, round, 1);
  const headTurn = lean + head;
  const middle = add(neck, by(upOf(lean + head * 0.8), NECK));
  const top = spineAt(hip, lean, round, ARM_UP);
  const each = <T,>(make: (i: 0 | 1, sign: 1 | -1) => T): [T, T] => [make(0, -1), make(1, 1)];

  const arms = each((i, sign) => {
    const arm = pose.arms[i];
    // From the front, the arm on our left is a mirror image of the one on our right.
    const mirror = view === 'front' ? sign : 1;
    const lift: Pt = view === 'front' ? [front[0] * SHOULDERS * sign + up[0] * shrug[1], front[1] * SHOULDERS * sign + up[1] * shrug[1]] : add(by(front, shrug[0]), by(up, shrug[1]));
    const shoulder = add(top, lift);
    const size = arm.size ?? ONE;
    if ('turn' in arm) {
      const w = (deg: number): Pt => [way(deg)[0] * mirror, way(deg)[1]];
      const elbow = add(shoulder, by(w(arm.turn[0]), UPPER * size[0]));
      return { shoulder, elbow, hand: add(elbow, by(w(arm.turn[1]), FORE * size[1])) };
    }
    const spot = arm.of === 'hip' ? add(hip, arm.at) : arm.of === 'body' ? add(hip, add(by(front, arm.at[0]), by(up, arm.at[1]))) : arm.at;
    const { joint, end } = reach(shoulder, spot, UPPER * size[0], FORE * size[1], (arm.bend ?? 1) * (view === 'front' ? sign : -1));
    return { shoulder, elbow: joint, hand: end };
  });

  const legs = each((i, sign) => {
    const leg = pose.legs[i];
    const mirror = view === 'front' ? sign : 1;
    const from = view === 'front' ? add(hip, by(front, HIPS * sign)) : hip;
    const size = leg.size ?? ONE;
    const toe = leg.toe ?? 0;
    const toes = (ankle: Pt): Pt => add(ankle, view === 'front' ? [0, ANKLE] : [Math.cos(rad(toe)) * BALL - Math.sin(rad(toe)) * ANKLE, Math.sin(rad(toe)) * BALL + Math.cos(rad(toe)) * ANKLE]);
    if ('turn' in leg) {
      const w = (deg: number): Pt => [way(deg)[0] * mirror, way(deg)[1]];
      const knee = add(from, by(w(leg.turn[0]), THIGH * size[0]));
      const ankle = add(knee, by(w(leg.turn[1]), SHIN * size[1]));
      return { from, knee, ankle, toe: toes(ankle) };
    }
    if ('knee' in leg) return { from, knee: leg.knee, ankle: leg.at, toe: toes(leg.at) };
    const { joint, end } = reach(from, leg.at, THIGH * size[0], SHIN * size[1], (leg.bend ?? 1) * mirror);
    return { from, knee: joint, ankle: end, toe: toes(end) };
  });

  return {
    hip,
    neck,
    head: middle,
    headTurn,
    shoulders: [arms[0].shoulder, arms[1].shoulder],
    elbows: [arms[0].elbow, arms[1].elbow],
    hands: [arms[0].hand, arms[1].hand],
    hips: [legs[0].from, legs[1].from],
    knees: [legs[0].knee, legs[1].knee],
    ankles: [legs[0].ankle, legs[1].ankle],
    toes: [legs[0].toe, legs[1].toe],
    lean,
    prop,
  };
}

// ---------- between two poses

const mixArm = (a: Arm, b: Arm, t: number): Arm => {
  const size = mixedPt(a.size ?? ONE, b.size ?? ONE, t);
  if ('turn' in a && 'turn' in b) return { turn: mixedPt(a.turn, b.turn, t), size };
  if ('at' in a && 'at' in b && (a.of ?? 'stage') === (b.of ?? 'stage')) return { ...a, at: mixedPt(a.at, b.at, t), size };
  throw new Error('An arm keeps to angles or to a spot through a whole move.');
};

const mixLeg = (a: Leg, b: Leg, t: number): Leg => {
  const rest = { toe: mixed(a.toe ?? 0, b.toe ?? 0, t), size: mixedPt(a.size ?? ONE, b.size ?? ONE, t) };
  if ('turn' in a && 'turn' in b) return { turn: mixedPt(a.turn, b.turn, t), ...rest };
  if ('knee' in a && 'knee' in b) return { at: mixedPt(a.at, b.at, t), knee: mixedPt(a.knee, b.knee, t), ...rest };
  if ('at' in a && 'at' in b && !('knee' in a) && !('knee' in b)) return { at: mixedPt(a.at, b.at, t), bend: a.bend, ...rest };
  throw new Error('A leg keeps to angles or to a spot through a whole move.');
};

export function between(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: mixedPt(a.hip, b.hip, t),
    lean: mixed(a.lean ?? 0, b.lean ?? 0, t),
    round: mixed(a.round ?? 0, b.round ?? 0, t),
    head: mixed(a.head ?? 0, b.head ?? 0, t),
    shrug: mixedPt(a.shrug ?? [0, 0], b.shrug ?? [0, 0], t),
    belly: mixed(a.belly ?? 0, b.belly ?? 0, t),
    prop: mixed(a.prop ?? 0, b.prop ?? 0, t),
    cross: a.cross,
    arms: [mixArm(a.arms[0], b.arms[0], t), mixArm(a.arms[1], b.arms[1], t)],
    legs: [mixLeg(a.legs[0], b.legs[0], t), mixLeg(a.legs[1], b.legs[1], t)],
  };
}

// ---------- the drawing

const n = (x: number) => String(Math.round(x * 100) / 100 || 0);
const p = (a: Pt) => `${n(a[0])} ${n(a[1])}`;

/** A smooth closed line through these points. They all go round the same way, so two that overlap never cut a hole. */
function smooth(given: readonly Pt[], pull = 1 / 6): string {
  const turn = given.reduce((sum, a, i) => sum + a[0] * given[(i + 1) % given.length]![1] - given[(i + 1) % given.length]![0] * a[1], 0);
  const points = turn < 0 ? [...given].reverse() : given;
  const at = (i: number) => points[(i + points.length) % points.length]!;
  let d = `M${p(at(0))}`;
  for (let i = 0; i < points.length; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${p(add(b, by(less(c, a), pull)))} ${p(less(c, by(less(e, b), pull)))} ${p(c)}`;
  }
  return `${d}Z`;
}

/** One half of an arm or a leg: round at both ends, a little fuller in between. */
function limb(a: Pt, b: Pt, ra: number, rb: number, full: number): string {
  const gap = less(b, a);
  const u = by(gap, 1 / Math.max(0.01, far(gap)));
  const side: Pt = [u[1], -u[0]];
  const mid = mixedPt(a, b, 0.42);
  const s = (at: Pt, r: number) => p(add(at, by(side, r)));
  return `M${s(a, ra)}Q${s(mid, full)} ${s(b, rb)}A${n(rb)} ${n(rb)} 0 0 1 ${s(b, -rb)}Q${s(mid, -full)} ${s(a, -ra)}A${n(ra)} ${n(ra)} 0 0 1 ${s(a, ra)}Z`;
}

/** The same, left open where the arm meets the shoulder, so no line crosses her top. */
function openLimb(a: Pt, b: Pt, ra: number, rb: number, full: number, from: number): string {
  const start = mixedPt(a, b, from);
  const gap = less(b, a);
  const u = by(gap, 1 / Math.max(0.01, far(gap)));
  const side: Pt = [u[1], -u[0]];
  const mid = mixedPt(a, b, 0.55);
  const r = ra * (1 - from) + full * from;
  const s = (at: Pt, by_: number) => p(add(at, by(side, by_)));
  return `M${s(start, r)}Q${s(mid, full)} ${s(b, rb)}M${s(start, -r)}Q${s(mid, -full)} ${s(b, -rb)}`;
}

/** Points drawn upright around a middle, turned with her. */
function placed(points: readonly Pt[], at: Pt, turn: number, flip = 1): Pt[] {
  const [c, s] = [Math.cos(rad(turn)), Math.sin(rad(turn))];
  return points.map(([x, y]) => [at[0] + x * flip * c - y * s, at[1] + x * flip * s + y * c]);
}

const round = (at: Pt, r: number) => `M${p([at[0] - r, at[1]])}A${n(r)} ${n(r)} 0 1 1 ${p([at[0] + r, at[1]])}A${n(r)} ${n(r)} 0 1 1 ${p([at[0] - r, at[1]])}Z`;

/** How deep she is in front and behind, from her hips up. */
const SIDE_BODY: readonly (readonly [number, number, number])[] = [
  [-0.13, 3.5, 5],
  [0.02, 7.2, 9.6],
  [0.16, 7.6, 9.4],
  [0.28, 7.2, 7.6],
  [0.4, 6.8, 6.2],
  [0.53, 7, 5.8],
  [0.68, 8.9, 6.7],
  [0.82, 7.6, 7.2],
  [0.95, 4.2, 5.4],
];
const FRONT_BODY: readonly (readonly [number, number])[] = [
  [-0.12, 10],
  [0.02, 13.6],
  [0.16, 13.4],
  [0.34, 10.6],
  [0.5, 9.4],
  [0.68, 11],
  [0.82, 13],
  [0.92, 11],
  [1, 4.6],
];
/** Where her top ends and her leggings begin. */
const WAIST = 0.36;
/** A baby on the way: how far her belly comes out, where it's roundest, and how far it reaches down and up. */
const BUMP = { out: 13.5, at: 0.27, down: 0.27, up: 0.37 } as const;
/** Round like a ball, tucked in quickly below and slowly above. */
const bumpAt = (s: number, bump: number) => {
  const away = (s - BUMP.at) / (s < BUMP.at ? BUMP.down : BUMP.up);
  return BUMP.out * bump * Math.max(0, 1 - away * away) ** 0.8;
};
/** Enough spots along it for the curve to stay round. */
const BUMP_SPOTS = [-0.13, -0.02, 0.04, 0.12, 0.2, 0.28, 0.36, 0.44, 0.52, 0.6, 0.68, 0.82, 0.95] as const;
/** How deep she is in front at any spot from her hips up. */
function deepAt(s: number): number {
  const next = Math.max(1, SIDE_BODY.findIndex(([at]) => at >= s));
  const [a, b] = [SIDE_BODY[next - 1]!, SIDE_BODY[next]!];
  return mixed(a[1], b[1], (s - a[0]) / (b[0] - a[0]));
}

export interface FigureLook {
  view: View;
  /** 0 to 1: how far along she is. */
  bump: number;
}

/** The parts of her, back to front, each as one path. */
export const FIGURE_PARTS = ['farLine', 'farSkin', 'farLeg', 'farShoe', 'line', 'top', 'leg', 'shoe', 'overLine', 'over', 'overShoe', 'skin', 'hairLine', 'hair', 'face', 'armLine', 'arm'] as const;
export type FigurePart = (typeof FIGURE_PARTS)[number];

const ARM_R = [4.3, 3.4, 2.7] as const;
const LEG_R = [8.2, 5.1, 3.1] as const;

const SHOE: readonly Pt[] = [[-5.2, 1.4], [-4.4, -2.4], [0.4, -4.4], [4.6, -1.8], [10.6, 0.6], [14, 2.8], [13.6, 5], [4, 5.2], [-3.6, 5.2]];
const SHOE_FRONT: readonly Pt[] = [[-3, -3.6], [3, -3.6], [4.6, 1.6], [5.2, 4.4], [0.6, 5.6], [-4, 4.8], [-3.8, 1.2]];

const FACE_SIDE: readonly Pt[] = [[-1.5, -9.6], [4.6, -8.6], [7.8, -4.6], [8.1, -1.4], [9.7, 1.5], [8.3, 3], [8.1, 5.6], [5.6, 8.7], [1.6, 8.6], [-3, 6], [-7.4, 2], [-8, -4.6]];
const HAIR_SIDE: readonly Pt[] = [[5.6, -9], [7.9, -5.6], [4.8, -5.2], [1.2, -2.6], [-0.4, 1.6], [-2.4, 4.8], [-5.6, 6], [-8.6, 2.4], [-9.8, -3], [-7.6, -8.6], [-2, -11.2], [2.6, -10.8]];
const BUN_SIDE: Pt = [-6.4, -11.8];
const FACE_FRONT: readonly Pt[] = [[0, -9.8], [5.6, -8], [7.7, -2.4], [7, 3], [3.8, 7.8], [0, 9.4], [-3.8, 7.8], [-7, 3], [-7.7, -2.4], [-5.6, -8]];
const HAIR_FRONT: readonly Pt[] = [[0, -11.2], [6, -9.4], [8.9, -3.8], [8.2, 2.4], [6.6, -1.2], [3.6, -5.4], [0, -6.6], [-3.6, -5.4], [-6.6, -1.2], [-8.2, 2.4], [-8.9, -3.8], [-6, -9.4]];
const BUN_FRONT: Pt = [0, -13.4];
const BUN = 4.4;
/** Eyes softly closed, and the start of a smile. */
const CALM_SIDE: readonly (readonly [Pt, Pt, Pt])[] = [[[3.4, -0.6], [4.8, 0.7], [6.2, -0.4]], [[5, 5.4], [6, 5.9], [7.2, 5]]];
const CALM_FRONT: readonly (readonly [Pt, Pt, Pt])[] = [[[-4.4, 0.4], [-3, 1.7], [-1.6, 0.4]], [[1.6, 0.4], [3, 1.7], [4.4, 0.4]], [[-1.9, 4.8], [0, 6.3], [1.9, 4.8]]];

function bodyOf(pose: Pose, look: FigureLook): { all: string; low: string; under: string } {
  const { hip, lean = 0, round: bow = 0, belly = 0 } = pose;
  const front = frontOf(lean);
  const at = (s: number, out: number) => add(spineAt(hip, lean, bow, s), by(front, out));
  const grown = (s: number) => bumpAt(s, look.bump) + belly * Math.exp(-(((s - 0.36) / 0.2) ** 2));
  if (look.view === 'front') {
    const wide = (s: number, w: number) => w + grown(s) * 0.26;
    const edge = (sign: number) => FRONT_BODY.map(([s, w]) => at(s, wide(s, w) * sign));
    const low = FRONT_BODY.filter(([s]) => s < WAIST);
    // From the front a bump shows as her top reaching lower, and the round line under it.
    const drop = 0.22 * look.bump;
    const waist = [at(WAIST, wide(WAIST, 10.4)), ...(look.bump > 0 ? [at(WAIST - 0.02 - drop * 0.75, 7)] : []), at(WAIST - 0.02 - drop, 0), ...(look.bump > 0 ? [at(WAIST - 0.02 - drop * 0.75, -7)] : []), at(WAIST, -wide(WAIST, 10.4))];
    const under = look.bump > 0 ? `M${p(at(WAIST - 0.02 - drop * 0.75, 7))}Q${p(at(WAIST - 0.02 - drop * 1.25, 0))} ${p(at(WAIST - 0.02 - drop * 0.75, -7))}` : '';
    return { under, all: smooth([...edge(1), ...edge(-1).reverse()]), low: smooth([...low.map(([s, w]) => at(s, wide(s, w))), ...waist, ...low.map(([s, w]) => at(s, -wide(s, w))).reverse()]) };
  }
  const spots = look.bump > 0 ? BUMP_SPOTS.map((s) => [s, deepAt(s)] as const) : SIDE_BODY;
  const fronts = spots.map(([s, f]) => at(s, f + grown(s)));
  const backs = SIDE_BODY.map(([s, , b]) => at(s, -b));
  // Her leggings sit under the bump, and her top goes over it.
  const waist = WAIST - 0.24 * look.bump;
  return {
    under: '',
    all: smooth([...fronts, ...backs.reverse()]),
    low: smooth([
      ...spots.filter(([s]) => s < waist - 0.01).map(([s, f]) => at(s, f + grown(s))),
      at(waist, deepAt(waist) + grown(waist)),
      at(mixed(waist, WAIST, 0.4) + 0.015, 0),
      at(WAIST, -6.7),
      ...SIDE_BODY.filter(([s]) => s < WAIST).map(([s, , b]) => at(s, -b)).reverse(),
    ]),
  };
}

/** Everything she's made of, for one pose. */
export function figureOf(pose: Pose, look: FigureLook): Record<FigurePart, string> {
  const rig = rigOf(pose, look.view);
  const front = look.view === 'front';
  const body = bodyOf(pose, look);

  const arm = (i: 0 | 1) => {
    const [s, e, h] = [rig.shoulders[i], rig.elbows[i], rig.hands[i]];
    const gap = less(h, e);
    const palm = add(h, by(gap, 4.2 / Math.max(4, far(gap))));
    const upper = limb(s, e, ARM_R[0], ARM_R[1], 3.9);
    const lower = limb(e, h, ARM_R[1], ARM_R[2], 3.5) + limb(h, palm, ARM_R[2], 2.5, 3);
    return { fill: upper + lower, line: openLimb(s, e, ARM_R[0], ARM_R[1], 3.9, 0.3), lower };
  };
  const leg = (i: 0 | 1) => {
    const [k, a] = [rig.knees[i], rig.ankles[i]];
    const from = front ? add(rig.hip, by(frontOf(rig.lean), HIPS * (i === 0 ? -1 : 1))) : rig.hip;
    const toe = pose.legs[i].toe ?? 0;
    return {
      fill: limb(from, k, front ? 7.4 : LEG_R[0], LEG_R[1], front ? 6.9 : 7.6) + limb(k, a, LEG_R[1], LEG_R[2], 5.5),
      low: limb(k, a, LEG_R[1], LEG_R[2], 5.5),
      shoe: smooth(placed(front ? SHOE_FRONT : SHOE, a, toe, front && i === 0 ? -1 : 1)),
    };
  };

  const face = smooth(placed(front ? FACE_FRONT : FACE_SIDE, rig.head, rig.headTurn));
  const hair = smooth(placed(front ? HAIR_FRONT : HAIR_SIDE, rig.head, rig.headTurn));
  const [bunAt] = placed([front ? BUN_FRONT : BUN_SIDE], rig.head, rig.headTurn);
  const bun = round(bunAt!, BUN);
  const calm = (front ? CALM_FRONT : CALM_SIDE)
    .map((bow) => placed(bow, rig.head, rig.headTurn))
    .map(([a, b, c]) => `M${p(a!)}Q${p(b!)} ${p(c!)}`)
    .join('');
  const throat = limb(spineAt(rig.hip, rig.lean, pose.round ?? 0, 0.93), rig.head, front ? 4.2 : 4.1, 3.7, 3.7);

  const [a0, a1] = [arm(0), arm(1)];
  const [l0, l1] = [leg(0), leg(1)];
  // From the front both legs are as close to us; from the side, one arm and one leg are behind her.
  const behind = front ? '' : a1.fill;
  return {
    farLine: front ? '' : behind + l1.fill + l1.shoe,
    farSkin: behind,
    farLeg: front ? '' : l1.fill,
    farShoe: front ? '' : l1.shoe,
    line: (front ? l1.fill + l1.shoe + a1.fill : '') + a0.fill + body.all + throat + face + l0.fill + l0.shoe,
    overLine: pose.cross ? l0.low + l0.shoe : '',
    over: pose.cross ? l0.low : '',
    overShoe: pose.cross ? l0.shoe : '',
    skin: throat + face,
    top: body.all,
    leg: body.low + l0.fill + (front ? l1.fill : ''),
    shoe: l0.shoe + (front ? l1.shoe : ''),
    hairLine: hair + bun,
    hair: hair + bun,
    face: calm + body.under,
    armLine: a0.line + a0.lower + (front ? a1.line + a1.lower : ''),
    arm: a0.fill + (front ? a1.fill : ''),
  };
}
