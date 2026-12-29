# How Net AI looks

Net AI should feel like a small team spent a long time on every screen. The
test is simple: if a screen could be any AI-generated app (neon gradients,
glowing borders, a colored bubble on every row, everything bold), it isn't
done. The tokens in `src/theme/tokens.ts` hold every value; this page is the
why behind them.

## Two looks

The app is one design in two looks. **Blush** is what everyone sees first and what women
keep: warm blush marble, rose marble for the quiet features, rounder cards, icon squares
that take turns between blush, butter and sand, and gold-line peonies on the page. **White
marble** is the look the app had before, for men and anyone who prefers it. The gold is the
same in both, and so is every size, space, word and picture.

- The look follows the profile once, when setup ends. After that it only changes when
  someone picks one in Settings (`src/theme/appLook.ts`). It stays on the phone.
- A new color goes in both palettes in `tokens.ts`, warm in each (red leads, blue trails).
  Never pink enough to be red, never purple.
- Nothing may keep a color from when its file loaded. Styles go in `sheet()`, maps of
  colors in `colorMap()`, lists in `perLook()`. `tests/guards/looks.test.ts` checks.
- The flowers (`PageFlowers`) are decoration. They sit behind everything, words keep clear
  of them, and they leave as the page scrolls. One in the corner of a page, two beside
  Home's rings, none on a page with its own bar at the top (setup, Coach, check-in).
- A small box with little room inside uses `radius.box`: rounder corners would cut into
  its words.

## Two voices

The app also talks in two ways, picked apart from the look. **Warm** is what everyone hears
first and what women keep: a friend who knows food, calm and plain. **Sporty** is the voice
the app had before, with its XP and Power Ups, for men and anyone who prefers it.

- `en-US.ts` and `es/` are the sporty voice and hold every string the app has. The warm one
  lies over it (`src/copy/warm/en.ts` and `es.ts`, key for key) and only holds what it says
  differently. A string that belongs in both voices goes in the first and nowhere else.
- New words are written for both. If a new line has a quest, XP, a Power Up, a mission or a
  "hit" in it, it needs a warm twin in both languages. `tests/guards/warmCopy.test.ts` reads
  everything the warm voice says and fails on a sports word.
- Screens only ever read `copy`. Nothing asks which voice is on, except the coach's
  starting mode. Words kept outside React (reminders, Siri, the widget) are said again when
  the voice changes.
- Safety, privacy, medical and calorie wording is the same in both.
- A number is said once. Under a big "14" the label is "small wins", never "14 small wins".

The rules below hold in both looks. Where they say white marble, grey marble or champagne, the
blush look has blush marble, rose marble and blush.

## The rules

1. **Marble, white and gold.** Pages are veined white marble. Cards, rows and
   the tab bar are flat white with a gold hairline. The one main button and a
   screen's big feature card are brushed gold; the quiet features (GLP-1, the
   lab, recovery) are grey marble. These three materials are pictures drawn by
   `scripts/make-textures.mjs` from the same measured tones as the tokens, and
   `components/Material.tsx` is the only way to use them.
2. **One accent.** Gold marks the one thing to do on a screen (the
   PrimaryButton), the tab you're on, a link, and a row that has news.
   Protein is the gold ring; calories are the quiet grey marble one. The whole
   app is one family (marble, ink, gold from light to shade, grey marble), so a
   feature is told apart by its icon, its shape and its words, never by a loud
   color of its own.
3. **Gold to fill, deep gold to read.** Bright gold is too light for words on
   white. Fills (buttons, bars, rings, badges) use the bright golds with ink on
   top; text and icons use the deep twin, a step brighter from 32px up.
   `AppText` and `Icon` do this on their own (`readable` in the tokens), and a
   test measures every pair, and the materials too.
4. **Lift by tone, not by glow.** A card is white on marble with a hairline
   edge (`color.border`). A tile inside a card is one step deeper (`Card
   raised`, `color.borderStrong`). No glows and no gradient fills on cards or
   buttons. The only glow in the app is behind a full-screen moment (`Ambient`).
5. **Three weights.** Bold for big numbers and screen titles, semibold for
   titles, labels and buttons, regular for reading. Descriptions use
   `tone="secondary"`; `muted` is for disabled, placeholder and small labels.
6. **One row.** Every way into another screen is a `LinkRow`: an `IconTile`
   (a quiet square, outline glyph), a title, one line, a chevron. Rows that
   belong together sit in a `LinkGroup`, close together, so a list reads as a
   list.
7. **Spacing is a grid.** 4, 8, 12, 16, 20, 24, 32. Screen gutter 20. Card
   padding 20. Sections 24 apart; rows in a group 8 apart.
   Where a page scrolls under something still, it melts into the marble
   (`SoftEdges` with `useBeyond`), and only while there is more beyond that edge.
