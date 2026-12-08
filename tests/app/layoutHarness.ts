// Runs a 'widget' layout the way the phone does (Stage 37, shared with Stage
// 40's Lock Screen layouts). Babel has already turned each 'widget' function
// into text; this runs that text on its own, with SwiftUI or Glance names as
// its only globals, and reports every name it used.

import path from 'node:path';

import ts from 'typescript';

export interface Node {
  type: string;
  props: Record<string, unknown>;
}
export interface Mod {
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

export function run<P, R = Node>(layout: string, props: P, env: Record<string, unknown>): { tree: R; used: Set<string> } {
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
  const make = new Function('scope', `with (scope) { return (${layout}); }`) as (s: object) => (p: P, e: object) => R;
  const tree = make(scope)(JSON.parse(JSON.stringify(props)) as P, env);
  return { tree, used };
}

export function walk(node: unknown, visit: (n: Node) => void): void {
  if (Array.isArray(node)) return node.forEach((c) => walk(c, visit));
  if (!node || typeof node !== 'object' || !('type' in node)) return;
  const n = node as Node;
  visit(n);
  walk(n.props.children, visit);
  walk(n.props.currentValueLabel, visit);
}

export function texts(tree: unknown): string[] {
  const out: string[] = [];
  walk(tree, (n) => {
    const c = n.props.children;
    if (typeof c === 'string' || typeof c === 'number') out.push(String(c));
  });
  return out;
}

export function modifiers(tree: unknown): Mod[] {
  const out: Mod[] = [];
  walk(tree, (n) => {
    for (const m of (n.props.modifiers as Mod[] | undefined) ?? []) out.push(m);
  });
  return out;
}

/** Every name a module exports, read from its type declarations. */
export function exportsOf(files: string[]): Set<string> {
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

export const SWIFT_FILES = ['@expo/ui/build/swift-ui/index.d.ts', '@expo/ui/build/swift-ui/modifiers/index.d.ts'];
export const COMPOSE_FILES = ['@expo/ui/build/jetpack-compose/index.d.ts', '@expo/ui/build/jetpack-compose/modifiers/index.d.ts'];

/** What expo-widgets' Glance renderer draws (ExpoWidgetEmittableTree.kt, widgets and notifications alike); it ignores anything else. */
export const GLANCE = new Set([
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

export const CALORIES = /\b(k?cal|calories?)\b/i;
export const BANNED = /\b(left|remaining|budgets?|goals?|guilt-free|cheat|bad food)\b/i;
