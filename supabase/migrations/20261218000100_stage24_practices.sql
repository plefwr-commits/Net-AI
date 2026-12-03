-- Net AI, Stage 24: more ways of eating, on top of the diet and what's avoided:
-- kosher, halal, keto, low carb, paleo, Mediterranean, and meats skipped.
-- Recipes and AI suggestions follow them.

alter table public.profiles
  add column practices text[] not null default '{}'
    check (practices <@ array['kosher', 'halal', 'keto', 'low_carb', 'paleo', 'mediterranean', 'no_pork', 'no_beef', 'no_red_meat']::text[]);

