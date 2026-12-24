import { dayPart, type FeedKey, feedOrder } from '@/home/feedOrder.ts';

const all = new Set<FeedKey>(['checkin', 'tonight', 'cook', 'gift', 'noticed', 'power', 'day', 'score', 'stats']);

describe("Home's Now feed (Stage 25)", () => {
  it('knows the part of the day (the app day starts at 2am)', () => {
    expect([7 * 60, 13 * 60, 19 * 60, 23 * 60, 25 * 60].map(dayPart)).toEqual(['morning', 'midday', 'evening', 'night', 'night']);
  });

  it("brings tonight's dinner to second place from 2pm, for the people who have it", () => {
    const afternoon = { appMinutes: 15 * 60, present: all, newInsight: false };
    expect(feedOrder(afternoon).now.indexOf('tonight')).toBe(feedOrder({ ...afternoon, dinnerTime: false }).now.indexOf('tonight'));
    expect(feedOrder({ ...afternoon, dinnerTime: true }).now[1]).toBe('tonight');
    expect(feedOrder({ ...afternoon, dinnerTime: true, present: new Set<FeedKey>(['tonight']) }).now).toEqual(['tonight']);
    expect(feedOrder({ ...afternoon, dinnerTime: true, present: new Set<FeedKey>(['checkin', 'gift']) }).now).not.toContain('tonight');
  });

  it('leads mornings with the check-in, evenings with tonight and the recap, nights with the recap', () => {
    expect(feedOrder({ appMinutes: 8 * 60, present: all, newInsight: false }).now).toEqual(['checkin', 'tonight', 'cook']);
    expect(feedOrder({ appMinutes: 13 * 60, present: all, newInsight: false }).now).toEqual(['checkin', 'tonight', 'gift']);
    expect(feedOrder({ appMinutes: 19 * 60, present: all, newInsight: false }).now).toEqual(['tonight', 'day', 'checkin']);
    expect(feedOrder({ appMinutes: 23 * 60, present: all, newInsight: false }).now).toEqual(['day', 'checkin', 'noticed']);
  });

  it('skips cards that are not there, moves a new insight to second, and keeps everything else for More', () => {
    const some = new Set<FeedKey>(['cook', 'gift', 'noticed', 'power', 'stats']);
    const { now, more } = feedOrder({ appMinutes: 8 * 60, present: some, newInsight: true });
    expect(now).toEqual(['cook', 'noticed', 'gift']);
    expect(more).toEqual(['power', 'stats']);
    expect([...now, ...more].sort()).toEqual([...some].sort());
  });

  it('leads with the get-ready list in the last days before a likely period, unless the day is a hard one (Better help 1)', () => {
    const cards = new Set<FeedKey>(['checkin', 'wrapped', 'cycle', 'kind', 'gift']);
    expect(feedOrder({ appMinutes: 13 * 60, present: cards, newInsight: false }).now[0]).toBe('wrapped');
    expect(feedOrder({ appMinutes: 13 * 60, present: cards, newInsight: false, periodSoon: true }).now[0]).toBe('cycle');
    expect(feedOrder({ appMinutes: 13 * 60, present: cards, newInsight: false, periodSoon: true, hardDay: true }).now.slice(0, 2)).toEqual(['kind', 'cycle']);
  });

  it('puts the plant garden after the cook card in the morning and after the gift at midday (Stage 43)', () => {
    const garden = new Set<FeedKey>(['cook', 'garden', 'gift', 'stats']);
    expect(feedOrder({ appMinutes: 8 * 60, present: garden, newInsight: false }).now).toEqual(['cook', 'garden', 'gift']);
    expect(feedOrder({ appMinutes: 13 * 60, present: garden, newInsight: false }).now).toEqual(['gift', 'garden', 'cook']);
    expect(feedOrder({ appMinutes: 23 * 60, present: garden, newInsight: false }).more).toEqual(['stats']);
  });

  it('puts the feel check after the gift by day and after the recap at night, and a waiting lab result jumps it to second (Stage 44)', () => {
    const cards = new Set<FeedKey>(['checkin', 'gift', 'feel', 'day', 'garden', 'stats']);
    expect(feedOrder({ appMinutes: 8 * 60, present: cards, newInsight: false }).now).toEqual(['checkin', 'garden', 'gift']);
    expect(feedOrder({ appMinutes: 8 * 60, present: cards, newInsight: false }).more[0]).toBe('feel');
    expect(feedOrder({ appMinutes: 13 * 60, present: cards, newInsight: false }).now).toEqual(['checkin', 'gift', 'feel']);
    expect(feedOrder({ appMinutes: 19 * 60, present: cards, newInsight: false }).now).toEqual(['day', 'feel', 'checkin']);
    expect(feedOrder({ appMinutes: 23 * 60, present: cards, newInsight: false }).now).toEqual(['day', 'feel', 'checkin']);
    expect(feedOrder({ appMinutes: 8 * 60, present: cards, newInsight: false, labReady: true }).now).toEqual(['checkin', 'feel', 'garden']);
    // Without the card, a ready result changes nothing.
    const none = new Set<FeedKey>(['checkin', 'gift', 'stats']);
    expect(feedOrder({ appMinutes: 8 * 60, present: none, newInsight: false, labReady: true }).now).toEqual(['checkin', 'gift', 'stats']);
  });

  it('puts the hunger and fullness card second at every part of the day (Stage 45)', () => {
    const cards = new Set<FeedKey>(['checkin', 'wrapped', 'fullness', 'day', 'gift', 'stats']);
    expect(feedOrder({ appMinutes: 8 * 60, present: cards, newInsight: false }).now).toEqual(['checkin', 'fullness', 'wrapped']);
    expect(feedOrder({ appMinutes: 13 * 60, present: cards, newInsight: false }).now).toEqual(['wrapped', 'fullness', 'checkin']);
    expect(feedOrder({ appMinutes: 19 * 60, present: cards, newInsight: false }).now).toEqual(['wrapped', 'fullness', 'day']);
    expect(feedOrder({ appMinutes: 23 * 60, present: cards, newInsight: false }).now).toEqual(['wrapped', 'fullness', 'day']);
    expect(feedOrder({ appMinutes: 13 * 60, present: new Set<FeedKey>(['fullness']), newInsight: false }).now).toEqual(['fullness']);
  });

  it('puts the GLP-1 shield card right after the fullness card, so it leads the feed (Stage 46)', () => {
    const cards = new Set<FeedKey>(['checkin', 'wrapped', 'glp1', 'day', 'gift', 'stats']);
    expect(feedOrder({ appMinutes: 8 * 60, present: cards, newInsight: false }).now).toEqual(['checkin', 'glp1', 'wrapped']);
    expect(feedOrder({ appMinutes: 13 * 60, present: cards, newInsight: false }).now).toEqual(['wrapped', 'glp1', 'checkin']);
    expect(feedOrder({ appMinutes: 19 * 60, present: cards, newInsight: false }).now).toEqual(['wrapped', 'glp1', 'day']);
    expect(feedOrder({ appMinutes: 23 * 60, present: new Set<FeedKey>([...cards, 'fullness']), newInsight: false }).now).toEqual(['wrapped', 'fullness', 'glp1']);
    expect(feedOrder({ appMinutes: 13 * 60, present: new Set<FeedKey>(['gift', 'stats']), newInsight: false }).now).not.toContain('glp1');
  });

  it('puts the cycle card right after the GLP-1 card (Stage 47)', () => {
    const cards = new Set<FeedKey>(['checkin', 'wrapped', 'cycle', 'day', 'gift', 'stats']);
    expect(feedOrder({ appMinutes: 8 * 60, present: cards, newInsight: false }).now).toEqual(['checkin', 'cycle', 'wrapped']);
    expect(feedOrder({ appMinutes: 13 * 60, present: cards, newInsight: false }).now).toEqual(['wrapped', 'cycle', 'checkin']);
    expect(feedOrder({ appMinutes: 19 * 60, present: new Set<FeedKey>([...cards, 'glp1']), newInsight: false }).now).toEqual(['wrapped', 'glp1', 'cycle']);
    expect(feedOrder({ appMinutes: 23 * 60, present: cards, newInsight: false }).now).toEqual(['wrapped', 'cycle', 'day']);
    expect(feedOrder({ appMinutes: 13 * 60, present: new Set<FeedKey>(['gift', 'stats']), newInsight: false }).now).not.toContain('cycle');
  });

  it('asks about extra help where the cycle card would be (women part 6)', () => {
    const cards = new Set<FeedKey>(['checkin', 'wrapped', 'help', 'day', 'gift', 'stats']);
    expect(feedOrder({ appMinutes: 8 * 60, present: cards, newInsight: false }).now).toEqual(['checkin', 'help', 'wrapped']);
    expect(feedOrder({ appMinutes: 13 * 60, present: cards, newInsight: false }).now).toEqual(['wrapped', 'help', 'checkin']);
    expect(feedOrder({ appMinutes: 23 * 60, present: cards, newInsight: false }).now).toEqual(['wrapped', 'help', 'day']);
  });

  it('puts a recovery day right after the cycle card, and the muscle streak right after the gift (Stage 48)', () => {
    const cards = new Set<FeedKey>(['checkin', 'wrapped', 'recovery', 'gift', 'muscle', 'day', 'stats']);
    expect(feedOrder({ appMinutes: 8 * 60, present: cards, newInsight: false }).now).toEqual(['checkin', 'recovery', 'wrapped']);
    expect(feedOrder({ appMinutes: 13 * 60, present: cards, newInsight: false }).now).toEqual(['wrapped', 'recovery', 'checkin']);
    expect(feedOrder({ appMinutes: 19 * 60, present: new Set<FeedKey>([...cards, 'cycle']), newInsight: false }).now).toEqual(['wrapped', 'cycle', 'recovery']);
    const midday = feedOrder({ appMinutes: 13 * 60, present: new Set<FeedKey>(['gift', 'muscle', 'feel', 'stats']), newInsight: false }).now;
    expect(midday).toEqual(['gift', 'muscle', 'feel']);
    for (const minutes of [8 * 60, 13 * 60, 19 * 60, 23 * 60]) {
      const order = feedOrder({ appMinutes: minutes, present: new Set<FeedKey>(['gift', 'muscle', 'stats']), newInsight: false });
      expect([...order.now, ...order.more]).toEqual(['gift', 'muscle', 'stats']);
    }
  });

  it('puts a price drop to claim second, at every part of the day, and nowhere when there is none (Stage 50)', () => {
    for (const minutes of [8 * 60, 13 * 60, 19 * 60, 23 * 60]) {
      const order = feedOrder({ appMinutes: minutes, present: new Set<FeedKey>(['checkin', 'wrapped', 'gift', 'stats', 'plus']), newInsight: false });
      expect(order.now[1]).toBe('plus');
      expect([...order.now, ...order.more].filter((k) => k === 'plus')).toHaveLength(1);
    }
    expect(feedOrder({ appMinutes: 8 * 60, present: new Set<FeedKey>(['plus']), newInsight: false }).now).toEqual(['plus']);
    const none = feedOrder({ appMinutes: 8 * 60, present: new Set<FeedKey>(['checkin', 'gift']), newInsight: false });
    expect([...none.now, ...none.more]).not.toContain('plus');
  });

  it("puts a first-week game that's just arrived first, at every part of the day (Stage 54)", () => {
    const cards = new Set<FeedKey>(['checkin', 'noticed', 'garden', 'gift', 'plus', 'stats']);
    for (const appMinutes of [8 * 60, 13 * 60, 19 * 60, 23 * 60]) {
      expect(feedOrder({ appMinutes, present: cards, newInsight: true, labReady: true, arrived: 'gift' }).now[0]).toBe('gift');
    }
    // Not there: nothing changes.
    const none = new Set<FeedKey>(['checkin', 'stats']);
    expect(feedOrder({ appMinutes: 8 * 60, present: none, newInsight: false, arrived: 'gift' })).toEqual(feedOrder({ appMinutes: 8 * 60, present: none, newInsight: false }));
  });

  it('puts one kind thing right after a recovery day, and first on a hard day (women part 2)', () => {
    const cards = new Set<FeedKey>(['checkin', 'wrapped', 'recovery', 'kind', 'gift', 'day', 'stats']);
    expect(feedOrder({ appMinutes: 8 * 60, present: cards, newInsight: false }).now).toEqual(['checkin', 'recovery', 'kind']);
    expect(feedOrder({ appMinutes: 19 * 60, present: cards, newInsight: false }).now).toEqual(['wrapped', 'recovery', 'kind']);
    expect(feedOrder({ appMinutes: 13 * 60, present: cards, newInsight: false, hardDay: true }).now).toEqual(['kind', 'wrapped', 'recovery']);
    // Ahead of a game that's just arrived, and without the card a hard day changes nothing.
    expect(feedOrder({ appMinutes: 13 * 60, present: cards, newInsight: false, hardDay: true, arrived: 'gift' }).now.slice(0, 2)).toEqual(['kind', 'gift']);
    const none = new Set<FeedKey>(['checkin', 'gift', 'stats']);
    expect(feedOrder({ appMinutes: 8 * 60, present: none, newInsight: false, hardDay: true }).now).toEqual(['checkin', 'gift', 'stats']);
  });

  it("keeps today's gift in view while there's something to do, first once it's ready, and out of the way once it's open (Rewards)", () => {
    const cards = new Set<FeedKey>(['checkin', 'wrapped', 'tonight', 'cook', 'garden', 'gift', 'kind', 'day', 'feel', 'noticed', 'stats']);
    for (const appMinutes of [8 * 60, 13 * 60, 19 * 60, 23 * 60]) {
      const at = { appMinutes, present: cards, newInsight: true };
      expect(feedOrder({ ...at, gift: 'todo' }).now).toContain('gift');
      expect(feedOrder({ ...at, gift: 'ready' }).now[0]).toBe('gift');
      // Kindness comes first on a hard day, and coming back before anything else.
      expect(feedOrder({ ...at, gift: 'ready', hardDay: true }).now.slice(0, 2)).toEqual(['kind', 'gift']);
      expect(feedOrder({ ...at, gift: 'ready', present: new Set<FeedKey>([...cards, 'comeback']) }).now.slice(0, 2)).toEqual(['comeback', 'gift']);
      const opened = feedOrder({ ...at, gift: 'opened' });
      expect(opened.now).not.toContain('gift');
      expect(opened.more[0]).toBe('gift');
      for (const gift of ['todo', 'ready', 'opened'] as const) {
        const { now, more } = feedOrder({ ...at, gift });
        expect([...now, ...more].sort()).toEqual([...cards].sort());
      }
    }
    const none = new Set<FeedKey>(['checkin', 'stats']);
    expect(feedOrder({ appMinutes: 8 * 60, present: none, newInsight: false, gift: 'ready' }).now).toEqual(['checkin', 'stats']);
  });
});
