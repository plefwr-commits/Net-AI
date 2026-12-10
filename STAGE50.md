# Net AI: Stage 50, Net AI Plus

Every earlier rule still applies (SPEC.md through STAGE49.md).

Net AI Plus is a subscription that **gets cheaper every month you stay**:

| Month | 1 | 2 | 3 | 4 | 5 | 6 and on |
| --- | --- | --- | --- | --- | --- | --- |
| US price | $9.99 | $8.99 | $7.99 | $6.99 | $5.99 | $4.99 |

- Month 1 starts with a **7-day free trial** for first-time subscribers.
- Every paid month unlocks the next step down. People **claim** each drop with one tap,
  and it starts at their next renewal. Someone who forgets for a while claims the best
  price they earned in one go.
- **Paid months never reset.** Someone who leaves after 3 months and comes back later
  starts at month 4's price. Trial days are never a paid month.
- Plus gives **40 AI uses a day** (photo scans, Ask Coach, meal ideas, swaps, menus,
  recipe links, workouts, Talk to log). Logging, streaks, search, barcode, Progress and
  crews stay free for everyone.

Nothing about Plus ever shows calories or weight, rewards eating less, or uses the words
left, remaining, budget or goal.

## Why a ladder of six plans

The App Store and Google Play can't lower one person's price by themselves. So Plus is
six monthly plans with the same features, one per price step, in one subscription:

- **Product ids**: `net_ai_plus_step_1` to `net_ai_plus_step_6` (same ids on both stores).
- **RevenueCat**: entitlement `plus` on all six; offering `ladder` with packages `step_1`
  to `step_6`.
- Claiming a drop buys the next cheaper plan. On the App Store, moving down a level in
  the subscription group starts at the next renewal by itself. On Google Play the app
  asks for the change at the next renewal (deferred replacement).

The server counts paid months from RevenueCat's events, so the step someone has earned
is `min(months paid + 1, 6)`.

## In the app

