import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Share } from 'react-native';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { clearCrewState, crewCheerStore, crewStore, pushCrewStatus, refreshCrew } from '@/crews/crews.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { CrewHomeCard, CrewScreen } from '@/screens/crew/CrewScreen.tsx';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  return { getSupabase: () => ({ rpc }) };
});
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const rpc = getSupabase().rpc as unknown as jest.Mock;
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?|calories|kcal|weight)\b/i;
const TODAY = '2026-12-04';

const status = (over: Record<string, unknown> = {}) => ({
  date: TODAY, week: '2026-11-30', logged: true, protein_hit: false, protein_pct: 60, streak: 5, level: 4, season_tier: 3, power_ups_week: 2, protein_days_week: 3, ...over,
});
const view = (cheers: unknown[] = []) => ({
  crew: { id: 'c1', name: 'Protein Squad', code: 'ABC234' },
  me: 'user-1',
  members: [
    { user_id: 'user-1', display_name: 'Sam', color: 0, joined_at: '2026-12-01T00:00:00Z', status: status({ protein_days_week: 2 }) },
    { user_id: 'user-2', display_name: 'Alex', color: 1, joined_at: '2026-12-02T00:00:00Z', status: status({ protein_hit: true, protein_pct: 100, protein_days_week: 4 }) },
    { user_id: 'user-3', display_name: 'Kim', color: 2, joined_at: '2026-12-03T00:00:00Z', status: status({ date: '2026-12-02', streak: 9 }) },
  ],
  cheers,
});

/** The server: answers each crew call by name. */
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
  // Friday 2026-12-04, noon in Chicago.
  jest.useFakeTimers({ now: new Date('2026-12-04T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await cacheProfile({ ...profile, displayName: 'Sam' });
  await clearCrewState(null, { erase: false });
    // My day: one meal with 67g of protein (60% of 112g).
  homeDataStore.set({
    server: {
      ...emptyServerSnapshot('2026-12-04T17:00:00.000Z'),
      recentFrom: '2026-11-01T00:00:00.000Z',
      recentMeals: [meal({ proteinGPerServing: 67, proteinGAtLog: 67, loggedAt: '2026-12-04T17:30:00.000Z' })],
    },
    status: 'ready',
    loads: 1,
  });
  await setReduceMotion(true);
});

afterEach(async () => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  await setReduceMotion(false);
});

