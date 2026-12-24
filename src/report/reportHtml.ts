// Stage 51: the report as one HTML page, printed to a PDF on the phone (or by
// the browser on the web). A light page with a gold band, the tiles, then each
// picked part in the audience's order, and the day-by-day table last. Charts are
// inline SVG, so nothing is fetched. Everything typed by the person (their name,
// notes, food names) is escaped.

import { type CareReport, partHasData, type ReportAudience, type ReportPart } from '@core/careReport.ts';
import { FEEL_DIMS, type FeelDim } from '@core/feel.ts';
import type { LocalDate } from '@core/types.ts';

import { copy, formatClock, formatNumber } from '@/copy/en-US.ts';
import { currentLanguage } from '@/copy/languageState.ts';
import { colorMap } from '@/theme/perLook.ts';
import { color, gradient, printLayout as L } from '@/theme/tokens.ts';

import { glanceTiles, longDay, type ReportTile, shortDay, type TileTone, weekdayDay, weekdayName } from './reportView.ts';

export interface ReportDoc {
  report: CareReport;
  /** The parts to print, in order (already filtered to what can show). */
  parts: readonly ReportPart[];
  audience: ReportAudience;
  name: string;
  notes: string;
  madeOn: LocalDate;
  page: { width: number; height: number };
}

const r = () => copy.report;

/** Text typed by a person or a food's name, safe inside HTML. */
export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const TONE: Record<TileTone, string> = colorMap(() => ({
  ink: color.printInk,
  protein: color.printProtein,
  fiber: color.printFiber,
  plant: color.printPlant,
  sleep: color.printSleep,
  energy: color.printEnergy,
  mood: color.printMood,
  move: color.printAccent,
}));

const DIM_COLOR: Record<FeelDim, string> = colorMap(() => ({ energy: color.printEnergy, mood: color.printMood, gut: color.printGut }));

const px = (n: number) => `${n}px`;
/** The full width of the page's column. */
const FULL = '100%';

