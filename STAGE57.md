# Net AI: Stage 57, invite friends (give a month, get a month)

Every earlier rule still applies (SPEC.md through STAGE56.md).

People who bring a friend tend to stay, and so does the friend. Now everyone can
invite friends with a golden ticket: the friend gets a month of Net AI Plus free right
away, and once the friend gets going, the person who invited them gets a month too.

This is part 1. Part 2 adds a card on Home and a celebration when a friend gets going.

## The rules

- Every account (not a guest) has its own **6-character code**, made the first time
  the invite screen opens. It uses the crew code letters (no 0, O, 1 or I), so it can be
  read out loud.
- A friend can open a code **in their account's first 14 days**: no meal logged more
  than 14 days ago, and no friend's code opened before. One per person. Guests can open
  one too, and it moves with them when they make an account.
- Opening a code starts **30 days of Plus** for the friend right away.
- The friend **gets going** once they've logged a meal on **3 different days** (the app
  day starts at 2am, in the meal's own time zone). Then the person who invited them
  earns **a month of Plus**, up to **6 in all**. It's only about logging, never about
  how much was eaten.
- An earned month **waits** until it's started ("Start a month now"). Months started one
  after another add up, so nothing is lost by starting one while another is running.
- While someone pays for Plus, earned months wait ("start one any time you're not").
- Your own code doesn't work for you, and two people can't open each other's codes.
- Before Plus goes on sale everyone signed in already has the Plus amount of AI, so a
  month from a friend matters most once the stores are live. The server counts a month
  from a friend as Plus either way.

## The invite screen

Route `/invite` (slides up), from Settings ("Invite friends", under Net AI Plus), the
Plus screen ("Get Plus free: invite a friend") and later Home:

- "Give a month, get a month" and the **golden ticket**: gold to orange, a PLUS pill,
  "1 month free", your code in six tiles, a row of holes with a bite out of each side
  where it tears, and the stub ("Opens in a friend's first 14 days"). A band of light
  crosses it every few seconds. Tap the code to copy it.
- A month from a friend running ("Free Plus until Jan 15") and months waiting, with
  **Start a month now** (a burst of confetti when it starts).
- **Months earned**: six mini tickets, gold with a check once earned, "2 of 6".
- **Your friends**: each friend as "Friend 1", "Friend 2"..., when they joined and three
  day dots that fill in gold as they log. Once they get going the row turns gold with a
  trophy: "Got going! +1 month for you". Never a name, never food.
- How it works, in four numbered steps, and what friends can and can't see.
- **Share my code** (the one amber button) opens the share sheet with: "Join me on Net
  AI! My code K7Q 2MX gets you a month of Plus free: <link>". **Copy code** and
  **Close** under it.
- A guest sees the ticket sealed and **Make an account** instead.
- Can't reach the server: "Can't reach your invites right now." and **Try again**.

## Opening a friend's code

Routes `/invite/CODE` (a friend's link) and `/redeem` (typing a code in):

- The friend's golden ticket with their code, "A friend sent you a month of Plus" and
  what Plus gives. On `/redeem` the tiles fill in as the code is typed (pasted codes
  with spaces or dashes work).
- **Open my month** tears the ticket in two: the top lifts and fades, the stub tips and
  falls away, then gold rays turn behind a PLUS medal that pops out, confetti flies,
  and a haptic. "A month of Plus is yours!" / "Plus is on until Jan 15. Have fun with
  it!" / **Let's go**. No sound. With Reduce Motion it simply opens.
- A code that doesn't work rocks the ticket and says why: not found, your own code,
  already opened one, can't be used on this account, past the first 14 days, or no
  connection.
- Already opened one: "You opened a friend's month" and **Let's go**.

### Before setup

A link opened before there's an account keeps the code on the phone for 7 days ("Let's
set you up first. Your month opens right after." / **Get started**). The first setup
screen shows it as a golden pill ("Friend's month saved: ABC 234"), or offers "Got a
code from a friend?" when there's none. At the end of setup **Start logging** opens the
friend's ticket first, so the month is theirs before the Plus offer (which is then
skipped).

