// How long the phone waits for each AI answer before the app answers on its own
// (its own recipes, flips, guides, or "Read it again" for a photo). Always past
// the server's own two tries, so a slow answer still lands and only a dead
// connection runs out. Without a limit a lost signal would leave a screen
// "reading" for good. tests/edge/aiWait.test.ts holds these to the server's times.

export const AI_WAIT_MS = {
  'scan-photo': 27_000,
  'what-fits': 18_000,
  swap: 17_000,
  'swap-recipe': 17_000,
  'meal-ideas': 27_000,
  'workout-ideas': 27_000,
  'coach-chat': 23_000,
  'voice-log': 21_000,
  'eating-out': 27_000,
  'menu-scan': 57_000,
  'recipe-link': 45_000,
} as const;
