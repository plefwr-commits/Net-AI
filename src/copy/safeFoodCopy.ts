// Better help 3: "Is it safe to eat?" The words for every food in
// @core/safeFoods.ts. Plain data and small functions, no imports.
//
// Written from US advice: foodsafety.gov, the FDA and the CDC for germs and
// fish, ACOG and the March of Dimes for caffeine, the CDC and health.gov for
// breastfeeding. Each line says what to do, and what to have instead. Nobody
// is told off for something they already ate.

const FINE = 'Good to have while you breastfeed.';
const RAW = 'It will not harm your milk. Raw food can still make you sick, so have it somewhere you trust.';
const FISH_WEEK = 'Good for you and your baby, two or three times a week.';

export const safeFoodCopy = {
  title: 'Is it safe to eat?',
  line: 'Look up a food or a drink and get a plain answer.',
  rowLine: 'Sushi, coffee, soft cheese and more.',
  who: { pregnant: 'Pregnant', feeding: 'Breastfeeding' },
  search: 'Try sushi or coffee',
  searchLabel: 'Look up a food',
  clear: 'Clear',
  askedMost: 'Asked most',
  /** Over the results: a food we know, words we only half know, or a likely typo. */
  found: { sure: 'What we found', close: 'The closest we have', guess: 'Did you mean one of these?' },
  groups: { fish: 'Fish and seafood', meat: 'Meat', dairy: 'Milk, cheese and eggs', plants: 'Fruit, veggies and grains', drinks: 'Drinks', more: 'Everything else' },
  browse: 'Browse by kind',
  verdicts: { yes: 'Yes', care: 'Yes, with care', hot: 'Only steaming hot', little: 'A little is fine', ask: 'Ask first', no: 'Not right now' },
  hadTitle: 'Already had some?',
  had: {
    germs: 'Most people stay well. If you get a fever, chills or feel like you have the flu in the next 2 months, call your doctor and say what you ate.',
    tell: 'Once is not a reason to panic. Leave it out from here, and tell your doctor or midwife so they can answer your questions.',
  },
  unknownTitle: 'We do not have that one yet',
  unknownLine: 'We would rather say so than guess. These hold for any food:',
  unknownLineFeeding: 'We would rather say so than guess. Most food is fine while you breastfeed. If you or your baby react to something, or it is a pill, a powder or an herb, ask your doctor.',
  rules: [
    'Meat, fish and eggs: cooked all the way through.',
    'Milk, cheese and juice: pasteurized.',
    'Fruit and vegetables: washed well.',
    'Still not sure? Ask your doctor or midwife before you have it.',
  ],
  sources: 'Checked against US advice from foodsafety.gov, the FDA, the CDC and ACOG. It is not medical advice. With an allergy, diabetes or anything your doctor told you, go with them.',
  /** Coach's answer: the food, then the verdict and the line. */
  coach: (food: string, who: string, verdict: string, line: string) => `${food}, ${who}: ${verdict}. ${line}`,
  coachWho: { pregnant: 'while pregnant', feeding: 'while breastfeeding' },

  foods: {
    rawFish: { name: 'Sushi and raw fish', pregnant: 'Raw fish can carry germs that are hard on a pregnancy. Rolls with cooked shrimp or eel, or just vegetables, are fine.', feeding: RAW },
    cookedSushi: { name: 'Cooked or veggie sushi', pregnant: 'Rolls with cooked fish, shrimp, crab or vegetables are fine. Ask for a clean knife and board.', feeding: FINE },
    salmon: { name: 'Cooked salmon', pregnant: `${FISH_WEEK} It is low in mercury. Cook it until it flakes with a fork.`, feeding: FISH_WEEK },
    whiteFish: { name: 'Cod, tilapia and other mild fish', pregnant: `${FISH_WEEK} Cod, tilapia, trout, catfish and sardines are low in mercury. Cook it until it flakes with a fork.`, feeding: FISH_WEEK },
    lightTuna: { name: 'Canned light tuna', pregnant: 'Two or three servings a week of 4 ounces are fine. Pick cans that say "light". White tuna has more mercury.', feeding: 'Two or three servings a week of 4 ounces are fine. Pick cans that say "light".' },
    whiteTuna: { name: 'White tuna and tuna steak', pregnant: 'Albacore and yellowfin have more mercury. Have up to 4 ounces a week, cooked through, and no other fish that week.', feeding: 'Albacore and yellowfin have more mercury. Have up to 4 ounces a week, and no other fish that week.' },
    onceAWeekFish: { name: 'Halibut, snapper, grouper, mahi mahi', pregnant: 'They have a bit more mercury. Have up to 4 ounces a week, cooked through, and no other fish that week.', feeding: 'They have a bit more mercury. Have up to 4 ounces a week, and no other fish that week.' },
    mercuryFish: { name: 'Shark, swordfish and other big fish', pregnant: 'Shark, swordfish, king mackerel, marlin, orange roughy and bigeye tuna have the most mercury. Atlantic mackerel is fine, and so are salmon, cod and shrimp.', feeding: 'They have the most mercury, and it can reach your milk. Atlantic mackerel is fine, and so are salmon, cod and shrimp.' },
    shrimp: { name: 'Cooked shrimp, crab and shellfish', pregnant: 'Low in mercury and fine cooked. Shrimp should be firm and white, and clams and mussels should open.', feeding: FINE },
    rawShellfish: { name: 'Raw oysters, clams and ceviche', pregnant: 'Lime juice does not cook out the germs. Have your oysters baked, or a ceviche made with cooked shrimp.', feeding: RAW },
    smokedFish: { name: 'Cold smoked salmon and lox', pregnant: 'Cold from the fridge, it can carry listeria. It is fine baked into a hot dish, and smoked fish from a can is fine too.', feeding: FINE },

    deliMeat: { name: 'Deli meat and ham', pregnant: 'Heat it until it steams, 165°F (74°C), even if the pack says it is ready to eat. A hot, toasted sub works.', feeding: FINE },
    hotDog: { name: 'Hot dogs', pregnant: 'Fine once they are steaming hot all the way through. Not cold from the pack.', feeding: FINE },
    salami: { name: 'Salami, prosciutto and jerky', pregnant: 'Not cold. On a hot pizza, or heated until it steams, it is fine.', feeding: FINE },
    beef: { name: 'Beef, burgers and lamb', pregnant: 'Cooked through, with no pink in ground meat: burgers to 160°F (71°C), steaks to 145°F (63°C) and a 3 minute rest. Both bring a lot of iron.', feeding: 'Good to have, and full of iron.' },
    rareMeat: { name: 'Rare steak and raw beef', pregnant: 'Ask for it cooked further. A steak is fine at 145°F (63°C) with a 3 minute rest, and a burger at 160°F (71°C).', feeding: RAW },
    chicken: { name: 'Chicken and turkey', pregnant: 'Good to have, cooked through to 165°F (74°C). Cold sliced turkey from the deli needs heating first.', feeding: FINE },
    pork: { name: 'Pork, bacon and sausage', pregnant: 'Fine cooked through. Bacon and fresh sausage should have no pink in them.', feeding: FINE },
    liver: { name: 'Liver', pregnant: 'It has so much vitamin A that it can harm a growing baby. Beef, lentils and beans bring iron without that.', feeding: 'It is very high in vitamin A. A small serving once in a while is enough.' },
    pate: { name: 'Pâté and meat spreads', pregnant: 'Pâté from the fridge can carry listeria, and liver pâté has too much vitamin A. Hummus or egg salad made at home are good instead.', feeding: FINE },
    deliSalad: { name: 'Chicken, egg and potato salad', pregnant: 'Fine made at home and kept cold. Leave out the ready-made ones from a deli counter.', feeding: FINE },

    cheese: { name: 'Cheese', pregnant: 'Fine when the label says "pasteurized", and in the US most do. Even then, queso fresco and other fresh Mexican cheeses need to be steaming hot.', feeding: FINE },
    milk: { name: 'Milk, yogurt and butter', pregnant: 'Fine when they are pasteurized, and almost all store milk is. They bring calcium and protein.', feeding: 'Good to have, with calcium and protein.' },
    rawMilk: { name: 'Raw milk and raw milk cheese', pregnant: 'It can carry listeria and other germs. Look for "pasteurized" on the label.', feeding: 'It will not harm your milk, but it can make you sick. Look for "pasteurized" on the label.' },
    hardCheese: { name: 'Cheddar, parmesan and other hard cheese', pregnant: 'Fine, and most in the store are made with pasteurized milk. Some imported ones are not, so check the label.', feeding: FINE },
    softCheese: { name: 'Feta, mozzarella and cream cheese', pregnant: 'Fine when the label says "pasteurized", and in the US most do. Cottage cheese too.', feeding: FINE },
    brie: { name: 'Brie, camembert and blue cheese', pregnant: 'Only when the label says "pasteurized". Baked until it bubbles is the safest way.', feeding: FINE },
    quesoFresco: { name: 'Queso fresco, panela and cotija', pregnant: 'Even made with pasteurized milk, these have carried listeria. Melt them into something steaming hot, or use mozzarella instead.', feeding: FINE },
    eggs: { name: 'Cooked eggs', pregnant: 'Good to have, with the yolk and the white both firm: scrambled, hard-boiled or in an omelet.', feeding: FINE },
    runnyEggs: { name: 'Runny or raw eggs', pregnant: 'Ask for the yolk cooked through. Scrambled, hard-boiled or an omelet are fine.', feeding: 'It will not harm your milk. A runny egg can still make you sick, so use fresh ones.' },
    rawEggFoods: { name: 'Caesar dressing, mayo and tiramisu', pregnant: 'From a jar or a bottle they are fine. Made fresh they often have raw egg, so ask first.', feeding: 'Fine from a jar. Made fresh they often have raw egg, which can make you sick.' },

    produce: { name: 'Fruit and vegetables', pregnant: 'As much as you like. Wash them well under running water first, also the ones you peel.', feeding: FINE },
    melon: { name: 'Melon and cut fruit', pregnant: 'Fresh cut is fine. Keep it in the fridge and have it within a week. Not if it sat out for over 2 hours.', feeding: FINE },
    papaya: { name: 'Papaya', pregnant: 'Ripe papaya is fine, washed first. Leave out the green, unripe kind, as in som tam: its sap may set off contractions.', feeding: 'Ripe papaya is fine. Little is known about the green, unripe kind.' },
    sprouts: { name: 'Raw sprouts', pregnant: 'Germs grow inside them, where washing cannot reach. They are fine cooked until steaming hot.', feeding: RAW },
    nuts: { name: 'Nuts, seeds and peanut butter', pregnant: 'Good to have, with protein and healthy fat, unless you are allergic to them. Of Brazil nuts, 1 or 2 a day is plenty: they are very high in selenium.', feeding: 'Good to have, unless you are allergic to them. Of Brazil nuts, 1 or 2 a day is plenty: they are very high in selenium.' },
    beans: { name: 'Beans, lentils, hummus and tofu', pregnant: 'Good to have, with iron, fiber and protein. Keep hummus in the fridge and finish it within a week.', feeding: 'Good to have, with iron, fiber and protein.' },
    grains: { name: 'Bread, rice, oats and pasta', pregnant: 'Good to have. Plain ones are easy on a queasy day, and whole grains help when you feel backed up.', feeding: FINE },
    spices: { name: 'Garlic, cinnamon and other spices', pregnant: 'Fine in the amounts you cook with. As a tea, a pill or an oil, ask your doctor first.', feeding: 'Fine in the amounts you cook with. As a tea, a pill or an oil, ask your doctor first.' },
    seaweed: { name: 'Seaweed', pregnant: 'Nori around a roll or as a snack is fine now and then. Kelp and kombu have so much iodine that a lot of it can upset the thyroid, yours and your baby\'s.', feeding: 'Nori is fine now and then. Kelp and kombu have so much iodine that a lot of it can upset the thyroid, yours and your baby\'s.' },

    coffee: { name: 'Coffee', pregnant: 'Up to 200 mg of caffeine a day, about one 12 ounce cup. Decaf is fine.', feeding: 'Up to 300 mg of caffeine a day, two or three cups. Have less if your baby is fussy or sleeps badly.' },
    tea: { name: 'Black and green tea', pregnant: 'A cup has about 30 to 50 mg of caffeine. Count it toward 200 mg a day, together with coffee, cola and chocolate.', feeding: 'A cup has about 30 to 50 mg of caffeine. Count it toward 300 mg a day.' },
    soda: { name: 'Soda', pregnant: 'A can of cola has about 35 mg of caffeine. Count it toward 200 mg a day. Water or milk do more for you.', feeding: 'A can of cola has about 35 mg of caffeine. Count it toward 300 mg a day.' },
    energyDrink: { name: 'Energy drinks', pregnant: 'One can hold more caffeine than a whole day allows, with herbs nobody has tested in pregnancy.', feeding: 'Some have a lot of caffeine and added herbs. Show your doctor the label.' },
    decaf: { name: 'Water and decaf', pregnant: 'As much as you like. Pregnancy makes you thirsty for a reason.', feeding: 'As much as you like. Breastfeeding makes you thirsty.' },
    ice: { name: 'Ice', pregnant: 'Fine to have. If you crave it all day long, tell your doctor: it can be a sign of low iron.', feeding: 'Fine to have. If you crave it all day long, tell your doctor: it can be a sign of low iron.' },
    sportsDrink: { name: 'Sports and electrolyte drinks', pregnant: 'Fine, and small sips help after you have been sick. Check the label for caffeine. If nothing stays down for a day, call your doctor.', feeding: 'Fine. Check the label for caffeine, and have water most of the time.' },
    gingerTea: { name: 'Ginger and ginger tea', pregnant: 'Fine, and it helps some women with a queasy stomach.', feeding: FINE },
    herbalTea: { name: 'Herbal tea', pregnant: 'Some herbs are fine and some are not, and few have been tested. Show your doctor or midwife the box.', feeding: 'Some herbs reach your milk or change how much you make. Show your doctor the box.' },
    juice: { name: 'Juice and smoothies', pregnant: 'Fine when the bottle says "pasteurized", or made at home with washed fruit. Skip fresh juice and cider from a stand.', feeding: FINE },
    kombucha: { name: 'Kombucha', pregnant: 'It has a little alcohol and is often not pasteurized. Sparkling water with fruit is close.', feeding: 'It has a little alcohol and is often not pasteurized. Sparkling water with fruit is close.' },
    alcohol: { name: 'Beer, wine and other alcohol', pregnant: 'No amount is known to be safe while you are pregnant. If it is hard to stop, your doctor can help without judging.', feeding: 'None is the safest. If you have one drink, wait at least 2 hours before you feed, and longer for more.' },
    alcoholFree: { name: 'Non-alcoholic beer and wine', pregnant: '"Non-alcoholic" can still mean a little, up to 0.5 percent. "Alcohol free" means 0.0. Ask your doctor what they think.', feeding: 'Fine. The ones that say "alcohol free" or 0.0 have the least.' },

    leftovers: { name: 'Leftovers and takeout', pregnant: 'Put them in the fridge within 2 hours, and heat them until they steam. Have them within 3 or 4 days.', feeding: 'Put them in the fridge within 2 hours, and have them within 3 or 4 days.' },
    pizza: { name: 'Pizza', pregnant: 'Fine hot from the oven, also with pepperoni.', feeding: FINE },
    hotDishes: { name: 'Soup, tacos and other hot dishes', pregnant: 'Fine when they come steaming hot, with the meat cooked through. Ask for them without queso fresco or raw sprouts on top.', feeding: FINE },
    spicy: { name: 'Spicy food', pregnant: 'Safe for your baby. It can bring on heartburn, so go by how you feel.', feeding: 'Fine. Some babies notice the taste, and most do not mind.' },
    iceCream: { name: 'Ice cream', pregnant: 'Fine from the store, where it is pasteurized. Made at home, use a recipe with no raw egg.', feeding: FINE },
    chocolate: { name: 'Chocolate', pregnant: 'Enjoy it. It has a little caffeine, about 10 to 25 mg in an ounce, and dark has the most.', feeding: 'Enjoy it. It has a little caffeine.' },
    sweets: { name: 'Cake, cookies and candy', pregnant: 'Enjoy them. Ones filled with cream or custard should come cold from the fridge.', feeding: 'Enjoy them.' },
    tamarindCandy: { name: 'Tamarind and chili candy', pregnant: 'The fruit is fine. Some of these candies from abroad have had lead in them, which can reach your baby. Leave out homemade ones and ones with no label.', feeding: 'The fruit is fine. Some of these candies from abroad have had lead in them, which can reach your milk. Leave out homemade ones and ones with no label.' },
    rawDough: { name: 'Cookie dough and cake batter', pregnant: 'Raw egg and raw flour can both carry germs. Bake it, or buy dough that says it is safe to eat raw.', feeding: 'Raw egg and raw flour can make you sick. Bake it first.' },
    honey: { name: 'Honey', pregnant: 'Fine for you. Never give honey to a baby under 12 months.', feeding: 'Fine for you. Never give honey to a baby under 12 months.' },
    sweeteners: { name: 'Sweeteners', pregnant: 'The common ones, like stevia, sucralose and aspartame, are thought to be safe in small amounts. Not aspartame if you have PKU.', feeding: 'The common ones are thought to be safe in small amounts. Not aspartame if you have PKU.' },
    sauces: { name: 'Ketchup, soy sauce and pickles', pregnant: 'Fine from the bottle or the jar. Vinegar, olives and cooking oil too.', feeding: FINE },
    proteinPowder: { name: 'Protein powder', pregnant: 'Pick a plain one with few ingredients, and no added caffeine, herbs or vitamins. Show your doctor or midwife the label.', feeding: 'Pick a plain one with few ingredients, and no added caffeine or herbs. Show your doctor the label.' },
    supplements: { name: 'Vitamins, herbs and supplements', pregnant: 'Take the prenatal vitamin your doctor picked. Ask before you add anything else, also if it says natural.', feeding: 'Ask before you add anything, also if it says natural.' },
    medicine: { name: 'Medicine', pregnant: 'Ask your doctor or pharmacist before you take any, also the kind you buy without a prescription, and before you stop one. From week 20 on, the FDA says to avoid ibuprofen.', feeding: 'Many are fine, and some are not. Ask your doctor or pharmacist first, and before you stop one they gave you.' },
    cannabis: { name: 'Cannabis, THC and CBD', pregnant: 'The FDA advises against any of it, also as gummies or drops. If it helps you with nausea or sleep, tell your doctor, who can find you something safer.', feeding: 'It reaches your milk and can stay there for days. The FDA advises against any of it, also as gummies or drops.' },
    notFood: { name: 'Clay, dirt and other non-food', pregnant: 'It is a real craving with a name, pica, and it happens to many women. Clay and dirt can carry lead and germs, so tell your doctor instead: it can be a sign of low iron.', feeding: 'It is a real craving with a name, pica. Clay and dirt can carry lead and germs, so tell your doctor instead: it can be a sign of low iron.' },
  },
};
