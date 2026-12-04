-- Net AI, Stage 30: friend crews.
-- A crew is up to 6 friends who joined with a private code. Members see each
-- other's day in broad strokes (logged today, protein progress as a percent,
-- streak, level, season tier, Power Ups and protein days this week), never
-- calories, weight or meals, and send preset cheers (no free text). One crew
-- per person. The tables have no API access: everything goes through the
-- functions below, which check the caller is in the crew.

create table public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 24),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.crew_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  crew_id uuid not null references public.crews (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 20),
  color smallint not null default 0 check (color between 0 and 5),
  joined_at timestamptz not null default now()
);
create index crew_members_crew_idx on public.crew_members (crew_id);

create table public.crew_status (
  user_id uuid primary key references auth.users (id) on delete cascade,
  status jsonb not null check (jsonb_typeof(status) = 'object' and octet_length(status::text) <= 1000),
  updated_at timestamptz not null default now()
);

create table public.crew_cheers (
  id bigint generated always as identity primary key,
  crew_id uuid not null references public.crews (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('high_five', 'fire', 'flex')),
  day date not null,
  created_at timestamptz not null default now(),
  check (from_user <> to_user),
  unique (from_user, to_user, kind, day)
);
create index crew_cheers_to_idx on public.crew_cheers (to_user, created_at desc);

alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
alter table public.crew_status enable row level security;
alter table public.crew_cheers enable row level security;
revoke all on public.crews, public.crew_members, public.crew_status, public.crew_cheers from anon, authenticated;

-- The last one out turns off the lights (leaving, or deleting the account).
create or replace function public.crew_member_gone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.crews c
   where c.id = old.crew_id
     and not exists (select 1 from public.crew_members m where m.crew_id = old.crew_id);
  delete from public.crew_status where user_id = old.user_id;
  return null;
end $$;
create trigger crew_member_gone after delete on public.crew_members
  for each row execute function public.crew_member_gone();

-- What the phone sees: the crew, its members with their day, and the cheers
-- sent to or by the caller in the last 7 days. Null when not in a crew.
create or replace function public.crew_view(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when m.crew_id is null then null else jsonb_build_object(
    'crew', (select jsonb_build_object('id', c.id, 'name', c.name, 'code', c.code) from public.crews c where c.id = m.crew_id),
    'me', p_user,
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', x.user_id, 'display_name', x.display_name, 'color', x.color, 'joined_at', x.joined_at,
        'status', s.status, 'updated_at', s.updated_at) order by x.joined_at)
        from public.crew_members x left join public.crew_status s on s.user_id = x.user_id
       where x.crew_id = m.crew_id), '[]'::jsonb),
    'cheers', coalesce((
      select jsonb_agg(jsonb_build_object('from_user', h.from_user, 'to_user', h.to_user, 'kind', h.kind, 'day', h.day, 'created_at', h.created_at) order by h.created_at desc)
        from public.crew_cheers h
       where h.crew_id = m.crew_id and (h.to_user = p_user or h.from_user = p_user)
         and h.created_at > now() - interval '7 days'), '[]'::jsonb)
  ) end
  from (select (select crew_id from public.crew_members where user_id = p_user) as crew_id) m
$$;
revoke execute on function public.crew_view(uuid) from public, anon, authenticated;

create or replace function public.crew_snapshot() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return public.crew_view(auth.uid());
end $$;

create or replace function public.create_crew(p_name text, p_display_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_code text;
  new_id uuid;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from public.crew_members where user_id = me) then raise exception 'already_in_crew'; end if;
  loop
    select string_agg(substr(alphabet, 1 + floor(random() * 32)::int, 1), '') into new_code from generate_series(1, 6);
    exit when not exists (select 1 from public.crews where code = new_code);
  end loop;
  insert into public.crews (name, code, created_by) values (btrim(p_name), new_code, me) returning id into new_id;
  insert into public.crew_members (user_id, crew_id, display_name, color) values (me, new_id, btrim(p_display_name), 0);
  return public.crew_view(me);
end $$;

