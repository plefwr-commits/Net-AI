// Stage 40: Chef mode on the Lock Screen. What it's sent (cookShape.ts), and
// its layouts run the way the phone runs them (see layoutHarness.ts): every
// section of the iPhone Live Activity and the Android notification renders
// with only the names the phone has, a running timer counts down by itself and
// says "Time's up!" once it ends, and nothing shows calories.

import fs from 'node:fs';
import path from 'node:path';

import { cookAlongCopy } from '@/copy/cookAlongCopy.ts';
import type { CookAlongState } from '@/cook/cookAlong.ts';
import { clipLine, COOK_ALONG_LINK, type CookProps, cookProps, cookStaleAt, cookLook } from '@/widget/cookShape.ts';

import { BANNED, CALORIES, COMPOSE_FILES, exportsOf, GLANCE, type Node, run, SWIFT_FILES, texts, walk } from './layoutHarness.ts';

jest.mock('@expo/ui/swift-ui', () => ({}));
jest.mock('@expo/ui/swift-ui/modifiers', () => ({}));
jest.mock('@expo/ui/jetpack-compose', () => ({}));
jest.mock('@expo/ui/jetpack-compose/modifiers', () => ({}));

const IOS = require('@/widget/cookLayout').cookLayout as unknown as string;
const ANDROID = require('@/widget/cookLayout.android.tsx').cookLayout as unknown as string;

// Tuesday 2026-12-08, 6:30pm in Chicago.
const NOW = Date.parse('2026-12-09T00:30:00Z');
const TZ = 'America/Chicago';

const base: CookAlongState = {
  dish: 'Chicken pesto flatbread pizza',
  proteinG: 42,
  step: 2,
  total: 3,
  stepText: 'Bake 8 to 10 minutes, until bubbling, and slice.',
  timer: null,
  plated: false,
};
const at = (over: Partial<CookAlongState>) => cookProps({ ...base, ...over }, NOW, TZ);

const RUNNING = at({ timer: { status: 'running', seconds: 480, endsAt: NOW + 480_000 } });
const CASES: [string, CookProps][] = [
  ['a step with no timer', at({ step: 0, stepText: 'Heat the oven to 425°F (220°C).' })],
  ['a running timer', RUNNING],
  ['a paused timer', at({ timer: { status: 'paused', seconds: 480, remaining: 419 } })],
  ["time's up", at({ timer: { status: 'done', seconds: 480 } })],
  ['plated', at({ plated: true })],
];

type Sections = Record<string, Node | null | undefined>;