/** The paper every printed page of the app shares. */
export function printCss(page: ReportDoc['page']): string {
  const C = color;
  return `
@page { size: ${px(page.width)} ${px(page.height)}; margin: ${px(L.margin)}; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: ${C.printPaper}; color: ${C.printInk}; }
body { font-family: -apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: ${px(L.text)}; line-height: ${L.lineHeight}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.band { height: ${px(L.band)}; border-radius: ${px(L.radiusSmall)}; background: linear-gradient(90deg, ${gradient.printBand[0]}, ${gradient.printBand[1]}); }
.head { display: flex; justify-content: space-between; align-items: flex-end; gap: ${px(L.gap)}; padding: ${px(L.gap)} 0 ${px(L.gapSmall)}; border-bottom: ${px(L.hairline)} solid ${C.printLine}; }
.brand { font-size: ${px(L.textSmall)}; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: ${C.printAccent}; }
h1 { font-size: ${px(L.title)}; margin: 0; font-weight: 800; }
.for { font-size: ${px(L.text)}; font-weight: 700; color: ${C.printAccent}; }
.meta { text-align: end; color: ${C.printInkSoft}; font-size: ${px(L.textSmall)}; }
.meta strong { color: ${C.printInk}; font-size: ${px(L.text)}; }
.note { color: ${C.printInkSoft}; font-size: ${px(L.textSmall)}; margin: ${px(L.gapSmall)} 0 0; }
section { margin-top: ${px(L.gap)}; break-inside: avoid; page-break-inside: avoid; }
section.flow { break-inside: auto; page-break-inside: auto; }
h2 { font-size: ${px(L.heading)}; margin: 0 0 ${px(L.gapSmall)}; font-weight: 800; display: flex; align-items: center; gap: ${px(L.gapSmall)}; }
h2 i { display: inline-block; width: ${px(L.dot)}; height: ${px(L.dot)}; border-radius: ${px(L.dot)}; }
h3 { font-size: ${px(L.text)}; margin: ${px(L.gapSmall)} 0 ${px(L.gapTiny)}; font-weight: 700; color: ${C.printInkSoft}; }
p { margin: 0 0 ${px(L.gapTiny)}; }
.tiles { display: flex; flex-wrap: wrap; gap: ${px(L.gapSmall)}; }
.tile { flex: 1 1 ${px(L.tileMin)}; background: ${C.printTint}; border-radius: ${px(L.radius)}; padding: ${px(L.pad)}; border-top: ${px(L.gapTiny)} solid ${C.printAccent}; }
.tile .label { font-size: ${px(L.textSmall)}; color: ${C.printInkSoft}; font-weight: 700; }
.tile .value { font-size: ${px(L.tileValue)}; font-weight: 800; }
.tile .sub { font-size: ${px(L.textSmall)}; color: ${C.printInkSoft}; }
.box { background: ${C.printTint}; border-radius: ${px(L.radius)}; padding: ${px(L.pad)}; }
.notes { white-space: pre-wrap; font-size: ${px(L.text)}; }
.caption { font-size: ${px(L.textSmall)}; color: ${C.printInkSoft}; margin: ${px(L.gapTiny)} 0 0; }
.cols { display: flex; gap: ${px(L.gap)}; }
.cols > div { flex: 1; }
ul { margin: 0; padding: 0 0 0 ${px(L.gap)}; }
li { margin: 0 0 ${px(L.gapTiny)}; }
.chips { display: flex; flex-wrap: wrap; gap: ${px(L.gapTiny)}; }
.chip { background: ${C.printTint}; border-radius: ${px(L.radius)}; padding: ${px(L.gapTiny)} ${px(L.gapSmall)}; font-size: ${px(L.textSmall)}; }
.bar { display: flex; align-items: center; gap: ${px(L.gapSmall)}; margin: 0 0 ${px(L.gapTiny)}; font-size: ${px(L.textSmall)}; }
.bar .name { flex: 0 0 ${px(L.heatLabel * 2)}; color: ${C.printInkSoft}; }
.bar .track { flex: 1; height: ${px(L.fullnessBar)}; background: ${C.printTint}; border-radius: ${px(L.fullnessBar)}; overflow: hidden; }
.bar .fill { height: ${px(L.fullnessBar)}; border-radius: ${px(L.fullnessBar)}; }
.bar .n { flex: 0 0 ${px(L.gap * 2)}; text-align: end; font-weight: 700; }
table { width: ${FULL}; border-collapse: collapse; font-size: ${px(L.textSmall)}; }
th { text-align: start; color: ${C.printInkSoft}; font-weight: 700; border-bottom: ${px(L.hairline)} solid ${C.printLine}; padding: ${px(L.gapTiny)}; }
td { border-bottom: ${px(L.hairline)} solid ${C.printLine}; padding: ${px(L.gapTiny)}; }
td.num, th.num { text-align: end; }
tr { break-inside: avoid; page-break-inside: avoid; }
tr.empty td { color: ${C.printInkSoft}; }
.foot { margin-top: ${px(L.gap)}; padding-top: ${px(L.gapSmall)}; border-top: ${px(L.hairline)} solid ${C.printLine}; color: ${C.printInkSoft}; font-size: ${px(L.textTiny)}; }
`;
}

function dot(fill: string): string {
  return `<i style="background:${fill}"></i>`;
}

function tileHtml(tile: ReportTile): string {
  const tone = TONE[tile.tone];
  return `<div class="tile" style="border-top-color:${tone}"><div class="label">${escapeHtml(tile.label)}</div><div class="value" style="color:${tone}">${escapeHtml(tile.value)}</div>${
    tile.sub ? `<div class="sub">${escapeHtml(tile.sub)}</div>` : ''
  }</div>`;
}

/**
 * A bar for each day, a faint stub on days with nothing, a dashed line at the
 * target, and the first day of each week named under it.
 */
