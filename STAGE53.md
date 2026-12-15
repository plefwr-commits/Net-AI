# Net AI: Stage 53, more of the world's food and a Spanish version

Every earlier rule still applies (SPEC.md through STAGE54.md).

Net AI now speaks Spanish, all of it: every screen, Coach and the other AI features,
reminders, the widget, Siri, the report and the share cards. This stage comes in three
parts. Part 1 is the engine and every screen. Part 2 is the built-in content: recipes,
craving flips, eating-out picks, plants and workout ideas, plus the matchers that
read what you type in Spanish. Part 3 brings more of the world's food: food search in
Spanish, world dishes, the kitchens you love, and new recipes, cravings and places to
eat from around the world.

## Part 1: every screen in Spanish

### Picking the language

Settings > Preferences > **Idioma / Language** has three choices: Automatic (follows
the phone, the default), English and Español. Switching redraws the app in place:
you stay on Settings and a "¡Listo! Net AI ahora habla español." note fades in. On
iPhone, Settings > Net AI > Language works too (per-app language, iOS 16+), and
Automatic follows it.

### What speaks Spanish

- **Every screen**: Home, Progress, Health, You, logging, Talk to log, Coach,
  Chef mode, Quests, Seasons, Wrapped, crews, Plus, the report, privacy and terms,
  setup, and every error and empty state. Dates, weekdays and times are written the
  Spanish way ("Lunes 14 de diciembre", "9 ene", "12:30 p. m.").
- **The AI** (Coach, Talk to log, photo scans, Meal ideas, What fits, eating out,
  recipe links, swaps, workout ideas) answers in Spanish. Spanish answers get a
  quarter more room, since Spanish runs longer than English.
