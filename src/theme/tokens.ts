// THE design tokens. Every color, gradient, font, size, spacing value and
// duration in the app lives here; components read tokens and never raw values.
//
// The look (DESIGN.md): white marble and gold. Pages are marble, edges are gold
// hairlines, text is a warm near-black. Gold is the one thing to do and the
// protein win; calories are the quiet grey marble. The big gold and marble
// surfaces are drawn as materials (components/Material.tsx), not flat color.
// Rules this file enforces (see tests/guards/tokens.test.ts):
// - Every color is a marble, a gold, a bronze or a warm near-black. No cold
//   grey, no purple, no red or warning colors at all.
// - A color used as a fill is light enough for dark text on it. The same color
//   as text or an icon on white uses its deeper twin (see readable).
// - Over the max, the energy ring stays the same color: it is simply full.
// - Disabled states and placeholder text are the text color at 50% opacity.
// - Text is 13px minimum.

/** The app's two looks. Both are marble and gold; blush is the softer one. */
export const LOOKS = ['blush', 'marble'] as const;
export type Look = (typeof LOOKS)[number];

/**
 * The marble look. Only this file may contain hex values. The marble, gold and
 * grey marble were measured from one reference (white armor on a gold throne,
 * in a marble hall), so they belong together: each gold is the same metal in
 * more or less light. The materials in assets/textures use the same tones.
 */
const MARBLE = {
  // White marble: cards in full light, a tile on a card, then the page, then its shaded veins.
  white: '#F6F5F2',
  ivory: '#EDEAE2',
  marble: '#E4E2DA',
  marbleDeep: '#DCD5C8',
  /** The page picture's own tone at its top and its foot, for what has to vanish into the page. */
  pageTop: '#E6E4DE',
  pageFoot: '#E6E4DE',
  sand: '#D1C9B8',
  ink: '#191515',
  // Gold, from full light to shade.
  goldLight: '#DEB767',
  goldBright: '#D3AA4A',
  gold: '#BD8D34',
  goldPressed: '#B3832C',
  amber: '#A97725',
  umber: '#865B1D',
  /** Gold leaf thin enough for the marble to show through. */
  champagne: '#E1CC9C',
  /** Where the gold meets the brown marble. */
  bronze: '#A3805A',
  // Grey marble.
  stone: '#9F988F',
  stoneLight: '#C0BCB3',
  pearl: '#D4CEC1',
  // The deep twins: these colors as text and icons on marble.
  goldDeep: '#6F480B',
  amberDeep: '#784C07',
  bronzeDeep: '#5E4630',
  stoneDeep: '#57504B',
  /** Big gold numbers and titles: they're large enough to read a step brighter. */
  goldTitle: '#8F5E13',
  /** What a chip turns when it's chosen. */
  chosen: '#E1CC9C',
  /** Laid thin, the edge of a card, a divider, and the empty part of a bar. */
  edge: '#865B1D',
  /** The square behind an icon or a drawing. Side by side they take turns. */
  tile: '#EDEAE2',
  tileButter: '#EDEAE2',
  tileSand: '#EDEAE2',
  /** The paler paint in the food drawings: the same in both looks, like the food. */
  cream: '#E1CC9C',
  china: '#F6F5F2',
  // The flowers: petals from the outside in, their middle, leaves, and the line around them.
  petalOuter: '#F6F5F2',
  petalMiddle: '#E1CC9C',
  petalInner: '#DEB767',
  petalHeart: '#D3AA4A',
  petalEye: '#BD8D34',
  leaf: '#E1CC9C',
  petalLine: '#6F480B',
  /** Laid thin behind a gold word, in a chip. */
  wash: '#A97725',
  /** Her in the move drawings: her skin, the side of her in shade, and what she wears. */
  skin: '#EFCFA6',
  skinShade: '#E3BC88',
  shirt: '#F6F5F2',
} as const;
type Palette = Readonly<Record<keyof typeof MARBLE, string>>;

/**
 * The blush look: the same marble in morning light. White turns warm, the page
 * and the tiles take a wash of blush, the grey marble becomes rose clay, and
 * every gold stays the metal it is.
 */
const BLUSH: Palette = {
  ...MARBLE,
  white: '#FFFBF7',
  ivory: '#FBE9DF',
  marble: '#F2E7DD',
  marbleDeep: '#EFDCCF',
  pageTop: '#F5E3D8',
  pageFoot: '#F1E8DF',
  sand: '#F1D6C8',
  champagne: '#F6D9C6',
  stone: '#D0A18F',
  stoneLight: '#E9C6B8',
  pearl: '#F4DCD1',
  stoneDeep: '#6B4A3F',
  chosen: '#F8D5C6',
  edge: '#BE7F4E',
  tile: '#FBE3DA',
  tileButter: '#FBEBD3',
  tileSand: '#F6EAD9',
  petalOuter: '#FCEBE3',
  petalMiddle: '#FADCD0',
  petalInner: '#F7CDBE',
  petalHeart: '#F3BDAA',
  petalEye: '#D3AA4A',
  leaf: '#F7EAD0',
  petalLine: '#BD8D34',
  wash: '#F0A978',
  shirt: '#F3BDAA',
};

const PALETTE: Record<Look, Palette> = { marble: MARBLE, blush: BLUSH };

export const opacity = {
  /** Disabled states and placeholder text. */
  muted: 0.5,
  /** Hairline borders and outlines. */
  hairline: 0.22,
  /** The quiet edge of a card or a divider between rows. */
  line: 0.26,
  /** An edge that needs to be seen. */
  edge: 0.5,
  /** Secondary text: descriptions under a title. */
  secondary: 0.74,
  /** Small labels: the quietest text that still reads easily on every surface. */
  quiet: 0.64,
  /** Ring tracks. */
  track: 0.16,
  /** Ripples, glows and soft highlights. */
  soft: 0.26,
  /** Glass surfaces over the background glow. */
  glass: 0.72,
  /** The page behind a sheet that slides up. */
  dim: 0.45,
  pressed: 0.85,
  /** The orb's fill, soft enough for text to read on top. */
  orbFill: 0.42,
  /** The background glow at the top of each screen. */
  ambient: 0.16,
  full: 1,
  none: 0,
} as const;

