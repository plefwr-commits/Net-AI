-- Net AI, Stage 57: invite friends. Give a month of Plus, get a month.
--
-- Every account (not a guest) gets a private 6-letter invite code. A friend
-- who opens it in their first 2 weeks gets a month of Plus right away. When
-- that friend has logged a meal on 3 different days, the person who invited
-- them gets a month too (up to 6 in all), kept until they start it. Logging
-- is all that counts: never how much was eaten.
--
-- The inviter sees how each friend is getting on (joined, days with a meal up
-- to 3), never a name, a meal or a number from their day. The tables have no
-- API access: everything goes through the functions below.

create table public.invite_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  created_at timestamptz not null default now()
);

-- One row per friend who opened a code: who invited them, and when they got going.
create table public.invites (
  friend_id uuid primary key references auth.users (id) on delete cascade,
  inviter_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  got_going_at timestamptz,
  check (friend_id <> inviter_id)
);
create index invites_inviter_idx on public.invites (inviter_id, joined_at);

-- Months of Plus given, not bought. A friend's gift runs from the moment it's
-- opened; a reward waits (no start) until its owner starts it. Each friend
-- brings one gift and one reward at most, ever.
create table public.plus_gifts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  reason text not null check (reason in ('friend', 'reward')),
  -- 'friend': the person who opened the code. 'reward': the friend who got going.
  -- No reference, so a reward stays when that friend's account goes.
  friend_id uuid not null,
  days smallint not null default 30 check (days between 1 and 90),
  granted_at timestamptz not null default now(),
  starts_at timestamptz,
  ends_at timestamptz,
  check ((starts_at is null) = (ends_at is null)),
  check (ends_at is null or ends_at > starts_at),
  unique (reason, friend_id)
);
create index plus_gifts_user_idx on public.plus_gifts (user_id);

alter table public.invite_codes enable row level security;
alter table public.invites enable row level security;
alter table public.plus_gifts enable row level security;
revoke all on public.invite_codes, public.invites, public.plus_gifts from anon, authenticated;
-- The Edge Functions read gifts to know who is on Plus.
grant select on public.plus_gifts to service_role;

-- Days with a meal, by the app day (it starts at 2am in the meal's time zone).
create or replace function public.invite_days(p_user uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(distinct ((m.logged_at at time zone m.timezone) - interval '2 hours')::date)::integer
    from public.meals m
   where m.user_id = p_user
$$;

-- A friend's code can be opened once, by an account in its first 2 weeks
-- (no meal logged more than 14 days ago).
create or replace function public.invite_can_redeem(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.invites where friend_id = p_user)
     and not exists (select 1 from public.meals where user_id = p_user and logged_at < now() - interval '14 days')
$$;

-- What the phone sees.
create or replace function public.invite_view(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', (select code from public.invite_codes where user_id = p_user),
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object('joined_at', f.joined_at, 'days', f.days, 'got_going_at', f.got_going_at) order by f.joined_at)
        from (select i.joined_at, i.got_going_at,
                     case when i.got_going_at is not null then 3 else least(3, public.invite_days(i.friend_id)) end as days
                from public.invites i
               where i.inviter_id = p_user
               order by i.joined_at desc
               limit 30) f), '[]'::jsonb),
    'gifts', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'reason', g.reason, 'days', g.days, 'granted_at', g.granted_at,
                                          'starts_at', g.starts_at, 'ends_at', g.ends_at) order by g.id)
        from public.plus_gifts g
       where g.user_id = p_user), '[]'::jsonb),
    'invited_at', (select joined_at from public.invites where friend_id = p_user),
    'can_redeem', public.invite_can_redeem(p_user),
    'now', now()
  )
$$;

-- A friend who reaches 3 days with a meal got going: their inviter's month
-- (up to 6 in all), once.
create or replace function public.invite_check(p_friend uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  inviter uuid;
begin
  select inviter_id into inviter from public.invites where friend_id = p_friend and got_going_at is null for update;
  if inviter is null or public.invite_days(p_friend) < 3 then
    return;
  end if;
  update public.invites set got_going_at = now() where friend_id = p_friend;
  if (select count(*) from public.plus_gifts where user_id = inviter and reason = 'reward') < 6 then
    insert into public.plus_gifts (user_id, reason, friend_id, days) values (inviter, 'reward', p_friend, 30)
    on conflict (reason, friend_id) do nothing;
  end if;
  insert into public.events (user_id, event, props, occurred_at) values (inviter, 'invite_got_going', '{}'::jsonb, now());
end $$;

create or replace function public.meals_invite_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.invites where friend_id = new.user_id and got_going_at is null) then
    perform public.invite_check(new.user_id);
  end if;
  return null;
end $$;
create trigger meals_invite_check after insert or update of user_id, logged_at on public.meals
  for each row execute function public.meals_invite_check();

