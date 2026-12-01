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

Written when this part starts.

## 3. Health score, water and a personal insight

Written when this part starts.