create or replace function public.join_crew(p_code text, p_display_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  target uuid;
  members int;
  mine uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select id into target from public.crews where code = upper(btrim(p_code));
  if target is null then raise exception 'crew_not_found'; end if;
  select crew_id into mine from public.crew_members where user_id = me;
  if mine = target then return public.crew_view(me); end if;
  if mine is not null then raise exception 'already_in_crew'; end if;
  perform 1 from public.crews where id = target for update;
  select count(*) into members from public.crew_members where crew_id = target;
  if members >= 6 then raise exception 'crew_full'; end if;
  insert into public.crew_members (user_id, crew_id, display_name, color)
  values (me, target, btrim(p_display_name),
          (select coalesce(min(n), 0) from generate_series(0, 5) n
            where n not in (select color from public.crew_members where crew_id = target)));
  return public.crew_view(me);
end $$;

create or replace function public.leave_crew() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from public.crew_members where user_id = auth.uid();
end $$;

-- The phone's own day, kept to the fields crews show (anything else is dropped).
create or replace function public.push_crew_status(p_status jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  clean jsonb;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from public.crew_members where user_id = me) then return; end if;
  if jsonb_typeof(p_status) <> 'object' then raise exception 'bad_status'; end if;
  clean := jsonb_build_object(
    'date', case when p_status->>'date' ~ '^\d{4}-\d{2}-\d{2}$' then p_status->>'date' end,
    'week', case when p_status->>'week' ~ '^\d{4}-\d{2}-\d{2}$' then p_status->>'week' end,
    'logged', coalesce((p_status->>'logged')::boolean, false),
    'protein_hit', coalesce((p_status->>'protein_hit')::boolean, false));
  clean := clean
    || jsonb_build_object('protein_pct', least(greatest(coalesce((p_status->>'protein_pct')::numeric, 0), 0), 100)::int)
    || jsonb_build_object('streak', least(greatest(coalesce((p_status->>'streak')::numeric, 0), 0), 10000)::int)
    || jsonb_build_object('level', least(greatest(coalesce((p_status->>'level')::numeric, 1), 1), 1000)::int)
    || jsonb_build_object('season_tier', least(greatest(coalesce((p_status->>'season_tier')::numeric, 0), 0), 12)::int)
    || jsonb_build_object('power_ups_week', least(greatest(coalesce((p_status->>'power_ups_week')::numeric, 0), 0), 100)::int)
    || jsonb_build_object('protein_days_week', least(greatest(coalesce((p_status->>'protein_days_week')::numeric, 0), 0), 7)::int);
  insert into public.crew_status (user_id, status, updated_at) values (me, clean, now())
  on conflict (user_id) do update set status = excluded.status, updated_at = excluded.updated_at;
end $$;

-- A preset cheer to a crewmate, once per kind per day. True when it was new.
create or replace function public.send_cheer(p_to uuid, p_kind text, p_day date) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  mine uuid;
  added int;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_day < current_date - 2 or p_day > current_date + 2 then raise exception 'bad_day'; end if;
  select crew_id into mine from public.crew_members where user_id = me;
  if mine is null or p_to = me or not exists (select 1 from public.crew_members where user_id = p_to and crew_id = mine) then
    raise exception 'not_crewmates';
  end if;
  insert into public.crew_cheers (crew_id, from_user, to_user, kind, day) values (mine, me, p_to, p_kind, p_day)
  on conflict do nothing;
  get diagnostics added = row_count;
  return added = 1;
end $$;

revoke execute on function public.crew_snapshot(), public.create_crew(text, text), public.join_crew(text, text),
  public.leave_crew(), public.push_crew_status(jsonb), public.send_cheer(uuid, text, date) from public, anon;
grant execute on function public.crew_snapshot(), public.create_crew(text, text), public.join_crew(text, text),
  public.leave_crew(), public.push_crew_status(jsonb), public.send_cheer(uuid, text, date) to authenticated;
grant select, insert, update, delete on public.crews, public.crew_members, public.crew_status, public.crew_cheers to service_role;

create or replace function public.claim_guest(p_guest uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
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
end $$;
revoke execute on function public.claim_guest(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_guest(uuid, uuid) to service_role;

-- Stage 30 events.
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
    'crew_viewed', 'crew_created', 'crew_joined', 'crew_left', 'crew_cheer_sent', 'crew_invite_shared'
  ));
