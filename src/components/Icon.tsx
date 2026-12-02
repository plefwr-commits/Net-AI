// The app's icons (Ionicons), sized from tokens.

import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import { color, size } from '@/theme/tokens.ts';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, tint = color.text, big = false, small = false }: { name: IconName; tint?: string; big?: boolean; small?: boolean }) {
  return <Ionicons name={name} size={big ? size.iconLg : small ? size.iconSm : size.iconMd} color={tint} />;
}
