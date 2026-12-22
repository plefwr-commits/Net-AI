// Every trip to the server ends. Phones hold on to a dead connection for a
// minute or more, and until it lets go a save looks like it's still going and
// a list still loading. Past the limit it counts as offline: the meal stays in
// the outbox and saves on the next try (its id is made on the phone, so it can
// never be logged twice), and screens show what the phone has.
//
// Edge Functions keep their own times (aiWait.ts), and deleting an account or
// moving a guest's data takes as long as it takes.

export const REQUEST_LIMIT_MS = 20_000;

export async function fetchWithLimit(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (url.includes('/functions/v1/')) return fetch(input, init);
  const controller = new AbortController();
  const outer = init?.signal;
  const stop = () => controller.abort();
  if (outer?.aborted) stop();
  outer?.addEventListener('abort', stop);
  const timer = setTimeout(stop, REQUEST_LIMIT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', stop);
  }
}
