// Menu Scan's words. What a dish has is always "about" or an estimate, and no
// dish is ever called safe, healthy or free of anything. Spanish: es/menuCopy.ts.

import { formatNumber } from './format.ts';

const range = (low: number, high: number) => (low === high ? formatNumber(high) : `${formatNumber(low)} to ${formatNumber(high)}`);

/** On a row, so a line never ends in the middle of a range. */
const together = (text: string) => text.replaceAll(' ', '\u00a0');

export const menuCopy = {
  // ---------- The switch on Log food's camera
  switchLabel: 'What to photograph',
  mealPhoto: 'Meal photo',
  scan: 'Scan a menu',
  // ---------- Taking the pages
  title: 'Scan a menu',
  line: 'See three dishes that suit today, then the whole menu.',
  hint: 'Fit one page in the frame',
  shoot: 'Photograph this page',
  page: (n: number) => `Page ${n}`,
  removePage: (n: number) => `Take out page ${n}`,
  addPage: 'Add a page',
  pagesLine: 'Up to 3 pages. However many, it counts as one scan.',
  read: 'Read the menu',
  backToPages: "That's every page",
  last: 'Your last menu',
  lastLine: (dishes: number) => `${dishes === 1 ? '1 dish' : `${formatNumber(dishes)} dishes`}, here until the day ends`,
  // ---------- Reading them
  reading: ['Reading the menu', 'Finding every dish', 'Working out the protein', 'Picking three for today'],
  readingSlow: 'A long menu takes a little longer',
  stop: 'Stop',
  // ---------- When it didn't work
  notMenu: "That doesn't look like a menu. Try another photo.",
  unreadable: 'That was too blurry or dark to read',
  unreadableDetail: "Hold still, get closer and find more light. It didn't use up a scan.",
  retake: 'Take it again',
  failed: "Couldn't read the menu just now",
  failedDetail: "Your photos are still here, and it didn't use up a scan. Check your connection.",
  tryAgain: 'Try again',
  startOver: 'Start over',
  brokenDetail: 'Take another one, or pick one from your phone.',
  searchInstead: 'Search for a food instead',
  // ---------- Three for today
  kicker: 'From this menu',
  picksTitle: 'Picked for today',
  need: (g: number) => `${formatNumber(g)}g protein to go today.`,
  needDone: "Today's protein is already in, so pick what sounds good.",
  needQuiet: 'The most protein comes first.',
  suits: "Dishes that clearly don't fit how you eat are only in the full menu.",
  careful: 'Raw fish, cold deli meat and runny eggs stay out of these picks. Ask for meat and eggs cooked through.',
  noPicks: 'No clear pick on this one. Every dish is below.',
  noPicksCareful: 'I found nothing on this menu to suggest. Ask what they can cook through for you.',
  turnOver: 'Tap to turn it over',
  best: 'Best match',
  adds: (g: number) => `Adds about ${formatNumber(g)}g protein`,
  covers: (g: number) => `About ${formatNumber(g)}g protein, all you still need today`,
  over: "Goes over today's max",
  logThis: 'Log this',
  // ---------- A dish's numbers
  proteinRange: (low: number, high: number) => `${range(low, high)}g`,
  caloriesRange: (low: number, high: number) => range(low, high),
  protein: 'protein',
  calories: 'calories',
  rowProtein: (low: number, high: number) => `${together(range(low, high))}g protein`,
  rowCalories: (low: number, high: number) => together(`${range(low, high)} cal`),
  estimate: 'Estimate',
  fromMenu: 'From the menu',
  /** On a row of the full menu, where both numbers share a line. */
  printedShort: 'Calories from the menu, protein estimate',
  // ---------- What didn't make it
  badPage: {
    unreadable: (n: number) => `Page ${n} was too blurry or dark to read, so its dishes aren't here.`,
    notMenu: (n: number) => `Page ${n} doesn't look like a menu, so it isn't here.`,
    failed: (n: number) => `Page ${n} didn't load, so its dishes aren't here.`,
  },
  long: "This menu has more dishes than fit in one photo. Scan it in parts to see the rest.",
  // ---------- The full menu
  fullTitle: 'The full menu',
  find: 'Find a dish',
  none: 'No dish like that on this menu.',
  noHeading: 'More dishes',
  backToPicks: "Back to today's three",
  hardToRead: 'Hard to read, so check it',
  logged: 'Logged today',
  scanAnother: 'Scan another menu',
  allergens: 'Estimates only. Ask the restaurant about allergens.',
  // ---------- Logging one
  portion: '1 order',
  half: 'Half',
  whole: 'Whole',
  other: 'Other amount',
  printedCalories: 'Calories from the menu. The protein is an estimate.',
};
