-- Row-level security. Users only ever see and change their own rows.
-- Supabase grants broad table privileges to anon and authenticated by default,
-- so privileges are narrowed explicitly first, then policies are added.
-- Edge Functions use the service role (bypasses RLS) for server-only writes.

alter table public.profiles enable row level security;
alter table public.swaps enable row level security;
alter table public.meals enable row level security;
alter table public.ai_usage enable row level security;
alter table public.milestones enable row level security;
alter table public.moments_seen enable row level security;
alter table public.streak_freezes enable row level security;
alter table public.workouts enable row level security;
alter table public.events enable row level security;
alter table public.foods enable row level security;

revoke all on all tables in schema public from anon, authenticated;

-- profiles: read, create and update your own.
grant select, insert, update on public.profiles to authenticated;
create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_insert_own on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- meals: read, log and delete your own. Editing is limited to the portion (servings).
grant select, insert, delete on public.meals to authenticated;
grant update (servings) on public.meals to authenticated;
create policy meals_select_own on public.meals for select to authenticated using (user_id = auth.uid());
create policy meals_insert_own on public.meals for insert to authenticated with check (
  user_id = auth.uid()
  and (swap_id is null or exists (select 1 from public.swaps s where s.id = swap_id and s.user_id = auth.uid()))
);
create policy meals_update_own on public.meals for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy meals_delete_own on public.meals for delete to authenticated using (user_id = auth.uid());

-- swaps: read your own. Created and updated by Edge Functions and triggers.
grant select on public.swaps to authenticated;
create policy swaps_select_own on public.swaps for select to authenticated using (user_id = auth.uid());

-- ai_usage: no access from the app at all. Only reserve/release (service role).

-- milestones and moments_seen: read your own, and mark one shown.
grant select, insert on public.milestones to authenticated;
create policy milestones_select_own on public.milestones for select to authenticated using (user_id = auth.uid());
create policy milestones_insert_own on public.milestones for insert to authenticated with check (user_id = auth.uid());

grant select, insert on public.moments_seen to authenticated;
create policy moments_seen_select_own on public.moments_seen for select to authenticated using (user_id = auth.uid());
create policy moments_seen_insert_own on public.moments_seen for insert to authenticated with check (user_id = auth.uid());

-- streak_freezes: read your own. Written by the home function.
grant select on public.streak_freezes to authenticated;
create policy streak_freezes_select_own on public.streak_freezes for select to authenticated using (user_id = auth.uid());

-- workouts: read your own (empty in Stage 1).
grant select on public.workouts to authenticated;
create policy workouts_select_own on public.workouts for select to authenticated using (user_id = auth.uid());

-- events: insert only. Signed-in and guest users write their own events.
-- Before any user exists, the only event allowed is setup_blocked_age, with
-- no user id and no props.
grant insert on public.events to authenticated, anon;
create policy events_insert_own on public.events for insert to authenticated with check (user_id = auth.uid());
create policy events_insert_blocked_age on public.events for insert to anon with check (
  user_id is null and event = 'setup_blocked_age' and props = '{}'::jsonb
);

-- foods: reference data, readable by any signed-in or guest user.
grant select on public.foods to authenticated;
create policy foods_read on public.foods for select to authenticated using (true);
