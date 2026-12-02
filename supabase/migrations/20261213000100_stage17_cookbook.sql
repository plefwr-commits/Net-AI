-- Net AI, Stage 17: your cookbook.
-- Every recipe saved (the heart) or cooked in Chef mode is kept, with the
-- recipe itself, so it can be cooked again from the cookbook. Each cook is its
-- own row with a phone-made id, so a retried save never counts twice. Home's
-- request returns both; a guest who signs up keeps theirs.

create table public.cookbook (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  recipe jsonb not null check (jsonb_typeof(recipe) = 'object' and octet_length(recipe::text) <= 8000),
  saved boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, slug)
);
alter table public.cookbook enable row level security;
create policy cookbook_own on public.cookbook for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Save and un-save your own (upserts); nothing for anon.
revoke all on public.cookbook from anon, authenticated;
grant select, insert, update on public.cookbook to authenticated;

create table public.cookbook_cooks (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slug text not null,
  cooked_at timestamptz not null default now(),
  foreign key (user_id, slug) references public.cookbook (user_id, slug) on delete cascade on update cascade
);
create index cookbook_cooks_user_idx on public.cookbook_cooks (user_id, cooked_at desc);
alter table public.cookbook_cooks enable row level security;
create policy cookbook_cooks_select_own on public.cookbook_cooks for select to authenticated using (user_id = auth.uid());
create policy cookbook_cooks_insert_own on public.cookbook_cooks for insert to authenticated with check (user_id = auth.uid());
-- Cooks are only ever added (a retry is ignored by its id).
revoke all on public.cookbook_cooks from anon, authenticated;
grant select, insert on public.cookbook_cooks to authenticated;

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
end $$;
revoke execute on function public.claim_guest(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_guest(uuid, uuid) to service_role;


create or replace function public.home_snapshot(p_tz text) returns jsonb
language plpgsql stable security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  tz text := coalesce(nullif(p_tz, ''), 'UTC');
  today date;
  recent_from timestamptz := now() - interval '35 days';
begin
  if uid is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from pg_timezone_names where name = tz) then
    tz := 'UTC';
  end if;
  today := ((now() at time zone tz) - interval '2 hours')::date;

  return jsonb_build_object(
    'server_time', now(),
    'time_zone', tz,
    'today', today,
    'recent_from', recent_from,
    'profile', (select to_jsonb(p) from public.profiles p where p.id = uid),
    -- Per-app-day totals over all history (one row per day with a meal).
    'days', coalesce((
      select jsonb_agg(to_jsonb(d) order by d.date)
      from (
        select
          ((m.logged_at at time zone tz) - interval '2 hours')::date as date,
          count(*)::int as meal_count,
          coalesce(sum(m.calories), 0)::int as calories,
          coalesce(sum(m.protein_g), 0)::numeric as protein_g,
          coalesce(sum(least(m.protein_g, m.protein_g_at_log)), 0)::numeric as reward_protein_g,
          (count(*) filter (where s.id is not null))::int as swaps_made,
          min(round(extract(epoch from (
            (m.logged_at at time zone tz) - (((m.logged_at at time zone tz) - interval '2 hours')::date)::timestamp
          )) / 60))::int as first_log_minutes
        from public.meals m
        left join public.swaps s on s.meal_id = m.id
        where m.user_id = uid
        group by 1
      ) d
    ), '[]'::jsonb),
    -- Meal rows for the last 35 days: today's list, optimistic merging and
    -- the Stage 2 coach and reminder slots.
    'recent_meals', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'food_name', m.food_name,
        'portion', m.portion,
        'servings', m.servings,
        'calories_per_serving', m.calories_per_serving,
        'protein_g_per_serving', m.protein_g_per_serving,
        'calories', m.calories,
        'protein_g', m.protein_g,
        'protein_g_at_log', m.protein_g_at_log,
        'is_estimate', m.is_estimate,
        'source', m.source,
        'swap_id', m.swap_id,
        'swap_option', m.swap_option,
        'counts_as_swap', exists (select 1 from public.swaps s where s.meal_id = m.id),
        'logged_at', m.logged_at,
        'timezone', m.timezone
      ) order by m.logged_at)
      from public.meals m
      where m.user_id = uid and m.logged_at >= recent_from
    ), '[]'::jsonb),
    -- Chosen, logged swaps whose meal is older than the window (the phone
    -- counts the ones inside it from recent_meals).
    'swap_count_before', (
      select count(*)::int from public.swaps s join public.meals m on m.id = s.meal_id
      where s.user_id = uid and m.logged_at < recent_from
    ),
    'milestones', coalesce((select jsonb_agg(ms.milestone_key) from public.milestones ms where ms.user_id = uid), '[]'::jsonb),
    'moments_seen', coalesce((
      select jsonb_agg(jsonb_build_object('kind', ms.kind, 'period_key', ms.period_key))
      from public.moments_seen ms
      where ms.user_id = uid and ms.period_key >= today - 70
    ), '[]'::jsonb),
    'freezes', coalesce((
      select jsonb_agg(jsonb_build_object('week_start', f.week_start, 'used_on', f.used_on))
      from public.streak_freezes f
      where f.user_id = uid and f.week_start >= today - 70
    ), '[]'::jsonb),
    -- Stage 3: workouts from the last 35 app days (today's add to today's max).
    'recent_workouts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', w.id,
        'date', w.date,
        'activity', w.activity,
        'intensity', w.intensity,
        'duration_min', w.duration_min,
        'burn_low', w.burn_low,
        'burn_high', w.burn_high,
        'burn_logged', w.burn_logged,
        'logged_at', w.logged_at,
        'note', w.note,
        'distance_km', w.distance_km
      ) order by w.logged_at)
      from public.workouts w
      where w.user_id = uid and w.date >= today - 35
    ), '[]'::jsonb),
    -- Stage 10: per-day workout totals over all history (Power Up XP, personal
    -- bests and the Mover badge never lose what falls out of the 35-day window).
    'workout_days', coalesce((
      select jsonb_agg(jsonb_build_object('date', wd.date, 'count', wd.n, 'minutes', wd.minutes, 'longest', wd.longest) order by wd.date)
      from (
        select w.date, count(*)::int as n, sum(w.duration_min)::int as minutes, max(w.duration_min)::int as longest
        from public.workouts w
        where w.user_id = uid
        group by w.date
      ) wd
    ), '[]'::jsonb),
    -- Stage 13: every workout with a distance, over all history (pace and
    -- distance bests), newest 1,000.
    'distance_workouts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', dw.id, 'date', dw.date, 'activity', dw.activity, 'minutes', dw.duration_min, 'distance_km', dw.distance_km
      ) order by dw.date)
      from (
        select w.id, w.date, w.activity, w.duration_min, w.distance_km
        from public.workouts w
        where w.user_id = uid and w.distance_km is not null
        order by w.date desc
        limit 1000
      ) dw
    ), '[]'::jsonb),
    -- Stage 13: the built-in flips the user has made (a logged meal chose them).
    'flips_collected', coalesce((
      select jsonb_agg(jsonb_build_object('key', f.library_key, 'option', f.chosen_option) order by f.library_key, f.chosen_option)
      from (
        select distinct s.library_key, s.chosen_option
        from public.swaps s
        where s.user_id = uid and s.library_key is not null and s.chosen_option is not null
      ) f
    ), '[]'::jsonb),
    -- Stage 17: the cookbook (recipes saved or cooked, newest first, up to 300)
    -- and every cook (newest 1,000), so counts follow the user to any phone.
    'cookbook', coalesce((
      select jsonb_agg(jsonb_build_object('slug', cb.slug, 'recipe', cb.recipe, 'saved', cb.saved, 'updated_at', cb.updated_at) order by cb.updated_at desc)
      from (select * from public.cookbook c where c.user_id = uid order by c.updated_at desc limit 300) cb
    ), '[]'::jsonb),
    'cookbook_cooks', coalesce((
      select jsonb_agg(jsonb_build_object('id', ck.id, 'slug', ck.slug, 'cooked_at', ck.cooked_at) order by ck.cooked_at)
      from (select * from public.cookbook_cooks k where k.user_id = uid order by k.cooked_at desc limit 1000) ck
    ), '[]'::jsonb),
    'coach_shown', coalesce((
      select jsonb_agg(jsonb_build_object('date', c.date, 'template_key', c.template_key) order by c.date desc)
      from (select * from public.coach_shown cs where cs.user_id = uid order by cs.date desc limit 30) c
    ), '[]'::jsonb)
  );
end $$;
