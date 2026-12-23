// "Sam", the made-up person in the store pictures: six good, ordinary weeks on
// the app. Everything here is invented. The app turns it into what's on screen
// by itself, so the pictures only ever show what the app really does with it.

export const USER_ID = '00000000-0000-4000-8000-000000000001';
export const ZONE = 'America/New_York';
/** The two moments the pictures are taken on one Thursday: after lunch, and after dinner. */
export const MOMENTS = { lunch: Date.parse('2027-01-14T13:12:00-05:00'), evening: Date.parse('2027-01-14T19:41:00-05:00') };

const DAY = 86_400_000;
const at = (daysAgo, hour, minute = 0) => new Date(Date.parse('2027-01-14T00:00:00-05:00') - daysAgo * DAY + (hour * 60 + minute) * 60_000).toISOString();
export const dateAgo = (daysAgo) => at(daysAgo, 12).slice(0, 10);

// name, portion, kcal, protein, fiber, plants
const FOOD = {
  yogurt: [{ en: 'Greek yogurt with berries and walnuts', es: 'Yogur griego con moras y nueces' }, { en: '1 bowl', es: '1 tazón' }, 310, 27, 6, ['blueberry', 'strawberry', 'walnut']],
  salmon: [{ en: 'Salmon with quinoa and broccoli', es: 'Salmón con quinoa y brócoli' }, { en: '1 plate', es: '1 plato' }, 560, 43, 8, ['quinoa', 'broccoli', 'lemon']],
  shake: [{ en: 'Banana protein shake', es: 'Licuado de proteína con plátano' }, { en: '1 shake', es: '1 licuado' }, 240, 26, 3, ['banana', 'oat']],
  eggs: [{ en: 'Veggie omelette with feta', es: 'Omelette de verduras con queso feta' }, { en: '3 eggs', es: '3 huevos' }, 390, 29, 3, ['spinach', 'tomato', 'onion']],
  bowl: [{ en: 'Chicken burrito bowl', es: 'Tazón de burrito con pollo' }, { en: '1 bowl', es: '1 tazón' }, 620, 46, 13, ['black bean', 'rice', 'avocado', 'corn', 'cilantro']],
  chili: [{ en: 'Turkey chili', es: 'Chili de pavo' }, { en: '1 bowl', es: '1 tazón' }, 480, 41, 14, ['kidney bean', 'tomato', 'onion', 'bell pepper', 'garlic']],
  tacos: [{ en: 'Fish tacos with slaw', es: 'Tacos de pescado con col' }, { en: '3 tacos', es: '3 tacos' }, 520, 36, 9, ['cabbage', 'lime', 'avocado', 'corn']],
  lentil: [{ en: 'Lentil soup with spinach', es: 'Sopa de lentejas con espinacas' }, { en: '1 bowl', es: '1 tazón' }, 380, 24, 15, ['lentil', 'spinach', 'carrot', 'celery']],
  steak: [{ en: 'Steak with sweet potato', es: 'Bistec con camote' }, { en: '1 plate', es: '1 plato' }, 610, 47, 7, ['sweet potato', 'green bean']],
  oats: [{ en: 'Protein oatmeal with apple', es: 'Avena con proteína y manzana' }, { en: '1 bowl', es: '1 tazón' }, 370, 29, 8, ['oat', 'apple', 'cinnamon']],
};
const WEEK = [
  ['oats', 'bowl', 'steak'],
  ['yogurt', 'lentil', 'salmon', 'shake'],
  ['eggs', 'tacos', 'chili'],
  ['oats', 'salmon', 'bowl'],
  ['yogurt', 'chili', 'steak'],
  ['eggs', 'bowl', 'lentil', 'shake'],
];
/** Days in a row with a meal, counting today. A day off comes before it. */
const STREAK = 23;
const DAYS = 40;
const HOURS = [8, 12, 18, 20];

function meals(lang, moment) {
  const rows = [];
  const add = (key, daysAgo, hour, minute) => {
    const [name, portion, kcal, protein, fiber, plants] = FOOD[key];
    rows.push({
      id: `20000000-0000-4000-8000-${String(rows.length + 1).padStart(12, '0')}`,
      food_name: name[lang], portion: portion[lang], servings: 1,
      calories_per_serving: kcal, protein_g_per_serving: protein, calories: kcal, protein_g: protein, protein_g_at_log: protein,
      is_estimate: true, source: 'photo', swap_id: null, swap_option: null, counts_as_swap: false,
      fiber_g_per_serving: fiber, plants, logged_at: at(daysAgo, hour, minute), timezone: ZONE,
    });
  };
  for (let d = DAYS; d >= 1; d -= 1) {
    if (d === STREAK) continue;
    WEEK[d % WEEK.length].forEach((key, i) => add(key, d, HOURS[i], (d * 7 + i * 13) % 50));
  }
  add('yogurt', 0, 8, 5);
  add('shake', 0, 10, 40);
  add('salmon', 0, 12, 48);
  if (moment === 'evening') add('chili', 0, 18, 55);
  return rows;
}

function totals(rows) {
  const days = new Map();
  for (const m of rows) {
    const date = new Date(Date.parse(m.logged_at) - 7 * 3_600_000).toISOString().slice(0, 10);
    const d = days.get(date) ?? { date, meal_count: 0, calories: 0, protein_g: 0, reward_protein_g: 0, swaps_made: 0, first_log_minutes: 360 };
    d.meal_count += 1;
    d.calories += m.calories;
    d.protein_g += m.protein_g;
    d.reward_protein_g += m.protein_g;
    days.set(date, d);
  }
  return [...days.values()];
}

