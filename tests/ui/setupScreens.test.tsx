import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { ensureGuest, sessionStore } from '@/auth/session.ts';
import { clearCycle } from '@/cycle/cycle.ts';
import { clearFeelGood, setHelpTopics } from '@/feelGood/feelGood.ts';
import { cacheProfile, profileStore, type Profile } from '@/profile/profile.ts';
import { saveProfile } from '@/profile/profileApi.ts';
import { AboutYouStep } from '@/screens/setup/AboutYouStep.tsx';
import { resetDraft, setupDraftStore } from '@/screens/setup/draftStore.ts';
import { GoalStep } from '@/screens/setup/GoalStep.tsx';
import { RevealStep } from '@/screens/setup/RevealStep.tsx';
import { emptyDraft, INPUT_LIMITS } from '@/screens/setup/setupFlow.ts';
import { track } from '@/analytics/index.ts';
import { purchases } from '@/plus/purchases';

import { allText, countPrimaryButtons, dragRuler, isDisabled, setReduceMotion, spinBirthday, spinWheel } from './helpers.ts';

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

const next = () => fireEvent.press(screen.getByTestId('about-next'));

/** Answers each card in turn: name (skipped), who, birthday, height (5'5"), weight (154 lb). Ends on the card after weight. */
async function fillAboutYou(year: string, month = '06', day = '15', sex = 'sex-female') {
  await next(); // name: Skip for now
  await fireEvent.press(screen.getByTestId(sex));
  await next();
  await spinBirthday(Number(year), Number(month), Number(day), 2026);
  await next();
  await dragRuler('height-in', 65, INPUT_LIMITS.imperial.heightIn.min);
  await next();
  await dragRuler('weight', 154, INPUT_LIMITS.imperial.weight.min);
  await next();
}

/** Skips the rest (focus and eating are optional) to the card with Continue. */
async function toEnd() {
  while (screen.queryByTestId('about-next')) await next();
}

