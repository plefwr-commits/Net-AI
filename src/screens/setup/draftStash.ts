// In a browser, a phone often throws the page away while you look at another app
// and loads it again when you come back. This keeps the Setup answers through
// that, in the tab's own memory: gone when the tab closes, never on the server,
// and wiped once Setup is done. A phone app has no such memory and needs none.
//
// Nothing of anyone under 18 is ever written: a birthday that says so wipes it.

import { checkAge } from '@core/eligibility.ts';

import { appNow } from '@/lib/time.ts';

import { type AboutCard, birthDateOf, emptyDraft, type SetupDraft } from './setupFlow.ts';

const KEY = 'net-ai/setup-draft/v1';

/** Which question they were on. */
let onCard: AboutCard | null = null;

function tabMemory(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    // A browser that blocks it: Setup works as it always did, without a second chance.
    return null;
  }
}

/** Only what Setup knows, and only in the shape it knows it. */
function asDraft(raw: unknown): SetupDraft | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const kept: Record<string, unknown> = { ...emptyDraft };
  for (const [field, empty] of Object.entries(emptyDraft)) {
    const value = (raw as Record<string, unknown>)[field];
    const fits = Array.isArray(empty) ? Array.isArray(value) : empty === null ? value === null || typeof value === 'string' : typeof value === typeof empty;
    if (fits) kept[field] = value;
  }
  return kept as unknown as SetupDraft;
}

export function readStash(): SetupDraft | null {
  try {
    const text = tabMemory()?.getItem(KEY);
    if (!text) return null;
    const saved = JSON.parse(text) as { draft?: unknown; card?: unknown };
    onCard = typeof saved.card === 'string' ? (saved.card as AboutCard) : null;
    return asDraft(saved.draft);
  } catch {
    return null;
  }
}

export function forgetStash(): void {
  onCard = null;
  try {
    tabMemory()?.removeItem(KEY);
  } catch {
    // Nothing kept, nothing to forget.
  }
}

export function stashDraft(draft: SetupDraft): void {
  const birthDate = birthDateOf(draft);
  if (draft === emptyDraft || (birthDate !== null && !checkAge(birthDate, appNow().date).ok)) {
    const card = onCard;
    forgetStash();
    onCard = card;
    return;
  }
  try {
    tabMemory()?.setItem(KEY, JSON.stringify({ draft, card: onCard }));
  } catch {
    // Full or blocked: only the second chance is lost.
  }
}

export function stashCard(card: AboutCard, draft: SetupDraft): void {
  onCard = card;
  stashDraft(draft);
}

export function stashedCard(): AboutCard | null {
  return onCard;
}
