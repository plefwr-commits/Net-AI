-- Net AI: dishes show the person's own photo now, never a generated picture.
-- Nothing draws pictures any more, so the daily drawing counts (who drew how
-- many, per day) and the function that claimed them go. A food-image function
-- still running from an earlier deploy can no longer draw anything.
-- The old public food-images bucket holds only dish pictures with no one's name
-- on them; empty and delete it from the Supabase dashboard (Storage).

drop function if exists public.claim_food_image(uuid, date, integer, integer);
drop table if exists public.food_image_usage;
