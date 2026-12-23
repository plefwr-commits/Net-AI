// How the app talks, as plain state with no phone APIs, so the copy (and the
// logic tests) can read it anywhere. voice.ts fills it from the phone.
//
// - warm: calm and kind. Small wins and points, movement and meals.
// - sporty: the app's first voice. Quests, XP, Power Ups and protein hits.
//
// Sporty is the frame (en-US.ts and es/): every string the app has. Warm lies
// over it (warm/en.ts and warm/es.ts) and only holds what it says differently.

import type { FollowedState } from '@/state/followedChoice.ts';
import { createStore } from '@/state/store.ts';

export const VOICES = ['warm', 'sporty'] as const;
export type Voice = (typeof VOICES)[number];

export type VoiceState = FollowedState<'voice', Voice>;

/** Until voice.ts has loaded, the frame. The root layout draws nothing before that. */
export const voiceStore = createStore<VoiceState>({ loaded: false, voice: 'sporty', from: 'start' });

/** How the app is talking right now. */
export function currentVoice(): Voice {
  return voiceStore.get().voice;
}

/** Every change of voice after it has loaded, for words kept outside React (reminders). */
export function onVoiceChange(listener: (voice: Voice) => void): () => void {
  let last = voiceStore.get();
  return voiceStore.subscribe(() => {
    const next = voiceStore.get();
    const changed = last.loaded && next.voice !== last.voice;
    last = next;
    if (changed) listener(next.voice);
  });
}