describe('Setup step 2', () => {
  beforeEach(() => setupDraftStore.set({ ...emptyDraft, goal: 'lose' }));

  it('asks one question per card, picked on wheels and rulers, never typed', async () => {
    await render(<AboutYouStep />);
    // Stage 11: first a name, optional, with "Skip for now" until one is typed.
    expect(screen.getByTestId('about-card-name')).toBeTruthy();
    expect(screen.getByTestId('about-next').props.accessibilityLabel ?? '').not.toContain('Next');
    expect(allText(screen.toJSON())).toContain('Skip for now');
    expect(screen.getByTestId('setup-reaction').props.children).toBe('Type it in, or skip. Either way works.');
    expect(screen.getByTestId('setup-built-text').props.children).toBe('Your plan: 10% built');
    await fireEvent.changeText(screen.getByTestId('name-input'), '  Sam ');
    expect(screen.getByTestId('setup-reaction').props.children).toBe("Hey Sam! Let's build your plan.");
    expect(allText(screen.toJSON())).toContain('Next');
    await next();
    expect(screen.getByTestId('step-cheer').props.children).toBe('Nice to meet you, Sam!');
    expect(screen.getByTestId('about-card-you')).toBeTruthy();
    expect(isDisabled(screen.getByTestId('about-next'))).toBe(true);
    await fireEvent.press(screen.getByTestId('sex-female'));
    await next();
    // One progress sign: the bar, which also says which question this is.
    expect(screen.getByTestId('setup-built').props.accessibilityLabel).toBe('Question 3 of 10');
    expect(screen.getByTestId('setup-built-text').props.children).toBe('Your plan: 28% built');
    expect(screen.getByTestId('step-cheer').props.children).toBe('Got it.');

    // Birthday: nothing is picked until a wheel moves, then the age shows.
    expect(screen.getByTestId('about-card-birth')).toBeTruthy();
    expect(isDisabled(screen.getByTestId('about-next'))).toBe(true);
    expect(screen.getByTestId('age-line').props.children).toBe('Spin the wheels.');
    await spinBirthday(1996, 6, 15, 2026);
    expect(screen.getByTestId('age-line').props.children).toBe('30 years strong.');
    expect(setupDraftStore.get()).toMatchObject({ birthYear: '1996', birthMonth: '6', birthDay: '15' });
    await next();

    // Height: one ruler in feet and inches, nudged with + and -.
    expect(isDisabled(screen.getByTestId('about-next'))).toBe(true);
    await dragRuler('height-in', 67, INPUT_LIMITS.imperial.heightIn.min);
    expect(screen.getByTestId('height-in-value').props.children).toBe(`5'7"`);
    await fireEvent.press(screen.getByTestId('height-in-plus'));
    expect(setupDraftStore.get()).toMatchObject({ heightFt: '5', heightIn: '8' });
    await next();

    // Weight, in kg after switching units.
    await fireEvent.press(screen.getByTestId('units-metric'));
    await dragRuler('weight', 70, INPUT_LIMITS.metric.weight.min);
    expect(screen.getByTestId('weight-value').props.children).toBe('70');
    expect(setupDraftStore.get()).toMatchObject({ unit: 'metric', weight: '70' });
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
    await next();
    expect(screen.getByTestId('about-card-activity')).toBeTruthy();
    await next();

    // Stage 11: what matters most, then how they eat.
    expect(screen.getByTestId('about-card-focus')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('focus-strength'));
    await next();

    // Women part 1: extra help, optional, and never part of the profile that's saved.
    expect(screen.getByTestId('about-card-help')).toBeTruthy();
    expect(allText(screen.toJSON())).toContain('Skip for now');
    expect(screen.queryByTestId('help-topic-baby')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('help-topic-perimenopause'));
    await fireEvent.press(screen.getByTestId('help-topic-energy'));
    expect(setupDraftStore.get().help).toEqual(['perimenopause', 'energy']);
    expect(screen.getByTestId('setup-reaction').props.children).toBe("We've got you. Change it any time in Settings.");
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
    await next();

    expect(screen.getByTestId('about-card-eating')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('diet-vegetarian'));
    await fireEvent.press(screen.getByTestId('avoid-nuts'));
    await fireEvent.press(screen.getByTestId('avoid-dairy'));
    expect(setupDraftStore.get()).toMatchObject({ name: '  Sam ', focus: 'strength', diet: 'vegetarian', avoid: ['dairy', 'nuts'] });
    await next();

    // Stage 53: the kitchens they love, last, and optional.
    expect(screen.getByTestId('about-card-kitchens')).toBeTruthy();
    expect(allText(screen.toJSON())).toContain('Your food passport is empty');
    expect(allText(screen.toJSON())).toContain('Tap the ones that make you hungry, or skip.');
    await fireEvent.press(screen.getByTestId('kitchen-korean'));
    await fireEvent.press(screen.getByTestId('kitchen-mexican'));
    expect(screen.getByTestId('kitchen-korean').props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
    const words = allText(screen.toJSON());
    expect(words).toContain('2 stamps in your food passport');
    expect(words).toContain('Mexican and Korean come first in recipes, flips and ideas.');
    expect(words).toContain('Passport stamped. Your menu just went global.');
    expect(words.filter((t) => BANNED.test(t))).toEqual([]);
    expect(setupDraftStore.get().kitchens).toEqual(['mexican', 'korean']);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(screen.getByTestId('about-continue')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('about-continue'));
    expect(saveProfile).toHaveBeenCalledWith(
      'guest-1',
      expect.objectContaining({ displayName: 'Sam', focus: 'strength', diet: 'vegetarian', avoid: ['dairy', 'nuts'], kitchens: ['mexican', 'korean'] }),
    );
    expect(JSON.stringify((saveProfile as jest.Mock).mock.calls)).not.toMatch(/perimenopause|help/);
  });

  it('days never run past the end of the month', async () => {
    await render(<AboutYouStep />);
    await next(); // name
    await fireEvent.press(screen.getByTestId('sex-male'));
    await next();
    await spinBirthday(1990, 1, 31, 2026);
    await fireEvent.press(screen.getByTestId('about-next')); // still valid: Jan 31
    await fireEvent.press(screen.getByTestId('screen-leave'));
    await spinWheel('birth-month', 1); // February
    expect(setupDraftStore.get()).toMatchObject({ birthMonth: '2', birthDay: '28' });
  });

  it('goes back to the first question when it was never answered, like after refreshing the web page', async () => {
    resetDraft();
    await render(<AboutYouStep />);
    expect(screen.queryByTestId('about-next')).toBeNull();
    expect(screen.queryByTestId('about-continue')).toBeNull();
  });

  it('blocks under 18 before any user record is created', async () => {
    await render(<AboutYouStep />);
    await fillAboutYou('2008', '12', '01');
    await toEnd();
    await fireEvent.press(screen.getByTestId('about-continue'));
    expect(router.replace).toHaveBeenCalledWith('/setup/not-available');
    expect(ensureGuest).not.toHaveBeenCalled();
    expect(saveProfile).not.toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith('setup_blocked_age');
  });

  it('creates the guest and saves the profile for 18 and over, then reveals', async () => {
    await render(<AboutYouStep />);
    await fillAboutYou('1996');
    await toEnd();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('about-continue'));
    expect(ensureGuest).toHaveBeenCalledTimes(1);
    expect(saveProfile).toHaveBeenCalledWith('guest-1', expect.objectContaining({ goal: 'lose', weightKg: 69.9, heightCm: 165.1 }));
    expect(track).toHaveBeenCalledWith('setup_done', { goal: 'lose', unit: 'imperial' });
    expect(router.replace).toHaveBeenCalledWith('/setup/reveal');
  });

  it('asks Lose users who are pregnant or breastfeeding to pick Maintain or Gain, and skips daily life', async () => {
    await render(<AboutYouStep />);
    await next(); // name
    await fireEvent.press(screen.getByTestId('sex-female'));
    await fireEvent.press(screen.getByTestId('pregnant'));
    expect(screen.getByText('Your needs change right now. Check them with your doctor.')).toBeTruthy();
    expect(isDisabled(screen.getByTestId('about-next'))).toBe(true);
    await fireEvent.press(screen.getByTestId('pick-gain'));
    expect(setupDraftStore.get().goal).toBe('gain');
    expect(isDisabled(screen.getByTestId('about-next'))).toBe(false);
    await next();
    await spinBirthday(1996, 6, 15, 2026);
    await next();
    await dragRuler('height-in', 65, INPUT_LIMITS.imperial.heightIn.min);
    await next();
    await dragRuler('weight', 154, INPUT_LIMITS.imperial.weight.min);
    await next();
    // No daily-life question: straight to what matters most.
    expect(screen.getByTestId('about-card-focus')).toBeTruthy();
    expect(screen.queryByTestId('activity')).toBeNull();
  });

  it('hides the pregnancy question for Male', async () => {
    await render(<AboutYouStep />);
    await next(); // name
    await fireEvent.press(screen.getByTestId('sex-male'));
    expect(screen.queryByTestId('pregnant')).toBeNull();
  });

  it('asks how active a normal day is, preset to Some walking, and saves the pick', async () => {
    await render(<AboutYouStep />);
    await fillAboutYou('1996');
    expect(screen.getByTestId('activity-light').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    await fireEvent.press(screen.getByTestId('activity-active'));
    expect(screen.getByTestId('activity-active').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(countPrimaryButtons(screen.toJSON())).toBe(1); // level cards are not amber buttons
    await toEnd();
    await fireEvent.press(screen.getByTestId('about-continue'));
    expect(saveProfile).toHaveBeenCalledWith('guest-1', expect.objectContaining({ activityLevel: 'active' }));
    expect(track).toHaveBeenCalledWith('activity_level_set', { level: 'active' });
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
    calorieView: 'protein_first',
    theme: 'lime',
    displayName: null,
    focus: null,
    diet: 'any',
    avoid: [],
    practices: [],
    kitchens: [],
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

  it('shows the help they asked for as part of the plan, and nothing when they asked for none (Women part 6)', async () => {
    sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
    await cacheProfile(profile);
    await render(<RevealStep />);
    expect(screen.queryByTestId('reveal-help')).toBeNull();
    await act(async () => {
      await setHelpTopics(['cycle', 'energy']);
    });
    const help = allText(screen.getByTestId('reveal-help')).join(' | ');
    expect(help).toContain('Also ready for you');
    expect(help).toContain('My cycle');
    expect(help).toContain('Feeling tired');
    expect(help).not.toContain('Stress');
    await clearFeelGood('user-1', { erase: true });
    await clearCycle('user-1', { erase: true });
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

  // Setup's screens leave the stack, so a back swipe or the Android back button on Home never returns to them.
  it('starts Home on a fresh stack', async () => {
    await cacheProfile(profile);
    await render(<RevealStep />);
    await fireEvent.press(screen.getByTestId('start-logging'));
    expect(router.dismissAll).toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/home');
    expect((router.dismissAll as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan((router.replace as jest.Mock).mock.invocationCallOrder[0]);
  });

  it('goes by the Plus offer first once Plus can be bought on this phone (Stage 50)', async () => {
    const offered = jest.spyOn(purchases, 'offered').mockReturnValue(true);
    try {
      await cacheProfile(profile);
      await render(<RevealStep />);
      await fireEvent.press(screen.getByTestId('start-logging'));
      expect(router.dismissAll).toHaveBeenCalled();
      expect(router.replace).toHaveBeenCalledWith({ pathname: '/plus', params: { from: 'setup' } });
    } finally {
      offered.mockRestore();
    }
  });
});
