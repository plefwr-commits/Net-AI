import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { track } from '@/analytics/index.ts';
import { router } from 'expo-router';

import { sessionStore } from '@/auth/session.ts';
import { bootStore } from '@/boot/boot.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { cacheProfile, type Profile, profileStore } from '@/profile/profile.ts';
import { saveProfile } from '@/profile/profileApi.ts';
import { coachNudgesStore, nextNudgeStore, setCoachNudgesOn } from '@/reminders/coachNudgePrefs.ts';
import { comebackNotesStore, setComebackNotesOn } from '@/reminders/comebackNotePrefs.ts';
import { expoNotifier, openPhoneSettings, resyncReminders, setCoachNudges, setComebackNotes, turnOnReminders } from '@/reminders/index.ts';
import { reminderSlotsStore, resetSlotPrefs, slotsOffStore } from '@/reminders/slotPrefs.ts';
import { soundsOnStore } from '@/lib/sounds.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
import { clearGlp1, glp1Store } from '@/glp1/glp1.ts';
import { clearCycle, cycleStore } from '@/cycle/cycle.ts';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PersonalScreen } from '@/screens/settings/PersonalScreen.tsx';
import { PlanScreen } from '@/screens/settings/PlanScreen.tsx';
import { SettingsScreen } from '@/screens/settings/SettingsScreen.tsx';

import { profile } from './fixtures.ts';
import { allText, countPrimaryButtons, dragRuler, isDisabled, spinWheel } from './helpers.ts';
import { INPUT_LIMITS } from '@/screens/setup/setupFlow.ts';
import { copy } from '@/copy/en-US.ts';
import { clearPlus, plusStore } from '@/plus/plus.ts';
import { NO_CUSTOMER } from '@/plus/purchaseTypes.ts';

jest.mock('@/lib/supabase.ts', () => {
  const client = {
    functions: { invoke: jest.fn() },
    auth: { signOut: jest.fn(async () => ({ error: null })) },
  };
  return { getSupabase: () => client };
});
jest.mock('@/profile/profileApi.ts', () => ({ saveProfile: jest.fn(), fetchProfile: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(async () => {}), restore: jest.fn() }) }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'opened' })) }));
jest.mock('@/reminders/index.ts', () => ({
  expoNotifier: { permission: jest.fn(async () => 'granted') },
  turnOnReminders: jest.fn(async () => 'on'),
  resyncReminders: jest.fn(async () => 0),
  setCoachNudges: jest.fn(async () => {}),
  setComebackNotes: jest.fn(async () => {}),
  openPhoneSettings: jest.fn(),
}));

const supabase = getSupabase() as unknown as { functions: { invoke: jest.Mock }; auth: { signOut: jest.Mock } };
const save = saveProfile as jest.Mock;
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false, email: 'sam@example.com' });
  bootStore.set({ ready: true, hasProfile: true });
  save.mockImplementation(async (_id: string, p: Profile) => ({ ...p }));
  await cacheProfile(profile); // Lose: max 1,590, protein 112g
  resetSlotPrefs();
  coachNudgesStore.set({ userId: 'user-1', on: true });
  comebackNotesStore.set({ userId: 'user-1', on: true });
  nextNudgeStore.set(null);
});

