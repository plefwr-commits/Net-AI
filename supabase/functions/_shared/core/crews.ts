// Friend crews (Stage 30): up to 6 friends with a private code. Each phone
// shares its day in broad strokes (logged today, protein as a percent of its
// own target, streak, level, season tier, Power Ups and protein days this
// week), never calories, weight or meals. Crewmates send preset cheers, and
// the crew takes on one challenge together each week: protein days.

import { addDays, weekStart } from './days.ts';
import type { DayTotals, LocalDate } from './types.ts';
import type { WorkoutDay } from './workouts.ts';

export const CREW_MAX = 6;
export const CREW_NAME_MAX = 24;
export const CREW_DISPLAY_NAME_MAX = 20;
export const CREW_CODE_LENGTH = 6;
/** No 0/O or 1/I, so a code read out loud can't be misheard. */
export const CREW_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CHEER_KINDS = ['high_five', 'fire', 'flex'] as const;
export type CheerKind = (typeof CHEER_KINDS)[number];
/** Protein days each member brings to the crew's weekly challenge. */
export const CREW_DAYS_EACH = 4;
export const CREW_COLORS = 6;

export interface CrewStatus {
  date: LocalDate | null;
  week: LocalDate | null;
  logged: boolean;
  proteinHit: boolean;
  /** 0..100, of the member's own target. */
  proteinPct: number;
  streak: number;
  level: number;
  seasonTier: number;
  powerUpsWeek: number;
  proteinDaysWeek: number;
}

export interface CrewMember {
  userId: string;
  displayName: string;
  color: number;
  joinedAt: string;
  status: CrewStatus | null;
}

export interface CrewCheer {
  fromUser: string;
  toUser: string;
  kind: CheerKind;
  day: LocalDate;
  createdAt: string;
}

export interface CrewSnapshot {
  crew: { id: string; name: string; code: string };
  me: string;
  members: CrewMember[];
  cheers: CrewCheer[];
}

/** Upper case, letters and digits from the code alphabet only, at most 6. */
export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .split('')
    .filter((ch) => CREW_CODE_ALPHABET.includes(ch))
    .join('')
    .slice(0, CREW_CODE_LENGTH);
}

export function isCrewCode(code: string): boolean {
  return code.length === CREW_CODE_LENGTH && normalizeCode(code) === code;
}

export function cleanCrewText(raw: string, max: number): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, max);
}

const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const date = (v: unknown): LocalDate | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

function parseStatus(raw: unknown): CrewStatus | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  return {
    date: date(s.date),
    week: date(s.week),
    logged: s.logged === true,
    proteinHit: s.protein_hit === true,
    proteinPct: Math.min(Math.max(Math.round(num(s.protein_pct)), 0), 100),
    streak: Math.max(Math.round(num(s.streak)), 0),
    level: Math.max(Math.round(num(s.level, 1)), 1),
    seasonTier: Math.min(Math.max(Math.round(num(s.season_tier)), 0), 12),
    powerUpsWeek: Math.max(Math.round(num(s.power_ups_week)), 0),
    proteinDaysWeek: Math.min(Math.max(Math.round(num(s.protein_days_week)), 0), 7),
  };
}

/** The server's crew view, checked field by field; null when not in a crew. */
export function parseCrewSnapshot(raw: unknown): CrewSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const crew = r.crew as Record<string, unknown> | null;
  const me = str(r.me);
  if (!crew || !me || !str(crew.id) || !str(crew.code)) return null;
  const members = (Array.isArray(r.members) ? r.members : [])
    .map((m): CrewMember | null => {
      const x = m as Record<string, unknown>;
      const userId = str(x?.user_id);
      if (!userId) return null;
      return {
        userId,
        displayName: str(x.display_name) ?? '',
        color: Math.min(Math.max(Math.round(num(x.color)), 0), CREW_COLORS - 1),
        joinedAt: str(x.joined_at) ?? '',
        status: parseStatus(x.status),
      };
    })
    .filter((m): m is CrewMember => m !== null);
  const cheers = (Array.isArray(r.cheers) ? r.cheers : [])
    .map((c): CrewCheer | null => {
      const x = c as Record<string, unknown>;
      const kind = str(x?.kind);
      const fromUser = str(x?.from_user);
      const toUser = str(x?.to_user);
      const day = date(x?.day);
      if (!kind || !(CHEER_KINDS as readonly string[]).includes(kind) || !fromUser || !toUser || !day) return null;
      return { fromUser, toUser, kind: kind as CheerKind, day, createdAt: str(x.created_at) ?? '' };
    })
    .filter((c): c is CrewCheer => c !== null);
  return { crew: { id: str(crew.id)!, name: str(crew.name) ?? '', code: str(crew.code)! }, me, members, cheers };
}

