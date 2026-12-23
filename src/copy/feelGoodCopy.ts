// Women part 1: feel-good tracking, foods for today, iron and calcium and fiber,
// and the pages of extra help. Plain data and small functions, no imports.
// Every function takes plain numbers or strings (the copy guard calls them that way).
//
// Food is offered, never prescribed: nothing here says a food fixes or treats
// anything, and each page says when a doctor is the right person to ask. The
// health lines follow the National Institutes of Health (iron, calcium), the
// CDC and FoodSafety.gov (pregnancy), and the US maternal mental health hotline.

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const feelGoodCopy = {
  // ---------- the daily check (Today)
  title: 'How are you today?',
  stepOf: (n: number, of: number) => `${n} of ${of}`,
  stepLabel: (n: number, of: number) => `Question ${n} of ${of}`,
  back: 'Back',
  questions: {
    sleep: 'How did you sleep?',
    energy: 'How is your energy?',
    mood: 'How is your mood?',
    calm: 'How much stress today?',
    gut: 'How is your tummy?',
    body: 'How does your body feel?',
    craving: 'Craving anything?',
  },
  dims: { sleep: 'Sleep', energy: 'Energy', mood: 'Mood', calm: 'Calm', gut: 'Tummy' },
  levels: {
    sleep: ['Rough', 'Light', 'Okay', 'Good', 'Great'],
    energy: ['Drained', 'Low', 'Okay', 'Good', 'Great'],
    mood: ['Rough', 'Low', 'Okay', 'Good', 'Great'],
    calm: ['A lot', 'Some', 'Okay', 'Calm', 'So calm'],
    gut: ['Upset', 'Uneasy', 'Okay', 'Good', 'Great'],
  },
  answerLabel: (dim: string, word: string) => `${dim}: ${word}`,
  cravings: { sweet: 'Something sweet', salty: 'Something salty', comfort: 'Comfort food', fresh: 'Something fresh' },
  noCraving: 'Nothing today',
  bodyNone: 'None of these',
  bodyNext: 'Next',
  bodyStarted: 'My period started today',
  /** What the day asks for, said back kindly, with the foods that follow. */
  answers: {
    heavy: { title: 'Iron comes first today', line: 'A heavy day uses up more iron. These bring plenty, and they fill you up.' },
    cramps: { title: 'Easy on yourself today', line: 'Cramps are hard work. Warmth can help, and so can a meal that asks little of you.' },
    bloated: { title: 'Something gentle today', line: 'Feeling bloated is common around a period. These are the gentlest ones we have.' },
    hot: { title: 'Something cool today', line: 'No need to stand over a hot stove. These are fresh, and most need no cooking at all.' },
    foggy: { title: 'Easy does it today', line: 'A foggy head is common in these years. These only take a few steps.' },
    sore: { title: 'Take it gently today', line: 'Sip some water, and eat when you usually would. These are the quickest ones we have.' },
    gut: { title: 'Gentle food today', line: 'Your tummy wants a quiet day. These are soft, simple and still filling.' },
    sleep: { title: 'Rough night, easy day', line: 'You did the hard part by getting up. These are the quickest ones we have.' },
    energy: { title: "Let's fill you up", line: 'Running low? These bring iron and protein, two things a busy week uses up.' },
    calm: { title: 'One less thing to think about', line: 'There is a lot on you today. These only take a few steps.' },
    mood: { title: 'Something warm for you', line: 'Hard days deserve a good meal too. Go easy on yourself.' },
    sweet: { title: 'Yes to something sweet', line: 'Sweet, with protein next to it so it lasts.' },
    salty: { title: 'Salty sounds good', line: 'All the savory you want, with protein that keeps you full.' },
    comfort: { title: 'Comfort food it is', line: 'Warm, cozy and filling. Enjoy every bite.' },
    fresh: { title: 'Crisp and fresh', line: 'Cool, bright dishes for today.' },
    period: { title: 'Food for your period', line: 'A period uses up iron. These help you put it back.' },
    before: { title: 'Hungry is normal right now', line: 'Many people want more to eat before a period. These keep you full for longer.' },
    good: { title: 'You feel good today', line: 'Here is food to keep it that way.' },
  },
  /** The same two times of the month, said another way on other days. */
  monthAnswers: {
    period: [
      { title: 'Your body is busy', line: 'Iron and protein help it along, so these lean on both.' },
      { title: 'A good day for iron', line: 'Greens, beans, beef or tofu. Pick the one that sounds best.' },
    ],
    before: [
      { title: 'Eat when you are hungry', line: 'Your appetite can climb this week. Slow carbs and protein go a long way.' },
      { title: 'Something filling today', line: 'The days before a period can ask for more food. Have it, and enjoy it.' },
    ],
  },
  seeFoods: 'See foods for today',
  change: 'Change my answers',
  planDay: 'Plan the rest of my day',
  saved: 'Thanks for checking in.',

  // ---------- foods for today
  foodsTitle: 'Foods for today',
  foodsUnasked: 'Tell us how you feel, and the foods change to fit.',
  meals: { breakfast: 'For breakfast', lunch: 'For lunch', dinner: 'For dinner', snack: 'For a snack' },
  alsoSnack: 'A snack for later',
  why: {
    heavy: 'Iron for a heavy day.',
    cramps: 'Easy on a crampy day.',
    bloated: 'Gentle on a bloated day.',
    hot: 'Cool and quick to put together.',
    foggy: 'Just a few steps.',
    sore: 'Quick, so you can rest.',
    gut: 'Gentle on your tummy.',
    sleep: 'One of our quickest.',
    energy: 'For a day you feel low.',
    calm: 'Only a few steps.',
    mood: 'Warm and filling.',
    sweet: 'For your sweet craving.',
    salty: 'For your salty craving.',
    comfort: 'Real comfort food.',
    fresh: 'Crisp and light on its feet.',
    period: 'Iron for your period.',
    before: 'Keeps you full for longer.',
  },
  tags: { iron: 'Iron', calcium: 'Calcium', fiber: 'Fiber' },
  dishLine: (protein: number, minutes: number) => `${protein}g protein, ${minutes} min`,
  dishMinutes: (minutes: number) => `${minutes} min`,
  cook: (name: string) => `Cook ${name}`,
  noDishes: 'No recipe here fits everything you leave out. Coach can come up with one.',
  flipTitle: 'Flip the craving',
  flipLine: 'The food you want, with more protein in it.',
  coachTitle: 'Ask Coach for more',
  coachLine: 'It writes your question for you. You decide if it goes.',
  /** What the button types into Coach's box. They read it, change it or clear it before anything is sent. */
  coachAsk: {
    heavy: 'What could I eat today with plenty of iron?',
    cramps: 'I have cramps today. What easy, warm meal could I make?',
    bloated: 'I feel bloated today. What could I eat that is gentle and not too salty?',
    hot: 'I am having hot flashes today. What is something cool and easy to make?',
    foggy: 'My head feels foggy today. What is a meal with only a few steps?',
    sore: 'My body feels sore today. What quick meal could I make?',
    gut: 'My tummy is a bit off today. What could I eat that is gentle and still filling?',
    sleep: 'I slept badly. What easy meal could I make today?',
    energy: 'I feel low on energy. What could I eat with iron and protein?',
    calm: 'I have a lot on my mind today. What meal takes only a few steps?',
    mood: 'It is a hard day. What warm meal could I make?',
    sweet: 'I am craving something sweet. What could I have with protein in it?',
    salty: 'I am craving something salty. What could I have with protein in it?',
    comfort: 'I want comfort food. What could I make with plenty of protein?',
    fresh: 'I want something fresh. What could I make today?',
    period: 'I am on my period. What could I eat with plenty of iron?',
    before: 'I get hungrier before my period. What would keep me full?',
    good: 'I feel good today. What would be a nice meal?',
  },
  estimates: 'Net AI gives estimates and ideas, not medical advice.',

  // ---------- the week
  weekTitle: 'Your last 7 days',
  weekEmpty: 'Check in once a day, and your week shows up here.',
  weekLine: (days: number) => `${days} ${plural(days, 'day', 'days')} checked in`,
  weekDay: (day: string, dim: string, word: string) => `${day}, ${dim}: ${word}`,
  weekNone: (day: string) => `${day}: no check-in`,
  roughTitle: 'It has been a hard stretch',
  roughLine: 'You have had a few heavy days. You do not have to carry it alone. Talking to someone can help.',
  roughAction: 'Find support',

  // ---------- iron, calcium and fiber
  nutrientsTitle: 'Iron, calcium and fiber',
  nutrientsLine: 'Many women run short on these three. See how often yours show up.',
  nutrientsRow: (iron: number, calcium: number) => `Iron on ${iron} of 7 days, calcium\u00a0on\u00a0${calcium}`,
  nutrientsRowEmpty: 'See which foods bring them.',
  todayTitle: 'Today',
  gotIt: 'Got it today',
  notYet: 'Not yet today',
  fiberToday: (grams: number, target: number) => `${grams}g of ${target}g`,
  names: { iron: 'Iron', calcium: 'Calcium', fiber: 'Fiber' },
  whyNutrient: {
    iron: 'Iron helps your blood carry oxygen. Periods and pregnancy use up more of it.',
    calcium: 'Calcium looks after your bones, and matters even more after 50.',
    fiber: 'Fiber feeds your gut and keeps you full.',
  },
  daysOf7: (days: number) => `${days} of 7 days`,
  averageFiber: (grams: number) => `${grams}g a day`,
  averageNone: 'Nothing logged yet',
  cameFrom: (foods: string) => `From: ${foods}`,
  addTitle: 'Easy to add',
  daily: (amount: string) => `The usual daily amount for you is ${amount}.`,
  mg: (amount: string) => `${amount}\u00a0mg`,
  mgRange: (low: string, high: string) => `${low} to ${high}\u00a0mg, depending on your body`,
  ironExpecting: '27\u00a0mg while pregnant and 9\u00a0mg while breastfeeding',
  grams: (amount: number) => `${amount}g`,
  tips: {
    iron: 'Orange, tomato, lime or peppers next to beans and greens help your body take in their iron.',
    calcium: 'Spread it over the day. Your body takes in a little at a time.',
    fiber: 'Add it bit by bit, with plenty of water.',
  },
  howCounted: 'We count the days you logged a food rich in each one. Most food does not list its iron or calcium, so we never guess a number.',
  noPills: 'Please ask your doctor before you take iron pills. Too much iron is not safe.',
  source: 'Daily amounts from the US National Institutes of Health.',
  plusTitle: 'Your week is part of Plus',
  plusLine: 'Today is always free. Plus shows all 7 days and what to add.',
  plusOpen: 'See Plus',
  plusLater: 'Your week will be part of Net AI Plus. It is open to everyone for now.',

  // ---------- the Health score, while the check-in is on
  score: {
    rest: 'Rest',
    nutrients: 'Iron, calcium, fiber',
    /** After "One small thing:". */
    restWin: 'take one quiet minute for yourself.',
    movingWin: 'take a short walk. Dancing counts too.',
    nutrientWin: (food: string, name: string) => `add ${food} to your day, for ${name}.`,
    nutrientWinAny: (name: string) => `add something with ${name} to your day.`,
    nutrientNames: { iron: 'iron', calcium: 'calcium', fiber: 'fiber' },
    done: 'You looked after yourself today. That is enough.',
    startLine: (moving: boolean) => `${moving ? 'Rest, eat well, move a little.' : 'Rest and eat well.'} How much you eat never counts.`,
    how: (moving: boolean) =>
      `${moving ? 'Five' : 'Four'} parts from the last 7 days, and each counts the same. Rest is a good night, a rest day or a minute for yourself. Then come iron, calcium and fiber, your protein, ${moving ? '150 minutes of moving, ' : ''}and logging. Five days out of 7 is plenty. A rough night never takes anything away, and how much you eat never counts.${moving ? '' : ' Moving waits for now: ask your doctor what is right for you.'}`,
  },

  // ---------- what would you like help with?
  helpTitle: 'Extra help for you',
  helpChoose: 'Choose what you want help with',
  helpChange: 'Change what you see',
  /** Under the way in, for someone who has chosen none. */
  helpOthers: 'A new baby, perimenopause, feeling tired, or stress and sleep.',
  /** Asked once on Today, of someone who has chosen none. */
  helpAsk: 'Want extra help with anything?',
  helpAskLine: 'Tap what fits your life right now. It stays on this phone.',
  helpAskLater: 'Not now',
  /** On a page of help that isn't on their Health tab yet. */
  helpKeep: 'Keep this page on my Health tab',
  helpKept: 'It is on your Health tab now.',
  /** Coach, when a message is about something the app has a page for. The page opens with one tap. */
  coachHelp: {
    cycle: 'Your cycle can change your hunger, energy and sleep. This page follows it with you, with food for each phase, and it says when to see your doctor.',
    baby: 'You need good food and good care right now. This page has food that is safe and easy, and it says when to call your doctor.',
    perimenopause: 'A lot changes in these years. This page keeps track of hot flashes and what goes with them, has food that helps you stay strong, and says when to see your doctor.',
    energy: 'Being tired can have many causes, and food is one part of it. This page has iron-rich dishes, and it says when to ask your doctor.',
    calm: 'That sounds like a lot to carry. This page has easy food and a slow breath you can take right now.',
  },
  /** Coach, for pain or bleeding while pregnant or after a birth. */
  coachCall: 'If you are pregnant, cramps, pain or bleeding are a reason to call your doctor or midwife today. After a birth, very heavy bleeding, a fever or fainting needs a call right away. If it feels like an emergency, call 911.',
  topics: {
    cycle: { label: 'My cycle', detail: 'Food and movement that follow each phase.' },
    baby: { label: 'Pregnancy or a new baby', detail: 'Food that is safe and easy, and care for you too.' },
    perimenopause: { label: 'Perimenopause and after', detail: 'Hot flashes, better nights and strong bones.' },
    energy: { label: 'Feeling tired', detail: 'Iron-rich food and steady meals.' },
    calm: { label: 'Stress and sleep', detail: 'Simple meals and calmer evenings.' },
  },
  privateNote: 'Your answers and choices stay on this phone.',

  // ---------- Settings
  settingsTitle: 'Check-in and extra help',
  settingsLine: 'A quick check each day that answers with food, and help with what you choose.',
  settingsRowOff: 'Off',
  settingsRowOn: 'On',
  settingsRowChoose: 'Your cycle, a new baby, perimenopause and more',
  settingsRowTopics: (n: number) => `On, with help for ${n} ${plural(n, 'thing', 'things')}`,
  toggle: 'Show it on Today',
  toggleDetail: 'Sleep, energy, mood, stress, tummy and cravings. About ten seconds. While it is on, your Health score counts rest, iron, calcium and fiber too.',

  // ---------- the pages of help
  doctorTitle: 'When to call your doctor',
  foodsForYou: 'Good to have on repeat',
  openCycle: 'Open cycle mode',
  pages: {
    baby: {
      title: 'Pregnancy and new baby',
      line: 'You are taking care of someone new. This page is here to take care of you.',
      tips: [
        { title: 'Eat often, and eat enough', body: 'Growing or feeding a baby takes more food than usual. Small meals and snacks all day count just as much as big ones.' },
        { title: 'Keep safe food simple', body: 'While you are pregnant, cook meat, fish and eggs all the way through, and heat deli meat until it steams. Leave out raw fish, cold smoked fish, and milk or soft cheese that is not pasteurized.' },
        { title: 'Iron and calcium', body: 'Pregnancy needs a lot more iron, 27\u00a0mg a day. A prenatal vitamin covers much of it for many women. Ask your doctor which one suits you.' },
        { title: 'Drink when the baby drinks', body: 'Breastfeeding makes you thirsty. Keep a glass of water in the spot where you feed.' },
        { title: 'Let easy be enough', body: 'Sleep comes in pieces for a while. Easy food, short walks and saying yes to help all count.' },
      ],
      doctor: [
        'Heavy bleeding, a fever, chest pain, trouble breathing, fainting, or a headache that will not go away. Call right away, up to a year after the birth. If it feels like an emergency, call 911.',
        'Thoughts of hurting yourself or your baby. Call or text 988 right away, day or night.',
        'You want to start exercising again, or you wonder if you are eating enough.',
      ],
      hotlineTitle: 'Sad, scared or not like yourself?',
      hotlineBody: 'It happens to many new moms, and it gets better with help. Call or text 1\u2011833\u2011TLC\u2011MAMA (1\u2011833\u2011852\u20116262). It is free, private and open day and night, in English and Spanish.',
      hotlineCall: 'Call 1\u2011833\u2011852\u20116262',
      planNote: 'Pregnant or breastfeeding right now? Say so in your plan, and your numbers change to fit.',
      planLink: 'Open my plan',
    },
    perimenopause: {
      title: 'Perimenopause and after',
      line: 'Your body is changing, and you can help it stay strong.',
      tips: [
        { title: 'Protein at every meal', body: 'Muscle gets harder to keep in these years. Protein through the day, together with strength work, helps you hold on to it.' },
        { title: 'Lift something twice a week', body: 'Weights, bands or your own body all count. It is good for muscles and for bones.' },
        { title: 'Calcium for your bones', body: 'After 50, women need 1,200\u00a0mg of calcium a day, up from 1,000. Yogurt, milk, cheese, tofu and sardines bring a lot.' },
        { title: 'Get to know your hot flashes', body: 'Alcohol, coffee and spicy food set them off for some women and do nothing for others. Your own days say what is true for you.' },
        { title: 'It is not only hot flashes', body: 'Aching joints, a foggy head, low mood and poor sleep are common in these years too. You are not imagining it.' },
        { title: 'Look after your nights', body: 'A cool, dark room and the same bedtime help. If nights are hard, try having your last coffee before lunch.' },
      ],
      doctor: [
        'Bleeding that soaks a pad or tampon every hour or two, lasts more than 7 days, or comes between periods.',
        'Any bleeding after 12 months without a period.',
        'Hot flashes, low mood, aching joints or bad sleep that get in the way of your life. There are treatments that work, with hormones and without.',
      ],
    },
    energy: {
      title: 'Feeling tired',
      line: 'Food is only part of it, but it is a part you can start today.',
      tips: [
        { title: 'Put iron on your plate', body: 'Beef, lentils, beans, tofu and spinach bring a lot. Women from 19 to 50 need 18\u00a0mg a day, more than twice what men need.' },
        { title: 'Add something bright', body: 'Orange, lime, tomato or peppers next to beans and greens help your body take in their iron.' },
        { title: 'Coffee between meals', body: 'Coffee and tea with a meal can lower how much iron you take in from it. Have your cup between meals instead.' },
        { title: 'Eat early and often', body: 'A real breakfast and steady meals keep you going better than one big dinner.' },
        { title: 'Be fair to yourself', body: 'Work, family and too little sleep make anyone tired. Rest is not something you have to earn.' },
      ],
      doctor: [
        'You have been tired most days for two weeks or more.',
        'Your periods are very heavy, or you feel dizzy or out of breath.',
        'Before you take iron pills. A simple blood test shows if you need them.',
      ],
    },
    calm: {
      title: 'Stress and sleep',
      line: 'You cannot always change the day. You can make the next hour softer.',
      tips: [
        { title: 'Keep eating on hard days', body: 'Stress can take your hunger away or turn it up. Regular meals keep one thing steady.' },
        { title: 'Coffee before lunch', body: 'Caffeine can stay with you into the night. An earlier last cup makes falling asleep easier.' },
        { title: 'Ten minutes outside', body: 'A short walk after a meal calms a busy head, and daylight helps you sleep at night.' },
        { title: 'Make evenings small', body: 'Same bedtime, low light, phone in another room. Start with just one.' },
        { title: 'Let dinner be easy', body: 'Eggs on toast is dinner. So is yogurt and fruit. You fed yourself, and that counts.' },
      ],
      doctor: [
        'Worry, low mood or bad sleep that gets in the way most days for two weeks or more.',
      ],
      supportLink: 'Find support',
    },
  },
};