describe('Settings', () => {
  it('shows the plan with its numbers, and the account, with no amber button for a signed-in user', async () => {
    await render(<SettingsScreen />);
    expect(text()).toContain('Lose weight');
    expect(text()).toContain('1,590 | cal max a day');
    expect(text()).toContain('112g | protein a day');
    expect(text()).toContain('Signed in as sam@example.com');
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    expect(text()).not.toMatch(BANNED);
  });

  it('offers guests one amber "Sign up free" and no sign out', async () => {
    sessionStore.set({ status: 'ready', userId: 'guest-1', isGuest: true });
    await render(<SettingsScreen />);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(screen.queryByTestId('sign-out')).toBeNull();
    await fireEvent.press(screen.getByTestId('sign-up'));
    expect(router.push).toHaveBeenCalledWith('/sign-in');
  });

  it('says "Target" for Gain', async () => {
    await cacheProfile({ ...profile, goal: 'gain' });
    await render(<SettingsScreen />);
    expect(text()).toContain('2,290 | cal target a day');
  });

  it('saves units and the reminder switch at once', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByText('kg and cm'));
    await flush();
    expect(save).toHaveBeenLastCalledWith('user-1', expect.objectContaining({ unitPreference: 'metric' }));
    expect(profileStore.get()?.unitPreference).toBe('metric');
    await fireEvent.press(screen.getByTestId('reminder-toggle'));
    await flush();
    expect(save).toHaveBeenLastCalledWith('user-1', expect.objectContaining({ reminderEnabled: false, unitPreference: 'metric' }));
  });

  it('turns reminders off and back on, asking the phone when needed', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('reminder-toggle'));
    await flush();
    expect(resyncReminders).toHaveBeenCalled(); // switched off: cancels them
    await fireEvent.press(screen.getByTestId('reminder-toggle'));
    await flush();
    expect(turnOnReminders).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('reminders-blocked')).toBeNull();
  });

  it('picks Home\'s look: rings or the orb, in a color theme, saved at once with a live preview', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByTestId('look-preview-rings-lime', { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('home-style-orb'));
    await flush();
    expect(save).toHaveBeenLastCalledWith('user-1', expect.objectContaining({ homeStyle: 'orb' }));
    expect(track).toHaveBeenCalledWith('home_style_set', { style: 'orb' });
    await fireEvent.press(screen.getByTestId('theme-ocean'));
    await flush();
    expect(save).toHaveBeenLastCalledWith('user-1', expect.objectContaining({ homeStyle: 'orb', theme: 'ocean' }));
    expect(track).toHaveBeenCalledWith('theme_set', { theme: 'ocean' });
    expect(screen.getByTestId('look-preview-orb-ocean', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('theme-ocean').props.accessibilityState).toEqual(expect.objectContaining({ selected: true, disabled: false }));
  });

  it('picks what leads on Home: protein, energy or protein only (Stage 29)', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByTestId('calorie-view-classic').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    await fireEvent.press(screen.getByTestId('calorie-view-protein_only'));
    await flush();
    expect(save).toHaveBeenLastCalledWith('user-1', expect.objectContaining({ calorieView: 'protein_only' }));
    expect(track).toHaveBeenCalledWith('calorie_view_set', { view: 'protein_only' });
    expect(screen.getByTestId('calorie-view-hint').props.children).toBe('No calorie numbers on Home. The rings still fill as you eat.');
  });

  it('turns sounds off and on, kept on this phone', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByTestId('sounds-toggle').props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
    await fireEvent.press(screen.getByTestId('sounds-toggle'));
    await flush();
    expect(soundsOnStore.get()).toBe(false);
    expect(await AsyncStorage.getItem('net-ai/sounds/v1')).toBe('0');
    expect(save).not.toHaveBeenCalled(); // a phone setting, not the profile
    await fireEvent.press(screen.getByTestId('sounds-toggle'));
    await flush();
    expect(soundsOnStore.get()).toBe(true);
  });

  it('Stage 45: turns numbers off on this phone, and links to support', async () => {
    await clearCalm('user-1', { erase: true });
    await render(<SettingsScreen />);
    await flush();
    const toggle = screen.getByTestId('numbers-off-toggle');
    expect(toggle.props.accessibilityState).toEqual(expect.objectContaining({ checked: false }));
    expect(text()).toContain('Log with no calories or grams.');
    await fireEvent.press(toggle);
    await flush();
    expect(calmStore.get().numbersOff).toBe(true);
    expect(track).toHaveBeenCalledWith('numbers_off_set', { on: true, from: 'settings' });
    expect(screen.getByTestId('numbers-off-note').props.children).toBe('Numbers are off. Eat, notice, enjoy.');
    expect(JSON.parse((await AsyncStorage.getItem('net-ai/calm/v1/user-1')) ?? '{}').numbersOff).toBe(true);
    expect(save).not.toHaveBeenCalled(); // a phone setting, not the profile
    await fireEvent.press(screen.getByTestId('numbers-off-toggle'));
    await flush();
    expect(calmStore.get().numbersOff).toBe(false);
    expect(screen.getByTestId('numbers-off-note').props.children).toBe('Numbers are back.');
    await fireEvent.press(screen.getByTestId('settings-support'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/support', params: { from: 'settings' } });
    await clearCalm('user-1', { erase: true });
  });

  it('turns the GLP-1 companion on (opening it) and off, kept on the phone with no event (Stage 46)', async () => {
    await clearGlp1('user-1', { erase: true });
    await render(<SettingsScreen />);
    await flush();
    const toggle = screen.getByTestId('glp1-toggle');
    expect(toggle.props.accessibilityState).toEqual(expect.objectContaining({ checked: false }));
    expect(text()).toContain('For anyone taking a GLP-1 medicine');
    expect(text()).toContain('Net AI never gives dose or medicine advice.');
    expect(screen.queryByTestId('settings-glp1-open')).toBeNull();
    await fireEvent.press(toggle);
    await flush();
    expect(glp1Store.get().on).toBe(true);
    expect(router.push).toHaveBeenCalledWith('/glp1');
    expect(JSON.parse((await AsyncStorage.getItem('net-ai/glp1/v1/user-1')) ?? '{}').on).toBe(true);
    await fireEvent.press(screen.getByTestId('settings-glp1-open'));
    expect(router.push).toHaveBeenLastCalledWith('/glp1');
    await fireEvent.press(screen.getByTestId('glp1-toggle'));
    await flush();
    expect(glp1Store.get().on).toBe(false);
    expect(save).not.toHaveBeenCalled();
    expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/glp/i);
    await clearGlp1('user-1', { erase: true });
  });

  it('turns cycle-aware mode on (opening it) and off, kept on the phone with no event (Stage 47)', async () => {
    await clearCycle('user-1', { erase: true });
    await render(<SettingsScreen />);
    await flush();
    const toggle = screen.getByTestId('cycle-toggle');
    expect(toggle.props.accessibilityState).toEqual(expect.objectContaining({ checked: false }));
    expect(text()).toContain('Food and training tips that follow your cycle');
    expect(text()).toContain('Your dates stay on this phone and are never sent.');
    expect(screen.queryByTestId('settings-cycle-open')).toBeNull();
    await fireEvent.press(toggle);
    await flush();
    expect(cycleStore.get().on).toBe(true);
    expect(router.push).toHaveBeenCalledWith('/cycle');
    expect(JSON.parse((await AsyncStorage.getItem('net-ai/cycle/v1/user-1')) ?? '{}').on).toBe(true);
    await fireEvent.press(screen.getByTestId('settings-cycle-open'));
    expect(router.push).toHaveBeenLastCalledWith('/cycle');
    await fireEvent.press(screen.getByTestId('cycle-toggle'));
    await flush();
    expect(cycleStore.get().on).toBe(false);
    expect(save).not.toHaveBeenCalled();
    expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/cycle|period/i);
    await clearCycle('user-1', { erase: true });
  });

  it('pauses cycle-aware mode while pregnant or breastfeeding (Stage 47)', async () => {
    await cacheProfile({ ...profile, goal: 'maintain', pregnantOrBreastfeeding: true });
    await render(<SettingsScreen />);
    await flush();
    expect(screen.queryByTestId('cycle-toggle')).toBeNull();
    expect(text()).toContain('Cycle-aware mode is paused while you are pregnant or breastfeeding.');
  });

  it('keeps the looks you unlock by leveling up locked until then', async () => {
    await render(<SettingsScreen />);
    const aurora = screen.getByTestId('theme-aurora');
    expect(aurora.props.accessibilityLabel).toBe('Sunrise, unlocks at Level 4');
    expect(aurora.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(text()).toContain('Lv 7');
    await fireEvent.press(aurora);
    await flush();
    expect(save).not.toHaveBeenCalled();
  });

  it('sets how much workouts add to the max (Off, Half, All), saved at once and tracked', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByTestId('burn-share-50').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    await fireEvent.press(screen.getByTestId('burn-share-100'));
    await flush();
    expect(save).toHaveBeenLastCalledWith('user-1', expect.objectContaining({ burnShare: 100 }));
    expect(profileStore.get()?.burnShare).toBe(100);
    expect(track).toHaveBeenCalledWith('burn_share_changed', { from: 50, to: 100 });

    save.mockRejectedValueOnce(new Error('offline'));
    await fireEvent.press(screen.getByTestId('burn-share-0'));
    await flush();
    expect(profileStore.get()?.burnShare).toBe(100); // put back
    expect(track).not.toHaveBeenCalledWith('burn_share_changed', { from: 100, to: 0 });
  });

  it('lists each meal slot with its own switch, kept on the phone by slot name', async () => {
    await render(<SettingsScreen />);
    expect(screen.queryByTestId('reminder-slots')).toBeNull(); // no slots yet: the 12:30pm default
    await act(async () => {
      reminderSlotsStore.set([
        { start: 7 * 60 + 30, name: 'breakfast', days: 6, logs: 6 },
        { start: 12 * 60 + 30, name: 'lunch', days: 5, logs: 5 },
      ]);
    });
    expect(text()).toContain('Breakfast, around 7:30am');
    expect(text()).toContain('Lunch, around 12:30pm');
    await fireEvent.press(screen.getByTestId('slot-toggle-lunch'));
    await flush();
    expect(slotsOffStore.get()).toEqual(['lunch']);
    expect(screen.getByTestId('slot-toggle-lunch').props.accessibilityState).toEqual({ checked: false });
    expect(resyncReminders).toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled(); // device only: no new column or request

    // With the main switch off, the slot switches are hidden.
    await fireEvent.press(screen.getByTestId('reminder-toggle'));
    await flush();
    expect(screen.queryByTestId('reminder-slots')).toBeNull();
  });

  it('has a Coach nudges switch under reminders, showing the next nudge word for word (Stage 35)', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-07T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
    try {
      (setCoachNudges as jest.Mock).mockImplementation((on: boolean) => setCoachNudgesOn('user-1', on));
      await render(<SettingsScreen />);
      await flush();
      expect(screen.getByTestId('coach-nudges-toggle').props.accessibilityState).toEqual({ checked: true });
      expect(screen.queryByTestId('next-nudge')).toBeNull();
      // 12:30pm Chicago today, then 7:30am tomorrow.
      await act(async () => {
        nextNudgeStore.set({ at: new Date('2026-12-07T18:30:00Z'), title: 'Lunch is up, Sam!', body: 'Chicken burrito bowl, +42g puts you at 74g of 112g. Let\'s go!' });
      });
      expect(allText(screen.getByTestId('next-nudge')).join('')).toBe("Next nudge, 12:30pm: Lunch is up, Sam! Chicken burrito bowl, +42g puts you at 74g of 112g. Let's go!");
      await act(async () => {
        nextNudgeStore.set({ at: new Date('2026-12-08T13:30:00Z'), title: 'Breakfast is up!', body: 'Egg wrap, +30g protein. Let\'s go!' });
      });
      expect(allText(screen.getByTestId('next-nudge')).join('')).toContain('Next nudge, tomorrow 7:30am: Breakfast is up!');
      await fireEvent.press(screen.getByTestId('coach-nudges-toggle'));
      await flush();
      expect(setCoachNudges).toHaveBeenCalledWith(false);
      expect(screen.getByTestId('coach-nudges-toggle').props.accessibilityState).toEqual({ checked: false });
      expect(screen.queryByTestId('next-nudge')).toBeNull();
      // With reminders off, there is nothing to nudge with.
      await fireEvent.press(screen.getByTestId('reminder-toggle'));
      await flush();
      expect(screen.queryByTestId('coach-nudges-toggle')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('has a Welcome-back notes switch under reminders, kept on this phone (Stage 55)', async () => {
    (setComebackNotes as jest.Mock).mockImplementation((on: boolean) => setComebackNotesOn('user-1', on));
    await render(<SettingsScreen />);
    await flush();
    const toggle = () => screen.getByTestId('comeback-notes-toggle');
    expect(toggle().props.accessibilityState).toEqual({ checked: true });
    expect(text()).toContain('Welcome-back notes');
    expect(text()).toContain(copy.comeback.notesDetail);
    expect(text()).not.toMatch(BANNED);
    await fireEvent.press(toggle());
    await flush();
    expect(setComebackNotes).toHaveBeenCalledWith(false);
    expect(toggle().props.accessibilityState).toEqual({ checked: false });
    expect(await AsyncStorage.getItem('net-ai/reminders/comeback-notes/v1/user-1')).toBe('0');
    expect(save).not.toHaveBeenCalled(); // device only: no new column or request
    // With reminders off, there are no notes to send.
    await fireEvent.press(screen.getByTestId('reminder-toggle'));
    await flush();
    expect(screen.queryByTestId('comeback-notes-toggle')).toBeNull();
  });

  it("says when the phone blocks notifications, with a way to its settings", async () => {
    (expoNotifier.permission as jest.Mock).mockResolvedValueOnce('denied');
    await render(<SettingsScreen />);
    await flush();
    expect(screen.getByTestId('reminders-blocked')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('open-phone-settings'));
    expect(openPhoneSettings).toHaveBeenCalled();
  });

  it('puts the old value back if a save fails', async () => {
    save.mockRejectedValueOnce(new Error('offline'));
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('reminder-toggle'));
    await flush();
    expect(profileStore.get()?.reminderEnabled).toBe(true);
    expect(screen.getByTestId('save-failed')).toBeTruthy();
  });

  it('opens the privacy policy and terms screens', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('privacy'));
    expect(router.push).toHaveBeenCalledWith('/privacy');
    await fireEvent.press(screen.getByTestId('terms'));
    expect(router.push).toHaveBeenCalledWith('/terms');
  });

  it('opens Siri and Apple Watch on a phone, and has no row on the web', async () => {
    const view = await render(<SettingsScreen />);
    expect(screen.getByTestId('open-siri')).toHaveTextContent(copy.siri.settings.row, { exact: false });
    await fireEvent.press(screen.getByTestId('open-siri'));
    expect(router.push).toHaveBeenCalledWith('/settings/siri');
    await view.unmount();
    jest.replaceProperty(Platform, 'OS', 'web');
    await render(<SettingsScreen />);
    expect(screen.queryByTestId('open-siri')).toBeNull();
  });

  it('signs out and goes back to the start', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('sign-out'));
    await flush();
    expect(supabase.auth.signOut).toHaveBeenCalled();
    expect(profileStore.get()).toBeNull();
    expect(bootStore.get()).toEqual({ ready: true, hasProfile: false });
    expect(router.replace).toHaveBeenCalledWith('/setup/goal');
  });
});

