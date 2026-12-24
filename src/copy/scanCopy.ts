// The photo scan's answer, made right: bigger or smaller, the name and the
// numbers, and what the phone remembers for next time. Spanish: es/scanCopy.ts.

export const scanCopy = {
  // ---------- On the confirm step
  edit: 'Edit',
  editLabel: 'Fix the name or the numbers',
  editLabelQuiet: 'Fix the name',
  sizeTitle: 'Is the size right?',
  smaller: 'Smaller',
  bigger: 'Bigger',
  /** Also goes after a portion that has no weight ("1 bowl, a bit bigger"). */
  compared: {
    half: 'half the size',
    smaller: 'a bit smaller',
    same: 'just right',
    bigger: 'a bit bigger',
    muchBigger: 'much bigger',
    twice: 'twice the size',
  },
  sizeNow: {
    half: 'Half the size',
    smaller: 'A bit smaller',
    same: 'Just right',
    bigger: 'A bit bigger',
    muchBigger: 'Much bigger',
    twice: 'Twice the size',
  },
  had: 'How much did you have?',
  hadAll: 'All',
  hadTwice: 'Twice',
  willRemember: "I'll remember this for next time.",

  // ---------- When it remembered
  changed: (seen: string) => `Last time, you changed "${seen}" to this.`,
  same: 'Just as you logged it last time.',
  sameSize: 'Set to the size you picked last time.',
  useScan: "Use today's scan instead",
  fromLast: 'From last time',

  // ---------- Fixing the name or the numbers
  fixTitle: 'Make it right',
  fixLine: 'Change what the scan got wrong. Your numbers always win.',
  fixLineQuiet: 'Change what the scan got wrong.',
  fixName: 'What it is',
  fixDone: 'Done',

  // ---------- On "What I've learned"
  listTitle: 'Your photo fixes',
  listLine: 'Take a photo of one of these again, and it comes up the way you fixed it.',
  scannedAs: (seen: string) => `The scan said "${seen}"`,
  yourNumbers: 'With your numbers',
  versusScan: {
    half: 'Half the size the scan says',
    smaller: 'A bit smaller than the scan says',
    same: 'Just as the scan says',
    bigger: 'A bit bigger than the scan says',
    muchBigger: 'Much bigger than the scan says',
    twice: 'Twice the size the scan says',
  },
  forget: (name: string) => `Forget the fix for ${name}`,
  showAll: (n: number) => `Show all ${n}`,
};
