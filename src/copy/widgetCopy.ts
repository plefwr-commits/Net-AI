// Stage 37: the home screen widget's words. The widget's first look is built
// when the app is built, from files that can only import each other by
// relative paths, so this file imports nothing. en-US.ts re-exports it as
// copy.widget, so the copy rules check every line here too.

const grams = (n: number) => `${Math.round(n)}g`;

export const widgetCopy = {
  /** The name and line in the phone's widget gallery (app.config.ts repeats them). */
  name: 'Protein today',
  description: 'Your protein ring and streak, right on your home screen.',
  title: 'Protein',
  grams: (n: number) => grams(n),
  of: (targetG: number) => `of ${grams(targetG)}`,
  percent: (n: number) => `${Math.round(n)}%`,
  /** The line under the ring. */
  start: 'First bite starts the ring',
  fresh: 'New day, fresh ring',
  /** Grams first, so they show even when a long dish name is cut short. */
  next: (dish: string, g: number) => `Next +${grams(g)}: ${dish}`,
  toGo: (n: number) => `${grams(n)} to go`,
  hit: 'Target hit!',
  /** One a day, after the target is hit. */
  hitLines: ['Target hit! Strong day.', 'Target hit! Protein locked in.', 'Target hit! That is a win.', 'Target hit! Keep it rolling.'],
  /** Lock screen, one short line. */
  inline: (g: number, targetG: number) => `${grams(g)} of ${grams(targetG)} protein`,
  inlineHit: (g: number) => `${grams(g)} protein, target hit`,
  streakDays: (days: number) => (days === 1 ? '1 day streak' : `${days} day streak`),
  noStreak: 'Log to light it',
  log: 'Log',
  say: 'Say it',
  signedOut: {
    of: 'protein',
    line: 'Open Net AI to start your ring',
  },
  /** Settings (phones only). */
  settings: {
    title: 'Home screen widget',
    body: 'Your protein ring and streak on your home screen. It fills up every time you log.',
    preview: 'Preview',
    howTo: 'Add it',
    iosSteps: [
      'Touch and hold an empty spot on your home screen until the apps jiggle.',
      'Tap Edit, then Add Widget.',
      'Search for Net AI, pick a size, then tap Add Widget.',
    ],
    iosLock: 'On the Lock Screen: touch and hold it, tap Customize, then tap the widget row.',
    iosTap: 'Tap the ring to open Today. The wide one has Log and Say it buttons.',
    androidSteps: ['Touch and hold an empty spot on your home screen.', 'Tap Widgets.', 'Find Net AI and drag Protein today into place.'],
    androidTap: 'It updates each time you open Net AI and log.',
  },
} as const;
