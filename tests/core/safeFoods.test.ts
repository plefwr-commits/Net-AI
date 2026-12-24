// Better help 3: "Is it safe to eat?" The answers are only worth something when
// the food that's found is the one that was asked about, so every name is looked
// up here, and so are whole questions, typos and foods the list doesn't have.

import {
  alreadyHad,
  ASKED_MOST,
  asksIfSafe,
  EATING_FOR,
  eatingForIn,
  findSafeFoods,
  plainWords,
  riskyDish,
  riskyWhilePregnant,
  SAFE_FOODS,
  SAFE_GROUPS,
  safeFood,
  type SafeFoodKey,
  safeFoodNamed,
  VERDICTS,
} from '@core/safeFoods.ts';

const first = (text: string, who: 'pregnant' | 'feeding' = 'pregnant') => {
  const { foods, how } = findSafeFoods(text, who);
  return [text, foods[0]?.key ?? 'none', how];
};
const NAMES = SAFE_FOODS.flatMap((food) => food.words.map((name) => ({ name, food })));

describe('the list of foods (Better help 3)', () => {
  it('has each food once, with a kind and an answer for both', () => {
    expect(new Set(SAFE_FOODS.map((f) => f.key)).size).toBe(SAFE_FOODS.length);
    for (const f of SAFE_FOODS) {
      expect(SAFE_GROUPS).toContain(f.group);
      for (const who of EATING_FOR) expect(VERDICTS).toContain(f[who]);
      expect(f.words.length).toBeGreaterThan(0);
    }
    for (const g of SAFE_GROUPS) expect(SAFE_FOODS.some((f) => f.group === g)).toBe(true);
    for (const key of ASKED_MOST) expect(safeFood(key).key).toBe(key);
  });

  it('says what to do about having had some, for everything to leave out', () => {
    for (const f of SAFE_FOODS) if (f.pregnant === 'no' && f.key !== 'alcohol' && f.key !== 'energyDrink') expect([f.key, f.had !== undefined]).toEqual([f.key, true]);
  });

  it('never has one name in two foods', () => {
    const where = new Map<string, string>();
    for (const { name, food } of NAMES) {
      const plain = plainWords(name);
      expect([plain, where.get(plain) ?? food.key]).toEqual([plain, food.key]);
      where.set(plain, food.key);
    }
  });

  it('finds every name first, and surely, in the search and in Coach', () => {
    const wrong = NAMES.filter(({ name, food }) => {
      const { foods, how } = findSafeFoods(name);
      return foods[0]?.key !== food.key || how !== 'sure' || safeFoodNamed(name, 'pregnant')?.key !== food.key;
    }).map(({ name }) => name);
    expect(wrong).toEqual([]);
  });
});