- **Coach understands Spanish**: hard moments ("no quiero comer", "tuve un
  atracón", "odio mi cuerpo"), GLP-1 dose questions, cycle and recovery talk,
  "¿Qué como en Chipotle?" and what it should remember ("soy alérgica al camarón",
  "me encanta el aguacate"). The same safety answers come back in Spanish.
- **Speech**: Talk to log listens in Spanish (es-US) and Chef mode reads steps aloud in
  Spanish.
- **Reminders, the widget and Siri** switch as soon as the language does: reminders
  already set are cleared and set again in the new language.
- **Siri and the watch**: Spanish phrases ("Cómo va mi proteína en Net AI",
  "Registra un clásico en Net AI") and Spanish answers, along with the camera,
  microphone and Health permission questions. These need a new build.

### Words we chose

Neutral Latin American and US Spanish, with tú. Usuals are "clásicos", Settings is
"Ajustes", Talk to log is "Habla para registrar", Plan my day is "Planea mi día".
The same rules hold as in English, guarded by tests: no "te quedan", "restantes",
"presupuesto", "metas", "comer menos" or "te saltaste", no "sin culpa", "trampa" or
"comida mala", and no Spain-only words (zumo, patatas, vosotros).

### Still in English

- Food names you logged, saved recipes and anything Coach already wrote stay in the
  language they were written in.
- The built-in recipes, craving flips, eating-out picks, plants and workout ideas are
  translated in part 2 (below).
- The watch's first-run line ("Open Net AI once...") stays in English: the watch
  target can't carry translations yet.

### Before launch

- **988 in Spanish**: the Find support page says "Para español, oprime 2." Check this
  with the 988 Lifeline before launch, along with the other helplines.
- **Server**: the AI answers in Spanish once the Edge Functions are deployed (CI does it
  once `SUPABASE_ACCESS_TOKEN` is set in GitHub).

### How it fits together

- `src/copy/languageState.ts` holds the language. `src/copy/language.ts` fills it from
  the phone (expo-localization) and the saved choice.
- `copy` (`src/copy/en-US.ts`) is a live view: it reads the Spanish copy in
  `src/copy/es/` when the language is Spanish, falling back to English for anything
  missing. `tests/guards/spanishCopy.test.ts` checks that every English string has a
  Spanish match and that the rules above hold.
- The root layout redraws everything on a change of language.
- Every AI call sends `lang`. On the server, `_shared/core/aiLanguage.ts` adds the
  Spanish rules to the prompt.
- `languages/es.json` (iOS and Android strings), `languages/siri-es.json` and
  `plugins/siriSpanish.js` (Siri phrases) are turned into native files at build time.

## Part 2: the built-in content in Spanish

### What switches over

- **Cook this recipes** (268 lines): names, hooks, ingredients and every step, so
  Chef mode reads them aloud in Spanish too. Measures use "cda" and "cdta", and
  "medida" for a scoop.
- **Craving Flip** (383 lines): the cravings ("Hamburguesa", "Tacos", "Helado"),
  every flip, its ingredients, steps and the reason it works.
- **Eating out** (302 lines): the cuisines ("Mexicana", "Italiana"), each pick, its
  power-ups and why it fits.
- **Plant garden**: about 150 plant names and the easy adds ("Picado sobre tacos o
  arroz").
- **Workout ideas** (124 lines): names, hooks and every move ("Lagartijas (con
  rodillas se vale)", "40 seg", "12 por lado").
- **Coach's food moves**: the foods Coach suggests by name.

Switching languages switches all of it in place, the same as the screens. Anything
you saved (a recipe in your cookbook, a meal you logged) stays as you saved it.

### Spanish words count too

The parts of the app that read food and workouts now understand Spanish:

- **Plant garden**: "tacos de frijoles con aguacate" grows beans and avocado.
  Sauces are read with care: "salsa verde" counts chili, onion and cilantro, "salsa
  alfredo" counts nothing, and juice ("jugo de naranja") counts the fruit with only a
  sliver of its fiber.
- **Shopping list**: Spanish lines land in the right aisle ("pechuga de pollo" in
  Carne, pescado y tofu, "frijoles negros enlatados" in Despensa, "espinacas
  congeladas" in Congelados), and amounts like "2 tazas", "1 cda" and "½ libra" are
  understood.
- **Protein per dollar and Cart Run**: the same price and search for a Spanish line as
  for its English twin.
- **Workouts you describe**: "corrí 5 km en 30 minutos", "hice pesas una hora" or
  "nadé media hora y luego 20 minutos de yoga" are read as a run, weights, and a swim
  plus yoga, with the time, distance and effort.
- **Craving Flip and Coach**: "tengo antojo de hamburguesa", "unos hot cakes" and
  "algo de comida china" find the right flip, cuisine or Coach move.
- **The app learns from you**: what you log in Spanish ("tacos de pollo con salsa",
  "huevos revueltos con jamón", "ensalada de atún") counts toward the proteins and
  kitchens it learns you like.

### Words we chose

The same rules as part 1, plus a few for food: "limón verde" for lime and "limón
amarillo" for lemon, "plátano" for banana, "frutos rojos" for berries, "crema de
cacahuate" for peanut butter, "chícharo" for pea, "tazón" for bowl. No Spain-only words
(zumo, patatas, melocotón, judías).

### How it fits together

- `supabase/functions/_shared/core/contentLanguage.ts` holds the content language.
  `speaking(item, fields, dict)` wraps a built-in item so the named fields read in
  Spanish when the language is Spanish. `english(item)` gives back the English item,
  which is what the matchers, the saved data and the server read.
- The Spanish text lives next to each list in `_shared/core/es/` (`recipes.ts`,
  `flips.ts`, `eatingOut.ts`, `plants.ts`, `workouts.ts`, `coachFoods.ts`), keyed by
  the English text. Spanish food words for the matchers are in `es/foodWords.ts`.
- Matching folds accents away ("salmón" and "salmon" match the same), and Spanish
  phrases put the main word first ("pechuga de pollo"), so the Spanish aisle match
  reads the first food word where English reads the last.
- `tests/guards/spanishContent.test.ts` checks that every built-in line has Spanish,
  that no translation is unused, that the same English always gets the same Spanish,
  that numbers carry over, and the banned words. `tests/core/spanishMatchers.test.ts`
  checks the Spanish matching above.

## Part 3: more of the world's food

### Food search in Spanish, and world dishes

- **Search by the Spanish name**: "plátano", "platano" and "plátanos" all find
  bananas. Search folds accents and case, skips little words ("de", "con", "with")
  and reads plurals both ways.
- **Spanish names on the food list**: about 100 everyday foods have a Spanish name that
  shows when the app is in Spanish ("Frijoles refritos", "Queso cotija", "Piña").
  Every other food on the USDA list gets Spanish words for the English words in its
  name, so it can be found in Spanish too. Portions read in Spanish ("1 taza", "1
  pieza").
- **World dishes the USDA list lacks**: about 100 dishes from Latin America, the
  Caribbean, Asia, Africa and the Middle East (pupusas, arroz con pollo, pozole,
  jollof rice, bibimbap, pho, shawarma and more). Their numbers are estimates for a
  typical recipe, so logging one says "Estimate. Adjust if needed.", in search and in
  Talk to log.
- **Talk to log in Spanish without the AI**: when the AI can't answer, the
  food-list fallback now reads Spanish numbers ("dos", "media"), measures ("una
  taza", "un plato"), fillers ("me comí", "y luego") and dishes ("arroz con pollo").

### Kitchens you love

A new card at the end of setup, and a section in Settings > Make it yours: "Which
kitchens do you love?" Pick any of 13 (Mexican, Latin American, Caribbean, Italian,
Greek and Mediterranean, Middle Eastern, African, Indian, Chinese, Japanese, Korean,
Thai, Viet and Filipino, American classics). Each tile names three dishes. Picking one
stamps it with a checkmark and the food passport counts your stamps.

It is a leaning, never a rule. Nothing is ever hidden because of it. What it changes:

- **Cook this** puts recipes from loved kitchens first and says why ("From a kitchen
  you love: Mexican").
- **Craving Flip** puts cravings from loved kitchens first, with a heart.
- **Eating out** puts those places first, with a heart.
- **Coach and the other AI features** hear about them and lean that way, while still
  fitting your diet, what you avoid and your practices.

Settings shows your kitchens on the Make it yours card. If the database update hasn't
reached the server yet, the app keeps your kitchens on the phone and saves everything
else as before.

### More from the world's kitchens

- **Cook this**: 19 new recipes, so every kitchen has at least two: huevos rancheros,
  an arepa breakfast, mangú, shakshuka, chicken shawarma, lemongrass chicken noodles,
  shrimp ceviche tostadas, a tandoori chicken wrap, egg fried rice, gochujang chicken
  lettuce wraps, beef bibimbap, teriyaki salmon, jerk chicken with rice and peas,
  Peruvian chicken with green sauce, chicken adobo, chicken jollof rice, chickpea and
  tofu masala, a street corn cup and spicy tuna rice cakes. Each is priced for
  protein per dollar.
- **Craving Flip**: six new cravings, ramen, orange chicken, curry, empanadas, pad
  thai and gyro, each with three flips (one vegan). The grid is now 20 tiles and the
  collection 60 flips. Typing "pho", "General Tso's", "tikka masala", "samosas",
  "pad see ew" or "shawarma" (or "sopa de fideo", "pollo a la naranja", "unas
  salteñas") finds them.
- **Eating out**: four new kinds of places, Korean, Pho (Vietnamese), Caribbean and
  Latin, five high-protein orders each. "Korean BBQ", "Bonchon", "the pho place", "a
  Jamaican spot", "Peruvian chicken" and "la pupusería" find them.

Everything new is in English and Spanish.

### Before launch

- The two database updates (world foods and kitchens) reach the server through CI only
  once the `SUPABASE_ACCESS_TOKEN` secret is set in GitHub. Until then, search works
  as before and kitchens stay on the phone.
- World dish numbers are estimates for a typical recipe (food list source
  `net_ai_world`). The app marks them as estimates when they are logged.

### How it fits together

- `supabase/functions/_shared/core/kitchens.ts`: the 13 kitchens, `lovedFirst` (a
  stable sort, so nothing is dropped), and the line the AI hears.
- `supabase/migrations/20270106000300_stage53_kitchens.sql` adds `profiles.kitchens`.
  `src/profile/profileApi.ts` falls back to the columns before it if the server
  doesn't have the column yet.
- Recipes, cravings and eating-out places carry `kitchens`, and
  `recipesFor`, `cravingsInOrder` and `cuisinesInOrder` order by them.
- `scripts/foods/world.ts` holds the world dishes and Spanish names, and
  `scripts/build-world-foods.ts` writes
  `supabase/migrations/20270106000200_stage53_world_foods.sql` from it.
- `tests/core/kitchens.test.ts` checks that every kitchen has dishes of its own and
  that loved kitchens only ever reorder. The Spanish content guard covers every new
  line.

