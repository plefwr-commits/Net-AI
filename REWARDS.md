# Net AI: Rewards

Three daily quests, a weekly challenge, a season with twelve stickers, levels and badges were five things
asking for attention. Now there is one: **Today's gift**. One small thing a day, and when it's done a gift
opens with a food card inside. Everything earned lives on one page, **Rewards** (`/rewards`).

Nothing already earned was taken away: levels, badges, milestones, looks and season trophies are as they
were, worked out from the same days.

## Today's gift

- One thing a day, from: two or three meals logged, something before 11am, a full protein day, half of it by
  2pm, a meal with 30g, four glasses of water, a plant the week hasn't had, a craving flipped, a meal idea,
  a workout or walk, dinner decided.
- Picked from what can still be done right now, for this person. No workout while expecting or on a recovery
  day, no big meals with a small appetite, only the small things on a hard day and for the very first gift.
  It never asks for anything from the last six days while there's something else.
- **Something else** picks another. A water day fills the glass right on the card.
- The daily check-in isn't one of them: it has its own card on Today, and nothing is asked twice. When the
  gift asks for dinner, Today's own dinner question steps back.
- It stays the same all day, unless it can't be done any more or the day turns out hard.
- Done, the gift waits until it's opened, up to seven of them, and is never taken back (not even if a meal is
  deleted). A day without one is just a day: nothing is lost and nothing says so.
- It gives no points: points come from all-time totals and must never move for days the phone no longer has.
- With numbers off, nothing on the card is said in grams.

On Today the card is always among the first three while there's something to do, first when a gift is ready,
and under "More for today" once it's open. The level at the top shows a small gift while one waits. The gold
dots under the week's days are the gifts opened.

## Food cards

- 28 cards, each with one true, useful fact. A person's set holds only what they eat: diet, foods they avoid,
  halal or kosher, and pregnancy count. It's always whole rows of three, so most people have 27.
- A new card every time until the set is complete, then the oldest come back.
- A card found before a change of diet is kept, and counted.

Where the facts come from (they say nothing about curing or preventing anything):

| Cards | Source |
| --- | --- |
| Lentils, salmon, yogurt, red peppers, eggs, dark greens, chicken, beef, dark chocolate, seaweed | NIH Office of Dietary Supplements fact sheets: iron, vitamin D, calcium, vitamin C, folate, zinc, iodine |
| Potatoes, beans, apples, smoothies, brown rice, popcorn | USDA FoodData Central (potassium and fiber) |
| Water | National Academies: about a fifth of the water people take in comes from food |
| Corn tortillas | J. Nutr. 2005, PMID 16251614 |
| Tea | Am. J. Clin. Nutr. 2017, PMID 29046302 |
| Pasta | Ohio State University Wexner Medical Center, on cooled pasta and resistant starch |
| Banana, peanuts, pineapple, edamame, aged cheese, carrots, tomatoes, whole grain bread | General food science; have a professional read these with the rest (LAUNCH.md) |

## The Rewards page

Today's gift, the level with what the next look asks for, the season, the food cards, the badges, the
trophies from other seasons, the milestones, and how points are earned. A tapped card opens under its own
row. It opens from the level on Today, from Progress and from the gift itself. `/season` goes there too.

**Seasons** still last four weeks and still have a theme with extra points. What shows is one bar with three
trophies on it, at 600, 1,200 and 1,800 points. The twelve tiers, stickers and ranks are gone from view, and
only a new trophy is celebrated.

The day score counts plants (five different ones for the full 10 points) where it counted quests, and Week
Wrapped tells the week's plants.

## First week

Today's gift comes on day 4, and trophies with Week Wrapped on day 7. Either can be opened early.

## Privacy

The day's thing, the gifts and the cards stay on the phone (`net-ai/gift/v1/<userId>`), move along when a
guest makes an account, and are erased with it. The events are the ones quests had: `quest_done` with the
thing (never for dinner) and `quests_all_done` when a gift is opened. `week_challenge_done` isn't sent any
more; it stays in the list the database checks.

Files: `core/gift.ts`, `core/foodCards.ts`, `core/seasons.ts`, `src/rewards/`, `src/screens/rewards/`.
Tests: `tests/core/gift.test.ts`, `tests/core/foodCards.test.ts`, `tests/ui/rewards.test.tsx`, and Home's.
