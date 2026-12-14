import { speakForTests } from '@/copy/languageState.ts';
import { levelFor, makeSpeechEngine, problemFor, type SpeechCallbacks, type SpeechModuleLike } from '@/voice/speechCore.ts';

type Listener = (payload: unknown) => void;

function fakeModule(options: { available?: boolean; granted?: boolean; startThrows?: boolean } = {}) {
  const listeners = new Map<string, Set<Listener>>();
  const started: unknown[] = [];
  const calls: string[] = [];
  const mod: SpeechModuleLike = {
    start: (o) => {
      if (options.startThrows) throw new Error('busy');
      started.push(o);
    },
    stop: () => {
      calls.push('stop');
    },
    abort: () => {
      calls.push('abort');
    },
    requestPermissionsAsync: async () => ({ granted: options.granted ?? true }),
    isRecognitionAvailable: () => options.available ?? true,
    addListener: (event, listener) => {
      const set = listeners.get(event) ?? new Set();
      set.add(listener as Listener);
      listeners.set(event, set);
      return { remove: () => set.delete(listener as Listener) };
    },
  };
  const emit = (event: string, payload: unknown = null) => listeners.get(event)?.forEach((l) => l(payload));
  const count = () => [...listeners.values()].reduce((n, s) => n + s.size, 0);
  return { mod, emit, started, calls, count };
}

function recorder(): SpeechCallbacks & { texts: string[]; levels: number[]; ends: number; problems: string[] } {
  const r = {
    texts: [] as string[],
    levels: [] as number[],
    ends: 0,
    problems: [] as string[],
    onText: (t: string) => r.texts.push(t),
    onLevel: (l: number) => r.levels.push(l),
    onEnd: () => {
      r.ends += 1;
    },
    onProblem: (p: string) => r.problems.push(p),
  };
  return r;
}

const result = (transcript: string, isFinal: boolean) => ({ isFinal, results: [{ transcript, confidence: 0.9, segments: [] }] });

describe('the speech engine', () => {
  it('is unavailable without the module (Expo Go), and says so instead of crashing', async () => {
    const engine = makeSpeechEngine(null);
    expect(engine.available()).toBe(false);
    await expect(engine.askPermission()).resolves.toBe(false);
    const r = recorder();
    engine.listen(r, []);
    expect(r.problems).toEqual(['unavailable']);
    expect(() => engine.stop()).not.toThrow();
  });

  it('asks the module whether it can listen and for permission', async () => {
    expect(makeSpeechEngine(fakeModule({ available: false }).mod).available()).toBe(false);
    expect(makeSpeechEngine(fakeModule().mod).available()).toBe(true);
    await expect(makeSpeechEngine(fakeModule({ granted: false }).mod).askPermission()).resolves.toBe(false);
  });

  it('starts with live results, punctuation, food hints and volume', () => {
    const f = fakeModule();
    makeSpeechEngine(f.mod).listen(recorder(), ['kefir']);
    expect(f.started).toEqual([
      expect.objectContaining({ lang: 'en-US', interimResults: true, continuous: true, addsPunctuation: true, contextualStrings: ['kefir'], volumeChangeEventOptions: expect.objectContaining({ enabled: true }) }),
    ]);
  });

  it('listens in Spanish when the app speaks Spanish', () => {
    speakForTests('es');
    try {
      const f = fakeModule();
      makeSpeechEngine(f.mod).listen(recorder(), []);
      expect(f.started).toEqual([expect.objectContaining({ lang: 'es-US' })]);
    } finally {
      speakForTests('en');
    }
  });

  it('keeps finished phrases and adds the one being heard', () => {
    const f = fakeModule();
    const r = recorder();
    makeSpeechEngine(f.mod).listen(r, []);
    f.emit('result', result('two eggs', false));
    f.emit('result', result('two eggs and toast', true));
    f.emit('result', result('and a', false));
    f.emit('result', result('and a latte', true));
    expect(r.texts).toEqual(['two eggs', 'two eggs and toast', 'two eggs and toast and a', 'two eggs and toast and a latte']);
  });

  it('turns volume into 0 to 1 and reports the end', () => {
    const f = fakeModule();
    const r = recorder();
    makeSpeechEngine(f.mod).listen(r, []);
    f.emit('volumechange', { value: 5 });
    f.emit('volumechange', { value: -2 });
    f.emit('volumechange', { value: 14 });
    f.emit('end');
    expect(r.levels).toEqual([0.5, 0, 1]);
    expect(r.ends).toBe(1);
  });

  it('maps errors to what the screen shows, and ignores its own abort', () => {
    const f = fakeModule();
    const r = recorder();
    makeSpeechEngine(f.mod).listen(r, []);
    for (const error of ['not-allowed', 'no-speech', 'service-not-allowed', 'network', 'aborted']) f.emit('error', { error, message: '' });
    expect(r.problems).toEqual(['denied', 'no-speech', 'unavailable', 'other']);
  });

  it('stops hearing events once detached', () => {
    const f = fakeModule();
    const r = recorder();
    const detach = makeSpeechEngine(f.mod).listen(r, []);
    expect(f.count()).toBe(4);
    detach();
    f.emit('result', result('pizza', true));
    f.emit('end');
    expect(r.texts).toEqual([]);
    expect(r.ends).toBe(0);
    expect(f.count()).toBe(0);
  });

  it('reports a start that fails as unavailable', () => {
    const f = fakeModule({ startThrows: true });
    const r = recorder();
    makeSpeechEngine(f.mod).listen(r, []);
    expect(r.problems).toEqual(['unavailable']);
  });

  it('passes stop and abort through', () => {
    const f = fakeModule();
    const engine = makeSpeechEngine(f.mod);
    engine.stop();
    engine.abort();
    expect(f.calls).toEqual(['stop', 'abort']);
  });

  it('has the right helpers', () => {
    expect(levelFor(Number.NaN)).toBe(0);
    expect(problemFor('speech-timeout')).toBe('no-speech');
    expect(problemFor('language-not-supported')).toBe('unavailable');
  });
});
