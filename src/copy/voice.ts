// How the app talks: warm or sporty (voiceState.ts). Everyone starts warm. When
// setup is done, men get the sporty words the app has always had and everyone
// else keeps the warm ones, until they pick for themselves in Settings.
//
// The root layout waits for loadVoice() before drawing anything, and redraws
// everything when the voice changes.

import type { Sex } from '@core/types.ts';

import { followedChoice } from '@/state/followedChoice.ts';
import { useStore } from '@/state/store.ts';

import { type Voice, VOICES, type VoiceState, voiceStore } from './voiceState.ts';

export const FIRST_VOICE: Voice = 'warm';

/** Women, and anyone who'd rather not say, keep the warm words. */
export function voiceFor(sex: Sex): Voice {
  return sex === 'male' ? 'sporty' : 'warm';
}

const choice = followedChoice({ name: 'voice', key: 'net-ai/voice/v1', store: voiceStore, values: VOICES, first: FIRST_VOICE, forSex: voiceFor });

export const loadVoice = choice.load;
export const followVoice = choice.follow;
export const pickVoice = choice.pick;
export const clearVoice = choice.clear;

export function useVoice(): VoiceState {
  return useStore(voiceStore);
}

/** For tests. */
export function resetVoiceForTests(voice: Voice = FIRST_VOICE): void {
  choice.reset(voice);
}
