# Launch: from code to real people

The app is built. What's left is mostly accounts, keys and store forms that only you can
do, in this order. Each step says how long it takes, what it costs, and what it unlocks.
Steps 1 to 3 cost nothing and can be done today.

New features are on hold until real people are using the app and the numbers in
[Measure](#7-measure-every-week) say what to build next.

## Already done in the code

- **iPhone build settings for the store.** The privacy manifest Apple requires (the
  "required reason" APIs the app's libraries use, no tracking) and the export compliance
  answer (standard encryption only), so uploads don't stop to ask.
- **The Apple Watch app waits for your Team ID.** Until `APPLE_TEAM_ID` is set (step 4),
  iPhone builds leave the watch out instead of failing. Everything else is in.
- **Over-the-air updates are installed** (`expo-updates`), with `preview` and
  `production` channels in `eas.json`. Once step 4 sets it up, fixes to the app's code
  reach phones in minutes, without waiting for App Store review.
- **A photo scan accuracy test** (`npm run bench:scan`, see
  [Prove the scan](#6-prove-the-scan-is-the-best)).
- **Launch metrics** in `supabase/queries/launch_metrics.sql` (see [Measure](#7-measure-every-week)).
- **Store listing words** in both languages in [STORE.md](STORE.md).

## 1. Bring the server up to date (10 minutes, free)

Until this is done, the server is missing the database changes and Edge Functions from
recent stages. The app works around what it can (plants and fiber stay on
the phone, Eating out and Just say it use their built-in guides), but Menu Scan, Recipe from a link,
invites and Plus can't work until it's done.

1. [Supabase access tokens](https://supabase.com/dashboard/account/tokens),
   **Generate new token**. Name it `GitHub Ship`, resource access **Project** (your
   organization, then Net AI), and under **Permissions** set **Database** and **Edge
   Functions** to read and write. **Review access**, **Create token**, copy it: it's
   shown once. Its expiry is the last day the server updates itself, so pick a date a
   few months out and make a new one then.
2. GitHub repository, **Settings**, **Secrets and variables**, **Actions**, **New
   repository secret**: name `SUPABASE_ACCESS_TOKEN`, value the token. Paste it only
   there, never in a chat.
3. **Actions** tab, **Ship**, **Run workflow** on `stage-1` (or just wait for the next
   push, which does the same). The **Server** job should
   say it brought the database and all the Edge Functions up to date.

Details: [STAGE41.md](STAGE41.md).

## 2. Check the server's keys and set a spending cap (10 minutes, free)

Supabase, **Edge Functions**, **Secrets**. These must be there:

| Secret | What it's for | Needed for launch |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Photo scans, Coach and every AI feature | Yes |
| `REVENUECAT_WEBHOOK_SECRET`, `REVENUECAT_SECRET_KEY` | Plus | At step 5 |
| `PLUS_LIVE` | Starts the free plan's 5 AI uses a day | Only after Plus is live in both stores |

If `OPENAI_API_KEY` is there, delete it: nothing uses it any more (dishes show the
person's own photos, never drawn ones). Under **Edge Functions**, delete `food-image` too.

Then in the Claude Console (platform.claude.com), **Limits**: set a monthly spend
limit you're comfortable with, so a bug or abuse can't run up a big bill. The app
already caps each account at 40 AI uses a day, and a guest at 3 in all.

## 3. Pick the support email (2 minutes, free)

Stores require a way to reach you. Make an address just for the app (for example a
new Gmail or an alias like support@yourdomain), not your personal one. Add it to
`eas.json` under `build.base.env` as `"EXPO_PUBLIC_CONTACT_EMAIL": "..."`, or tell
Claude and it will add it. It shows on the Find support and privacy pages.

## 4. Get the app on your own phone (about an hour, $99 a year for Apple)

1. **Accounts:** the Apple Developer Program ($99 a year, developer.apple.com, can take
   a day or two to approve), a free Expo account (expo.dev), and later Google Play
   Console ($25 once).
2. **Your Apple Team ID:** developer.apple.com, **Account**, **Membership details**,
   the 10-character Team ID. Add it to `eas.json` under `build.base.env` as
   `"APPLE_TEAM_ID": "..."` (it isn't a secret). That turns the watch app back on.
3. **Link the project to Expo**, on your computer in the project folder:

   ```bash
   npx eas-cli@latest login
   ```

   ```bash
   npx eas-cli@latest init
   ```

   The app's settings live in `app.config.ts`, which `init` can't edit, so it prints a
   project ID. Add it to `app.config.ts` as `extra: { eas: { projectId: '...' } }`, or
   send it to Claude and it will add it.
4. **Turn on over-the-air updates** (writes the update URL and version rule):

   ```bash
   npx eas-cli@latest update:configure
   ```

   Again it may print what to add to `app.config.ts`; Claude can add it.
5. **A development build on your iPhone:**

   ```bash
   npx eas-cli@latest device:create
   ```

   ```bash
   npx eas-cli@latest build --profile development --platform ios
   ```

   Open the link it gives on your phone to install. EAS can make the signing
   certificates for you; say yes when it asks.
6. **Try what only a real phone can do:** a photo scan, Talk to log, the home screen
   widget, Siri ("Hey Siri, how is my protein in Net AI"), Apple Health steps and sleep,
   meal reminders, Chef mode timers on the Lock Screen, and the watch.

## 5. TestFlight and your first testers (a day or two, mostly waiting)

1. **App Store Connect**, **Apps**, **+**, **New App**: iOS, name from
   [STORE.md](STORE.md), bundle ID `app.netai.nutrition`, SKU `netai`.
2. Build and upload:

   ```bash
   npx eas-cli@latest build --profile production --platform ios --auto-submit
   ```

3. **TestFlight** tab: add yourself as an internal tester first. Then make an external
   group, fill in **Test Information** (what to test: "Log your meals for a week,
   mostly with photo scans"), and submit for Beta App Review (usually a day).
4. Invite 20 to 50 people who actually want to eat more protein or track food: friends,
   a gym, a GLP-1 community, a Spanish-speaking group. A public TestFlight link works.
5. Android: Google Play Console, create the app, then upload to **Internal testing**:

   ```bash
   npx eas-cli@latest build --profile production --platform android
   ```

   Google Play asks for a **Health apps** declaration and a **Data safety** form
   because of Health Connect. Use the answers in [Privacy answers](#privacy-answers-for-the-stores).

   "Continue with Google" and Sign in with Apple only show once Supabase has them switched on
   (Authentication, Sign In / Providers), so nothing needs changing in the app.
   The Google button shows a one-color G. If Google's sign-in review asks for
   its four-color logo, that one icon is in `src/screens/signin/SignInScreen.tsx`.

## 6. Prove the scan is the best

The photo scan is the first thing people judge. Measure it before telling anyone it's
better than Cal AI.

**Easiest, on GitHub:** add your Claude API key as a repository secret named
`ANTHROPIC_API_KEY` (GitHub, **Settings**, **Secrets and variables**, **Actions**, **New
repository secret**; paste it only there). Then **Actions**, **Scan accuracy**, **Run
workflow**, choose the `stage-1` branch, **Run workflow**. When it finishes, the report is
on the run's page.

It sends the same 60 weighed meals through the model the app uses today and two newer
ones, and stops itself at $4 of Claude credit. For each it shows how far off calories and
protein are, how long a scan takes, what 1,000 scans cost, and how many answers were too
long or too slow for the app's current limits. Then it says whether each newer model is
clearly better, clearly worse, or too close to call.

**When to switch (decided before the first run):** only if a newer model is clearly better
on calories or protein, not clearly worse on the other, and a typical scan stays under 4
seconds. "No clear difference" means keep today's model unless the newer one costs the
same and is faster. To switch, set `CLAUDE_MODEL_VISION` in Supabase; if many answers were
past the app's limits, raise `photo_scan` in `AI_CALL_LIMITS` first. Some models need
Anthropic to keep requests for 30 days: check that before switching.

**Or on your own computer**, in the project folder:

```bash
npm run bench:scan -- prepare --count 60
```

```bash
ANTHROPIC_API_KEY=... npm run bench:scan -- run
```

That scans 60 real meals whose every ingredient was weighed (Google's Nutrition5k, about
$1 of API use) with the exact prompt, model and checks the app uses, and reports how
far off calories and protein are, how often it's within 10% and 20%, and how fast it is.

To compare the models on your own computer, use `models` in place of `run`.

**What it can't tell you:** the plates are from one cafeteria, photographed from above.
Phone photos of home cooking, dark restaurants and Spanish-speaking kitchens are harder.

**Head to head with Cal AI:** send `.bench/scan/photos` to your phone, scan each photo
in Cal AI from your photo library, and type its numbers into `.bench/scan/compare.csv`.
`npm run bench:scan -- report` then puts both apps side by side on the same meals. If
Net AI wins, that's your marketing line, with numbers. If it doesn't, that's the first
thing to fix (prompt, model, or asking for a portion hint).

## 7. Measure every week

Open `supabase/queries/launch_metrics.sql`, paste a block into Supabase's **SQL
Editor** and run it:

| Block | Tells you | Good sign |
| --- | --- | --- |
| `testers_last_21_days` | One row for each tester: days they opened it, meals, photos | They're still opening it on day 5 |
| `retention_by_week` | Who logs again on day 1, day 7, week 2 and day 30 | Day 1 above 40%, day 7 above 20% |
| `funnel_last_30_days` | Setup, first meal, first scan, 3 days, Plus seen, Plus started, paid | The biggest drop is the next fix |
| `logging_methods_last_14_days` | Photo, search, barcode and the rest | Photo on top |
| `feature_use_last_14_days` | What people actually touch | The bottom of this list is what to hide |
| `menu_scan_speed` | How long Menu Scan takes, and how often it can't read one | 8 seconds or less for one page |
| `plus_now` | Trials, paying, renewing, friends' months | Trial to paid above 30% |
| `daily_loggers_last_30_days` | The trend line | Going up |

Decide the next build from these, not from a feature list.

## 8. Money: Plus in the stores (half a day)

Everything for Plus is built. Set up the six subscriptions in App Store Connect and
Google Play, RevenueCat, and the webhook exactly as in [STAGE50.md](STAGE50.md), steps
1 to 4. Then add the three public RevenueCat keys to `eas.json` under `build.base.env`
(`EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`, and
`EXPO_PUBLIC_REVENUECAT_TEST_KEY` while testing; public keys are safe there). Turn on
`PLUS_LIVE` only after the version with Plus is out in both stores.

## 9. Store listing and review

1. Words: [STORE.md](STORE.md) has the name, subtitle, keywords and description in
   English and Spanish.
2. Pictures: ready in `store/pictures`, in English and Spanish, for both stores.
   [STORE.md](STORE.md) says which folder goes where. After a change to the app, run
   `npm run store:pictures` to make them again.
3. **App Privacy** in App Store Connect: see [Privacy answers](#privacy-answers-for-the-stores).
4. **Age rating:** answer the questionnaire honestly (no mature content). The app itself
   stops anyone under 18 at setup; say so in the review notes.
5. **Before you submit:** check the crisis and support lines on the Find support page
   are right for the US, including Spanish on 988 (call and press 2, or text AYUDA),
   by checking 988lifeline.org. (Checked against 988lifeline.org and fcc.gov through a
   search on December 25, 2026; look once more yourself.) Check the mothers' line on the
   Pregnancy and new baby page too: 1-833-TLC-MAMA (1-833-852-6262), at
   mchb.hrsa.gov/national-maternal-mental-health-hotline.
   Ask an OB, a midwife or a registered dietitian to read the Pregnancy and new baby page
   and the answers in "Is it safe to eat?" (src/copy/safeFoodCopy.ts, and es/ for Spanish).
   Ask a doctor or midwife to read the questions on the page for a doctor's visit too
   (src/copy/visitCopy.ts, `ask`), and the clues and the "when to call" lines on "Why do I feel
   like this?" (src/copy/whyCopy.ts), with the small changes in "Test this for 7 days"
   (src/copy/weekTestCopy.ts, `changes`).
   Ask a pediatric dietitian or a pediatrician to read the kids' plates on "Dinner is handled"
   (src/copy/dinnerCopy.ts, `plates`, `cuts` and `coachPicky`), above all what to cut for ages 1 to 3.
   Ask a doctor or midwife and a pelvic floor therapist to read "Moves for you": the words and warning
   signs (src/copy/moveCopy.ts) and which moves each stage leaves out
   (supabase/functions/_shared/core/stageMoves.ts, `STAGE_RULE`). Ask them to watch the drawing of each
   move too (src/art/moveArt.ts): the pose, how deep it goes and what the hands hold.
   Ask a dietitian or a midwife to read "Meals for you": what each stage leans on and the amounts
   (supabase/functions/_shared/core/stageMeals.ts, `stageNutrients` and `stageAmounts`), the dishes
   (core/stageDishes.ts) and the reasons under the bars (src/copy/mealCopy.ts, `because`).
   Show the same people "Your gentle week": how many strong days and rest days each stage gets
   (core/stageMoves.ts, `moveOn`) and its words (src/copy/gentleWeekCopy.ts).
   They follow US advice, but a professional should check them before anyone relies on them.
   The one-line facts on the food cards (src/copy/rewardsCopy.ts, sources in REWARDS.md) are worth the
   same read.
6. **Review notes:** a demo account isn't needed (the app works as a guest). Mention
   that AI estimates are not medical advice, that the GLP-1 and cycle modes never give
   dose or fertility advice and keep their data on the phone, and how Plus's price steps
   work (STAGE50.md has a ready paragraph).

## Privacy answers for the stores

From what the code sends (the Privacy page in the app says the same). Nothing is used
for tracking, and nothing is sold.

| Apple category | Collected? | Linked to the person | Why |
| --- | --- | --- | --- |
| Contact info: email address | Yes, when signing in with email, Apple or Google | Yes | Sign-in |
| Health and fitness | Yes: meals, weight, height, workouts | Yes | App functionality |
| User content: photos | No. A scan is read by the AI in real time and never stored on the server; the copy a person keeps stays on their phone | | |
| User content: other | Yes: recipes saved to the cookbook. Coach questions are answered, not kept | Yes | App functionality |
| Purchases | Yes, through RevenueCat | Yes | App functionality |
| Identifiers: user ID | Yes | Yes | App functionality |
| Usage data: product interaction | Yes (feature events) | Yes | Analytics |
| Diagnostics | No | | |
| Location, contacts, browsing, search history | No | | |

Kept only on the phone and never collected: Apple Health and Health Connect steps and
sleep, Coach chats and memory, feel checks, the GLP-1 companion, cycle-aware mode,
recovery days and protein prices.
