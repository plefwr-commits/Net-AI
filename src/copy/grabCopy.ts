// Stage 38: Recipe from a link. en-US.ts re-exports this as copy.grab, so the
// copy rules check every line here too.

export const grabCopy = {
  /** On the Cookbook, in the coach, and in the phone's share sheet. */
  open: 'Recipe from a link',
  openDetail: 'TikTok, Instagram, YouTube or any recipe site',

  // ---------- Drop a link ----------
  kicker: 'Recipe grab',
  title: 'Drop a link, get the recipe',
  subtitle: "We pull out the recipe, count the protein and find easy ways to add more.",
  sites: { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube', pinterest: 'Pinterest', web: 'Any site' },
  /** A site's name in a sentence ("on TikTok", "on allrecipes.com"). */
  siteNames: { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube', pinterest: 'Pinterest', web: 'the web' },
  placeholder: 'Paste a link',
  inputLabel: 'Recipe link',
  paste: 'Paste',
  copiedHint: 'Got a link copied? Tap Paste.',
  detected: (site: string) => `${site} link, ready to grab`,
  notLink: "That doesn't look like a link yet.",
  go: 'Grab the recipe',
  textInstead: 'No link? Paste the caption or recipe',
  textTitle: 'Paste the recipe',
  textHint: "The caption, or the ingredients and steps, in any shape. We'll tidy it up.",
  textPlaceholder: 'Paste the caption or recipe here',
  textLabel: 'Recipe text',
  linkInstead: 'Paste a link instead',
  shareTip: 'Faster: in TikTok, Instagram, YouTube or Safari, tap Share, then Net AI.',
  back: 'Back',

  // ---------- Grabbing ----------
  reading: ['Opening the link', 'Finding the recipe', 'Counting the protein', 'Hunting for power-ups'],
  readingDone: 'Got it!',

  // ---------- The recipe ----------
  resultKicker: 'Recipe grabbed',
  fromAuthor: (author: string, site: string) => `From ${author} on ${site}`,
  fromSite: (site: string) => `From ${site}`,
  openOriginal: 'Open the original',
  builtFromDish: "The post showed the dish but not the recipe, so this is a classic take on it.",
  fromPage: "Straight from the page's own recipe and numbers.",
  limitPage: "Out of AI reads for today, so this is the page's own recipe. Power-ups are back tomorrow.",
  proteinBig: (g: number) => `${g}g`,
  perServing: 'protein a serving',
  serves: (n: number) => (n === 1 ? 'Serves 1' : `Serves ${n}`),
  minutes: (n: number) => (n >= 60 ? `${Math.floor(n / 60)} hr${n % 60 > 0 ? ` ${n % 60} min` : ''}` : `${n} min`),
  calories: (n: number) => `${n} cal a serving`,
  packed: 'Protein packed',
  headsUp: 'Heads up',
  powerTitle: 'Power it up',
  powerHint: 'Tap to add protein. The recipe changes with you.',
  powerUp: (name: string, g: number) => `${name} +${g}g`,
  powerUpStep: (how: string) => `Power-up: ${how}`,
  powerAdded: (g: number) => `+${g}g protein from power-ups`,
  ingredients: 'Ingredients',
  powered: 'Power-up',
  steps: 'Steps',
  moreSteps: (n: number) => (n === 1 ? '+1 more step in Chef mode' : `+${n} more steps in Chef mode`),
  stepsCount: (n: number) => (n === 1 ? '1 step, timers built in' : `${n} steps, timers built in`),
  cookIt: 'Cook it',
  save: 'Save to Cookbook',
  saved: 'Saved to your Cookbook!',
  savedLine: (n: number) => (n === 1 ? 'Your first grabbed recipe. Cook it any time.' : `That's ${n} grabbed recipes in your Cookbook.`),
  openCookbook: 'Open your Cookbook',
  shop: 'Add the ingredients to your shopping list',
  logServing: 'Already made it? Log a serving',
  logged: 'Logged!',
  another: 'Grab another recipe',

  // ---------- When it doesn't work ----------
  unreadableTitle: "That link wouldn't open up",
  unreadable: (site: string) => `${site} keeps that one locked. Paste its caption or recipe and we'll grab it from there.`,
  notFoodTitle: 'No recipe in that one',
  notFood: 'Try a link to a recipe video, post or page.',
  failedTitle: "Couldn't grab it right now",
  failed: 'Give it another try in a bit. Your meal ideas are ready to cook right now.',
  toIdeas: 'See meal ideas',
  limitTitle: 'Out of AI reads for today',
  limit: "You've hit today's AI limit. Your Cookbook and the meal ideas still work.",
  guestLimit: 'Sign up free to keep grabbing recipes.',
  tryAgain: 'Try again',
  sharedNothing: "Nothing to grab in what was shared. Paste a link instead.",

  // ---------- Ask Coach ----------
  coachLink: "That looks like a recipe link! Want me to grab it? I'll count the protein and find power-ups.",
  coachAction: 'Grab this recipe',
};
