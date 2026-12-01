# Net AI: Stage 11, yours, and a Health hub

Every earlier rule still applies (SPEC.md through STAGE10.md): nothing rewards eating
less, never "left/remaining/budget/goal", one amber button per view, Reduce Motion
respected, Progress never shows calories, pregnant or breastfeeding users and under-18s
never see the Pace Dial or the activity picker.

## 1. Make it yours

- The profile gains a **first name** (optional, up to 40 characters, for greetings and
  celebrations; never sent to the AI), **what matters most** (energy, strength, health,
  confidence or performance; optional) and an **eating style**: a diet (everything,
  pescatarian, vegetarian, vegan) and foods to avoid (dairy, gluten, nuts, eggs, fish,
  shellfish, soy). Migration `20261209000100_stage11_personal.sql` (applied live) adds
  the columns with CHECKs, plus the Stage 11 events.
- **Setup** asks for them as cards: the name first ("Hi! What should we call you?", with
  "Nice to meet you, Sam!" after), then the body cards, then what matters most and how
  they eat. All three are optional: the amber button reads "Skip for now" until something
  is picked.
- **Settings** has a Make it yours card at the top (the name, or "Add your name", and a
  summary) that opens the Make it yours screen to change all three. Profiles from before
  Stage 11 see a dismissible "Make Net AI yours" card on Home until they add a name or
  a focus.
- **Home** greets by name and time of day ("Good morning, Sam", "Still up, Sam?") with a
  line for what matters most ("Protein builds strength. Let's feed it."). Level-up, best
  and week cards add the name ("Level 4, Sam!").
- **Cook this** follows the eating style: recipes are tagged with the strictest diet they
  suit and their common allergens (6 plant-based ones added, so every meal has at least
  two for every diet), anything avoided is left out, and the focus orders them (strength:
  most protein first; energy: quickest; performance: most fuel). The day's first pick
  comes from the top three for the focus, and the card says why: "Picked for your
  strength: 42g protein". If nothing fits a meal, it says so and points to More ideas.
- **AI**: What fits next, Meal ideas, Craving Flip and its recipes follow the eating style
  and focus ("They eat vegetarian: every suggestion must be vegetarian. Never include:
  nuts."). The functions read it from the profile on the server (redeployed).

## 2. Health hub

- A **Health** tab (where Ideas was; the Meal ideas deck now opens over the tabs from
  Cook this's More ideas). Titled with the name ("Sam's health"). Everything is worked
  out on the phone from the profile and the logs Home already has (`core/health.ts`).
- Seven cards, each a big number, a status chip (Strong, On the way, Building, Log to see
  it), a bar where there's progress, one plain line about what it means for them, and a
  tap for **How it works**:
  - **Energy your body uses**: at rest (Mifflin-St Jeor, the plan's own formula) and on a
    normal day (with their daily-life factor).
  - **Protein per kg**: the average on days logged this week against the plan's 1.6
    (Lose and Gain) or 1.2 (Maintain); after 65, a line about 1.2 g/kg keeping muscle.
  - **Active minutes**: this week's Power Ups against the WHO's 150, hard minutes
    counting double.
  - **Protein per meal**: meals in the last two weeks with 25g+ protein, and the average.
  - **Eating rhythm**: the usual first and last meal and the eating window, from days
    with two or more meals.
  - **Healthy weight range** for the height (BMI 18.5 to 24.9) and their BMI, neutrally
    ("a rough guide: it can't tell muscle from fat"), never a label; hidden while
    pregnant or breastfeeding, who get a "check with your doctor" line instead.
  - **Water each day**: about 35 ml per kg, plus about 500 ml per hour of today's
    workouts, in cups or liters.
- The order follows what matters most: strength puts protein first, energy the eating
  rhythm, health the active minutes, and so on.

## 3. Health score, water and a personal insight

- The hub opens on a **health score** (0 to 100) in a sweeping ring, with a label
  (Building, On the way, Strong, Thriving) and four habit bars from the last 7 days,
  each worth a quarter: **showing up** (days logged), **protein** (against the plan),
  **moving** (active minutes against 150, hard counting double) and **protein spread**
  (meals with 25g+). How much they eat never counts (a test checks fewer calories with the
  same protein scores the same).
- It names **your quickest win**: the habit with the most room to grow, with ties going
  to what matters most to them ("Your quickest win: a 20-minute Power Up moves your score
  the most.").
- **Water**: the water card has tap-to-fill cups (US units, 237 ml) or glasses (metric,
  250 ml) matching its target; tap a later one to fill up to it, the last full one to
  empty it. Reaching the target: "Hydrated! Nice work.", a haptic and the quest sound
  (`water_logged` once). Kept on the phone per user and day.
- **Home** shows a peek under the rings: "Sam, your health score" with the ring and the
  quickest win; a tap opens the Health tab.
