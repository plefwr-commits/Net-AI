import { readTypedNumbers, TYPED_MAX_CALORIES, TYPED_MAX_PROTEIN_G } from '@core/typedMeal.ts';

describe('a meal typed in by hand', () => {
  it('takes the numbers as given, rounding calories to whole and protein to tenths', () => {
    expect(readTypedNumbers('450', '32')).toEqual({ kind: 'ok', calories: 450, proteinG: 32, proteinLooksHigh: false });
    expect(readTypedNumbers(' 450.6 ', '32,25')).toEqual({ kind: 'ok', calories: 451, proteinG: 32.3, proteinLooksHigh: false });
  });

  it('allows protein alone or calories alone, but not neither', () => {
    expect(readTypedNumbers('', '25')).toMatchObject({ kind: 'ok', calories: 0, proteinG: 25, proteinLooksHigh: false });
    expect(readTypedNumbers('120', '')).toMatchObject({ kind: 'ok', calories: 120, proteinG: 0 });
    expect(readTypedNumbers('', '')).toEqual({ kind: 'empty' });
    expect(readTypedNumbers('0', '0')).toEqual({ kind: 'empty' });
    expect(readTypedNumbers('.', '')).toEqual({ kind: 'empty' });
  });

  it('keeps the limits every meal has', () => {
    expect(TYPED_MAX_CALORIES).toBe(5000);
    expect(TYPED_MAX_PROTEIN_G).toBe(500);
    expect(readTypedNumbers('5000', '500')).toMatchObject({ kind: 'ok' });
    expect(readTypedNumbers('5001', '20')).toEqual({ kind: 'tooMuch', field: 'calories' });
    expect(readTypedNumbers('400', '501')).toEqual({ kind: 'tooMuch', field: 'protein' });
  });

  it('flags protein that more than fills the calories, without blocking it', () => {
    expect(readTypedNumbers('100', '30')).toMatchObject({ kind: 'ok', proteinLooksHigh: true });
    expect(readTypedNumbers('110', '30')).toMatchObject({ kind: 'ok', proteinLooksHigh: false }); // labels round
    expect(readTypedNumbers('', '30')).toMatchObject({ kind: 'ok', proteinLooksHigh: false });
  });
});
