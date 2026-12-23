// Women part 2: one kind thing a day, a breath with the flower, and one good
// thing to keep. Plain data and small functions, no imports. Every function takes
// plain numbers or strings (the copy guard calls them that way).
//
// Written like a good friend talks: short, warm, never a chore, never about eating
// less, weight or looks. Breathing is a quiet minute, not a treatment for anything.

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const kindCopy = {
  // ---------- the page
  title: 'Time for you',
  line: 'Small things, all for you. Do one, do none, come back whenever.',
  rowLine: 'Slow breaths, one kind thing, and good things to keep.',

  // ---------- one kind thing
  kindTitle: 'One kind thing',
  things: {
    water: { title: 'Pour yourself a big glass of water', line: 'Sip it slowly, before the next thing starts.' },
    sun: { title: 'Step outside for five minutes', line: "Daylight on your face. You don't need to go anywhere." },
    shoulders: { title: 'Roll your shoulders ten times', line: "Then let them drop. They've been carrying a lot." },
    friend: { title: 'Text someone who makes you laugh', line: 'One line is plenty.' },
    song: { title: 'Play a song you loved at 16', line: 'All the way through, as loud as you like.' },
    list: { title: 'Cross one thing off without doing it', line: 'Some things on the list never needed doing.' },
    no: { title: 'Say no to one small thing', line: '"I can\'t this time" is a whole sentence.' },
    warmDrink: { title: 'Make something warm to drink', line: 'Hold the cup with both hands for a minute first.' },
    hands: { title: 'Rub cream into your hands', line: 'Slowly, like you have all afternoon.' },
    phoneAway: { title: 'Put your phone in another room', line: 'Twenty minutes. Everyone will manage.' },
    bedEarly: { title: 'Get into bed 15 minutes early', line: 'The dishes will still be there tomorrow. Let them.' },
    shower: { title: 'Take a long, warm shower', line: 'Longer than you need. Lock the door.' },
    lieDown: { title: 'Lie down for ten minutes', line: "Feet up, eyes closed. It's rest even if you don't sleep." },
    sitDown: { title: 'Eat your next meal sitting down', line: 'Not at the counter, not over the sink. You get a chair too.' },
    help: { title: 'Ask someone to do one thing for you', line: 'People who love you like being asked.' },
    tellThem: { title: 'Tell someone what you love about them', line: "It'll make two people's day." },
    likeAFriend: { title: 'Talk to yourself like a friend', line: 'What would you say to a friend who had your day?' },
    window: { title: 'Open a window', line: 'Stand there for a minute and do nothing else.' },
    corner: { title: 'Clear one small corner', line: 'Just the chair, or just the sink. Then stop.' },
    pretty: { title: "Put something pretty where you'll see it", line: 'A flower, a photo, your favorite mug.' },
    photo: { title: 'Find a photo that makes you smile', line: 'Look at it for longer than a second.' },
    lowLight: { title: 'Turn off the big light', line: 'One small lamp or a candle. Your evening just got softer.' },
    softClothes: { title: 'Put on your softest clothes', line: 'The day is done asking things of you.' },
    walk: { title: 'Walk around the block', line: 'Slow counts. So does stopping to pet a dog.' },
    carMinute: { title: 'Take one extra minute in the car', line: 'Before you go in. That minute is yours.' },
    twoPages: { title: 'Read two pages of anything', line: 'Two is enough. More is a bonus.' },
    silly: { title: 'Watch something silly', line: "Five minutes, just because it's fun." },
    doneList: { title: 'Write down three things you did today', line: 'Small ones count. You did more than you think.' },
  },
  did: 'I did this',
  another: 'Another idea',
  doneTitle: 'That was for you',
  doneLines: ["You're worth the five minutes.", 'More of that, please.', 'Good. You look after everyone else too.'],
  undo: "I haven't yet",
  open: 'Time for you',

  // ---------- the bouquet
  bouquetTitle: "This week's bouquet",
  bouquetEmpty: 'A kind thing, a slow breath or a good thing adds a flower.',
  bouquetLine: (n: number) => (n >= 7 ? 'Seven flowers. What a week you gave yourself.' : `${n} ${plural(n, 'flower', 'flowers')} so far. Days off are fine too.`),
  bouquetLabel: (n: number) => (n === 0 ? 'No flowers yet this week' : `A bouquet with ${n} ${plural(n, 'flower', 'flowers')}`),
  pastTitle: 'Earlier bouquets',
  pastWeek: (date: string) => `Week of ${date}`,
  flowerAdded: "There's a new flower in your bouquet.",

  // ---------- breathing
  breatheTitle: 'Breathe with the flower',
  breatheLine: 'In as it opens, out as it closes. The out breath is the long one.',
  breatheCard: 'Half a minute, two or three. Good for a hard moment, or before sleep.',
  breaths: {
    quick: { title: 'Three slow breaths', detail: 'Half a minute, anywhere.' },
    settle: { title: 'Settle down', detail: "Two minutes, when it's all a lot." },
    sleep: { title: 'Before sleep', detail: 'Three minutes, lights low.' },
  },
  shorter: 'Shorter breaths',
  shorterDetail: "Three seconds in, four out. Easier when you're pregnant or stuffed up.",
  dizzy: 'Breathe gently, never forced. If you feel dizzy, stop and go back to your normal breath.',
  start: 'Start',
  ready: 'Drop your shoulders',
  in: 'Breathe in',
  out: 'Breathe out',
  roundOf: (n: number, of: number) => `Breath ${n} of ${of}`,
  stop: 'Stop here',
  finished: {
    quick: { title: 'Three breaths, all yours', line: 'You can do that any time, anywhere. Nobody will even notice.' },
    settle: { title: 'Two minutes, just for you', line: 'The day is the same size. You have a little more room in it.' },
    sleep: { title: "That's enough for today", line: 'Put the phone down now. Sleep well.' },
  },
  done: 'Done',
  again: 'Again',
  /** On a hard answer in the check-in. */
  breatheLink: 'Take three slow breaths',

  // ---------- one good thing
  noteTitle: 'One good thing',
  noteLine: "From today, big or tiny. We'll bring it back on a day you need it.",
  notePlaceholder: 'The coffee was still hot',
  noteLabel: 'One good thing from today',
  noteSave: 'Keep it',
  noteSaved: 'Kept for you',
  noteChange: 'Change it',
  noteLink: 'Write down one good thing',
  notesTitle: 'Good things you kept',
  notesMore: (n: number) => `See ${n} more`,
  noteDelete: 'Delete',
  noteDeleteSure: 'Yes, delete it',
  noteDeleteLabel: (note: string) => `Delete "${note}"`,
  noteCancel: 'Never mind',
  backTitle: 'You kept this for a day like today',
  backFrom: (date: string) => `From ${date}`,

  support: 'Talk to someone',
  supportLine: 'Real people, day and night.',
  privateNote: 'All of this is only on your phone. We never see it.',
} as const;
