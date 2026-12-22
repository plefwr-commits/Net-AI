# Net AI: Stage 41, Ship on every push

Every earlier rule still applies (SPEC.md through STAGE40.md).

Until now the server only changed when someone ran the database updates and the Edge
Function deploys by hand. When that step was missed, the app on your phone was ahead of
the server: Ask Coach, Talk to log, Eating out and Recipe from a link quietly fell back to
their offline answers. Stage 41 closes that gap. A GitHub workflow called **Ship** runs on
every push:

| When | What happens |
| --- | --- |
| Any push or pull request | Lint, both type checks (app and Edge Functions) and the full test suite, the same `npm run check` as on a laptop. |
| A push to `stage-1` that passes the checks | **Server:** new files in `supabase/migrations` go to the database, then all 13 Edge Functions deploy. **Web link:** the web app is rebuilt, checked and published to GitHub Pages. |

The server part waits for one secret. Until it is added, Ship skips it and says so on
the run page. Nothing fails because of it.

## Turn it on (about two minutes)

1. **Make a Supabase access token.** In the Supabase dashboard, open your account menu,
   then **Access Tokens**, then **Generate new token**. Name it "GitHub Ship", give it
   access to the Net AI project only, and set two permissions to read and write:
   **Database** (to apply updates) and **Edge Functions** (to deploy them). Copy it: it's
   shown once. When it expires, make a new one and replace the secret.
2. **Save it in GitHub, not anywhere else.** In the GitHub repository, open **Settings**,
   **Secrets and variables**, **Actions**, then **New repository secret**. Name it
   `SUPABASE_ACCESS_TOKEN` and paste the token. GitHub encrypts it, hides it in logs and
   never gives it to pull requests from forks.
3. **Run it once by hand.** Open the **Actions** tab, pick **Ship**, then **Run workflow**
   on `stage-1`. Tick **dry run** the first time: the run page lists the database
   updates it would apply and changes nothing. Run it again without the tick to apply
   them and deploy the functions.

After that, every push to `stage-1` does it on its own.

If **Actions** is turned off for the repository, turn it on under **Settings**,
**Actions**, **General** first.

## What it brings up to date right now

The server was last updated by hand, around Stage 32. So these are most likely waiting
(the dry run shows the exact list):

- Database: the event types for Stages 33 to 39 (coach moves, talk to log, coach nudges,
  eating out, recipe from a link, coach memory). Each one only widens the list of events
  the app may record, so nothing already saved changes.
- Edge Functions: `coach-chat`, `voice-log`, `eating-out` and `recipe-link` have newer code
  than the last hand deploy. Ship deploys all 13 every time, so none can fall behind again.

The Claude key is still set in Supabase, not GitHub: **Edge Functions**, **Secrets**,
`ANTHROPIC_API_KEY`. Set a monthly spend limit on it in the Anthropic console.

## How the database updates stay safe

- **One request per file, all or nothing.** Each file is sent together with the line that
  records it, and Postgres runs them as one transaction. If any statement fails, nothing
  from that file is kept and the run stops there, so the next file never runs on top of a
  half-applied one. Fix the file, push, and Ship picks up from that file.
- **The same history as the Supabase CLI.** Applied files are recorded in
  `supabase_migrations.schema_migrations`, so `supabase migration list` agrees with Ship.
- **A lost reply is not a failure.** If the connection drops after the database finished,
  Ship checks the history before calling it a failure.
- **It won't guess.** If a database already has tables but no history, Ship stops and
  explains. Run it by hand once with **baseline** set to the newest file version already
  applied; those are marked as in place without running.
- **No database password.** It uses the Supabase Management API with the access token, so
  GitHub never needs a direct database connection.

These are tested against real Postgres (PGlite) with every file in `supabase/migrations`:
a fresh database, picking up partway, a broken file (nothing kept, later files not run),
a lost reply, the baseline and the dry run.

## The web link

The build is checked before it goes live: every file the page asks for must be in the
build under `/Net-AI/`, the 404 fallback must be there (links into the app), and the bundle
must know the Supabase project. Then it replaces what's on the `gh-pages` branch. If
nothing changed, nothing is published. The public Supabase URL and publishable key come
from `eas.json`, the same values the phone builds use.

## Files

- `.github/workflows/ship.yml`: the workflow (check, server, web link).
- `scripts/ship/migrations.ts` and `scripts/ship/migrate.ts`: database updates.
  `--dry-run` lists without applying; `--baseline <version>` marks files as in place.
- `scripts/ship/deploy-functions.sh`: deploys each function in `supabase/functions` (folders
  starting with `_` are shared code), up to three tries each, with Supabase CLI 2.122.1.
- `scripts/ship/pages.ts`, `scripts/ship/check-pages.ts` and `scripts/ship/publish-pages.sh`:
  the web link check and publish.
- Tests: `tests/scripts/ship.test.ts`, `tests/scripts/pages.test.ts` and
  `tests/scripts/workflow.test.ts`. The workflow test makes sure the token only appears in
  the server job, is never printed, and that typed-in inputs reach scripts only through
  environment variables.

## Shipping from another branch

Ship changes the server only from `stage-1`, so two branches can never undo each other's
deploys. To ship from `main` after merging, add a repository variable (not a secret)
called `SHIP_BRANCH` set to `main`, under **Settings**, **Secrets and variables**,
**Actions**, **Variables**.