describe('Friend crews (Stage 30)', () => {
  it('invites you to start a crew, says what it shares, and starts one', async () => {
    server({ crew_snapshot: () => ({ data: null }), create_crew: () => ({ data: view() }) });
    await render(<CrewScreen />);
    await flush();
    expect(text()).toContain('Better together');
    expect(text()).toContain('Never calories, weight or what you ate.');
    expect(screen.getByTestId('crew-me').props.value).toBe('Sam');
    expect(screen.getByTestId('crew-go').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.changeText(screen.getByTestId('crew-name'), '  Protein   Squad ');
    await fireEvent.press(screen.getByTestId('crew-go'));
    await flush();
    expect(rpc).toHaveBeenCalledWith('create_crew', { p_name: 'Protein Squad', p_display_name: 'Sam' });
    expect(track).toHaveBeenCalledWith('crew_created');
    expect(screen.getByTestId('crew-name-title').props.children).toBe('Protein Squad');
    expect(screen.getByTestId('crew-code-box').props.accessibilityLabel).toBe('Invite code: A B C 2 3 4');
    expect(await AsyncStorage.getItem('net-ai/crew/v1/user-1')).toContain('"inCrew":true');
  });

  it('joins with a code typed any which way, and says when a code is wrong', async () => {
    let attempts = 0;
    server({
      crew_snapshot: () => ({ data: null }),
      join_crew: () => (++attempts === 1 ? { error: { message: 'crew_not_found' } } : { data: view() }),
    });
    await render(<CrewScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('crew-mode-join'));
    await fireEvent.changeText(screen.getByTestId('crew-code'), 'abc-23o4');
    expect(screen.getByTestId('crew-code').props.value).toBe('ABC234');
    await fireEvent.press(screen.getByTestId('crew-go'));
    await flush();
    expect(screen.getByTestId('crew-error-line').props.children).toBe('No crew with that code. Check the letters and try again.');
    await fireEvent.press(screen.getByTestId('crew-go'));
    await flush();
    expect(rpc).toHaveBeenCalledWith('join_crew', { p_code: 'ABC234', p_display_name: 'Sam' });
    expect(track).toHaveBeenCalledWith('crew_joined', { members: 3 });
    expect(screen.getByTestId('crew-hero')).toBeTruthy();
  });

  it("shows the crew's day and challenge, and sends cheers", async () => {
    server({
      crew_snapshot: () => ({ data: view([{ from_user: 'user-2', to_user: 'user-1', kind: 'fire', day: TODAY, created_at: '2026-12-04T15:00:00Z' }]) }),
      send_cheer: () => ({ data: true }),
    });
    jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await render(<CrewScreen />);
    await flush();
    expect(screen.getByTestId('crew-showed-up').props.children).toBe('3 of 6 friends. 2 of 3 showed up today');
    expect(screen.getByTestId('crew-challenge-line').props.children).toBe('7 of 12 protein days'); // mine now 0, Alex 4, Kim 3
    expect(screen.getByTestId('crew-day-user-2').props.children).toBe('Protein hit');
    expect(screen.getByTestId('crew-day-user-1').props.children).toBe('Showed up today, 60% protein');
    expect(screen.getByTestId('crew-day-user-3').props.children).toBe('Not yet today');
    expect(text()).toContain("Alex says you're on fire");
    expect(text()).not.toContain('9 day streak'); // Kim last logged 2 days ago: streak hidden
    expect(screen.queryByTestId('cheer-user-1-fire')).toBeNull(); // no cheering yourself
    await fireEvent.press(screen.getByTestId('cheer-user-2-high_five'));
    await flush();
    expect(rpc).toHaveBeenCalledWith('send_cheer', { p_to: 'user-2', p_kind: 'high_five', p_day: TODAY });
    expect(screen.getByTestId('cheer-user-2-high_five').props.accessibilityLabel).toBe('High five sent to Alex');
    expect(track).toHaveBeenCalledWith('crew_cheer_sent', { kind: 'high_five' });
    await fireEvent.press(screen.getByTestId('crew-invite'));
    expect(Share.share).toHaveBeenCalledWith({ message: expect.stringContaining('ABC234') });
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('takes two taps to leave', async () => {
    server({ crew_snapshot: () => ({ data: view() }), leave_crew: () => ({ data: null }) });
    await render(<CrewScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('crew-leave'));
    expect(rpc).not.toHaveBeenCalledWith('leave_crew');
    expect(text()).toContain('Tap again to leave the crew');
    await fireEvent.press(screen.getByTestId('crew-leave'));
    await flush();
    expect(rpc).toHaveBeenCalledWith('leave_crew');
    expect(track).toHaveBeenCalledWith('crew_left');
    expect(text()).toContain('Better together');
  });

  it('celebrates new cheers on Home once, never on the first look', async () => {
    const fire = { from_user: 'user-2', to_user: 'user-1', kind: 'fire', day: TODAY, created_at: '2026-12-04T15:00:00Z' };
    const flex = { from_user: 'user-3', to_user: 'user-1', kind: 'flex', day: TODAY, created_at: '2026-12-04T16:00:00Z' };
    let cheers: unknown[] = [fire];
    server({ crew_snapshot: () => ({ data: view(cheers) }) });
    await act(async () => refreshCrew());
    expect(crewCheerStore.get()).toEqual([]);
    cheers = [flex, fire];
    await act(async () => refreshCrew());
    expect(crewCheerStore.get().map((c) => c.kind)).toEqual(['flex']);
    crewCheerStore.set([]);
    await act(async () => refreshCrew());
    expect(crewCheerStore.get()).toEqual([]);
  });

  it("shares this phone's day only when it changes", async () => {
    server({ crew_snapshot: () => ({ data: view() }), push_crew_status: () => ({ data: null }) });
    await act(async () => refreshCrew());
    const day = { date: TODAY, week: '2026-11-30', logged: true, proteinHit: false, proteinPct: 40, streak: 2, level: 3, seasonTier: 1, powerUpsWeek: 0, proteinDaysWeek: 1 };
    await pushCrewStatus(day);
    await pushCrewStatus(day);
    expect(rpc.mock.calls.filter((c) => c[0] === 'push_crew_status')).toHaveLength(1);
    expect(rpc).toHaveBeenCalledWith('push_crew_status', { p_status: expect.objectContaining({ protein_pct: 40, protein_days_week: 1 }) });
    expect(JSON.stringify(rpc.mock.calls)).not.toMatch(/calor|weight/);
    expect(crewStore.get().snapshot!.members[0].status!.proteinPct).toBe(40);
  });

  it("Home's card: the crew today, or an invitation", async () => {
    server({ crew_snapshot: () => ({ data: view() }) });
    await act(async () => refreshCrew());
    await render(<CrewHomeCard snapshot={crewStore.get().snapshot} today={TODAY} />);
    expect(text()).toContain('2 of 3 showed up today');
    expect(text()).toContain('9 of 12 protein days');
    await render(<CrewHomeCard snapshot={null} today={TODAY} />);
    expect(text()).toContain('Start a crew');
  });
});
