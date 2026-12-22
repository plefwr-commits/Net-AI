// Where each kind of help lives: cycle-aware mode has its own screen, the rest
// are pages of help.

import { router } from 'expo-router';

import type { HelpTopic } from '@core/feelGood.ts';

export function openTopic(topic: HelpTopic) {
  if (topic === 'cycle') router.push('/cycle');
  else router.push({ pathname: '/help', params: { topic } });
}
