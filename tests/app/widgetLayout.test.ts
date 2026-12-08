// Stage 37: the home screen widget's layouts. Babel turns each 'widget'
// function into text (as it does when the app is built), so this runs that
// text the way the phone does: on its own, with SwiftUI or Glance names as its
// only globals. It checks every size and face renders, uses only names the
// phone has, never shows calories, and that taps go to the right places.

import fs from 'node:fs';
import path from 'node:path';

import ts from 'typescript';

import { widgetCopy } from '@/copy/widgetCopy.ts';
import { type WidgetFace, type WidgetProps, widgetSignedIn, widgetStart, WIDGET_LINKS } from '@/widget/widgetShape.ts';

jest.mock('@expo/ui/swift-ui', () => ({}));
jest.mock('@expo/ui/swift-ui/modifiers', () => ({}));
jest.mock('@expo/ui/jetpack-compose', () => ({}));
jest.mock('@expo/ui/jetpack-compose/modifiers', () => ({}));

// Babel has already turned these into the text the widget host runs.
const IOS = require('@/widget/todayLayout').todayLayout as unknown as string;
const ANDROID = require('@/widget/todayLayout.android.tsx').todayLayout as unknown as string;

interface Node {
  type: string;
  props: Record<string, unknown>;
}
interface Mod {
  $modifier: string;
  args: unknown[];
}

/** JavaScript's own names stay real; everything else is a name the widget host provides. */
const JS_GLOBALS = new Set(['Date', 'Math', 'String', 'Number', 'Array', 'Object', 'JSON', 'undefined', 'NaN', 'Infinity', 'Boolean']);

function stub(name: string): unknown {
  const fn = (...args: unknown[]): Mod => ({ $modifier: name, args });
  return new Proxy(fn, {
    get: (target, key) => (key === '$name' ? name : typeof key === 'string' ? stub(`${name}.${key}`) : Reflect.get(target, key)),
  });
}

function run(layout: string, props: WidgetProps, env: Record<string, unknown>) {
  const used = new Set<string>();
  const jsx = (type: unknown, p: Record<string, unknown>): Node => ({ type: (type as { $name?: string }).$name ?? String(type), props: p });
  const provided: Record<string, unknown> = { _jsx: jsx, _jsxs: jsx, jsx, jsxs: jsx };
  const scope = new Proxy(
    {},
    {
      has: (_t, key) => typeof key === 'string' && !JS_GLOBALS.has(key),
      get: (_t, key) => {
        if (typeof key !== 'string') return undefined;
        if (key in provided) return provided[key];
        used.add(key);
        return stub(key);
      },
    },
  );
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const make = new Function('scope', `with (scope) { return (${layout}); }`) as (s: object) => (p: WidgetProps, e: object) => Node;
  const tree = make(scope)(JSON.parse(JSON.stringify(props)) as WidgetProps, env);
  return { tree, used };
}

function walk(node: unknown, visit: (n: Node) => void): void {
  if (Array.isArray(node)) return node.forEach((c) => walk(c, visit));
  if (!node || typeof node !== 'object' || !('type' in node)) return;
  const n = node as Node;
  visit(n);
  walk(n.props.children, visit);
  walk(n.props.currentValueLabel, visit);
}

function texts(tree: Node): string[] {
  const out: string[] = [];
  walk(tree, (n) => {
    const c = n.props.children;
    if (typeof c === 'string' || typeof c === 'number') out.push(String(c));
  });
  return out;
}

function modifiers(tree: Node): Mod[] {
  const out: Mod[] = [];
  walk(tree, (n) => {
    for (const m of (n.props.modifiers as Mod[] | undefined) ?? []) out.push(m);
  });
  return out;
}

/** Every name a module exports, read from its type declarations. */
function exportsOf(files: string[]): Set<string> {
  const full = files.map((f) => path.join(process.cwd(), 'node_modules', f));
  const program = ts.createProgram(full, { noEmit: true, skipLibCheck: true, types: [] });
  const checker = program.getTypeChecker();
  const names = new Set<string>();
  for (const f of full) {
    const source = program.getSourceFile(f);
    const symbol = source ? checker.getSymbolAtLocation(source) : undefined;
    if (symbol) for (const s of checker.getExportsOfModule(symbol)) names.add(s.name);
  }
  return names;
}

