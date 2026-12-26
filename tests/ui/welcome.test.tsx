import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { foodsForNeeds, needScore } from '@core/feelGood.ts';
import { NOT_EXPECTING, RECIPES } from '@core/recipes.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { copy } from '@/copy/en-US.ts';
import { speakForTests } from '@/copy/languageState.ts';
import { WELCOME_FEELINGS } from '@/screens/setup/welcomeFeelings.ts';
import { WelcomeScreen } from '@/screens/setup/WelcomeScreen.tsx';

import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(async () => {}), restore: jest.fn() }) }));

const text = () => allText(screen.toJSON());

describe('Welcome', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await setReduceMotion(true);
    sessionStore.set({ status: 'none', userId: null, isGuest: false });
  });
  afterEach(() => speakForTests('en'));

  it('lets you try the app before it asks for anything: say how you are, get food that fits', async () => {
    await render(<WelcomeScreen />);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(screen.getByTestId('welcome-feel-tired').props.accessibilityState).toMatchObject({ selected: true });
    expect(text()).toEqual(expect.arrayContaining([copy.feelGood.answers.energy.title, 'Quick turkey chili', 'Lentil bolognese', 'Lean beef tacos']));

    await fireEvent.press(screen.getByTestId('welcome-feel-craving'));
    expect(screen.getByTestId('welcome-feel-craving').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('welcome-feel-tired').props.accessibilityState).toMatchObject({ selected: false });
    expect(screen.getByTestId('welcome-answer')).toHaveTextContent('Yes to something sweet');
    expect(text()).toContain('Banana protein shake');
    expect(text()).not.toContain('Quick turkey chili');

    // Trying it is only trying it.
    expect(track).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('welcome-start'));
    expect(router.push).toHaveBeenCalledWith('/setup/goal');
  });

  it('speaks to women first and never says who the app is not for', async () => {
    await render(<WelcomeScreen />);
    const all = text().join(' ');
    expect(all).toMatch(/your cycle, a new baby and perimenopause/);
    expect(all).not.toMatch(/\b(wom[ae]n|ladies|girls?|her|men)\b/i);
    expect(all).not.toMatch(/\b(calories?|weight|grams?|quests?|streak)\b/i);
  });

  it('says it all in Spanish too', async () => {
    speakForTests('es');
    await render(<WelcomeScreen />);
    expect(text()).toEqual(expect.arrayContaining(['Come para\nsentirte bien.', '¿Cómo estás hoy?', 'Cansancio', 'Antojo']));
  });

  it("shows the app's own dishes for each feeling, safe for anyone who is pregnant", () => {
    for (const { need, dishes } of WELCOME_FEELINGS) {
      const recipes = dishes.map((key) => RECIPES.find((r) => r.key === key)!);
      expect(recipes.every(Boolean)).toBe(true);
      expect(new Set(recipes.map((r) => r.meal)).size).toBe(1);
      expect(dishes.filter((key) => NOT_EXPECTING.has(key))).toEqual([]);
      if (need !== 'good') expect(recipes.every((r) => needScore(r, need) > 0)).toBe(true);
      // On one day of the week or another, these are just what Today would say.
      const said = Array.from({ length: 7 }, (_, dayNumber) =>
        foodsForNeeds({ needs: [need], topics: [], short: [], meal: recipes[0].meal, prefs: { diet: 'any', avoid: [], focus: null, expecting: true }, dayNumber, count: 3 }).map((p) => p.recipe.key).sort(),
      );
      expect(said).toContainEqual([...dishes].sort());
    }
  });
});