- **The Plus screen** (`/plus`, slides up from the bottom):
  - A blue-to-aqua hero with the PLUS pill and the big price.
  - **The staircase**: six bars from tall orange ($9.99) down to short aqua ($4.99) that
    spring up one after another, with a "You" token on your step and a lock on the
    lowest. Tap a month to see its price ("Month 3 is $7.99, $2.00 less than month 1").
  - **Watch it drop**: the token walks down a step every 0.65 seconds with a tick each
    step, the big price rolling down with it, and a level-up sound at the bottom.
  - Free next to Plus as two bars (5 a day against 40 a day), and what Plus gives.
  - One amber button: "Start my 7-day free trial", "Start Plus for $9.99 a month", or for
    someone coming back "Come back for $6.99 a month". The store's terms sit right under
    it. Restore purchases, Terms and Privacy links below.
  - Starting Plus: confetti, the PLUS pill and "You're on Plus!", with when the trial
    ends.
  - **On Plus**: "Month 4", "Renews Jan 30 at $6.99", the staircase with your step and
    the next one marked, and three tiles: **saved so far**, months paid and months to
    your lowest price.
  - **Price drop unlocked**: a gold-to-lime panel with the old price struck through and
    the new one big, and the amber button "Claim $5.99 a month". Claiming shows confetti
    and "Claimed! From Jan 30 you pay $5.99 a month."
  - After a cancel: "Plus ends Jan 30" and "Your paid months are saved. Come back any time
    at $5.99 a month."
  - Guests can buy Plus (Apple doesn't allow making an account a must), with a hint to
    make an account so Plus follows them to a new phone.
- **Home**: when a drop is waiting, a "Price drop unlocked" card leads the feed (second
  card), $8.99 struck through, $7.99 glowing, with a shine sweeping across it. Tap it to
  claim on the Plus screen; "Later" hides it until tomorrow.
- **Settings**: a Net AI Plus row at the top ("Your price drops every month you stay",
  "Month 3, $7.99 a month", or "Price drop unlocked: claim $6.99").
- **End of setup**: "Start logging" goes by the Plus offer first (the free trial), once
  Plus can be bought on the phone. "Continue free" goes on to Home.
- **At the free plan's AI limit**: "That's today's 5 free AI uses. Search and barcode
  still work, and they're back tomorrow." with a link "Get 40 a day with Plus", on photo
  scan, What fits next, Swap It, Meal ideas, Workout ideas, Ask Coach, Talk to log,
  Eating out and Recipe from a link.
- **Delete account**: someone on Plus is told first that deleting the account doesn't
  cancel Plus, and where to cancel it.
- **Reduce Motion**: the staircase and the bars appear at once, "Watch it drop" jumps to
  the lowest step, and the Home card has no shine.

### Before the stores are set up

With no RevenueCat key in the build (and always on the web link), Plus is a **preview**:
the same screen and staircase, "Plus is almost here", and the button plays the price
drop instead of buying. Nothing else changes: the AI limits stay at 40 a day for
everyone signed in until `PLUS_LIVE` is turned on (below).

## AI limits

| | Before `PLUS_LIVE` | After `PLUS_LIVE=true` |
| --- | --- | --- |
| Signed in, free | 40 a day | **5 a day** |
| On Plus (guests too) | 40 a day | 40 a day |
| Guest, free | 3 in all | 3 in all |

A plan that can't be read never takes AI away: it counts as the old 40 a day. The free
plan's 5 count in the same daily row as before (`ai_usage`), so nothing changes in the
database for it.

## On the server

- **`plus_subscriptions`**: one row per person: on Plus or not, the step billed, a claimed
  step (starts at the next renewal), months paid in all and at each step (for "saved so
  far"), trial, renewing, when it ends, the store, and a version number. People can read
  only their own row and can't write it. It goes when the account does.
- **`plus_events`**: every RevenueCat event id once, so a retry never counts a month
  twice. Only the event id and type, nothing about the person, and only the server can
  read it.
- **`plus-webhook`** (Edge Function, deployed without Supabase's sign-in check since
  RevenueCat calls it, not the app): checks RevenueCat's Authorization value against
  `REVENUECAT_WEBHOOK_SECRET`, then applies each event:
  - Purchase or renewal: on Plus at the product's step; a paid month (not a trial) adds
    one to the count.
  - Product change: the claimed step.
  - Cancellation, uncancellation, pause, billing issue, expiration, and a transfer to
    another account (the new account gets the status and whichever paid more months).
  - An older event never overwrites a newer status. Two events at once can't overwrite
    each other: each save checks the version and reads again if it lost.
  - A save that fails lets RevenueCat's retry through.
  - Test Store purchases only count when `PLUS_ACCEPT_TEST_STORE=true`.
- **A guest signing in** brings their Plus along (`claim_guest`): the account keeps a live
  subscription and whichever paid more months.
- **Delete account** also asks RevenueCat to forget the person's purchases (when
  `REVENUECAT_SECRET_KEY` is set). It can't cancel Plus: only the person can.

### Events

`plus_viewed {from}`, `plus_declined {from}`, `plus_started {step, trial, from}`,
`plus_price_claimed {step}`, `plus_restored {found}`, and from the webhook `plus_paid
{month, step}`, `plus_cancelled {months}`, `plus_expired {months}`. Never a price paid or
anything about the store account.

## Setting it up

Plus works end to end in tests, but selling it needs accounts only you can make. Do these
in order. Nothing here goes in the chat or in the code: keys go in the dashboards named.

### 1. App Store Connect

1. **Agreements, Tax, and Banking**: sign the Paid Apps agreement and fill in tax and
   bank details. Nothing can be sold before this.
2. **Your app, Monetization, Subscriptions**: create a subscription group named
   **Net AI Plus**.
3. In that group, create **six auto-renewable subscriptions**, each **1 month**:

   | Reference name | Product ID | Level | US price |
   | --- | --- | --- | --- |
   | Plus month 1 | `net_ai_plus_step_1` | 1 (top) | $9.99 |
   | Plus month 2 | `net_ai_plus_step_2` | 2 | $8.99 |
   | Plus month 3 | `net_ai_plus_step_3` | 3 | $7.99 |
   | Plus month 4 | `net_ai_plus_step_4` | 4 | $6.99 |
   | Plus month 5 | `net_ai_plus_step_5` | 5 | $5.99 |
   | Plus month 6 and on | `net_ai_plus_step_6` | 6 (bottom) | $4.99 |

   **The levels matter.** Month 1 must be the top level and month 6 the bottom, so
   moving to a cheaper month is a downgrade, which Apple starts at the next renewal.
   Drag them into this order in the group.
4. For each, set the display name (for example "Net AI Plus, month 6 and on"), a
   description ("40 AI uses a day. Your price drops every month you stay."), a review
   screenshot of the Plus screen, and let Apple set the other countries' prices from the
   US price.
5. On **Plus month 1 only**, add an **introductory offer**: Free, 1 week, for new
   subscribers.
6. **Review notes** for the group: "Net AI Plus is one subscription whose price drops the
   longer someone stays. Each level is the same Plus at that month's price. The app moves
   people down a level each month they stay, when they tap to claim it."
7. **Users and Access, Integrations, In-App Purchase**: generate an in-app purchase key
   and download it once (RevenueCat needs it).
8. Add your Terms URL (the web link's `/terms/` page) to the app description, or set it
   as the custom license agreement, as Apple asks for subscriptions.

### 2. Google Play Console

Google needs an app build with billing in it uploaded first (an internal testing release
of a development or preview build is enough).

1. **Setup, Payments profile**: set up a merchant account.
2. **Monetize, Subscriptions**: create **six subscriptions** with the same product ids,
   `net_ai_plus_step_1` to `net_ai_plus_step_6`. Give each one base plan named
   `monthly`: auto-renewing, 1 month, at that step's price.
3. On `net_ai_plus_step_1`, add an **offer**: a 7-day free trial, for new customers who
   have never had a subscription in the app.
4. **Google Cloud**: make a service account with access to the Play Console (financial
   data and order management) and download its JSON key for RevenueCat. RevenueCat's
   Play Store setup page walks through this, including real-time notifications.

### 3. RevenueCat

1. Make a free account and a project named Net AI.
2. **Apps**: add the App Store app (your bundle id, plus the in-app purchase key from
   step 1.7), the Play Store app (your package name, plus the service account JSON),
   and the **Test Store**.
3. **Products**: import the six products from each store. In the Test Store, make six
   test products with the same ids and prices.
4. **Entitlements**: make one with the identifier **`plus`** and attach all 18 products.
5. **Offerings**: make one with the identifier **`ladder`** and make it current. Add six
   packages with **custom identifiers `step_1` to `step_6`**. Package `step_1` holds
   `net_ai_plus_step_1` from the App Store, Play Store and Test Store, and so on.
6. **API keys**: copy the public keys: App Store (`appl_...`), Play Store (`goog_...`)
   and Test Store (`test_...`). Then make a **secret key** (`sk_...`) that can use API v1.
7. **Integrations, Webhooks**: add a webhook:
   - URL: `https://<your project ref>.supabase.co/functions/v1/plus-webhook`
   - Authorization header value: a long random password you make up (40 characters or
     more). Keep it for step 4.
   - Environments: production and sandbox. Events: all.
8. Press **Send test event**. Once step 4 is done it answers
   `{"status":"ok","test":true}`.

### 4. Supabase secrets

In Supabase, **Edge Functions, Secrets**:

| Secret | Value | When |
| --- | --- | --- |
| `REVENUECAT_WEBHOOK_SECRET` | the Authorization value from 3.7 | now |
| `REVENUECAT_SECRET_KEY` | the `sk_...` key from 3.6 | now (Delete account uses it) |
| `PLUS_ACCEPT_TEST_STORE` | `true` | only while testing with the Test Store |
| `PLUS_LIVE` | `true` | **only once Plus is live in both stores** |

The database change and the webhook ship by themselves on the next push (the
`SUPABASE_ACCESS_TOKEN` GitHub secret must be set for that).

**Turning on `PLUS_LIVE`** starts the free plan's 5 a day for everyone signed in,
including people on an older version of the app with no Plus screen. Turn it on after the
version with Plus is out and most people have it.

### 5. The keys in the app

- On your computer, put the three public keys in `.env` (see `.env.example`):
  `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` and
  `EXPO_PUBLIC_REVENUECAT_TEST_KEY`.
- For EAS builds, add the same three in the EAS dashboard (your project, Environment
  variables) for the development, preview and production environments, as plain text.
  They're public keys, safe in the app.
- Plus has native code, so buying through the real stores needs a **development build**
  (`eas build --profile development`) or a TestFlight or internal testing build. Expo Go
  only uses the Test Store key, with simulated purchases.

## Try it on your phone

- **Right now, nothing set up**: Settings, then the Net AI Plus row at the top. You see
  the preview: the staircase springs up, tap months for their prices, and "Watch the
  price drop" walks the You token down to $4.99. Same on the web link.
- **Expo Go with the Test Store key** (and `PLUS_ACCEPT_TEST_STORE=true` so the server
  counts): start the trial with RevenueCat's test purchase sheet, see the confetti, and
  watch the webhook's events arrive in RevenueCat's dashboard.
- **TestFlight or Play internal testing** (sandbox): a monthly plan renews about every
  5 minutes, so the whole ladder takes about half an hour. After each renewal, Home
  shows "Price drop unlocked"; claim it, and the next renewal bills the cheaper month.

## Known risks

- **iOS Settings lists every plan in the group.** Someone could open their subscription
  settings and pick the $4.99 plan straight away. Apple shows all levels of a group and
  there's no way to hide one. If it becomes a problem, the fallback is one plan with
  Apple's promotional offers for each month's discount (more server work: offers must
  be signed).
- **Apple may question six levels with the same features.** The review notes in 1.6
  explain the ladder. If Apple asks for a change, the same fallback applies.
- **RevenueCat's webhook fields** were written from RevenueCat's known event format, but
  couldn't be checked against their docs from here. "Send test event" and one sandbox
  purchase confirm it before launch; if a field differs, the webhook ignores what it
  can't read rather than saving something wrong.

## Tests

- `tests/core/plus.test.ts`: the ladder, the step earned, claims, savings, the phone's
  estimate of paid months, and every RevenueCat event applied to a record.
- `tests/edge/plusWebhook.test.ts`: the secret, each event once, trials, renewals,
  claims, cancels, transfers, Test Store purchases, saves that lose a race or fail.
- `tests/edge/aiGate.test.ts`: the free plan's 5 a day, Plus's 40, and a plan that can't
  be read.
- `tests/edge/deleteAccount.test.ts`: RevenueCat asked to forget them, best effort.
- `tests/db/stage50.test.ts`: who can read and write the rows, a guest bringing Plus
  along, rows going with the account, and the events.
- `tests/scripts/deployFunctions.test.ts`: only `plus-webhook` skips the sign-in check.
- `tests/ui/purchasesNative.test.tsx`: the RevenueCat adapter (keys, the offering, the
  trial, buying, Google Play's deferred change, cancels and pending payments, restore,
  manage, changes).
- `tests/ui/plus.test.tsx`: the preview, the trial, coming back, the staircase, claiming,
  failures, restore, the store unreachable, Setup's way out, the Home card, the Settings
  row and the limit link. Plus the Coach link, the end of Setup and the delete note in
  their own screens' tests.
