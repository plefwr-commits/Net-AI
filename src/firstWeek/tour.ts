// Where each day of the first week's tour goes, and its icon.

import { type Href, router } from 'expo-router';

import type { GuideKey } from '@core/firstWeek.ts';

import type { IconName } from '@/components/Icon.tsx';

export const GUIDE_ICON: Record<GuideKey, IconName> = {
  start: 'restaurant',
  dinner: 'home',
  cook: 'flame',
  coach: 'chatbubbles',
  quests: 'gift',
  power: 'swap-horizontal',
  why: 'search',
  feel: 'pulse',
  wrapped: 'trophy',
};

/** The first meal has Home's own gold button. */
const GUIDE_ROUTE: Record<GuideKey, Href | null> = {
  start: null,
  dinner: { pathname: '/eat', params: { when: 'tonight' } },
  cook: '/ideas',
  coach: '/coach',
  quests: '/rewards',
  power: '/swap',
  why: '/why',
  feel: '/lab',
  wrapped: '/rewards',
};

/** Whether the first-week card gets a button for it. Today's gift is a card of its own, right there on Home. */
export function goesSomewhere(key: GuideKey): boolean {
  return key !== 'quests' && GUIDE_ROUTE[key] !== null;
}

export function openGuide(key: GuideKey): void {
  const route = GUIDE_ROUTE[key];
  if (route) router.push(route);
}