8. **Real things over made-up things.** A meal shows the photo the person
   took, not a generated picture. With no photo, a food gets one of the app's
   own gold-leaf drawings (`FoodArt`), which is plainly a drawing and never
   passes for the dish. No emoji anywhere. A photo gets the full width, a hairline rim and
   nothing on top of it but what belongs there (where it stays, a price, a
   heart); it is never used as a backdrop for text. It gets the restaurant
   finish: the person's own food, pixel for pixel, on fine white ceramic with a
   hairline of gold, in soft window light on pale marble. The plate and the
   table are drawn; the food never is. Nothing is added (no garnish: it would be
   food nobody ate), moved, swapped or resized, and anything bigger than a crumb
   stays. When it isn't certain what's food, the person keeps their own plate,
   only brighter and cleaner. It happens on the phone, and one tap shows the
   photo as the camera took it.
9. **Moments are where it gets loud.** Logging, protein wins, levels, badges
   and streaks still celebrate with motion, sound and color (and respect
   Reduce Motion). Because everything around them is quiet, they land.

10. **A way out, in the same place.** Every screen that isn't a tab has one
    round button at the top left (`Screen back` or `close`): a chevron for a
    place you went into, a cross for something that came up from below. Android's
    back button does the same. Once the title scrolls away, the bar carries it.
11. **One screen, one job, short.** A tab is one to two phone heights. More than
    that becomes views to pick between (Progress: Week, Moves), rows that
    open (Health), or pages of their own (Settings).
12. **Never an empty screen, never a wall of zeros.** Before there is anything
    to show, a list is an `EmptyState` (three drawn cards and how the first
    thing gets there). Before the first meal, Progress and the health score say
    where they start, and Home's one button is that meal.
13. **No lonely words, no gaps in a grid.** `AppText` keeps the last word of a
    line company on every platform (titles share their words evenly between
    lines). Times and greetings hold together with a no-break space. The last
    card of an odd grid fills its row, and two cards in a row end on the same
    line.
14. **Never a dead end.** When something can't load, the screen says so plainly
    and offers what does work right now. "Try again" is only for things that
    trying again can fix. What fits next and Meal ideas deal the app's own recipes
    when AI can't answer, and say so. A photo that never got read stays put and can
    be read again. A typed craving gets the closest built-in ones. Search shows what
    was logged before from the phone, and never says "no matches" when it couldn't
    reach the food list. Every request has a time limit (`src/lib/aiWait.ts`,
    `src/lib/fetchWithLimit.ts`), so nothing loads for good.

## Welcome

The first thing anyone sees is what the app does, not a form. The headline says
who it's for without saying who it isn't for ("Eat for how you want to feel"), and
under it the check-in works before you've told the app anything: tap a face and the
food changes to fit. The dishes are real ones the app would pick (a test checks), and
nothing tapped there is kept or sent. The page holds still from one tap to the next.
A phone shorter than `size.shortScreen` says a little less, so the headline, the faces,
the food and "Get started" are all in view. Setup's bar (`BuiltBar`) counts one plan
being built, from the first question to the last.

## The camera

There is one camera (`SnapWindow`): the live view, a gold shutter in it, photos
from the library beside it and the light on a phone. Logging, a dish photo and a
menu all use it, and Log food opens on it, with a switch on the picture between the
plate and the menu. Words on the live picture sit on a card of their own: a menu is
often white right up to its edges. Before the camera is allowed, the
same window says what it's for.

## Home

Top to bottom: the greeting, the week, the rings, the one main button, a line
from the coach, today's meals, then what the app suggests. What you ate comes
before what the app wants to show you. The rings shrink on a short screen
(`heroDiameter`), so the main button is in view the moment the app opens.

## The everyday moments

The daily check-in, "What should I eat?", "Why do I feel like this?", the photo
scan, Progress, the shopping list, Craving Flip and Chef mode are opened most, so each
has a small moment of its own. The moments give no points of their own, and none says a
thing about what someone ate.

- **The flower of the day** (`DayFlower`). A bud waits over the questions and opens a
  little with each answer. At the end it's that day's flower, one of seven, in a
  new order each week (`dayFlower.ts`). A good day lets petals go. A hard day
  (`hardDay`) opens slowly, with no petals and no chime. The flower is the same either way: it
  comes from the date, never from the answers.
- **The lid** (`Lid`). A new dish comes under a gold lid that rattles while others go
  by, then lifts, and only then is the dish named. The card is its full size from the
  start, so nothing under it moves, and the gold button stays. A dish that's been
  seen is simply there. Scrolled further down, the page glides back to it
  (`useBringBack`).

- **The clue cards** (`TurnCard`, `ClueCard`). Clues lie face down. The first turns
  over by itself, the others with a tap, and her own numbers count up as they come
  into view. "Not this time" slides a card away. On a hard day (`hardDay` or a rough
  stretch) they all turn by themselves, slowly, with no buzz and no petals. A card
  that's been turned stays turned while the app is open.
- **The photo being read** (`BeingRead`). Gold corners close in on the plate, a band
  of light goes over it, and the line under it says what's being looked at: true
  steps of a scan, never made-up progress. The answer counts up once. With Numbers
  off no line is about protein.
