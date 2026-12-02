-- Net AI, Stage 16: AI pictures of the food.
-- 1. A public bucket of food pictures, one per dish (by its name), shared by
--    everyone: each dish is drawn once. Only the food-image Edge Function (the
--    service role) writes to it; anyone can read a picture by its URL.
-- 2. A daily count of new pictures drawn, per user and overall, so a bill
--    can't run away. Only the Edge Function reads and writes it.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('food-images', 'food-images', true, 4194304, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create table public.food_image_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  made integer not null default 0 check (made >= 0),
  primary key (user_id, day)
);
alter table public.food_image_usage enable row level security;
-- No policies: the phone never reads or writes it.
revoke all on public.food_image_usage from anon, authenticated;

-- Claims one new picture for a user today: false once the user, or everyone
-- together, has had today's share.
create or replace function public.claim_food_image(p_user uuid, p_day date, p_user_max integer, p_day_max integer)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  total integer;
  mine integer;
begin
  select coalesce(sum(made), 0) into total from public.food_image_usage where day = p_day;
  if total >= p_day_max then
    return false;
  end if;
  insert into public.food_image_usage (user_id, day, made) values (p_user, p_day, 1)
  on conflict (user_id, day) do update set made = public.food_image_usage.made + 1
    where public.food_image_usage.made < p_user_max
  returning made into mine;
  return mine is not null;
end $$;

revoke execute on function public.claim_food_image(uuid, date, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_food_image(uuid, date, integer, integer) to service_role;
