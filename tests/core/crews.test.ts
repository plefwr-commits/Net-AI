import {
  cheerSent,
  crewChallenge,
  type CrewMember,
  crewStatusFor,
  crewStatusRow,
  isCrewCode,
  memberStreak,
  memberToday,
  newCheersFor,
  normalizeCode,
  parseCrewSnapshot,
  showedUpToday,
} from '@core/crews.ts';

const member = (userId: string, status: Partial<CrewMember['status']> | null = null): CrewMember => ({
  userId,
  displayName: userId,
  color: 0,
  joinedAt: '2026-12-01T00:00:00Z',
  status: status
    ? { date: '2026-12-04', week: '2026-11-30', logged: true, proteinHit: false, proteinPct: 50, streak: 3, level: 2, seasonTier: 1, powerUpsWeek: 0, proteinDaysWeek: 0, ...status }
    : null,
});

describe('crews (Stage 30)', () => {
  it('reads codes the way people type them', () => {
    expect(normalizeCode(' ab-c 2o1x9q ')).toBe('ABC2X9');
    expect(isCrewCode('ABC2X9')).toBe(true);
    expect(isCrewCode('ABC2X')).toBe(false);
    expect(isCrewCode('ABCD10')).toBe(false);
  });

  it("shares this phone's day in broad strokes, never calories", () => {
    const status = crewStatusFor({
      today: '2026-12-04',
      days: [
        { date: '2026-11-29', mealCount: 3, proteinG: 150 }, // last week
        { date: '2026-12-01', mealCount: 3, proteinG: 120 },
        { date: '2026-12-02', mealCount: 2, proteinG: 80 },
        { date: '2026-12-04', mealCount: 2, proteinG: 56 },
      ],
      workoutDays: [
        { date: '2026-12-02', count: 2 },
        { date: '2026-11-28', count: 1 },
      ],
      proteinTargetG: 112,
      streak: 4,
      level: 3,
      seasonTier: 2,
    });
    expect(status).toEqual({ date: '2026-12-04', week: '2026-11-30', logged: true, proteinHit: false, proteinPct: 50, streak: 4, level: 3, seasonTier: 2, powerUpsWeek: 2, proteinDaysWeek: 1 });
    expect(Object.keys(crewStatusRow(status)).join(' ')).not.toMatch(/calor|weight|meal/);
  });

  it('parses the server view defensively', () => {
    const snap = parseCrewSnapshot({
      crew: { id: 'c1', name: 'Squad', code: 'ABC234' },
      me: 'u1',
      members: [
        { user_id: 'u1', display_name: 'Sam', color: 9, joined_at: 'x', status: { date: '2026-12-04', protein_pct: 300, streak: 2, logged: true } },
        { user_id: 'u2', display_name: 'Alex', color: 1, status: null },
        { nope: true },
      ],
      cheers: [
        { from_user: 'u2', to_user: 'u1', kind: 'fire', day: '2026-12-04', created_at: '2026-12-04T10:00:00Z' },
        { from_user: 'u2', to_user: 'u1', kind: 'hug', day: '2026-12-04' },
      ],
    })!;
    expect(snap.members.map((m) => [m.displayName, m.color])).toEqual([
      ['Sam', 5],
      ['Alex', 1],
    ]);
    expect(snap.members[0].status!.proteinPct).toBe(100);
    expect(snap.cheers).toHaveLength(1);
    expect(parseCrewSnapshot(null)).toBeNull();
    expect(newCheersFor(snap, null)).toHaveLength(1);
    expect(newCheersFor(snap, '2026-12-04T10:00:00Z')).toHaveLength(0);
    expect(cheerSent({ ...snap, me: 'u2' }, 'u1', 'fire', '2026-12-04')).toBe(true);
    expect(cheerSent(snap, 'u2', 'fire', '2026-12-04')).toBe(false);
  });

  it("reads members' days as of today, and the crew's challenge for this week", () => {
    const members = [
      member('a', { proteinDaysWeek: 3 }),
      member('b', { date: '2026-12-03', proteinDaysWeek: 2, streak: 7 }),
      member('c', { date: '2026-11-27', week: '2026-11-23', proteinDaysWeek: 5, streak: 9 }),
      member('d'),
    ];
    expect(memberToday(members[0], '2026-12-04')).toEqual({ logged: true, proteinHit: false, proteinPct: 50, stale: false });
    expect(memberToday(members[1], '2026-12-04').stale).toBe(true);
    expect(memberStreak(members[1], '2026-12-04')).toBe(7);
    expect(memberStreak(members[2], '2026-12-04')).toBe(0);
    expect(showedUpToday(members, '2026-12-04')).toBe(1);
    const challenge = crewChallenge(members, '2026-12-04');
    expect(challenge).toEqual(expect.objectContaining({ weekStart: '2026-11-30', done: 5, target: 16, complete: false }));
    expect(crewChallenge([member('a', { proteinDaysWeek: 4 })], '2026-12-04').complete).toBe(true);
  });
});