export function withOpacity(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** A fill color's deep twin, for the same color as text or an icon on white. */
const deepTwins = (p: Palette): [string, string][] => [
  [p.gold, p.goldDeep],
  [p.goldPressed, p.goldDeep],
  [p.goldBright, p.goldDeep],
  [p.goldLight, p.goldDeep],
  [p.champagne, p.goldDeep],
  [p.amber, p.amberDeep],
  [p.bronze, p.bronzeDeep],
  [p.umber, p.bronzeDeep],
  [p.stone, p.stoneDeep],
  [p.stoneLight, p.stoneDeep],
  [p.pearl, p.stoneDeep],
];
const DEEP: Readonly<Record<string, string>> = Object.fromEntries([...deepTwins(MARBLE), ...deepTwins(BLUSH)]);

/** Gold is too light to read on white, so text and icons take the deeper gold. */
export function readable(tint: string): string {
  return DEEP[tint] ?? tint;
}

/** The same, for text of 32px and up: gold can show more of its shine there. */
export function readableBig(tint: string): string {
  const deep = readable(tint);
  return deep === MARBLE.goldDeep || deep === MARBLE.amberDeep ? MARBLE.goldTitle : deep;
}

function paintColors(p: Palette) {
  return {
    background: p.marble,
    backgroundDeep: p.marbleDeep,
    surface: p.white,
    surfaceRaised: p.ivory,
    surfaceHigh: p.sand,
    /** The square behind an icon or a drawing (see tileFor). */
    tile: p.tile,
    glass: withOpacity(p.white, opacity.glass),

    text: p.ink,
    /** Descriptions under a title. */
    textSecondary: withOpacity(p.ink, opacity.secondary),
    /** Small labels and captions. */
    textQuiet: withOpacity(p.ink, opacity.quiet),
    /** Text at 50%: disabled states and placeholder text. */
    textMuted: withOpacity(p.ink, opacity.muted),

    /** The one accent: links, the selected state, the tab you're on. */
    accent: p.gold,
    accentDeep: p.goldBright,
    /** The rim of a gold plate, where the metal turns away from the light. */
    plateRim: withOpacity(p.umber, opacity.muted),
    /** The light along a gold plate's top edge. */
    plateLight: withOpacity(p.white, opacity.edge),
    accentSoft: withOpacity(p.gold, opacity.soft),
    accentFaint: withOpacity(p.gold, opacity.track),
    /** The empty part of a neutral ring or bar. */
    track: withOpacity(p.edge, opacity.track),
    /** A chip or small button that's on: champagne, so full gold stays the one main button. */
    chosen: p.chosen,
    /** The white knob, dot or spark drawn on a gold or stone fill. */
    bright: p.white,
    /** The camera while it starts, and the watch's own screen: the two dark panes. */
    dark: p.ink,
    onDark: p.white,
    onDarkSoft: withOpacity(p.white, opacity.secondary),
    /** The quiet edge of a card, and the divider between rows: a hairline of old gold. */
    border: withOpacity(p.edge, opacity.line),
    /** An edge that needs to be seen: an input, a selected option. */
    borderStrong: withOpacity(p.edge, opacity.edge),
    /** The gold line around a white button. */
    borderGold: p.gold,

    /** The one primary button per screen: solid gold with dark text. */
    primary: p.gold,
    primaryPressed: p.goldPressed,
    onPrimary: p.ink,
    primaryDisabled: withOpacity(p.gold, opacity.hairline),

    /** Energy (calories): the same color at every fill level, including full. */
    orbFill: p.stoneLight,
    orbFillSoft: withOpacity(p.stoneLight, opacity.orbFill),
    orbEdge: p.stone,
    orbFillDeep: p.stone,
    orbTrack: withOpacity(p.stone, opacity.track),
    energy: p.stone,
    energyEnd: p.stoneLight,
    /** Protein: the win. */
    ringFill: p.amber,
    ringFillEnd: p.goldLight,
    ringTrack: withOpacity(p.amber, opacity.track),
    protein: p.amber,
    proteinSoft: withOpacity(p.wash, opacity.soft),
    /** Swaps. */
    swap: p.bronze,
    swapSoft: withOpacity(p.bronze, opacity.soft),
    /** Workouts add room, so they shine gold. */
    workout: p.gold,
    workoutSoft: withOpacity(p.gold, opacity.soft),
    flameLit: p.amber,
    flameTip: p.goldBright,
    flameUnlit: withOpacity(p.edge, opacity.edge),
    gold: p.goldBright,
    /** A mastered craving's tile (Stage 13). */
    goldSoft: withOpacity(p.goldBright, opacity.track),
    /** Week Wrapped (Stage 27): a white wash on the gold story colors. */
    onPrimarySoft: withOpacity(p.white, opacity.muted),

    /** Stage 43: fiber, the second star, and the garden's six plant groups. */
    fiber: p.bronze,
    fiberSoft: withOpacity(p.bronze, opacity.soft),
    fiberTrack: withOpacity(p.bronze, opacity.track),
    plantVeg: p.gold,
    plantFruit: p.amber,
    plantBeans: p.umber,
    plantGrains: p.champagne,
    plantNuts: p.stone,
    plantHerbs: p.bronze,
    soil: withOpacity(p.stone, opacity.track),
    soilEdge: withOpacity(p.stone, opacity.hairline),
    stem: p.umber,

    /** Stage 44, Food and feel: each feeling its own color, and the lab's glass. */
    feelEnergy: p.goldBright,
    feelMood: p.stone,
    feelGut: p.gold,
    feelEnergySoft: withOpacity(p.goldBright, opacity.soft),
    feelMoodSoft: withOpacity(p.stone, opacity.soft),
    feelGutSoft: withOpacity(p.gold, opacity.soft),
    labGlass: withOpacity(p.stone, opacity.track),
    labGlassEdge: withOpacity(p.stone, opacity.hairline),

    /** Stage 46, the GLP-1 shield: a color for each quarter, its empty track, the rim, and the rim when the shield is up. */
    shieldProtein: p.amber,
    shieldWater: p.stone,
    shieldWaterSoft: withOpacity(p.stone, opacity.soft),
    shieldFiber: p.bronze,
    shieldMeals: p.goldBright,
    shieldProteinTrack: withOpacity(p.amber, opacity.track),
    shieldWaterTrack: withOpacity(p.stone, opacity.track),
    shieldFiberTrack: withOpacity(p.bronze, opacity.track),
    shieldMealsTrack: withOpacity(p.goldBright, opacity.track),
    shieldRim: withOpacity(p.stone, opacity.soft),
    shieldUp: p.goldBright,
    shieldGlow: withOpacity(p.goldBright, opacity.soft),

    /** Stage 47, cycle-aware mode: a color for each phase, its soft fill, and the ring's track. */
    cyclePeriod: p.umber,
    cycleFollicular: p.goldLight,
    cycleOvulation: p.gold,
    cycleLuteal: p.stone,
    cyclePeriodSoft: withOpacity(p.umber, opacity.soft),
    cycleFollicularSoft: withOpacity(p.goldLight, opacity.soft),
    cycleOvulationSoft: withOpacity(p.gold, opacity.soft),
    cycleLutealSoft: withOpacity(p.stone, opacity.soft),
    cycleTrack: withOpacity(p.edge, opacity.track),

    /** Stage 48, recovery days: the recharge battery's three cells, its empty track, and its gold rim when full. */
    recharge: p.stone,
    rechargeSoft: withOpacity(p.stone, opacity.soft),
    rechargeProtein: p.amber,
    rechargeFiber: p.bronze,
    rechargeWater: p.stone,
    rechargeTrack: withOpacity(p.edge, opacity.track),
    rechargeRim: withOpacity(p.edge, opacity.hairline),
    rechargeFull: p.goldBright,
    rechargeGlow: withOpacity(p.goldBright, opacity.soft),
    /** Stage 48, the muscle streak: a muscle day, a day with half of one, and a locked week. */
    muscle: p.amber,
    muscleSoft: withOpacity(p.amber, opacity.soft),
    muscleTrack: withOpacity(p.amber, opacity.track),
    muscleLocked: p.goldBright,
    /** Stage 49, protein per dollar: a smart buy, good value, the rest, and the shelf's medals. */
    valueGreat: p.goldBright,
    valueGreatSoft: withOpacity(p.goldBright, opacity.soft),
    valueGood: p.gold,
    valueGoodSoft: withOpacity(p.gold, opacity.soft),
    valueFair: withOpacity(p.ink, opacity.muted),
    valueFairSoft: withOpacity(p.edge, opacity.track),
    valueBarTrack: withOpacity(p.edge, opacity.track),
    medalFirst: p.goldBright,
    medalSecond: p.pearl,
    medalThird: p.bronze,
    /** Stage 50, Net AI Plus: its badge and glow, a claimed price, and the staircase's track. */
    plus: p.goldBright,
    plusSoft: withOpacity(p.goldBright, opacity.soft),
    plusFaint: withOpacity(p.goldBright, opacity.track),
    plusClaimed: p.amber,
    plusStairTrack: withOpacity(p.edge, opacity.track),
    // Stage 54: a first-week game arriving, in the brighter gold.
    unlock: p.goldBright,
    unlockSoft: withOpacity(p.goldBright, opacity.soft),
    unlockFaint: withOpacity(p.goldBright, opacity.track),
    unlockRay: withOpacity(p.goldBright, opacity.ambient),
    // Stage 55: welcome back. The comeback run burns amber; the welcome's sparks and ring are gold.
    comeback: p.amber,
    comebackSoft: withOpacity(p.amber, opacity.soft),
    comebackFaint: withOpacity(p.amber, opacity.track),
    comebackSpark: p.goldBright,
    comebackRing: withOpacity(p.goldBright, opacity.soft),
    // Stage 56: streak freezes are pearl crystals: pearl on top, stone below, an outline when not held yet.
    freeze: p.pearl,
    freezeDeep: p.stone,
    freezeSoft: withOpacity(p.pearl, opacity.muted),
    freezeFaint: withOpacity(p.pearl, opacity.soft),
    freezeEmpty: withOpacity(p.stone, opacity.muted),
    freezeShine: withOpacity(p.white, opacity.glass),
    // Stage 57: the golden invite ticket. Dark ink on gold, its code in soft tiles, a row of holes where it tears.
    ticket: p.goldBright,
    ticketSoft: withOpacity(p.goldBright, opacity.soft),
    ticketFaint: withOpacity(p.goldBright, opacity.track),
    ticketTile: withOpacity(p.white, opacity.muted),
    ticketHole: withOpacity(p.ink, opacity.soft),
    ticketRay: withOpacity(p.goldBright, opacity.ambient),
    ticketEmpty: withOpacity(p.goldBright, opacity.hairline),
    // Stage 51: the report is a light page, so it prints well and reads on any screen. The in-app preview is the same paper.
    printPaper: '#FFFEFC',
    printTint: '#F1EEE6',
    printInk: '#191515',
    printInkSoft: '#57504B',
    printLine: '#DCD5C8',
    printAccent: '#6F480B',
    printProtein: '#865B1D',
    printFiber: '#75593C',
    printPlant: '#7B5C1C',
    printSleep: '#5E4630',
    printEnergy: '#784C07',
    printMood: '#69615A',
    printGut: '#825C28',
    reportShadow: p.ink,

    ambientEnergy: withOpacity(p.champagne, opacity.glass),
    ambientProtein: withOpacity(p.amber, opacity.soft),
    /** Behind a full-screen moment: solid marble, so nothing ghosts through the words. */
    scrim: p.marble,
    /** The page behind a sheet that slides up. */
    dim: withOpacity(p.ink, opacity.dim),
    shadow: p.ink,
  } as const;
}

/** Two-stop gradients, start to end. Every one is light enough for dark text on it. */
function paintGradients(p: Palette) {
  return {
    energy: [p.stone, p.stoneLight],
    protein: [p.amber, p.goldLight],
    /** A ring drawn as a gold band: the light catches it twice on the way around. */
    proteinBand: [p.amber, p.goldLight, p.gold, p.goldBright, p.amber],
    swap: [p.bronze, p.champagne],
    flame: [p.amber, p.goldBright],
    /** Badge tiers 1 to 3 (Stage 6): bronze, pearl, gold. */
    badgeTiers: [p.bronze, p.pearl, p.goldBright],
    /** A 30-day streak burns white-hot (Stage 6 flame tiers). */
    flameHot: [p.gold, p.champagne],
    primary: [p.gold, p.goldBright],
    /** A plain card's surface: flat, so it reads as one calm plane. */
    card: [p.white, p.white],
    /** First light: the check-in's sky before you've said how you slept. */
    dawn: [p.white, p.champagne],
    /** Where a scrolling page meets something still: the marble, thinning to nothing. */
    pageEdge: [p.pageTop, withOpacity(p.pageTop, opacity.none)],
    pageFoot: [p.pageFoot, withOpacity(p.pageFoot, opacity.none)],
    /** The band of light that sweeps across a badge. */
    shine: [withOpacity(p.white, opacity.none), withOpacity(p.white, opacity.glass), withOpacity(p.white, opacity.none)],
    /** The shade at the foot of the live camera, so its buttons and hint read over any plate. */
    cameraFoot: [withOpacity(p.ink, opacity.none), withOpacity(p.ink, opacity.dim)],
    /** Stage 33: the coach's moves, each its own color. */
    movePlan: [p.gold, p.champagne],
    moveFridge: [p.amber, p.goldBright],
    moveSurprise: [p.goldBright, p.champagne],
    moveQuiz: [p.stone, p.pearl],
    moveNoticed: [p.bronze, p.champagne],
    movePlate: [p.stoneLight, p.champagne],
    /** Stage 43: fiber's bar, and the garden's hero. */
    fiber: [p.bronze, p.gold],
    garden: [p.goldBright, p.champagne],
    /** Stage 44: the lab's hero, a tube filling, and a result reveal. */
    lab: [p.stoneLight, p.champagne],
    labTube: [p.gold, p.goldBright],
    labResult: [p.goldBright, p.champagne],
    /** Stage 46: the GLP-1 companion's hero and its shield-up badge. */
    glp1: [p.stoneLight, p.pearl],
    shieldUp: [p.goldBright, p.amber],
    /** Stage 47: cycle-aware mode's hero. */
    cycle: [p.goldBright, p.champagne],
    /** Stage 48: a recovery day's hero, the battery once recharged, and the muscle streak's badge. */
    recovery: [p.stone, p.pearl],
    recharged: [p.goldBright, p.amber],
    muscle: [p.amber, p.goldBright],
    /** Stage 49: the protein shelf's hero, and a smart buy's stamp. */
    value: [p.goldBright, p.champagne],
    smartBuy: [p.goldBright, p.amber],
    /** Stage 50: the Plus hero and badge, a price drop to claim, and the staircase growing lighter from month 1 to the floor. */
    plus: [p.gold, p.champagne],
    plusBadge: [p.goldBright, p.champagne],
    plusDrop: [p.goldBright, p.amber],
    plusStairs: [p.amber, p.goldPressed, p.gold, p.goldBright, p.goldLight, p.champagne],
    /** Stage 54: an opened day on the first-week track, the vault as it opens, and the week-done trophy. */
    weekNode: [p.gold, p.goldBright],
    unlockVault: [p.goldBright, p.champagne],
    firstWeekDone: [p.amber, p.goldBright],
    /** Stage 51: the band across the top of the report, and its stamp. */
    printBand: [p.gold, p.goldBright],
    reportStamp: [p.gold, p.champagne],
    /** Stage 57: the golden invite ticket and its tear-off stub. */
    inviteTicket: [p.goldBright, p.amber],
    inviteStub: [p.amber, p.goldBright],
  } as const;
}

/**
 * The food drawings (art/foodArt.ts): five paints, the line around them, and a
 * noodle's two widths. Widths are on the drawing's own 48-point grid.
 */
/** The five faces of the daily check-in (FeelFace.tsx), drawn on a 48-unit grid in the food drawings' gold line. */
function paintFeelFace(p: Palette) {
  return {
    line: p.goldDeep,
    fill: p.white,
    picked: p.chosen,
    /** The warmth in the cheeks of a good day. */
    cheek: p.goldLight,
    cheekSoft: 0.6,
    lineWidth: 2,
  } as const;
}

/** Women part 2: the bouquet and the flower to breathe with, on a 160-unit and a 104-unit grid. */
function paintFlower(p: Palette) {
  return {
    line: p.petalLine,
    lineWidth: 0.9,
    veinWidth: 0.6,
    /** Around a day's small flower on Progress, which is drawn a third of the size. */
    dayWidth: 2.4,
    /** Around the day's flower while it's still a small bud over the questions. */
    smallWidth: 1.6,
    /** Petals, outside in. */
    outer: p.petalOuter,
    middle: p.petalMiddle,
    inner: p.petalInner,
    heart: p.petalHeart,
    /** A daisy's or a peony's middle. */
    eye: p.petalEye,
    /** A sunflower's petals and its seeds. */
    sun: p.goldLight,
    sunSoft: p.goldBright,
    seed: p.umber,
    leaf: p.leaf,
    stem: p.umber,
    stemWidth: 1.6,
    ribbon: p.goldLight,
  } as const;
}
/** How open the flower rests while someone chooses (0 is a bud, 1 is in full bloom). */
export const flowerOpen = {
  resting: 0.7,
  /** The day's flower as the check-in starts, and at its last question. */
  bud: 0,
  almost: 0.72,
} as const;

function paintFoodArt(p: Palette) {
  return {
    marble: p.china,
    cream: p.cream,
    bright: p.goldBright,
    amber: p.amber,
    dark: p.goldDeep,
    line: p.goldDeep,
    /** How much of the line a texture mark keeps. */
    soft: 0.55,
    lineWidth: 1.5,
    /** Around the lid, which is drawn bigger than the dish under it. */
    fineWidth: 1.1,
    rope: 5.4,
    ropeInside: 2.4,
  } as const;
}

/** How a move is done (art/moveArt.ts), on a 200-unit stage: her, what she holds on to, and the line around them. */
function paintMoveArt(p: Palette) {
  return {
    line: p.goldTitle,
    skin: p.skin,
    skinFar: p.skinShade,
    top: p.shirt,
    leg: p.goldLight,
    legFar: p.goldBright,
    shoe: p.white,
    hair: p.goldDeep,
    marble: p.white,
    cream: p.leaf,
    bright: p.goldBright,
    dark: p.goldTitle,
    /** The mat, the bed and the hills. */
    soft: p.chosen,
    /** How much of the line the floor and a rail keep. */
    faint: 0.45,
    lineWidth: 1.5,
    /** On a drawing as small as a row's, as wide as this on the screen. */
    thin: 0.9,
  } as const;
}

/** A milestone's medal (Badge.tsx): the ribbon behind it, the line and beads struck into its edge, and the laurel on its face. */
function paintMedal(p: Palette) {
  return {
    line: p.goldDeep,
    ribbon: p.amber,
    ribbonLight: p.goldLight,
    leaf: p.goldBright,
    shadow: p.umber,
  } as const;
}
/** Its shape (angles in degrees, from the bottom of the wreath up). */
export const medalShape = {
  bead: 3,
  beads: 52,
  beadInset: 9,
  wreath: 37,
  leafFrom: 18,
  leafTo: 128,
  leafLength: 15,
  leafWidth: 6,
  leafTilt: 16,
  ribbonDrop: 30,
  ribbonGap: 2,
  ribbonWidth: 26,
  ribbonLean: 12,
  ribbonNotch: 9,
} as const;

const paintCelebration = (p: Palette) => [p.gold, p.goldBright, p.champagne, p.amber, p.bronze, p.pearl];

/**
 * Plus Jakarta Sans, one family per weight (loaded in the root layout). Three
 * weights do the work: bold for big numbers and screen titles, semibold for
 * titles and labels, regular for reading. Nothing shouts.
 */
export const fontFamily = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
} as const;

