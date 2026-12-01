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
    for (const label of ['Snap a meal', 'Search food', 'Scan a barcode', 'Type it in', 'Log a workout', 'Swap a craving']) expect(text).toContain(label);
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    expect(text).not.toMatch(/\b(left|remaining|budgets?|goals?)\b/i);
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
