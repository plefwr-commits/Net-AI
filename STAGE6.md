# Net AI: Stage 6, motion, quests and collections

Every earlier rule still applies (SPEC.md through STAGE5.md). Nothing rewards eating
less; no new AI calls; no new request per screen.

## 1. Smoother navigation

- The root layout is a native stack instead of a bare Slot: screens slide in from the
  right (and swipe back on iOS); Log food, Log a workout, Meal ideas and Swap It come
  up from the bottom; arriving at Home fades.
- Home stays mounted under the screens it opens. While covered it stops its one-second
  clock and the liquid orb's wave and bubbles, and picks up again when you return.
- Pull down on Home to refresh: unsent changes are sent first, then the one request.
- SVG gradients get an id per instance (useSvgId): on web, two mounted copies of the
  same component (Home under Settings' preview) would otherwise lose their gradients.

## 2. Today's quests

Written when this part starts.

## 3. Badges, flames and unlockable looks

Written when this part starts.
