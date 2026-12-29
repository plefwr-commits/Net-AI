# Net AI: Stage 1 spec (current)

This is the Stage 1 spec, updated with every change approved since. Where Stage 2
(see STAGE2.md) changes a Stage 1 rule, the rule here has been updated and is
marked "Changed in Stage 2". Decisions made while building are listed at the end.

Build "Net AI", a phone-first nutrition app. Stage 1: Setup, Home, Log food,
Swap It, Settings, and the habit features listed below. Do not build anything
from the Later list.

## Stack

Expo (React Native) + TypeScript, using an Expo development build (EAS), not Expo
Go, since Apple sign-in and notifications need it. Supabase (auth + Postgres +
Edge Functions). The Claude API is called only from Supabase Edge Functions,
never from the phone. The Claude API key lives in Supabase secrets.

Models live in two environment variables:
- `CLAUDE_MODEL_VISION` (photo scan), default `claude-sonnet-5-5`.
- `CLAUDE_MODEL_TEXT` (What fits next, Swap It, swap recipes), default `claude-haiku-5-5`.

A latency script (`npm run latency`) measures both on real calls.

Barcode nutrition data comes from Open Food Facts. Text search uses a `foods`
table loaded from USDA FoodData Central. Push reminders use Expo Notifications,
scheduled locally on the device. Analytics events go to a Supabase `events`
table for now (PostHog may come later), so tracking stays behind one
`track(event, props)` function, and event writes are batched.

## Sign-in

Supabase auth with Sign in with Apple, Sign in with Google, and email magic link.

## Language

US English in all app copy (fiber, color).

## Core rules (never break these)

- Lose / Maintain: calories are a daily MAX ("1,420 under your max"). Never use
  "left", "remaining", "budget" or "goal" in UI copy, even if the code uses
  words like that internally.
- Over the max: copy is "120 over your max. Tomorrow resets." The orb shows full
  and stays mint. No red, no warning colors, no alerts, no extra haptics.
- Gain: calories are a daily TARGET to reach ("1,420 to your target"). Never
  show "under" copy to a Gain user. When reached: "Target reached."
- Protein is the win: "38g to go". Protein target = 1.6 g/kg for Lose and Gain,
  1.2 g/kg for Maintain.
- Calorie formula: Mifflin-St Jeor BMR x 1.4 activity factor, then the goal
  adjustment, then the safe floor.
  - **Changed in Stage 3:** the factor comes from the activity level picker
    (1.2, 1.4, 1.6 or 1.8; 1.4 is the default and what pregnant or breastfeeding
    users always get). See STAGE3.md.
  - **Changed in Stage 2:** the Lose and Gain adjustment comes from the user's
    pace (Relaxed, Steady, Fast). Steady is the default and equals the Stage 1
    numbers: Lose minus 400 kcal, Gain plus 300 kcal. Maintain is 0. Lose is also
    capped at 1% of body weight per week. Users who are pregnant or
    breastfeeding (and anyone under 18) always get the Steady numbers.
- Sex options: Female, Male, Prefer not to say. "Prefer not to say" uses the
  average of the female and male BMR formulas and the higher safe floor.
- Safe floor: the max can never go below 1,200 kcal (Female) or 1,500 kcal
  (Male and Prefer not to say). It applies to every goal.
- Age: users must be 18 or older. Check age before creating any user record,
  including anonymous ones. Under 18 cannot finish setup and sees: "Net AI is
  built for adults. Talk to a doctor or dietitian about what's right for you."
  No data is saved for them.
- Pregnant or breastfeeding: Lose is not available. They can choose Maintain or
  Gain, and see one line suggesting they check their needs with a doctor.
- Never praise or reward eating less. No reward, milestone, recap stat,
  notification or animation may ever be based on eating fewer calories, being
  under the max, or skipping food. Rewards come only from logging, protein, and
  swaps. Never tell a user not to eat.
- Under-fueled day = the user logged at least 2 meals that day AND the total is
  below the safe floor. Days with 0 or 1 meals logged never count. Never praise
  an under-fueled day. Show one nudge per under-fueled day, as an inline card on
  Home (not full-screen), with no guilt:
  - If seen after 8pm that day: "Today ran light. A protein-rich snack would
    help you recover."
  - If the user didn't open the app after 8pm, show on the next app open
    instead: "Yesterday ran light. A protein-rich breakfast would help you
    recover." Only yesterday is checked; older light days are skipped.
  - **Changed in Stage 2:** when the morning check-in shows its "Yesterday ran
    light" line, the Home "Yesterday" card does not show. If no check-in shows,
    the card works as above. The nudge never shows twice.