export const fontSize = {
  /** The smallest text in the app. */
  caption: 13,
  small: 14,
  body: 16,
  bodyLarge: 18,
  title: 24,
  headline: 32,
  display: 48,
  hero: 64,
} as const;

/** A name in a small tile (TileLabel): how many letters fit at full size on a phone this wide, and how small a longer one may get. */
export const tileLabel = { letters: 8, onWidth: 360, smallest: 0.6 } as const;

export const lineHeight = {
  caption: 18,
  small: 20,
  body: 23,
  bodyLarge: 26,
  title: 30,
  headline: 38,
  display: 54,
  hero: 70,
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

/** Big numbers are drawn a little tighter. */
export const letterSpacing = {
  tight: -1,
  /** Titles a size under the big numbers. */
  snug: -0.3,
  normal: 0,
  label: 0.8,
} as const;

export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  huge: 64,
} as const;

/** Side gutter for every screen. */
export const gutter = spacing.xl - spacing.xs;

export const size = {
  /** Home's rings: energy outside, protein inside. */
  rings: 268,
  /** On a short screen the rings shrink to this, so the main button stays in view. */
  ringsMin: 220,
  ringsStroke: 20,
  ringsGap: 10,
  ringTip: 10,
  orb: 240,
  orbReveal: 260,
  orbRippleScale: 1.12,
  proteinRing: 96,
  proteinRingStroke: 10,
  flame: 28,
  buttonHeight: 56,
  inputHeight: 52,
  /** A field for a few lines of text. */
  fieldTall: 112,
  touchMin: 44,
  hitSlop: 12,
  iconSm: 16,
  /** An icon inside a list row's tile. */
  iconRow: 20,
  iconMd: 24,
  iconLg: 32,
  /** The one icon a whole card is about. */
  iconHero: 88,
  /** The night drawn on the check-in's first question. */
  nightSky: 220,
  borderWidth: 1.5,
  /** A card's edge and the divider between rows. */
  hairline: 1,
  /** The bar at the top of a screen, its round button, and how far a page scrolls before the bar takes its name. */
  topBar: 48,
  /** The least room above the bar. A browser page has no status bar to give it any. */
  topRoom: 12,
  barButton: 40,
  barNameAfter: 56,
  /** A list row: an icon tile, a title and a line under it. */
  rowMin: 64,
  iconTile: 40,
  /** Her gentle week: a day's round mark, the small one on Today, and the thread that joins them. */
  weekMark: 44,
  weekMarkSmall: 32,
  weekThread: 2,
  /** The picture that stands where the camera will be, before the phone says yes. */
  cameraTile: 64,
  /** Phones shorter than this get the short form of the welcome screen. */
  shortScreen: 700,
  /** On a page shorter than this Home shows its main button before the fiber and plants. */
  homeShortUnder: 730,
  /** A food drawing: on a tile, in a list row, and big in the middle of a moment. */
  foodArt: 40,
  foodArtRow: 30,
  foodArtBig: 72,
  /** How a move is done: beside its name, moving, and one of the two that stay still. */
  moveTile: 52,
  moveArt: 208,
  moveStill: 132,
  /** On a screen shorter than this the drawing is smaller, so the countdown fits above the button. */
  moveArtShortUnder: 780,
  moveArtShort: 164,
  /** The countdown under a drawing: its ring, and how thick that is. */
  moveTimer: 68,
  moveRing: 7,
  /** A scanned meal's plate: at its own size, its well, and the room it has to grow into. */
  plate: 64,
  plateWell: 48,
  plateStage: 92,
  plateArt: 36,
  /** Tonight's dinner: the drawing, and the panel it sits on. */
  dinnerArt: 104,
  dinnerPanel: 148,
  /** The lid over a dish: its size, how far it hops and tips while the dish is being picked, how far it tips as it lifts, and the glints it lets out. */
  lid: 144,
  lidHop: 7,
  lidRock: 4,
  lidTip: 18,
  lidGlint: 14,
  /** A clue lying face down: the card, the bud and the stars on its back, and how far it rocks. Put away, how far it slides and tips. */
  clueBack: 92,
  clueFlower: 76,
  clueStar: 14,
  clueRock: 1.2,
  slideAway: 360,
  slideTilt: 5,
  /** A tick's burst: how far its specks fly, how big they are and the ring that goes out with them. */
  tickReach: 26,
  tickSpeck: 5,
  tickRing: 34,
  /** The line drawn through something that's in the cart. */
  strike: 2,
  /** The cart that rides along the shopping bar, and the bar it rides on. */
  cartDisc: 32,
  cartTrack: 10,
  /** The full basket at the end of a shop, what's in it, and how far that falls. */
  basket: 148,
  basketFood: 58,
  basketDrop: 96,
  /** Chef mode: the bowl what's gathered drops into, how big each thing in it is, how far it falls and how high the full bowl jumps; the moving picture over a step; and a step's timer. */
  bowl: 148,
  bowlFood: 52,
  bowlDrop: 90,
  bowlJump: 1.08,
  stepScene: 116,
  stepTimer: 68,
  stepTimerRing: 6,
  /** How much of a part has to be on the screen before it comes to life. */
  seenAfter: 110,
  lidGlintReach: 96,
  swapCard: 320,
  optionCardMinHeight: 76,
  segmentHeight: 44,
  toggleWidth: 52,
  toggleHeight: 32,
  toggleKnob: 26,
  toggleKnobInset: 3,
  fieldNarrow: 72,
  fieldYear: 96,
  contentMaxWidth: 560,
  /** Phones narrower than this (360 points across) drop a header's extra words. */
  narrowPhone: 380,
  proteinWinRing: 200,
  proteinWinRingStroke: 16,
  burstScale: 1.6,
  mealActionWidth: 88,
  /** How far a meal row must be dragged before it opens. */
  swipeOpenThreshold: 48,
  swipeStartSlop: 10,
  sheetMaxWidth: 560,
  cameraHeight: 400,
  cameraMin: 280,
  /** The camera's gold shutter, its white rim, and the round buttons beside it. */
  shutter: 72,
  shutterRim: 4,
  shutterSide: 44,
  scannerHeight: 220,
  recipeCardHeight: 260,
  pageDot: 8,
  /** The Pace Dial: its draggable thumb, the track it runs on, each stop, and Steady's glow. */
  paceThumb: 28,
  paceTrack: 4,
  paceStop: 10,
  paceGlow: 40,
  /** Perspective for the card flip. */
  flipPerspective: 900,
  statIcon: 36,
  badge: 132,
  badgeFace: 100,
  confetti: 9,
  confettiSpread: 300,
  confettiRise: 340,
  floatRise: 64,
  sourceDot: 40,
  glowBlur: 28,
  pressScale: 0.96,
  ambientHeight: 420,
  /** Workout screen: an activity tile, and each minutes chip. */
  activityTile: 88,
  minutesChip: 56,
  /** Meal ideas deck: the card, how far a drag must go to decide, where a decided card flies, its tilt, and the peeking card behind. */
  ideaCard: 384,
  /** Tall enough for the picture too. */
  ideaCardTall: 480,
  /** Under this, the front keeps to the name, the hook and the numbers. */
  ideaCardTight: 356,
  ideaSwipeThreshold: 110,
  ideaFlyDistance: 560,
  ideaTiltDeg: 12,
  /** An empty screen's fanned cards, and their width over their height. */
  emptyCard: 104,
  emptyCardShape: 0.72,
  ideaPeekOffset: 14,
  ideaPeekScale: 0.94,
  /** One card in Log food's "Your usuals" row. */
  usualCard: 148,
  /** Progress screen: the protein chart's height, a bar's width, and a 4-week grid square. */
  progressChart: 150,
  progressBar: 26,
  progressCell: 30,
  /** A day orb in Home's week row, and the big one in its day sheet. */
  miniOrb: 38,
  /** The week's challenge orb on Home. */
  weekOrb: 72,
  /** Home's liquid orb: the protein halo around it, and its waves and bubbles. */
  haloStroke: 12,
  haloGap: 10,
  waveHeight: 14,
  bubble: 8,
  swatch: 44,
  /** The level badge on Home (a ring of XP around the level number). */
  levelBadge: 48,
  levelStroke: 4,
  lookPreview: 132,
  /** The share card's width, and its level medal. */
  shareCard: 320,
  /** The tab bar's height (above the home indicator), and its raised "+" orb. */
  tabBar: 64,
  addOrb: 44,
  addIcon: 26,
  quickTile: 104,
  shareMedal: 96,
  dayOrb: 112,
  sheetSlide: 520,
  /** About you (Stage 10): a ruler's step, its height and tick lengths, a wheel row, and the step orbs. */
  rulerTick: 12,
  rulerHeight: 76,
  rulerMajor: 40,
  rulerMid: 26,
  rulerMinor: 14,
  rulerNeedle: 4,
  wheelItem: 44,
  wheelVisible: 5,
  stepIcon: 72,
  /** Craving Flip (Stage 12): a craving tile, the plate on a page that isn't there, the protein bar, what's in a flip around its picture, and the ring around the coin that's showing. */
  cravingTile: 104,
  tileLift: 1.07,
  flipArt: 112,
  boostBar: 8,
  flipExtra: 46,
  flipExtraRise: 14,
  coin: 40,
  coinRing: 50,
  /** How far the craving rocks before it turns, in degrees. */
  flipWobble: 14,
  /** A craving tile's collection dot (Stage 13). */
  flipDot: 6,
  /** A big dial with a number in it (a workout's timer, the day's score), its ring, a bar's height, and a check in a list. */
  chefTimer: 148,
  /** Your meal photos: on a meal's row, on a card, at the top of a dish, and the one just snapped. */
  mealThumb: 52,
  statPhoto: 72,
  usualPhoto: 88,
  photoPortion: 96,
  photoCard: 160,
  photoHero: 240,
  photoSnapped: 216,
  /** A photographed page of a menu: its width over its height. */
  menuPage: 0.75,
  /** The widest one gets, so the button under it stays on the screen. */
  menuPageWidth: 170,
  /** The light that runs down a photo while it's read, and the white mat around a framed one. */
  photoScan: 72,
  /** The corners around a photo being read: their arms and how thick they are. And the glints on it. */
  readCorner: 34,
  readLine: 3,
  photoGlint: 18,
  photoMat: 10,
  chefRing: 10,
  chefBar: 8,
  chefCheck: 28,
  /** The daily recap (Stage 19): the score ring and its stroke, and a part's bar. */
  recapRing: 208,
  scoreLabel: 72,
  recapRingStroke: 16,
  recapBar: 10,
  /** The good morning check-in (Stage 23): the battery, its cap, a mood button and an hour's moon. */
  checkinBatteryWidth: 220,
  checkinBatteryHeight: 96,
  checkinBatteryCap: 12,
  checkinMood: 60,
  /** Week Wrapped (Stage 27): the story's progress bars, a day's orb, the title badge, the shared card's shape. */
  wrappedBar: 4,
  wrappedOrb: 36,
  wrappedBadge: 128,
  wrappedCardAspect: 9 / 16,
  wrappedRevealTurn: 90,
  /** Rewards: the gift on Today and in its big moment, how far its lid flies and tips, and how much it rocks (degrees). */
  giftBox: 84,
  giftBoxBig: 190,
  giftLidRise: 150,
  giftLidTip: 24,
  giftRock: 7,
  /** A food card: opened big, its gold rim and its drawing, and the same in the collection (how tall one is). */
  foodCard: 268,
  foodCardRim: 6,
  foodCardArt: 116,
  foodCardStage: 176,
  foodCardSmall: 104,
  foodCardSmallRim: 2,
  foodCardSmallArt: 44,
  /** Cart Run's trophy when the list is done. */
  cartTrophy: 120,
  /** The season's bar, and a trophy on its shelf. */
  seasonBar: 14,
  trophyDot: 44,
  shelfItem: 84,
  /** Crews (Stage 30). */
  crewAvatar: 48,
  crewAvatarSmall: 32,
  crewRing: 56,
  crewRingStroke: 6,
  crewCheer: 44,
  crewCodeLetter: 40,
  crewPop: 1.25,
  /** Cart Run (Stage 31): a store tile's disc, the item card, and how far and how much a card tilts as it flies. */
  cartStoreDisc: 52,
  cartCard: 260,
  cartFly: 520,
  cartTilt: 14,
  cartPeek: 10,
  cartPeekScale: 0.94,
  cartComboPop: 1.2,
  /** Ask Coach (Stage 32): the coach's avatar, its small one by each answer, the online dot and a typing dot, and how far a typing dot hops. */
  coachAvatar: 40,
  coachAvatarSmall: 30,
  coachOnline: 12,
  coachDot: 8,
  coachHop: 5,
  coachBreath: 1.06,
  /** Stage 33: a move tile, its icon disc, a protein-path dot and line, a quiz option, the plate gauge, an insight card and a confetti-free pop. */
  coachTile: 104,
  coachTileIcon: 36,
  coachPathDot: 14,
  coachPathLine: 2,
  coachQuizOption: 104,
  coachGauge: 12,
  coachGaugeMark: 3,
  coachInsight: 228,
  coachPop: 1.08,
  /** Stage 39: a Sunday notes tile, the memory count badge on the coach's header, and the dot on Home's coach when notes are ready. */
  coachNotesTile: 96,
  coachMemoryBadge: 18,
  coachNotesDot: 10,
  /** The aisle's icon, big and faint in the corner of the item card. */
  cartWatermark: 4,
  cartWatermarkInset: 36,
  /** How much the Home card's gift swells as it breathes. */
  wrappedGlow: 1.08,
  /** Talk to log (Stage 34): the mic orb, its glow, how far a sound ring spreads, how much loudness swells it, its icon, the protein badge on a food card and the protein bar. */
  voiceOrb: 148,
  voiceGlow: 196,
  voiceRingScale: 1.9,
  voiceLevelScale: 0.28,
  voiceBreath: 1.05,
  voiceIcon: 52,
  voiceBadge: 58,
  voiceBar: 12,
  voiceHeroOrb: 64,
  /** The next stop (Stage 35): a stop on the day's route, the current one (with its glow), the line between them, and the protein badge on the dish. */
  stopNode: 28,
  stopNodeNow: 40,
  stopGlow: 1.35,
  stopLine: 3,
  stopBadge: 72,
  /** Eating out (Stage 36): a kind-of-food tile's icon circle, the spinning plate while a menu is read, and the camera frame for a menu. */
  outPlate: 120,
  outPlateRing: 164,
  outCamera: 420,
  /**
   * The home screen widget (Stage 37): the ring on the small and wide iPhone
   * widgets and on Android, the size SwiftUI draws its circular gauge at (the
   * ring scales it up), the glow behind the ring and its blur, the smallest a
   * line may shrink to, and the flame and button icons.
   */
  widgetRingSmall: 72,
  widgetRingMedium: 104,
  widgetRingAndroid: 76,
  widgetGauge: 58,
  widgetGlow: 0.9,
  widgetGlowBlur: 16,
  widgetTextShrink: 0.7,
  widgetIcon: 13,
  /** Settings' preview of it: the small tile, its ring's stroke, and the Lock Screen ring. */
  widgetPreview: 152,
  widgetPreviewStroke: 8,
  widgetLockRing: 54,
  widgetLockStroke: 5,
  /**
   * Chef mode on the Lock Screen (Stage 40): the circle around the flame, the
   * countdown's width in the Dynamic Island and on the Lock Screen (a running
   * timer otherwise takes all the room it can), and how many lines a step gets.
   */
  cookIcon: 40,
  cookTimerCompact: 52,
  cookTimerWide: 104,
  cookStepLines: 2,
  cookStepLinesAndroid: 3,
  /** The pulsing dot on Chef mode's "Live on your Lock Screen" pill. */
  cookLiveDot: 8,
  /** Privacy and terms (Stage 42): the reading bar, the hero's icon disc, a point's dot. */
  legalBar: 4,
  legalHeroIcon: 64,
  legalDot: 6,
  /** How much the hero's icon swells as it breathes, and where the caught-up check pops from. */
  legalBreathScale: 1.08,
  legalPopFrom: 0.6,
  /** Stage 38: Recipe from a link. The site badges, the link orb while it's read, and the protein number. */
  grabSite: 52,
  grabOrb: 112,
  grabOrbRing: 156,
  grabSpark: 10,
  grabInputMin: 140,
  grabLitScale: 1.12,
  grabBumpScale: 1.22,
  grabHeartBurst: 1.5,
  grabPasteWidth: 96,
  grabRowIcon: 44,
  /** Stage 43, the plant garden: a plot in the big garden, its flower's petal and center, a plot on Home's card, the fiber bar, a group chip's dot. */
  gardenPlot: 44,
  gardenPetal: 11,
  gardenCenter: 9,
  gardenStem: 3,
  gardenMiniPlot: 18,
  gardenMiniPetal: 6,
  fiberBar: 8,
  gardenDot: 10,
  /** How far a flower sways, in degrees, and how big it pops when planted. */
  gardenSwayDeg: 4,
  gardenPopScale: 1.25,
  gardenWeekLabel: 116,
  /** Stage 44, Food and feel: a feel bubble, how big it pops when tapped, a lab tube, a result bar, the lab's beaker. */
  feelBubble: 38,
  /** Women part 1: a check-in face, a dish on the check-in's answer, and a day's dot in the 7-day rows (least and most). */
  feelFace: 44,
  /** The craving among the welcome screen's faces: a circle like theirs, and the drawing in it. */
  welcomeCravingRing: 40,
  welcomeCraving: 24,
  feelWeekDot: 26,
  feelWeekDotLeast: 10,
  /** The column with each feeling's name. */
  feelWeekName: 76,
  /** Better help 2: the hot flash columns (their height, their width, and a day with none), a day's marks under them, and the bars that compare days. */
  changeChart: 72,
  changeColumn: 12,
  changeNone: 4,
  changeCorner: 4,
  changeMark: 18,
  changeDotLeast: 6,
  changeBar: 10,
  changeBarName: 64,
  /** Women part 2: the week's bouquet on its page and on Today, an earlier week's; the flower on its card, while choosing, at the end, and while breathing. */
  bouquet: 168,
  bouquetCard: 96,
  bouquetSmall: 72,
  /** The day's flower over the check-in's questions, beside its answer, and the petals it lets go. */
  dayFlowerAsk: 44,
  dayFlower: 84,
  petal: 12,
  petalReach: 112,
  petalFall: 46,
  flowerRow: 76,
  flowerSmall: 148,
  flowerEnd: 184,
  flowerBig: 264,
  /** "Test this for 7 days": a day's face, the answer's chart, its dots, and the faces beside it. */
  testFace: 34,
  /** Progress: a day's flower, gold mark or face under the week's sentence. */
  storyMark: 34,
  testChart: 96,
  testDot: 9,
  testAxisFace: 20,
  feelPopScale: 1.22,
  labTubeWidth: 30,
  labTubeHeight: 88,
  labBar: 12,
  labBeaker: 56,
  labBubbleDot: 7,
  /** Women part 3: the flowers in the corner of a page and beside Home's rings, and a look's picture in Settings. */
  cornerFlowerWidth: 170,
  /** How far a page's first line keeps from the flower beside it. */
  cornerFlowerClear: 64,
  /** How much higher it sits on a page with no back button, where the title starts beside it. */
  cornerFlowerLift: 20,
  /** Under a bar, the flower's top stays this far above the page's title, so no leaf reaches the words. */
  cornerFlowerOver: 98,
  besideWidth: 120,
  besideHeight: 146,
  lookSample: 132,
  /** Stage 46: the GLP-1 shield on Home and on its screen, its check badge, rim widths, and how big it pops when it goes up. */
  shieldSmall: 72,
  shieldBig: 196,
  shieldCheck: 32,
  shieldCheckSmall: 20,
  shieldRim: 2,
  shieldRimUp: 4,
  shieldGlowWidth: 10,
  shieldPopScale: 1.12,
  glp1Chip: 36,
  glp1WeekDot: 30,
  /** Stage 47: the phase ring on Home and on its screen, its stroke, today's dot, a calendar day, and a day ahead. */
  cycleRing: 84,
  cycleRingBig: 208,
  cycleRingStroke: 9,
  cycleRingStrokeBig: 16,
  cycleDot: 14,
  cycleDotBig: 22,
  cycleCalDay: 36,
  cycleAheadDot: 32,
  /** Stage 48: the recharge battery's cell height, its cap, and its rim; the muscle badge, a day in its week, and a week on Progress. */
  rechargeCell: 26,
  rechargeCapWidth: 6,
  rechargeCapHeight: 14,
  rechargeRim: 2,
  muscleBadge: 60,
  muscleDay: 38,
  muscleWeekDot: 26,
  muscleFlexScale: 1.14,
  /** Stage 49: a shelf row's medal, its value bar, the hero's best-buy disc, and the best-value ribbon's tilt. */
  valueMedal: 36,
  valueBar: 8,
  valueHeroDisc: 64,
  valueRibbonTilt: 3,
  /** Stage 50: the price staircase (tallest and shortest step, the "you" token), the hero's disc, and a struck-through price's line. */
  plusStairTall: 150,
  plusStairShort: 46,
  plusToken: 30,
  plusHeroDisc: 64,
  plusStrike: 2,
  plusCompareBar: 10,
  /** The tilt of the shine sweeping across the Home price-drop card, in degrees. */
  plusShineTilt: 18,
  /** Stage 54: a day on the first-week track (today's is bigger), the line between days, the unlock vault, its rim and its rays. */
  weekNode: 30,
  weekNodeToday: 40,
  weekLine: 3,
  unlockVault: 136,
  unlockRim: 4,
  unlockRays: 300,
  unlockRayWidth: 14,
  /** How far the lock rocks each way before it opens, in degrees. */
  unlockShakeDeg: 14,
  /** Stage 55: the welcome's stage (the ember's disc), a rising spark, the ring that bursts out as it lights, and a day on the comeback run. */
  relightStage: 136,
  relightSpark: 10,
  relightRing: 240,
  relightRise: 110,
  /** How much bigger than a big icon the ember and the lit flame are drawn. */
  relightFlameScale: 2.4,
  comebackNode: 40,
  comebackLine: 4,
  /** Stage 56: a freeze crystal next to the flame, on the freezes sheet and in the saved moment; the saved moment's stage, frost ring, flying shards and frost spikes. */
  freezeGemSmall: 18,
  freezeGem: 56,
  freezeStage: 150,
  freezeFrost: 210,
  freezeShard: 14,
  freezeShardFly: 150,
  freezeSpike: 16,
  freezeDay: 30,
  /** Stage 57: the golden ticket (its widest, the notches where it tears, the holes along the tear, a code tile, the band of light), the burst behind it, how far each half flies and tips as it tears, a mini ticket for a month earned, a friend's badge and day dot. */
  ticketMax: 380,
  ticketNotch: 26,
  ticketHole: 6,
  ticketTile: 36,
  ticketTileHeight: 48,
  ticketShine: 80,
  ticketRays: 340,
  ticketRayWidth: 14,
  ticketLift: 70,
  ticketDrop: 220,
  ticketTearDeg: 12,
  ticketWiggleDeg: 3,
  inviteMini: 40,
  inviteMiniHeight: 28,
  inviteAvatar: 40,
  inviteDot: 12,
  /** Stage 51: the report preview (its resting tilt in degrees, its mini chart, the printer slot it comes out of, the stamp). */
  reportTiltDeg: 2,
  reportChart: 56,
  reportBar: 6,
  reportSlot: 10,
  reportStamp: 64,
  reportBand: 6,
  reportLine: 6,
  reportVisitDay: 52,
  /** How big a changed number starts before it settles. */
  reportPop: 1.18,
  /**
   * Stage 52, Settings > Siri and Apple Watch: the watch drawn on the page (its
   * case, screen corners, crown and band), its ring, a page dot, Siri's speech
   * bubble tail, and how far a phrase card's wave bars grow when Siri talks.
   */
  watchCase: 184,
  watchCaseTall: 220,
  watchScreenRadius: 40,
  watchCaseRadius: 52,
  watchBezel: 10,
  watchCrownWidth: 8,
  watchCrownHeight: 30,
  watchBandWidth: 120,
  watchBandHeight: 26,
  watchRing: 104,
  watchRingStroke: 11,
  watchDot: 7,
  watchDotActive: 18,
  /**
   * Stage 53, Kitchens you love: a kitchen tile's least height, the stamp that
   * lands on a picked one (its size, its tilt in degrees, how big it starts
   * before it slams down), and how big the passport count starts when it pops.
   */
  kitchenTileMin: 88,
  kitchenStamp: 30,
  kitchenStampTiltDeg: 12,
  kitchenStampStart: 1.9,
  kitchenCountPop: 1.25,
  watchRow: 34,
  siriWaveBar: 4,
  siriWaveHeight: 18,
  siriWaveLow: 0.3,
  siriWaveHigh: 1,
  quickIcon: 28,
  quickMenuWidth: 248,
} as const;

