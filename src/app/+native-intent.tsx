// Stage 38: links the phone opens the app with. A share from another app's
// share sheet arrives as netai://expo-sharing (expo-sharing's share
// extension); it opens Recipe from a link, which reads what was shared. The
// time makes each share a new visit, even when that screen is already open.
// Every other link goes where it says. Never throws.

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    if (/^(?:[a-z][a-z0-9+.-]*:\/\/|\/)?expo-sharing(?:[/?#]|$)/i.test(path)) return `/grab?from=share&at=${Date.now()}`;
    return path;
  } catch {
    return path;
  }
}
