# Net AI: Stage 54, the first week

Every earlier rule still applies (SPEC.md through STAGE50.md).

Everything that helps someone is open from day 1. The week is a tour: each day points at one
thing worth trying. Only the games come later, once logging has become a habit.

| Day | Her tour | Without those pages (a man's Today) |
| --- | --- | --- |
| 1 | Your first meal | Your first meal |
| 2 | Dinner is handled | Cook this |
| 3 | Ask Coach | Ask Coach |
| 4 | **Quests arrive**, with this week's challenge and the muscle streak | The same |
| 5 | Craving Flip | Craving Flip |
| 6 | Why do I feel like this? | Food and feel |
| 7 | **Seasons, crews and Week Wrapped arrive**, and the first week is done | The same |

In the warm voice Quests are called Small wins. Someone invited to a crew keeps the crew card
the moment they join.

(Before this, one feature opened each day, and Coach, recipes and the garden waited for days 3
to 5. That kept help from the people who came for it.)

## On Today

- **Your first week** has its own place above the day's meals for days 1 to 7: seven beads on a
  gold thread. What's been tried has a tick, today is bigger and breathes, and the two games are
  wrapped as gifts. Under it, the day's one thing and a button straight to it. Tap any bead to look
  ahead or back.
- **A tick** comes from opening the page, from the tour or any other way.
- **Can't wait? Open it now** opens the next game early, with its own celebration.
- **I know my way around, hide this** puts the tour away and opens both games.
- **A game arriving**: the screen dims, a gold gift rocks a few times, then pops open with a haptic
  and a chime. The gift turns into what arrived, gold rays turn behind it and confetti flies. Then
  what it is and a button to it. It waits for the day's full-screen moment (like the morning
  check-in), and the level-up and badge cards wait for it. The new card then leads the Now feed.
- **Day 7** is a trophy: "You did your first week", with how many days they showed up when it's 3
  or more, and what arrived. Back after day 7, both games are listed.
- The day the tour points at dinner, the dinner card doesn't ask as well.
- With Reduce Motion the beads and the gift are simply there, already open.

## No low numbers for a new person

- Before the first meal, Today has no health score, no garden and no streak and flip tiles: they
  would all be zero.
- A new account's health score waits for **three days with a meal**. It looks at the last seven
  days, so on day 1 it can only come out low, however well someone ate. Until then the Health tab
  says how many more days, with the ring filling. This holds for the first seven days, with the tour
  hidden too (`daysToScore` in `src/health/score.ts`).

## Reminders

With meal reminders on, the first meal reminder on days 2 to 7 carries the day's part of the
tour: "Worth a try: Ask Coach" for something that's been open all along, "New today: Quests" for a
game. It goes ahead of a coach nudge that day and isn't counted as one. Tapping it opens the thing to
try, or Home for a game, where it's celebrated. What was already tried or opened early isn't
mentioned.

## Who gets it

- It starts when setup's reveal shows. Setup only runs for a new profile, so **no record means
  everything is open.**
- Someone in the middle of the old first week keeps the games that had opened, and joins the tour
  on their day.
- Kept on this phone for each account (`net-ai/first-week/v1/<user>`), read at app start so a card
  never flashes in and out. Signing in on a new phone opens everything.
- A guest's first week moves with them to the account they join, unless that account was set up
  before the guest's week started (someone who already knows the app).
- A first week nobody came back for ends quietly after day 10: everything open, nothing to celebrate.
- Sign out and Delete account clear it like every other phone-only store.

## Events

`first_week_started`, `first_week_unlocked` (`key`, `early`), `first_week_done` (`early`: how many
opened early) and `first_week_skipped` (`day`), all from migration
`20270103000100_stage54_first_week.sql`. **What someone tried is never sent**, only kept on the phone.

## Testing on a phone

1. Delete the account (Settings), or open the web link in a private window, and go through setup.
2. Today shows "Your first week", day 1 of 7, with the coach button, Craving Flip and recipes already
   there. There's no quests card yet.
3. Tap **Can't wait? Open it now**: the gift opens on Quests, and they lead the cards on Today.
4. Tap a bead, then its button, and come back: the bead has a tick.
5. To see a later day, change the phone's date ahead (after 2am) and open the app.
6. **I know my way around, hide this** puts it away.

## Tests

- `tests/core/firstWeek.test.ts`: the tour, only the games waiting, what's been tried, early opens,
  celebrations, day 7, the quiet end after day 10, the old week's records, the stored record.
- `tests/ui/firstWeek.test.tsx`: Today on days 1 to 7, the button and its tick, looking ahead, opening
  early, hiding, no low numbers on day 1, Reduce Motion, setup starting day 1 once, a guest's week moving.
- `tests/ui/health.test.tsx`: the Health tab waiting with a new account's score.
- `tests/app/reminders.test.ts`: the day's reminder words, ahead of the coach, quiet about what was tried.
- `tests/core/feedOrder.test.ts`: a game that just arrived leads the feed.
