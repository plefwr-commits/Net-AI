import { render, screen } from '@testing-library/react-native';

import { FlameIcon, flameTier } from '@/components/StreakFlame.tsx';

describe('streak flame tiers', () => {
  it('heats up with the streak: a flame, a blaze from 7 days, blue-hot from 30', () => {
    expect([0, 1, 6, 7, 29, 30, 365].map(flameTier)).toEqual(['flame', 'flame', 'flame', 'blaze', 'blaze', 'inferno', 'inferno']);
  });

  it('draws the tier, and goes out when the streak is not lit', async () => {
    await render(<FlameIcon lit tier="inferno" />);
    expect(screen.getByTestId('flame-inferno')).toBeTruthy();
    await render(<FlameIcon lit={false} tier="inferno" />);
    expect(screen.getByTestId('flame-out')).toBeTruthy();
  });
});
