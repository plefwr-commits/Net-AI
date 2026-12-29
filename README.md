# Net AI

A phone-first nutrition app. Expo (React Native) + TypeScript with an EAS development build, Supabase
(auth, Postgres, Edge Functions) and Claude, which is called only from Edge Functions.

## Launch

New features are on hold until the app is in real people's hands. [LAUNCH.md](LAUNCH.md) is
the ordered list from here to the stores (accounts, keys, builds, TestFlight, Plus, review),
with what's already done in the code. [STORE.md](STORE.md) has the store listing in English
and Spanish, and the store pictures (`npm run store:pictures` makes them again from the
app as it is). Two tools measure whether the app is working:

- `npm run bench:scan`: the photo scan's accuracy, speed and cost on 60 weighed meals
  (Nutrition5k), for one model or several, and against another app on the same photos.
- `supabase/queries/launch_metrics.sql`: day 1 and day 7 return, the funnel from setup to
  paying, how meals get logged and which features people use.

## Status

The spec lives in [SPEC.md](SPEC.md) (Stage 1, kept current), [STAGE2.md](STAGE2.md), [STAGE3.md](STAGE3.md), [STAGE4.md](STAGE4.md), [STAGE5.md](STAGE5.md), [STAGE6.md](STAGE6.md), [STAGE7.md](STAGE7.md), [STAGE8.md](STAGE8.md), [STAGE9.md](STAGE9.md), [STAGE10.md](STAGE10.md) and [STAGE11.md](STAGE11.md).

