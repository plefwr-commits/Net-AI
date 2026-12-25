// Craving Flip and Chef mode's small moving parts: what "Surprise me" picks and
// where its light goes, what a flip keeps, what drops into the bowl, and the
// moving pictures' tracks.

import { setContentLanguage } from '@core/contentLanguage.ts';
import { STEP_KINDS } from '@core/cookStep.ts';
import { CRAVINGS } from '@core/flips.ts';

import { FILLER } from '@/art/bowlArt.ts';
import { COOK_SCENES, type CookScene, type Track } from '@/art/cookArt.ts';
import { drawnIngredients, ingredientArt } from '@/art/foodArtFor.ts';
import { eased } from '@/art/playTrack.ts';
import { BOWL_PLACES, bowlPiece, bowlPlaces } from '@/cook/bowl.ts';
import { SURPRISE_HOPS, SURPRISE_TILES, surpriseBeat, surprisePath, surprisePick } from '@/swap/surprise.ts';
import { tasteOf } from '@/swap/taste.ts';

const fresh = new Map(CRAVINGS.map((c) => [c.key, { made: 0, total: 3, mastered: false }]));
/** Rolls that go around instead of being random. */
const rolls = () => {
  let i = 0;
  return () => (i = (i + 0.37) % 1);
};

describe('Surprise me', () => {
  it('picks one they have never flipped, near the top, and not the same twice', () => {
    const made = new Map(fresh);
    for (const c of CRAVINGS.slice(0, SURPRISE_TILES - 1)) made.set(c.key, { made: 1, total: 3, mastered: false });
    expect(surprisePick(CRAVINGS, made, null, rolls())?.key).toBe(CRAVINGS[SURPRISE_TILES - 1].key);
    const roll = rolls();
    for (let i = 0; i < 40; i++) expect(surprisePick(CRAVINGS, fresh, 'pizza', roll)?.key).not.toBe('pizza');
  });

  it('never picks a craving with no flips for how they eat', () => {
    const only = new Map(CRAVINGS.map((c) => [c.key, { made: 0, total: c.key === 'cake' ? 1 : 0, mastered: false }]));
    expect(surprisePick(CRAVINGS, only, 'cake', rolls())?.key).toBe('cake');
    expect(surprisePick(CRAVINGS, new Map(), null, rolls())).toBeNull();
  });

  it('runs over the tiles in view, never staying on one, slower and slower, onto the pick', () => {
    const path = surprisePath(CRAVINGS, CRAVINGS[4], rolls());
    expect(path).toHaveLength(SURPRISE_HOPS);
    expect(path.at(-1)).toBe(CRAVINGS[4]);
    path.slice(1).forEach((c, i) => expect(c.key).not.toBe(path[i].key));
    const beats = path.map((_, i) => surpriseBeat(i));
    expect(beats).toEqual([...beats].sort((a, b) => a - b));
    expect(beats.reduce((a, b) => a + b, 0)).toBeLessThan(2500);
  });
});

describe('what a flip keeps', () => {
  it('leaves the numbers to the card', () => {
    expect(tasteOf('+18g protein, same cheesy pull')).toBe('Same cheesy pull');
    expect(tasteOf('+18g protein')).toBeNull();
    const lines = () => CRAVINGS.flatMap((c) => c.flips.map((f) => f.gain_line));
    const english = lines();
    setContentLanguage('es');
    const spanish = lines();
    setContentLanguage('en');
    expect(spanish[0]).not.toBe(english[0]);
    for (const line of [...english, ...spanish]) expect(tasteOf(line) ?? '').not.toMatch(/^\+?\d/);
  });
});

describe('the bowl', () => {
  it('gives each ingredient its own drawing, or what stands for its kind', () => {
    expect(bowlPiece('3 oz cooked chicken, sliced')).toEqual({ art: 'drumstick' });
    expect(bowlPiece('1 cup spinach')).toEqual({ filler: 'leaf' });
    expect(bowlPiece('Tomate, cebolla morada y lechuga')).toEqual({ filler: 'round' });
    expect(bowlPiece('1 whole-wheat bun')).toEqual({ filler: 'roll' });
    expect(bowlPiece('7 oz de tofu firme')).toEqual({ filler: 'block' });
    expect(bowlPiece('1 tbsp soy sauce')).toEqual({ filler: 'bottle' });
    expect(bowlPiece('2 tbsp tomato sauce')).toEqual({ filler: 'bottle' });
    expect(bowlPiece('Garlic powder')).toEqual({ filler: 'jar' });
    expect(bowlPiece('Something new')).toEqual({ filler: 'jar' });
    expect(Object.keys(FILLER).sort()).toEqual(['block', 'bottle', 'jar', 'leaf', 'roll', 'round']);
  });

  it('never draws a sauce or a broth as the food it is made from', () => {
    for (const line of ['1 cup chicken broth', '1 tbsp fish sauce', '1/4 cup coconut milk', '1 cda de salsa de pescado', '2 tazas de caldo de pollo', '1 tbsp rice vinegar']) expect([line, ingredientArt(line)]).toEqual([line, null]);
    expect(drawnIngredients(['2 eggs', '1 egg white', '1 slice cheddar'], 'egg')).toEqual(['cheese']);
  });

  it('stands them in its places, the last one ticked in front', () => {
    expect(bowlPlaces([])).toEqual(Array.from({ length: BOWL_PLACES }, () => null));
    expect(bowlPlaces([2, 0])).toEqual([0, null, 2, null, null]);
    expect(bowlPlaces([0, 5])[0]).toBe(5);
    expect(bowlPlaces([5, 0])[0]).toBe(0);
  });
});

describe('the moving pictures over a step', () => {
  const scenes = Object.entries(COOK_SCENES) as [string, CookScene][];
  const tracks = (scene: CookScene): Track[] => [scene.turn, ...scene.parts.flatMap((p) => [p.x, p.y, p.turn, p.tall, p.fade])].filter((t): t is Track => t !== undefined);

  it('has one for every kind but plating, which is the dish itself', () => {
    expect(scenes.map(([kind]) => kind).sort()).toEqual(STEP_KINDS.filter((k) => k !== 'serve').sort());
  });

  it.each(scenes)('%s goes round without a jump', (_, scene) => {
    for (const track of tracks(scene)) {
      const [at, to] = track;
      expect(at).toHaveLength(to.length);
      expect(at[0]).toBe(0);
      expect(at.at(-1)).toBe(1);
      expect([...at].sort((a, b) => a - b)).toEqual([...at]);
      const { inputRange, outputRange } = eased(track);
      expect(inputRange).toHaveLength(outputRange.length);
      expect([...inputRange].sort((a, b) => a - b)).toEqual(inputRange);
      expect(outputRange[0]).toBe(to[0]);
      expect(outputRange.at(-1)).toBeCloseTo(to.at(-1)!, 6);
    }
    // What isn't faded out at the end of a round is where it started, or a whole or half turn from it.
    for (const part of scene.parts) {
      if (part.fade && part.fade[1].at(-1) === 0) continue;
      for (const [, to] of [part.x, part.y].filter((t): t is Track => t !== undefined)) expect(to.at(-1)).toBeCloseTo(to[0], 6);
    }
  });
});
