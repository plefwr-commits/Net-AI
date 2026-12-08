# Net AI: Stage 37, Home screen widget (your protein ring, on your phone's home screen)

Every earlier rule still applies (SPEC.md through STAGE36.md).

The protein ring is the app's best moment, and until now you had to open the app to see
it. In Stage 37 it lives on the phone's **home screen** and **Lock Screen**: today's
grams filling a glowing orange-to-gold ring, the streak flame, and the next dish on your
protein path. It fills up every time you log, and starts fresh at 2am.

## The widget ("Protein today")

**iPhone, small (2x2):** "Protein" and the flame with your streak (lit once today has a
meal), the ring with today's grams ("62g / of 112g"), and one line under it:

- **Next +26g: Berry pea-protein smoothie**: the coach's next stop (the same dish Plan my
  day and the coach nudges name). Grams come first so they show even when a long dish
  name is cut short.
- **62g to go** once the path has nothing more to suggest.
- **First bite starts the ring** at zero.
- **Target hit! Strong day.** (one of four, a new one each day) once the target is hit:
  the ring is full, the grams and line turn gold, the glow behind the ring turns gold
  and the background lifts.

**iPhone, wide (4x2):** the ring shows the percent (a trophy once the target is hit),
with the grams, the line, the streak, and two buttons: **Log** (opens Log food) and
**Say it** (opens Talk to log).

**iPhone Lock Screen:** a ring with the grams (circle), a row with the flame, "Protein",
the grams and a bar (rectangle), or one line: "62g of 112g protein" (inline).

Tapping the widget anywhere else opens Today.

**Android (2x2, resizable):** the streak words ("4 day streak" or "Log to light it"), the
ring with the grams, and the same line. Android widgets made this way can't open the app
on a tap yet, so it shows your day and updates whenever you open Net AI.

## It changes through the day by itself

The phone redraws widgets on its own schedule, so the app sends every face up front:
now, one at each meal window still to come (10:30am, 2:30pm, 5pm and 9:30pm, where the
next stop moves on), and a fresh one at 2am when the app day turns over (an empty ring,
"New day, fresh ring", and the streak as it stands then, with the flame waiting to be
lit). On iPhone each face shows at its time even if the app stays closed. On Android the
face is picked when the widget is drawn.

The app sends new faces after a log (or an edit or delete still waiting to send), when
Home's data loads, when the target changes, after a Reroll or a change to Plan your
week, on each app open, and on sign in or out. It only sends when something changed, and
waits 0.4 seconds for a burst of changes to settle. Signed out (or before the app has
ever run), the widget says **Open Net AI to start your ring** and opens the app.

## Settings: Home screen widget

Under Look, phones only: a live preview of the small widget exactly as it looks now (the
ring sweeps in), the Lock Screen ring and line on iPhone, and how to add it, step by
step, for iPhone or Android.

## Rules

- Never calories, never weight: protein and the streak only (Protein only users see
  nothing new). Never left, remaining, budget or goal; the line says "to go".
- No emoji; the flame and trophy are SF Symbols on iPhone and an icon in the preview.
- Every color and size comes from the tokens (`size.widget*`, the protein gradient, the
  ink greens). Gold and orange only: no red, purple or grey.
- In Expo Go (or a build from before this stage) the widget module isn't there, and the
  sync quietly does nothing.

## How

- `src/copy/widgetCopy.ts`: the widget's words, with no imports, re-exported as
  `copy.widget` so the copy rules check them.
- `src/widget/widgetShape.ts`: the props (faces, look, words, links), the look from the
  tokens, and the signed-out face. Relative imports only.
- `src/widget/todayLayout.tsx` (iPhone, SwiftUI through `@expo/ui/swift-ui`) and
  `todayLayout.android.tsx` (Android, Glance through `@expo/ui/jetpack-compose`): each a
  `'widget'` function that Babel turns into text the widget host runs on its own. Each
  picks the face for the moment it draws.
- `src/widget/todayInitial.ts`: the widget's first look, bundled when the app is built
  (the plugin's `initialLayout`).
- `src/widget/widgetFaces.ts` (pure): the faces for the rest of the day.
  `src/widget/widgetDay.ts`: today from the app's data (Home's snapshot plus the outbox,
  the coach's path with its reroll and Plan your week's dishes), no request.
- `src/widget/syncWidget.native.ts`: registers the widget, sends an iPhone timeline or
  an Android snapshot when the faces change, started from the root layout.
  `syncWidget.ts` is the web's no-op.
- `src/screens/settings/WidgetCard.tsx`: the Settings section.
- `app.config.ts`: the `expo-widgets` plugin (`enableAndroid`, one widget `NetToday`
  with the iPhone sizes and Android's 2x2). New packages: `expo-widgets` and `@expo/ui`.
- Tests: `tests/app/widgetLayout.test.ts` runs both compiled layouts the way the phone
  does, for every size and face, and checks they only use names SwiftUI or Glance has,
  never show calories, and link to the right places. `tests/app/widgetFaces.test.ts`,
  `tests/ui/widget.test.tsx` (the sync and the Settings preview), and
  `tests/guards/widget.test.ts` (the config's name and line match the copy).
- The widget's first-look bundle was built for iPhone and Android with expo-widgets'
  `build-layout-registry.mjs` to check it resolves.

## To try it

- It needs a new build of the app with native code (a development build:
  `npx eas-cli@latest build --profile development`, or `npx expo run:ios` / `run:android`).
  It is not in Expo Go and not on the web link.
- Then add it from the home screen (Settings > Home screen widget shows the steps), log
  something, and watch the ring fill.
- No server steps for this stage.
