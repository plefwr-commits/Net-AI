// Numbers as the app writes them, the same in English and US Spanish
// (1,420 and 1.5): written out so they are identical on every JS engine.

export function formatNumber(n: number): string {
  const rounded = Math.round(n);
  const sign = rounded < 0 ? '-' : '';
  return sign + String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatGrams(g: number): string {
  return `${formatNumber(g)}g`;
}

/** 0.5 -> "1/2", 1.5 -> "1 1/2", 2 -> "2". Servings are quarter steps. */
export function formatServings(servings: number): string {
  const whole = Math.floor(servings);
  const quarters = Math.round((servings - whole) * 4);
  if (quarters === 4) return String(whole + 1);
  const fraction = ['', '1/4', '1/2', '3/4'][quarters] ?? '';
  if (!fraction) return String(whole);
  return whole === 0 ? fraction : `${whole} ${fraction}`;
}
