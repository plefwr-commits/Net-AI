// Better help 4: her page right now, for the screen that makes it and the one
// that shows it. Both read it from here, so they never disagree.

import { type VisitFacts, visitFacts, type VisitPrefs } from '@core/visit.ts';

import { currentLanguage, type Language } from '@/copy/languageState.ts';
import { type FoodsToday, useFoodsNow } from '@/feelGood/useFoodsNow.ts';

import { buildVisitPage, type VisitPage } from './visitPage.ts';
import { useVisitPrefs, visitApplies } from './visitPrefs.ts';

export interface VisitNow {
  foods: FoodsToday;
  /** Still reading her days or her page. */
  waiting: boolean;
  applies: boolean;
  facts: VisitFacts;
  prefs: VisitPrefs;
  language: Language;
  page: VisitPage;
}

/** Null without a profile. */
export function useVisitPage(): VisitNow | null {
  const foods = useFoodsNow();
  const { loaded, ...prefs } = useVisitPrefs();
  if (!foods) return null;
  const { profile, today, cycle, change, baby, babyPlan, data } = foods;
  const facts = visitFacts({
    today,
    cycle,
    gentle: profile.pregnantOrBreastfeeding === true,
    plan: babyPlan,
    baby: baby.now,
    babyDays: baby.days,
    changes: change ? { days: change.days, goes: (change.learned.comparisons ?? []).filter((c) => c.verdict === 'goes').map((c) => c.trigger) } : null,
    feels: data.days,
  });
  // Another language than the app's is only offered in Spanish, for a doctor who reads English.
  const language = currentLanguage() === 'es' ? (prefs.language ?? 'es') : 'en';
  return {
    foods,
    waiting: foods.waiting || !loaded,
    applies: visitApplies(profile.sex, data.on, cycle.on),
    facts,
    prefs,
    language,
    page: buildVisitPage({ facts, prefs, name: profile.displayName ?? '', madeOn: today, language }),
  };
}
