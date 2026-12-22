# Net AI: Stage 42, Privacy and terms in plain words

Every earlier rule still applies (SPEC.md through STAGE41.md).

The Privacy policy link in Settings pointed at a placeholder, and there were no terms at
all. Apple and Google both require a real privacy policy before a health app can ship,
and Apple checks that it's reachable from inside the app. Stage 42 writes both, says
exactly what the code does, and makes them something people might actually read.

## In the app

**Settings, Account** has **Privacy policy** and **Terms of use**. Both open full screens:

- **A glowing hero:** a lock (privacy) or a page (terms) that breathes slowly, the title
  and the date it was last updated.
- **The short version:** four tiles that arrive one after another, each with its own
  icon and color.
  - Privacy: **Never sold**, **Photos are not kept**, **Health stays home** and
    **Wipe it in two taps**.
  - Terms: **Estimates, not advice**, **For adults**, **Crews are for cheering** and
    **Yours stays yours**.
- **The details:** cards that open with a tap (the chevron turns and the card lights up
  green), with **Show all** to open every one at once.
- **A reading bar** along the top fills as you scroll. Reach the end and **You're all
  caught up** pops in with a tap of haptics.
- At the bottom: a link to the other one, **Open on the web**, and a contact line once a
  support address is set (below).

With Reduce Motion on, nothing breathes, slides or pops.

**Setup and sign-in** now end with "By continuing you agree to the **Terms of use** and
**Privacy policy**." Each name opens its screen. On setup it sits under "Net AI gives
estimates, not medical advice."

## On the web (the links for the stores)

The same words, built into plain pages on the web link with each deploy:

- Privacy policy: https://plefwr-commits.github.io/Net-AI/privacy/
- Terms of use: https://plefwr-commits.github.io/Net-AI/terms/

They load without JavaScript, use the app's colors and font, keep every section open,
and have their own reading bar in browsers that support it. The Ship check from Stage 41
won't publish a web build that's missing either page.

Both the screens and the pages come from one file, `src/copy/legalCopy.ts`, so they can
never say different things. The app's copy rules check every line of it.

## What the policy says (all checked against the code)

- **What you tell it:** your plan details, the optional Make it yours details, and your
  email if you sign in with one.
- **What you log** is stored on the server so it follows you to a new phone.
- **What the AI sees:** what you asked about, plus what the answer needs (targets,
  today's log, eating style). Never your name or email. Photos are read once and never
  stored on the server. Talk to log sends only the text.
- **What stays on your phone:** steps and sleep, Ask Coach chats and the coach's memory,
  meal photos (since Premium Part 3), reminders, the widget and the Lock Screen cook-along.
- **What your crew sees:** protein progress, streaks and levels, never calories, weight
  or food.
- **Usage notes** stay on Net AI's own server. No ad networks, no advertising IDs, no
  tracking across apps.
- **Who helps:** Supabase, Anthropic, Open Food Facts (barcode
  only), Apple and Google (sign-in and speech), and grocery stores for Cart Run.
- **Your controls**, including Delete account, which erases everything and clears the phone.
- **For adults** (18 and older).

The terms lead with "Net AI gives estimates, not medical advice". They also ask anyone
with a medical condition, a pregnancy or a hard history with food to talk to a doctor
first, and say to read labels for allergies because AI can miss an ingredient.

## One thing for you: a support address

A privacy policy needs a way to reach you. Add a support email address (one you're happy
to make public) to `eas.json`, under `build`, `base`, `env`:

```json
"EXPO_PUBLIC_CONTACT_EMAIL": "support@your-domain.com"
```

The next build shows it in the app, and the next push puts it on the web pages (Ship reads
the same `eas.json` values). Until it's set, the contact line stays hidden.

## Filling in the store privacy forms

These answers match the policy. You fill them in, in App Store Connect (**App Privacy**)
and the Play Console (**Data safety**).

| Data | Collected? | Linked to the person | Used for |
| --- | --- | --- | --- |
| Email address | Yes, when signed in | Yes | App functionality |
| Name (first name, optional) | Yes | Yes | App functionality |
| Health (height, weight, pregnancy, meals) | Yes | Yes | App functionality |
| Fitness (workouts you log) | Yes | Yes | App functionality |
| Photos | Sent for a scan, not kept on the server (the person's own copy stays on their phone). The safest answer is "collected" for app functionality. | Yes | App functionality |
| Other user content (cookbook, crew cheers) | Yes | Yes | App functionality |
| User ID | Yes | Yes | App functionality, analytics |
| Product interaction | Yes | Yes | Analytics |
| Steps and sleep from Apple Health or Health Connect | No, they stay on the phone | | |
| Audio | No (speech is turned into text on the phone's speech service) | | |
| Location, contacts, browsing, purchases | No | | |

- **Tracking:** No.
- **Data sold or shared for ads:** No.
- **Encrypted in transit:** Yes.
- **People can delete their data:** Yes, in the app (Settings, Delete account).

## Files

- `src/copy/legalCopy.ts`: the words (re-exported as `copy.legal`).
- `src/screens/legal/LegalScreen.tsx`, `src/app/privacy.tsx`, `src/app/terms.tsx`: the screens.
- `src/screens/legal/LegalAgree.tsx`: the agreement line on setup and sign-in.
- `scripts/legal/pages.ts`, `scripts/legal/build-pages.ts`: the web pages (`npm run web:pages`).
- `src/config.ts`: `privacyPolicyUrl` and `termsUrl` default to the pages above;
  `contactEmail` comes from `EXPO_PUBLIC_CONTACT_EMAIL`.
- `src/components/Screen.tsx`: an optional pinned header and scroll callback (the reading bar).
- Tests: `tests/ui/legal.test.tsx`, `tests/scripts/legalPages.test.ts`, and the updated
  Settings and Pages checks.

## When the app changes

If a feature starts sending or keeping something new, update `legalCopy.ts` in the same
change and move the date at the top (`UPDATED`).
