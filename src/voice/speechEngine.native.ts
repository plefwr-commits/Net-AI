// Phones: the speech recognition module, when the app build includes it. Expo Go
// doesn't, so this is null there and Talk to log offers typing instead of crashing.

import { requireOptionalNativeModule } from 'expo';

import { makeSpeechEngine, type SpeechModuleLike } from './speechCore.ts';

export const speechEngine = makeSpeechEngine(requireOptionalNativeModule<SpeechModuleLike>('ExpoSpeechRecognition'));
