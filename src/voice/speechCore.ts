// Talk to log (Stage 34): one small interface over speech recognition, so the
// screen never touches the library. speechEngine.native.ts feeds it the native
// module (null in Expo Go, which doesn't include it), speechEngine.ts the web
// one (the browser's Web Speech API, when it has one).
//
// Words arrive in pieces: some engines send the whole text so far, others one
// finished phrase at a time. This keeps the finished phrases and the one still
// being heard, and always reports the whole thing.

import type { ExpoSpeechRecognitionNativeEventMap, ExpoSpeechRecognitionOptions } from 'expo-speech-recognition';

import { currentLanguage, localeTag } from '@/copy/languageState.ts';

export type SpeechProblem = 'denied' | 'no-speech' | 'unavailable' | 'other';

export interface SpeechCallbacks {
  /** Everything heard so far. */
  onText(text: string): void;
  /** How loud, 0 to 1. Only phones report it. */
  onLevel(level: number): void;
  /** Listening stopped (asked to, or the engine decided the person was done). */
  onEnd(): void;
  onProblem(problem: SpeechProblem): void;
}

export interface SpeechEngine {
  available(): boolean;
  askPermission(): Promise<boolean>;
  /** Starts listening. The returned function stops listening to its events. */
  listen(callbacks: SpeechCallbacks, hints: readonly string[]): () => void;
  /** Stop and keep what was heard. */
  stop(): void;
  /** Stop and drop it. */
  abort(): void;
}

type Events = ExpoSpeechRecognitionNativeEventMap;

/** The parts of the library's module this uses. */
export interface SpeechModuleLike {
  start(options: ExpoSpeechRecognitionOptions): void;
  stop(): void;
  abort(): void;
  requestPermissionsAsync(): Promise<{ granted: boolean }>;
  isRecognitionAvailable(): boolean;
  addListener<K extends keyof Events>(event: K, listener: (payload: Events[K]) => void): { remove(): void };
}

export function problemFor(code: string): SpeechProblem | null {
  switch (code) {
    case 'aborted':
      return null;
    case 'not-allowed':
      return 'denied';
    case 'no-speech':
    case 'speech-timeout':
      return 'no-speech';
    case 'service-not-allowed':
    case 'language-not-supported':
      return 'unavailable';
    default:
      return 'other';
  }
}

/** The volume event runs from -2 to 10; under 0 is silence. */
export function levelFor(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value / 10));
}

function joinText(a: string, b: string): string {
  return [a.trim(), b.trim()].filter(Boolean).join(' ');
}

export function makeSpeechEngine(mod: SpeechModuleLike | null): SpeechEngine {
  return {
    available() {
      if (!mod) return false;
      try {
        return mod.isRecognitionAvailable();
      } catch {
        return false;
      }
    },
    async askPermission() {
      if (!mod) return false;
      try {
        return (await mod.requestPermissionsAsync()).granted;
      } catch {
        return false;
      }
    },
    listen(cb, hints) {
      if (!mod) {
        cb.onProblem('unavailable');
        return () => undefined;
      }
      let finished = '';
      let open = true;
      const subs = [
        mod.addListener('result', (e) => {
          if (!open) return;
          const text = e.results[0]?.transcript ?? '';
          if (e.isFinal) {
            finished = joinText(finished, text);
            cb.onText(finished);
          } else {
            cb.onText(joinText(finished, text));
          }
        }),
        mod.addListener('volumechange', (e) => {
          if (open) cb.onLevel(levelFor(e.value));
        }),
        mod.addListener('error', (e) => {
          const problem = problemFor(e.error);
          if (open && problem) cb.onProblem(problem);
        }),
        mod.addListener('end', () => {
          if (open) cb.onEnd();
        }),
      ];
      const detach = () => {
        open = false;
        for (const s of subs) s.remove();
      };
      try {
        mod.start({
          // Stage 53: listens for the app's language.
          lang: localeTag(currentLanguage()),
          interimResults: true,
          continuous: true,
          addsPunctuation: true,
          contextualStrings: [...hints],
          volumeChangeEventOptions: { enabled: true, intervalMillis: 90 },
        });
      } catch {
        cb.onProblem('unavailable');
      }
      return detach;
    },
    stop() {
      try {
        mod?.stop();
      } catch {
        // Already stopped.
      }
    },
    abort() {
      try {
        mod?.abort();
      } catch {
        // Already stopped.
      }
    },
  };
}
