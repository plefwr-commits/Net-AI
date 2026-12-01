import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { ensureGuest, sessionStore } from '@/auth/session.ts';
import { cacheProfile, profileStore, type Profile } from '@/profile/profile.ts';
import { saveProfile } from '@/profile/profileApi.ts';
import { AboutYouStep } from '@/screens/setup/AboutYouStep.tsx';
import { resetDraft, setupDraftStore } from '@/screens/setup/draftStore.ts';
import { GoalStep } from '@/screens/setup/GoalStep.tsx';
import { RevealStep } from '@/screens/setup/RevealStep.tsx';
import { emptyDraft } from '@/screens/setup/setupFlow.ts';
import { track } from '@/analytics/index.ts';

import { allText, countPrimaryButtons, isDisabled, setReduceMotion } from './helpers.ts';

jest.mock('@/auth/session.ts', () => {
  const actual = jest.requireActual('@/auth/session.ts');
  return { ...actual, ensureGuest: jest.fn(async () => ({ status: 'ready', userId: 'guest-1', isGuest: true })) };
});
jest.mock('@/profile/profileApi.ts', () => ({
  saveProfile: jest.fn(async (_id: string, p: Profile) => ({ ...p, createdAt: '2026-11-30T15:00:00Z' })),
  fetchProfile: jest.fn(async () => null),
}));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;

