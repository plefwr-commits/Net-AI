// What a recipe's step asks for, read from its words in English or Spanish. Chef
// mode shows a small moving picture of it (a pan that tosses, a pot that
// simmers), and brings out the step's times and temperatures. A step that names
// two things ("Mix the dough and press it thin") is the first of them, unless it
// has a time: then it's whatever takes that long ("Toss with oil and air-fry for
// 15 minutes" is the oven).

/** `serve` is the dish itself: finishing it, or anything these words can't place. */
export const STEP_KINDS = ['oven', 'pan', 'pot', 'mix', 'chop', 'blend', 'chill', 'build', 'rest', 'serve'] as const;
export type StepKind = (typeof STEP_KINDS)[number];

/** What can take a while. */
const TAKES_TIME: ReadonlySet<StepKind> = new Set(['oven', 'pan', 'pot', 'blend', 'chill', 'rest']);

const BOILED = 'pasta|noodles|rice|spaghetti|macaroni|quinoa|lentils|fideos|espaguetis?|macarrones|arroz|lentejas';

/** Matched on lowercase words without their accents. The earliest match in the step wins, and of two at the same spot, the first here. */
const RULES: readonly (readonly [StepKind, RegExp])[] = [
  ['oven', /\b(?:heat the oven|oven|bak(?:e|ed|ing)|roast|broil|air.?fry|microwave|toast(?:er)?|horno|(?:pre)?calienta el horno|precalienta|hornea\w*|asa(?:lo|la|los|las)?|freidora|microondas|tuesta\w*|gratina\w*)\b/],
  ['pot', new RegExp(String.raw`\b(?:pot|boil|simmer|steam|poach|soak|drain|broth|(?:cook|cocina) (?:the |la |el |los |las )?(?:${BOILED})|olla|calienta el caldo|hierv\w*|cuece\w*|vapor|remoja\w*(?=.*agua)|escurre\w*|caldo|fuego (?:lento|bajo))\b`)],
  [
    'pan',
    /\b(?:pan|skillet|wok|cook|sear|brown|(?<!air.)fry|saute|scramble|griddle|grill|crisp|wilt|warm|heat|melt|soften|flip|sarten|comal|plancha|parrilla|cocina\w*|dora\w*|sella\w*|frie\w*|saltea\w*|sofrie\w*|derrite\w*|suaviza\w*|ablanda\w*|calienta\w*|voltea\w*|revuelv\w* (?:los|las) (?:huevos|claras))\b/,
  ],
  ['blend', /\b(?:blend|blender|pulse|puree|licua\w*|licuadora|procesa\w*)\b/],
  ['chill', /\b(?:chill|freez(?:e|er)|refrigerat(?:e|or)|fridge|overnight|marinate|congela\w*|refrigera\w*|enfria\w*|marina(?:lo|la|los|las|r)?)\b/],
  ['chop', /\b(?:chop|slice|dice|cut|halve|shred|grate|mince|peel|flake|smash|mash|squeeze|crumble|corta\w*|pica(?:lo|la|los|las)?|rebana\w*|ralla\w*|pela(?:lo|la|los|las)?|desmenuza\w*|desmorona\w*|machaca\w*|aplasta\w*|exprime\w*)\b/],
  ['mix', /\b(?:mix|stir|whisk|toss|combine|beat|swirl|season|rub|coat|dress|dredge|mezcla\w*|bate\w*|revuelv\w*|revuelca\w*|incorpora\w*|combina\w*|sazona\w*|alina\w*)\b/],
  ['rest', /\b(?:let|rest|cool|stand|wait|deja\w*|reposa\w*|espera\w*)\b/],
  [
    'build',
    /\b(?:spread|top|layer|fill|stuff|roll|wrap|fold|stack|build|assemble|lay|place|add|pour|sprinkle|scatter|dip|dunk|split|unta\w*|cubre\w*|rellena\w*|enrolla\w*|envuelve\w*|dobla\w*|apila\w*|arma(?:lo|la|los|las)?|pon(?:lo|la|los|las)?|agrega\w*|vierte\w*|espolvorea\w*|esparce\w*|extiende\w*|reparte\w*|acomoda\w*|forma\w*|bana\w*|abre\w*|rocia\w*)\b/,
  ],
  ['serve', /\b(?:serve|finish|garnish|drizzle|enjoy|dig in|spoon|scoop|pile|sirve\w*|termina\w*|decora\w*|corona\w*|disfruta\w*)\b/],
];

const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** The last thing that takes a while in what comes before the time ("Bake at 425 for"). A pan that goes in the oven is the oven's. */
function timed(before: string): StepKind | null {
  let last: { at: number; kind: StepKind } | null = null;
  for (const [kind, words] of RULES) {
    if (!TAKES_TIME.has(kind)) continue;
    for (const m of before.matchAll(new RegExp(words.source, 'g'))) {
      if (kind === 'oven') return kind;
      if (last === null || m.index > last.at) last = { at: m.index, kind };
    }
  }
  return last?.kind ?? null;
}

export function stepKind(step: string): StepKind {
  const time = stepParts(step).findIndex((p) => p.mark && !p.text.includes('°'));
  if (time > 0) {
    const before = stepParts(step).slice(0, time).map((p) => p.text);
    const kind = timed(plain(before.join('')));
    if (kind) return kind;
  }
  const words = plain(step);
  let first: { at: number; kind: StepKind } | null = null;
  for (const [kind, rule] of RULES) {
    const at = words.search(rule);
    if (at >= 0 && (first === null || at < first.at)) first = { at, kind };
  }
  return first?.kind ?? 'serve';
}

const RANGE = String.raw`\d+(?:[.,]\d+)?(?:\s*(?:to|-|–|a)\s*\d+(?:[.,]\d+)?)?`;
const MARKS = new RegExp(String.raw`\d+\s*°\s*[FC](?:\s*\(\d+\s*°\s*[FC]\))?|${RANGE}\s*(?:minutes?|mins?|seconds?|secs?|hours?|hrs?|minutos?|segundos?|horas?)\b`, 'gi');

export interface StepPart {
  text: string;
  /** A time or a temperature: what a cook looks back at the step for. */
  mark: boolean;
}

/** The step in pieces, with its times and temperatures marked. Put together, they're the step as written. */
export function stepParts(step: string): StepPart[] {
  const parts: StepPart[] = [];
  let from = 0;
  for (const m of step.matchAll(MARKS)) {
    if (m.index > from) parts.push({ text: step.slice(from, m.index), mark: false });
    parts.push({ text: m[0], mark: true });
    from = m.index + m[0].length;
  }
  if (from < step.length) parts.push({ text: step.slice(from), mark: false });
  return parts;
}
