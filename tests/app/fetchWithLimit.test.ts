import { fetchWithLimit, REQUEST_LIMIT_MS } from '@/lib/fetchWithLimit.ts';

// A dead connection must end, or a save looks like it's still going for good.

const REST = 'https://x.supabase.co/rest/v1/rpc/home';
const real = globalThis.fetch;
let signal: AbortSignal | null | undefined;

beforeEach(() => {
  jest.useFakeTimers();
  // A connection that never answers, and lets go only when told to.
  globalThis.fetch = jest.fn((_url: unknown, init?: RequestInit) => {
    signal = init?.signal;
    return new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))));
  }) as unknown as typeof fetch;
});
afterEach(() => {
  jest.useRealTimers();
  globalThis.fetch = real;
});

describe('requests to the server', () => {
  it('end at the limit when nothing answers', async () => {
    const done = expect(fetchWithLimit(REST)).rejects.toThrow('aborted');
    jest.advanceTimersByTime(REQUEST_LIMIT_MS - 1);
    expect(signal?.aborted).toBe(false);
    jest.advanceTimersByTime(1);
    await done;
  });

  it('still stop when whoever asked stops them', async () => {
    const outer = new AbortController();
    const done = expect(fetchWithLimit(REST, { signal: outer.signal })).rejects.toThrow('aborted');
    outer.abort();
    await done;
  });

  it('answer as always, and leave no timer behind', async () => {
    const answer = { ok: true } as Response;
    (globalThis.fetch as jest.Mock).mockResolvedValue(answer);
    expect(await fetchWithLimit(REST, { method: 'POST' })).toBe(answer);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('leave Edge Functions to their own times', () => {
    void fetchWithLimit('https://x.supabase.co/functions/v1/scan-photo', { method: 'POST' });
    expect(jest.getTimerCount()).toBe(0);
    expect(globalThis.fetch).toHaveBeenCalledWith('https://x.supabase.co/functions/v1/scan-photo', { method: 'POST' });
  });
});