beforeEach(() => {
  jest.clearAllMocks();
  resetDraft();
  profileStore.set(null);
  // Noon in Chicago on 2026-11-30. Only the clock is faked; timers run for real.
  jest.useFakeTimers({
    now: new Date('2026-11-30T18:00:00Z'),
    doNotFake: [
      'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame',
      'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval',
      'clearInterval', 'setTimeout', 'clearTimeout',
    ],
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Setup step 1', () => {
  it('needs a choice, then continues, with one amber button and never the word goal', async () => {
    await render(<GoalStep />);
    expect(isDisabled(screen.getByTestId('goal-continue'))).toBe(true);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);

    await fireEvent.press(screen.getByTestId('goal-gain'));
    expect(setupDraftStore.get().goal).toBe('gain');
    expect(isDisabled(screen.getByTestId('goal-continue'))).toBe(false);
    await fireEvent.press(screen.getByTestId('goal-continue'));
    expect(router.push).toHaveBeenCalledWith('/setup/about-you');
  });
});

async function fillAboutYou(year: string, month = '06', day = '15') {
  await fireEvent.press(screen.getByTestId('sex-female'));
  await fireEvent.changeText(screen.getByTestId('birth-month'), month);
  await fireEvent.changeText(screen.getByTestId('birth-day'), day);
  await fireEvent.changeText(screen.getByTestId('birth-year'), year);
  await fireEvent.changeText(screen.getByTestId('weight'), '154');
  await fireEvent.changeText(screen.getByTestId('height-ft'), '5');
  await fireEvent.changeText(screen.getByTestId('height-in'), '5');
}

describe('Setup step 2', () => {
  beforeEach(() => setupDraftStore.set({ ...emptyDraft, goal: 'lose' }));

  it('blocks under 18 before any user record is created', async () => {
    await render(<AboutYouStep />);
    await fillAboutYou('2008', '12', '01');
    await fireEvent.press(screen.getByTestId('about-continue'));
    expect(router.replace).toHaveBeenCalledWith('/setup/not-available');
    expect(ensureGuest).not.toHaveBeenCalled();
    expect(saveProfile).not.toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith('setup_blocked_age');
  });

  it('creates the guest and saves the profile for 18 and over, then reveals', async () => {
    await render(<AboutYouStep />);
    await fillAboutYou('1996');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('about-continue'));
    expect(ensureGuest).toHaveBeenCalledTimes(1);
    expect(saveProfile).toHaveBeenCalledWith('guest-1', expect.objectContaining({ goal: 'lose', weightKg: 69.9, heightCm: 165.1 }));
    expect(track).toHaveBeenCalledWith('setup_done', { goal: 'lose', unit: 'imperial' });
    expect(router.replace).toHaveBeenCalledWith('/setup/reveal');
  });

  it('asks Lose users who are pregnant or breastfeeding to pick Maintain or Gain', async () => {
    await render(<AboutYouStep />);
    await fillAboutYou('1996');
    await fireEvent.press(screen.getByTestId('pregnant'));
    expect(screen.getByText('Your needs change right now. Check them with your doctor.')).toBeTruthy();
    expect(isDisabled(screen.getByTestId('about-continue'))).toBe(true);
    await fireEvent.press(screen.getByTestId('pick-gain'));
    expect(setupDraftStore.get().goal).toBe('gain');
    expect(isDisabled(screen.getByTestId('about-continue'))).toBe(false);
  });

  it('hides the pregnancy question for Male', async () => {
    await render(<AboutYouStep />);
    await fireEvent.press(screen.getByTestId('sex-male'));
    expect(screen.queryByTestId('pregnant')).toBeNull();
  });

  it('asks how active a normal day is, preset to Some walking, and saves the pick', async () => {
    await render(<AboutYouStep />);
    await fillAboutYou('1996');
    expect(screen.getByTestId('activity-light').props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(screen.getByTestId('activity-active'));
    expect(screen.getByTestId('activity-active').props.accessibilityState).toEqual({ selected: true });
    expect(countPrimaryButtons(screen.toJSON())).toBe(1); // level cards are not amber buttons
    await fireEvent.press(screen.getByTestId('about-continue'));
    expect(saveProfile).toHaveBeenCalledWith('guest-1', expect.objectContaining({ activityLevel: 'active' }));
    expect(track).toHaveBeenCalledWith('activity_level_set', { level: 'active' });
  });

  it('hides the activity level while pregnant or breastfeeding', async () => {
    await render(<AboutYouStep />);
    await fillAboutYou('1996');
    expect(screen.getByTestId('activity')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pregnant'));
    expect(screen.queryByTestId('activity')).toBeNull();
  });
});

describe('Setup step 3: the reveal', () => {
  const profile: Profile = {
    goal: 'lose',
    sex: 'female',
    birthDate: '1996-06-15',
    heightCm: 165,
    weightKg: 70,
    pregnantOrBreastfeeding: false,
    unitPreference: 'imperial',
    reminderEnabled: true,
    targetWeightKg: null,
    pace: 'steady',
    paceCardDismissed: false,
    activityLevel: 'light',
    burnShare: 50,
    homeStyle: 'rings',
    theme: 'lime',
    createdAt: '2026-11-30T15:00:00Z',
  };

  it('counts up to the max while the orb fills, then shows protein, why and the estimates line', async () => {
    await setReduceMotion(false);
    await cacheProfile(profile);
    await render(<RevealStep />);
    expect(screen.queryByText('1,590')).toBeNull();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 2300));
    });
    expect(screen.getByText('1,590')).toBeTruthy();
    const text = allText(screen.toJSON()).join(' | ');
    expect(text).toContain('Your max');
    expect(text).toContain('Protein: 112g a day');
    expect(text).toContain('Based on your age, height, weight and a lightly active day.');
    expect(text).toContain('Net AI gives estimates, not medical advice.');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });

  it('shows the final number at once when Reduce Motion is on', async () => {
    await cacheProfile(profile);
    await render(<RevealStep />);
    expect(await screen.findByText('1,590', {}, { timeout: 200 })).toBeTruthy();
  });

  it('says "Your target" for Gain', async () => {
    await cacheProfile({ ...profile, goal: 'gain' });
    await render(<RevealStep />);
    expect(await screen.findByText('2,290', {}, { timeout: 200 })).toBeTruthy();
    const text = allText(screen.toJSON()).join(' | ');
    expect(text).toContain('Your target');
    expect(text).not.toMatch(/under/i);
  });

  it('offers guests a photo scan', async () => {
    sessionStore.set({ status: 'ready', userId: 'guest-1', isGuest: true });
    await cacheProfile(profile);
    await render(<RevealStep />);
    expect(screen.getByTestId('try-photo-scan')).toBeTruthy();
  });
});
