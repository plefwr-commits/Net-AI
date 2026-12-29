// A browser page has no status bar, so nothing gives the top of a screen any
// room but the app, and the corner flower sits right over the page's title.

import { render, screen } from '@testing-library/react-native';
import { Animated, StyleSheet } from 'react-native';
import * as SafeArea from 'react-native-safe-area-context';

import { CornerFlower } from '@/components/PageFlowers.tsx';
import { barRoom } from '@/components/TopBar.tsx';
import { size, spacing } from '@/theme/tokens.ts';

const flowerTop = async (inset: number) => {
  jest.spyOn(SafeArea, 'useSafeAreaInsets').mockReturnValue({ top: inset, bottom: 0, left: 0, right: 0 });
  await render(<CornerFlower besideTitle={false} scrolled={new Animated.Value(0)} />);
  return StyleSheet.flatten(screen.getByTestId('corner-flower', { includeHiddenElements: true }).props.style).top as number;
};
afterEach(() => jest.restoreAllMocks());

describe('the top of a screen', () => {
  it('has room above the back button with or without a status bar', () => {
    expect(barRoom(0)).toBe(size.topRoom);
    for (const inset of [0, 20, 47, 59]) expect(inset + barRoom(inset)).toBeGreaterThanOrEqual(size.topRoom);
    expect(barRoom(59)).toBe(spacing.xs);
  });

  it.each([0, 20, 24, 47, 59])('keeps the flower clear of the title under a %i point status bar', async (inset) => {
    const title = inset + barRoom(inset) + size.barButton + spacing.xs + spacing.sm;
    const top = await flowerTop(inset);
    expect(top + size.cornerFlowerOver).toBeLessThanOrEqual(title);
    expect(top).toBeLessThanOrEqual(inset / 4);
  });
});