describe('what the Lock Screen is sent', () => {
  it('a step with no timer: the step, how far along, and the protein', () => {
    const props = at({ step: 0, stepText: 'Heat the oven to 425°F (220°C).' });
    expect(props).toMatchObject({
      phase: 'cook',
      dish: 'Chicken pesto flatbread pizza',
      stepOf: 'Step 1 of 3',
      stepShort: '1/3',
      step: 'Heat the oven to 425°F (220°C).',
      protein: '+42g protein',
      proteinShort: '+42g',
      timerFrom: 0,
      timerTo: 0,
      badge: '',
      timerLine: '',
      link: COOK_ALONG_LINK,
      look: cookLook,
    });
    expect(props.fill).toBeCloseTo(1 / 3);
    expect(cookStaleAt(props)).toBeUndefined();
  });

  it('a running timer: from now to its end, stale at the end, and the clock time for Android', () => {
    expect(RUNNING).toMatchObject({ phase: 'running', stepOf: cookAlongCopy.lastStep, timerFrom: NOW, timerTo: NOW + 480_000, badge: 'Timer', timerLine: 'Timer done at 6:38pm' });
    expect(cookStaleAt(RUNNING)).toEqual(new Date(NOW + 480_000));
    // Once its end has passed it's time's up, even if the app missed the moment.
    expect(cookProps({ ...base, timer: { status: 'running', seconds: 480, endsAt: NOW - 1 } }, NOW, TZ)).toMatchObject({ phase: 'timeUp', badge: "Time's up!", timerTo: 0 });
  });

  it('paused, done and plated', () => {
    expect(at({ timer: { status: 'paused', seconds: 480, remaining: 419 } })).toMatchObject({ phase: 'paused', timerShown: '6:59', badge: 'Paused', timerLine: 'Timer paused at 6:59' });
    expect(at({ timer: { status: 'done', seconds: 480 } })).toMatchObject({ phase: 'timeUp', badge: "Time's up!", timerLine: "Time's up! Check it." });
    expect(at({ plated: true })).toMatchObject({ phase: 'plated', fill: 1, badge: 'Plated!', platedLine: 'Log it for +42g protein', stepOf: 'Step 3 of 3' });
  });

  it('cuts a long dish or step at a word', () => {
    expect(clipLine('Short and sweet', 40)).toBe('Short and sweet');
    const long = 'Whisk the eggs with the cottage cheese, salt and pepper until smooth, then pour into the hot pan and stir gently over low heat until just set';
    const cut = clipLine(long, 60);
    expect(cut.length).toBeLessThanOrEqual(60);
    expect(cut.endsWith('...')).toBe(true);
    expect(cut).toBe('Whisk the eggs with the cottage cheese, salt and pepper...');
    expect(at({ dish: 'A'.repeat(80) }).dish.length).toBeLessThanOrEqual(40);
  });

  it('never words the app does not use', () => {
    for (const [, props] of CASES) {
      const words = [props.stepOf, props.badge, props.timerLine, props.platedLine, props.protein, ...Object.values(props.words)];
      expect(words.filter((w) => CALORIES.test(w) || BANNED.test(w))).toEqual([]);
    }
  });
});

describe('iPhone Live Activity', () => {
  const swift = exportsOf(SWIFT_FILES);
  const SECTIONS = ['banner', 'compactLeading', 'compactTrailing', 'minimal', 'expandedLeading', 'expandedTrailing', 'expandedCenter', 'expandedBottom'];
  const render = (props: CookProps, env: Record<string, unknown> = {}) => run<CookProps, Sections>(IOS, props, { colorScheme: 'dark', ...env });

  afterEach(() => jest.restoreAllMocks());

  it.each(CASES)('renders every section for %s, with only SwiftUI names', (_label, props) => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    const { tree, used } = render(props);
    expect(Object.keys(tree).sort()).toEqual([...SECTIONS].sort());
    expect([...used].filter((name) => !swift.has(name))).toEqual([]);
    for (const section of SECTIONS) expect(tree[section]).toBeTruthy();
    const words = texts(Object.values(tree));
    expect(words.filter((w) => CALORIES.test(w) || BANNED.test(w))).toEqual([]);
    // The Lock Screen has its own dark background.
    const bannerMods = (tree.banner?.props.modifiers as { $modifier: string; args: unknown[] }[]).map((m) => m.$modifier);
    expect(bannerMods).toContain('activityBackgroundTint');
  });

  it('a running timer counts down by itself, from now to its end', () => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW + 1000);
    const { tree } = render(RUNNING);
    const timers: Node[] = [];
    walk(Object.values(tree), (n) => {
      if (n.type === 'Text' && n.props.timerInterval) timers.push(n);
    });
    // The Lock Screen, the Dynamic Island's corner and its open view.
    expect(timers).toHaveLength(3);
    for (const t of timers) {
      expect(t.props.timerInterval).toEqual({ lower: new Date(NOW), upper: new Date(NOW + 480_000) });
      expect(t.props.countsDown).toBe(true);
    }
    expect(texts(tree.banner)).toEqual(expect.arrayContaining([cookAlongCopy.lastStep, 'Chicken pesto flatbread pizza', 'Timer', base.stepText]));
  });

  it("says Time's up in gold once the timer ends, with the app asleep (the activity goes stale)", () => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW + 1000);
    const { tree } = render(RUNNING, { isStale: true });
    const symbols: string[] = [];
    walk(Object.values(tree), (n) => {
      if (n.type === 'Image') symbols.push(String(n.props.systemName));
    });
    expect(symbols).toContain('alarm.fill');
    expect(texts(tree.banner)).toContain("Time's up!");
    let counting = false;
    walk(Object.values(tree), (n) => {
      if (n.props.timerInterval) counting = true;
    });
    expect(counting).toBe(false);
  });

  it('a paused timer shows its time, and a step with no timer shows the protein', () => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    expect(texts(render(CASES[2][1]).tree.banner)).toEqual(expect.arrayContaining(['Paused', '6:59']));
    expect(texts(render(CASES[0][1]).tree.banner)).toEqual(expect.arrayContaining(['Step 1 of 3', '+42g', 'Heat the oven to 425°F (220°C).']));
    expect(texts(render(CASES[0][1]).tree.compactTrailing)).toEqual(['+42g']);
    expect(texts(render(CASES[0][1]).tree.compactLeading)).toEqual(['1/3']);
  });

  it('plated: a trophy and the protein it logs', () => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    const { tree } = render(CASES[4][1]);
    expect(texts(tree.banner)).toEqual(expect.arrayContaining(['Plated!', 'Log it for +42g protein']));
    const gauges: Node[] = [];
    walk(tree.banner, (n) => {
      if (n.type === 'Gauge') gauges.push(n);
    });
    expect(gauges[0].props.value).toBe(1);
  });
});