| Step | State |
| --- | --- |
| Stage 1 folder structure and database tables | Approved |
| Tokens, calculation, habit and AI-limit logic, with tests | Done |
| Stage 2 database changes, 2am app day, new moment order | Done |
| Setup, Home, Log food, Swap It | Done |
| Settings | Done |
| Sign-in (Apple, Google, email) and guest sign-up | Done |
| Reminders, and checking milestones and the weekly recap end to end | Done |
| Redesign: glowing rings, celebrations, one look (white marble and gold since Dec 22) | Done |
| Stage 2: Pace Dial, Morning check-in, Coach, Meal reminders | Done |
| Stage 3: Activity level, Workout burn, Meal ideas deck | Done |
| Stage 4: App icon and splash, Your usuals, Your progress | Done |
| Stage 5: Smoother Home, day orbs, Orb or Rings with color themes, levels | Done |
| Stage 6: Native transitions, today's quests, badges, flame tiers, unlockable looks | Done |
| Stage 7: Sounds, share card, this week's challenge | Done |
| Stage 8: Tab bar with a quick-log +, evening streak saver, adding a meal to an earlier day | Done |
| Stage 9: Fix a meal on any day, type a meal in, any day from the 4-week grid | Done |
| Stage 10: About you on wheels and rulers, Craving Flip and Power Up on Home, Your moves, Cook this | Done |
| Stage 11: Make it yours (name, focus, eating style), Health hub, health score, water | Done |
| Stage 12: Power Up in your own words, Craving Flip with built-in flips and a fun reveal | Done |
| Stage 13: Flip collection (mastered cravings), pace and distance personal bests | Done |
| Stage 14: Small-phone polish, Plan ruler fix, two activities in one description | Done |
| Stage 15: Chef mode (cook-along with timers and a chef rank) for every recipe | Done |
| Stage 16: AI pictures of the food (drawn once per dish, shared) | Retired: dishes show your own photos now (see PREMIUM3.md) |
| Stage 17: Chef mode in a real kitchen (screen on, read aloud, timer alerts), your cookbook | Done |
| Stage 18: Shopping list (aisle by aisle, from Chef mode and the cookbook) | Done |
| Stage 19: Daily recap (a day score out of 100 with a replay) | Done |
| Stage 20: Workout ideas (ready-made and AI-built, with a guided player) | Done |
| Stage 21: The app learns from you (tastes and habits shape every suggestion) | Done |
| Stage 22: Plan your week (fill it in one tap, cook it, shop for it) | Done |
| Stage 23: Good morning check-in (sleep, charge, full, light or rest day, a mission) | Done |
| Stage 24: Kosher, halal, keto and more; a livelier setup and check-in | Done |
| Stage 25: The Now feed: Home shows the three cards for right now | Done |
| Stage 26: Steps and sleep from Apple Health and Health Connect | Done (needs a new dev build) |
| Stage 27: Week Wrapped: your week as a story to share | Done |
| Stage 28: Seasons: 4-week themes, a 12-tier track, trophies | Done |
| Stage 29: Protein first: protein leads Home, calories quieter or hidden | Done |
| Stage 30: Friend crews: up to 6 friends, cheers, a weekly crew challenge | Done |
| Stage 31: Cart Run: get the shopping list delivered from your store, card by card against the clock | Done |
| Stage 32: Ask Coach: a chat that knows your day, with Claude or the built-in coach, and buttons that go straight there | Done |
| Stage 33: Coach leveled up: it opens with a read of your day, a vibe you pick, and six moves to tap (plan my day, fridge raid, surprise me, protein quiz, what I noticed, rate my plate) | Done |
| Stage 34: Talk to log: say everything you ate in one go, watch the foods pop up live, tweak the amounts and log them all with one tap | Done |
| Stage 35: Coach nudges: meal reminders name the next dish on your protein path and how far it gets you, in your coach's vibe, and open the next stop to log, cook or swap it | Done |
| Stage 36: Eating out: snap the menu, type the place or tap the kind of food, and get your top protein order with power-ups, logged in one tap and saved to Your spots | Done |
| Stage 37: Home screen widget: your protein ring, streak flame and next dish on the home screen and Lock Screen, filling up as you log and fresh at 2am (needs a new build) | Done |
| Stage 38: Recipe from a link: paste or share a TikTok, Instagram, YouTube or recipe link and get the recipe with its protein, power-ups that add more, Chef mode and your Cookbook (the share sheet needs a new build) | Done |
| Stage 39: The coach remembers you: foods you love and leave out, your routine and what worked, used in every pick, with What I remember to see and forget it all; Sunday notes with your best day, MVP food and one experiment the coach keeps score on | Done |
| Stage 40: Chef mode on your Lock Screen: the step and a live countdown in a Live Activity and the Dynamic Island on iPhone, and a notification that stays put on Android, with Time's up! even while the app sleeps (needs a development build from Stage 37 or later) | Done |
| Stage 41: Ship on every push: a GitHub workflow runs every check, then brings the database and all 13 Edge Functions up to date and republishes the web link, once the SUPABASE_ACCESS_TOKEN secret is added | Done |
| Stage 42: Privacy and terms in plain words: in-app screens with the short version as tiles, tap-open details, a reading bar and an all-caught-up check, an agreement line on setup and sign-in, and matching public pages on the web link for the stores | Done |
| Stage 43: Plant garden and fiber: every different plant this week grows a flower in a 30-plot garden (Sprouting, Budding, Full bloom), fiber gets its own pill and target next to protein, +new plant chips, easy adds to the shopping list, and photo scans and Talk to log now return plants and fiber | Done |
| Stage 44: Food and feel: a three-tap feel check on Home (energy, mood, tummy), a Food and feel lab with 7-day experiments as filling test tubes and a revealed verdict, patterns from your own checks, past results, a Health tab entry, and Ask Coach knows the experiment running | Done |
| Stage 45: Numbers off and a gentle safety net: log with no calories or grams (Home fills with meals and plants), hunger and fullness bubbles after each meal, a quiet card after a few light days in a row that hides calories and points to support, a Find support page, and Coach stops talking numbers | Done |
| Stage 46: GLP-1 companion: an opt-in mode with a daily quartered shield to fill (protein, water, fiber, three meals) that pops gold when it's up, shot-day notes, a tummy check with food tips, small-plate high-protein dishes into Chef mode, strength this week, and a Coach that never gives dose advice. Kept on the phone, never sent | Done |
| Stage 47: Cycle-aware mode: an opt-in phase ring on Home whose dot sweeps to today, foods and moves for each phase, a tap-in calendar that learns your cycle length, the next two weeks of phases, a symptom check with food tips and patterns, phase dishes into Chef mode, and a Coach that knows the phase but never gives fertility advice. Paused while pregnant or breastfeeding. Kept on the phone, never sent | Done |
| Stage 48: Recovery days and the muscle streak: after a short or rough night or a hard workout, Home says hunger is normal today and fills a three-cell recharge battery (a protein-packed meal, fiber, half your water) that pops gold when full, with two steady-energy dishes into Chef mode. A muscle streak counts weeks with two days of lifting plus protein, with a week strip, a barbell that does reps on a muscle day, an invite for 40 and up or GLP-1, eight weeks on Progress, and a Coach that never says to fight hunger. Kept on the phone, never sent | Done |
| Stage 49: Protein per dollar: what 20g of protein costs on Meal ideas (a price sticker, and a Best value ribbon on the deal's cheapest), Cook this and Cart Run (with a Smart buy stamp), worked out on the phone from typical US store prices. A cheap protein shelf ranks every protein food for how you eat with medals, value bars, a best buy and what $5 buys; tap a food for a tip, to set your own price (every price in the app follows) and to add it to your list, or add the top 3 at once. Coach answers cheap-protein questions. Kept on the phone, never sent | Done |
| Stage 50: Net AI Plus, the subscription that gets cheaper every month you stay: $9.99 for month 1, a dollar less each month, down to $4.99 from month 6 for as long as you stay. A 7-day free trial, a price staircase with a "You" token that walks down it, a price that ticks down as it goes, confetti on joining, a "Price drop unlocked" card on Home with a shine sweeping across it, one-tap claims that start at the next renewal, and paid months that never reset. Plus keeps 40 AI uses a day; once it's live the free plan gets 5, with a link to Plus at the limit. Through RevenueCat, the App Store and Google Play; a preview until the stores are set up (see STAGE50.md) | Done |
| Stage 51: A report for your dietitian or doctor: one tap makes a clean PDF of the last 2 or 4 weeks (protein and fiber against their targets with charts, plants, meal times, sleep, how you felt with patterns, fullness, moves, top foods, GLP-1 and a day-by-day table). The report floats as a sheet of paper that changes as you pick who it's for, the dates and the parts as chips; add your name and questions for the visit; it prints out of a glowing slot, gets a Ready stamp with confetti, and the share sheet opens. Pick the visit day for a reminder the evening before. Numbers off keeps grams only in the file. Made on the phone, never uploaded (see STAGE51.md) | Done |
| Stage 52: Siri shortcuts and Apple Watch: ask Siri how your protein is or what to eat next and hear it without opening the app, log a usual or a glass of water by voice, and open Talk to log, the check-in or your report. A watch app shows the ring, streak and next stop, logs usuals and water with a floating +g bubble even with the phone away, and puts the ring on the watch face. Press and hold the app icon for your top usual, logging, Talk to log and water. A Settings page draws the watch live and lets you hear what Siri would say. Numbers off holds everywhere (see STAGE52.md) | Done |
| Stage 53: More of the world's food and a Spanish version: pick Español in Settings (or let it follow the phone) and every screen, date and time, Coach and the other AI features, Talk to log, Chef mode read-aloud, reminders, the widget, the report and Siri switch over in place, in neutral Latin American and US Spanish with the same no-guilt rules as English. Coach understands Spanish hard moments and memory too. Part 2: the built-in recipes, craving flips, eating-out picks, plants and workout ideas in Spanish, and the garden, shopping list, prices and workouts you describe understand Spanish words. Part 3: food search in Spanish with about 100 world dishes, a "kitchens you love" pick in setup and Settings that puts those recipes, cravings and places first, and new recipes, cravings (ramen, curry, empanadas and more) and places to eat (Korean, Pho, Caribbean, Latin) from around the world (see STAGE53.md) | Parts 1, 2 and 3 done |
| Stage 54: The first week: everything that helps is open from day 1, and "Your first week" on Today is a seven-day tour that points at one thing a day (Dinner is handled, Ask Coach, Craving Flip, Why do I feel like this?). Only the games come later, as gifts that pop open with confetti: Today's gift on day 4, trophies and Week Wrapped on day 7. Someone who can't wait opens them early, someone who knows their way around hides the tour, and the day's first meal reminder says what's worth a try. A new account's health score waits for three days with a meal. Anyone who set up before keeps everything (see STAGE54.md) | Done |
| Stage 55: Welcome back: after 3 days away the flame relights in a full-screen welcome (sparks off a cold ember, then it catches with a gold halo and confetti) that shows the level, best streak and badges are still theirs; a comeback run card leads Home (a meal on 3 days within a week is worth +50 XP and the new Bounce back badge); if someone stays away, two come-back notes (9 and 20 days after the last open, then nothing) with a Welcome-back notes switch in Settings (see STAGE55.md) | Done |
| Stage 56: Streak freezes you earn: ice crystals next to the flame (start with 1, every 5 days in a row earns another, hold up to 3), a quiet day uses one, a "Freeze earned!" toast, a full-screen moment when a freeze saved the streak (frost closes around the flame, then shatters), and a freezes sheet from the streak tile (see STAGE56.md) | Done |
| Stage 57: Invite friends, give a month get a month: a golden ticket with your code to share, a friend's month of Plus that tears open, a month for you once they log on 3 days (up to 6), friends' day dots, months that wait to start, a code from a link kept through setup, Plus and Settings entries (see STAGE57.md) | Part 1 done; Part 2 (Home card, friend toast) on hold for launch |
| Premium look: Part 1, the design foundation; Part 2, a calm Home; white marble and gold; Part 3, your own meal photos in place of AI pictures, kept only on your phone and shown with a restaurant finish: your own food on fine white ceramic; Part 4, a polish pass on every screen (see DESIGN.md, PREMIUM3.md and PREMIUM4.md) | Done |
| Made with women in mind: Part 1, features that help women: a ten-second feel-good check-in on Today (sleep, energy, mood, stress, tummy, cravings) that answers with foods for today, a week of iron, calcium and fiber, and pages of help for pregnancy and a new baby, perimenopause, feeling tired, and stress and sleep; men keep the app they had unless they turn it on. Part 2, kindness: one kind thing a day, a flower to breathe with, one good thing to keep for a hard day, and a bouquet that grows with them. Part 3, a softer look: blush marble, rounder cards and gold-line flowers for everyone's first screens and for women after setup; men get the white marble, and anyone can switch in Settings. Part 4, words and tone: a warm voice (small wins, points, a calm coach) that everyone starts with and women keep; men get the sporty one, and anyone can switch. Part 5, the first screen and the store page: "Eat for how you want to feel", a check-in you can try before you sign up, and new store words and pictures. Part 6, the hidden help brought forward: her cycle and what she chose sit at the top of the Health tab, Today asks once what she'd like help with, and Coach opens the page that fits. Part 7, the Health score counts rest, iron, calcium and fiber as well as protein. Part 8, her cycle and her day together: one check-in that knows where she is in the month, foods for today that follow it, a get-ready list, and a quiet note before a period. Part 9, perimenopause: hot flashes, night sweats, achy joints and a foggy head in the daily check-in or with one tap, two weeks in one picture, an honest answer on whether caffeine, alcohol or spicy food goes with hers, and cool dishes on a hot day. Part 10, pregnancy and a new baby: help that follows each stage, food that makes room for it, "Is it safe to eat?" for 70 kinds of food, and suggestions that leave out what isn't safe while pregnant. Part 11, a page for the doctor's visit: her last periods, how she has felt, what she takes and her questions, made on the phone to hand over or share. Part 12, "Why do I feel like this?": one tap on a rough day shows what may be behind it, with her own days next to it, and one small thing to try. Part 13, "Dinner is handled": one tap picks tonight's dinner for everyone at the table, with the amounts for grown-ups and kids, a plate for a picky one, the shopping list, and "Something else" when it isn't right. Part 14, "What should I eat?": one gold button on Today for the meal now, tonight's dinner, the week and eating out. Part 17, "Test this for 7 days": from a guess on "Why do I feel like this?", one small change for a week, and her own check-ins say if it helped. Part 18, Progress: opens with one sentence about the last seven days and one next step, before any chart. Part 19, "Moves for you": a workout made for each stage of a pregnancy, the first year with a baby, and perimenopause and after, with a moving gold drawing of how to do each move. Part 20, "Meals for you": four plates a day for the same stages, that bring what each one asks more of and leave out what she can't face right now. Part 21, "Your gentle week": seven days that put those moves and plates together, with strong days, softer ones and real rest, and one tidy shopping list for the next three (see WOMEN.md) | Done |
| A photo scan that remembers: Smaller and Bigger in one tap on the scan's answer, how much of it you had, Edit for the name and the numbers, and the next photo of the same meal comes up the way you fixed it, with one tap back to today's scan; kept only on the phone, listed under What I've learned (see SCAN.md) | Done |
| Rewards: quests, the weekly challenge and the season's stickers became one card, Today's gift: one small thing a day opens a gift with a food card inside (27 to find, each with a true fact, only foods the person eats). Levels, badges and season trophies moved to one Rewards page, with everything already earned still there (see REWARDS.md) | Done |
| Menu Scan: photograph a restaurant menu, one to three pages, and three dishes that suit today turn over one at a time, picked by the app from the protein and energy the day still has room for. The whole menu is under them, searchable, and any dish logs as half, whole or another amount (see MENU.md) | Done, needs the server step in LAUNCH.md |
| The everyday moments: the things opened most each got a small moment of their own, from the flower of the day to the photo scan, Progress and the shopping list. Last, Craving Flip became one card that turns over, with Surprise me and a coin for each flip, and Chef mode got a bowl that fills, a moving picture for every step, timers that keep going on other steps (in Spanish too) and a dish that comes out under a lid (see DESIGN.md) | Done |

## Web preview

The app runs in a phone's browser at **https://plefwr-commits.github.io/Net-AI/**
(GitHub Pages, from the `gh-pages` branch), against the live Supabase project. As a
website it has no reminders or vibration; everything else works, and the AI features
work once `ANTHROPIC_API_KEY` is set in Supabase (Craving Flip's built-in flips and
described workouts need no AI). Meal photos are kept in that
browser's own storage, the way the phone app keeps them on the phone.

To update it, build with the project's public Supabase URL and publishable key, then
replace the `gh-pages` branch's files with `dist-pages/`:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co EXPO_PUBLIC_SUPABASE_ANON_KEY=<publishable key> npm run web:pages
```

`web:pages` sets `experiments.baseUrl` to `/Net-AI` (web only), copies `index.html` to
`404.html` so links to any screen open, and adds `.nojekyll` so Pages serves `_expo/`.

**The website's home page** shows people who have never heard of Net AI what it does, with a
button that opens the app: https://plefwr-commits.github.io/Net-AI/about/ in English and
https://plefwr-commits.github.io/Net-AI/about/es/ in Spanish. The app itself stays at the
web link. It's a plain page with no scripts and no trackers, made by `scripts/site`: the
words are in `words.ts`, the layout in `page.ts` (colors, flowers and food drawings come
from the app). After the app changes, `npm run store:pictures` and then
`npm run site:pictures` take its screens again.

## Layout

```
src/
  theme/tokens.ts        every color, opacity, size, spacing value and duration
  copy/en-US.ts          every string the app shows
  photos/                meal photos, kept only on the phone (or in the browser)
supabase/
  migrations/            tables, row-level security, triggers and SQL functions
  functions/
    _shared/core/        pure TypeScript rules shared by the app, the Edge Functions and the tests
    _shared/claude.ts    the only Claude call: structured JSON, validate, retry once, then fall back
    _shared/aiGate.ts    reserve an AI action, release it if the call fails
    _shared/prompts.ts   prompts for photo scan, What fits next, Swap It and recipes
scripts/latency.ts       measures real Claude latency on the configured models
tests/                   core, edge, db (real migrations in PGlite) and guards (copy, tokens, sync)
```

The app imports the shared rules through the `@core/*` alias. Files in `_shared/core` use explicit
`.ts` imports and no dependencies, so Metro, Deno and Jest load the same files.

## Commands

```bash
npm install
```

```bash
npm run check
```

That runs the linter, the TypeScript check, the Deno check of the Edge Function code, and every
test. To run parts of it:

```bash
npm run lint
```

```bash
npm test
```

```bash
npm run typecheck
```

```bash
npm run typecheck:functions
```

### Measuring Claude latency

Uses your own API key and spends real credit. Pass a JPEG of at most 1024 px for the photo scan, and one of at most 1568 px for Menu Scan.

```bash
ANTHROPIC_API_KEY=your-key npm run latency -- --photo ./meal.jpg --menu ./menu.jpg --runs 5
```

It reports p50, p90 and max for each call, against the targets (What fits next 4 s, swap 5 s,
recipe 5 s, a page of a menu 8 s). Override the models with `CLAUDE_MODEL_VISION` and `CLAUDE_MODEL_TEXT`.

## Models

| Variable | Used for | Default |
| --- | --- | --- |
| `CLAUDE_MODEL_VISION` | Photo scan | `claude-sonnet-5-5` |
| `CLAUDE_MODEL_TEXT` | What fits next, Swap It, recipes | `claude-haiku-5-5` |

Both are Supabase secrets, with the API key, and never reach the phone.

## App icon and splash

The icon is Home's two rings (gold outside, rose inside) on blush marble. The
art lives in `assets/source/*.svg`; the PNGs in `assets/` are rendered from it at 1024 px
(`icon.png` full bleed for iOS, the Android foreground and monochrome layers inside the
adaptive-icon safe zone, `splash-icon.png` on a transparent background, `favicon.png` at
48 px). After a change to an SVG, run `node scripts/make-icons.mjs` (it needs Playwright,
like the store pictures), then `npm run store:pictures` for the Google Play banner.

## Supabase settings sign-in needs

These are set in the Supabase dashboard, not in code:

- **Authentication, Sign In / Providers:** turn on anonymous sign-ins (guests), Email (the
  magic link), Google (its web client ID and secret) and Apple (add the app's iOS bundle ID
  as a client ID, for native Sign in with Apple).
- **Authentication, Sign In / Providers, User Signups:** turn on manual linking. A guest
  signs up by linking Apple, Google or an email to their own user, so nothing they logged
  moves.
- **Authentication, URL Configuration:** add `netai://auth/callback` to the redirect URLs.
  Google and the email link come back to the app there.
- **Edge Functions:** deploy `delete-account` and `claim-guest` with the others. The Ship
  workflow deploys all of them on every push to `stage-1` (see STAGE41.md).

The iOS bundle ID (and Android package) is `app.netai.nutrition`. Add it as a client ID for
Apple sign-in.
