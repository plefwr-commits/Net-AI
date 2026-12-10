# Net AI: Stage 51, a report for your dietitian or doctor

Every earlier rule still applies (SPEC.md through STAGE54.md).

One tap makes a clean PDF of the last 2 or 4 weeks to send to a dietitian, doctor or
trainer: protein, fiber, plants, meal times, sleep, how you felt and more. It's free for
everyone (Plus only changes AI uses). It's made on the phone from what's already there;
nothing is uploaded, and the person chooses who gets it.

## The screen

- **The paper**: the report floats at the top as a tilted sheet of paper that changes as
  you choose: who it's for, the dates, up to four "at a glance" tiles whose numbers pop
  when they change, a mini chart of the days, and a row for each part in it.
- **Who it's for**: dietitian, doctor, trainer or just me. It sets the title ("Prepared
  for my doctor"), what leads (a doctor's report starts with GLP-1 when it's on, the
  others with protein and fiber) and the questions offered.
- **2 weeks or 4 weeks**: full days, ending yesterday.
- **What's in it**: each part is a chip with its icon and what it has ("100g protein a
  day", "25 plants", "18 nights"). Tap to put it in or take it out. Parts with nothing in
  them stay out by themselves. Calories are out unless added.
- **Name and questions**: a name for the top of the report, and questions for the visit,
  with suggestions to tap in for each kind of visit (plus one for GLP-1).
- **Next visit**: pick the day from the next four weeks. With meal reminders on, a
  reminder comes at 7pm the evening before: "Your visit is tomorrow". Tapping it opens
  the report.
- **Make my report**: the sheet prints out of a glowing slot with steps ("Adding up
  the days", ...), a Ready stamp springs onto it with confetti, a haptic and a chime, and
  the share sheet opens with the PDF (Messages, Mail, AirDrop, Files, a patient portal
  app). Share again or Print from the card that stays. With Reduce Motion it's simply
  made.
- On the web link, the browser's print window opens instead (Save as PDF is there).

## The PDF

Letter paper in the US, Canada, Mexico and a few others, A4 everywhere else. A green
band, the title, who it's for and the name, the dates, then:

- **At a glance** tiles: days logged, protein and fiber against their targets, plants,
  meals a day, energy, sleep, comfortable fullness, active days (calories only if added).
- **Questions for this visit**, when there are any.
- **Protein and fiber**: averages against the targets, the days they were reached, a bar
  chart for each with a dashed target line.
- **Plants**: how many different ones, each week, by group, and the most eaten.
- **Meal rhythm**: meals a day, usual first and last meal, protein at the first meal.
- **Most logged foods**, **Hunger and fullness**, **How I felt** (an energy, mood and
  tummy heat strip, plus patterns the app noticed), **Sleep** (hours each night),
  **Moves**, **GLP-1 medication** (tummy checks and what came up, with the shot day).
- **Day by day**: a row for every day, blank days included.
- A footer: estimates, self-rated, not medical advice.

Averages are over days with food logged, and the report says so. Fewer than 5 logged
days still makes a report, with a note on screen.

## Numbers off

With numbers-off mode, calories can't be added at all and grams start out of the report.
Grams can go in for a care team, but **only in the file**: the screen and the paper
preview never show them.

## Ways in

- **Health tab**: a "Report for your care team" card, showing the next visit or when the
  last report was made.
- **Progress**: "Share with your dietitian or doctor".
- **Settings**: Report for your care team.
- **GLP-1 page**: "Make a report for your prescriber" opens it for a doctor.
- **The visit reminder**.

## Kept on the phone

Who it's for, 2 or 4 weeks, the parts, the name, the questions, the visit day and when it
was last made: `net-ai/report/v1/<user>`, cleared on sign out and Delete account like
every other phone-only store. The PDF is made in the phone's cache and handed to the
share sheet.

## Events

`report_opened` (`from`), `report_made` (`days`, `for`, `parts`, `logged`, `pages`,
`numbersOff`), `report_shared` (`for`), `report_printed` (`for`) and `report_visit_set`
(`days` ahead, or `cleared`). Counts only: never the name, the questions or anything in
the report. Migration `20270104000100_stage51_report.sql` adds them to the events check.

## A new native module

Making the PDF uses `expo-print` (with `expo-file-system` to name the file). Expo Go has
it. A development build made before this stage doesn't: the screen works, and "Make my
report" says the app needs its newest version instead of crashing. A new build
(`eas build --profile development`) fixes it.

## Testing on a phone

1. Health tab: tap **Report for your care team** (or Progress, Settings, or the GLP-1
   page).
2. Switch between dietitian, doctor and trainer, and 2 and 4 weeks: the paper changes.
3. Tap chips in and out and watch the paper's rows and tiles.
4. Add your name and tap a question or two in.
5. Pick a visit day a few days out.
6. Tap **Make my report**: it prints, gets stamped, and the share sheet opens. Save it to
   Files or send it to yourself to see the PDF.
7. Turn on numbers-off mode (Settings) and open it again: no calories, and grams only
   in the file.
8. With meal reminders on, a visit set for tomorrow gives a reminder at 7pm tonight.

## Tests

- `tests/core/careReport.test.ts`: the report from meals, sleep, feel checks, fullness,
  workouts and GLP-1; averages over logged days; parts, order and defaults; the visit.
- `tests/app/reportHtml.test.ts`: the PDF's HTML, escaping, charts, empty parts left out.
- `tests/ui/report.test.tsx`: the screen, choices kept, making and sharing, the update
  and share messages, numbers off, opening for a doctor from GLP-1, the visit day.
- `tests/ui/health.test.tsx`: the Health card and its line.
- `tests/app/reminders.test.ts`: the visit reminder at 7pm the evening before, and gone
  once the visit is cleared.
