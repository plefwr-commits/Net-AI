// The app's icons (Ionicons), sized from tokens. A gold tint is drawn in its
// deep twin, so an icon always reads on white.

import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import { color, readable, size } from '@/theme/tokens.ts';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, tint = color.text, big = false, small = false, hero = false, onDark = false }: { name: IconName; tint?: string; big?: boolean; small?: boolean; hero?: boolean; onDark?: boolean }) {
  return <Ionicons name={name} size={hero ? size.iconHero : big ? size.iconLg : small ? size.iconSm : size.iconMd} color={onDark ? tint : readable(tint)} />;
}