describe('Delete account', () => {
  it('asks once, then deletes everything and clears the phone', async () => {
    supabase.functions.invoke.mockResolvedValue({ data: { status: 'deleted' }, error: null });
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('delete-account'));
    expect(text()).toContain('Delete your account?');
    expect(text()).toContain("This permanently deletes your account and everything you've logged. It can't be undone.");
    expect(countPrimaryButtons(screen.toJSON())).toBe(0); // never amber
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('delete-confirm'));
    await flush();
    expect(supabase.functions.invoke).toHaveBeenCalledWith('delete-account', { body: {} });
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(profileStore.get()).toBeNull();
    expect(router.replace).toHaveBeenCalledWith('/setup/goal');
    // Setup starts a fresh stack: back never returns to the deleted account's screens.
    expect(router.dismissAll).toHaveBeenCalled();
    expect((router.dismissAll as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan((router.replace as jest.Mock).mock.invocationCallOrder[0]);
  });

  it('says first that deleting the account does not cancel Plus, only for someone on Plus (Stage 50)', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('delete-account'));
    expect(screen.queryByTestId('delete-plus-note')).toBeNull();
    await fireEvent.press(screen.getByTestId('delete-cancel'));

    plusStore.set((s) => ({
      ...s,
      userId: 'user-1',
      status: 'ready',
      customer: { ...NO_CUSTOMER, active: true, productId: 'net_ai_plus_step_1', willRenew: true, expiresAtMs: Date.now() + 86_400_000 },
    }));
    await fireEvent.press(screen.getByTestId('delete-account'));
    expect(screen.getByTestId('delete-plus-note').props.children).toBe(copy.plus.deleteNote);
    await clearPlus(null, { erase: false });
  });

  it('can be cancelled', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('delete-account'));
    await fireEvent.press(screen.getByTestId('delete-cancel'));
    expect(screen.getByTestId('plan-summary')).toBeTruthy();
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
  });

  it('keeps everything and says so when the delete fails', async () => {
    supabase.functions.invoke.mockResolvedValue({ data: null, error: new Error('offline') });
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('delete-account'));
    await fireEvent.press(screen.getByTestId('delete-confirm'));
    await flush();
    expect(screen.getByTestId('delete-failed')).toBeTruthy();
    expect(profileStore.get()).not.toBeNull();
    expect(supabase.auth.signOut).not.toHaveBeenCalled();
  });
});