/**
 * Stage 51: the printed report, in CSS pixels (72 to the inch). Letter for the
 * US and Canada, A4 everywhere else.
 */
export const printLayout = {
  letter: { width: 612, height: 792 },
  a4: { width: 595, height: 842 },
  margin: 32,
  gap: 12,
  gapSmall: 6,
  gapTiny: 3,
  pad: 10,
  radius: 8,
  radiusSmall: 4,
  hairline: 1,
  band: 6,
  title: 20,
  heading: 13,
  tileValue: 17,
  text: 10,
  /** Better help 4: the page for a doctor's visit is read across a desk. */
  visitText: 12,
  textSmall: 8.5,
  textTiny: 7,
  lineHeight: 1.35,
  chartWidth: 548,
  chartHeight: 64,
  chartBarGap: 2,
  heatCell: 12,
  heatLabel: 46,
  fullnessBar: 8,
  tileMin: 118,
  dot: 7,
} as const;

/** Milliseconds. */
export const duration = {
  fast: 150,
  normal: 250,
  slow: 450,
  /** Stage 52: how far apart Siri's wave bars start bouncing in Settings. */
  siriWaveStagger: 70,
  orbFill: 700,
  /** The breathing flower opening one last time. */
  bloom: 1800,
  orbRipple: 650,
  countUp: 600,
  cardFlip: 450,
  proteinBurst: 1400,
  swapCounterTick: 500,
  revealFill: 1600,
  /** The reveal waits this long before the orb starts filling. */
  revealDelay: 250,
  swipeSnap: 180,
  /** The day sheet sliding up, and the day orbs filling in, one after another. */
  sheetIn: 280,
  /** The quick-log tiles popping in, one after another. */
  quickStagger: 45,
  /** One pass of the orb's wave, and a bubble's rise. */
  wave: 3600,
  /** How long the level-up card stays before it tucks away. */
  levelUpHold: 3800,
  bubbleRise: 2800,
  dayOrbFill: 700,
  dayOrbStagger: 70,
  /** The progress chart's bars growing in, one after another. */
  barGrow: 600,
  barStagger: 60,
  /** A decided meal idea flying off the deck. */
  ideaFly: 260,
  /** How often a paging scroll reports its position. */
  scrollThrottle: 32,
  /** The Pace Dial's thumb settling onto a stop. */
  paceSnap: 160,
  /** Stagger between parts that appear in sequence. */
  stagger: 150,
  ringSweep: 1100,
  confetti: 1800,
  float: 1200,
  flicker: 1300,
  shine: 1500,
  pressIn: 90,
  /** The page's name fading into the top bar. */
  barName: 160,
  pop: 420,
  /** About you: a question card sliding in, and how long a ruler ignores its own programmatic scroll. */
  stepIn: 300,
  rulerSettle: 400,
  /** The longest a wheel or ruler may take to glide to a value by itself. */
  rulerGlide: 1500,
  /** A photo still being read after this gets a word about it, and a way to search instead. */
  scanSlow: 7000,
  /** Craving Flip: how long the craving shows before its card turns, half a turn, and how long the winner of "Surprise me" glows before it does. */
  flipHold: 950,
  flipHalf: 190,
  surpriseLand: 460,
  /** A flip's bar growing, what's in it popping up around it, and the stamp landing on its coin. */
  flipBar: 900,
  flipExtras: 160,
  flipStamp: 900,
  /** Tonight's dinner being picked: how long each dish shows on the way. */
  dinnerTurn: 110,
  /** The lid lifting off a dish. */
  lidLift: 520,
  /** The check-in: how long a tapped face bounces before the next question, the wave its faces arrive in, the day's flower opening a little, opening all the way on a hard day, its petals flying and drifting down, and the dishes popping in. */
  faceBeat: 260,
  faceStagger: 35,
  flowerStep: 420,
  dayBloomSoft: 2200,
  petalsAfter: 260,
  petalDrift: 1900,
  popStagger: 110,
  /** A clue's card: the wait before the top one turns over, turning (and slowly, on a hard day), the next one on a hard day, and the wait before one rocks to be tapped. */
  clueWait: 550,
  clueTurn: 620,
  clueTurnSoft: 1000,
  clueNextSoft: 1300,
  clueBeckon: 2600,
  /** Menu Scan's three cards: how long after one the next turns over, and when the full menu comes up under them. */
  menuNext: 850,
  menuRest: 3000,
  /** Something put away: sliding off, then the space it leaves closing up. */
  slideAway: 240,
  closeUp: 180,
  /** The week told as a story: the sentence, then its days one after another (slower in a hard week), then the next step, then the numbers. */
  weekWait: 420,
  weekDay: 130,
  weekDaySoft: 260,
  weekStep: 1100,
  weekNumbers: 1450,
  /** All of it, the slow one too: after this it's been told. */
  weekTold: 3400,
  /** A part below the fold that never says where it is counts as seen after this. */
  seenAnyway: 1500,
  /** The last 4 weeks filling in, corner to corner. */
  gridWave: 1100,
  /** The shopping list: a tick's burst, the line drawn through it, how quiet it has to be before what's ticked leaves, the same after the last one, and one row after another. */
  tickBurst: 520,
  strike: 260,
  shopQuiet: 1100,
  shopLast: 650,
  shopStagger: 60,
  /** The cart rolling along its bar, and what was bought dropping into the basket. */
  cartRoll: 520,
  cartRock: 70,
  basketWait: 220,
  basketStagger: 150,
  /** A photo being read: how long each line about it stays, its corners breathing, and the glints on it. */
  scanLine: 1400,
  cornerBreath: 1300,
  glintIn: 260,
  glintOut: 480,
  glintStagger: 340,
  /** The shutter: the blink of light, and the picture settling into the window. */
  shutterBlink: 340,
  flipWobble: 140,
  /** A mastered craving's second confetti burst waits this long (Stage 13). */
  confettiEncore: 650,
  /** One round of a step's moving picture. */
  sceneQuick: 1100,
  sceneSteady: 2400,
  sceneSlow: 4200,
  /** The finished dish: the beat between two hops of its lid, and the rank's bar growing. */
  platedHop: 330,
  rankGrow: 800,
  /** Chef mode: a step sliding in, and how often a running timer ticks. */
  chefStepIn: 280,
  chefTimerTick: 250,
  /** Stage 40: one breath of the "Live on your Lock Screen" dot. */
  cookLive: 1600,
  /** Privacy and terms (Stage 42): the promise tiles arriving one by one, and the hero icon's slow breath. */
  legalStagger: 70,
  legalBreath: 2400,
  /** Stage 43: a flower growing in, the wave across the garden, and its slow sway. */
  gardenGrow: 520,
  gardenStagger: 28,
  gardenSway: 3200,
  /** Stage 44: a lab tube filling, the wave across the week, the beaker's bubbles rising, and the result's bars. */
  labFill: 700,
  labStagger: 90,
  labBubble: 2400,
  labReveal: 900,
  /** Stage 45: how long "I'm okay" stays thanked before the safety net's card steps away. */
  careThanksHold: 4000,
  /** Stage 46: the shield's quarters filling one after another, and its glow breathing once it's up. */
  shieldFill: 750,
  shieldStagger: 120,
  shieldGlow: 1600,
  /** Stage 47: today's dot sweeping around the ring to its day, and breathing there. */
  cycleSweep: 1100,
  cycleBreath: 1800,
  /** Stage 48: each recharge cell filling, one after another, and the muscle badge's flex. */
  rechargeFill: 650,
  rechargeStagger: 140,
  muscleFlex: 900,
  /** Stage 49: the shelf's value bars filling, one row after another, and a smart buy's stamp. */
  valueBarFill: 700,
  valueBarStagger: 60,
  valueStamp: 420,
  /** Stage 50: the staircase's steps rising one after another, the "you" token walking down a step, and the badge's shine. */
  plusStairRise: 520,
  plusStairStagger: 110,
  plusWalkStep: 650,
  plusShine: 2600,
  /** The daily recap: the score counting up, then the tier stamping in, then each part's bar, one after another. */
  recapCount: 1400,
  recapStamp: 1500,
  recapPartsAt: 1900,
  recapPartStagger: 160,
  recapBarFill: 600,
  /** The check-in's battery filling, then its tier stamping in. */
  checkinCharge: 1300,
  checkinStamp: 1400,
  /** Week Wrapped: each story slide, and the title's reveal. */
  wrappedSlide: 5200,
  wrappedPersonaSlide: 7000,
  wrappedReveal: 1300,
  /** Cart Run: a card flying into the cart (or off to skip), and the clock's tick. */
  cartFly: 280,
  cartTick: 1000,
  /** Ask Coach: the avatar's breath, a typing dot's hop, and each word of an answer appearing. */
  coachBreath: 2400,
  coachHop: 360,
  coachWord: 45,
  /** Stage 33: the surprise wheel spins this long, a tick at a time; path stops and cards appear one after another. */
  coachReel: 1300,
  coachReelTick: 75,
  coachStagger: 110,
  coachFill: 700,
  /** Talk to log: silence this long after words means done; never listen longer than the max; how long to wait for the engine after Done; a sound ring's spread and the gap between rings; the reading spin; each Try line; food cards popping in. */
  voiceSilence: 1900,
  voiceMaxListen: 30000,
  voiceStopWait: 1500,
  voiceRing: 1800,
  voiceRingStagger: 600,
  voiceSpin: 1400,
  voiceTry: 2800,
  voiceCardStagger: 90,
  voiceLevel: 90,
  /** The next stop: the current stop's glow breathing, the route's stops appearing one after another, and the badge popping onto the dish. */
  stopGlow: 1600,
  /** Stage 39: how long "Tap again to forget all" waits for the second tap. */
  memoryConfirm: 4000,
  stopStagger: 80,
  stopBadge: 520,
  /** Eating out: each tile popping in, each reading line, the plate's ring turning, and a power-up's "+32g" bump. */
  outTileStagger: 30,
  outReadingLine: 1100,
  outSpin: 2400,
  outBump: 420,
  /** Stage 38: the site badges popping in, each "grabbing" step, the orb's spin, and the saved heart. */
  grabSiteStagger: 70,
  grabStep: 1100,
  grabSpin: 1800,
  grabHeart: 520,
  grabGotIt: 650,
  /** Stage 54: the first-week beads arriving one by one, today's slow glow, the gift's rocks and the wait before it opens, and the rays' slow turn. */
  weekNodeStagger: 80,
  weekNodeGlow: 1600,
  unlockShake: 80,
  unlockWait: 350,
  unlockRaysTurn: 14000,
  /** Rewards: a waiting gift's wiggle (one rock, and the rest between two), its lid coming off, the card rising out, and one rock before it opens. */
  giftRock: 90,
  giftRest: 2600,
  giftWait: 450,
  giftLid: 620,
  giftRise: 720,
  /** Stage 55: the ember glowing, sparks rising one after another, the flame catching, its ring bursting out, and a comeback day filling. */
  relightEmber: 700,
  relightSpark: 900,
  relightSparkStagger: 120,
  relightCatch: 1300,
  relightRing: 900,
  comebackNodeIn: 360,
  /** Stage 56: frost closing in on the flame, the hold, the shatter, a crystal popping in and the next one filling. */
  freezeFrost: 800,
  freezeHold: 450,
  freezeShatter: 750,
  freezeGemPop: 520,
  freezeFill: 700,
  /** Stage 57: the band of light crossing the ticket and the pause before the next, a wiggle, the tear, the burst, and the rays turning. */
  ticketShine: 1300,
  ticketShinePause: 2400,
  ticketWiggle: 110,
  ticketTear: 750,
  ticketBurst: 620,
  ticketRaysTurn: 16000,
  /** Stage 51: the preview's numbers counting up, its parts sliding in, its gentle float, and the report printing out step by step. */
  reportCount: 700,
  reportPart: 260,
  reportFloat: 3200,
  reportPrintStep: 420,
  reportPrintOut: 900,
  reportStampIn: 420,
  reportBarStagger: 18,
} as const;

