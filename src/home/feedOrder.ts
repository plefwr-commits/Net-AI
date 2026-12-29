// Home's "Now" feed (Stage 25): Home shows the three cards that matter for this
// moment of the day, and keeps the rest one tap away in "More for today".
// Mornings lead with the check-in and breakfast, the middle of the day with the
// mission and today's gift, evenings with tonight's dish and the day's recap, late
// nights with the recap. Something new the app noticed jumps to second.
// Stage 27: the week's story (Week Wrapped) leads while it's new.
// Rewards: today's gift is always one of the three while there's something to do, leads once it's
// ready to open, and steps back into "More for today" after that. The season is on the Rewards page.
// Stage 43: the plant garden sits after the cook card in the morning and evening, after the gift otherwise.
// Stage 44: the feel check sits after the gift in the morning and middle of the
// day, and after the day's recap in the evening and at night; a lab result
// waiting to be seen jumps it to second.
// Stage 45: with numbers off, the hunger and fullness card for the meal just
// eaten sits second (it only shows for 3 hours after a meal).
// Stage 46: with the GLP-1 companion on, its shield card sits right after that.
// Stage 47: with cycle-aware mode on, its phase ring card sits right after that.
// Better help 1: in the last days before a likely period, that card leads with a get-ready list.
// Stage 48: on a recovery day, its recharge card sits right after that; the
// muscle streak sits right after the gift.
// Stage 50: a Plus price drop to claim sits second, like something new the app
// noticed (it only shows until it's claimed or put off for the day).
// Stage 54: a first-week game that's just arrived leads (after a hard day's kind thing). "Your first week" itself has its own place above the meals.
// Women part 1: with the feel-good check-in on, it has its own place above the
// meals, so the feel check isn't in the feed.
// Women part 2: one kind thing comes after what someone's body is doing today, and on a
// hard day it leads.
// Better help 2: with perimenopause followed, a hot flash is one tap away right after the
// cycle card, in a week that has had one.
// Better help 3: a pregnancy or a new baby has its week and the food check right there too.
// Her stage: today's moves for perimenopause and after come next (a pregnancy or a new baby has them on its own card).
// Women part 6: the one question about extra help sits where the cycle card would.
// Dinner is handled: from 2pm, tonight's dinner (or "What's for dinner?") sits second for
// the people who have it.
// Stage 55: away or on a comeback run, the comeback card leads (it never shows in the first week).

export type FeedKey = 'wrapped' | 'crew' | 'checkin' | 'tonight' | 'cook' | 'gift' | 'garden' | 'feel' | 'fullness' | 'glp1' | 'cycle' | 'change' | 'baby' | 'moves' | 'help' | 'recovery' | 'kind' | 'muscle' | 'noticed' | 'power' | 'day' | 'score' | 'stats' | 'plus' | 'comeback';
export type DayPart = 'morning' | 'midday' | 'evening' | 'night';

/** Cards in the Now feed. */
export const NOW_COUNT = 3;

const ORDER: Record<DayPart, FeedKey[]> = {
  morning: ['checkin', 'fullness', 'glp1', 'cycle', 'change', 'baby', 'moves', 'help', 'recovery', 'kind', 'wrapped', 'tonight', 'cook', 'garden', 'gift', 'muscle', 'feel', 'crew', 'noticed', 'power', 'day', 'score', 'stats', 'plus'],
  midday: ['wrapped', 'fullness', 'glp1', 'cycle', 'change', 'baby', 'moves', 'help', 'recovery', 'kind', 'checkin', 'tonight', 'gift', 'muscle', 'feel', 'garden', 'crew', 'cook', 'power', 'noticed', 'day', 'score', 'stats', 'plus'],
  evening: ['wrapped', 'fullness', 'glp1', 'cycle', 'change', 'baby', 'moves', 'help', 'recovery', 'kind', 'tonight', 'day', 'feel', 'checkin', 'cook', 'garden', 'gift', 'muscle', 'crew', 'power', 'noticed', 'score', 'stats', 'plus'],
  night: ['wrapped', 'fullness', 'glp1', 'cycle', 'change', 'baby', 'moves', 'help', 'recovery', 'kind', 'day', 'feel', 'checkin', 'noticed', 'gift', 'muscle', 'garden', 'crew', 'tonight', 'cook', 'power', 'score', 'stats', 'plus'],
};

/** App-day minutes (the day starts at 2am, so 1am is 1500). */
export function dayPart(appMinutes: number): DayPart {
  if (appMinutes < 11 * 60) return 'morning';
  if (appMinutes < 17 * 60) return 'midday';
  if (appMinutes < 22 * 60) return 'evening';
  return 'night';
}

/** The cards there are, in order for now; the first NOW_COUNT are the Now feed. */
export function feedOrder(input: { appMinutes: number; present: ReadonlySet<FeedKey>; newInsight: boolean; gift?: 'todo' | 'ready' | 'opened' | null; arrived?: 'gift' | null; labReady?: boolean; hardDay?: boolean; periodSoon?: boolean; dinnerTime?: boolean }): { now: FeedKey[]; more: FeedKey[] } {
  let order = ORDER[dayPart(input.appMinutes)].filter((k) => input.present.has(k));
  if (input.newInsight && order.includes('noticed')) {
    order = order.filter((k) => k !== 'noticed');
    order.splice(Math.min(1, order.length), 0, 'noticed');
  }
  if (input.labReady && order.includes('feel')) {
    order = order.filter((k) => k !== 'feel');
    order.splice(Math.min(1, order.length), 0, 'feel');
  }
  if (order.includes('plus')) {
    order = order.filter((k) => k !== 'plus');
    order.splice(Math.min(1, order.length), 0, 'plus');
  }
  if (input.dinnerTime && order.includes('tonight')) {
    order = order.filter((k) => k !== 'tonight');
    order.splice(Math.min(1, order.length), 0, 'tonight');
  }
  const { gift } = input;
  const giftTo = (at: number) => {
    const rest = order.filter((k) => k !== 'gift');
    order = [...rest.slice(0, at), 'gift', ...rest.slice(at)];
  };
  const hasGift = order.includes('gift');
  if (hasGift && (gift === 'ready' || input.arrived === 'gift')) giftTo(0);
  if (input.periodSoon && order.includes('cycle')) order = ['cycle', ...order.filter((k) => k !== 'cycle')];
  if (input.hardDay && order.includes('kind')) order = ['kind', ...order.filter((k) => k !== 'kind')];
  if (input.present.has('comeback')) order = ['comeback', ...order];
  const at = order.indexOf('gift');
  if (hasGift && gift === 'todo' && at >= NOW_COUNT) giftTo(NOW_COUNT - 1);
  if (hasGift && gift === 'opened') giftTo(NOW_COUNT);
  return { now: order.slice(0, NOW_COUNT), more: order.slice(NOW_COUNT) };
}
