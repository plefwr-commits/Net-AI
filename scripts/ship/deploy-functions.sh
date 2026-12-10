#!/usr/bin/env bash
# Deploys every Edge Function in supabase/functions. Folders that start with _
# hold shared code and are bundled into each function, not deployed alone.
#
#   SUPABASE_ACCESS_TOKEN=... SUPABASE_PROJECT_REF=... bash scripts/ship/deploy-functions.sh
#
# --use-api bundles on Supabase's side, so no Docker is needed.
set -euo pipefail

: "${SUPABASE_ACCESS_TOKEN:?Set SUPABASE_ACCESS_TOKEN}"
: "${SUPABASE_PROJECT_REF:?Set SUPABASE_PROJECT_REF}"
cli="${SUPABASE_CLI:-supabase@2.122.1}"
summary="${GITHUB_STEP_SUMMARY:-/dev/null}"
wait_s="${SHIP_RETRY_WAIT:-10}"
# Called by another service, not the app, so there's no Supabase sign-in token
# to check: these check their own secret instead (Stage 50: RevenueCat).
no_jwt=" plus-webhook "

deployed=()
for dir in supabase/functions/*/; do
  name="$(basename "$dir")"
  if [[ "$name" == _* || ! -f "$dir/index.ts" ]]; then continue; fi
  flags=()
  if [[ "$no_jwt" == *" $name "* ]]; then flags+=(--no-verify-jwt); fi
  for attempt in 1 2 3; do
    echo "Deploying $name (try $attempt)"
    if npx --yes "$cli" functions deploy "$name" --project-ref "$SUPABASE_PROJECT_REF" --use-api --import-map supabase/functions/deno.json ${flags[@]+"${flags[@]}"}; then
      deployed+=("$name")
      break
    fi
    if [[ "$attempt" == 3 ]]; then
      { echo "### Edge Functions"; echo; echo "$name did not deploy after 3 tries. Deployed before it: ${deployed[*]:-none}"; echo; } >> "$summary"
      exit 1
    fi
    sleep $((attempt * wait_s))
  done
done

{
  echo "### Edge Functions"
  echo
  echo "Deployed all ${#deployed[@]}: ${deployed[*]}"
  echo
} >> "$summary"
echo "Deployed ${#deployed[@]} functions"
