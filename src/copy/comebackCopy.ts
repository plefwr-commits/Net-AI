// Stage 55: welcome back. Plain data and small functions, no imports. Every
// function takes plain numbers or strings (the copy guard calls them with
// numbers); a weekday arrives already looked up by the screen. Never counts the
// days someone was away, and never says what they missed.

export const comebackCopy = {
  // ---------- The welcome (full screen, once per comeback)
  welcomeEyebrow: 'Welcome back',
  welcomeTitle: 'Good to see you',
  welcomeBody: 'Your level, badges, cookbook and best streak are all still here.',
  welcomeRun: (days: number, xp: number) => `Log a meal on ${days} days this week for a comeback run worth +${xp} XP.`,
  /** They logged before opening the app (a widget, Siri or the watch). */
  welcomeDayOne: (more: number, xp: number) => `Day 1 is done. A meal on ${more} more days this week is worth +${xp} XP.`,
  relight: 'Light it up',
  lookAround: 'Look around first',
  flameLabel: 'Your flame, lighting up again',
  keptLevel: (level: number) => `Level ${level}`,
  keptBest: (days: number) => (days === 1 ? 'Best streak 1 day' : `Best streak ${days} days`),
  keptBadges: (n: number) => (n === 1 ? '1 badge' : `${n} badges`),

  // ---------- The Home card
  eyebrow: 'Comeback run',
  awayTitle: 'Welcome back',
  awayBody: (days: number, xp: number) => `Log one meal to light your flame and fill day 1. A meal on ${days} days this week is worth +${xp} XP.`,
  dayTitle: (day: number, of: number) => `Comeback day ${day} of ${of}`,
  runBody: (more: number, weekday: string, xp: number) =>
    more === 1 ? `1 more day with a meal by ${weekday} for +${xp} XP.` : `${more} more days with a meal by ${weekday} for +${xp} XP.`,
  /** The run's last day, as it reads mid-sentence. */
  weekdays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  runBodyToday: (xp: number) => `Log a meal today to finish it for +${xp} XP.`,
  todayCounts: 'Today counts. See you tomorrow.',
  doneTitle: 'Comeback complete',
  doneBody: (xp: number) => `+${xp} XP. You came back and kept at it.`,
  logButton: 'Log a meal',
  nodeDone: (day: number) => `Day ${day}, done`,
  nodeToDo: (day: number) => `Day ${day}, still to fill`,

  // ---------- The come-back notes (9 and 20 days after the last open)
  noteTitles: ['Your flame is ready when you are', 'Everything you earned is still here'],
  noteFirst: (xp: number) => `One meal lights it again and starts a comeback run worth +${xp} XP.`,
  noteSecond: (best: number) =>
    best > 1 ? `Your level, badges and ${best}-day best streak are waiting. One meal gets you rolling again.` : 'Your level and badges are waiting. One meal gets you rolling again.',
  notesLabel: 'Welcome-back notes',
  notesDetail: 'Two friendly notes if you step away for a while, after meal reminders stop. Then nothing more.',

  // ---------- The finish
  toastTitle: 'Comeback complete',
  toastBody: (xp: number) => `+${xp} XP for coming back and keeping at it.`,
};
