import { dayPart, type FeedKey, feedOrder } from '@/home/feedOrder.ts';

const all = new Set<FeedKey>(['checkin', 'tonight', 'cook', 'quests', 'noticed', 'power', 'day', 'score', 'challenge', 'stats']);

describe("Home's Now feed (Stage 25)", () => {
  it('knows the part of the day (the app day starts at 2am)', () => {
    expect([7 * 60, 13 * 60, 19 * 60, 23 * 60, 25 * 60].map(dayPart)).toEqual(['morning', 'midday', 'evening', 'night', 'night']);
  });

  it('leads mornings with the check-in, evenings with tonight and the recap, nights with the recap', () => {
    expect(feedOrder({ appMinutes: 8 * 60, present: all, newInsight: false }).now).toEqual(['checkin', 'tonight', 'cook']);
    expect(feedOrder({ appMinutes: 13 * 60, present: all, newInsight: false }).now).toEqual(['checkin', 'tonight', 'quests']);
    expect(feedOrder({ appMinutes: 19 * 60, present: all, newInsight: false }).now).toEqual(['tonight', 'day', 'checkin']);
    expect(feedOrder({ appMinutes: 23 * 60, present: all, newInsight: false }).now).toEqual(['day', 'checkin', 'noticed']);
  });

  it('skips cards that are not there, moves a new insight to second, and keeps everything else for More', () => {
    const some = new Set<FeedKey>(['cook', 'quests', 'noticed', 'power', 'stats']);
    const { now, more } = feedOrder({ appMinutes: 8 * 60, present: some, newInsight: true });
    expect(now).toEqual(['cook', 'noticed', 'quests']);
    expect(more).toEqual(['power', 'stats']);
    expect([...now, ...more].sort()).toEqual([...some].sort());
  });

  it('puts the plant garden after the cook card in the morning and after the quests at midday (Stage 43)', () => {
    const garden = new Set<FeedKey>(['cook', 'garden', 'quests', 'stats']);
    expect(feedOrder({ appMinutes: 8 * 60, present: garden, newInsight: false }).now).toEqual(['cook', 'garden', 'quests']);
    expect(feedOrder({ appMinutes: 13 * 60, present: garden, newInsight: false }).now).toEqual(['quests', 'garden', 'cook']);
    expect(feedOrder({ appMinutes: 23 * 60, present: garden, newInsight: false }).more).toEqual(['stats']);
  });
});