describe('looking a food up (Better help 3)', () => {
  const sure = (...pairs: [string, SafeFoodKey][]) => {
    for (const [text, key] of pairs) expect(first(text)).toEqual([text, key, 'sure']);
  };

  it('answers whole questions, one or many, in English and Spanish', () => {
    sure(
      ['Can I eat salmon sushi?', 'rawFish'],
      ['Is it ok to have 2 cups of coffee a day?', 'coffee'],
      ['is tea ok while pregnant', 'tea'],
      ['peaches', 'produce'],
      ['berries', 'produce'],
      ['cherry', 'produce'],
      ['¿Es seguro comer atún en el embarazo?', 'lightTuna'],
      ['¿puedo comer queso cotija?', 'quesoFresco'],
      ['comí queso fresco ayer', 'quesoFresco'],
      ['café con leche', 'coffee'],
    );
  });

  it('knows that raw, rare, runny, smoked and unpasteurized change the answer', () => {
    sure(
      ['raw salmon', 'rawFish'],
      ['seared tuna', 'rawFish'],
      ['rare tuna', 'rawFish'],
      ['raw shrimp', 'rawShellfish'],
      ['undercooked chicken', 'rareMeat'],
      ['raw milk', 'rawMilk'],
      ['raw cheddar', 'rawMilk'],
      ['queso crudo', 'rawMilk'],
      ['raw cookie dough', 'rawDough'],
      ['smoked trout', 'smokedFish'],
      ['smoked tuna', 'smokedFish'],
      ['smoked turkey', 'deliMeat'],
      // And that raw fruit, vegetables and nuts are just that.
      ['raw carrots', 'produce'],
      ['raw almonds', 'nuts'],
      ['raw honey', 'honey'],
    );
  });

  it('takes the longest name, not the word inside it', () => {
    sure(
      ['smoked salmon', 'smokedFish'],
      ['ice cream', 'iceCream'],
      ['icecream', 'iceCream'],
      ['iced coffee', 'coffee'],
      ['brussels sprouts', 'produce'],
      ['egg salad', 'deliSalad'],
      ['cheesecake', 'softCheese'],
      ['coffee cake', 'sweets'],
      ['root beer', 'soda'],
      ['non-alcoholic beer', 'alcoholFree'],
      ['bluefin tuna', 'mercuryFish'],
      ['ahi tuna', 'whiteTuna'],
      ['goat milk', 'milk'],
      ['goat cheese', 'softCheese'],
      ['sword fish', 'mercuryFish'],
      ['hotdog', 'hotDog'],
      ['oyster sauce', 'sauces'],
      ['fish eggs', 'rawFish'],
    );
  });

  it('puts the one to be most careful with first, when there is more than one', () => {
    sure(
      ['avocado toast with poached egg', 'runnyEggs'],
      ['turkey sandwich with brie', 'deliMeat'],
      ['tacos with queso fresco', 'quesoFresco'],
      ['pizza with pepperoni', 'salami'],
      ['rum cake', 'alcohol'],
    );
    // Which one that is depends on who asks.
    expect(findSafeFoods('sushi and coffee', 'pregnant').foods[0].key).toBe('rawFish');
    expect(findSafeFoods('sushi and coffee', 'feeding').foods[0].key).toBe('coffee');
  });

  it('takes any plant in a tea for an herb to ask about', () => {
    sure(['parsley tea', 'herbalTea'], ['pennyroyal tea', 'herbalTea'], ['detox tea', 'herbalTea'], ['té de perejil', 'herbalTea'], ['té de canela', 'herbalTea']);
    sure(['hot tea', 'tea'], ['té', 'tea'], ['ginger tea', 'gingerTea'], ['té de jengibre', 'gingerTea']);
    // "Te" is also "you".
    expect(findSafeFoods('te quiero preguntar').how).not.toBe('sure');
    expect(safeFoodNamed('¿Te puedo preguntar algo?', 'pregnant')).toBeNull();
  });

  it('is never sure when a word it does not know could change the answer', () => {
    for (const text of ['chicken tikka', 'amberjack fish', 'pickled herring', 'kola nut', 'mystery syrup', 'herbal gummies', 'moon cheese', 'raw kidney beans', 'raw potatoes', 'century egg', 'cured egg yolk', 'medium steak', 'cold chicken']) {
      expect([text, findSafeFoods(text).how]).toEqual([text, 'close']);
      expect([text, safeFoodNamed(text, 'pregnant')]).toEqual([text, null]);
    }
    // One to leave out is still said: a word more doesn't make sushi safe.
    expect(findSafeFoods('sushi with truffle').how).toBe('close');
    expect(safeFoodNamed('sushi with truffle', 'pregnant')?.key).toBe('rawFish');
  });

  it('asks about a typo, and never answers it', () => {
    const typos: [string, SafeFoodKey][] = [['samon', 'salmon'], ['quezo fresco', 'quesoFresco'], ['brocolli', 'produce'], ['sahsimi', 'rawFish'], ['cofe', 'coffee'], ['expresso', 'coffee'], ['cantalope', 'melon'], ['aguacatte', 'produce'], ['yogurth', 'milk'], ['chedar', 'hardCheese']];
    for (const [text, key] of typos) {
      expect([text, findSafeFoods(text).how, findSafeFoods(text).foods.map((f) => f.key).includes(key)]).toEqual([text, 'guess', true]);
      expect(safeFoodNamed(text, 'pregnant')).toBeNull();
    }
  });

  it('says so when it does not have a food', () => {
    for (const text of ['xyzzy', 'kimchi', 'wheatgrass', '??', '1234']) expect([text, findSafeFoods(text).foods]).toEqual([text, []]);
  });

  it('helps while a word is half typed', () => {
    expect(findSafeFoods('sus').foods[0].key).toBe('rawFish');
    expect(findSafeFoods('chees').foods.map((f) => f.key)).toContain('cheese');
    expect(findSafeFoods('strawberri').foods[0].key).toBe('produce');
    expect(findSafeFoods('s').foods).toEqual([]);
    for (const text of ['su', 'sus', 'cof', 'pol', 'que']) expect([text, findSafeFoods(text).how]).toEqual([text, 'close']);
    expect(findSafeFoods('ch').foods.length).toBeLessThanOrEqual(6);
  });
});

