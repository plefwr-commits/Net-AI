// Stage 40: Chef mode on the Lock Screen (a Live Activity on iPhone, a
// notification that stays put on Android). Its layouts run on their own in the
// phone's widget host, so every word is sent to them as props. en-US.ts
// re-exports this as copy.cookAlong, so the copy rules check every line here.

const grams = (n: number) => `${Math.round(n)}g`;

export const cookAlongCopy = {
  title: 'Chef mode',
  stepOf: (n: number, total: number) => `Step ${n} of ${total}`,
  /** The Dynamic Island's short form. */
  stepShort: (n: number, total: number) => `${n}/${total}`,
  lastStep: 'Last step!',
  protein: (g: number) => `+${grams(g)} protein`,
  proteinShort: (g: number) => `+${grams(g)}`,
  /** Over the countdown. */
  timer: 'Timer',
  paused: 'Paused',
  timeUp: "Time's up!",
  /** Android can't tick a countdown, so it says when the timer ends. */
  doneAt: (clock: string) => `Timer done at ${clock}`,
  pausedAt: (time: string) => `Timer paused at ${time}`,
  timeUpLine: "Time's up! Check it.",
  plated: 'Plated!',
  platedLine: (g: number) => `Log it for +${grams(g)} protein`,
  /** In Chef mode, while it's showing. */
  liveIos: 'Live on your Lock Screen',
  liveAndroid: 'Live in your notifications',
  liveHint: 'Lock your phone. Your step and timer keep going there.',
} as const;