const NOW = Date.UTC(2026, 11, 8, 18, 0);

function face(over: Partial<WidgetFace>): WidgetFace {
  return {
    from: 0,
    fill: 0.55,
    big: '62g',
    of: 'of 112g',
    percent: '55%',
    line: 'Next +42g: Chicken burrito bowl',
    inline: '62g of 112g protein',
    hit: false,
    streak: '12',
    streakWords: '12 day streak',
    lit: true,
    ...over,
  };
}

const DAY = widgetSignedIn([
  face({}),
  face({ from: NOW + 3_600_000, line: 'Next +38g: Salmon rice bowl' }),
  face({ from: NOW + 7_200_000, fill: 0, big: '0g', percent: '0%', line: widgetCopy.fresh, lit: false }),
]);
const HIT = widgetSignedIn([face({ fill: 1, big: '130g', percent: '116%', hit: true, line: widgetCopy.hitLines[0], inline: widgetCopy.inlineHit(130) })]);
const CASES: [string, WidgetProps][] = [
  ['a day in progress', DAY],
  ['the target hit', HIT],
  ['signed out', widgetStart()],
];

const IOS_FAMILIES = ['systemSmall', 'systemMedium', 'accessoryCircular', 'accessoryRectangular', 'accessoryInline', undefined];
const CALORIES = /\b(k?cal|calories?)\b/i;
const BANNED = /\b(left|remaining|budgets?|goals?|guilt-free|cheat|bad food)\b/i;

describe('iPhone widget layout', () => {
  const swift = exportsOf(['@expo/ui/build/swift-ui/index.d.ts', '@expo/ui/build/swift-ui/modifiers/index.d.ts']);

  it('reads the SwiftUI names from @expo/ui', () => {
    expect(swift.has('VStack')).toBe(true);
    expect(swift.has('containerBackground')).toBe(true);
  });

  it.each(CASES)('renders every size for %s, with only SwiftUI names', (_label, props) => {
    for (const widgetFamily of IOS_FAMILIES) {
      const { tree, used } = run(IOS, props, { date: new Date(NOW), widgetFamily });
      expect([...used].filter((name) => !swift.has(name))).toEqual([]);
      const words = texts(tree);
      expect(words.length).toBeGreaterThan(0);
      expect(words.filter((w) => CALORIES.test(w) || BANNED.test(w))).toEqual([]);
      const rootMods = (tree.props.modifiers as Mod[]).map((m) => m.$modifier);
      // iOS 17 asks every widget for a container background, and a tap opens the app.
      expect(rootMods).toEqual(expect.arrayContaining(['containerBackground', 'widgetURL']));
    }
  });

  it('opens Today, and the wide widget has Log and Say it', () => {
    const small = run(IOS, DAY, { date: new Date(NOW), widgetFamily: 'systemSmall' }).tree;
    expect(modifiers(small).find((m) => m.$modifier === 'widgetURL')?.args).toEqual([WIDGET_LINKS.open]);
    const wide = run(IOS, DAY, { date: new Date(NOW), widgetFamily: 'systemMedium' }).tree;
    const links: string[] = [];
    walk(wide, (n) => {
      if (n.type === 'Link') links.push(String(n.props.destination));
    });
    expect(links).toEqual([WIDGET_LINKS.log, WIDGET_LINKS.say]);
    expect(texts(wide)).toEqual(expect.arrayContaining([widgetCopy.log, widgetCopy.say, '62g', 'of 112g', '55%', '12']));
  });

  it('shows the face for the moment it draws, and the new day after 2am', () => {
    const at = (ms: number) => texts(run(IOS, DAY, { date: new Date(ms), widgetFamily: 'systemSmall' }).tree);
    expect(at(NOW)).toContain('Next +42g: Chicken burrito bowl');
    expect(at(NOW + 3_600_000 + 1)).toContain('Next +38g: Salmon rice bowl');
    expect(at(NOW + 7_200_000)).toEqual(expect.arrayContaining([widgetCopy.fresh, '0g']));
  });

  it('turns gold with a trophy when the target is hit', () => {
    const wide = run(IOS, HIT, { date: new Date(NOW), widgetFamily: 'systemMedium' }).tree;
    const symbols: string[] = [];
    walk(wide, (n) => {
      if (n.type === 'Image') symbols.push(String(n.props.systemName));
    });
    expect(symbols).toContain('trophy.fill');
    expect(texts(wide)).toContain(widgetCopy.hitLines[0]);
  });

  it('fills the ring with the protein gradient, scaled up from the gauge', () => {
    const small = run(IOS, DAY, { date: new Date(NOW), widgetFamily: 'systemSmall' }).tree;
    const gauges: Node[] = [];
    walk(small, (n) => {
      if (n.type === 'Gauge') gauges.push(n);
    });
    expect(gauges).toHaveLength(1);
    expect(gauges[0].props.value).toBe(0.55);
    const mods = gauges[0].props.modifiers as Mod[];
    expect(mods.find((m) => m.$modifier === 'tint')?.args[0]).toMatchObject({ type: 'linearGradient', colors: [...DAY.look.ring] });
    expect(mods.find((m) => m.$modifier === 'scaleEffect')?.args[0]).toBeCloseTo(DAY.look.ringSmall / DAY.look.gauge);
  });
});