/** Semantic haptics; mapped to expo-haptics in one place. */
export const haptic = {
  log: 'impactLight',
  proteinWin: 'notificationSuccess',
  milestone: 'impactMedium',
  swapCounter: 'selection',
  cardFlip: 'selection',
  /** Each Pace Dial position. Fast gets nothing extra. */
  paceTick: 'selection',
  /** Picking a workout activity. */
  select: 'selection',
  /** Each notch of a ruler or wheel (About you). */
  tick: 'selection',
  /** A question answered (About you). */
  stepDone: 'impactMedium',
  /** A craving picked, and a craving flipped (Stage 12). */
  flipStart: 'impactMedium',
  flipDone: 'notificationSuccess',
  /** Chef mode (Stage 15): a cooking timer running out. */
  timerDone: 'notificationSuccess',
  /** Breathing with the flower: in, then out, so it works with eyes closed. */
  breathIn: 'impactLight',
  breathOut: 'selection',
} as const;

/**
 * Home's color themes (Stage 5): the energy ring or orb's gradient and its
 * bright tip. Protein stays amber to gold in every theme, so it always reads
 * as protein.
 */
function paintThemes(p: Palette) {
  return {
    lime: { energy: [p.stone, p.stoneLight], tip: p.stoneLight },
    glacier: { energy: [p.stoneLight, p.pearl], tip: p.pearl },
    ocean: { energy: [p.bronze, p.stone], tip: p.bronze },
    citrus: { energy: [p.goldBright, p.champagne], tip: p.goldBright },
    /** Unlocked by level (Stage 6). */
    aurora: { energy: [p.amber, p.champagne], tip: p.champagne },
    electric: { energy: [p.umber, p.gold], tip: p.gold },
  } as const;
}
/** `box` is for a small box with little room inside: rounder corners than that would cut into its words. */
const paintRadii = (look: Look) =>
  look === 'blush' ? { sm: 12, md: 18, box: 20, lg: 28, xl: 32, pill: 999 } : { sm: 10, md: 14, box: 20, lg: 20, xl: 28, pill: 999 };

