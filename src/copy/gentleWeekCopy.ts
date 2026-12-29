// Her stage: a gentle week that puts her moves and her plates together, for a
// pregnancy, the first year with a baby, and perimenopause and after. Every
// function takes plain numbers or strings (the copy guard calls them that way).
//
// A day that goes another way is never something she missed: nothing here counts
// days, keeps a row of them going, or says she is behind.

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const gentleWeekCopy = {
  title: 'Your gentle week',
  /** After "22 weeks pregnant.", or on its own. */
  summary: (strong: number, softer: number, rest: number) => {
    if (strong + softer === 0) return 'A week to rest, with plates that build you up.';
    const parts = [
      strong > 0 ? `${strong} strong ${plural(strong, 'day', 'days')}` : null,
      softer > 0 ? `${softer} ${strong > 0 ? plural(softer, 'softer one', 'softer ones') : plural(softer, 'soft day', 'soft days')}` : null,
      rest > 0 ? `${rest} to rest` : null,
    ].filter((p) => p !== null);
    return `${[parts.slice(0, -1).join(', '), parts.at(-1)].filter(Boolean).join(' and ')}, with plates to match.`;
  },

  // ---------- the ways in
  rowLine: 'Moves and meals for the next seven days.',
  stripLabel: (today: string, next: string) => `Your gentle week. Today: ${today}. Tomorrow: ${next}.`,

  // ---------- a day
  restDay: 'A day to rest',
  callDay: 'Rest today',
  minutes: (name: string, minutes: number) => `${name}, ${minutes} min`,
  dinner: (dish: string) => `Dinner: ${dish}`,
  done: 'You moved',
  open: 'Show the day',
  /** The one reason a day looks the way it does. */
  why: {
    strong: 'More protein on these plates, to help your muscles build.',
    softer: 'A softer day, so your body can build on the strong ones.',
    soft: 'A few easy minutes are plenty.',
    rest: 'Quick plates, so the kitchen rests too.',
    first: 'The first week is for rest, food and your baby.',
  },
  movesLike: (list: string) => `In it: ${list}.`,
  seeMoves: "Open today's moves",
  restInstead: 'Rest this day instead',
  moveInstead: 'I would rather move',
  nowRest: 'Rest it is. The rest of the week moved along with you.',
  nowMove: 'Moves it is. The rest of the week moved along with you.',

  // ---------- the food
  shop: 'Shop for the next 3 days',
  shopRest: 'Add the rest of the week',
  freeze: 'Freeze any chicken, meat or fish you will not cook in the next day or two.',
  /** On the shopping list, after "For". */
  listName: 'your gentle week',

  owed: 'Nothing here is owed. If a day goes another way, the week simply moves along.',
  notAdvice: 'General guidance, not medical advice. Your doctor or midwife knows you best.',
};
