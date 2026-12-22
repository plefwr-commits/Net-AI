// THE design tokens. Every color, gradient, font, size, spacing value and
// duration in the app lives here; components read tokens and never raw values.
//
// The look (DESIGN.md): a quiet, near-black forest night. Surfaces are flat and
// lifted by tone, not by glow; edges are hairlines; one lime accent marks the
// one thing to do; protein is the warm orange win. Color lives in the data
// (rings, bars, the garden) and in moments, not in the chrome around it.
// Rules this file enforces (see tests/guards/tokens.test.ts):
// - Every neutral is tinted green: no grey anywhere, and no purple.
// - No red or warning colors at all. Over the max, the energy ring stays the
//   same color: it is simply full.
// - Disabled states and placeholder text are the text color at 50% opacity.
// - Text is 13px minimum.

/** Base palette. Only this file may contain hex values. */
export const palette = {
  ink950: '#060A08',
  ink900: '#0A100D',
  ink850: '#0D1511',
  ink800: '#111B16',
  ink700: '#17241D',
  ink600: '#1F3027',
  snow: '#EDF3EA',
  lime: '#C6F432',
  limePressed: '#ADD91F',
  mint: '#2EF0A0',
  aqua: '#38D6F5',
  /** Theme colors (Stage 5): the Ocean and Citrus looks. */
  blue: '#4F8BFF',
  citrus: '#EDF54A',
  orange: '#FF9E3D',
  gold: '#FFD447',
  /** Stage 56: the pale ice of a streak freeze. */
  ice: '#9FEBFF',
} as const;

