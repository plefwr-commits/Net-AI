// Better help 4: the page for her doctor, in words. Built once, then drawn on
// the screen (screens/visit/VisitPaper) and printed (visitHtml), so what she
// sees is what she hands over. It can be in English while the app is in Spanish.

import { daysBetween } from '@core/days.ts';
import type { LocalDate } from '@core/types.ts';
import { partsWithData, pickedQuestions, type VisitFacts, type VisitPart, type VisitPrefs, type VisitRow } from '@core/visit.ts';

import { visitCopyEs } from '@/copy/es/visitCopy.ts';
import type { Language } from '@/copy/languageState.ts';
import type { Widen } from '@/copy/types.ts';
import { visitCopy } from '@/copy/visitCopy.ts';

type Words = Widen<typeof visitCopy>['page'];
const WORDS: Readonly<Record<Language, Words>> = { en: visitCopy.page, es: visitCopyEs.page };

export interface PageRow {
  key: string;
  label: string;
  value: string | null;
  notes: string[];
}

export interface PageSection {
  key: 'main' | 'questions' | 'stage' | 'periods' | 'felt' | 'care';
  title: string;
  line: string | null;
  /** One of these three has something in it. */
  text: string | null;
  list: string[];
  rows: PageRow[];
}

export interface VisitPage {
  language: Language;
  title: string;
  name: string | null;
  made: string;
  sections: PageSection[];
  foot: string;
}

const WEEKS_UNTIL_MONTHS = 12;
const DAYS_A_MONTH = 30.4;
const YEAR_AFTER_DAYS = 300;
const NBSP = '\u00a0';

export function buildVisitPage(input: { facts: VisitFacts; prefs: VisitPrefs; name: string; madeOn: LocalDate; language: Language }): VisitPage {
  const { facts, prefs, madeOn, language } = input;
  const w = WORDS[language];
  const has = partsWithData(facts, input.name);
  const on = (part: VisitPart) => has.includes(part) && !prefs.out.includes(part);
  // A date never breaks over two lines, and says its year only when it could be mistaken for another one.
  const date = (d: LocalDate, withYear = false) => {
    const [y, m, day] = d.split('-').map(Number);
    return w.date(m, day, withYear || Math.abs(daysBetween(d, madeOn)) > YEAR_AFTER_DAYS ? y : 0).replace(/ /g, NBSP);
  };
  const row = (key: string, label: string, value: string | null = null, ...notes: string[]): PageRow => ({ key, label, value, notes });
  const section = (key: PageSection['key'], title: string, rest: Partial<PageSection>): PageSection[] => {
    const made = { key, title, line: null, text: null, list: [], rows: [], ...rest };
    return made.text || made.list.length > 0 || made.rows.length > 0 ? [made] : [];
  };

  const stage = on('stage') ? facts.stage : null;
  const stageRows =
    stage?.kind === 'expecting'
      ? [row('expecting', stage.week ? w.pregnantWeeks(stage.week) : w.pregnant, null, ...(stage.due ? [] : [w.noDue])), ...(stage.due ? [row('due', w.due, date(stage.due))] : [])]
      : stage?.kind === 'born'
        ? [
            row('born', w.born(date(stage.on)), stage.days < WEEKS_UNTIL_MONTHS * 7 ? w.weeksAgo(Math.floor(stage.days / 7)) : w.monthsAgo(Math.floor(stage.days / DAYS_A_MONTH))),
            ...(stage.feeding ? [row('feeding', w.feeding)] : []),
          ]
        : stage
          ? [row('either', w.either)]
          : [];

  const p = on('periods') ? facts.periods : null;
  const periodRows = p
    ? [
        row('last', w.last, date(p.last), w.daysAgo(p.daysAgo)),
        ...(p.before.length > 0 ? [row('before', w.before, p.before.map((d) => date(d)).join(', '))] : []),
        ...(p.apart ? [row('apart', w.apart, p.apart.least === p.apart.most ? w.days(p.apart.least) : w.range(p.apart.least, p.apart.most))] : []),
        ...(p.length !== null ? [row('length', w.length, w.days(p.length))] : []),
      ]
    : [];

  const triggers = on('triggers') ? facts.triggers.map((t) => w.triggers[t]) : [];
  const goes = triggers.length === 0 ? null : w.goes(triggers.length === 1 ? triggers[0] : w.and(triggers.slice(0, -1).join(', '), triggers[triggers.length - 1]));
  const hot = facts.changes.find((r) => r.key === 'flashes' || r.key === 'sweats')?.key;
  const felt = (r: VisitRow): PageRow =>
    row(
      r.key,
      w.rows[r.key],
      r.of === null ? w.days(r.days) : w.of(r.days, r.of),
      ...(r.timing ? [w.timing[r.timing]] : []),
      ...(r.most !== null && r.most > 1 ? [w.most(r.most)] : []),
      ...(goes && r.key === hot ? [goes] : []),
    );
  const feltRows = [...(on('signs') ? facts.signs : []), ...(on('changes') ? facts.changes : []), ...(on('days') ? facts.days : [])].map(felt);

  return {
    language,
    title: w.title,
    name: on('name') ? input.name.trim() : null,
    made: w.made(date(madeOn, true)),
    sections: [
      ...section('main', w.main, { text: prefs.main.trim() || null }),
      ...section('questions', w.questions, { list: [...prefs.own, ...pickedQuestions(facts, prefs).map((q) => w.ask[q])] }),
      ...section('stage', w.stage, { rows: stageRows }),
      ...section('periods', w.periods, { rows: periodRows }),
      ...section('felt', w.felt, { rows: feltRows, line: w.since(date(facts.from), date(facts.to)) }),
      ...section('care', w.care, { text: prefs.care.trim() || null }),
    ],
    foot: w.foot,
  };
}
