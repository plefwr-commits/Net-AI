// Stage 43: one plant's flower. Each plant group has its own petal count and
// color, so a garden with real variety looks like it: veg six gold petals,
// fruit five amber, beans four umber, grains eight champagne, nuts and seeds five
// stone, herbs and spices seven bronze. Drawn with SVG so it stays crisp at any size.

import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import type { PlantGroup } from '@core/plants.ts';

import { colorMap } from '@/theme/perLook.ts';
import { color, opacity } from '@/theme/tokens.ts';

export const GROUP_COLOR: Record<PlantGroup, string> = colorMap(() => ({
  veg: color.plantVeg,
  fruit: color.plantFruit,
  beans: color.plantBeans,
  grains: color.plantGrains,
  nuts: color.plantNuts,
  herbs: color.plantHerbs,
}));

const PETALS: Record<PlantGroup, number> = { veg: 6, fruit: 5, beans: 4, grains: 8, nuts: 5, herbs: 7 };

/**
 * A flower `size` across: petals around a center on a short stem with a leaf.
 * `petal` is one petal's length; the head sits in the top part of the box.
 */
export function Flower({ group, size, petal, center, stem }: { group: PlantGroup; size: number; petal: number; center: number; stem: number }) {
  const count = PETALS[group];
  const tint = GROUP_COLOR[group];
  const cx = size / 2;
  const cy = size * 0.4;
  const petals = Array.from({ length: count }, (_, i) => (360 / count) * i);
  const rx = petal * (group === 'grains' ? 0.32 : 0.45);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Path d={`M ${cx} ${cy} Q ${cx - stem} ${(cy + size) / 2} ${cx} ${size}`} stroke={color.stem} strokeWidth={stem} fill="none" strokeLinecap="round" />
      <Ellipse cx={cx + petal * 0.45} cy={size * 0.78} rx={petal * 0.42} ry={petal * 0.2} fill={color.stem} transform={`rotate(-30 ${cx + petal * 0.45} ${size * 0.78})`} />
      <G>
        {petals.map((deg) => (
          <Ellipse key={deg} cx={cx} cy={cy - petal * 0.55} rx={rx} ry={petal * 0.6} fill={tint} transform={`rotate(${deg} ${cx} ${cy})`} />
        ))}
      </G>
      <Circle cx={cx} cy={cy} r={center / 2} fill={color.gold} />
      <Circle cx={cx} cy={cy} r={center / 4} fill={color.onPrimary} opacity={opacity.soft} />
    </Svg>
  );
}

/** A small dot of a group's color (legends and chips). */
export function groupTint(group: PlantGroup): string {
  return GROUP_COLOR[group];
}
