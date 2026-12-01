-- Net AI, Stage 9: a meal typed in by hand (name, calories, protein) has source 'manual'.

alter table public.meals drop constraint meals_source_check;
alter table public.meals
  add constraint meals_source_check check (source in ('photo', 'search', 'barcode', 'swap', 'what_fits', 'idea', 'recent', 'manual'));