describe('the answers that matter most (Better help 3)', () => {
  const says = (who: 'pregnant' | 'feeding', verdict: string, ...names: string[]) => {
    for (const name of names) {
      const { foods, how } = findSafeFoods(name, who);
      expect([name, foods[0]?.[who], how]).toEqual([name, verdict, 'sure']);
    }
  };

  it('leaves out raw fish, rare meat, raw milk, big fish, liver, alcohol and cannabis while pregnant', () => {
    says('pregnant', 'no', 'sushi', 'raw oysters', 'ceviche', 'rare steak', 'raw milk', 'swordfish', 'king mackerel', 'liver', 'pate', 'raw sprouts', 'runny eggs', 'wine', 'beer', 'energy drink', 'cbd', 'raw cookie dough');
    says('pregnant', 'no', 'pescado crudo', 'ostiones', 'leche bronca', 'pez espada', 'hígado', 'huevos estrellados', 'vino', 'cerveza', 'bebida energética');
  });

  it('wants cold cuts, hot dogs, lox and queso fresco steaming hot', () => {
    says('pregnant', 'hot', 'deli meat', 'ham', 'hot dog', 'salami', 'smoked salmon', 'queso fresco', 'cotija', 'jamón', 'salchicha', 'queso panela');
  });

  it('gives limits, and says to ask, where that is the advice', () => {
    says('pregnant', 'little', 'coffee', 'matcha', 'albacore tuna', 'halibut', 'café');
    says('pregnant', 'ask', 'herbal tea', 'melatonin', 'ibuprofen', 'flaxseed', 'manzanilla');
  });

  it('says yes to what is fine, without scaring anyone off it', () => {
    says('pregnant', 'yes', 'salmon', 'canned tuna', 'chicken', 'eggs', 'yogurt', 'peanut butter', 'cheddar', 'avocado', 'beans', 'rice', 'chocolate', 'salmón', 'huevos', 'frijoles', 'aguacate');
  });

  it('has fewer rules while breastfeeding, and keeps the ones that still hold', () => {
    says('feeding', 'yes', 'deli meat', 'brie', 'queso fresco', 'smoked salmon', 'peanuts');
    says('feeding', 'no', 'swordfish', 'cbd');
    for (const f of SAFE_FOODS) {
      // Nothing is stricter while breastfeeding than while pregnant.
      expect([f.key, VERDICTS.indexOf(f.feeding) <= VERDICTS.indexOf(f.pregnant)]).toEqual([f.key, true]);
    }
  });
});

