// Stage 48: recovery days and the muscle streak. Plain data and small
// functions, no imports. Every function takes plain numbers or strings (the copy
// guard calls them that way). Hunger on a recovery day is normal and fed, never
// fought.

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const recoveryCopy = {
  kicker: 'Recovery day',
  titles: {
    short_night: 'Short night. Time to recharge.',
    rough_night: 'Rough night. Easy does it.',
    hard_workout: 'Big workout. Refuel day.',
  },
  sleepChip: (hours: number) => `${hours} ${plural(hours, 'hour', 'hours')} of sleep`,
  roughChip: 'A rough night',
  workoutChip: (minutes: number, activity: string, when: string) => `${minutes}-min ${activity} ${when}`,
  activityNouns: {
    walk: 'walk',
    run: 'run',
    bike: 'ride',
    strength: 'strength workout',
    swim: 'swim',
    yoga: 'yoga',
    hiit: 'HIIT',
    sports: 'game',
    dance: 'dance',
    hike: 'hike',
    other: 'workout',
  } as Record<string, string>,
  whenToday: 'today',
  whenYesterday: 'yesterday',
  normalSleep: 'Hunger and cravings often run higher after a short or rough night. That is normal today, not a slip.',
  normalWorkout: 'Hunger often runs higher after a hard workout. Your muscles are rebuilding, so feed them well.',
  rechargeTitle: 'Recharge',
  rechargeCount: (done: number) => `${done} of 3`,
  parts: { protein: 'Protein-packed meal', fiber: 'Fiber with a meal', water: 'Half your water' },
  partLabel: (part: string, done: boolean) => `${part}: ${done ? 'done' : 'not yet'}`,
  batteryLabel: (done: number) => `Recharge: ${done} of 3 done`,
  recharged: 'Recharged! Steady energy for the rest of today.',
  rechargedShort: 'Recharged!',
  addWater: 'Add a glass of water',
  dishesTitle: 'Steady energy for now',
  dishLine: (grams: number, minutes: number) => `${grams}g protein, ${minutes} min`,
  dishLineCalm: (minutes: number) => `${minutes} min`,
  dishCook: (name: string) => `Cook ${name}`,
  tipSleep: 'Tonight, an earlier wind-down sets up a better tomorrow.',
  tipWorkout: 'Protein spread across the day helps your muscles rebuild.',
  // ---------- Coach
  coachPill: 'Recovery day',
  coachCravings: 'Cravings run higher on recovery days, and that is normal.',
  coachSleep: 'After a short or rough night, hunger and cravings run higher, and that is normal. Steady meals with protein, fiber and slow carbs keep your energy even today, and water helps too.',
} as const;

export const muscleCopy = {
  kicker: 'Muscle streak',
  streak: (weeks: number) => `${weeks}-week streak`,
  streakNone: 'Start your streak',
  rule: 'A strength workout and your protein on the same day make a muscle day. Two a week lock the week in.',
  thisWeek: (count: number) => `${count} of 2 muscle days this week`,
  locked: (count: number) => (count > 2 ? `Week locked in, with ${count} muscle days` : 'Week locked in'),
  best: (weeks: number) => `Best: ${weeks} ${plural(weeks, 'week', 'weeks')}`,
  todayMuscle: 'Muscle day! Lifting plus protein is how muscle grows.',
  todayLifted: (grams: number) => `You lifted today. ${grams}g more protein makes it a muscle day.`,
  todayLiftedCalm: 'You lifted today. Hit your protein to make it a muscle day.',
  todayProtein: 'Protein is hit. A strength workout today makes it a muscle day.',
  todayNeither: 'Lift and hit your protein on the same day for a muscle day.',
  muscleUp: 'Muscle day!',
  muscleUpLocked: (weeks: number) => `Muscle day! Week locked in: ${weeks}-week streak.`,
  logLift: 'Log a strength workout',
  dayLabel: (weekday: string, state: string) => `${weekday}: ${state}`,
  dayStates: { muscle: 'muscle day', lift: 'lifted', protein: 'protein hit', none: 'not yet' },
  inviteTitle: 'Keep your muscle strong',
  inviteBody: 'Two strength workouts a week, each on a day you hit your protein, build and keep muscle. It matters more with every year after 40.',
  inviteBodyGlp1: 'On a GLP-1 medicine, strength workouts and protein are what protect your muscle. Two muscle days a week is the aim.',
  // ---------- Progress
  progressTitle: 'Muscle streak',
  progressWeek: (date: string, locked: boolean) => `Week of ${date}: ${locked ? 'locked in' : 'not locked in'}`,
  // ---------- Coach
  coachPill: (weeks: number) => `Muscle streak: ${weeks} ${plural(weeks, 'week', 'weeks')}`,
  coachLifted: 'You lifted today, so protein is the other half of a muscle day.',
} as const;
