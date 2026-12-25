# Net AI: Stage 40, Chef mode on your Lock Screen

Every earlier rule still applies (SPEC.md through STAGE39.md).

Chef mode's timers already rang when the phone was locked (Stage 17), but you had to
unlock the phone to see how long was left. In Stage 40 the cook-along lives on the
**Lock Screen** and in the **Dynamic Island** on iPhone (a Live Activity). On Android
it's a notification that stays put while you cook. You can glance at the step and the
countdown with flour on your hands.

## On iPhone (Lock Screen and Dynamic Island)

It starts when cooking starts (after the ingredients are gathered), and shows:

- **The flame** in an orange circle, with "Step 3 of 6" (or **Last step!**) and the dish.
- **On the right:**
  - a running timer counting down by itself, under "Timer"
  - "Paused" with the time when paused
  - the dish's protein ("+42g") on a step with no timer
- **The step** itself, two lines, and a bar through the steps, orange to gold.
- **Time's up!** When a timer ends, the circle and words turn gold with an alarm. This
  happens even while the app is asleep: the countdown is sent with its end time, and
  the activity marks itself out of date right then.
- **Plated!** with a trophy and "Log it for +42g protein" once every step is done.

**Dynamic Island:**

- **Small:** the flame and "3/6" on the left, the countdown (or "+42g") on the right.
- **Smallest:** just the icon.
- **Held open:** the flame and step, the dish, the countdown, the whole step and the bar.

Tapping anywhere opens Chef mode again (`netai://cook`).

## On Android (notifications)

A notification that can't be swiped away while you cook:

- **The top line:** "Chef mode: Step 3 of 6 +42g".
- **The dish.**
- **One line:**
  - a running timer's end time ("Timer done at 6:38pm"), since Android can't tick a
    countdown here
  - "Timer paused at 7:42"
  - "Time's up! Check it."
  - the step
- **Expanded:** the whole step (three lines), the timer line and a bar through the
  steps.

Once plated it can be swiped away. The timer's own alert (Stage 17) still rings at the
end on both phones.

## In Chef mode

A gold **"Live on your Lock Screen"** pill ("Live in your notifications" on Android)
sits under the step bar while it's showing. Its dot breathes, and holds still with
Reduce Motion. The pill only shows when the phone really took it, so with Live
Activities or notifications turned off there's no pill and Chef mode works as before.

## When it changes

It's sent only when something changes:

- a new step (its timer starts fresh)
- a timer started, paused, given a minute, reset or done
- the dish plated

A running timer counts down on the Lock Screen by itself, so nothing is sent each
second. A timer belongs to its step: going back a step drops it from the Lock Screen.

It ends right away when Chef mode closes (after logging, Close, or leaving the screen).
One left over from a closed app is ended the next time Net AI opens.

## Rules

- **Never calories, never weight.** It shows the dish, the step, the timer and the
  protein only.
- **No words the app never shows.** The layout tests check every word on every face.
- **Every color and size comes from the tokens:** `size.cookIcon`,
  `size.cookTimerCompact`, `size.cookTimerWide`, `size.cookStepLines`,
  `size.cookStepLinesAndroid`, `size.cookLiveDot` and `duration.cookLive`.
- Chef mode keeps one amber button per stage.
- **Long text is cut at a word with "...":** dish names after 40 characters, steps
  after 140.
- **Web:** there's no Lock Screen, so nothing changes there.

## How

- **`src/cook/cookAlong.ts`:** what Chef mode is doing (dish, protein, step, the step's
  timer, plated). Chef mode writes it as the cook goes and clears it on the way out.
  Only the timer of the step being shown is in it; the others keep their own alerts.
- **`src/widget/cookShape.ts`:** what the Lock Screen is sent (`cookProps`):
  - every word, color and size, since its layouts can't import anything
  - the phase (cook, running, paused, timeUp, plated)
  - a running timer's start and end
  - the end as a clock time for Android
  - the moment it goes out of date (`cookStaleAt`)
- **`src/widget/cookLayout.tsx`:** the iPhone Live Activity (SwiftUI through `@expo/ui`):
  the Lock Screen banner and every Dynamic Island section. A running timer is a
  `Text` with `timerInterval`.
- **`src/widget/cookLayout.android.tsx`:** the Android notification (Glance): collapsed
  and expanded.
- **`src/widget/syncCookAlong.native.ts`:**
  - On iPhone: `createLiveActivity` with `start`, `update` (with the out-of-date time)
    and `end`.
  - On Android: `createCustomNotification` with `post` (ongoing, alert once), `update`
    and `cancel`.
  - Changes run one after another.
  - Anything that fails (Live Activities off, notifications off, an old build) is
    skipped and tried again on the next change.
  - It's started from the root layout. `syncCookAlong.ts` is the web's no-op.
- **`src/copy/cookAlongCopy.ts`:** the words, re-exported as `copy.cookAlong`.
- **Tests:**
  - `tests/app/cookLayout.test.ts` runs both layouts the way the phone does
    (`tests/app/layoutHarness.ts`, now shared with the widget's test). Every section
    and phase is checked for only SwiftUI or Glance names, the countdown,
    "Time's up!" once stale, and no calories or banned words. It also covers what
    the Lock Screen is sent.
  - `tests/ui/cookAlong.test.tsx` checks Chef mode starting, updating and ending it
    on iPhone and Android, with the timer and plating, and with it turned off.

## To try it

- It uses the same native parts as the home screen widget (Stage 37). A development
  build made since then should already have them; if Chef mode shows no "Live" pill,
  make a new one (`npx eas-cli@latest build --profile development`). It is not in Expo
  Go and not on the web link.
- **On iPhone:**
  1. Open a recipe's Chef mode, gather, start cooking.
  2. Start a timer on a step that names a time, then lock the phone.
  3. Watch it count down and turn gold at "Time's up!". On iPhone 14 Pro or newer,
     swipe home to see it in the Dynamic Island, and press and hold it.
  4. If it doesn't show, check Settings > Net AI > Live Activities.
- **On Android:** the same, then pull down the notifications. Notifications need to be
  allowed (the first timer asks).
- No server steps for this stage.
