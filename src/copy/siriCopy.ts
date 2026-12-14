// Stage 52: what Siri says, the words on the Apple Watch, and the app icon's
// quick actions. The phone builds every line here and hands them to Siri and
// the watch with today's summary, so the copy rules check all of it (and a
// Spanish version can swap them later). Numbers off: no grams anywhere, only
// meals and plants.

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const siriCopy = {
  /** Spoken answers. Full sentences, said out loud. */
  say: {
    protein: (g: number, targetG: number) => `You're at ${g} grams of protein. ${targetG - g} more and you hit ${targetG}.`,
    proteinHit: (g: number) => `${g} grams of protein today. Target hit, strong day.`,
    proteinNone: 'Nothing logged yet today. Your first bite starts the ring.',
    calm: (meals: number, plants: number) =>
      `${meals} ${plural(meals, 'meal', 'meals')} and ${plants} ${plural(plants, 'plant', 'plants')} so far today.`,
    calmNone: 'Nothing logged yet today. Your first meal starts the day.',
    streakLit: (days: number) => ` ${days} day streak and counting.`,
    streakWaiting: (days: number) => ` Your ${days} day streak is ready for today's first log.`,
    next: (dish: string, g: number) => `Next up: ${dish}, about ${g} grams of protein.`,
    nextCalm: (dish: string) => `Next up: ${dish}.`,
    nextHit: 'You already hit your protein today. Eat what feels right.',
    nextNone: 'Open Net AI and Plan my day has a next stop for you.',
    /** After 2am, until the phone sends the new day. */
    fresh: 'New day, fresh ring. Your first bite starts it.',
    freshCalm: 'New day. Your first meal starts it.',
    water: (glass: number, target: number) => `Glass ${glass} of ${target}. Nice and steady.`,
    waterDone: (target: number) => `Glass ${target} of ${target}. Water done for today!`,
    waterExtra: (glass: number) => `Glass ${glass}. Extra credit.`,
  },
  /** The watch app and its complications. */
  watch: {
    title: 'Today',
    gramsBig: (g: number) => `${g}g`,
    of: (targetG: number) => `of ${targetG}g`,
    mealsBig: (n: number) => `${n}`,
    mealsOf: (n: number) => plural(n, 'meal', 'meals'),
    plants: (n: number) => `${n} ${plural(n, 'plant', 'plants')}`,
    water: (glasses: number, target: number) => `${glasses} of ${target} glasses`,
    usualsTitle: 'Log a usual',
    usualProtein: (g: number) => `+${g}g protein`,
    waterTitle: 'Water',
    addGlass: '+1 glass',
    sent: 'Sent to your phone',
    waiting: 'Waiting for your phone',
    logged: 'Logged!',
    noUsuals: 'Log a few meals on your phone and your usuals show up here.',
    streakDays: (days: number) => (days === 1 ? '1 day streak' : `${days} day streak`),
    noStreak: 'Log to light it',
  },
  /** Long press the app icon. Four at most on iPhone. */
  quick: {
    log: 'Log food',
    say: 'Talk to log',
    water: 'Add a glass of water',
    report: 'My report',
    usual: (dish: string) => `Log ${dish}`,
  },
  /** Settings > Siri and Apple Watch. */
  settings: {
    title: 'Siri and Apple Watch',
    body: 'Log your usuals and check your day without opening the app.',
    row: 'Siri, Watch and app icon',
    siriTitle: 'Say it to Siri',
    siriBody: 'These work as soon as the app is on your phone. Tap one to hear what Siri says right now.',
    phrases: [
      { key: 'protein', phrase: 'How is my protein in Net AI', what: 'Hear your day so far' },
      { key: 'next', phrase: 'What should I eat next in Net AI', what: 'Hear your next stop' },
      { key: 'usual', phrase: 'Log a usual in Net AI', what: 'Siri asks which one, then logs it' },
      { key: 'water', phrase: 'Add water in Net AI', what: 'One glass, no app needed' },
      { key: 'say', phrase: 'Talk to log in Net AI', what: 'Opens Talk to log' },
      { key: 'checkin', phrase: 'Check in with Net AI', what: 'Opens your morning check-in' },
    ],
    siriSays: 'Siri says',
    shortcutsTip: 'Find them all in the Shortcuts app under Net AI. Drop one on your home screen or the Action button.',
    watchTitle: 'On your Apple Watch',
    watchBody: 'Your ring, streak and next stop on your wrist. Tap a usual to log it, or add a glass of water.',
    watchSteps: [
      'Open the Watch app on your iPhone.',
      'Scroll to Available Apps and tap Install next to Net AI.',
      'For the watch face: touch and hold your face, tap Edit, then pick Net AI in a complication slot.',
    ],
    watchPreview: 'On your wrist right now',
    watchLive: 'Connected',
    watchNotYet: 'Not set up yet',
    quickTitle: 'Press and hold the app icon',
    quickBody: 'Jump straight to logging, Talk to log, water or your report. Your top usual shows up there too.',
    numbersOffNote: 'Numbers are off, so Siri and the watch talk in meals and plants, never grams.',
    phoneOnly: 'Siri and Apple Watch need the Net AI app on an iPhone.',
    rowHint: 'Log a usual or a glass of water by voice or from your wrist',
    rowHintAndroid: 'Press and hold the app icon to jump right in',
    /** What Siri says for each phrase, when there is no line from today. */
    tapHint: 'Tap to hear it',
    quoted: (phrase: string) => `"${phrase}"`,
    openShortcuts: 'Open the Shortcuts app',
    usualSays: (dish: string) => `Logging ${dish}.`,
    usualNone: 'Siri asks which usual. Log a few meals and they show up here.',
    opens: 'No answer needed. Net AI opens right to it.',
    notYet: 'Open Home once so Siri can see your day.',
    watchTap: 'Tap the watch to flip through it',
    onFace: 'On your watch face',
    androidNote: 'Siri and Apple Watch are iPhone only. The app icon shortcuts work right here.',
  },
} as const;
