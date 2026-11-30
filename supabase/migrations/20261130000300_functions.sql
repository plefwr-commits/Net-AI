-- Triggers and functions.

-- ---------------------------------------------------------------- updated_at
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------- age rule
-- Server copy of the 18+ rule (the app checks first, before any user exists).
-- One day of grace for timezones ahead of UTC.
create function public.enforce_adult() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.birth_date > ((current_date + 1) - interval '18 years')::date then
    raise exception 'under_18' using errcode = 'check_violation';
  end if;
  if new.birth_date < (current_date - interval '120 years')::date then
    raise exception 'invalid_birth_date' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger profiles_adult before insert or update of birth_date on public.profiles
  for each row execute function public.enforce_adult();

-- ---------------------------------------------------------------- meals
create function public.meals_before_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Raises "time zone ... not recognized" for an unknown zone.
  perform now() at time zone new.timezone;
  if new.logged_at > now() + interval '1 day' then
    raise exception 'logged_at_in_future' using errcode = 'check_violation';
  end if;
  new.protein_g_at_log := round(new.protein_g_per_serving * new.servings, 1);
  return new;
end $$;

create trigger meals_before_insert before insert on public.meals
  for each row execute function public.meals_before_insert();

create function public.meals_before_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.protein_g_at_log := old.protein_g_at_log;
  new.logged_at := old.logged_at;
  new.timezone := old.timezone;
  new.updated_at := now();
  return new;
end $$;

create trigger meals_before_update before update on public.meals
  for each row execute function public.meals_before_update();

-- Logging a swap card marks the swap as chosen (first logged card wins).
create function public.meals_link_swap() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.swap_id is not null and new.swap_option is not null then
    update public.swaps
       set chosen_option = new.swap_option, meal_id = new.id
     where id = new.swap_id and user_id = new.user_id and meal_id is null;
  end if;
  return null;
end $$;

create trigger meals_link_swap after insert on public.meals
  for each row execute function public.meals_link_swap();

-- Deleting the chosen swap meal un-chooses the swap, so it stops counting.
create function public.meals_unlink_swap() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.swap_id is not null then
    update public.swaps
       set chosen_option = null, meal_id = null
     where id = old.swap_id and (meal_id = old.id or meal_id is null);
  end if;
  return null;
end $$;

create trigger meals_unlink_swap after delete on public.meals
  for each row execute function public.meals_unlink_swap();

-- ---------------------------------------------------------------- AI limits
-- Reserve one AI action before calling Claude; release it if the call fails.
-- The advisory lock makes check-and-increment atomic per user, so parallel
-- calls can't go over the limit. Limits are passed in from core/aiLimits.ts.
create function public.reserve_ai_action(p_user uuid, p_date date, p_scope text, p_limit integer)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  used integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  if p_scope = 'guest_lifetime' then
    select coalesce(sum(u.count), 0) into used from public.ai_usage u where u.user_id = p_user;
  elsif p_scope = 'user_daily' then
    select coalesce(sum(u.count), 0) into used from public.ai_usage u
     where u.user_id = p_user and u.usage_date = p_date;
  else
    raise exception 'unknown AI limit scope %', p_scope;
  end if;

  if used >= p_limit then
    return false;
  end if;

  insert into public.ai_usage (user_id, usage_date, count) values (p_user, p_date, 1)
  on conflict (user_id, usage_date) do update set count = public.ai_usage.count + 1;
  return true;
end $$;

create function public.release_ai_action(p_user uuid, p_date date) returns void
language sql security definer set search_path = '' as $$
  update public.ai_usage set count = count - 1
   where user_id = p_user and usage_date = p_date and count > 0;
$$;

revoke execute on function public.reserve_ai_action(uuid, date, text, integer) from public, anon, authenticated;
revoke execute on function public.release_ai_action(uuid, date) from public, anon, authenticated;
grant execute on function public.reserve_ai_action(uuid, date, text, integer) to service_role;
grant execute on function public.release_ai_action(uuid, date) to service_role;

-- ---------------------------------------------------------------- food search
create function public.search_foods(q text, max_results integer default 20)
returns setof public.foods
language sql stable set search_path = public, extensions as $$
  with term as (
    select trim(q) as raw,
           replace(replace(replace(trim(q), '\', '\\'), '%', '\%'), '_', '\_') as escaped
  )
  select f.*
    from public.foods f, term t
   where char_length(t.raw) >= 2
     and (f.name ilike '%' || t.escaped || '%' or f.name % t.raw)
   order by (f.name ilike t.escaped || '%') desc, similarity(f.name, t.raw) desc, char_length(f.name)
   limit least(greatest(max_results, 1), 50);
$$;

revoke execute on function public.search_foods(text, integer) from public, anon;
grant execute on function public.search_foods(text, integer) to authenticated;

-- Trigger functions are not callable through the API.
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.enforce_adult() from public, anon, authenticated;
revoke execute on function public.meals_before_insert() from public, anon, authenticated;
revoke execute on function public.meals_before_update() from public, anon, authenticated;
revoke execute on function public.meals_link_swap() from public, anon, authenticated;
revoke execute on function public.meals_unlink_swap() from public, anon, authenticated;
