import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { sessionStore } from '@/auth/session.ts';
import { bootStore } from '@/boot/boot.ts';
import { config } from '@/config.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { cacheProfile, type Profile, profileStore } from '@/profile/profile.ts';
import { saveProfile } from '@/profile/profileApi.ts';
import { expoNotifier, openPhoneSettings, resyncReminders, turnOnReminders } from '@/reminders/index.ts';
import { PlanScreen } from '@/screens/settings/PlanScreen.tsx';
import { SettingsScreen } from '@/screens/settings/SettingsScreen.tsx';

import { profile } from './fixtures.ts';
import { allText, countPrimaryButtons, isDisabled } from './helpers.ts';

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
});

describe('Settings', () => {
  it('shows the plan with its numbers, and the account, with no amber button for a signed-in user', async () => {
    await render(<SettingsScreen />);
    expect(text()).toContain('Lose weight');
    expect(text()).toContain('Max: 1,590 cal a day');
    expect(text()).toContain('Protein: 112g a day');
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
    expect(text()).toContain('Target: 2,290 cal a day');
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

  it('opens the privacy policy from the one config value', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('privacy'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(config.privacyPolicyUrl);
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

describe('Plan', () => {
  it('starts filled in, with Save off until something changes', async () => {
    await render(<PlanScreen />);
    expect(screen.getByTestId('weight').props.value).toBe('154');
    expect(isDisabled(screen.getByTestId('save-plan'))).toBe(true);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('saves a new weight and shows the new numbers', async () => {
    await render(<PlanScreen />);
    await fireEvent.changeText(screen.getByTestId('weight'), '180');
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
    await fireEvent.changeText(screen.getByTestId('birth-year'), '2010');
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