const workout = (i, daysAgo, activity, intensity, minutes) => ({
  id: `40000000-0000-4000-8000-${String(i).padStart(12, '0')}`, date: dateAgo(daysAgo), activity, intensity, duration_min: minutes,
  burn_low: minutes * 4, burn_high: minutes * 6, burn_logged: minutes * 5, logged_at: at(daysAgo, 7), note: null, distance_km: null,
});

export function snapshot(lang, moment) {
  const now = MOMENTS[moment];
  const rows = meals(lang, moment);
  const workouts = [workout(1, 9, 'strength', 'moderate', 45), workout(2, 6, 'walk', 'easy', 35), workout(3, 4, 'strength', 'moderate', 40), workout(4, 2, 'strength', 'moderate', 45), workout(5, 1, 'walk', 'easy', 30)];
  const recentFrom = new Date(now - 35 * DAY).toISOString();
  return {
    server_time: new Date(now).toISOString(), time_zone: ZONE, today: dateAgo(0), recent_from: recentFrom,
    profile: profileRow(), days: totals(rows), recent_meals: rows.filter((m) => m.logged_at >= recentFrom), swap_count_before: 0,
    milestones: ['first_meal', 'first_protein_hit', 'first_swap', 'streak_3', 'streak_7', 'streak_14'], moments_seen: [], freezes: [], coach_shown: [],
    recent_workouts: workouts, workout_days: workouts.map((w) => ({ date: w.date, count: 1, minutes: w.duration_min, longest: w.duration_min })),
    distance_workouts: [], flips_collected: [], cookbook: [], cookbook_cooks: [],
  };
}

const profileRow = () => ({
  id: USER_ID, goal: 'lose', sex: 'female', birth_date: '1996-06-15', height_cm: 165.1, weight_kg: 69.9, unit_preference: 'imperial',
  pregnant_or_breastfeeding: false, reminder_enabled: true, target_weight_kg: null, pace: 'steady', pace_card_dismissed: true,
  activity_level: 'light', burn_share: 50, home_style: 'rings', calorie_view: 'protein_first', theme: 'lime', display_name: 'Sam',
  focus: 'strength', diet: 'any', avoid: [], practices: [], kitchens: [], created_at: at(DAYS + 1, 9),
});

const session = () => ({
  access_token: 'pretend', token_type: 'bearer', expires_in: 864_000, expires_at: Math.floor(MOMENTS.evening / 1000) + 864_000, refresh_token: 'pretend',
  user: { id: USER_ID, aud: 'authenticated', role: 'authenticated', email: 'sam@example.com', is_anonymous: false, app_metadata: {}, user_metadata: {}, identities: [], created_at: at(DAYS + 1, 9) },
});

const NOTES = { en: ['My sister called.', 'Ten quiet minutes before anyone woke up.'], es: ['Me llamó mi hermana.', 'Diez minutos de calma antes de que despertara nadie.'] };
/** daysAgo, sleep, energy, mood, calm, gut, craving */
const FELT = [[1, 3, 3, 4, 4, 4, null], [2, 4, 4, 5, 4, 5, null], [4, 2, 2, 3, 2, 4, 'sweet'], [5, 4, 4, 4, 4, 4, null], [6, 3, 3, 4, 3, 4, null]];
const felt = ([daysAgo, sleep, energy, mood, calm, gut, craving]) => ({ date: dateAgo(daysAgo), sleep, energy, mood, calm, gut, craving, at: at(daysAgo, 8) });

/**
 * What Sam keeps for herself: how the days felt, her cycle, and time for her.
 * `checked` is a day she has already said she's low on energy.
 */
export const hers = (lang, { checked = true, topics = ['cycle', 'energy', 'calm'] } = {}) => ({
  'net-ai/feel-good/v1': { on: true, topics, days: [...(checked ? [felt([0, 4, 2, 4, 3, 4, null])] : []), ...FELT.map(felt)] },
  'net-ai/cycle/v1': { on: true, cycleDays: 28, periodDays: 5, starts: [dateAgo(9), dateAgo(37), dateAgo(65)], symptoms: [] },
  'net-ai/kind/v1': {
    days: [
      { date: dateAgo(0), kind: 'warmDrink', breath: false, note: null },
      { date: dateAgo(1), kind: 'walk', breath: true, note: NOTES[lang][0] },
      { date: dateAgo(2), kind: 'friend', breath: true, note: null },
      { date: dateAgo(3), kind: 'sitDown', breath: true, note: NOTES[lang][1] },
    ],
    turn: null, shortBreaths: false,
  },
});

/** What the phone itself would have kept by now. `extra` adds to it for one picture. */
export function phoneStorage(lang, moment, extra = {}) {
  const mine = {
    'net-ai/first-week/v1': { start: dateAgo(DAYS + 1), early: [], earlyOn: null, seen: [], graduated: true, skipped: true },
    'net-ai/profile/v1': {
      goal: 'lose', sex: 'female', birthDate: '1996-06-15', heightCm: 165.1, weightKg: 69.9, pregnantOrBreastfeeding: false, unitPreference: 'imperial',
      reminderEnabled: true, targetWeightKg: null, pace: 'steady', paceCardDismissed: true, activityLevel: 'light', burnShare: 50, homeStyle: 'rings',
      calorieView: 'protein_first', theme: 'lime', displayName: 'Sam', focus: 'strength', diet: 'any', avoid: [], practices: [], kitchens: [], createdAt: at(DAYS + 1, 9),
    },
    ...extra,
  };
  return {
    'sb-fake-project-auth-token': JSON.stringify(session()),
    'net-ai/language/v1': lang,
    [`net-ai/water/v1/${USER_ID}/${dateAgo(0)}`]: moment === 'evening' ? '10' : '7',
    ...Object.fromEntries(Object.entries(mine).map(([key, value]) => [`${key}/${USER_ID}`, JSON.stringify(value)])),
  };
}
