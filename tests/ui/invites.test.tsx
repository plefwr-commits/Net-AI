// Stage 57: invite friends on the phone. The golden ticket with your code,
// sharing and copying it, friends filling their 3 days (no names, no food),
// months earned and months waiting, a guest, the server out of reach; opening
// a friend's code (typed in or from a link), the reasons a code doesn't work,
// a code from a link before setup waiting for the end of setup, the Settings
// row, and Plus from a friend on the Plus screen.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { Share } from 'react-native';

import { parseInviteSnapshot } from '@core/invites.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { copy } from '@/copy/en-US.ts';
import { clearInvites, giftedPlusUntil, inviteStore, loadInvites, pendingInvite, restoreInvites, setPendingInvite } from '@/invites/invites.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { plusOnNow, shortDate } from '@/plus/plus.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { InviteRow } from '@/screens/invites/InviteRow.tsx';
import { InviteScreen } from '@/screens/invites/InviteScreen.tsx';
import { PlusGiftPanel } from '@/screens/invites/PlusGiftPanel.tsx';
import { RedeemScreen } from '@/screens/invites/RedeemScreen.tsx';
import { PlusRow } from '@/screens/plus/PlusRow.tsx';
import { RevealStep } from '@/screens/setup/RevealStep.tsx';

import { profile } from './fixtures.ts';
import { allText, countPrimaryButtons, isDisabled, setReduceMotion } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  return {
    getSupabase: () => ({
      rpc,
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
    }),
  };
});
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));

const iv = copy.invites;
const rpc = getSupabase().rpc as unknown as jest.Mock;
const text = () => allText(screen.toJSON()).join(' | ');
const NOW = Date.parse('2026-12-16T18:00:00Z');
const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString();
const BANNED = /\b(left|remaining|budgets?|goals?|calories|kcal|weight|ate less)\b/i;

const snap = (over: Record<string, unknown> = {}) => ({
  code: 'K7Q2MX',
  friends: [],
  gifts: [],
  invited_at: null,
  can_redeem: false,
  now: iso(NOW),
  ...over,
});
const friendGift = (startsAt: number) => ({ id: 1, reason: 'friend', days: 30, granted_at: iso(startsAt), starts_at: iso(startsAt), ends_at: iso(startsAt + 30 * DAY) });
const reward = (id: number) => ({ id, reason: 'reward', days: 30, granted_at: iso(NOW - DAY), starts_at: null, ends_at: null });