/** Everything that depends on the look. */
function paintLook(look: Look) {
  const p = PALETTE[look];
  return {
    palette: p,
    color: paintColors(p),
    gradient: paintGradients(p),
    feelFace: paintFeelFace(p),
    flower: paintFlower(p),
    foodArt: paintFoodArt(p),
    moveArt: paintMoveArt(p),
    medal: paintMedal(p),
    celebration: paintCelebration(p),
    themes: paintThemes(p),
    radius: paintRadii(look),
  };
}
type Painted = ReturnType<typeof paintLook>;
const LOOK: Record<Look, Painted> = { blush: paintLook('blush'), marble: paintLook('marble') };

/** The look before anyone has chosen or set anything up: what the first screen wears. */
export const FIRST_LOOK: Look = 'blush';
let worn: Look = FIRST_LOOK;

// These change in place when the look does (wear), so everything that reads
// them while it draws gets the right one. Nothing may read them while a file
// loads: styles go in sheet(), lists and maps of colors in perLook() (sheet.ts).
// tests/guards/looks.test.ts checks.
export const palette: Palette = { ...LOOK[worn].palette };
export const color: Painted['color'] = { ...LOOK[worn].color };
export const gradient: Painted['gradient'] = { ...LOOK[worn].gradient };
export const feelFace: Painted['feelFace'] = { ...LOOK[worn].feelFace };
export const flower: Painted['flower'] = { ...LOOK[worn].flower };
export const foodArt: Painted['foodArt'] = { ...LOOK[worn].foodArt };
export const moveArt: Painted['moveArt'] = { ...LOOK[worn].moveArt };
export const medal: Painted['medal'] = { ...LOOK[worn].medal };
export const themes: Painted['themes'] = { ...LOOK[worn].themes };
export const radius: Readonly<Painted['radius']> = { ...LOOK[worn].radius };
/** Confetti and spark colors: every gold in the family, and the look's own pale stone. */
const sparks = [...LOOK[worn].celebration];
export const celebration: readonly string[] = sparks;