describe('Make it yours', () => {
  it('shows who it is for in Settings, and opens the editor', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByTestId('personal-summary')).toBeTruthy();
    expect(text()).toContain('Add your name');
    await fireEvent.press(screen.getByTestId('edit-personal'));
    expect(router.push).toHaveBeenCalledWith('/settings/personal');
  });

  it('sums up how they eat in words, naming the foods they skip', async () => {
    await cacheProfile({ ...profile, displayName: 'Sam', focus: 'strength', diet: 'vegetarian', avoid: ['nuts', 'dairy'] });
    await render(<SettingsScreen />);
    expect(text()).toContain('Getting stronger · Vegetarian · no nuts or dairy');
    await cacheProfile({ ...profile, diet: 'vegan', avoid: ['nuts', 'dairy', 'soy'] });
    expect(text()).toContain('Vegan · skips 3 foods');
    // Stage 53: the kitchens they love, named when there are a few, counted past three.
    expect(screen.queryByTestId('personal-kitchens')).toBeNull();
    await cacheProfile({ ...profile, kitchens: ['mexican', 'korean'] });
    expect(text()).toContain('Mexican and Korean');
    await cacheProfile({ ...profile, kitchens: ['mexican', 'latin', 'italian', 'korean'] });
    expect(text()).toContain('4 kitchens you love');
  });

  it('saves a name, what matters most and how they eat, with Save off until something changes', async () => {
    save.mockImplementation(async (_id: string, p: Profile) => p);
    await render(<PersonalScreen />);
    expect(isDisabled(screen.getByTestId('save-personal'))).toBe(true);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.changeText(screen.getByTestId('name-input'), 'Sam');
    await fireEvent.press(screen.getByTestId('focus-energy'));
    await fireEvent.press(screen.getByTestId('diet-pescatarian'));
    await fireEvent.press(screen.getByTestId('avoid-gluten'));
    await fireEvent.press(screen.getByTestId('practice-kosher'));
    expect(text()).toContain('Every recipe and idea will fit: pescatarian, kosher, no gluten.');
    // Stage 53: the kitchens they love.
    await fireEvent.press(screen.getByTestId('kitchen-japanese'));
    await fireEvent.press(screen.getByTestId('kitchen-italian'));
    await fireEvent.press(screen.getByTestId('kitchen-indian'));
    expect(text()).toContain('Italian, Indian and Japanese come first in recipes, flips and ideas.');
    expect(isDisabled(screen.getByTestId('save-personal'))).toBe(false);
    await fireEvent.press(screen.getByTestId('save-personal'));
    await flush();
    expect(save).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ displayName: 'Sam', focus: 'energy', diet: 'pescatarian', avoid: ['gluten'], practices: ['kosher'], kitchens: ['italian', 'indian', 'japanese'] }),
    );
    expect(profileStore.get()).toMatchObject({ displayName: 'Sam', focus: 'energy', kitchens: ['italian', 'indian', 'japanese'] });
    expect(track).toHaveBeenCalledWith('personal_set', {
      named: true,
      focus: 'energy',
      diet: 'pescatarian',
      avoid: 1,
      practices: 'kosher',
      kitchens: 'italian,indian,japanese',
    });
    expect(router.back).toHaveBeenCalled();
    expect(text()).not.toMatch(BANNED);
  });
});

