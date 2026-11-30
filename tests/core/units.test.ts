import { cmToFtIn, ftInToCm, imperialToMetric, kgToLb, lbToKg, metricToImperial } from '@core/units.ts';

describe('lb and ft/in to metric', () => {
  it('converts pounds to kilograms, stored to 0.1 kg', () => {
    expect(lbToKg(150)).toBe(68);
    expect(lbToKg(200)).toBe(90.7);
    expect(lbToKg(123.4)).toBe(56);
  });

  it('converts feet and inches to centimeters, stored to 0.1 cm', () => {
    expect(ftInToCm(5, 10)).toBe(177.8);
    expect(ftInToCm(5, 4)).toBe(162.6);
    expect(ftInToCm(6, 0)).toBe(182.9);
  });

  it('round-trips what the user typed', () => {
    for (const lb of [98, 150, 199, 287]) expect(kgToLb(lbToKg(lb))).toBe(lb);
    for (let ft = 4; ft <= 7; ft++) {
      for (let inches = 0; inches < 12; inches++) {
        expect(cmToFtIn(ftInToCm(ft, inches))).toEqual({ feet: ft, inches });
      }
    }
  });

  it('carries 12 inches into the next foot', () => {
    expect(cmToFtIn(182.8)).toEqual({ feet: 6, inches: 0 });
  });

  it('converts a whole body both ways', () => {
    expect(imperialToMetric({ weightLb: 150, heightFt: 5, heightIn: 10 })).toEqual({ weightKg: 68, heightCm: 177.8 });
    expect(metricToImperial({ weightKg: 68, heightCm: 177.8 })).toEqual({ weightLb: 150, heightFt: 5, heightIn: 10 });
  });
});
