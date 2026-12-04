# Net AI: Stage 30, Friend crews

Every earlier rule still applies (SPEC.md through STAGE29.md). Idea #6: small friend crews
that cheer each other on. Never calories, weight or meals; no free text between people.

**A crew** is up to 6 friends, one crew each, joined with a private 6-letter code (no 0/O
or 1/I, typed any which way). Route `/crew` (`screens/crew/CrewScreen.tsx`).

- **Not in a crew**: "Better together" with what a crew does, a lock line saying what it
  never shares, then **Start a crew** (a name) or **Join with a code**, with your name in
  the crew (your first name by default). Clear answers for a wrong code, a full crew, or
  no connection. One amber button.
- **In a crew**:
  - The crew's name, everyone's avatar (a gold check when they showed up today), "3 of 6
    friends. 2 of 3 showed up today", and the invite code as big letter tiles. **Invite a
    friend** (the amber button) opens the share sheet with the code.
  - **Crew challenge**: hit protein days together this week (4 for each member). The bar is
    built from each member's share in their own color; confetti when it's done.
  - **Today**: each member with a protein ring (percent of their own target), "Protein
    hit" / "Showed up today, 60% protein" / "Not yet today", and chips for streak, level
    and season tier. Three cheers for each crewmate: **High five, Fire, Flex**, once per kind
    a day, with a pop, a buzz and a chime.
  - **Cheers for you** from the last 7 days.
  - **Leave the crew** takes two taps. The last one out ends the crew.
- **What's shared** (the phone sends it, the server keeps only these fields): the day, the
  week, logged today, protein hit, protein percent, streak, level, season tier, Power Ups
  and protein days this week.
- **Home**: a crew card after the season (who showed up, the challenge bar), or "Start a
  crew" when not in one. New cheers sent to you get a celebration card ("Alex cheered you
  on!"), never on the first look. Home asks the server only when this phone is in a crew,
  when it opens and when it comes back after 5 minutes, and shares this phone's day when
  it changes.
- **Server** (migration `20261223000100_stage30_crews.sql`): tables `crews`,
  `crew_members`, `crew_status`, `crew_cheers` with RLS on and **no API access**; the
  functions `crew_snapshot`, `create_crew`, `join_crew`, `leave_crew`, `push_crew_status`
  and `send_cheer` check the caller. Deleting the account removes you; a guest who signs up
  keeps their crew (`claim_guest`).
- Events: `crew_viewed`, `crew_created`, `crew_joined`, `crew_left`, `crew_cheer_sent`,
  `crew_invite_shared`.

Tests: `tests/db/stage30.test.ts`, `tests/core/crews.test.ts`, `tests/ui/crews.test.tsx`.
