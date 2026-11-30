// Units. The app defaults to lb and ft/in; everything is stored in metric.

export const KG_PER_LB = 0.45359237;
export const CM_PER_INCH = 2.54;
export const INCHES_PER_FOOT = 12;

/** Stored precision for weight_kg and height_cm: one decimal place. */
export function roundTenth(n: number): number {
  return Math.round(n * 10) / 10;
}

export function lbToKg(lb: number): number {
  return roundTenth(lb * KG_PER_LB);
}

/** Whole pounds for display. */
export function kgToLb(kg: number): number {
  return Math.round(kg / KG_PER_LB);
}

export function ftInToCm(feet: number, inches: number): number {
  return roundTenth((feet * INCHES_PER_FOOT + inches) * CM_PER_INCH);
}

/** Whole inches for display, carrying 12 inches into a foot. */
export function cmToFtIn(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / CM_PER_INCH);
  return { feet: Math.floor(totalInches / INCHES_PER_FOOT), inches: totalInches % INCHES_PER_FOOT };
}

export interface ImperialBody {
  weightLb: number;
  heightFt: number;
  heightIn: number;
}

export interface MetricBody {
  weightKg: number;
  heightCm: number;
}

export function imperialToMetric(body: ImperialBody): MetricBody {
  return { weightKg: lbToKg(body.weightLb), heightCm: ftInToCm(body.heightFt, body.heightIn) };
}

export function metricToImperial(body: MetricBody): ImperialBody {
  const { feet, inches } = cmToFtIn(body.heightCm);
  return { weightLb: kgToLb(body.weightKg), heightFt: feet, heightIn: inches };
}
