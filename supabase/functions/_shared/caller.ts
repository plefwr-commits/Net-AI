// Who is calling an Edge Function, and their app day.

import { isValidTimeZone, type LocalDateTime, toAppDay } from './core/days.ts';

export interface Caller {
  userId: string;
  isGuest: boolean;
}

export interface CallerContext extends Caller {
  timeZone: string;
  /** The caller's app day and time (the day starts at 2am local). */
  now: LocalDateTime;
}

export function bearerToken(req: Request): string | null {
  const header = req.headers.get('Authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match ? match[1] : null;
}

export function callerContext(caller: Caller, requestedTimeZone: unknown, nowMs: number): CallerContext {
  const timeZone = typeof requestedTimeZone === 'string' && isValidTimeZone(requestedTimeZone) ? requestedTimeZone : 'UTC';
  return { ...caller, timeZone, now: toAppDay(nowMs, timeZone) };
}
