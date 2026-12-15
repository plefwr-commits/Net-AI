// Stage 56: streak freezes you earn and keep. English; ./es/freezeCopy.ts has
// the same keys in Spanish.

export const freezeCopy = {
  // ---------- Next to the flame
  crystalsLabel: (held: number, max: number) => `${held} of ${max} streak freezes`,
  openHint: 'Opens streak freezes',

  // ---------- The sheet
  title: 'Streak freezes',
  eyebrow: 'Your streak, covered',
  held: (held: number, max: number) => (held === 0 ? 'No freezes right now' : `You have ${held} of ${max}`),
  next: (days: number) => (days === 1 ? '1 more day in a row earns your next freeze' : `${days} more days in a row earn your next freeze`),
  full: (max: number) => `All ${max} held. Your streak is covered.`,
  meterLabel: (done: number, every: number) => `${done} of ${every} days toward your next freeze`,
  howTitle: 'How freezes work',
  howUse: 'A quiet day with no meal logged uses a freeze. Your streak keeps going.',
  howEarn: (every: number) => `Every ${every} days in a row earns one.`,
  howKeep: (max: number) => `Hold up to ${max}. They never expire and are never sold.`,
  howTwo: 'Two quiet days in a row end a streak, so a freeze is only used when it saves one.',
  savedCount: (n: number) => (n === 1 ? 'A freeze has saved your streak once' : `Freezes have saved your streak ${n} times`),
  logButton: 'Log a meal',
  close: 'Close',

  // ---------- A freeze earned
  earnedTitle: 'Freeze earned!',
  earnedBody: (streak: number, held: number, max: number) => `${streak} days in a row. You have ${held} of ${max}, so a quiet day won't break your streak.`,

  // ---------- A freeze that saved the streak
  stageLabel: 'Frost wraps your flame, then breaks off it',
  savedEyebrow: 'Freeze used',
  savedTitle: (days: number) => `Your ${days}-day streak is safe!`,
  savedYesterday: 'Yesterday',
  savedBodyYesterday: 'A freeze covered yesterday. Log a meal today to keep it going.',
  savedBodyDay: (weekday: string) => `A freeze covered ${weekday}. Log a meal today to keep it going.`,
  savedBodyLogged: 'A freeze covered your quiet day, and today already counts.',
  savedHeld: (held: number) => (held === 1 ? '1 more freeze ready for next time' : `${held} more freezes ready for next time`),
  savedNone: (every: number) => `No freezes for now. ${every} days in a row earns the next one.`,
  keepGoing: 'Keep it going',
  nice: 'Nice!',
  later: 'Later',
};
