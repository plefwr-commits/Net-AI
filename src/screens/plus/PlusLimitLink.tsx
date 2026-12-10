// Stage 50: at the free plan's daily AI limit, a link to Plus (40 a day).
// Only for the free plan's limit, never a guest's or Plus's own.

import { router } from 'expo-router';

import { type AiLimitScope, USER_AI_ACTIONS_PER_DAY } from '@core/aiLimits.ts';

import { TextLink } from '@/components/Buttons.tsx';
import { copy } from '@/copy/en-US.ts';

export function PlusLimitLink({ scope, from, inline = false, testID }: { scope: AiLimitScope | null | undefined; from: string; inline?: boolean; testID?: string }) {
  if (scope !== 'free_daily') return null;
  return (
    <TextLink
      inline={inline}
      testID={testID ?? `plus-limit-${from}`}
      label={copy.plus.limitLink(USER_AI_ACTIONS_PER_DAY)}
      onPress={() => router.push({ pathname: '/plus', params: { from: `limit-${from}` } })}
    />
  );
}
