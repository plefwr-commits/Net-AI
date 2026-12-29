// The drawings that show how to do each move of her stage: one for every move
// the app knows, arms and legs that never stretch, hands and feet that stay
// where they're put, and nothing under the floor or outside the picture.

import { STAGE_MOVES } from '@core/stageMoveList.ts';
import { MOVE_STAGES } from '@core/stageMoves.ts';

import { artFor, bumpFor, closeUp, frameOf, layersOf, lengthOf, MOVE_ART, type MoveArt, poseAt, stillOf, twoOf } from '@/art/moveArt.ts';
import { FLOOR, type Leg, type Pose, type Pt, rigOf } from '@/art/moveFigure.ts';

const UPPER = 23;
const FORE = 21;
const THIGH = 37;
const SHIN = 36;
const TIMES = Array.from({ length: 49 }, (_, i) => i / 48);
const each = Object.entries(MOVE_ART);
const far = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Drawn from above: she lies on a mat, so there's no floor line. */
const fromAbove = (art: MoveArt) => frameOf(art)[1] === 62;
const problems = (check: (key: string, art: MoveArt, pose: Pose, t: number) => string | null | undefined) =>
  [...new Set(each.flatMap(([key, art]) => TIMES.map((t) => check(key, art, poseAt(art, t), t)).filter((said) => said).map((said) => `${key}: ${said}`)))];

it('has a drawing for every move of her stage, and none that belong to no move', () => {
  expect(Object.keys(MOVE_ART).sort()).toEqual(STAGE_MOVES.map((m) => m.key).sort());
  for (const move of STAGE_MOVES) expect(artFor(move.key)).not.toBeNull();
  expect(artFor('jumpSquats')).toBeNull();
  expect(artFor(undefined)).toBeNull();
});

it('never stretches an arm or a leg', () => {
  expect(
    problems((_, art, pose) => {
      const rig = rigOf(pose, art.view);
      for (const i of [0, 1] as const) {
        if (far(rig.shoulders[i], rig.elbows[i]) > UPPER + 0.1 || far(rig.elbows[i], rig.hands[i]) > FORE + 0.1) return `arm ${i}`;
        const hip = art.view === 'side' ? rig.hip : null;
        if ((hip && far(hip, rig.knees[i]) > THIGH + 0.1) || far(rig.knees[i], rig.ankles[i]) > SHIN + 0.1) return `leg ${i}`;
      }
      return null;
    }),
  ).toEqual([]);
});

it('keeps a hand on what it holds and a foot where it stands', () => {
  expect(
    problems((_, art, pose) => {
      const rig = rigOf(pose, art.view);
      for (const i of [0, 1] as const) {
        const [arm, leg] = [pose.arms[i], pose.legs[i]];
        if ('at' in leg && far(leg.at, rig.ankles[i]) > 0.8) return `foot ${i} is ${far(leg.at, rig.ankles[i]).toFixed(1)} away`;
        if ('at' in arm && (arm.of ?? 'stage') === 'stage' && far(arm.at, rig.hands[i]) > 0.8) return `hand ${i} is ${far(arm.at, rig.hands[i]).toFixed(1)} away`;
      }
      return null;
    }),
  ).toEqual([]);
});

it('draws nothing under the floor, and all of her in the picture', () => {
  expect(
    problems((key, art, pose) => {
      const rig = rigOf(pose, art.view);
      const [left, top, wide, high] = frameOf(art);
      // A close-up shows what moves; her feet are out of the picture on purpose.
      const closer = wide < 170;
      const spots = [rig.head, ...rig.elbows, ...rig.hands, ...(closer ? [] : [...rig.knees, ...rig.ankles, ...rig.toes])];
      const out = spots.find(([x, y]) => x < left + 2 || x > left + wide - 2 || y < top + 2 || y > top + high - 2);
      if (out) return `out of the picture at ${out.map(Math.round).join()}`;
      if (fromAbove(art) || key === 'clock') return null;
      const low = [...rig.elbows, ...rig.hands, ...rig.knees, ...rig.ankles, ...rig.toes].find(([, y]) => y > FLOOR + 1);
      return low ? `under the floor at ${low.map(Math.round).join()}` : null;
    }),
  ).toEqual([]);
});

it('lets a walking foot go back with the ground, without a slide', () => {
  const standsAt = (leg: Leg) => ('at' in leg && Math.abs(leg.at[1] - (FLOOR - 5)) < 0.01 && !leg.toe ? leg.at[0] : null);
  for (const key of ['carry', 'heelToe', 'briskWalk', 'easyWalk']) {
    const art = MOVE_ART[key]!;
    let stood = 0;
    for (let i = 1; i < 200; i++) {
      const [a, b] = [poseAt(art, (i - 1) / 200), poseAt(art, i / 200)];
      for (const leg of [0, 1] as const) {
        const [from, to] = [standsAt(a.legs[leg]), standsAt(b.legs[leg])];
        if (from === null || to === null) continue;
        stood += 1;
        expect(Math.abs(to - from + (b.prop! - a.prop!))).toBeLessThan(0.05);
      }
    }
    expect({ key, stood: stood > 40 }).toEqual({ key, stood: true });
  }
});

it('ends where it starts, at a pace to follow', () => {
  for (const [key, art] of each) {
    const [start, end] = [0, 1].map((t) => layersOf({ ...art, behind: undefined, among: undefined, front: undefined }, poseAt(art, t), 0));
    expect({ key, end }).toEqual({ key, end: start });
    expect(lengthOf(art)).toBeGreaterThanOrEqual(1000);
    expect(lengthOf(art)).toBeLessThanOrEqual(12_000);
  }
});

it('draws whole paths at every moment, with and without a bump', () => {
  for (const [key, art] of each) {
    for (const bump of [0, 1]) {
      const counts = new Set(
        TIMES.map((t) => {
          const layers = layersOf(art, poseAt(art, t), bump);
          for (const layer of layers) expect({ key, bad: /NaN|undefined|Infinity|e-/.test(layer.d) }).toEqual({ key, bad: false });
          return layers.length;
        }),
      );
      // The same parts all the way through, so none of them blinks.
      expect({ key, counts: counts.size }).toEqual({ key, counts: 1 });
    }
  }
});

it('shows a bump only while she is expecting, and only once it shows', () => {
  expect(Object.fromEntries(MOVE_STAGES.map((s) => [s, bumpFor(s)]))).toEqual({ unsure: 0, first: 0, second: 0.6, third: 1, early: 0, mending: 0, stronger: 0, changing: 0, after: 0 });
  const [flat, round] = [0, 1].map((bump) => layersOf(MOVE_ART.squat!, stillOf(MOVE_ART.squat!), bump).find((l) => l.fill === 'top')!.d);
  expect(round).not.toBe(flat);
});

it('has a still picture for a row, and one or two for someone who wants no movement', () => {
  for (const [key, art] of each) {
    const two = twoOf(art);
    expect(two.length === 1 || two[0] !== two[1]).toBe(true);
    expect(two).toContain(stillOf(art));
    const [left, top, side, high] = closeUp(art);
    expect(side).toBe(high);
    const rig = rigOf(stillOf(art), art.view);
    const inside = [rig.head, ...rig.hands, ...rig.ankles].every(([x, y]) => x > left && x < left + side && y > top && y < top + side);
    expect({ key, inside }).toEqual({ key, inside: true });
  }
});