describe('Android widget layout', () => {
  // What expo-widgets' Glance renderer draws (ExpoWidgetEmittableTree.kt); it ignores anything else.
  const GLANCE = new Set([
    'Box',
    'Column',
    'Row',
    'Text',
    'Spacer',
    'CircularProgressIndicator',
    'LinearProgressIndicator',
    'paddingAll',
    'padding',
    'size',
    'width',
    'height',
    'fillMaxSize',
    'fillMaxWidth',
    'fillMaxHeight',
    'wrapContentWidth',
    'wrapContentHeight',
    'background',
    'cornerRadius',
  ]);
  const compose = exportsOf(['@expo/ui/build/jetpack-compose/index.d.ts', '@expo/ui/build/jetpack-compose/modifiers/index.d.ts']);

  afterEach(() => jest.restoreAllMocks());

  it.each(CASES)('renders %s with only what Glance draws', (_label, props) => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    const { tree, used } = run(ANDROID, props, {});
    expect([...used].filter((name) => !GLANCE.has(name) || !compose.has(name))).toEqual([]);
    expect(texts(tree).filter((w) => CALORIES.test(w) || BANNED.test(w))).toEqual([]);
    const rings: Node[] = [];
    walk(tree, (n) => {
      if (n.type === 'CircularProgressIndicator') rings.push(n);
    });
    expect(rings).toHaveLength(1);
    expect(rings[0].props.progress).toBe(props.faces[0].fill);
  });

  it('switches to the new day face at 2am by the clock', () => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW + 7_200_000);
    expect(texts(run(ANDROID, DAY, {}).tree)).toEqual(expect.arrayContaining([widgetCopy.fresh, '0g']));
  });

  it('shows the flame words, the ring and the next stop', () => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    expect(texts(run(ANDROID, DAY, {}).tree)).toEqual(['12 day streak', '62g', 'of 112g', 'Next +42g: Chicken burrito bowl']);
  });
});

describe('widget layout files', () => {
  it('keep their imports to expo-widgets, @expo/ui and relative files (the first-look bundle resolves nothing else)', () => {
    for (const file of ['todayLayout.tsx', 'todayLayout.android.tsx', 'todayInitial.ts', 'widgetShape.ts']) {
      const source = fs.readFileSync(path.join(process.cwd(), 'src/widget', file), 'utf8');
      const specs = [...source.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
      expect(specs.filter((s) => !s.startsWith('.') && s !== 'expo-widgets' && s !== 'react' && !s.startsWith('@expo/ui/'))).toEqual([]);
    }
  });
});