export function barChart(input: { values: readonly (number | null)[]; dates: readonly LocalDate[]; target: number | null; fill: string }): string {
  const { values, dates, target, fill } = input;
  const n = Math.max(1, values.length);
  const labelSpace = L.textTiny + L.gapSmall;
  const h = L.chartHeight;
  const w = L.chartWidth;
  const top = Math.max(1, ...values.map((v) => v ?? 0), target !== null ? target * 1.15 : 0);
  const barW = (w - L.chartBarGap * (n - 1)) / n;
  const bars = values
    .map((v, i) => {
      const x = i * (barW + L.chartBarGap);
      if (v === null || v <= 0) return `<rect x="${x.toFixed(1)}" y="${h - L.hairline * 2}" width="${barW.toFixed(1)}" height="${L.hairline * 2}" fill="${color.printLine}"/>`;
      const bh = Math.max(L.hairline * 2, (v / top) * h);
      return `<rect x="${x.toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="${Math.min(L.radiusSmall, barW / 3).toFixed(1)}" fill="${fill}"/>`;
    })
    .join('');
  const line =
    target !== null && target > 0
      ? `<line x1="0" x2="${w}" y1="${(h - (target / top) * h).toFixed(1)}" y2="${(h - (target / top) * h).toFixed(1)}" stroke="${color.printInk}" stroke-width="${L.hairline}" stroke-dasharray="4 3" opacity="0.55"/>`
      : '';
  const labels = dates
    .map((d, i) => (i % 7 === 0 ? `<text x="${(i * (barW + L.chartBarGap)).toFixed(1)}" y="${h + labelSpace}" font-size="${L.textTiny}" fill="${color.printInkSoft}">${shortDay(d)}</text>` : ''))
    .join('');
  return `<svg width="${w}" height="${h + labelSpace + L.gapTiny}" viewBox="0 0 ${w} ${h + labelSpace + L.gapTiny}" xmlns="http://www.w3.org/2000/svg">${bars}${line}${labels}</svg>`;
}

/** Energy, mood and tummy as rows of cells, darker for better days, empty where there was no check. */
function feelStrip(report: CareReport): string {
  const n = report.days.length;
  const cell = Math.min(L.heatCell, (L.chartWidth - L.heatLabel - L.chartBarGap * n) / n);
  const w = L.heatLabel + n * (cell + L.chartBarGap);
  const rows = FEEL_DIMS.map((dim, row) => {
    const y = row * (cell + L.chartBarGap);
    const cells = report.days
      .map((day, i) => {
        const x = L.heatLabel + i * (cell + L.chartBarGap);
        const v = day[dim];
        if (v === null) return `<rect x="${x.toFixed(1)}" y="${y}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}" rx="2" fill="none" stroke="${color.printLine}"/>`;
        const strength = 0.2 + (0.8 * (v - 1)) / 4;
        return `<rect x="${x.toFixed(1)}" y="${y}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}" rx="2" fill="${DIM_COLOR[dim]}" fill-opacity="${strength.toFixed(2)}"/>`;
      })
      .join('');
    return `<text x="0" y="${(y + cell * 0.75).toFixed(1)}" font-size="${L.textSmall}" fill="${color.printInkSoft}">${copy.feel.dims[dim]}</text>${cells}`;
  }).join('');
  const h = FEEL_DIMS.length * (cell + L.chartBarGap);
  return `<svg width="${w.toFixed(0)}" height="${h.toFixed(0)}" viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}" xmlns="http://www.w3.org/2000/svg">${rows}</svg>`;
}

function levelBars(counts: readonly number[], names: readonly string[], fill: string): string {
  const most = Math.max(1, ...counts);
  return counts
    .map(
      (n, i) =>
        `<div class="bar"><span class="name">${escapeHtml(names[i])}</span><span class="track"><span class="fill" style="display:block;width:${Math.round((n / most) * 100)}%;background:${fill}"></span></span><span class="n">${n}</span></div>`,
    )
    .join('');
}

function section(title: string, tone: string, body: string, flow = false): string {
  return `<section${flow ? ' class="flow"' : ''}><h2>${dot(tone)}${escapeHtml(title)}</h2>${body}</section>`;
}

