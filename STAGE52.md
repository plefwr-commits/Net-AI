# Net AI: Stage 52, Siri shortcuts and Apple Watch

Every earlier rule still applies (SPEC.md through STAGE54.md).

Log a usual or a glass of water and check your day without opening the app: by voice
with Siri, from an Apple Watch app and watch face, or by pressing and holding the app
icon. Everything Siri and the watch say is written by the phone with today's numbers,
so the copy rules, numbers off and the 2am day all hold there too.

## Siri

These phrases work as soon as the app is on an iPhone (iOS 16.4 or newer). Nothing to
set up, and they all show in the Shortcuts app under Net AI, ready for the home screen
or the Action button:

| Say | What happens |
| --- | --- |
| "How is my protein in Net AI" | Siri answers out loud: "You're at 64 grams of protein. 48 more and you hit 112." plus the streak. No app opens. |
| "What should I eat next in Net AI" | Siri says the next stop from Plan my day. No app opens. |
| "Log a usual in Net AI" | Siri asks which one (your usuals are the list), says "Logging Greek yogurt bowl." and logs it. |
| "Add water in Net AI" | One glass on the Health card: "Glass 4 of 8. Nice and steady." No app opens. |
| "Talk to log in Net AI" | Opens Talk to log. |
| "Log food in Net AI" | Opens Log food. |
| "Check in with Net AI" | Opens the morning check-in. |
| "Make my report in Net AI" | Opens the report for your care team. |

Usuals you log from the usuals row teach Siri to suggest them on the lock screen and in
Spotlight. With numbers off, Siri talks in meals and plants: "2 meals and 5 plants so far
today." After 2am, before the app has opened, Siri says it's a new day instead of
yesterday's numbers.

## Apple Watch

A watch app (watchOS 10 or newer) that comes with the iPhone app:

- **Today**: the protein ring (meals with numbers off) with the big number, the streak
  flame and the line under the ring. Hitting the target flares the ring gold with a
  haptic.
- **Log a usual**: your top usuals; tap one and a "+26g" bubble floats up, the ring
  moves right away, and the phone logs it.
- **Water**: the glasses so far and a big +1 glass button.
- **Watch face**: a complication for the circular, corner, inline and rectangular slots
  with the ring, the streak and the next stop. It turns over to a fresh ring at 2am.

Taps work with the phone in another room: they wait on the watch and go when the phone
is back in reach ("Waiting for your phone"). Each tap carries its own id, so it is logged
once, at the time it was tapped, however many times it arrives.

## App icon

Press and hold the Net AI icon for your top usual (or My report), Log food, Talk to log
and Add a glass of water. On Android these show too (Siri and the watch are iPhone only).

## Settings > Siri, Watch and app icon

A page with the watch drawn live with today's ring, usuals and water (tap it to flip
pages), whether the watch app is installed and on the watch face, every Siri phrase as a
card that taps open to what Siri would say right now with a bouncing voice wave, how to
add the watch app and the complication, the app icon's menu as it looks today, the
numbers-off note, and one amber button that opens the Shortcuts app. Android shows the
app icon part; the web link says it needs the iPhone app.

## How it fits together

- `src/siri/todaySummary.ts` builds today's summary (ring, streak, water, next stop,
  usuals, every spoken line, the watch's words) from the same day the widget shows.
  `src/siri/siriSync.ts` sends it to the phone's native side whenever it could change,
  along with Siri's list of usuals and the app icon's items.
- `native/` is Swift compiled into the iPhone app (expo-app-intents with inline modules):
  the intents, the phrases, the usuals list, the stored summary Siri reads, and the
  link to the watch (WatchConnectivity).
- Requests that need the app (a usual, water, the watch's taps) are queued by the system
  and carried out by `src/siri/SiriBridge.tsx` once the app is signed in and loaded, at
  least once and applied exactly once (the meal's id is the request's id).
- `targets/watch` and `targets/watch-widget` are the watch app and its face, made into
  Xcode targets by `@bacons/apple-targets` at build time. The app group
  `group.app.netai.nutrition` is shared with the home screen widget.

Kill switches for a build that has trouble: `NET_AI_WATCH=off` leaves the watch out,
`NET_AI_SIRI=off` leaves Siri and the watch out. The app icon menu stays either way.
`APPLE_TEAM_ID` sets the team for the watch targets' signing.

## Kept on the phone

The summary lives in the phone's app storage for Siri and is sent only to your own
watch. Requests carried out are remembered in `net-ai/siri/v1/handled` (the last 120)
so nothing is logged twice. Sign out clears the summary, Siri's usuals, its suggestions
and the app icon items; Delete account also clears the list.

## Events

`shortcut_used` (`action`: log_usual, water or open; `to` for open; `from`: siri, watch
or icon) and `siri_settings_opened` (`platform`). Never what was logged. Migration
`20270105000100_stage52_siri_watch.sql` adds them to the events check.

## New native parts

`expo-app-intents`, `expo-quick-actions` and `@bacons/apple-targets`, plus the Swift in
`native/` and `targets/`. Expo Go has none of them: the app works there and the Settings
page shows what's coming, but Siri, the watch and the icon menu need a new development
build (`eas build --profile development --platform ios`). EAS makes signing for the two
new watch bundle ids (`app.netai.nutrition.watchkitapp` and `.watchkitapp.face`) along
with the others.

## Testing on a phone

1. Make a new development build and install it on the iPhone.
2. Open the app once (so Siri has today), then lock the phone and say "Hey Siri, how is
   my protein in Net AI". Try "Add water in Net AI" and check the Health card.
3. Say "Log a usual in Net AI" and pick one: it opens to Today with the meal logged.
4. Press and hold the app icon and try each item.
5. Settings > Siri, Watch and app icon: tap the watch to flip pages, tap each phrase.
6. With an Apple Watch: Watch app on the iPhone > Available Apps > Install Net AI. Open it,
   tap a usual and a glass, and see the phone update. Add the complication to a face.
7. Turn on numbers off and ask Siri again: meals and plants, no grams.

## Tests

- `tests/app/todaySummary.test.ts`: the summary, spoken lines, water steps, numbers off,
  the fresh day after 2am.
- `tests/ui/siri.test.tsx`: Siri, watch and icon requests applied once, at the time asked,
  water, opening screens, the icon items, the bridge waiting for the app to be ready.
- `tests/ui/siriSettings.test.tsx`: the Settings page (watch pages, phrases, icon menu,
  watch state, numbers off, Android and the web).
- `tests/guards/siriNative.test.ts`: the Swift text follows the copy rules, the phrases
  match Settings, every request is one the app knows.
- `tests/db/stage52.test.ts`: the new events are allowed.
