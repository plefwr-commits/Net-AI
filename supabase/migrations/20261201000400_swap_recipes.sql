-- Caches one swap card's recipe on its swap row (Edge Functions only).
create function public.cache_swap_recipe(p_swap uuid, p_option integer, p_recipe jsonb) returns void
language sql security definer set search_path = '' as $$
  update public.swaps
     set recipes = recipes || jsonb_build_object(p_option::text, p_recipe)
   where id = p_swap and p_option between 0 and 2;
$$;

revoke execute on function public.cache_swap_recipe(uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.cache_swap_recipe(uuid, integer, jsonb) to service_role;