describe('what a message is asking (Better help 3)', () => {
  it('hears "is it safe", in both languages', () => {
    for (const text of ['Can I eat sushi?', 'can i still have coffee', 'Is brie safe?', 'I ate brie yesterday, is that bad?', 'Should I be worried?', '¿Puedo comer sushi?', 'What cheese can I eat?', 'How much coffee can I drink?', '¿Es seguro el queso?', '¿Qué quesos puedo comer?', 'Comí sushi, ¿pasa algo?']) expect([text, asksIfSafe(text)]).toEqual([text, true]);
    for (const text of ['What should I eat for dinner?', 'What can I eat with chicken?', 'I want sushi', '¿Qué ceno hoy?', '¿Qué puedo comer con pollo?', 'Can I sub the rice?']) expect([text, asksIfSafe(text)]).toEqual([text, false]);
  });

  it('hears who it is about, when they say so', () => {
    expect(eatingForIn('Can I have wine while breastfeeding?')).toBe('feeding');
    expect(eatingForIn('¿Puedo tomar café dando pecho?')).toBe('feeding');
    expect(eatingForIn('sushi while pregnant')).toBe('pregnant');
    expect(eatingForIn('estoy embarazada, ¿puedo comer sushi?')).toBe('pregnant');
    expect(eatingForIn('Can I eat chicken breast?')).toBeNull();
  });

  it('hears that it has been eaten already', () => {
    for (const text of ['I ate brie yesterday', 'I had sushi', 'I drank a glass of wine', 'Comí queso fresco', 'Tomé vino', 'Anoche cené sushi']) expect([text, alreadyHad(text)]).toEqual([text, true]);
    for (const text of ['Can I eat brie?', 'Can I have sushi?', '¿Puedo comer brie?', '¿Puedo tomar café?']) expect([text, alreadyHad(text)]).toEqual([text, false]);
  });

  it('never gives Coach a yes for something it only half knows', () => {
    expect(safeFoodNamed('Can I have elderberry syrup?', 'pregnant')?.key).toBe('supplements');
    expect(safeFoodNamed('Can I have a nice cake?', 'pregnant')).toBeNull();
    expect(safeFoodNamed('Can I eat after 8pm?', 'pregnant')).toBeNull();
    expect(safeFoodNamed('Can I eat chicken tonight?', 'pregnant')?.key).toBe('chicken');
  });
});

describe('dishes that are not suggested while pregnant (Better help 3)', () => {
  it('catches what the AI might send, in both languages', () => {
    for (const name of [
      'Salmon sashimi', 'Spicy tuna roll', 'Ahi poke bowl', 'Shrimp ceviche', 'Beef carpaccio', 'Steak tartare', 'Smoked salmon bagel', 'Turkey sub', 'Cold cuts and cheese', 'Prosciutto and melon', 'Queso fresco tacos',
      'Brie and apple toast', 'Ramen with a jammy egg', 'Poached eggs on toast', 'Bean sprouts salad', 'Swordfish skewers', 'Liver and onions', 'Beer-braised chicken',
      'Bagel con salmón ahumado', 'Huevos estrellados', 'Tostadas con queso fresco', 'Hígado encebollado', 'Ostiones al natural', 'Pollo a la cerveza', 'Bistec término medio',
    ])
      expect([name, riskyWhilePregnant(name)]).toEqual([name, true]);
  });

  it('leaves safe dishes alone', () => {
    for (const name of ['Grilled chicken bowl', 'Baked salmon with rice', 'Brussels sprouts and turkey', 'Chicken with red wine vinegar', 'Lentil soup', 'Scrambled eggs and toast', 'Pollo asado con arroz', 'Pollo con vinagre de vino', 'Brócoli con queso', 'Hard-boiled eggs'])
      expect([name, riskyWhilePregnant(name)]).toEqual([name, false]);
  });

  it('reads a whole dish, where "raw shrimp" in the shopping is just shrimp to cook', () => {
    expect(riskyDish({ name: 'Garlic shrimp', ingredients: ['8 oz raw shrimp', '1 cup rice'] })).toBe(false);
    expect(riskyDish({ name: 'Taco bowl', ingredients: ['3 oz ground beef', '1 oz queso fresco'] })).toBe(true);
    expect(riskyDish({ name: 'Lunch box', portion: '4 slices deli ham' })).toBe(true);
    expect(riskyDish({ name: 'Yogurt bowl' })).toBe(false);
  });
});