function gramsPart(report: CareReport): string {
  const dates = report.days.map((d) => d.date);
  const logged = (pick: (d: CareReport['days'][number]) => number) => report.days.map((d) => (d.meals > 0 ? pick(d) : null));
  const lines: string[] = [];
  if (report.protein.avgG !== null) {
    lines.push(`<p>${escapeHtml(r().proteinLine(report.protein.avgG, report.protein.targetG, report.protein.hitDays, report.loggedDays, report.protein.bestG ?? 0))}</p>`);
    lines.push(barChart({ values: logged((d) => d.proteinG), dates, target: report.protein.targetG, fill: color.printProtein }));
    lines.push(`<p class="caption">${escapeHtml(r().proteinChart)}</p>`);
  }
  if (report.fiber.avgG !== null) {
    lines.push(`<h3>${escapeHtml(copy.report.col.fiber)}</h3><p>${escapeHtml(r().fiberLine(report.fiber.avgG, report.fiber.targetG, report.fiber.hitDays, report.loggedDays))}</p>`);
    lines.push(barChart({ values: logged((d) => d.fiberG), dates, target: report.fiber.targetG, fill: color.printFiber }));
    lines.push(`<p class="caption">${escapeHtml(r().fiberChart)}</p>`);
  }
  return section(r().gramsTitle, color.printProtein, lines.join(''));
}

function caloriesPart(report: CareReport): string {
  const values = report.days.map((d) => (d.meals > 0 ? d.calories : null));
  return section(
    r().caloriesTitle,
    color.printEnergy,
    `<p>${escapeHtml(r().caloriesLine(formatNumber(report.calories.avg ?? 0)))}</p>${barChart({
      values,
      dates: report.days.map((d) => d.date),
      target: null,
      fill: color.printEnergy,
    })}<p class="caption">${escapeHtml(r().caloriesChart)}</p>`,
  );
}

function plantsPart(report: CareReport): string {
  const p = report.plants;
  const weeks = p.weeks.map((w) => `<span class="chip">${escapeHtml(r().plantsWeek(shortDay(w.from), w.count))}</span>`).join('');
  const groups = p.groups.map((g) => `<span class="chip">${escapeHtml(copy.garden.groupCount(copy.garden.groups[g.group], g.count))}</span>`).join('');
  const top = p.top.map((t) => `<span class="chip">${escapeHtml(r().plantDays(t.name, t.days))}</span>`).join('');
  return section(
    r().plantsTitle,
    color.printPlant,
    `<p>${escapeHtml(r().plantsLine(p.distinct, report.dayCount))}</p><div class="chips">${weeks}</div><h3>${escapeHtml(r().plantsGroups)}</h3><div class="chips">${groups}</div><h3>${escapeHtml(
      r().plantsTop,
    )}</h3><div class="chips">${top}</div>`,
  );
}

function rhythmPart(report: CareReport, grams: boolean): string {
  const x = report.rhythm;
  const lines = [
    x.mealsPerDay !== null ? r().rhythmMeals(x.mealsPerDay) : null,
    x.firstMeal !== null && x.lastMeal !== null ? r().rhythmTimes(formatClock(x.firstMeal), formatClock(x.lastMeal)) : null,
    grams && x.firstMealProteinG !== null ? r().rhythmFirstProtein(x.firstMealProteinG) : null,
  ].filter((l): l is string => l !== null);
  return section(r().rhythmTitle, color.printAccent, lines.map((l) => `<p>${escapeHtml(l)}</p>`).join(''));
}

function foodsPart(report: CareReport, grams: boolean, calories: boolean): string {
  const head = `<tr><th>${r().foodsFood}</th><th class="num">${r().foodsTimes}</th>${grams ? `<th class="num">${r().foodsProtein}</th>` : ''}${
    calories ? `<th class="num">${r().foodsCalories}</th>` : ''
  }</tr>`;
  const rows = report.foods
    .map(
      (f) =>
        `<tr><td>${escapeHtml(f.name)}</td><td class="num">${f.times}</td>${grams ? `<td class="num">${escapeHtml(r().grams(f.proteinG))}</td>` : ''}${
          calories ? `<td class="num">${formatNumber(f.calories)}</td>` : ''
        }</tr>`,
    )
    .join('');
  return section(r().foodsTitle, color.printAccent, `<table>${head}${rows}</table>`);
}

function fullnessPart(report: CareReport): string {
  const f = report.fullness;
  return section(
    r().fullnessTitle,
    color.printMood,
    `${f.rated > 0 ? `<p>${escapeHtml(r().fullnessLine(f.comfy, f.rated))}</p>` : ''}<div class="cols"><div><h3>${escapeHtml(r().fullnessBefore)}</h3>${levelBars(
      f.before,
      copy.calm.beforeLevels,
      color.printEnergy,
    )}</div><div><h3>${escapeHtml(r().fullnessAfter)}</h3>${levelBars(f.after, copy.calm.afterLevels, color.printMood)}</div></div>`,
  );
}

