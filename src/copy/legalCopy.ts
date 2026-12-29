// Privacy policy and terms of use (Stage 42), in plain words. One source for
// the in-app screens (/privacy, /terms) and the public pages on the web link
// (scripts/legal/build-pages.ts), so they can never say different things.
// Pure data: no imports, so the page builder can read it outside the app.
//
// Every line here describes what the code really does. Change the code, change
// this, and move UPDATED.

export interface LegalPromise {
  key: string;
  title: string;
  body: string;
}

export interface LegalSection {
  key: string;
  title: string;
  points: readonly string[];
}

export interface LegalDoc {
  kicker: string;
  title: string;
  intro: string;
  promises: readonly LegalPromise[];
  sections: readonly LegalSection[];
}

const UPDATED = 'Updated December 25, 2026';

const privacy: LegalDoc = {
  kicker: 'Privacy policy',
  title: 'Your data, in plain words',
  intro:
    'Net AI keeps what you log so it can build your day around protein and energy. Here is what it keeps, where it goes, and how to wipe it.',
  promises: [
    { key: 'sold', title: 'Never sold', body: 'No ads and no data brokers. What you log is never sold or rented.' },
    { key: 'photos', title: 'Photos stay with you', body: 'The AI reads a meal photo once. The copy you keep is on your phone, never on Net AI\'s servers.' },
    { key: 'health', title: 'Health stays home', body: 'Steps and sleep from Apple Health or Health Connect never leave your phone.' },
    { key: 'wipe', title: 'Wipe it in two taps', body: 'Delete account in Settings erases your account and everything in it.' },
  ],
  sections: [
    {
      key: 'tell',
      title: 'What you tell Net AI',
      points: [
        'Your plan: birth date, sex (or prefer not to say), height, weight, activity level, pace, whether you want to lose, keep or gain weight, and whether you are pregnant or breastfeeding. It sets your protein and energy targets.',
        'Make it yours, all optional: a first name for greetings, what matters most to you, an eating style and foods you avoid.',
        'Sign-in: your email address when you use email, Apple or Google. A guest has no email at all.',
      ],
    },
    {
      key: 'log',
      title: 'What you log',
      points: [
        'Meals with their names, portions, calories and protein, and when you ate them.',
        'Workouts, swaps, your cookbook, streak freezes, milestones and crews.',
        'All of it is stored on Net AI\'s server so it is there on any phone you sign in on.',
      ],
    },
    {
      key: 'ai',
      title: 'What the AI sees',
      points: [
        'Photo scans, Menu Scan, Talk to log, Ask Coach, Eating out, Recipe from a link, Swap It, What fits next, Meal ideas and Workout ideas send what you asked about to Claude, an AI made by Anthropic.',
        'Along with it goes what the answer needs to fit you, like your targets, what you have logged today and your eating style. When your plan says you are pregnant or breastfeeding, that goes too, so it only suggests food that is safe for you. Your name and email are never sent.',
        'A photo you scan is shrunk on your phone and read once. Net AI\'s servers never store it. Photos of a menu are erased from the app as soon as the menu is read or you leave.',
        'Talk to log: your phone turns your voice into text (Apple speech on iPhone, Google speech on Android). Only the text reaches Net AI.',
        'Recipe from a link: Net AI\'s server opens the link to read the recipe.',
      ],
    },
    {
      key: 'phone',
      title: 'What stays on your phone',
      points: [
        'Steps and sleep from Apple Health or Health Connect. Net AI only reads them, and never uploads them.',
        'Your meal photos: the latest 500, so your meals show the real thing. They never go in a share picture, a report or a crew, and they are not counted in usage notes. The restaurant finish, which shows your food on a white plate the app draws, or cleans up your own plate, runs on your phone too, with no AI. Delete one or all of them, or stop keeping them, under Your plates in Settings. If your phone makes its own backup, your photos can be part of that backup.',
        'What you fix after a photo scan: what the scan said, and the name, size and numbers you logged instead, so the next photo of the same meal comes up right. None of it is ever sent, not to the AI and not as a usage event. See the list or forget any of it under What I\'ve learned.',
        'The last menu you scanned: its dishes stay until the day ends at 2am, so you can open it again. Which dishes were on it is never a usage event.',
        'Ask Coach chats and what the coach remembers about you. Turn off Let the coach remember any time, and it keeps and sends nothing new.',
        'Feel checks (energy, mood and tummy) and Food and feel lab experiments. If you ask Coach something, it also sees your lab experiment and your clearest pattern, never the checks themselves.',
        'The feel-good check-in: how you slept, your energy, mood, stress, tummy and cravings, the help you asked for, and how often your meals bring iron, calcium and fiber. Your answers are never sent, not even as a usage event. If you ask Coach something, it only learns your clearest food and feel pattern, never the answers. If you follow your cycle or chose help with perimenopause, the check-in also asks how your body feels, and that answer is kept with it. Foods for today can write a question for Coach, and it goes only if you send it.',
        'Time for you: which kind things you did, the days you took a slow breath, and the good things you write down. None of it is ever sent, not to Coach and not as a usage event.',
        'Numbers off, hunger and fullness ratings, and the gentle check that notices a few light days in a row. If you ask Coach something, it only learns that numbers are off or that it should go easy.',
        'The GLP-1 companion: that you take one, how and on which day, your tummy checks and your shields. None of it is ever sent, not even as a usage event. If you ask Coach something, it only learns how you take it, where you are in your week and how your tummy is today. Never a dose.',
        'Your cycle: the days your periods started, your cycle and period lengths, and how you felt each day. None of it is ever sent, not even as a usage event. If you ask Coach something, it only learns your cycle day, your phase and how your body feels today. Never the dates. The quiet note before your period, if you turn it on, is set on your phone and never says what it is about.',
        'Perimenopause: your hot flashes, night sweats, achy joints and foggy days, and whether a day had caffeine, alcohol or spicy food. Your phone compares the days and looks at the names of the meals you logged. None of it is ever sent, not to Coach and not as a usage event.',
        'Pregnancy and a new baby: your due date, the day your baby was born, and how your body feels. None of it is ever sent, not to Coach and not as a usage event. What you look up in "Is it safe to eat?" is not kept at all. Your plan does say that you are pregnant or breastfeeding, and your numbers for the day have room for it. If you tell the page that a pregnancy ended, the date and your answers are erased.',
        'Moves for you: what a workout goes easy on (like your knees or a C-section), what you have at home, and whether your doctor said yes, and the days you would rather rest or move. Your phone puts your workout together from that, your stage and how today feels. None of it is ever a usage event. If you have the AI make new ones, it only hears which moves to leave out, what you have at home, what you type, and what your plan says. A workout you finish is saved like any other, under a name that says nothing about your stage.',
        'Meals for you: what you leave out for now, the dishes you picked, the plates for each day and which of them are on your shopping list. Your phone puts your day and your gentle week together from that, your stage, your moves, how today feels and what your week and your table already say. None of it is ever sent, and none of it is ever a usage event. If you have the AI make new ones, it hears the meal, the kind of food, how you eat and what your plan says, never your dates or what you leave out for now. Each dish it makes is checked on your phone.',
        'The page for your doctor: what you want help with, your questions, what you take, and what you noted about your cycle, your body and your days. Your phone puts it together, and none of it is ever sent, not to Coach and not as a usage event. It leaves your phone only when you share it, print it or hand it over, and you choose what is on it.',
        'Dinner is handled: who is at your table, how many of them are kids, whether one is little or picky, what they always eat, what someone leaves out, and what you keep at home. None of it is ever sent, not to Coach and not as a usage event. The only thing counted is that a dinner was planned.',
        'Today\'s gift: the small thing it asked for each day, and the food cards you found. The list never leaves your phone. A usage event says that a gift was earned or opened, and which small thing it was. If it was your dinner, nothing says so.',
        'Why do I feel like this?: what you said may be behind a rough day, and what you said is not. Your phone looks at the answers, meals, workouts and dates it already has. None of it is ever sent, not to Coach and not as a usage event. The page can write a question for Coach, and it goes only if you send it.',
        'Test this for 7 days: the small change you picked, the days you did it, and what your check-ins said about it. None of it is ever sent, not to Coach and not as a usage event. The daily note, if you turn it on, is set on your phone and never says what you are testing.',
        'Recovery days and the muscle streak: the weeks you locked in, and the days your recharge and muscle days were celebrated. None of it is ever sent, not even as a usage event. If you ask Coach something, it only learns why today is a recovery day and how your muscle streak is going. Never your hours of sleep.',
        'Protein per dollar: the pack prices you set on the protein shelf. None of it is ever sent, not even as a usage event. Every price is worked out on the phone.',
        'Reminders, timers, the home screen widget and the Lock Screen cook-along all run on the phone.',
      ],
    },
    {
      key: 'plus',
      title: 'If you get Net AI Plus',
      points: [
        'Apple or Google takes the payment. Net AI never sees your card or your store account.',
        'RevenueCat connects the app to the App Store and Google Play. It keeps your purchases and basic device details under your Net AI account number, never your name or email, and tells Net AI\'s server about each purchase, renewal and cancellation.',
        'Net AI keeps whether you are on Plus, your price step, a price drop you claimed and how many months you have paid, so your price keeps dropping.',
        'Usage notes include opening the Plus screen, starting Plus, claiming a price drop and each paid month. Never what you paid.',
        'Delete account erases this and asks RevenueCat to forget your purchases. It does not cancel Plus: cancel it in your App Store or Google Play settings.',
        'Invite friends: Net AI keeps your invite code, which account opened it and when, and the months of Plus it gave. Someone you invite shows up only as "Friend 1", with how many days they logged a meal, up to 3. Never their name or what they ate, and they never see yours.',
      ],
    },
    {
      key: 'crew',
      title: 'What your crew sees',
      points: [
        'Protein progress, streaks and levels. Never calories, weight or what you ate.',
        'Crews are invite only, and you can leave one any time.',
      ],
    },
    {
      key: 'usage',
      title: 'How the app gets better',
      points: [
        'Net AI notes which features get used, like a meal logged or a badge earned, tied to your account.',
        'These notes stay on Net AI\'s own server. No ad networks, no advertising IDs and no tracking across other apps.',
      ],
    },
    {
      key: 'helpers',
      title: 'Who helps run Net AI',
      points: [
        'Supabase hosts the database and sign-in.',
        'Anthropic reads AI requests.',
        'Open Food Facts looks up barcodes. Only the barcode is sent.',
        'Apple and Google handle Sign in with Apple, Google sign-in and speech for Talk to log.',
        'Cart Run opens a grocery store in your browser with the items you picked. Net AI sends the store nothing else.',
        'RevenueCat connects Net AI Plus to the App Store and Google Play, where Apple and Google take the payment.',
        'Each of these handles what it receives under its own terms.',
      ],
    },
    {
      key: 'controls',
      title: 'Your controls',
      points: [
        'Change anything in your plan from Settings.',
        'Delete account erases your account and everything Net AI keeps for it on the server, then clears this phone, your meal photos included. It cannot be undone.',
        'Reminders, sounds, meal photos, the coach\'s memory and Apple Health or Health Connect can each be turned off any time.',
      ],
    },
    {
      key: 'adults',
      title: 'For adults',
      points: ['Net AI is for people 18 and older, and setup stops for anyone younger.'],
    },
  ],
};

