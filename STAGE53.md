# Net AI: Stage 53, more of the world's food and a Spanish version

Every earlier rule still applies (SPEC.md through STAGE54.md).

Net AI now speaks Spanish, all of it: every screen, Coach and the other AI features,
reminders, the widget, Siri, the report and the share cards. This stage comes in three
parts. Part 1 (below) is the engine and every screen.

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
  translated in part 2.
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