- **Changed in Stage 2:** a day is the device's local app day, which starts at
  2am local time (a meal at 1:30am counts toward the previous day). This applies
  to every per-day rule: totals, streak, protein win, under-fueled days, recap
  weeks, reminders and the daily AI limit. Every meal is stored with a UTC
  timestamp and the timezone it was logged in.
- Units: default to lb and ft/in, with a metric toggle in setup and settings.
  Store everything in metric (kg, cm).
- Nutrition from Claude is always an estimate. The confirm step says "Estimate.
  Adjust if needed." Setup shows one small line under the reveal: "Net AI gives
  estimates, not medical advice."

## AI calls and limits (enforced in the Edge Functions, not the app)

- Every Claude call returns structured JSON, checked against a schema in the
  Edge Function. If the JSON is invalid, retry once. If it fails again, show the
  fallback (search box for photos, "Try another craving" for Swap It, "Try
  again" for What fits next). A failed call does not count toward the AI limit.
- Text Claude returns: "guilt-free", "cheat" and "bad food" make the response
  invalid (retry, then fallback). Em dashes and emoji are replaced
  automatically (an em dash becomes a comma), not rejected. The app-copy-only
  words (left, remaining, budget, goal) are not checked in Claude's text.
- Guests: 3 AI actions total per install (photo scans, swaps and "What fits
  next?" combined). Search and barcode are unlimited. When used up: "Sign up
  free to keep scanning." Recipe taps are part of their swap and don't count.
- Signed-in users: 40 AI actions per day. When reached: "You've hit today's AI
  limit. Search and barcode still work."
- Resize photos to a max of 1024px (JPEG) on the phone before upload, and a page of a
  menu to 1568px so its small print can be read. The server reads a photo once and
  never stores it.
- A menu scan is one AI action, whatever its number of pages (see MENU.md). Its photos
  are erased from the app once it's read; the dishes stay on the phone until the day
  ends at 2am.
- Meal photos are kept only on the person's own phone (`src/photos/`): the
  latest 500, one per meal, deleted with the meal, all of them erased by Delete
  account. They are never uploaded to keep, never in a share picture, a report
  or a crew, and never counted in usage events. "Keep my meal photos" turns it
  off.
- The restaurant finish (`src/photos/freshen.ts`) relights a meal photo on the
  phone, with no AI and no network, and sets the food on a white plate the app
  draws. When it can't be certain what's food, the photo keeps its own plate, with
  loose crumbs, small stains and clutter wiped away. It never adds, moves,
  resizes or removes food, so no garnish either. The scan
  always reads the photo as it was taken. If it fails or takes over 5 seconds, the
  photo stays as it was. One tap switches it off.
- No generated food pictures anywhere. A dish shows the person's own photo of it
  or its name and numbers.

## Habit rules

- Streak = consecutive days with at least one meal logged. It never depends on
  how much was eaten. Today never breaks the streak before the day is over.
- Streak freeze (changed in Stage 56, see STAGE56.md): freezes are earned and
  kept. Everyone starts with 1, every 5 days in a row earns another, and up to 3
  are held. One is used automatically on a quiet day (no meal logged), so the
  streak survives. Two quiet days in a row always end the streak, and a freeze
  is only spent when it actually saves the streak. Freezes only apply once the
  streak is at least 2 days. A frozen day keeps the streak alive but does not
  add 1 to it. Show "Freeze used" on the flame the next day, with no guilt. If the streak ends, the restart copy is: "Fresh start. Log one meal
  to light it again."
- Protein win: the first time each day the user hits their protein target, play
  the biggest celebration in the app (ring burst, stronger haptic, the line
  "Protein hit. Strong day."). Once per day only. A protein win that could not
  show waits for the next open that same day, and expires when the day ends.
- Surprise milestones: shown once each, never announced in advance, never
  calorie-based. The full list: first meal logged, first protein target hit,
  protein target hit 3 days in one week, first swap made, 10 swaps made, 50
  meals logged, 7-day streak, 30-day streak. Each one is a full-screen moment the
  user taps to close.
- Editing a meal's portion or deleting a meal never triggers a celebration or
  milestone. Celebrations and milestones count each meal's protein as the lower
  of its protein now and its protein when it was logged, so editing a portion up
  never earns one, and editing down or deleting stops counting at once. A
  deleted meal no longer counts toward anything. The protein ring and the
  weekly recap show actual protein.
- Daily reminders: **Changed in Stage 2** (see STAGE2.md, Meal reminders). Up to
  2 per day, at the user's meal slots, never mentioning calories. Until slots
  exist, one reminder at 12:30pm.
  - On every app open, schedule local notifications for the next 7 days. If the
    user doesn't open the app for 7 days, reminders stop. This is intentional:
    don't nag lapsed users.
  - Rotate between: "Time to log? Snap your meal.", "What are you eating? Snap
    it.", "Protein check: 2 taps to log."
  - Ask for notification permission after the user's first logged meal, not
    during setup. On/off toggle in Settings.
- Weekly recap: shown on the first app open between Sunday 6pm and the end of
  Monday (local time). If not opened in that window, skip that week. It covers
  the week that just ended (Monday to Sunday), even when viewed on Monday. One
  screen: protein days hit, meals logged, swaps made, current streak. Never show
  calories, weight, or "days under max". A week with no meals logged has no recap.
- Full-screen moments: show at most ONE per app open. **Changed in Stage 2:** the
  order is milestone, then weekly recap, then morning check-in, then protein win.
  Anything not shown waits for the next open (within its own window). An app open
  is a cold start, or coming back after 5+ minutes in the background.
- Motion (from Stage 2): every animation respects the phone's Reduce Motion
  setting and shows its final state instantly when it is on.

## Design

**Changed (Dec 22, at the user's request): white marble and gold.** The app is
light now: marble pages, white cards, near-black text with gold in it, and gold
for the one main button. Protein is the gold ring, calories the grey marble one, swaps
and fiber bronze. This replaces the ink-green night described below; everything
else there (rings, rewards, one primary button) still holds. The Apple Watch and
the Dynamic Island stay dark, because the system draws them that way. See
DESIGN.md. The colors are measured from the user's reference (white armor on a
gold throne in a marble hall), and pages, main buttons and big cards are drawn as
veined marble and brushed gold, not flat color.

**Changed (Nov 30, at the user's request for a bolder, more rewarding look).**

- A deep ink-green night with things that glow. Energy (calories) is a lime to
  mint gradient, protein is orange to gold (protein is the win), swaps are aqua.
  Text is a warm near-white. Typeface: Plus Jakarta Sans.
- Home's centerpiece is two rings that close as the day fills: energy outside,
  protein inside. Over the max the energy ring is simply full, in the same
  colors: there is never a warning tone.
- Rewards go only to logging, protein, swaps and streaks: rings pulse and
  "+cal / +protein" chips float up on every log, the streak flame flickers,
  milestones unlock a shining badge with confetti, the protein win closes a
  glowing ring with confetti. Nothing celebrates eating less, and reaching a
  target weight stays calm (no confetti).
- ONE primary button per screen (the energy-gradient pill). Every other action
  is a secondary style (glass with a mint edge) or a text link.
- No grey anywhere (every neutral is tinted green). Disabled states and
  placeholder text use the text color at 50% opacity, defined as a token.
- Every animation respects Reduce Motion and shows its final state instantly.
- No purple, no emoji icons, no em dashes in copy.
- Text 13px minimum.
- All colors, opacities, sizes and spacing live in one tokens file
  (`src/theme/tokens.ts`). Components use only tokens, never raw values.
- All app copy lives in `src/copy/en-US.ts`.

## Architecture

- Each screen loads with ONE server request. Home's single request also returns
  everything needed to decide the recap, a milestone, the under-fueled nudge,
  "Freeze used", and (Stage 2) the check-in, coach line and reminder slots.
- Logging is optimistic: the meal appears instantly and saves in the background.
  Show "Still saving" after 3 seconds. Never block the screen. Retry failed
  saves.
- Unsaved meals (and edits and deletes) are stored on the device (AsyncStorage)
  until the server confirms them, so they survive the app being closed or the
  phone going offline. They sync on the next open. Never lose a meal the user
  logged.
- Only the open screen stays mounted. Pause animations when hidden.
- Track these events: setup_done, setup_blocked_age, meal_logged (with source),
  what_fits_opened, swap_opened, swap_made, protein_target_hit, milestone_shown
  (with key), streak_freeze_used, recap_viewed, reminder_scheduled,
  reminder_opened, ai_limit_hit, guest_scan_used, signup_done,
  underfueled_nudge_shown, account_deleted. Stage 2 adds its own (STAGE2.md).
  setup_blocked_age is stored with no user id and no props.
- Guests: Supabase anonymous auth, created after the age check passes. Guest
  data carries over when they sign up. (Reinstalling resets the guest AI limit.
  That's accepted for Stage 1.)

## Database

- meals: food name, portion (one serving), servings, calories and protein per
  serving, calories and protein (computed), protein at log, is_estimate, source
  (photo, search, barcode, swap, what_fits, idea; idea is for later), logged_at
  (UTC), timezone. The id is generated on the phone so retries never duplicate.
- profiles: goal, sex, birth date, height_cm, weight_kg, unit_preference,
  pregnant_or_breastfeeding, reminder_enabled, burn_share (default 50, range 0
  to 100, not used in Stage 1). Stage 2 adds target_weight_kg, pace,
  pace_card_dismissed.
- swaps: user, craving text, an estimate for the craving itself, the 3 options
  returned, cached recipe per option, which one was chosen (if any), the meal it
  was logged as, created_at. The lifetime swap counter = count of swaps where one
  was chosen and logged (and that meal still exists).
- ai_usage: user (guests are anonymous users), date, count.
- milestones: user, milestone_key, shown_at. A milestone shows only if no row
  exists for it.
- moments_seen: user, kind (protein_win, weekly_recap, underfueled_nudge, and in
  Stage 2 checkin), period_key, seen_at.
- streak_freezes: user, week_start, used_on.
- events: analytics, insert-only from the app.
- foods: USDA FoodData Central reference data for text search.
- workouts: created empty (user, date, activity text, duration, burn_low,
  burn_high, burn_logged) for later.
- Stage 2: coach_shown (user, date, template_key).

## Screens

### 1. Setup (under 60 seconds)

- Step 1: what the user wants to do (Lose / Maintain / Gain). The word "goal" is
  never shown.
- Step 2: sex, birth date, weight and height on one screen, with the unit
  toggle. Female and Prefer not to say also see a "Pregnant or breastfeeding?"
  toggle. If it's on and the choice is Lose, ask them to pick Maintain or Gain.
- Step 3: the reveal. An orb fills and shows "Your max" (or "Your target" for
  Gain), plus the protein target and one line on why, with the estimates line
  underneath. After the reveal, guests can try one of their 3 AI actions with a
  photo scan before signing up.

Done when: all goals and sex options produce correct numbers, the floor is
enforced, under 18 is blocked before any record is created, and setup_done fires.

### 2. Home

The orb fills toward the max or target as you log. Protein ring. Streak flame
(shows "Freeze used" when relevant). Lifetime swap counter. Every log gets an
instant reaction: orb ripple, haptic, and the number counting up. Hitting
protein triggers the protein win. Shows the under-fueled nudge card, milestones
and the weekly recap when their rules say so. Today's meals are listed; swipe a
meal to edit its portion or delete it. Deleting updates the orb, ring and streak
optimistically and goes through the outbox like logging.

"What fits next?" is the primary button. It returns ONE suggestion (a snack or
meal) that fits what's open in the max and helps close the protein gap. For Gain
users it helps reach the target. Lead with the protein ("+30g protein"),
calories second. One tap logs it. (Since WOMEN.md Part 14, women, anyone who would
rather not say and anyone with the check-in on have "What should I eat?" as that
button. For everyone else it is still this one.) If the user is already at or over their max,
still return one suggestion: the most protein-dense light option, with the line
"At your max. If you're still hungry, this fits best."

Done when: logging updates the orb, ring and streak with no wait, the screen
loads with one request, and "What fits next?" returns a suggestion in under 4
seconds.

### 3. Log food

Three ways in: Photo (Claude vision through an Edge Function), text search
(foods table), or barcode (Open Food Facts). Every result shows an estimated
portion to confirm or adjust in one tap.

- Photo: if Claude is unsure or the photo is unclear, show the top 3 guesses
  plus a search box. Never log a guess without the user's tap.
- The photo taken stays with whatever they pick (a guess, a search result, a
  barcode) and goes on the meal, saying "Stays on this phone", with a way to leave
  it out. A meal without one can get one from its portion sheet, with no AI.
- Barcode: if the product isn't in Open Food Facts, fall back to search with the
  scanner still open.

Done when: all three paths log a meal optimistically, low confidence photos show
the fallback, a failed save shows a retry option without losing the meal, and a
meal logged offline syncs later.

### 4. Swap It

Type a craving ("Oreo Blizzard"). Three cards flip over one at a time, each a
better version that hits the same craving.

- "Better" means more protein or fiber with the same flavor and satisfaction.
  Every swap is a real, satisfying portion (at least 150 calories, or the
  original's calories if less), never a token snack, and never a suggestion to
  skip the craving.
- Each card shows: name, the gain line ("+25g protein, same chocolate hit"), then
  calories and protein.
- Never use "guilt-free", "cheat", "bad food" or similar words.
- The three cards load first. The recipe for a card loads only when the user taps
  it (a separate call, then cached in the swaps table). Show it as swipeable
  steps, then one tap to log. The swap counter ticks up with an animation.
- "Just log the original" is a text link (not a button): no judgement, logs the
  craving as typed, using the estimate returned with the swaps. It does not count
  as a swap made.

Done when: three distinct cards return in under 5 seconds, a recipe loads in
under 5 seconds after a tap, the copy rules hold, logging works from the recipe,
and the counter updates.

### 5. Settings

Units toggle, reminder on/off, edit profile (labelled "Plan": goal, sex, birth
date, weight, height, pregnant or breastfeeding). Saving a profile change
recalculates the max and protein target and shows the new numbers. Also: sign
out, a privacy policy link (URL in one config value), and Delete account, which
asks once to confirm and then permanently deletes the user and all their data.
Stage 2 adds the Pace Dial and per-slot reminder toggles.

Done when: edits recalculate correctly, the age and pregnancy rules still apply,
and Delete account removes every row for that user.

## Later (do not build)

Near Me. (Workout burn, the Meal ideas deck and the activity level picker are built
in Stage 3: see STAGE3.md.)

## Decisions made while building

- Calorie numbers are shown to the nearest 10 kcal.
- Under-fueled "Yesterday" only looks back one day.
- An app open is a cold start or a return after 5+ minutes in the background.
- Recipe taps don't use an AI action.
- Guest to account: the anonymous user is converted in place. If the account
  already exists, the guest's rows move to it. Guest AI use that day counts
  toward the 40.
- "Goal" is never shown: Setup step 1 asks "What's the plan?" and
  Settings calls it "Plan".
- Every Claude call opts into server-side refusal fallback ("default"); models
  without one simply run alone.
- Text search runs as a Postgres function over the foods table (no Edge Function).
- Work happens on the `stage-1` branch.
- Settings saves units and the reminder switch as soon as they change (the old
  value comes back if the save fails). The Plan editor saves with "Save my plan"
  and then shows the new numbers, counting over from the old ones.
- Plan editor and age: a birth date under 18 can't be saved (the adult line
  shows); nothing else changes.
- Guests have no Sign out (an anonymous account can't be signed back into).
  Sign out sends unsaved meals first; any it can't send stay on the phone for
  that account's next sign-in. Delete account is offered to guests too.
- Delete account runs in an Edge Function: it hard-deletes the auth user (every
  table cascades), then writes the anonymous account_deleted event.
- Sign-in: a guest signs up by linking Apple, Google or an email to their own
  user (nothing moves). If that identity already has an account, they sign in to
  it and the guest's rows move over (claim-guest). The account keeps its own
  profile and anything it already has; guest AI use is added to it. A move that
  can't finish is retried on the next app open.
- On the web, the Setup answers live in the browser tab's own memory until Setup
  is done, so a page the phone reloads doesn't lose them. They never leave the
  phone, go when the tab closes, and are wiped the moment a birthday says under 18.
- Apple and Google sign-in only show when the server has them switched on.
- Setup step 1 has "I already have an account" for returning users. Only an
  existing Net AI account can be signed in to there: an account that sign-in
  just made has no profile and is deleted at once, since the age check comes
  before any account exists. Email links from there never make an account.
- signup_done is sent when a guest signs up, with the method and whether they
  were converted in place or moved to an existing account. A returning sign-in
  sends nothing.
- Reminders resync on start, each app open, each Home load, each log and the
  Settings switch, changing only what differs from the 7-day plan.
  reminder_scheduled is sent only when new reminders were scheduled, with how
  many. Tapping a reminder opens Log food (reminder_opened).
- The notification prompt comes 1.5 seconds after the first logged meal (so the
  log's reaction plays first) and is asked once per phone. If the phone blocks
  notifications while reminders are on, Settings says so and links to the
  phone's settings.