/** What this phone shares about its day. */
export function crewStatusFor(input: {
  today: LocalDate;
  days: readonly Pick<DayTotals, 'date' | 'mealCount' | 'proteinG'>[];
  workoutDays: readonly Pick<WorkoutDay, 'date' | 'count'>[];
  proteinTargetG: number;
  streak: number;
  level: number;
  seasonTier: number;
}): CrewStatus {
  const week = weekStart(input.today);
  const inWeek = (d: LocalDate) => d >= week && d <= input.today;
  const day = input.days.find((d) => d.date === input.today);
  const target = input.proteinTargetG;
  const hit = (d: Pick<DayTotals, 'mealCount' | 'proteinG'>) => target > 0 && d.mealCount > 0 && d.proteinG >= target;
  return {
    date: input.today,
    week,
    logged: (day?.mealCount ?? 0) > 0,
    proteinHit: day ? hit(day) : false,
    proteinPct: day && target > 0 ? Math.min(Math.round((day.proteinG / target) * 100), 100) : 0,
    streak: input.streak,
    level: input.level,
    seasonTier: input.seasonTier,
    powerUpsWeek: input.workoutDays.filter((w) => inWeek(w.date)).reduce((n, w) => n + Math.max(w.count, 0), 0),
    proteinDaysWeek: input.days.filter((d) => inWeek(d.date) && hit(d)).length,
  };
}

/** The status as the server stores it. */
export function crewStatusRow(s: CrewStatus): Record<string, unknown> {
  return {
    date: s.date,
    week: s.week,
    logged: s.logged,
    protein_hit: s.proteinHit,
    protein_pct: s.proteinPct,
    streak: s.streak,
    level: s.level,
    season_tier: s.seasonTier,
    power_ups_week: s.powerUpsWeek,
    protein_days_week: s.proteinDaysWeek,
  };
}

/** A member's day as of today: a status from an earlier day shows nothing logged yet. */
export function memberToday(member: CrewMember, today: LocalDate): { logged: boolean; proteinHit: boolean; proteinPct: number; stale: boolean } {
  const s = member.status;
  if (!s || s.date !== today) return { logged: false, proteinHit: false, proteinPct: 0, stale: true };
  return { logged: s.logged, proteinHit: s.proteinHit, proteinPct: s.proteinPct, stale: false };
}

/** A member's streak, still alive if they logged yesterday or today. */
export function memberStreak(member: CrewMember, today: LocalDate): number {
  const s = member.status;
  if (!s || !s.date) return 0;
  return s.date === today || s.date === addDays(today, -1) ? s.streak : 0;
}

export interface CrewChallenge {
  weekStart: LocalDate;
  /** Protein days so far this week, all members together. */
  done: number;
  target: number;
  complete: boolean;
  /** Each member's protein days this week, in member order. */
  byMember: { userId: string; days: number }[];
}

export function crewChallenge(members: readonly CrewMember[], today: LocalDate): CrewChallenge {
  const week = weekStart(today);
  const byMember = members.map((m) => ({ userId: m.userId, days: m.status && m.status.week === week ? m.status.proteinDaysWeek : 0 }));
  const done = byMember.reduce((n, m) => n + m.days, 0);
  const target = Math.max(members.length, 1) * CREW_DAYS_EACH;
  return { weekStart: week, done, target, complete: done >= target, byMember };
}

/** Members in the crew who showed up (logged) today. */
export function showedUpToday(members: readonly CrewMember[], today: LocalDate): number {
  return members.filter((m) => memberToday(m, today).logged).length;
}

/** Cheers sent to me that I haven't seen (newest first). */
export function newCheersFor(snapshot: CrewSnapshot, seenAt: string | null): CrewCheer[] {
  return snapshot.cheers.filter((c) => c.toUser === snapshot.me && (seenAt === null || c.createdAt > seenAt));
}

/** Whether I already sent this cheer to this member on this day. */
export function cheerSent(snapshot: CrewSnapshot, to: string, kind: CheerKind, day: LocalDate): boolean {
  return snapshot.cheers.some((c) => c.fromUser === snapshot.me && c.toUser === to && c.kind === kind && c.day === day);
}
