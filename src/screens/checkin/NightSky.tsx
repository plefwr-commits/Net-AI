// The night the morning check-in asks about: a gold crescent, a few stars and
// two banks of cloud, in the same gold line as the food drawings.

import Svg, { Circle, Path } from 'react-native-svg';

import { color, foodArt, size } from '@/theme/tokens.ts';

/** A four-point star around x, y. */
function star(x: number, y: number, r: number): string {
  const k = r * 0.22;
  return `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`;
}

const STARS = [
  [34, 48, 7],
  [168, 34, 9],
  [150, 92, 5],
  [52, 104, 4],
  [186, 118, 4],
] as const;
const DUST = [
  [62, 26],
  [22, 82],
  [136, 20],
  [192, 72],
  [90, 14],
] as const;

export function NightSky() {
  return (
    <Svg width={size.nightSky} height={size.nightSky * 0.9} viewBox="0 0 210 190">
      {DUST.map(([x, y]) => (
        <Circle key={`${x}`} cx={x} cy={y} r={1.8} fill={color.gold} />
      ))}
      {STARS.map(([x, y, r]) => (
        <Path key={`${x}`} d={star(x, y, r)} fill={color.gold} />
      ))}
      <Path d="M118 38A48 48 0 1 0 146 112A38 38 0 0 1 118 38Z" fill={color.gold} stroke={foodArt.line} strokeWidth={3} strokeLinejoin="round" />
      <Path d="M22 160a14 14 0 0 1 4 -27a20 20 0 0 1 37 -6a17 17 0 0 1 27 13a11 11 0 0 1 -1 20Z" fill={color.surface} stroke={foodArt.line} strokeWidth={3} strokeLinejoin="round" />
      <Path d="M112 176a12 12 0 0 1 3 -23a18 18 0 0 1 34 -4a15 15 0 0 1 24 10a9 9 0 0 1 -1 17Z" fill={color.surface} stroke={foodArt.line} strokeWidth={3} strokeLinejoin="round" />
    </Svg>
  );
}
