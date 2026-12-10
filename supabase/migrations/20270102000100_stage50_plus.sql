-- Net AI, Stage 50: Net AI Plus, one subscription whose price drops every
-- month someone stays ($9.99, $8.99, ... down to $4.99 from month 6 on).
--
-- RevenueCat tells the plus-webhook Edge Function about every purchase,
-- renewal and cancellation. The webhook keeps one row per person here: whether
-- Plus is on, which price step they're billed at, a price drop they claimed
-- (it starts at their next renewal), and how many months they've paid. Paid
-- months never reset, so someone who leaves and comes back starts at the
-- price they earned. People can read their own row; only the server writes.

create table public.plus_subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  active boolean not null default false,
  step smallint check (step between 1 and 6),
  pending_step smallint check (pending_step between 1 and 6),
  months_paid integer not null default 0 check (months_paid >= 0),
  -- Months paid at each step, step 1 first (for "saved so far").
  step_months integer[] not null default '{0,0,0,0,0,0}' check (cardinality(step_months) = 6),
  trial boolean not null default false,
  will_renew boolean not null default false,
  expires_at timestamptz,
  store text check (store is null or char_length(store) <= 40),
  last_event_ms bigint not null default 0,
  -- Goes up by one on every write, so two webhook calls at once can't
  -- overwrite each other: the second one's save misses and RevenueCat retries it.
  version integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.plus_subscriptions enable row level security;
revoke all on public.plus_subscriptions from anon, authenticated;
create policy plus_subscriptions_read_own on public.plus_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.plus_subscriptions to authenticated;
grant select, insert, update, delete on public.plus_subscriptions to service_role;

-- Every webhook event once: RevenueCat retries, and a retry must not count a
-- month twice. Only RevenueCat's event id and type are kept (nothing about the
-- person), and only the server reads or writes it.
create table public.plus_events (
  id text primary key check (char_length(id) between 1 and 200),
  type text not null check (char_length(type) between 1 and 60),
  received_at timestamptz not null default now()
);

alter table public.plus_events enable row level security;
revoke all on public.plus_events from anon, authenticated;
grant select, insert, delete on public.plus_events to service_role;

-- A guest who signs in to an account they already had brings their Plus along.
-- The account keeps the live subscription and whichever paid more months.
create or replace function public.claim_guest(p_guest uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  g public.plus_subscriptions%rowtype;
  a public.plus_subscriptions%rowtype;
begin
  if p_guest = p_user then
    raise exception 'claim_guest: same user';
  end if;
  -- The same lock reserve_ai_action takes, so usage can't race the merge.
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));

  insert into public.profiles
  select (jsonb_populate_record(null::public.profiles, to_jsonb(p) || jsonb_build_object('id', p_user))).*
    from public.profiles p
   where p.id = p_guest
  on conflict (id) do nothing;

  update public.swaps set user_id = p_user where user_id = p_guest;
  update public.meals set user_id = p_user where user_id = p_guest;
  update public.workouts set user_id = p_user where user_id = p_guest;
  update public.events set user_id = p_user where user_id = p_guest;

  insert into public.milestones (user_id, milestone_key, shown_at)
  select p_user, milestone_key, shown_at from public.milestones where user_id = p_guest
  on conflict do nothing;
  insert into public.moments_seen (user_id, kind, period_key, seen_at)
  select p_user, kind, period_key, seen_at from public.moments_seen where user_id = p_guest
  on conflict do nothing;
  insert into public.streak_freezes (user_id, week_start, used_on)
  select p_user, week_start, used_on from public.streak_freezes where user_id = p_guest
  on conflict do nothing;
  insert into public.coach_shown (user_id, date, template_key, shown_at)
  select p_user, date, template_key, shown_at from public.coach_shown where user_id = p_guest
  on conflict do nothing;
  insert into public.ai_usage (user_id, usage_date, count)
  select p_user, usage_date, count from public.ai_usage where user_id = p_guest
  on conflict (user_id, usage_date) do update set count = public.ai_usage.count + excluded.count;
  -- Stage 17: the guest's cookbook comes along (a recipe saved on either stays saved).
  insert into public.cookbook (user_id, slug, recipe, saved, updated_at)
  select p_user, slug, recipe, saved, updated_at from public.cookbook where user_id = p_guest
  on conflict (user_id, slug) do update set saved = public.cookbook.saved or excluded.saved;
  update public.cookbook_cooks set user_id = p_user where user_id = p_guest;
  -- Stage 30: the guest's crew comes along, unless the account is already in one.
  if not exists (select 1 from public.crew_members where user_id = p_user) then
    update public.crew_members set user_id = p_user where user_id = p_guest;
    update public.crew_cheers set from_user = p_user where from_user = p_guest;
    update public.crew_cheers set to_user = p_user where to_user = p_guest;
    delete from public.crew_status where user_id = p_user;
    update public.crew_status set user_id = p_user where user_id = p_guest;
  end if;
  -- Stage 50: the guest's Plus comes along.
  select * into g from public.plus_subscriptions where user_id = p_guest;
  if found then
    select * into a from public.plus_subscriptions where user_id = p_user;
    if not found then
      update public.plus_subscriptions set user_id = p_user, version = version + 1, updated_at = now() where user_id = p_guest;
    else
      if g.active and not a.active then
        update public.plus_subscriptions
           set active = g.active, step = g.step, pending_step = g.pending_step, trial = g.trial,
               will_renew = g.will_renew, expires_at = g.expires_at, store = g.store,
               last_event_ms = greatest(a.last_event_ms, g.last_event_ms), version = version + 1, updated_at = now()
         where user_id = p_user;
      end if;
      if g.months_paid > a.months_paid then
        update public.plus_subscriptions set months_paid = g.months_paid, step_months = g.step_months, version = version + 1, updated_at = now()
         where user_id = p_user;
      end if;
    end if;
  end if;
