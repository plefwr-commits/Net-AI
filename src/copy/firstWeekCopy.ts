// The first week: a tour of what's already open, and the two games that come
// later. Plain data and small functions, no imports. Every function takes plain
// numbers or strings (the copy guard calls them with numbers), and the names
// arrive already looked up by the screen.

export const firstWeekCopy = {
  // ---------- What each day is about
  names: {
    start: 'Your first meal',
    dinner: 'Dinner is handled',
    cook: 'Cook this',
    coach: 'Ask Coach',
    quests: "Today's gift",
    power: 'Craving Flip',
    why: 'Why do I feel like this?',
    feel: 'Food and feel',
    wrapped: 'Trophies and Week Wrapped',
  },
  /** What each one does, in a line or two. */
  blurbs: {
    dinner: "One tap picks dinner for everyone at your table, with the kids' plates and the shopping list.",
    cook: 'Recipes that fit your day, with timers that cook along with you.',
    coach: 'A coach in your pocket. Ask anything about food, protein or your day, any time.',
    quests: 'One small thing to do each day. Do it and a gift opens, with a food card to keep inside.',
    power: 'Name a craving and get a version that hits the spot and keeps you full.',
    why: 'Tap what feels off. It looks at your own days and gives you one small thing to try.',
    feel: 'See how food makes you feel, and test one change for seven days.',
    wrapped: 'A trophy to win every four weeks, friends to team up with, and your week told as a story every Sunday.',
  },
  /** The button that takes them there. */
  tryIt: {
    dinner: 'Decide dinner for me',
    cook: 'Find something to cook',
    coach: 'Ask Coach something',
    quests: "See today's gift",
    power: 'Flip a craving',
    why: 'Find out why',
    feel: 'Open the food and feel lab',
    wrapped: 'See my rewards',
  },

  // ---------- The Home card
  eyebrow: 'Your first week',
  dayOf: (day: number) => `Day ${day} of 7`,
  dayOneTitle: 'Your first win',
  dayOneBody: 'Log a meal and watch your protein ring fill. The whole app is open, and each day brings one thing to try.',
  dayOneDoneTitle: 'First meal logged',
  dayOneDoneBody: 'The whole app is open, so look around. Tap a day to see what it brings.',
  today: 'Worth a try today',
  day: (day: number) => `Day ${day}`,
  tried: 'You gave it a try',
  newToday: 'New today',
  comesOn: (day: number) => `Comes on day ${day}`,
  comesTomorrow: 'Comes tomorrow',
  coming: (day: number, name: string) => `Coming on day ${day}: ${name}`,
  comingTomorrow: (name: string) => `Coming tomorrow: ${name}`,
  openNow: "Can't wait? Open it now",
  hide: 'I know my way around, hide this',
  doneTitle: 'Your first week is done',
  doneBody: 'That was the tour. From here, keep doing what works for you.',
  nodeToday: (day: number, name: string) => `Day ${day}, today, ${name}`,
  nodeOpen: (day: number, name: string) => `Day ${day}, ${name}`,
  nodeTried: (day: number, name: string) => `Day ${day}, ${name}, done`,
  nodeComing: (day: number, name: string) => `Day ${day}, ${name}, comes on day ${day}`,

  // ---------- A game arrives
  unlockedEyebrow: (day: number) => `Day ${day} unlock`,
  earlyEyebrow: 'Opened early',
  newTitle: (name: string) => `New: ${name}`,
  letsGo: "Let's go",
  later: 'Later',
  gradEyebrow: 'First week done',
  gradTitle: 'You did your first week',
  gradBody: 'That was the tour, and your first trophy is on its way. From here, keep doing what works for you.',
  gradDays: (days: number) => `You showed up on ${days} days this week.`,
  gradEvery: 'You showed up every single day.',
  gradKeep: 'Keep going',
  arriving: 'Something new is here',

  // ---------- The day's first meal reminder
  reminderTitle: (name: string) => `New: ${name}`,
  tipTitle: (name: string) => `Worth a try: ${name}`,
  reminderBodies: {
    dinner: 'One tap picks dinner for everyone at your table.',
    cook: 'Recipes that fit your day, one step at a time.',
    coach: 'Coach is ready for your first question.',
    quests: 'Your first gift is waiting. One small thing opens it.',
    power: 'Got a craving? Flip it into something that hits the spot.',
    why: 'Feeling off? See what may be behind it.',
    feel: 'See how food makes you feel.',
    wrapped: 'Day 7. Open the app to finish your first week.',
  },
};