- **The week opening** (`WeekStoryCard`, `weekTold.ts`). The first time a week is seen,
  its sentence comes up, its seven days open one after another out of small buds, and
  the last one lets petals go. Then the next step, then the numbers, counting up from
  one and never from a zero. All of it is in its place from the start, so nothing jumps
  and the button works at once. A heavy or quiet week (`softWeek`) opens slowly, with
  no buzz and no petals. It's told once while the app is open. A chart further down
  waits until it's scrolled to (`SeenSection`).
- **The shopping list** (`ShoppingRow`, `useLeaving`, `CartBar`, `AllShopped`). A tick
  bursts and draws a line through the words, and is saved at the tap. The row stays
  put until the ticking pauses, so nothing moves under a thumb going down the list;
  then what's ticked slides off together. The cart rolls along its bar above the
  button, in view from anywhere in the list. A finished aisle gets a gold tick, and
  the last thing fills a basket with drawings of what was on the list.
- **Craving Flip** (`SwapScreen`, `FlipCard`, `FlipCoins`, `TurnOver`). One card. The
  craving shows first, then the card turns over by itself and the flip is on the other
  side, with its protein growing from where the craving's was. **Flip it again** turns it
  to the next one, round and round; a coin for each flip says which is up and which were
  made. The card keeps its height, so the button stays under the thumb. **Surprise me**
  runs a light over the tiles, slower and slower, and flips the one it stops on
  (`swap/surprise.ts`): one they've never flipped, that suits how they eat. Logging it
  stamps its coin and names the next to try. Nothing leaves by itself.
- **Chef mode** (`ChefScreen`). Each ingredient ticked drops into the bowl (`GatherBowl`):
  its own drawing when there's one that's truly of it, or the small thing that stands for
  its kind (`cook/bowl.ts`: a leaf, something round, a roll, a block, a bottle, a jar).
  Each step has a moving picture of what it asks for (`StepScene`; `core/cookStep.ts`
  reads the step in both languages), its times and heats in gold, and what comes next in
  one quiet line. A timer keeps going when the cook moves on, waits as a small pill, and
  a tap on it goes back to its step (`cook/stepTimers.ts`). The dish comes out under a lid
  that hops three times and lifts (`PlatedDish`); the button to log it is there from the
  start.

- **How a move is done** (`MoveFigure`). For the moves made for a stage, a figure in gold line does the move over and
  over at a pace to follow. She's one jointed figure (`src/art/moveFigure.ts`) and each move is only its poses
  (`src/art/moveArt.ts`): arms and legs keep their length, a hand stays on what it holds, a foot stays where it
  stands, and nothing sinks through the floor (`tests/app/moveArt.test.ts` checks every move). The drawing never
  says more than the words beside it, so a screen reader passes it by. A new move needs its poses, looked at next
  to its words. Her body is simply a body: no before and after, no waist to envy.

With Reduce Motion the flower is open, the dish is there, the clues are face up, the
photo stands still, the week is simply there, a ticked row goes straight to the cart,
the flip is up, a step's picture holds still, a move is two still
pictures (the start, and where it goes) and the dish is on its plate, with nothing
in between.

Something that repeats uses `loopOf` when it's one animation, never `Animated.loop`
straight around a timing: in a browser that plays once and stops
(`tests/guards/loops.test.ts`).

## Components

| Use | Component |
| --- | --- |
| The one main action on a screen | `PrimaryButton` (brushed gold) |
| Any other action | `SecondaryButton` (white, gold edge) or `TextLink` |
| A screen's big feature card | `PlateView` (gold or grey marble) |
| A group of content | `Card` (`raised` for chosen or ready) |
| A way into another screen | `LinkRow` inside a `LinkGroup` |
| The icon at the start of a row | `IconTile` (`accent` for news, `protein` for protein) |
| The person's own photo | `MealThumb` on a meal, `DishPhoto` on a dish's card, `PhotoRow` for several |
| Picking one of a few | `Segmented` or `OptionCard` |
| A label over a group | `Section` (label, its line, the group), or `SectionLabel` alone |
| A screen's name and its one line | `ScreenHeader` (`kicker` above, `side` for one small action) |
| Anything typed | `TextField` (`round` beside a button, `tall`, `code`) |
| A food with no photo | `FoodTile` in a row, `DishArt` where a photo would go |
| A list with nothing in it yet | `EmptyState` |
| A dish the app suggests | `DishRow` |
| How a move is done | `MoveTile` in a row, `MoveFigure` when it's open or being done |
| Start cooking, or a workout | `CookItButton` (white, gold edge, so it never competes with the gold one) |
| A workout's icon | `ActivityTile` in a row, `ActivityIcon` alone |
| A name in a small tile | `TileLabel` (a long word gets smaller, never cut) |
| A screen still waiting for its numbers | `HoldingScreen` (never zeros that aren't true) |
| A milestone's medal | `Badge` |
| Things that arrive one after another | `PopIn` (`soft` on a hard day) |

Chosen is always champagne (blush in the blush look) with a gold edge (`color.chosen`, `color.borderGold`),
on every chip, tile and option. The gold button keeps brushed gold to itself.

Check a new screen at 360 points wide, on a short phone, and in Spanish: words run
about a third longer there, and that is where a tidy layout breaks first.
