-- Stage 43: the plant garden and fiber.
--
-- A meal can carry the plants in it and its fiber per serving, when the AI's
-- estimate or a recipe's ingredients give them. Both are optional: the phone
-- finds plants in a meal's name and estimates its fiber when they're missing,
-- so every meal logged before this counts too.

alter table public.meals
  add column fiber_g_per_serving numeric(5, 1) check (fiber_g_per_serving between 0 and 200),
  add column plants text[] check (
    plants is null
    or (cardinality(plants) <= 16 and array_position(plants, null) is null)
  );

-- Each plant key is short (checked per row: a CHECK can't hold a subquery).
create or replace function public.meals_plants_ok(p text[]) returns boolean
language sql immutable set search_path = '' as $$
  select p is null or not exists (select 1 from unnest(p) k where char_length(k) not between 1 and 40)
$$;
alter table public.meals add constraint meals_plant_keys_short check (public.meals_plants_ok(plants));

-- home_snapshot: recent meals now include their fiber and plants.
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
        'timezone', m.timezone,
        'fiber_g_per_serving', m.fiber_g_per_serving,
        'plants', m.plants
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

-- Events: opening the plant garden, and a garden reaching 10, 20 or 30 plants
-- (only the stage, never which plants).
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
    'garden_opened', 'garden_stage'
  ));