describe('Android notification', () => {
  const compose = exportsOf(COMPOSE_FILES);
  const render = (props: CookProps) => run<CookProps, Sections>(ANDROID, props, { colorScheme: 'dark' });

  afterEach(() => jest.restoreAllMocks());

  it.each(CASES)('renders %s with only what Glance draws', (_label, props) => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    const { tree, used } = render(props);
    expect(Object.keys(tree).sort()).toEqual(['collapsed', 'expanded']);
    expect([...used].filter((name) => !GLANCE.has(name) || !compose.has(name))).toEqual([]);
    expect(texts(Object.values(tree)).filter((w) => CALORIES.test(w) || BANNED.test(w))).toEqual([]);
  });

  it('says when a running timer ends, since it cannot tick', () => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    const { tree } = render(RUNNING);
    expect(texts(tree.collapsed)).toEqual(['Chef mode: Last step!  +42g', 'Chicken pesto flatbread pizza', 'Timer done at 6:38pm']);
    expect(texts(tree.expanded)).toEqual(expect.arrayContaining([base.stepText, 'Timer done at 6:38pm']));
    // Drawn again after the end (the app redraws it): time's up.
    jest.spyOn(Date, 'now').mockReturnValue(NOW + 480_000);
    expect(texts(render(RUNNING).tree.collapsed)).toContain("Time's up! Check it.");
  });

  it('a step with no timer shows the step, and plated shows what it logs', () => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    expect(texts(render(CASES[0][1]).tree.collapsed)).toEqual(['Chef mode: Step 1 of 3  +42g', 'Chicken pesto flatbread pizza', 'Heat the oven to 425°F (220°C).']);
    expect(texts(render(CASES[4][1]).tree.collapsed)).toContain('Log it for +42g protein');
    const bars: Node[] = [];
    walk(render(CASES[1][1]).tree.expanded, (n) => {
      if (n.type === 'LinearProgressIndicator') bars.push(n);
    });
    expect(bars).toHaveLength(1);
    expect(bars[0].props.progress).toBe(1);
  });
});

describe('Lock Screen layout files', () => {
  it('keep their imports to expo-widgets, @expo/ui, react and relative files', () => {
    for (const file of ['cookLayout.tsx', 'cookLayout.android.tsx']) {
      const source = fs.readFileSync(path.join(process.cwd(), 'src/widget', file), 'utf8');
      const specs = [...source.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
      expect(specs.filter((s) => !s.startsWith('.') && s !== 'expo-widgets' && s !== 'react' && !s.startsWith('@expo/ui/'))).toEqual([]);
    }
  });
});
