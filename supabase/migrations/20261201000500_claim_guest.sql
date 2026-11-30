-- Guest to an existing account. When a guest signs up with an Apple, Google or
-- email identity that already has a Net AI account, they sign in to that
-- account and their guest rows move to it. The account keeps its own profile
-- (the guest's is used only if the account has none) and anything it already
-- has: a milestone, a seen moment, a freeze week or a coach day is never shown
-- twice. Guest AI use is added to the account's, so a guest's actions today
-- count toward the 40. Edge Functions only (claim-guest), which then delete the
-- guest user; whatever is left of the guest goes with it.
create function public.claim_guest(p_guest uuid, p_user uuid) returns void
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
end $$;

revoke execute on function public.claim_guest(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_guest(uuid, uuid) to service_role;