function feelPart(report: CareReport): string {
  const avg = FEEL_DIMS.filter((d) => report.feel.avg[d] !== null)
    .map((d) => `<span class="chip">${escapeHtml(r().feelAvg(copy.feel.dims[d], report.feel.avg[d] ?? 0))}</span>`)
    .join('');
  const patterns =
    report.patterns.length > 0
      ? `<h3>${escapeHtml(r().patternsTitle)}</h3><ul>${report.patterns
          .map(
            (p) =>
              `<li>${escapeHtml(copy.feel.patternLine(copy.feel.patternOn[p.key], copy.feel.dimWords[p.dim], p.withAvg, p.withoutAvg))} ${escapeHtml(
                r().patternDays(p.withDays, p.withoutDays),
              )}</li>`,
          )
          .join('')}</ul><p class="caption">${escapeHtml(r().patternsNote)}</p>`
      : '';
  return section(
    r().feelTitle,
    color.printEnergy,
    `<p>${escapeHtml(r().feelLine(report.feel.days))}</p><div class="chips">${avg}</div><div class="caption">${feelStrip(report)}</div>${patterns}`,
  );
}

function sleepPart(report: CareReport): string {
  const s = report.sleep;
  return section(
    r().sleepTitle,
    color.printSleep,
    `<p>${escapeHtml(r().sleepLine(s.avgHours ?? 0, s.avgQuality ?? 0, s.nights))}</p>${barChart({
      values: report.days.map((d) => d.sleepHours),
      dates: report.days.map((d) => d.date),
      target: null,
      fill: color.printSleep,
    })}<p class="caption">${escapeHtml(r().sleepChart)}</p>`,
  );
}

function movesPart(report: CareReport): string {
  const m = report.moves;
  const list = m.activities.map((a) => `<span class="chip">${escapeHtml(r().movesActivity(copy.workout.activities[a.activity], a.times, a.minutes))}</span>`).join('');
  return section(r().movesTitle, color.printAccent, `<p>${escapeHtml(r().movesLine(m.days, m.minutes))}</p><div class="chips">${list}</div>`);
}

function glp1Part(report: CareReport): string {
  const g = report.glp1;
  if (!g) return '';
  const form = g.form === 'daily' ? r().glp1Daily : g.form === 'weekly' ? (g.shotDay !== null ? r().glp1Weekly(weekdayName(g.shotDay)) : r().glp1WeeklyNoDay) : null;
  const kinds = g.kinds.map((k) => `<span class="chip">${escapeHtml(r().glp1Kind(copy.glp1.tummyKinds[k.kind], k.days))}</span>`).join('');
  return section(
    r().glp1Title,
    color.printSleep,
    `${form ? `<p><strong>${escapeHtml(form)}</strong></p>` : ''}${g.checks > 0 ? `<p>${escapeHtml(r().glp1Checks(g.checks, g.goodDays))}</p>` : ''}<div class="chips">${kinds}</div><p class="caption">${escapeHtml(r().glp1Note)}</p>`,
  );
}

