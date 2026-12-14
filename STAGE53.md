# Net AI: Stage 53, more of the world's food and a Spanish version

Every earlier rule still applies (SPEC.md through STAGE54.md).

Net AI now speaks Spanish, all of it: every screen, Coach and the other AI features,
reminders, the widget, Siri, the report and the share cards. This stage comes in three
parts. Part 1 is the engine and every screen. Part 2 is the built-in content: recipes,
craving flips, eating-out picks, plants and workout ideas, plus the matchers that
read what you type in Spanish.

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
