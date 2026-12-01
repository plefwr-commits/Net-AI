-- Net AI, Stage 4: a usual logged again in one tap is a meal with source 'recent'.

alter table public.meals drop constraint meals_source_check;
alter table public.meals
  add constraint meals_source_check check (source in ('photo', 'search', 'barcode', 'swap', 'what_fits', 'idea', 'recent'));