const terms: LegalDoc = {
  kicker: 'Terms of use',
  title: 'The deal, in plain words',
  intro: 'Net AI is here to help you eat for energy and strength. Using it means you agree to these terms.',
  promises: [
    { key: 'estimates', title: 'Estimates, not advice', body: 'Net AI gives estimates, not medical advice. Your doctor knows your health.' },
    { key: 'adults', title: 'For adults', body: 'You need to be 18 or older to use Net AI.' },
    { key: 'kind', title: 'Crews are for cheering', body: 'High fives only. No harassment, no spam.' },
    { key: 'yours', title: 'Yours stays yours', body: 'What you log belongs to you. Delete it any time.' },
  ],
  sections: [
    {
      key: 'health',
      title: 'Your health comes first',
      points: [
        'Net AI gives estimates, not medical advice. Calories, protein, burn and targets are estimates and can be off.',
        'If you have a medical condition, are pregnant or breastfeeding, or have had a hard time with food, talk to a doctor or registered dietitian before changing how you eat.',
        'Workout ideas are suggestions. Warm up, go at your own pace, and stop if something hurts.',
        'In an emergency, call your local emergency number.',
      ],
    },
    {
      key: 'ai',
      title: 'AI can get it wrong',
      points: [
        'Photo scans, Talk to log, Ask Coach and the other AI features can make mistakes. Check before you log.',
        'With allergies, always read the label. AI can miss an ingredient even when you told it what you avoid.',
      ],
    },
    {
      key: 'account',
      title: 'Your account',
      points: [
        'Keep your sign-in to yourself. You are responsible for what happens on your account.',
        'A guest account lives on one phone. Sign up to keep it if you switch phones.',
        'You can stop using Net AI and delete your account any time from Settings.',
      ],
    },
    {
      key: 'fair',
      title: 'Fair use',
      points: [
        'AI features have daily limits so they stay fast for everyone.',
        'Use Net AI for yourself. Don\'t try to break it, copy it, overload it or get into anyone else\'s account.',
        'Net AI may pause an account that breaks these terms.',
      ],
    },
    {
      key: 'plus',
      title: 'Net AI Plus',
      points: [
        'Plus is a monthly subscription that gives more AI uses each day. Logging, streaks, search, barcode, Progress and crews stay free.',
        'The price drops each month you stay, down to its lowest price from month 6, which you keep for as long as you stay. The app shows every month\'s price in your currency before you buy.',
        'Each price drop is claimed in the app and starts at your next renewal. A drop you have not claimed stays yours to claim later.',
        'Paid months count toward your price even if you leave and come back. Free trial days do not count as a paid month.',
        'A first-time subscriber may get a free trial. When it ends, Plus renews at the price shown unless you cancel at least 24 hours before.',
        'Plus renews automatically every month until you cancel. Cancel any time in your App Store or Google Play settings. Deleting your account or the app does not cancel it.',
        'Apple or Google bills you under their own terms, and handles refunds and billing questions.',
      ],
    },
    {
      key: 'links',
      title: 'Other sites',
      points: [
        'Grocery stores, recipe sites and videos you open from Net AI have their own terms and prices. Net AI doesn\'t control them.',
      ],
    },
    {
      key: 'changes',
      title: 'Changes',
      points: [
        'Features change as Net AI grows. When these terms change, the date at the top changes too.',
        'Net AI is offered as is. To the extent the law allows, it isn\'t liable for losses from using it.',
      ],
    },
  ],
};

export const legalCopy = {
  updated: UPDATED,
  privacy,
  terms,
  shortVersion: 'The short version',
  pointCount: (n: number) => (n === 1 ? '1 point' : `${n} points`),
  caughtUp: "You're all caught up",
  contact: (email: string) => `Questions or a request about your data? Email ${email}.`,
  readOnWeb: 'Open on the web',
  seePrivacy: 'Privacy policy',
  seeTerms: 'Terms of use',
  back: 'Back',
  expand: (title: string) => `Show ${title}`,
  collapse: (title: string) => `Hide ${title}`,
  details: 'The details',
  showAll: 'Show all',
  hideAll: 'Hide all',
  agree: 'By continuing you agree to the',
  and: 'and',
} as const;
