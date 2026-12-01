# Net AI: Stage 4, polish and speed

Every earlier rule still applies (SPEC.md, STAGE2.md, STAGE3.md). No new AI calls and
no new server requests per screen.

## 1. App icon and splash

The Expo template icon is replaced by the app's own: Home's energy ring (lime to mint)
around the protein ring (orange to gold), glowing on the app's dark green. Android gets
an adaptive icon (foreground inside the safe zone, a monochrome layer, the dark green
background). The splash screen shows the rings on the same green (expo-splash-screen).

## 2. Your usuals

- Log food opens with "Your usuals": the meals logged most in the last 35 days, from
  the data Home already has. Up to 8, scrolling sideways; hidden until there is one.
- Grouped by name and portion, ignoring case and spacing. Each log scores 1, plus 1
  more if it was within 2 hours of the time of day now, so breakfast leads in the
  morning. Ties go to the most recent. The newest log gives the numbers and servings.
- One tap logs it again exactly as last time (source 'recent') and goes back to Home
  for the log reaction. Edit the portion from Home if it was different.
- A usual that started as a swap is logged as a plain meal: it is not a new swap.

Done when: the same meal typed differently counts once; the ranking follows the rules;
one tap logs the right numbers.

## 3. Your week

Written when this part starts.