end $$;
revoke execute on function public.claim_guest(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_guest(uuid, uuid) to service_role;

-- Stage 50 events: the paywall seen or passed on, Plus started, a price drop
-- claimed, purchases restored, and from the webhook each paid month, a
-- cancellation and an end. Never a price paid or anything about the store account.

alter table public.events drop constraint events_event_check;
alter table public.events
  add constraint events_event_check check (event in (
    'setup_done', 'setup_blocked_age', 'meal_logged', 'what_fits_opened', 'swap_opened',
    'swap_made', 'protein_target_hit', 'milestone_shown', 'streak_freeze_used', 'recap_viewed',
    'reminder_scheduled', 'reminder_opened', 'ai_limit_hit', 'guest_scan_used', 'signup_done',
    'underfueled_nudge_shown', 'account_deleted',
    'pace_card_shown', 'pace_card_dismissed', 'pace_set', 'pace_changed', 'target_weight_set',
    'target_weight_rejected', 'target_reached', 'checkin_shown', 'checkin_log_tapped',
    'checkin_dismissed', 'coach_line_shown', 'reminder_slot_detected',
    'activity_level_set', 'workout_logged', 'workout_deleted', 'burn_share_changed',
    'meal_ideas_opened', 'meal_ideas_dealt', 'meal_idea_logged',
    'progress_viewed',
    'day_orb_opened', 'home_style_set', 'theme_set', 'level_up',
    'quest_done', 'quests_all_done', 'badge_earned',
    'progress_shared', 'week_challenge_done',
    'personal_set', 'health_viewed', 'health_detail_opened', 'water_logged',
    'shopping_added', 'shopping_done',
    'day_recap_viewed', 'workout_ideas_made', 'workout_idea_done',
    'plan_filled', 'plan_shopped',
    'day_checkin_done', 'day_mission_done',
    'health_connected', 'health_steps_done',
    'wrapped_viewed', 'wrapped_shared',
    'season_viewed', 'season_tier_reached',
    'calorie_view_set',
    'crew_viewed', 'crew_created', 'crew_joined', 'crew_left', 'crew_cheer_sent', 'crew_invite_shared',
    'grocery_store_set', 'cart_run_started', 'cart_run_done',
    'coach_opened', 'coach_asked', 'coach_action_tapped',
    'coach_move_used', 'coach_vibe_set', 'coach_quiz_done',
    'voice_started', 'voice_parsed', 'voice_logged',
    'coach_nudge_scheduled', 'coach_nudges_set', 'coach_stop_opened', 'coach_stop_logged',
    'eating_out_opened', 'eating_out_read', 'eating_out_logged',
    'recipe_link_opened', 'recipe_link_read', 'recipe_link_saved', 'recipe_link_cooked',
    'coach_memory_saved', 'coach_memory_forgotten', 'coach_memory_set', 'coach_memory_opened',
    'coach_notes_viewed', 'coach_experiment_started', 'coach_experiment_done',
    'garden_opened', 'garden_stage',
    'feel_checked', 'lab_opened', 'lab_started', 'lab_result',
    'numbers_off_set', 'fullness_checked', 'care_shown', 'care_action', 'support_opened', 'support_contact',
    'plus_viewed', 'plus_declined', 'plus_started', 'plus_price_claimed', 'plus_restored',
    'plus_paid', 'plus_cancelled', 'plus_expired'
  ));