/** One look's own values, worn or not: Settings shows both side by side. */
export function lookTokens(look: Look): Painted {
  return LOOK[look];
}

export function wornLook(): Look {
  return worn;
}

/** Puts a look on. The screens redraw because the root layout does (appLook.ts). */
export function wear(look: Look): void {
  if (look === worn) return;
  worn = look;
  const next = LOOK[look];
  Object.assign(palette, next.palette);
  Object.assign(color, next.color);
  Object.assign(gradient, next.gradient);
  Object.assign(feelFace, next.feelFace);
  Object.assign(flower, next.flower);
  Object.assign(foodArt, next.foodArt);
  Object.assign(moveArt, next.moveArt);
  Object.assign(medal, next.medal);
  Object.assign(themes, next.themes);
  Object.assign(radius, next.radius);
  sparks.splice(0, sparks.length, ...next.celebration);
}

/** The square behind an icon or a drawing. In the blush look neighbors differ: the same key always gets the same one. */
export function tileFor(key: string): string {
  let sum = 0;
  for (let i = 0; i < key.length; i++) sum += key.charCodeAt(i);
  return [palette.tile, palette.tileButter, palette.tileSand][sum % 3];
}

export type ThemeName = keyof Painted['themes'];
export type ThemeColors = Painted['themes'][ThemeName];

export const tokens = {
  palette,
  themes,
  opacity,
  color,
  gradient,
  celebration,
  fontFamily,
  fontSize,
  lineHeight,
  fontWeight,
  letterSpacing,
  spacing,
  gutter,
  radius,
  size,
  duration,
  haptic,
};
export default tokens;