## Plus and Settings

- Plus screen: a gold panel under the hero, "Plus from a friend / On until Jan 15,
  nothing to pay", and the button just says **Done**. Months waiting show with **Start
  a month now**. Neither: a golden "Get Plus free: invite a friend" link.
- Settings: the Plus row says "Plus from a friend. On until Jan 15..." with the PLUS
  pill, and a golden **Invite friends** row under it ("Give a month of Plus, get a
  month", or "2 months earned so far").
- Ask Coach for a guest counts a month from a friend as Plus too.

## Server

Migration `20270109000100_stage57_invites.sql`:

- Tables `invite_codes`, `invites` (who opened whose code, when, when they got going)
  and `plus_gifts` (each month given: for opening a code or earned by inviting, when it
  starts and ends). Nobody can read them directly; everything goes through the
  functions below. They're erased with the account.
- `invite_snapshot()`, `redeem_invite(p_code)` and `start_plus_gift(p_id)`, one request
  each.
- A trigger on meals checks whether a friend just got going.
- `claim_guest` moves a guest's opened code and its month to the account.
- The shared server code counts a running month from a friend as Plus.

## Kept on the phone

- `net-ai/invites/v1/<user>`: the last invite answer, so a month from a friend counts as
  Plus from the first screen after a restart (read at app start, nothing fetched).
- `net-ai/invites/pending/v1`: a friend's code from a link, waiting for setup (7 days).

Sign out and Delete account clear both.

A server without `invite_snapshot()` (its update hasn't run yet) isn't an error to retry:
the invite screen says invites open soon, and Settings and Plus stop offering them.

## Events

`invite_opened` (`from`), `invite_shared` (`how`: share or copy), `invite_redeemed`
(`from`), `invite_got_going` (from the server) and `plus_gift_started` (`reason`).

## The link

The share message links to the web link's invite page
(`https://plefwr-commits.github.io/Net-AI/invite/CODE`, or `EXPO_PUBLIC_INVITE_URL`),
which opens the same ticket in the web app. The phone app opens `netai://invite/CODE`.
Once the app is in the stores, point `EXPO_PUBLIC_INVITE_URL` at a page that sends
people to the store; the code can always be typed in on the first setup screen.

## Testing on a phone

The database update has to reach the server first. That needs the
`SUPABASE_ACCESS_TOKEN` secret in GitHub (Settings, Secrets and variables, Actions);
until then the invite screen says "Can't reach your invites right now."

1. Settings: tap **Invite friends**. The golden ticket has your code, with the shine.
   Tap the code (it says "Copied!"), then **Share my code**.
2. On a second phone (or the web link in a private window), open the link from the
   message. The ticket says "Let's set you up first". Tap **Get started**: the first
   setup screen shows "Friend's month saved".
3. Finish setup and tap **Start logging**: the ticket shows up. Tap **Open my month**:
   it tears, the PLUS medal pops out, "A month of Plus is yours!".
4. On that second account, open Plus in Settings: "Plus from a friend", and **Done**.
5. Log a meal on that second account on 3 different days. Back on the first phone the
   friend's dots fill in, and on the third the row turns gold and a month waits. Tap
   **Start a month now**.
6. Try your own code on `/redeem` ("Got a code from a friend?"): "That's your own code".

## Tests

- `tests/db/stage57.test.ts` (13): codes, no direct table access, opening a code, every
  refusal, getting going on the 3rd day by the 2am app day, days already logged, the cap
  of 6, months kept after the friend deletes their account, months added up, the
  server reading Plus, guests moving to an account, events.
- `tests/core/invites.test.ts`: codes cleaned up and spaced, the link, refusals,
  reading the server's answer, the month running, months added up, months waiting, the
  cap.
- `tests/ui/invites.test.tsx` (21): the ticket and sharing with one amber button,
  copying, friends filling in, starting a month, a guest, out of reach, typing a code
  and opening it, every refusal, a link before setup through to the end of setup, a
  typed code before setup, already opened, too late, the Settings rows, the Plus panel,
  kept after a restart.
