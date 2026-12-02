-- Net AI, Stage 13.
-- 1. Craving Flip collection: a built-in flip remembers which craving it
--    flipped (library_key), and Home's request returns the built-in flips the
--    user has made, so the collection follows them to any phone.
-- 2. Power Up bests: a described workout keeps its distance, and Home's
--    request returns every workout with a distance, for pace and distance
--    personal bests. home_snapshot is otherwise unchanged from Stage 12.

alter table public.swaps
  add column library_key text,
  add constraint swaps_library_key_check
    check (library_key is null or (origin = 'library' and library_key ~ '^[a-z][a-z-]{1,29}$'));

alter table public.workouts
  add column distance_km numeric(6, 2),
  add constraint workouts_distance_km_check
    check (distance_km is null or (distance_km > 0 and distance_km <= 400));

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
    'coach_shown', coalesce((
      select jsonb_agg(jsonb_build_object('date', c.date, 'template_key', c.template_key) order by c.date desc)
      from (select * from public.coach_shown cs where cs.user_id = uid order by cs.date desc limit 30) c
    ), '[]'::jsonb)
  );
end $$;
