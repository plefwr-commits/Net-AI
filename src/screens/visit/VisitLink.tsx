// Better help 4: the ways into the page for her doctor, from a page that says
// when to call one and from the Health tab. Shown to the people the page is for.

import { router } from 'expo-router';

import { upcomingVisit } from '@core/careReport.ts';
import type { LocalDate } from '@core/types.ts';

import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReportPrefs } from '@/report/reportPrefs.ts';
import { weekdayDay } from '@/report/reportView.ts';

const open = () => router.push('/visit');

/** Under "When to call your doctor". */
export function VisitLink({ testID }: { testID: string }) {
  return (
    <LinkGroup>
      <LinkRow testID={testID} icon="document-text-outline" title={copy.visit.helpRow} line={copy.visit.helpLine} onPress={open} />
    </LinkGroup>
  );
}

/** On the Health tab. Once she has set the day, the row says so. */
export function VisitRow({ today }: { today: LocalDate }) {
  const prefs = useReportPrefs();
  const visit = prefs.visitPage ? upcomingVisit(prefs, today) : null;
  const t = copy.visit;
  return (
    <LinkRow
      testID="health-visit"
      icon="document-text-outline"
      iconTone={visit ? 'accent' : 'default'}
      title={t.rowTitle}
      line={visit === null ? t.rowLine : visit === today ? t.rowToday : t.rowSoon(weekdayDay(visit))}
      lineTone={visit ? 'accent' : 'secondary'}
      lineTestID="health-visit-line"
      onPress={open}
    />
  );
}
