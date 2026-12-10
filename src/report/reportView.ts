// Stage 51: what the screen and the PDF both show: dates in words, the tiles at
// the top, and each part's line under its chip. All words come from the copy.

import {
  type CareReport,
  partHasData,
  type ReportAudience,
  type ReportPart,
} from '@core/careReport.ts';
import { isoWeekday } from '@core/days.ts';
import type { LocalDate } from '@core/types.ts';

import { copy, formatClock, formatNumber } from '@/copy/en-US.ts';

const r = () => copy.report;

function parts(date: LocalDate): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number);
  return [y, m, d];
}

/** "Dec 9". */
export function shortDay(date: LocalDate): string {
  const [, m, d] = parts(date);
  return `${copy.months[m - 1]} ${d}`;
}

/** "Dec 9, 2026". */
export function longDay(date: LocalDate): string {
  const [y, m, d] = parts(date);
  return `${copy.months[m - 1]} ${d}, ${y}`;
}

/** "Wed, Dec 9". */
export function weekdayDay(date: LocalDate): string {
  return `${r().weekdaysShort[isoWeekday(date) - 1]}, ${shortDay(date)}`;
}

/** "Thursday", from 1 (Monday) to 7 (Sunday). */
export function weekdayName(isoDay: number): string {
  return copy.weekdays[(((isoDay - 1) % 7) + 7) % 7];
}

export type TileTone = 'ink' | 'protein' | 'fiber' | 'plant' | 'sleep' | 'energy' | 'mood' | 'move';

export interface ReportTile {
  key: string;
  label: string;
  value: string;
  sub: string | null;
  tone: TileTone;
}

/** The tiles at the top: days logged first, then one per picked part that has something, in the audience's order. */
export function glanceTiles(report: CareReport, picked: readonly ReportPart[]): ReportTile[] {
  const tiles: ReportTile[] = [
    { key: 'logged', label: r().tileLogged, value: r().tileLoggedValue(report.loggedDays, report.dayCount), sub: null, tone: 'ink' },
  ];
  for (const part of picked) {
    if (!partHasData(report, part)) continue;
    switch (part) {
      case 'grams':
        if (report.protein.avgG !== null) {
          tiles.push({
            key: 'protein',
            label: r().tileProtein,
            value: r().grams(report.protein.avgG),
            sub: report.protein.targetG > 0 ? r().tileProteinSub(report.protein.targetG, report.protein.hitDays) : null,
            tone: 'protein',
          });
        }
        if (report.fiber.avgG !== null) {
          tiles.push({
            key: 'fiber',
            label: r().tileFiber,
            value: r().grams(report.fiber.avgG),
            sub: report.fiber.targetG > 0 ? r().tileFiberSub(report.fiber.targetG, report.fiber.hitDays) : null,
            tone: 'fiber',
          });
        }
        break;
      case 'calories':
        if (report.calories.avg !== null) tiles.push({ key: 'calories', label: r().tileCalories, value: formatNumber(report.calories.avg), sub: null, tone: 'energy' });
        break;
      case 'plants':
        tiles.push({
          key: 'plants',
          label: r().tilePlants,
          value: formatNumber(report.plants.distinct),
          sub: r().tilePlantsSub(Math.max(0, ...report.plants.weeks.map((w) => w.count))),
          tone: 'plant',
        });
        break;
      case 'rhythm':
        if (report.rhythm.mealsPerDay !== null) {
          tiles.push({
            key: 'meals',
            label: r().tileMeals,
            value: String(report.rhythm.mealsPerDay),
            sub: report.rhythm.firstMeal !== null ? r().tileMealsSub(formatClock(report.rhythm.firstMeal)) : null,
            tone: 'ink',
          });
        }
        break;
      case 'sleep':
        if (report.sleep.avgHours !== null) {
          tiles.push({
            key: 'sleep',
            label: r().tileSleep,
            value: r().hours(report.sleep.avgHours),
            sub: report.sleep.avgQuality !== null ? r().tileSleepSub(report.sleep.avgQuality, report.sleep.nights) : null,
            tone: 'sleep',
          });
        }
        break;
      case 'feel': {
        const { energy, mood, gut } = report.feel.avg;
        if (energy !== null) {
          tiles.push({
            key: 'energy',
            label: r().tileEnergy,
            value: r().tileFeelValue(energy),
            sub: mood !== null && gut !== null ? r().tileFeelSub(mood, gut) : null,
            tone: 'energy',
          });
        }
        break;
      }
      case 'fullness':
        if (report.fullness.rated > 0) {
          tiles.push({ key: 'comfy', label: r().tileComfy, value: r().tileComfyValue(report.fullness.comfy, report.fullness.rated), sub: null, tone: 'mood' });
        }
        break;
      case 'moves':
        tiles.push({ key: 'moves', label: r().tileMoves, value: formatNumber(report.moves.days), sub: r().tileMovesSub(report.moves.minutes), tone: 'move' });
        break;
      case 'foods':
      case 'glp1':
      case 'days':
        break;
    }
  }
  return tiles;
}

/** The line under a part's chip: what it has, or that it has nothing yet. Grams and calories never show numbers with numbers off. */
export function partLine(report: CareReport, part: ReportPart, numbersOff: boolean): string {
  if (!partHasData(report, part)) return r().partEmpty;
  switch (part) {
    case 'grams':
      return numbersOff || report.protein.avgG === null ? r().partGramsQuiet : r().partGrams(report.protein.avgG);
    case 'calories':
      return numbersOff || report.calories.avg === null ? r().partGramsQuiet : r().partCalories(formatNumber(report.calories.avg));
    case 'plants':
      return r().partPlants(report.plants.distinct);
    case 'rhythm':
      return r().partRhythm(report.rhythm.mealsPerDay ?? 0);
    case 'sleep':
      return r().partSleep(report.sleep.nights);
    case 'feel':
      return r().partFeel(report.feel.days);
    case 'fullness':
      return r().partFullness(report.fullness.rated);
    case 'moves':
      return r().partMoves(report.moves.days);
    case 'foods':
      return r().partFoods(report.foods.length);
    case 'glp1':
      return r().partGlp1(report.glp1?.checks ?? 0);
    case 'days':
      return r().partDays(report.dayCount);
  }
}

/** The questions to tap in, for who it's for (and one for GLP-1). */
export function suggestedQuestions(audience: ReportAudience, glp1On: boolean): string[] {
  const base = [...r().questions[audience]];
  return glp1On && (audience === 'doctor' || audience === 'dietitian') ? [...base, r().glp1Question] : base;
}

/** The notes with a question added on its own line (never twice). */
export function addQuestion(notes: string, question: string, max: number): string {
  if (notes.includes(question)) return notes;
  const next = notes.trim().length === 0 ? question : `${notes.replace(/\s+$/, '')}\n${question}`;
  return next.length > max ? notes : next;
}