describe('Plan', () => {
  it('starts filled in, with Save off until something changes', async () => {
    await render(<PlanScreen />);
    expect(screen.getByTestId('weight-value').props.children).toBe('154');
    expect(screen.getByTestId('height-in-value').props.children).toBe(`5'5"`);
    expect(isDisabled(screen.getByTestId('save-plan'))).toBe(true);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('saves a new weight and shows the new numbers', async () => {
    await render(<PlanScreen />);
    await dragRuler('weight', 180, INPUT_LIMITS.imperial.weight.min);
    await fireEvent.press(screen.getByTestId('save-plan'));
    await flush();
    expect(save).toHaveBeenCalledWith('user-1', expect.objectContaining({ weightKg: 81.6 }));
    expect(screen.getByTestId('plan-new-numbers')).toBeTruthy();
    expect(screen.getByTestId('plan-calories').props.children).toBe('1,750'); // (10*81.6 + 6.25*165 - 5*30 - 161) * 1.4 - 400
    expect(text()).toContain('Your max');
    expect(text()).toContain('Before: 1,590 cal and 112g protein a day.');
    expect(profileStore.get()?.weightKg).toBe(81.6);
    await fireEvent.press(screen.getByTestId('plan-done'));
    expect(router.back).toHaveBeenCalled();
  });

  it('will not save a birth date under 18', async () => {
    await render(<PlanScreen />);
    await spinWheel('birth-year', 2010 - (2026 - 100));
    await fireEvent.press(screen.getByTestId('save-plan'));
    await flush();
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByTestId('plan-age-blocked').props.children).toBe(
      "Net AI is built for adults. Talk to a doctor or dietitian about what's right for you.",
    );
  });

  it('asks for Maintain or Gain before Lose can be saved while pregnant', async () => {
    await render(<PlanScreen />);
    await fireEvent.press(screen.getByTestId('pregnant'));
    expect(text()).toContain('Lose is not available while pregnant or breastfeeding. Pick Maintain or Gain.');
    expect(isDisabled(screen.getByTestId('save-plan'))).toBe(true);
    await fireEvent.press(screen.getByTestId('pick-maintain'));
    expect(isDisabled(screen.getByTestId('save-plan'))).toBe(false);
    await fireEvent.press(screen.getByTestId('save-plan'));
    await flush();
    expect(save).toHaveBeenCalledWith('user-1', expect.objectContaining({ goal: 'maintain', pregnantOrBreastfeeding: true }));
  });
});

describe('Pace Dial', () => {
  beforeEach(() => {
    // Only the clock is faked: the window counts from today.
    jest.useFakeTimers({
      now: new Date('2026-11-30T18:00:00Z'),
      doNotFake: [
        'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame',
        'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval',
        'clearInterval', 'setTimeout', 'clearTimeout',
      ],
    });
  });
  afterEach(() => jest.useRealTimers());

  it('asks for a target, rejects one out of range, then rolls the max and the window with the dial', async () => {
    await render(<PlanScreen />);
    expect(screen.getByTestId('pace-section')).toBeTruthy();
    expect(text()).toContain('Enter a target weight, then choose a pace.');
    await fireEvent.changeText(screen.getByTestId('target-weight'), '200');
    expect(screen.getByTestId('target-range').props.children).toBe('Pick a target between 112 and 154 lb.');
    expect(isDisabled(screen.getByTestId('save-plan'))).toBe(true);
    await fireEvent(screen.getByTestId('target-weight'), 'blur');
    expect(track).toHaveBeenCalledWith('target_weight_rejected');

    await fireEvent.changeText(screen.getByTestId('target-weight'), '140');
    expect(screen.queryByTestId('target-range')).toBeNull();
    expect(screen.getByTestId('pace-calories').props.children).toBe('1,590');
    expect(text()).toContain('Recommended');
    // 6.5 kg at 400 a day: 126 days, Apr 5.
    expect(screen.getByTestId('pace-arrival').props.children).toBe('Arrives around early April 2027');
    expect(text()).toContain('Estimate. Real progress is rarely a straight line.');

    await fireEvent.press(screen.getByTestId('pace-fast'));
    expect(screen.getByTestId('pace-calories').props.children).toBe('1,390');
    // At 600 a day: 84 days, Feb 22.
    expect(screen.getByTestId('pace-arrival').props.children).toBe('Arrives around late February 2027');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);

    await fireEvent.press(screen.getByTestId('save-plan'));
    await flush();
    expect(save).toHaveBeenCalledWith('user-1', expect.objectContaining({ targetWeightKg: 63.5, pace: 'fast' }));
    expect(track).toHaveBeenCalledWith('pace_set', { pace: 'fast' });
    expect(screen.getByTestId('plan-calories').props.children).toBe('1,390');
  });

  it('moves with the screen reader too', async () => {
    await cacheProfile({ ...profile, targetWeightKg: 63.5 });
    await render(<PlanScreen />);
    await fireEvent(screen.getByTestId('pace-dial'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(screen.getByTestId('pace-dial').props.accessibilityValue).toEqual({ text: 'Fast' });
    expect(screen.getByTestId('pace-calories').props.children).toBe('1,390');
  });

  it('says when the safe floor sets the pace', async () => {
    await cacheProfile({ ...profile, heightCm: 150, weightKg: 45, targetWeightKg: 43 });
    await render(<PlanScreen />);
    expect(screen.getByTestId('pace-floor').props.children).toBe('Your safe floor sets the pace here.');
  });

  it('is hidden for Maintain and while pregnant or breastfeeding', async () => {
    await cacheProfile({ ...profile, goal: 'maintain' });
    await render(<PlanScreen />);
    expect(screen.queryByTestId('pace-section')).toBeNull();
    await fireEvent.press(screen.getByText('Gain weight'));
    expect(screen.getByTestId('pace-section')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pregnant'));
    expect(screen.queryByTestId('pace-section')).toBeNull();
  });

  it('shows one neutral line when no target fits', async () => {
    await cacheProfile({ ...profile, weightKg: 50 });
    await render(<PlanScreen />);
    expect(screen.getByTestId('no-target').props.children).toBe("A target weight isn't available at your current weight and height.");
    expect(screen.queryByTestId('pace-dial')).toBeNull();
  });

  it('switches to Maintain with one calm line when a new weight reaches the target', async () => {
    await cacheProfile({ ...profile, targetWeightKg: 63.5, pace: 'fast' });
    await render(<PlanScreen />);
    await dragRuler('weight', 139, INPUT_LIMITS.imperial.weight.min);
    await fireEvent.press(screen.getByTestId('save-plan'));
    await flush();
    expect(save).toHaveBeenCalledWith('user-1', expect.objectContaining({ goal: 'maintain', targetWeightKg: null }));
    expect(screen.getByTestId('target-reached').props.children).toBe("You're at your target weight. Your max now holds you here.");
    expect(track).toHaveBeenCalledWith('target_reached');
  });

  it('shows the target and pace on Settings', async () => {
    await cacheProfile({ ...profile, targetWeightKg: 63.5, pace: 'relaxed' });
    await render(<SettingsScreen />);
    expect(screen.getByTestId('summary-target').props.children).toBe('Target weight: 140 lb');
    expect(text()).toContain('Pace: Relaxed');
    expect(text()).toContain('1,740 | cal max a day');
  });
});
