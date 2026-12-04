-- Net AI, Stage 30: the crew trigger's function is only ever run by its trigger.
revoke execute on function public.crew_member_gone() from public, anon, authenticated;
