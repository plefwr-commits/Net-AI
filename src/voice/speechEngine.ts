// The web: the browser's Web Speech API through the library's web module.
// Browsers without it report unavailable, and Talk to log offers typing.

import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';

import { makeSpeechEngine, type SpeechModuleLike } from './speechCore.ts';

export const speechEngine = makeSpeechEngine(ExpoSpeechRecognitionModule as unknown as SpeechModuleLike);
