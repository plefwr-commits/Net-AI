// Helpers for screen tests.

import { AccessibilityInfo, StyleSheet } from 'react-native';

import { primeReduceMotion } from '@/hooks/useReduceMotion.ts';
import { color } from '@/theme/tokens.ts';

/** Sets the phone's Reduce Motion setting, the way boot reads it. */
export async function setReduceMotion(on: boolean): Promise<void> {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(on);
  await primeReduceMotion();
}

type JsonNode = { type: string; props: Record<string, unknown>; children: (JsonNode | string)[] | null };

function walk(node: JsonNode | JsonNode[] | string | null, visit: (n: JsonNode) => void): void {
  if (!node || typeof node === 'string') return;
  if (Array.isArray(node)) {
    node.forEach((n) => walk(n, visit));
    return;
  }
  visit(node);
  node.children?.forEach((child) => walk(child, visit));
}

const AMBER = new Set<string>([color.primary, color.primaryPressed, color.primaryDisabled]);

/** How many amber primary buttons are on screen (the rule: exactly one, at most). */
export function countPrimaryButtons(tree: unknown): number {
  let count = 0;
  walk(tree as JsonNode, (n) => {
    if (n.props.accessibilityRole !== 'button') return;
    const style = StyleSheet.flatten(n.props.style as never) as { backgroundColor?: string } | undefined;
    if (style?.backgroundColor && AMBER.has(style.backgroundColor)) count += 1;
  });
  return count;
}

/** Every string rendered on screen. */
export function allText(tree: unknown): string[] {
  const out: string[] = [];
  const collect = (node: JsonNode | string | null) => {
    if (!node) return;
    if (typeof node === 'string') {
      out.push(node);
      return;
    }
    node.children?.forEach(collect);
  };
  walk(tree as JsonNode, (n) => {
    if (n.type === 'Text') n.children?.forEach((c) => typeof c === 'string' && out.push(c));
  });
  void collect;
  return out;
}

export function isDisabled(node: { props: Record<string, unknown> }): boolean {
  const state = node.props.accessibilityState as { disabled?: boolean } | undefined;
  return state?.disabled === true;
}