revoke execute on function public.invite_days(uuid) from public, anon, authenticated;
revoke execute on function public.invite_can_redeem(uuid) from public, anon, authenticated;
revoke execute on function public.invite_view(uuid) from public, anon, authenticated;
revoke execute on function public.invite_check(uuid) from public, anon, authenticated;
revoke execute on function public.meals_invite_check() from public, anon, authenticated;

-- The caller's invites, making their code the first time (accounts only:
-- a guest's code would be lost with the phone).
create or replace function public.invite_snapshot() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  guest boolean;
  new_code text;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select is_anonymous into guest from auth.users where id = me;
  if guest is false and not exists (select 1 from public.invite_codes where user_id = me) then
    loop
      select string_agg(substr(alphabet, 1 + floor(random() * 32)::int, 1), '') into new_code from generate_series(1, 6);
      begin
        insert into public.invite_codes (user_id, code) values (me, new_code) on conflict (user_id) do nothing;
        exit;
      exception when unique_violation then
        -- That code is someone else's: draw another.
      end;
    end loop;
  end if;
  return public.invite_view(me);
end $$;

-- Opens a friend's code: a month of Plus starts now.
create or replace function public.redeem_invite(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  clean text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  owner uuid;
  mine uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 57));
  select user_id into owner from public.invite_codes where code = clean;
  if owner is null then raise exception 'invite_not_found'; end if;
  if owner = me then raise exception 'own_code'; end if;
  select inviter_id into mine from public.invites where friend_id = me;
  if mine = owner then return public.invite_view(me); end if;
  if mine is not null then raise exception 'already_redeemed'; end if;
  -- Two people can't open each other's codes.
  if exists (select 1 from public.invites where friend_id = owner and inviter_id = me) then raise exception 'not_allowed'; end if;
  if exists (select 1 from public.meals where user_id = me and logged_at < now() - interval '14 days') then raise exception 'too_late'; end if;
  insert into public.invites (friend_id, inviter_id) values (me, owner);
  insert into public.plus_gifts (user_id, reason, friend_id, days, starts_at, ends_at)
  values (me, 'friend', me, 30, now(), now() + interval '30 days')
  on conflict (reason, friend_id) do nothing;
  -- Someone who already logged on 3 days got going the moment they joined.
  perform public.invite_check(me);
  return public.invite_view(me);
end $$;

-- Starts a month that was waiting. It begins when any month already running ends.
create or replace function public.start_plus_gift(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  gift public.plus_gifts%rowtype;
  begins timestamptz;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 57));
  select * into gift from public.plus_gifts where id = p_id and user_id = me for update;
  if not found then raise exception 'gift_not_found'; end if;
  if gift.starts_at is null then
    select greatest(now(), coalesce(max(ends_at), now())) into begins from public.plus_gifts where user_id = me and ends_at > now();
    update public.plus_gifts
       set starts_at = begins, ends_at = begins + make_interval(days => gift.days)
     where id = p_id;
  end if;
  return public.invite_view(me);
end $$;

revoke execute on function public.invite_snapshot() from public, anon;
revoke execute on function public.redeem_invite(text) from public, anon;
revoke execute on function public.start_plus_gift(bigint) from public, anon;
grant execute on function public.invite_snapshot() to authenticated;
grant execute on function public.redeem_invite(text) to authenticated;
grant execute on function public.start_plus_gift(bigint) to authenticated;

-- A guest who signs in to an account brings a friend's code along (Stage 50's
-- merge, plus the invite and its month).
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
  -- Stage 57: a friend's code the guest opened, and its month, come along
  -- (unless the account opened one too, or the code was the account's own).
  if not exists (select 1 from public.invites where friend_id = p_user)
     and exists (select 1 from public.invites where friend_id = p_guest and inviter_id <> p_user) then
    update public.invites set friend_id = p_user where friend_id = p_guest;
    update public.plus_gifts set user_id = p_user, friend_id = p_user where reason = 'friend' and friend_id = p_guest;
  end if;
  -- The guest's meals count toward getting going now.
  perform public.invite_check(p_user);
end $$;
revoke execute on function public.claim_guest(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_guest(uuid, uuid) to service_role;

-- Stage 57 events: the invite screen opened (from where), the code shared
-- (how), a friend's code opened (from where), a friend got going (from the
-- server, to the inviter), and a waiting month started.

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
    'plus_paid', 'plus_cancelled', 'plus_expired',
    'first_week_started', 'first_week_unlocked', 'first_week_done', 'first_week_skipped',
    'report_opened', 'report_made', 'report_shared', 'report_printed', 'report_visit_set',
    'shortcut_used', 'siri_settings_opened',
    'language_set',
    'comeback_welcomed', 'comeback_done', 'comeback_notes_set',
    'freeze_earned', 'freeze_saved_shown', 'freezes_opened',
    'invite_opened', 'invite_shared', 'invite_redeemed', 'invite_got_going', 'plus_gift_started'
  ));
