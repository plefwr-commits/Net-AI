-- Net AI, Stage 5: how Home looks. Rings (the default) or the liquid orb, and a
-- color theme for the energy ring or orb. Saved on the profile so a new phone
-- keeps the same look.

alter table public.profiles
  add column home_style text not null default 'rings' check (home_style in ('rings', 'orb')),
  add column theme text not null default 'lime' check (theme in ('lime', 'glacier', 'ocean', 'citrus'));
