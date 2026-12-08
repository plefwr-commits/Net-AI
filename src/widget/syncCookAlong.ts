// Stage 40: the web has no Lock Screen, so Chef mode stays in the page. Phones
// use syncCookAlong.native.ts.

export function startCookAlongSync(): void {}

export function syncCookAlong(): Promise<void> {
  return Promise.resolve();
}