export const opacity = {
  /** Disabled states and placeholder text. */
  muted: 0.5,
  /** Hairline borders and outlines. */
  hairline: 0.22,
  /** The quiet edge of a card or a divider between rows. */
  line: 0.08,
  /** Secondary text: descriptions under a title. */
  secondary: 0.64,
  /** Ring tracks. */
  track: 0.12,
  /** Ripples, glows and soft highlights. */
  soft: 0.26,
  /** Glass surfaces over the background glow. */
  glass: 0.72,
  /** Backdrop behind full-screen moments. */
  scrim: 0.97,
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

export const color = {
  background: palette.ink900,
  backgroundDeep: palette.ink950,
  surface: palette.ink800,
  surfaceRaised: palette.ink700,
  surfaceHigh: palette.ink600,
  glass: withOpacity(palette.ink800, opacity.glass),

  text: palette.snow,
  /** Descriptions under a title. */
  textSecondary: withOpacity(palette.snow, opacity.secondary),
  /** Text at 50%: disabled states and placeholder text. */
  textMuted: withOpacity(palette.snow, opacity.muted),

  /** The one accent: links, the selected state, the tab you're on. */
  accent: palette.lime,
  accentDeep: palette.mint,
  accentSoft: withOpacity(palette.lime, opacity.soft),
  accentFaint: withOpacity(palette.lime, opacity.track),
  /** The empty part of a neutral ring or bar. */
  track: withOpacity(palette.snow, opacity.track),
  /** A chip or small button that's on: filled white, so lime stays the one main button. */
  chosen: palette.snow,
  /** The quiet edge of a card, and the divider between rows. */
  border: withOpacity(palette.snow, opacity.line),
  /** An edge that needs to be seen: an input, a selected option. */
  borderStrong: withOpacity(palette.snow, opacity.hairline),

  /** The one primary button per screen (drawn as the energy gradient on this base). */
  primary: palette.lime,
  primaryPressed: palette.limePressed,
  onPrimary: palette.ink950,
  primaryDisabled: withOpacity(palette.lime, opacity.hairline),

  /** Energy (calories): the same color at every fill level, including full. */
  orbFill: palette.mint,
  orbFillSoft: withOpacity(palette.mint, opacity.orbFill),
  orbEdge: palette.lime,
  orbFillDeep: palette.lime,
  orbTrack: withOpacity(palette.mint, opacity.track),
  energy: palette.lime,
  energyEnd: palette.mint,
  /** Protein: the win. */
  ringFill: palette.orange,
  ringFillEnd: palette.gold,
  ringTrack: withOpacity(palette.orange, opacity.track),
  protein: palette.orange,
  proteinSoft: withOpacity(palette.orange, opacity.soft),
  /** Swaps. */
  swap: palette.aqua,
  swapSoft: withOpacity(palette.aqua, opacity.soft),
  /** Workouts add room, so they glow in the energy colors. */
  workout: palette.lime,
  workoutSoft: withOpacity(palette.lime, opacity.soft),
  flameLit: palette.orange,
  flameTip: palette.gold,
  flameUnlit: withOpacity(palette.snow, opacity.muted),
  gold: palette.gold,
  /** A mastered craving's tile (Stage 13). */
  goldSoft: withOpacity(palette.gold, opacity.track),
  /** Week Wrapped (Stage 27): a dark wash on the bright story colors. */
  onPrimarySoft: withOpacity(palette.ink950, opacity.soft),

  /** Stage 43: fiber, the second star, and the garden's six plant groups. */
  fiber: palette.aqua,
  fiberSoft: withOpacity(palette.aqua, opacity.soft),
  fiberTrack: withOpacity(palette.aqua, opacity.track),
  plantVeg: palette.lime,
  plantFruit: palette.orange,
  plantBeans: palette.gold,
  plantGrains: palette.citrus,
  plantNuts: palette.aqua,
  plantHerbs: palette.blue,
  soil: withOpacity(palette.mint, opacity.track),
  soilEdge: withOpacity(palette.mint, opacity.hairline),
  stem: palette.mint,

  /** Stage 44, Food and feel: each feeling its own color, and the lab's glass. */
  feelEnergy: palette.gold,
  feelMood: palette.aqua,
  feelGut: palette.lime,
  feelEnergySoft: withOpacity(palette.gold, opacity.soft),
  feelMoodSoft: withOpacity(palette.aqua, opacity.soft),
  feelGutSoft: withOpacity(palette.lime, opacity.soft),
  labGlass: withOpacity(palette.mint, opacity.track),
  labGlassEdge: withOpacity(palette.mint, opacity.hairline),

  /** Stage 46, the GLP-1 shield: a color for each quarter, its empty track, the rim, and the rim when the shield is up. */
  shieldProtein: palette.orange,
  shieldWater: palette.blue,
  shieldWaterSoft: withOpacity(palette.blue, opacity.soft),
  shieldFiber: palette.lime,
  shieldMeals: palette.gold,
  shieldProteinTrack: withOpacity(palette.orange, opacity.track),
  shieldWaterTrack: withOpacity(palette.blue, opacity.track),
  shieldFiberTrack: withOpacity(palette.lime, opacity.track),
  shieldMealsTrack: withOpacity(palette.gold, opacity.track),
  shieldRim: withOpacity(palette.mint, opacity.soft),
  shieldUp: palette.gold,
  shieldGlow: withOpacity(palette.gold, opacity.soft),

  /** Stage 47, cycle-aware mode: a color for each phase, its soft fill, and the ring's track. */
  cyclePeriod: palette.orange,
  cycleFollicular: palette.lime,
  cycleOvulation: palette.gold,
  cycleLuteal: palette.blue,
  cyclePeriodSoft: withOpacity(palette.orange, opacity.soft),
  cycleFollicularSoft: withOpacity(palette.lime, opacity.soft),
  cycleOvulationSoft: withOpacity(palette.gold, opacity.soft),
  cycleLutealSoft: withOpacity(palette.blue, opacity.soft),
  cycleTrack: withOpacity(palette.snow, opacity.track),

  /** Stage 48, recovery days: the recharge battery's three cells, its empty track, and its gold rim when full. */
  recharge: palette.blue,
  rechargeSoft: withOpacity(palette.blue, opacity.soft),
  rechargeProtein: palette.orange,
  rechargeFiber: palette.aqua,
  rechargeWater: palette.blue,
  rechargeTrack: withOpacity(palette.snow, opacity.track),
  rechargeRim: withOpacity(palette.snow, opacity.hairline),
  rechargeFull: palette.gold,
  rechargeGlow: withOpacity(palette.gold, opacity.soft),
  /** Stage 48, the muscle streak: a muscle day, a day with half of one, and a locked week. */
  muscle: palette.orange,
  muscleSoft: withOpacity(palette.orange, opacity.soft),
  muscleTrack: withOpacity(palette.orange, opacity.track),
  muscleLocked: palette.gold,
  /** Stage 49, protein per dollar: a smart buy, good value, the rest, and the shelf's medals. */
  valueGreat: palette.gold,
  valueGreatSoft: withOpacity(palette.gold, opacity.soft),
  valueGood: palette.lime,
  valueGoodSoft: withOpacity(palette.lime, opacity.soft),
  valueFair: withOpacity(palette.snow, opacity.muted),
  valueFairSoft: withOpacity(palette.snow, opacity.track),
  valueBarTrack: withOpacity(palette.snow, opacity.track),
  medalFirst: palette.gold,
  medalSecond: palette.aqua,
  medalThird: palette.orange,
  /** Stage 50, Net AI Plus: its badge and glow, a claimed price, and the staircase's track. */
  plus: palette.aqua,
  plusSoft: withOpacity(palette.aqua, opacity.soft),
  plusFaint: withOpacity(palette.aqua, opacity.track),
  plusClaimed: palette.lime,
  plusStairTrack: withOpacity(palette.snow, opacity.track),
  // Stage 54: the first week. Open days glow lime, today glows gold, locked days wait in glass.
  unlock: palette.gold,
  unlockSoft: withOpacity(palette.gold, opacity.soft),
  unlockFaint: withOpacity(palette.gold, opacity.track),
  unlockRay: withOpacity(palette.gold, opacity.ambient),
  weekNodeLocked: withOpacity(palette.snow, opacity.track),
  weekNodeLockedIcon: withOpacity(palette.snow, opacity.muted),
  weekLine: withOpacity(palette.snow, opacity.track),
  weekLineDone: palette.lime,
  // Stage 55: welcome back. The comeback run glows flame orange; the welcome's sparks and ring are gold.
  comeback: palette.orange,
  comebackSoft: withOpacity(palette.orange, opacity.soft),
  comebackFaint: withOpacity(palette.orange, opacity.track),
  comebackSpark: palette.gold,
  comebackRing: withOpacity(palette.gold, opacity.soft),
  // Stage 56: streak freezes are ice crystals: pale ice on top, aqua below, glass when not held yet.
  freeze: palette.ice,
  freezeDeep: palette.aqua,
  freezeSoft: withOpacity(palette.ice, opacity.soft),
  freezeFaint: withOpacity(palette.ice, opacity.track),
  freezeEmpty: withOpacity(palette.ice, opacity.hairline),
  freezeShine: withOpacity(palette.snow, opacity.glass),
  // Stage 57: the golden invite ticket. Dark ink on gold, its code in soft tiles, a row of holes where it tears.
  ticket: palette.gold,
  ticketSoft: withOpacity(palette.gold, opacity.soft),
  ticketFaint: withOpacity(palette.gold, opacity.track),
  ticketTile: withOpacity(palette.ink950, opacity.track),
  ticketHole: withOpacity(palette.ink950, opacity.soft),
  ticketRay: withOpacity(palette.gold, opacity.ambient),
  ticketEmpty: withOpacity(palette.gold, opacity.hairline),
  // Stage 51: the report is a light page, so it prints well and reads on any screen. The in-app preview is the same paper.
  printPaper: '#FBFEFC',
  printTint: '#EAF6EF',
  printInk: '#10241C',
  printInkSoft: '#3E6656',
  printLine: '#CFE6DA',
  printAccent: '#13A874',
  printProtein: '#E0780F',
  printFiber: '#0E95B5',
  printPlant: '#3F9A17',
  printSleep: '#3A6BD8',
  printEnergy: '#C08E00',
  printMood: '#0F9C86',
  printGut: '#5F9A0E',
  reportShadow: withOpacity(palette.ink950, opacity.scrim),

  ambientEnergy: withOpacity(palette.mint, opacity.ambient),
  ambientProtein: withOpacity(palette.orange, opacity.ambient),
  scrim: withOpacity(palette.ink950, opacity.scrim),
  shadow: palette.ink950,
} as const;

/** Two-stop gradients, start to end. */
export const gradient = {
  energy: [palette.lime, palette.mint],
  protein: [palette.orange, palette.gold],
  swap: [palette.aqua, palette.mint],
  flame: [palette.orange, palette.gold],
  /** Badge tiers 1 to 3 (Stage 6): orange, aqua, gold. */
  badgeTiers: [palette.orange, palette.aqua, palette.gold],
  /** A 30-day streak burns blue-hot (Stage 6 flame tiers). */
  flameHot: [palette.blue, palette.aqua],
  primary: [palette.lime, palette.mint],
  /** A plain card's surface: flat, so it reads as one calm plane. */
  card: [palette.ink800, palette.ink800],
  /** The band of light that sweeps across a badge. */
  shine: [withOpacity(palette.snow, opacity.none), withOpacity(palette.snow, opacity.muted), withOpacity(palette.snow, opacity.none)],
  /** Stage 33: the coach's moves, each its own color. */
  movePlan: [palette.lime, palette.mint],
  moveFridge: [palette.orange, palette.gold],
  moveSurprise: [palette.gold, palette.lime],
  moveQuiz: [palette.blue, palette.aqua],
  moveNoticed: [palette.aqua, palette.mint],
  movePlate: [palette.mint, palette.lime],
  /** Stage 43: fiber's bar, and the garden's hero. */
  fiber: [palette.blue, palette.aqua],
  garden: [palette.citrus, palette.mint],
  /** Stage 44: the lab's hero, a tube filling, and a result reveal. */
  lab: [palette.aqua, palette.lime],
  labTube: [palette.lime, palette.mint],
  labResult: [palette.gold, palette.lime],
  /** Stage 46: the GLP-1 companion's hero and its shield-up badge. */
  glp1: [palette.blue, palette.mint],
  shieldUp: [palette.gold, palette.orange],
  /** Stage 47: cycle-aware mode's hero. */
  cycle: [palette.orange, palette.gold],
  /** Stage 48: a recovery day's hero, the battery once recharged, and the muscle streak's badge. */
  recovery: [palette.blue, palette.aqua],
  recharged: [palette.gold, palette.orange],
  muscle: [palette.orange, palette.gold],
  /** Stage 49: the protein shelf's hero, and a smart buy's stamp. */
  value: [palette.gold, palette.lime],
  smartBuy: [palette.gold, palette.orange],
  /** Stage 50: the Plus hero and badge, a price drop to claim, and the staircase cooling from month 1 to the floor. */
  plus: [palette.blue, palette.aqua],
  plusBadge: [palette.aqua, palette.mint],
  plusDrop: [palette.gold, palette.lime],
  plusStairs: [palette.orange, palette.gold, palette.citrus, palette.lime, palette.mint, palette.aqua],
  /** Stage 54: an opened day on the first-week track, the vault as it opens, and the week-done trophy. */
  weekNode: [palette.lime, palette.mint],
  unlockVault: [palette.gold, palette.lime],
  firstWeekDone: [palette.orange, palette.gold],
  /** Stage 51: the band across the top of the report, and its stamp. */
  printBand: ['#13A874', '#7CC21B'],
  reportStamp: [palette.lime, palette.mint],
  /** Stage 57: the golden invite ticket and its tear-off stub. */
  inviteTicket: [palette.gold, palette.orange],
  inviteStub: [palette.orange, palette.gold],
} as const;

/** Confetti and spark colors: the energy, protein and swap families only. */
export const celebration = [palette.lime, palette.mint, palette.aqua, palette.orange, palette.gold, palette.snow] as const;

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

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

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
  touchMin: 44,
  hitSlop: 12,
  iconSm: 16,
  /** An icon inside a list row's tile. */
  iconRow: 20,
  iconMd: 24,
  iconLg: 32,
  borderWidth: 1.5,
  /** A card's edge and the divider between rows. */
  hairline: 1,
  /** A list row: an icon tile, a title and a line under it. */
  rowMin: 64,
  iconTile: 40,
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
  proteinWinRing: 200,
  proteinWinRingStroke: 16,
  burstScale: 1.6,
  mealActionWidth: 88,
  /** How far a meal row must be dragged before it opens. */
  swipeOpenThreshold: 48,
  swipeStartSlop: 10,
  sheetMaxWidth: 560,
  cameraHeight: 340,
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
  badgeIcon: 56,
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
  ideaCard: 400,
  ideaSwipeThreshold: 110,
  ideaFlyDistance: 560,
  ideaTiltDeg: 12,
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
  stepOrb: 26,
  stepIcon: 72,
  /** Craving Flip (Stage 12): a craving tile, the big emoji while it flips, the craving's own chip, and the protein boost bar. */
  cravingTile: 78,
  flipEmoji: 112,
  versusEmoji: 52,
  boostBar: 8,
  /** How far the emoji rocks while it flips, in degrees. */
  flipWobble: 14,
  /** A craving tile's collection dot (Stage 13). */
  flipDot: 6,
  /** Chef mode (Stage 15): the timer dial, a step's number orb, and the step progress bar. */
  chefTimer: 148,
  /** AI food pictures (Stage 16): a hero, a card, and the meal idea card's. */
  foodImage: 188,
  foodImageCard: 136,
  foodImageIdea: 116,
  chefRing: 10,
  chefStepOrb: 44,
  chefBar: 8,
  chefCheck: 28,
  /** The daily recap (Stage 19): the score ring and its stroke, and a part's bar. */
  recapRing: 208,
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
  /** Seasons (Stage 28). */
  seasonEmblem: 120,
  seasonSticker: 60,
  seasonBar: 14,
  seasonDot: 40,
  seasonPulse: 1.1,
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
  coachAvatar: 52,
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
  outTileIcon: 44,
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
  feelPopScale: 1.22,
  labTubeWidth: 30,
  labTubeHeight: 88,
  labBar: 12,
  labBeaker: 56,
  labBubbleDot: 7,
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
  cycleAheadDot: 18,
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
  orbRipple: 650,
  countUp: 600,
  cardFlip: 450,
  cardFlipStagger: 350,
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
  pop: 420,
  /** About you: a question card sliding in, and how long a ruler ignores its own programmatic scroll. */
  stepIn: 300,
  rulerSettle: 400,
  /** Craving Flip (Stage 12): the suspense before a built-in flip's cards, one rock of the emoji, and how long "Craving flipped!" stays. */
  flipShuffle: 1100,
  flipWobble: 140,
  flipDoneHold: 3400,
  /** A mastered craving's second confetti burst waits this long (Stage 13). */
  confettiEncore: 650,
  /** A mastered craving's payoff stays a little longer. */
  flipMasteredHold: 5000,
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
  /** Stage 54: the first-week track filling in day by day, today's slow glow, the lock's rocks, the vault popping open, and the rays' slow turn. */
  weekNodeIn: 360,
  weekNodeStagger: 80,
  weekNodeGlow: 1600,
  unlockShake: 80,
  unlockWait: 350,
  unlockPop: 520,
  unlockRaysTurn: 14000,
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
} as const;

/**
 * Home's color themes (Stage 5): the energy ring or orb's gradient and its
 * glowing tip. Protein stays orange to gold in every theme, so it always reads
 * as protein.
 */
export const themes = {
  lime: { energy: [palette.lime, palette.mint], tip: palette.mint },
  glacier: { energy: [palette.mint, palette.aqua], tip: palette.aqua },
  ocean: { energy: [palette.aqua, palette.blue], tip: palette.aqua },
  citrus: { energy: [palette.citrus, palette.lime], tip: palette.lime },
  /** Unlocked by level (Stage 6). */
  aurora: { energy: [palette.lime, palette.aqua], tip: palette.aqua },
  electric: { energy: [palette.blue, palette.mint], tip: palette.mint },
} as const;
export type ThemeName = keyof typeof themes;
export type ThemeColors = (typeof themes)[ThemeName];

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
