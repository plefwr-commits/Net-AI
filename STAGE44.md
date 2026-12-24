# Net AI: Stage 44, Food and feel

Every earlier rule still applies (SPEC.md through STAGE43.md).

> For everyone with the feel-good check-in, tests now live in "Why do I feel like this?" (WOMEN.md, part 17).
> The feel check and the lab below are what men have, and an experiment that was going can be finished.

Big apps track what you eat. Almost none ask how it makes you feel, and none let you
test it. Stage 44 adds quick feel checks (energy, mood and tummy) and a lab where you run
7-day experiments on one habit and see, from your own taps, whether it lifted you.

Every habit in the lab adds something: protein, fiber, plants, a workout, regular meals.
Nothing tests or rewards eating less, calories are never part of it, and patterns only
ever show what went with feeling better.

## The feel check (Home)

- A new **Feel check** card in the Now feed asks "How do you feel this afternoon?".
  It has three rows of five bubbles: **Energy** (Drained to Buzzing), **Mood** (Rough to
  Great) and **Tummy** (Off to Great). Each bubble pops when tapped and names its level.
- Tapping all three saves it, with a haptic, a sound and "Noted. Your lab just got
  smarter." There is no save button.
- One check counts per part of the day: morning (before 11am), afternoon (before 5pm)
  and evening. A second check in the same part replaces the first. **Change** opens the
  bubbles again.
- Once checked, the card shows the three answers as chips, the week's count of checks,
  and the lab's progress (day 3 of 7 with seven dots, or "Your lab result is ready").
- Where it sits: after the quests in the morning and middle of the day, and after the
  day's recap in the evening and at night. A lab result waiting to be seen moves it to
  second.

## The Food and feel lab

`/lab` slides up from the bottom. It opens from the feel card and from a new entry at
the top of the Health tab.

- **Hero**: a gradient with a beaker whose bubbles rise in a loop, and the week's count
  of feel checks.
- **Pick a 7-day experiment**:
  - **Strong start**: a first meal with 25g or more protein.
  - **Fiber up**: hit your fiber target.
  - **Five plants a day**: five different plants each day.
  - **Protein days**: hit your protein target.
  - **Move daily**: a workout logged each day.
  - **Steady meals**: three meals logged each day.

  One is **Suggested for you**. That is one your patterns already hint at, so you can
  test it for real. Otherwise it is the habit you did least in the last two weeks, and
  never the one you just ran. It is the only amber button; the others start with a link.
- **Running**: seven glass test tubes, one per day, labeled with the weekday. A tube
  fills with a green gradient when that day did the habit, which the lab checks from
  what you log. A gold dot marks days with a feel check. Below that: whether today is
  done yet, how many habit days and checked days so far, and **Stop this experiment**.
- **Results are in**: after day 7, a gold card waits. **See your result** reveals it.
  The bars for energy, mood and tummy rise, before and with the habit, and the verdict
  stamps in:
  - **A keeper!**: a feeling rose by 0.5 or more and none dropped (gold, with a bigger
    haptic and the badge sound).
  - **Mixed results**: one rose and another dropped.
  - **No big change**: nothing moved by 0.5.
  - **Not enough feel checks**: fewer than 2 habit days with a check, or fewer than 2
    days to compare against.

  The habit days are compared with the 2 weeks before the experiment. If there were too
  few checks then, they are compared with the experiment's own days without the habit.
  **Run it again** or **Try another**.
- **What your body says**: patterns from your own checks and logs over the last 60
  days. An example: "On strong-start days, your energy averaged 4.2, against 3.1 on other
  days." Each pattern shows bars and the number of days with and without the habit, and
  **Test it** starts that experiment. A pattern needs 3 checked days with the habit and 3
  without, and a lift of 0.5 or more. Sleep from the good morning check-in (Stage 23)
  counts as a habit here too. Until there are 6 days of checks, a bar shows how close it is.
- **Past experiments**: each one's verdict and its best change. These are stored when
  revealed, so they still read right months later.
- With Reduce Motion on, nothing bubbles, pops, fills or stamps.

## Ask Coach

The coach now knows which lab experiment is running and which day it is on. It also
knows your clearest pattern, for example that your energy tends to be better on
strong-start days. It is told this is a pattern, not proof, and never a diagnosis. The
feel checks themselves are never sent. The privacy page says so (Stage 42's phone list).

## Where it is kept

Feel checks (the last 90 days) and lab experiments (the last 12) stay on the phone for
each account, like the morning check-in. They are never uploaded. Delete account and
sign out on a shared phone clear them, like the other phone-only data.

## Database

`20270101000200_stage44_feel.sql` only allows the new events: `feel_checked` (with the
part of the day), `lab_opened`, `lab_started` (with the experiment), and `lab_result` (with
the experiment and verdict). No feel scores are sent with them.

## Tests

- `tests/core/feel.test.ts`: the parts of the day, cleaning stored checks, one check per
  part, day averages, each habit, a lab's tubes, every verdict, comparing with the two
  weeks before or with off days, stored outcomes, patterns (only positive, enough days,
  sleep), and suggestions.
- `tests/core/feedOrder.test.ts`: where the feel card sits, and a waiting result
  moving it to second.
- `tests/core/coachChat.test.ts` and `tests/edge/coachChat.test.ts`: the lab line in
  the coach's prompt, cleaned, with unknown keys dropped and no checks.
- `tests/db/stage44.test.ts`: the new events are allowed, along with every event the app sends.
- `tests/ui/home.test.tsx`: the feel check saves after three taps, shows its chips and
  count, can be changed, opens the lab, shows the lab's day, and moves up when a result
  is ready.
- `tests/ui/feel.test.tsx`: the lab picker, starting, the tubes, Done today, stopping,
  revealing a keeper, a flat week and a thin one, running again, patterns with Test it,
  past experiments, motion on, and the Health tab entry.
- `tests/ui/coach.test.tsx`: Ask Coach sends the running experiment, and never the checks.
