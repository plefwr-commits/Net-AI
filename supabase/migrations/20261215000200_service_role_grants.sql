-- Net AI: the Edge Functions' server role reads and writes the app's tables.
-- The live project gives new tables to the API roles but not to service_role,
-- so the functions couldn't read profiles ("no_profile") or write swaps and
-- events. RLS doesn't apply to service_role; the functions check the caller.

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
