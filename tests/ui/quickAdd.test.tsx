import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { QuickAddSheet } from '@/navigation/QuickAddSheet.tsx';
import { quickAddStore } from '@/navigation/quickAdd.ts';

import { allText, countPrimaryButtons } from './helpers.ts';

beforeEach(() => {
  jest.clearAllMocks();
  quickAddStore.set(true);
});

describe('the "+" quick-log menu', () => {
  it('offers every way to log, with no amber button and no banned words', async () => {
    await render(<QuickAddSheet />);
    const text = allText(screen.toJSON()).join(' | ');
    for (const label of ['Snap a meal', 'Search food', 'Scan a barcode', 'Type it in', 'Power Up', 'Craving Flip']) expect(text).toContain(label);
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    expect(text).not.toMatch(/\b(left|remaining|budgets?|goals?)\b/i);
  });

  it('leads with Just say it (Stage 34)', async () => {
    await render(<QuickAddSheet />);
    const text = allText(screen.toJSON()).join(' | ');
    expect(text).toContain('Just say it');
    expect(text).toContain('Two eggs, toast and a latte. Done.');
    await fireEvent.press(screen.getByTestId('quick-say'));
    expect(router.push).toHaveBeenCalledWith('/say');
    expect(quickAddStore.get()).toBe(false);
  });

  it('opens Eating out (Stage 36)', async () => {
    await render(<QuickAddSheet />);
    const text = allText(screen.toJSON()).join(' | ');
    expect(text).toContain('Eating out');
    expect(text).toContain('Snap the menu. Get your top protein order.');
    await fireEvent.press(screen.getByTestId('quick-out'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/out', params: { from: 'quick' } });
    expect(quickAddStore.get()).toBe(false);
  });

  it('opens the right screen and closes', async () => {
    await render(<QuickAddSheet />);
    await fireEvent.press(screen.getByTestId('quick-search'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/log', params: { mode: 'search' } });
    expect(quickAddStore.get()).toBe(false);
    quickAddStore.set(true);
    await fireEvent.press(screen.getByTestId('quick-workout'));
    expect(router.push).toHaveBeenCalledWith('/workout');
    quickAddStore.set(true);
    await fireEvent.press(screen.getByTestId('quick-type'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/log', params: { mode: 'type' } });
  });

  it('closes from Close without going anywhere', async () => {
    await render(<QuickAddSheet />);
    await fireEvent.press(screen.getByTestId('quick-close'));
    expect(quickAddStore.get()).toBe(false);
    expect(router.push).not.toHaveBeenCalled();
  });
});
