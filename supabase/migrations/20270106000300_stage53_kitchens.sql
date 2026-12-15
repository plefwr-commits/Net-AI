-- Net AI, Stage 53: the kitchens of the world someone loves (Mexican, Korean,
-- Italian and the rest), any number of them. The AI leans toward them and the
-- built-in recipes, flips and eating-out places from them come first. They
-- never rule anything out. Kept in step with KITCHENS in core/kitchens.ts.

alter table public.profiles
  add column kitchens text[] not null default '{}'
    check (kitchens <@ array[
      'mexican', 'latin', 'caribbean', 'italian', 'mediterranean', 'middle_eastern', 'african',
      'indian', 'chinese', 'japanese', 'korean', 'southeast_asian', 'american'
    ]::text[]);
