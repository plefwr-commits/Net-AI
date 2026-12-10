import { buildCareReport, type ReportInput, type ReportPart } from '@core/careReport.ts';
import type { MealRecord } from '@core/meals.ts';

import { findBannedAiPhrase } from '@core/aiText.ts';
import { barChart, escapeHtml, reportHtml } from '@/report/reportHtml.ts';
import { addQuestion, glanceTiles, partLine, suggestedQuestions, weekdayName } from '@/report/reportView.ts';
import { printLayout } from '@/theme/tokens.ts';

const TZ = 'UTC';
let n = 0;
function meal(date: string, time: string, extra: Partial<MealRecord> = {}): MealRecord {
  n += 1;
  return {
    id: `m${n}`,
    foodName: 'Lentil soup',
    portion: '1 bowl',
    servings: 1,
    caloriesPerServing: 420,
    proteinGPerServing: 30,
    proteinGAtLog: 30,
    isEstimate: true,
    source: 'photo',
    swapId: null,
    swapOption: null,
    countsAsSwap: false,
    loggedAt: `${date}T${time}:00.000Z`,
    timezone: TZ,
    plants: ['lentils', 'carrot'],
    fiberGPerServing: 9,
    ...extra,
  } as MealRecord;
}

function report(extra: Partial<ReportInput> = {}) {
  return buildCareReport({
    from: '2026-11-30',
    to: '2026-12-13',
    timeZone: TZ,
    meals: [meal('2026-11-30', '08:00'), meal('2026-11-30', '13:00', { foodName: '<b>Taco</b> & "chips"' }), meal('2026-12-02', '09:00')],
    workouts: [],
    sleep: [{ date: '2026-11-30', hours: 7.5, quality: 4 }],
    feel: [{ date: '2026-11-30', slot: 'morning', energy: 4, mood: 5, gut: 3, at: '2026-11-30T09:00:00.000Z' }],
    fullness: [],
    glp1: null,
    patterns: [],
    proteinTargetG: 90,
    fiberTargetG: 25,
    ...extra,
  });
}

const ALL: ReportPart[] = ['grams', 'plants', 'rhythm', 'foods', 'feel', 'sleep', 'moves', 'days'];

function html(parts: ReportPart[] = ALL, extra: { notes?: string; name?: string } = {}) {
  return reportHtml({
    report: report(),
    parts,
    audience: 'dietitian',
    name: extra.name ?? 'Sam',
    notes: extra.notes ?? '',
    madeOn: '2026-12-14',
    page: printLayout.letter,
  });
}

/** The words a reader sees: tags and styles out. */
function words(doc: string): string {
  return doc
    .replace(/<style>[\s\S]*?<\/style>/, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/g, ' ');
}

describe('the report page', () => {
  it('is a whole document with the title, who it is for, the dates and the estimates note', () => {
    const doc = html();
    expect(doc.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(doc).toContain('Food and wellbeing report');
    expect(doc).toContain('Prepared for my dietitian');
    expect(doc).toContain('Sam');
    expect(doc).toContain('Nov 30, 2026 to Dec 13, 2026 (14 days)');
    expect(doc).toContain('Made Dec 14, 2026 with Net AI');
    expect(doc).toContain('Food logged on 2 of 14 days.');
    expect(doc).toContain('not medical advice');
  });

  it('escapes what people type and what foods are called', () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;');
    const doc = html(ALL, { notes: '<img src=x onerror=alert(1)>\nSecond line', name: '<i>Sam</i>' });
    expect(doc).not.toContain('<img');
    expect(doc).not.toContain('<i>Sam</i>');
    expect(doc).not.toContain('<b>Taco</b>');
    expect(doc).toContain('&lt;b&gt;Taco&lt;/b&gt; &amp; &quot;chips&quot;');
    expect(doc).toContain('Questions for this visit');
  });

  it('has no questions section without notes, and leaves out parts with nothing in them', () => {
    const doc = html();
    expect(doc).not.toContain('Questions for this visit');
    // No workouts logged: Moves stays out.
    expect(words(doc)).not.toContain('Active on');
  });

  it('puts parts in the order given, the day-by-day table last', () => {
    const doc = html(['sleep', 'grams', 'days']);
    expect(doc.indexOf('>Sleep</h2>')).toBeLessThan(doc.indexOf('>Protein and fiber</h2>'));
    expect(doc.indexOf('>Protein and fiber</h2>')).toBeLessThan(doc.indexOf('>Day by day</h2>'));
  });

  it('keeps grams and calories out unless they are picked', () => {
    const quiet = words(html(['plants', 'sleep', 'days']));
    expect(quiet).not.toMatch(/Protein a day|\d+g\b/);
    expect(quiet).not.toContain('Calories');
    const withCalories = words(html(['grams', 'calories', 'days']));
    expect(withCalories).toContain('Calories averaged 630 a day');
    expect(withCalories).toContain('Protein averaged 45g a day against a 90g target');
  });

  it('never uses the words the app avoids', () => {
    const text = words(html([...ALL, 'calories']));
    expect(text).not.toMatch(/\b(left|remaining|budgets?|goals?|ate less|eating less|skipp?ed)\b/i);
    expect(findBannedAiPhrase(text)).toBeFalsy();
    expect(text).not.toContain(String.fromCodePoint(0x2014));
  });

  it('draws a bar for each day, a stub for empty ones and a dashed target line', () => {
    const svg = barChart({ values: [10, null, 30], dates: ['2026-11-30', '2026-12-01', '2026-12-02'], target: 20, fill: 'x' });
    expect((svg.match(/<rect /g) ?? []).length).toBe(3);
    expect(svg).toContain('stroke-dasharray');
    expect(svg).toContain('>Nov 30<');
    expect(barChart({ values: [1], dates: ['2026-11-30'], target: null, fill: 'x' })).not.toContain('stroke-dasharray');
  });
});

describe('what the screen shows', () => {
  it('starts the tiles with days logged, then one per picked part', () => {
    const tiles = glanceTiles(report(), ['grams', 'sleep', 'feel']);
    expect(tiles.map((t) => t.key)).toEqual(['logged', 'protein', 'fiber', 'sleep', 'energy']);
    expect(tiles[0].value).toBe('2 of 14');
    expect(tiles[1].value).toBe('45g');
    expect(glanceTiles(report(), ['sleep']).map((t) => t.key)).toEqual(['logged', 'sleep']);
  });

  it('never shows grams under a chip with numbers off', () => {
    expect(partLine(report(), 'grams', false)).toBe('45g protein a day');
    expect(partLine(report(), 'grams', true)).toBe('Only in the file');
    expect(partLine(report(), 'moves', false)).toBe('Nothing yet');
  });

  it('suggests questions for who it is for, one more for GLP-1', () => {
    expect(suggestedQuestions('doctor', false).length + 1).toBe(suggestedQuestions('doctor', true).length);
    expect(suggestedQuestions('trainer', true)).toEqual(suggestedQuestions('trainer', false));
  });

  it('adds a question on its own line, once, and never past the limit', () => {
    expect(addQuestion('', 'Q1?', 100)).toBe('Q1?');
    expect(addQuestion('My note  ', 'Q1?', 100)).toBe('My note\nQ1?');
    expect(addQuestion('Q1?', 'Q1?', 100)).toBe('Q1?');
    expect(addQuestion('x'.repeat(98), 'Q1?', 100)).toBe('x'.repeat(98));
  });

  it('names the shot day from 1 (Monday) to 7 (Sunday)', () => {
    expect(weekdayName(1)).toBe('Monday');
    expect(weekdayName(7)).toBe('Sunday');
  });
});
