import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { sessionStore } from '@/auth/session.ts';
import { WelcomeScreen } from '@/screens/setup/WelcomeScreen.tsx';
import { duration } from '@/theme/tokens.ts';

import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

describe('Welcome', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    await setReduceMotion(false);
    sessionStore.set({ status: 'none', userId: null, isGuest: false });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows what the app does before it asks for anything: three meals fill the ring', async () => {
    await render(<WelcomeScreen />);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(screen.getByTestId('welcome-grams').props.children).toBe('0g');
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        jest.advanceTimersByTime(duration.welcomeMeal);
      });
    }
    await act(async () => {
      jest.advanceTimersByTime(duration.ringSweep + 200);
    });
    expect(screen.getByTestId('welcome-grams').props.children).toBe('112g');
    expect(allText(screen.toJSON())).toEqual(expect.arrayContaining(['+28g', '+38g', '+46g']));
    await fireEvent.press(screen.getByTestId('welcome-start'));
    expect(router.push).toHaveBeenCalledWith('/setup/goal');
  });

  it('with Reduce Motion the day is already full', async () => {
    await setReduceMotion(true);
    await render(<WelcomeScreen />);
    await act(async () => {});
    expect(screen.getByTestId('welcome-grams').props.children).toBe('112g');
  });
});
