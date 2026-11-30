-- Net AI, Stage 1 tables.
--
-- Every user table references auth.users with ON DELETE CASCADE: deleting the
-- auth user (Delete account) deletes every row they own.
-- Everything is stored in metric. Meals store a UTC instant plus the IANA
-- timezone they were logged in; days are bucketed in the device's current zone.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  goal text not null check (goal in ('lose', 'maintain', 'gain')),
  sex text not null check (sex in ('female', 'male', 'prefer_not_to_say')),
  birth_date date not null,
  height_cm numeric(5, 1) not null check (height_cm between 100 and 250),
  weight_kg numeric(5, 1) not null check (weight_kg between 30 and 350),
  unit_preference text not null default 'imperial' check (unit_preference in ('imperial', 'metric')),
  pregnant_or_breastfeeding boolean not null default false,
  reminder_enabled boolean not null default true,
  -- Share of workout burn added to the max. Not used in Stage 1.
  burn_share smallint not null default 50 check (burn_share between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lose_not_while_pregnant check (not (pregnant_or_breastfeeding and goal = 'lose')),
  constraint pregnancy_not_for_male check (not (pregnant_or_breastfeeding and sex = 'male'))
);

-- ---------------------------------------------------------------- swaps
create table public.swaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  craving text not null check (char_length(craving) between 1 and 120),
  -- Estimate for the craving itself, used by "Just log the original".
  original jsonb not null,
  -- Exactly 3 options: {name, gain_line, portion, calories, protein_g, fiber_g}.
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 3),
  -- Recipe cache, filled when a card is tapped: {"0": {ingredients, steps}, ...}.
  recipes jsonb not null default '{}'::jsonb,
  -- Set by a trigger when a swap option's meal is logged; cleared if that meal is deleted.
  chosen_option smallint check (chosen_option between 0 and 2),
  meal_id uuid,
  created_at timestamptz not null default now()
);
create index swaps_user_created_idx on public.swaps (user_id, created_at desc);

-- ---------------------------------------------------------------- meals
create table public.meals (
  -- Generated on the phone, so a retried save can never create a duplicate.
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  food_name text not null check (char_length(food_name) between 1 and 120),
  -- One serving, e.g. "1 bowl (350 g)". Editing a portion changes `servings`.
  portion text not null check (char_length(portion) between 1 and 80),
  servings numeric(4, 2) not null default 1 check (servings > 0 and servings <= 20),
  calories_per_serving integer not null check (calories_per_serving between 0 and 5000),
  protein_g_per_serving numeric(6, 1) not null check (protein_g_per_serving between 0 and 500),
  calories integer generated always as (round(calories_per_serving * servings)::integer) stored,
  protein_g numeric(7, 1) generated always as (round(protein_g_per_serving * servings, 1)) stored,
  -- Protein when first logged; set by trigger, never changed. Rewards count
  -- least(protein_g, protein_g_at_log), so editing a portion up never earns one.
  protein_g_at_log numeric(7, 1) not null,
  is_estimate boolean not null,
  source text not null check (source in ('photo', 'search', 'barcode', 'swap', 'what_fits', 'idea')),
  swap_id uuid references public.swaps (id) on delete set null,
  -- Which swap card was logged; null with a swap_id means "Just log the original".
  swap_option smallint check (swap_option between 0 and 2),
  logged_at timestamptz not null,
  timezone text not null check (char_length(timezone) between 1 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint swap_fields_only_for_swaps check (source = 'swap' or (swap_id is null and swap_option is null))
);
create index meals_user_logged_idx on public.meals (user_id, logged_at desc);
create index meals_swap_idx on public.meals (swap_id) where swap_id is not null;

alter table public.swaps
  add constraint swaps_meal_id_fkey foreign key (meal_id) references public.meals (id) on delete set null;

-- ---------------------------------------------------------------- ai_usage
-- Guests are Supabase anonymous users, so user_id is the guest id too.
-- Guest limit: sum of all rows. Signed-in limit: the row for today.
create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  usage_date date not null,
  count integer not null default 0 check (count >= 0),
  primary key (user_id, usage_date)
);

-- ---------------------------------------------------------------- milestones
-- A row means the milestone has been shown. The key list has no calorie milestone.
create table public.milestones (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  milestone_key text not null check (milestone_key in (
    'first_meal', 'first_protein_hit', 'protein_3_in_week', 'first_swap',
    'swaps_10', 'meals_50', 'streak_7', 'streak_30'
  )),
  shown_at timestamptz not null default now(),
  primary key (user_id, milestone_key)
);

-- ---------------------------------------------------------------- moments_seen
-- Once-per-day and once-per-week flags that are not milestones.
create table public.moments_seen (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('protein_win', 'weekly_recap', 'underfueled_nudge')),
  -- The day, or the Monday of the recap week.
  period_key date not null,
  seen_at timestamptz not null default now(),
  primary key (user_id, kind, period_key),
  constraint recap_keyed_by_monday check (kind <> 'weekly_recap' or extract(isodow from period_key) = 1)
);

-- ---------------------------------------------------------------- streak_freezes
create table public.streak_freezes (
  user_id uuid not null references auth.users (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  used_on date not null,
  primary key (user_id, week_start),
  constraint used_inside_week check (used_on >= week_start and used_on < week_start + 7)
);

-- ---------------------------------------------------------------- workouts
-- Created empty for later (workout burn). Not used in Stage 1.
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  activity text not null,
  duration_min integer check (duration_min > 0),
  burn_low integer check (burn_low >= 0),
  burn_high integer check (burn_high >= 0),
  burn_logged integer check (burn_logged >= 0),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- events
-- Analytics, written in batches by track(). setup_blocked_age is written with
-- no user id and no props, so nothing about the person is kept.
create table public.events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete cascade,
  event text not null check (event in (
    'setup_done', 'setup_blocked_age', 'meal_logged', 'what_fits_opened', 'swap_opened',
    'swap_made', 'protein_target_hit', 'milestone_shown', 'streak_freeze_used', 'recap_viewed',
    'reminder_scheduled', 'reminder_opened', 'ai_limit_hit', 'guest_scan_used', 'signup_done',
    'underfueled_nudge_shown', 'account_deleted'
  )),
  props jsonb not null default '{}'::jsonb check (jsonb_typeof(props) = 'object'),
  occurred_at timestamptz not null,
  received_at timestamptz not null default now()
);
create index events_event_received_idx on public.events (event, received_at desc);

-- ---------------------------------------------------------------- foods
-- Reference data for text search, loaded from USDA FoodData Central
-- (public domain). No user data.
create table public.foods (
  id integer primary key,
  name text not null,
  kcal_per_100g numeric(6, 1) not null check (kcal_per_100g >= 0),
  protein_g_per_100g numeric(5, 1) not null check (protein_g_per_100g >= 0),
  -- Household portions, default first: [{"label": "1 cup, chopped", "grams": 150}, ...]
  portions jsonb not null default '[]'::jsonb check (jsonb_typeof(portions) = 'array'),
  data_source text not null
);
create index foods_name_trgm_idx on public.foods using gin (name extensions.gin_trgm_ops);
