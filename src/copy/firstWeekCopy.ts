// Stage 54: the first week. Plain data and small functions, no imports. Every
// function takes plain numbers or strings (the copy guard calls them with
// numbers), and the unlock names arrive already looked up by the screen.

export const firstWeekCopy = {
  // ---------- What opens, by unlock
  names: {
    quests: 'Quests',
    coach: 'Ask Coach',
    power: 'Craving Flip and Power Up',
    cook: 'Cook this and your garden',
    feel: 'Food and feel and crews',
    wrapped: 'Seasons and Week Wrapped',
  },
  /** What each one is, said once when it opens. */
  blurbs: {
    quests: 'Three small wins every day, and a bigger one each week. They tick off on their own as you log.',
    coach: 'A coach in your pocket. Ask anything about food, protein or your day, any time.',
    power: 'Flip a craving into something that hits the spot, turn a workout into a Power Up, and meet your health score.',
    cook: 'Recipes that fit your day, and a garden that grows with every new plant you eat this week.',
    feel: 'See how food makes you feel, start a crew with friends, and build your muscle streak.',
    wrapped: 'A new season to climb every month, and your week told as a story every Sunday.',
  },
  /** The button that takes them there. */
  tryIt: {
    quests: 'See my quests',
    coach: 'Ask Coach something',
    power: 'Flip a craving',
    cook: 'Find something to cook',
    feel: 'Open the food and feel lab',
    wrapped: 'See my season',
  },
  dayOneName: 'Logging and the protein ring',

  // ---------- The Home card
  eyebrow: 'Your first week',
  dayOf: (day: number) => `Day ${day} of 7`,
  dayOneTitle: 'Day 1: your first win',
  dayOneBody: 'Log a meal and watch your protein ring fill. Something new opens every day this week.',
  newToday: (name: string) => `New today: ${name}`,
  newTodayBody: 'Tap to see what it does.',
  doneTitle: 'Your first week is done',
  doneBody: 'Everything is open. It is all yours now.',
  tomorrow: (name: string) => `Tomorrow: ${name}`,
  onDay: (day: number, name: string) => `Day ${day}: ${name}`,
  openNow: "Can't wait? Open it now",
  openedEarly: 'Opened early. The next one opens tomorrow.',
  everything: 'Open everything now',
  nodeOpen: (day: number, name: string) => `Day ${day}, ${name}, open`,
  nodeLocked: (day: number, name: string) => `Day ${day}, ${name}, opens on day ${day}`,
  nodeToday: (day: number, name: string) => `Day ${day}, today, ${name}`,

  // ---------- The unlock celebration
  unlockedEyebrow: (day: number) => `Day ${day} unlock`,
  earlyEyebrow: 'Opened early',
  newTitle: (name: string) => `New: ${name}`,
  manyTitle: (n: number) => `${n} new things just opened`,
  manyBody: 'You were away for a bit, so they all opened at once.',
  letsGo: "Let's go",
  later: 'Later',
  gradEyebrow: 'First week done',
  gradTitle: 'You did your first week',
  gradBody: 'Everything is open now. This is the whole app, and it is all yours.',
  gradDays: (days: number) => `You showed up on ${days} days this week.`,
  gradKeep: 'Keep going',
  lockLabel: 'Something new is opening',

  // ---------- The morning reminder on an unlock day
  reminderTitle: (name: string) => `New today: ${name}`,
  reminderBodies: {
    quests: 'Your first quests are waiting. Log a meal to tick one off.',
    coach: 'Coach is ready for your first question.',
    power: 'Got a craving? Flip it into something that hits the spot.',
    cook: 'Recipes that fit your day, and a garden to grow.',
    feel: 'See how food makes you feel, and bring a friend along.',
    wrapped: 'Day 7. Open the app to finish your first week.',
  },
};
