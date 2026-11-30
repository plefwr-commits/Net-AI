-- Net AI, Stage 2: target weight and pace, morning check-in, coach line, new events.

-- ---------------------------------------------------------------- profiles
alter table public.profiles
  add column target_weight_kg numeric(5, 1),
  add column pace text not null default 'steady' check (pace in ('relaxed', 'steady', 'fast')),
  add column pace_card_dismissed boolean not null default false;

-- Server backstop for the target weight limits (the app checks first).
-- Lose: below current weight and BMI 18.5 or higher. Gain: above current weight
-- and BMI 30 or lower. Never for Maintain, or while pregnant or breastfeeding.
-- A save that would leave the target out of range is rejected, so the app fixes
-- the target in the same save (target reached: goal becomes maintain and the
-- target is cleared).
alter table public.profiles
  add constraint target_weight_valid check (
    target_weight_kg is null or (
      not pregnant_or_breastfeeding and (
        (goal = 'lose' and target_weight_kg < weight_kg
          and target_weight_kg / power(height_cm / 100, 2) >= 18.5)
        or
        (goal = 'gain' and target_weight_kg > weight_kg
          and target_weight_kg / power(height_cm / 100, 2) <= 30)
      )
    )
  );

-- ---------------------------------------------------------------- moments_seen
alter table public.moments_seen drop constraint moments_seen_kind_check;
alter table public.moments_seen
  add constraint moments_seen_kind_check check (kind in ('protein_win', 'weekly_recap', 'underfueled_nudge', 'checkin'));

-- ---------------------------------------------------------------- coach_shown
-- The one coach line per app day (the app day starts at 2am local).
create table public.coach_shown (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  template_key text not null check (template_key in (
    'protein_days', 'best_protein_meal', 'lunch_rhythm', 'swaps',
    'streak', 'protein_breakfast', 'total_meals', 'top_protein_food'
  )),
  shown_at timestamptz not null default now(),
  primary key (user_id, date)
);

alter table public.coach_shown enable row level security;
revoke all on public.coach_shown from anon, authenticated;
grant select, insert on public.coach_shown to authenticated;
create policy coach_shown_select_own on public.coach_shown for select to authenticated using (user_id = auth.uid());
create policy coach_shown_insert_own on public.coach_shown for insert to authenticated with check (user_id = auth.uid());

-- ---------------------------------------------------------------- events
alter table public.events drop constraint events_event_check;
alter table public.events
  add constraint events_event_check check (event in (
    'setup_done', 'setup_blocked_age', 'meal_logged', 'what_fits_opened', 'swap_opened',
    'swap_made', 'protein_target_hit', 'milestone_shown', 'streak_freeze_used', 'recap_viewed',
    'reminder_scheduled', 'reminder_opened', 'ai_limit_hit', 'guest_scan_used', 'signup_done',
    'underfueled_nudge_shown', 'account_deleted',
    'pace_card_shown', 'pace_card_dismissed', 'pace_set', 'pace_changed', 'target_weight_set',
    'target_weight_rejected', 'target_reached', 'checkin_shown', 'checkin_log_tapped',
    'checkin_dismissed', 'coach_line_shown', 'reminder_slot_detected'
  ));
