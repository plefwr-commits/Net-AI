// Stage 57: invite friends. Reading the server's answer and working out the
// months given: which one is running, how long Plus stays on, which wait.

import {
  friendsGoing,
  giftedUntil,
  INVITE_MAX_REWARDS,
  inviteLink,
  isInviteCode,
  newRewards,
  normalizeInviteCode,
  parseInviteSnapshot,
  type PlusGift,
  redeemErrorOf,
  rewardsEarned,
  runningGift,
  spacedCode,
  waitingGifts,
} from '@core/invites.ts';

const DAY = 86_400_000;
const NOW = Date.parse('2026-12-16T15:00:00Z');
const iso = (ms: number) => new Date(ms).toISOString();

function gift(id: number, reason: 'friend' | 'reward', startsAtMs: number | null, days = 30): PlusGift {
  return {
    id,
    reason,
    days,
    grantedAt: iso(NOW - 40 * DAY),
    startsAtMs,
    endsAtMs: startsAtMs === null ? null : startsAtMs + days * DAY,
  };
}

describe('invite codes', () => {
  it('cleans up what people type or paste', () => {
    expect(normalizeInviteCode(' k7q-2mx ')).toBe('K7Q2MX');
    expect(normalizeInviteCode('k7q 2mx extra')).toBe('K7Q2MX');
    expect(isInviteCode('K7Q2MX')).toBe(true);
    expect(isInviteCode('K7Q2M')).toBe(false);
    // 0, O, 1 and I are not in the alphabet.
    expect(isInviteCode('K7Q2M0')).toBe(false);
    expect(isInviteCode('k7q2mx')).toBe(false);
  });

  it('spaces a code so it reads out easily', () => {
    expect(spacedCode('K7Q2MX')).toBe('K7Q 2MX');
    expect(spacedCode('K7Q')).toBe('K7Q');
  });

  it('builds the link with or without a slash at the end', () => {
    expect(inviteLink('https://example.com/invite/', 'K7Q2MX')).toBe('https://example.com/invite/K7Q2MX');
    expect(inviteLink('https://example.com/invite', 'K7Q2MX')).toBe('https://example.com/invite/K7Q2MX');
  });

  it('reads the server refusals, and anything else is a connection problem', () => {
    expect(redeemErrorOf('invite_not_found')).toBe('invite_not_found');
    expect(redeemErrorOf('P0001: own_code')).toBe('own_code');
    expect(redeemErrorOf('already_redeemed')).toBe('already_redeemed');
    expect(redeemErrorOf('not_allowed')).toBe('not_allowed');
    expect(redeemErrorOf('too_late')).toBe('too_late');
    expect(redeemErrorOf('Failed to fetch')).toBe('offline');
    expect(redeemErrorOf(undefined)).toBe('offline');
  });
});

describe('parseInviteSnapshot', () => {
  it('reads the server answer', () => {
    const s = parseInviteSnapshot({
      code: 'K7Q2MX',
      friends: [
        { joined_at: iso(NOW - 5 * DAY), days: 2, got_going_at: null },
        { joined_at: iso(NOW - 9 * DAY), days: 1, got_going_at: iso(NOW - 2 * DAY) },
        { days: 3 },
        'nope',
      ],
      gifts: [
        { id: 4, reason: 'reward', days: 30, granted_at: iso(NOW - DAY), starts_at: null, ends_at: null },
        { id: '7', reason: 'friend', days: 30, granted_at: iso(NOW - 3 * DAY), starts_at: iso(NOW - 3 * DAY), ends_at: iso(NOW + 27 * DAY) },
        { id: 8, reason: 'other', granted_at: iso(NOW) },
      ],
      invited_at: iso(NOW - 3 * DAY),
      can_redeem: false,
    });
    expect(s).not.toBeNull();
    expect(s?.code).toBe('K7Q2MX');
    expect(s?.friends).toHaveLength(2);
    expect(s?.friends[0]?.days).toBe(2);
    // A friend who got going shows all 3 days whatever the count says.
    expect(s?.friends[1]?.days).toBe(3);
    expect(s?.gifts.map((g) => g.id)).toEqual([4, 7]);
    expect(s?.gifts[0]?.startsAtMs).toBeNull();
    expect(s?.gifts[1]?.endsAtMs).toBe(NOW + 27 * DAY);
    expect(s?.invitedAt).not.toBeNull();
    expect(s?.canRedeem).toBe(false);
  });

  it('keeps a guest with no code, and turns away anything that is not an answer', () => {
    expect(parseInviteSnapshot({ code: null, friends: [], gifts: [], can_redeem: true })).toEqual({
      code: null,
      friends: [],
      gifts: [],
      invitedAt: null,
      canRedeem: true,
    });
    expect(parseInviteSnapshot({ code: 'bad' })?.code).toBeNull();
    expect(parseInviteSnapshot(null)).toBeNull();
    expect(parseInviteSnapshot('x')).toBeNull();
  });

  it('treats a month with a broken end as one that waits', () => {
    const s = parseInviteSnapshot({
      gifts: [{ id: 1, reason: 'reward', granted_at: iso(NOW), starts_at: iso(NOW), ends_at: 'soon' }],
    });
    expect(s?.gifts[0]?.startsAtMs).toBeNull();
    expect(s?.gifts[0]?.days).toBe(30);
  });
});

describe('months given', () => {
  it('finds the month running now', () => {
    const gifts = [gift(1, 'friend', NOW - 40 * DAY), gift(2, 'reward', NOW - 5 * DAY), gift(3, 'reward', null)];
    expect(runningGift(gifts, NOW)?.id).toBe(2);
    expect(runningGift([gift(1, 'friend', NOW - 40 * DAY)], NOW)).toBeNull();
  });

  it('adds up months started one after another', () => {
    const first = gift(1, 'friend', NOW - 10 * DAY);
    const second = gift(2, 'reward', (first.endsAtMs ?? 0));
    expect(giftedUntil([second, first], NOW)).toBe(NOW + 50 * DAY);
    // A month waiting to start adds nothing yet.
    expect(giftedUntil([first, gift(3, 'reward', null)], NOW)).toBe(NOW + 20 * DAY);
    expect(giftedUntil([gift(3, 'reward', null)], NOW)).toBeNull();
    // A month that starts later, with a gap, doesn't keep Plus on now.
    expect(giftedUntil([gift(4, 'reward', NOW + 2 * DAY)], NOW)).toBeNull();
  });

  it('lists the months that wait, oldest first', () => {
    const s = parseInviteSnapshot({ code: 'K7Q2MX' });
    if (!s) throw new Error('no snapshot');
    const full = { ...s, gifts: [gift(9, 'reward', null), gift(2, 'friend', NOW - DAY), gift(5, 'reward', null)] };
    expect(waitingGifts(full).map((g) => g.id)).toEqual([5, 9]);
    expect(rewardsEarned(full)).toBe(2);
    expect(newRewards(full, [5]).map((g) => g.id)).toEqual([9]);
  });

  it('counts at most 6 months earned, and the friends who got going', () => {
    const s = parseInviteSnapshot({
      code: 'K7Q2MX',
      friends: [
        { joined_at: iso(NOW), days: 3, got_going_at: iso(NOW) },
        { joined_at: iso(NOW), days: 1, got_going_at: null },
      ],
    });
    if (!s) throw new Error('no snapshot');
    const many = { ...s, gifts: Array.from({ length: 8 }, (_, i) => gift(i + 1, 'reward', null)) };
    expect(rewardsEarned(many)).toBe(INVITE_MAX_REWARDS);
    expect(friendsGoing(s)).toBe(1);
  });
});
