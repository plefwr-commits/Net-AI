// Stage 51: a small way into the report, for Progress and the GLP-1 page.

import { router } from 'expo-router';

import type { ReportAudience } from '@core/careReport.ts';

import { LinkRow } from '@/components/LinkRow.tsx';
import { copy } from '@/copy/en-US.ts';

export function ReportLink({ label, from, audience, testID }: { label: string; from: string; audience?: ReportAudience; testID: string }) {
  return (
    <LinkRow
      testID={testID}
      icon="document-text-outline"
      title={label}
      line={copy.report.settingsHint}
      accessibilityHint={copy.report.open}
      onPress={() => router.push({ pathname: '/report', params: audience ? { from, for: audience } : { from } })}
    />
  );
}