/** The server: answers each invite call by name. */
function server(handlers: Record<string, (args: Record<string, unknown>) => { data?: unknown; error?: { message: string } }>) {
  rpc.mockImplementation(async (name: string, args: Record<string, unknown> = {}) => {
    const h = handlers[name];
    const out = h ? h(args) : { data: null };
    return { data: out.data ?? null, error: out.error ?? null };
  });
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  rpc.mockReset();
  jest.useFakeTimers({ now: new Date(NOW), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  await clearInvites('user-1', { erase: true });
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Invite friends (Stage 57)', () => {
  it('shows the golden ticket with your code, and shares it with one amber button', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    server({ invite_snapshot: () => ({ data: snap() }) });
    await render(<InviteScreen />);
    await flush();
    expect(text()).toContain(iv.title);
    expect(text()).toContain(iv.ticketFree);
    expect(['K', '7', 'Q', '2', 'M', 'X'].map((_, i) => screen.getByTestId(`invite-ticket-tile-${i}`, { includeHiddenElements: true }).props.children)).toEqual(['K', '7', 'Q', '2', 'M', 'X']);
    expect(screen.getByTestId('invite-ticket').props.accessibilityLabel).toBe(iv.ticketLabel('K7Q 2MX'));
    expect(screen.getByTestId('invite-friends-none')).toBeTruthy();
    expect(screen.getByTestId('invite-earned-count').props.children).toBe(iv.earnedCount(0, 6));
    expect(screen.getAllByTestId('invite-mini-empty')).toHaveLength(6);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
    expect(track).toHaveBeenCalledWith('invite_opened', { from: 'settings' });

    await fireEvent.press(screen.getByTestId('invite-share'));
    await flush();
    expect(share).toHaveBeenCalledWith({ message: iv.shareMessage('K7Q 2MX', 'https://plefwr-commits.github.io/Net-AI/invite/K7Q2MX') });
    expect(track).toHaveBeenCalledWith('invite_shared', { how: 'share' });
    await screen.unmount();
    share.mockRestore();
  });

  it('copies the code from the link or by tapping the tiles', async () => {
    server({ invite_snapshot: () => ({ data: snap() }) });
    await render(<InviteScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('invite-copy'));
    await flush();
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('K7Q2MX');
    expect(screen.getByTestId('invite-copied')).toBeTruthy();
    expect(track).toHaveBeenCalledWith('invite_shared', { how: 'copy' });
    await fireEvent.press(screen.getByTestId('invite-ticket-code'));
    await flush();
    expect(Clipboard.setStringAsync).toHaveBeenCalledTimes(2);
    await screen.unmount();
  });

  it('fills in each friend a day at a time, and counts months earned', async () => {
    server({
      invite_snapshot: () => ({
        data: snap({
          friends: [
            { joined_at: iso(NOW - 2 * DAY), days: 1, got_going_at: null },
            { joined_at: iso(NOW - 8 * DAY), days: 3, got_going_at: iso(NOW - 3 * DAY) },
          ],
          gifts: [reward(5)],
        }),
      }),
    });
    await render(<InviteScreen />);
    await flush();
    expect(screen.getAllByTestId('invite-friend-1-dot-done')).toHaveLength(1);
    expect(screen.getAllByTestId('invite-friend-1-dot-todo')).toHaveLength(2);
    expect(screen.getByTestId('invite-friend-1').props.accessibilityLabel).toBe(iv.friendLabel(1, 1, 3));
    expect(screen.getAllByTestId('invite-friend-2-dot-done')).toHaveLength(3);
    expect(screen.getByTestId('invite-friend-2-going').props.children).toBe(iv.friendGoing);
    expect(screen.getAllByTestId('invite-mini-earned')).toHaveLength(1);
    expect(screen.getByTestId('invite-earned-count').props.children).toBe(iv.earnedCount(1, 6));
    expect(text()).toContain(iv.friendName(2));
    expect(text()).not.toMatch(/Sam|protein|burger|salad/i);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
    await screen.unmount();
  });

  it('starts a month that was waiting', async () => {
    const started = snap({ gifts: [{ ...reward(5), starts_at: iso(NOW), ends_at: iso(NOW + 30 * DAY) }] });
    server({ invite_snapshot: () => ({ data: snap({ gifts: [reward(5)] }) }), start_plus_gift: () => ({ data: started }) });
    await render(<InviteScreen />);
    await flush();
    expect(screen.getByTestId('invite-waiting').props.children).toBe(iv.waiting(1));
    await fireEvent.press(screen.getByTestId('invite-start-gift'));
    await flush();
    expect(rpc).toHaveBeenCalledWith('start_plus_gift', { p_id: 5 });
    expect(track).toHaveBeenCalledWith('plus_gift_started', { reason: 'reward' });
    expect(screen.getByTestId('invite-running').props.children).toBe(iv.started(shortDate(NOW + 30 * DAY)));
    expect(giftedPlusUntil(NOW)).toBe(NOW + 30 * DAY);
    expect(plusOnNow(NOW)).toBe(true);
    await screen.unmount();
  });

  it('asks a guest to make an account first', async () => {
    sessionStore.set({ status: 'ready', userId: 'guest-1', isGuest: true });
    server({ invite_snapshot: () => ({ data: snap({ code: null, can_redeem: true }) }) });
    await render(<InviteScreen />);
    await flush();
    expect(screen.getByTestId('invite-guest')).toBeTruthy();
    expect(screen.getByTestId('invite-ticket-tile-0', { includeHiddenElements: true }).props.children).toBe('•');
    expect(screen.queryByTestId('invite-share')).toBeNull();
    expect(screen.queryByTestId('invite-copy')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('invite-sign-up'));
    expect(router.push).toHaveBeenCalledWith('/sign-in');
    await fireEvent.press(screen.getByTestId('invite-have-code'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/redeem', params: { from: 'invite' } });
    await screen.unmount();
  });

  it('says so when invites are out of reach, and tries again', async () => {
    server({ invite_snapshot: () => ({ error: { message: 'Failed to fetch' } }) });
    await render(<InviteScreen />);
    await flush();
    expect(screen.getByTestId('invite-offline')).toBeTruthy();
    server({ invite_snapshot: () => ({ data: snap() }) });
    await fireEvent.press(screen.getByTestId('invite-retry'));
    await flush();
    expect(screen.queryByTestId('invite-offline')).toBeNull();
    expect(screen.getByTestId('invite-share')).toBeTruthy();
    await screen.unmount();
  });
});

describe('a server without invites yet', () => {
  it('says they open soon, with nothing to retry, and Settings stops offering them', async () => {
    server({ invite_snapshot: () => ({ error: { message: 'Could not find the function', code: 'PGRST202' } }) });
    await render(<InviteScreen />);
    await flush();
    expect(allText(screen.toJSON()).join(' ')).toContain('Invites open soon.');
    expect(screen.queryByTestId('invite-retry')).toBeNull();
    expect(screen.queryByTestId('invite-share')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await screen.unmount();
    await render(<InviteRow />);
    expect(screen.queryByTestId('settings-invite')).toBeNull();
    await screen.unmount();
    await render(<PlusGiftPanel snapshot={null} nowMs={NOW} paid={false} busy={false} />);
    expect(screen.queryByTestId('plus-invite')).toBeNull();
    await screen.unmount();
  });
});

describe("Opening a friend's code (Stage 57)", () => {
  it('fills the ticket as the code is typed, then opens the month', async () => {
    const opened = snap({ code: 'ABC234', invited_at: iso(NOW), gifts: [friendGift(NOW)] });
    server({ invite_snapshot: () => ({ data: snap({ code: 'ABC234', can_redeem: true }) }), redeem_invite: () => ({ data: opened }) });
    await render(<RedeemScreen linkCode={null} />);
    await flush();
    expect(text()).toContain(iv.enterTitle);
    expect(isDisabled(screen.getByTestId('redeem-open'))).toBe(true);
    await fireEvent.changeText(screen.getByTestId('redeem-input'), 'k7q-2m');
    expect(screen.getByTestId('redeem-ticket-tile-4', { includeHiddenElements: true }).props.children).toBe('M');
    expect(screen.getByTestId('redeem-ticket-tile-5', { includeHiddenElements: true }).props.children).toBe('•');
    expect(isDisabled(screen.getByTestId('redeem-open'))).toBe(true);
    await fireEvent.changeText(screen.getByTestId('redeem-input'), 'k7q-2mx');
    expect(isDisabled(screen.getByTestId('redeem-open'))).toBe(false);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);

    await fireEvent.press(screen.getByTestId('redeem-open'));
    await flush();
    expect(rpc).toHaveBeenCalledWith('redeem_invite', { p_code: 'K7Q2MX' });
    expect(track).toHaveBeenCalledWith('invite_redeemed', { from: 'invite' });
    expect(screen.getByTestId('redeem-opened-title').props.children).toBe(iv.openedTitle);
    expect(screen.getByTestId('redeem-opened-body').props.children).toBe(iv.openedBody(shortDate(NOW + 30 * DAY)));
    expect(screen.getByTestId('redeem-plus-badge')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('redeem-go'));
    expect(router.back).toHaveBeenCalled();
    await screen.unmount();
  });

  it.each([
    ['invite_not_found', iv.errors.invite_not_found],
    ['own_code', iv.errors.own_code],
    ['already_redeemed', iv.errors.already_redeemed],
    ['not_allowed', iv.errors.not_allowed],
    ['Failed to fetch', iv.errors.offline],
  ])('says why a code did not work: %s', async (message, line) => {
    server({ invite_snapshot: () => ({ data: snap({ can_redeem: true }) }), redeem_invite: () => ({ error: { message } }) });
    (useLocalSearchParams as jest.Mock).mockReturnValue({ code: 'ABC234' });
    await render(<RedeemScreen linkCode="ABC234" />);
    await flush();
    expect(text()).toContain(iv.redeemTitle);
    await fireEvent.press(screen.getByTestId('redeem-open'));
    await flush();
    expect(text()).toContain(line);
    expect(screen.queryByTestId('redeem-opened-title')).toBeNull();
    expect(screen.getByTestId('redeem-open')).toBeTruthy();
    await screen.unmount();
  });

  it('keeps a code from a link before setup, and opens it at the end of setup', async () => {
    sessionStore.set({ status: 'none', userId: null, isGuest: false });
    await render(<RedeemScreen linkCode="abc234" />);
    await flush();
    expect(screen.getByTestId('redeem-setup-first')).toBeTruthy();
    expect(await pendingInvite()).toBe('ABC234');
    expect(rpc).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('redeem-get-started'));
    expect(router.replace).toHaveBeenCalledWith('/');
    await screen.unmount();

    // Setup done: "Start logging" opens the friend's ticket before anything else.
    sessionStore.set({ status: 'ready', userId: 'guest-1', isGuest: true });
    await cacheProfile(profile);
    await render(<RevealStep />);
    await fireEvent.press(screen.getByTestId('start-logging'));
    await flush();
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/invite/[code]', params: { code: 'ABC234', from: 'setup' } });
    await screen.unmount();
  });

  it('keeps a typed code too when there is no account yet', async () => {
    sessionStore.set({ status: 'none', userId: null, isGuest: false });
    await render(<RedeemScreen linkCode={null} />);
    await flush();
    await fireEvent.changeText(screen.getByTestId('redeem-input'), 'ABC234');
    await fireEvent.press(screen.getByTestId('redeem-open'));
    await flush();
    expect(screen.getByTestId('redeem-setup-first')).toBeTruthy();
    expect(await pendingInvite()).toBe('ABC234');
    await screen.unmount();
  });

  it('says thanks when a month was already opened, and clears a code waiting', async () => {
    await setPendingInvite('ABC234');
    server({ invite_snapshot: () => ({ data: snap({ invited_at: iso(NOW - DAY), gifts: [friendGift(NOW - DAY)] }) }) });
    await render(<RedeemScreen linkCode="ABC234" />);
    await flush();
    expect(screen.getByTestId('redeem-opened-title').props.children).toBe(iv.alreadyTitle);
    await flush();
    expect(await pendingInvite()).toBeNull();
    await screen.unmount();
  });

  it('says when an account is past its first 2 weeks', async () => {
    server({ invite_snapshot: () => ({ data: snap({ can_redeem: false }) }) });
    await render(<RedeemScreen linkCode="ABC234" />);
    await flush();
    expect(text()).toContain(iv.errors.too_late(14));
    expect(screen.queryByTestId('redeem-open')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await screen.unmount();
  });
});

describe('Invite friends elsewhere (Stage 57)', () => {
  it('has a golden row in Settings that counts months earned once loaded', async () => {
    await render(<InviteRow />);
    expect(screen.getByTestId('settings-invite-line').props.children).toBe(iv.settingsLine);
    await act(async () => {
      inviteStore.set({ userId: 'user-1', status: 'ready', snapshot: parseInviteSnapshot(snap({ gifts: [reward(1), reward(2)] })), busy: null });
    });
    expect(screen.getByTestId('settings-invite-line').props.children).toBe(iv.settingsEarned(2));
    await fireEvent.press(screen.getByTestId('settings-invite'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/invite', params: { from: 'settings' } });
    await screen.unmount();
  });

  it('shows Plus from a friend on the Plus screen and in Settings', async () => {
    const snapshot = parseInviteSnapshot(snap({ invited_at: iso(NOW - 5 * DAY), gifts: [friendGift(NOW - 5 * DAY)] }));
    inviteStore.set({ userId: 'user-1', status: 'ready', snapshot, busy: null });
    await render(<PlusGiftPanel snapshot={snapshot} nowMs={NOW} paid={false} busy={false} />);
    expect(text()).toContain(iv.plusGiftTitle);
    expect(screen.getByTestId('plus-gift-line').props.children).toBe(iv.plusGiftBody(shortDate(NOW + 25 * DAY)));
    await screen.unmount();

    await render(<PlusRow />);
    expect(screen.getByTestId('settings-plus-line').props.children).toBe(`${iv.plusGiftTitle}. ${iv.plusGiftBody(shortDate(NOW + 25 * DAY))}`);
    await screen.unmount();
  });

  it('keeps a month from a friend on the phone, so it still counts after a restart', async () => {
    server({ invite_snapshot: () => ({ data: snap({ invited_at: iso(NOW - 5 * DAY), gifts: [friendGift(NOW - 5 * DAY)] }) }) });
    await loadInvites(true);
    expect(giftedPlusUntil(NOW)).toBe(NOW + 25 * DAY);
    await flush();
    // The app restarts: nothing in memory, nothing fetched.
    await clearInvites('user-1', { erase: false });
    expect(giftedPlusUntil(NOW)).toBeNull();
    rpc.mockReset();
    await restoreInvites();
    expect(rpc).not.toHaveBeenCalled();
    expect(giftedPlusUntil(NOW)).toBe(NOW + 25 * DAY);
    expect(plusOnNow(NOW)).toBe(true);
    // Signing out erases it.
    await clearInvites('user-1', { erase: true });
    await restoreInvites();
    expect(giftedPlusUntil(NOW)).toBeNull();
  });

  it('links to Invite friends from the Plus screen when no month is given', async () => {
    await render(<PlusGiftPanel snapshot={null} nowMs={NOW} paid={false} busy={false} />);
    await fireEvent.press(screen.getByTestId('plus-invite'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/invite', params: { from: 'plus' } });
    await screen.unmount();
  });

  it('runs the ticket with full motion', async () => {
    await setReduceMotion(false);
    server({ invite_snapshot: () => ({ data: snap() }) });
    await render(<InviteScreen />);
    await flush();
    expect(screen.getByTestId('invite-ticket')).toBeTruthy();
    await screen.unmount();
    await setReduceMotion(true);
  });
});