function daysPart(report: CareReport, show: ReadonlySet<ReportPart>): string {
  const none = r().none;
  const c = r().col;
  const cols: { head: string; num: boolean; cell: (d: CareReport['days'][number]) => string }[] = [
    { head: c.date, num: false, cell: (d) => weekdayDay(d.date) },
    { head: c.meals, num: true, cell: (d) => String(d.meals) },
  ];
  const logged = (d: CareReport['days'][number], value: string) => (d.meals > 0 ? value : none);
  if (show.has('grams')) {
    cols.push({ head: c.protein, num: true, cell: (d) => logged(d, r().grams(d.proteinG)) });
    cols.push({ head: c.fiber, num: true, cell: (d) => logged(d, r().grams(d.fiberG)) });
  }
  if (show.has('plants')) cols.push({ head: c.plants, num: true, cell: (d) => logged(d, String(d.plants)) });
  if (show.has('calories')) cols.push({ head: c.calories, num: true, cell: (d) => logged(d, formatNumber(d.calories)) });
  if (show.has('rhythm')) cols.push({ head: c.first, num: true, cell: (d) => (d.firstMeal !== null ? formatClock(d.firstMeal) : none) });
  if (show.has('sleep')) cols.push({ head: c.sleep, num: true, cell: (d) => (d.sleepHours !== null ? r().hours(d.sleepHours) : none) });
  if (show.has('feel')) {
    for (const dim of FEEL_DIMS) cols.push({ head: c[dim], num: true, cell: (d) => (d[dim] !== null ? String(d[dim]) : none) });
  }
  if (show.has('moves')) cols.push({ head: c.moved, num: true, cell: (d) => (d.moveMinutes > 0 ? r().movedMinutes(d.moveMinutes) : none) });
  if (show.has('glp1')) {
    cols.push({
      head: c.tummyCheck,
      num: false,
      cell: (d) => (d.tummy === null ? none : d.tummy.length === 0 ? r().allGood : d.tummy.map((k) => copy.glp1.tummyKinds[k]).join(', ')),
    });
  }
  const head = `<tr>${cols.map((col) => `<th${col.num ? ' class="num"' : ''}>${escapeHtml(col.head)}</th>`).join('')}</tr>`;
  const rows = report.days
    .map((d) => `<tr${d.meals === 0 ? ' class="empty"' : ''}>${cols.map((col) => `<td${col.num ? ' class="num"' : ''}>${escapeHtml(col.cell(d))}</td>`).join('')}</tr>`)
    .join('');
  return section(r().daysTitle, color.printInkSoft, `<table>${head}${rows}</table>`, true);
}

/** The whole report as one HTML document. */
export function reportHtml(doc: ReportDoc): string {
  const { report } = doc;
  const show = new Set(doc.parts.filter((p) => partHasData(report, p)));
  const tiles = glanceTiles(report, doc.parts).map(tileHtml).join('');
  const name = doc.name.trim();
  const notes = doc.notes.trim();
  const body: string[] = [];
  for (const part of doc.parts) {
    if (!show.has(part)) continue;
    switch (part) {
      case 'grams':
        body.push(gramsPart(report));
        break;
      case 'calories':
        body.push(caloriesPart(report));
        break;
      case 'plants':
        body.push(plantsPart(report));
        break;
      case 'rhythm':
        body.push(rhythmPart(report, show.has('grams')));
        break;
      case 'foods':
        body.push(foodsPart(report, show.has('grams'), show.has('calories')));
        break;
      case 'fullness':
        body.push(fullnessPart(report));
        break;
      case 'feel':
        body.push(feelPart(report));
        break;
      case 'sleep':
        body.push(sleepPart(report));
        break;
      case 'moves':
        body.push(movesPart(report));
        break;
      case 'glp1':
        body.push(glp1Part(report));
        break;
      case 'days':
        body.push(daysPart(report, show));
        break;
    }
  }
  return `<!DOCTYPE html>
<html lang="${currentLanguage()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(r().docTitle)}</title><style>${printCss(doc.page)}</style></head>
<body>
<div class="band"></div>
<div class="head"><div><div class="brand">Net AI</div><h1>${escapeHtml(r().docTitle)}</h1><div class="for">${escapeHtml(r().docFor[doc.audience])}${
    name ? ` &middot; ${escapeHtml(name)}` : ''
  }</div></div><div class="meta"><strong>${escapeHtml(r().docRange(longDay(report.from), longDay(report.to), report.dayCount))}</strong><br>${escapeHtml(r().docMade(longDay(doc.madeOn)))}</div></div>
<p class="note">${escapeHtml(r().docLogged(report.loggedDays, report.dayCount))}</p>
<section><h2>${dot(color.printAccent)}${escapeHtml(r().glance)}</h2><div class="tiles">${tiles}</div></section>
${notes ? `<section><h2>${dot(color.printProtein)}${escapeHtml(r().questionsTitle)}</h2><div class="box notes">${escapeHtml(notes)}</div></section>` : ''}
${body.join('\n')}
<div class="foot">${escapeHtml(r().docEstimates)}<br>${escapeHtml(r().footer(longDay(doc.madeOn)))}</div>
</body></html>`;
}
