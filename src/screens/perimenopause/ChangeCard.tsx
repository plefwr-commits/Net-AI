// Better help 2 on Today: one tap for a hot flash. It only shows in a week that
// has had one, or a night sweat, and only with the daily check-in on.

import { router } from 'expo-router';

import type { LocalDate } from '@core/types.ts';

import { Card } from '@/components/Card.tsx';
import { playHaptic } from '@/lib/haptics.ts';
import type { ChangeNow } from '@/perimenopause/changeNow.ts';

import { FlashLog } from './ChangeParts.tsx';

export function ChangeCard({ today, change }: { today: LocalDate; change: ChangeNow }) {
  return (
    <Card testID="change-card">
      <FlashLog
        today={today}
        day={change.today}
        hotDays={change.hotDays}
        onOpen={() => {
          playHaptic('select');
          router.push({ pathname: '/help', params: { topic: 'perimenopause' } });
        }}
      />
    </Card>
  );
}
