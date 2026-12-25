-- Launch metrics: the numbers that say whether Net AI is working, once real
-- people use it. Read only. Paste any block into the Supabase SQL editor
-- (Dashboard, SQL Editor) and run it. Each block starts with `-- name:`.
--
-- "Logged on day N" means a meal logged on the Nth app day after setup
-- (day 0 is the setup day; the app day starts at 2am in the meal's time
-- zone). Logging is the activity that matters, so it is what counts as
-- coming back. A rate only counts people whose day N has already passed.
-- tests/db/launchMetrics.test.ts runs every block against the real schema.

-- name: testers_last_21_days
-- One row for each person who started in the last 21 days, newest first: how
-- many days they opened the app, how many meals they logged and how many of
-- those were photos. Never a name, a weight or anything about how they feel.
with people as (
  select p.id, p.created_at,
         row_number() over (order by p.created_at) as number,
         coalesce((select m.timezone from public.meals m where m.user_id = p.id order by m.logged_at limit 1), 'UTC') as tz
    from public.profiles p
   where p.created_at >= now() - interval '21 days'
), used as (
  select pe.id, m.logged_at as at from people pe join public.meals m on m.user_id = pe.id
  union all
  select pe.id, e.occurred_at from people pe join public.events e on e.user_id = pe.id
)
select 'Person ' || pe.number as person,
       ((pe.created_at at time zone pe.tz) - interval '2 hours')::date as started,
       (select count(distinct ((u.at at time zone pe.tz) - interval '2 hours')::date) from used u where u.id = pe.id) as days_used,
       (select count(*) from public.meals m where m.user_id = pe.id) as meals,
       (select count(*) from public.meals m where m.user_id = pe.id and m.source = 'photo') as from_a_photo,
       (select ((max(u.at) at time zone pe.tz) - interval '2 hours')::date from used u where u.id = pe.id) as last_used
  from people pe
 order by pe.created_at desc;

-- name: retention_by_week
-- Each week's new people, and how many logged on day 0, day 1, day 7, any
-- day in week 2 and day 30. Healthy for a nutrition app: day 1 above 40%,
-- day 7 above 20%, day 30 above 10%.
with people as (
  select p.id, p.created_at, date_trunc('week', p.created_at)::date as cohort_week,
         coalesce((select m.timezone from public.meals m where m.user_id = p.id order by m.logged_at limit 1), 'UTC') as tz
    from public.profiles p
), days as (
  select distinct pe.id,
         ((m.logged_at at time zone m.timezone) - interval '2 hours')::date
           - ((pe.created_at at time zone pe.tz) - interval '2 hours')::date as day
    from people pe
    join public.meals m on m.user_id = pe.id
), flags as (
  select pe.cohort_week, pe.created_at,
         exists (select 1 from days d where d.id = pe.id and d.day = 0) as d0,
         exists (select 1 from days d where d.id = pe.id and d.day = 1) as d1,
         exists (select 1 from days d where d.id = pe.id and d.day = 7) as d7,
         exists (select 1 from days d where d.id = pe.id and d.day between 7 and 13) as w2,
         exists (select 1 from days d where d.id = pe.id and d.day = 30) as d30
    from people pe
)
select cohort_week,
       count(*) as people,
       round(100.0 * count(*) filter (where d0) / count(*), 1) as logged_day_0_pct,
       round(100.0 * count(*) filter (where d1 and created_at < now() - interval '2 days')
             / nullif(count(*) filter (where created_at < now() - interval '2 days'), 0), 1) as logged_day_1_pct,
       round(100.0 * count(*) filter (where d7 and created_at < now() - interval '8 days')
             / nullif(count(*) filter (where created_at < now() - interval '8 days'), 0), 1) as logged_day_7_pct,
       round(100.0 * count(*) filter (where w2 and created_at < now() - interval '14 days')
             / nullif(count(*) filter (where created_at < now() - interval '14 days'), 0), 1) as logged_week_2_pct,
       round(100.0 * count(*) filter (where d30 and created_at < now() - interval '31 days')
             / nullif(count(*) filter (where created_at < now() - interval '31 days'), 0), 1) as logged_day_30_pct
  from flags
 group by cohort_week
 order by cohort_week desc;

-- name: funnel_last_30_days
-- From finishing setup to paying, for people who set up in the last 30 days.
-- The biggest drop between two steps is the thing to fix first.
with people as (
  select p.id, u.is_anonymous
    from public.profiles p
    join auth.users u on u.id = p.id
   where p.created_at >= now() - interval '30 days'
), steps as (
  select pe.id,
         pe.is_anonymous,
         exists (select 1 from public.meals m where m.user_id = pe.id) as logged,
         exists (select 1 from public.meals m where m.user_id = pe.id and m.source = 'photo') as scanned,
         (select count(distinct (m.logged_at at time zone m.timezone - interval '2 hours')::date)
            from public.meals m where m.user_id = pe.id) >= 3 as three_days,
         exists (select 1 from public.events e where e.user_id = pe.id and e.event = 'plus_viewed') as saw_plus,
         exists (select 1 from public.events e where e.user_id = pe.id and e.event = 'plus_started') as started_plus,
         exists (select 1 from public.plus_subscriptions s where s.user_id = pe.id and s.months_paid > 0) as paid
    from people pe
)
select 'finished setup' as step, count(*) as people, 100.0 as pct_of_setup from steps
union all select 'made an account (not a guest)', count(*) filter (where not is_anonymous), round(100.0 * count(*) filter (where not is_anonymous) / nullif(count(*), 0), 1) from steps
union all select 'logged a meal', count(*) filter (where logged), round(100.0 * count(*) filter (where logged) / nullif(count(*), 0), 1) from steps
union all select 'scanned a photo', count(*) filter (where scanned), round(100.0 * count(*) filter (where scanned) / nullif(count(*), 0), 1) from steps
union all select 'logged on 3 different days', count(*) filter (where three_days), round(100.0 * count(*) filter (where three_days) / nullif(count(*), 0), 1) from steps
union all select 'saw the Plus screen', count(*) filter (where saw_plus), round(100.0 * count(*) filter (where saw_plus) / nullif(count(*), 0), 1) from steps
union all select 'started Plus (trial or paid)', count(*) filter (where started_plus), round(100.0 * count(*) filter (where started_plus) / nullif(count(*), 0), 1) from steps
union all select 'paid for at least a month', count(*) filter (where paid), round(100.0 * count(*) filter (where paid) / nullif(count(*), 0), 1) from steps;

-- name: logging_methods_last_14_days
-- How meals get logged. If photo isn't the top one, the scan isn't pulling its weight.
select m.source,
       count(*) as meals,
       count(distinct m.user_id) as people,
       round(100.0 * count(*) / sum(count(*)) over (), 1) as pct_of_meals
  from public.meals m
 where m.logged_at >= now() - interval '14 days'
 group by m.source
 order by meals desc;

-- name: feature_use_last_14_days
-- Which features people actually use: everything the app tracks, by how many
-- of the people who logged in the last 14 days touched it. Features near the
-- bottom are candidates to hide or cut.
with active as (
  select distinct user_id from public.meals where logged_at >= now() - interval '14 days'
)
select e.event,
       count(distinct e.user_id) as people,
       round(100.0 * count(distinct e.user_id) / nullif((select count(*) from active), 0), 1) as pct_of_active,
       count(*) as times
  from public.events e
  join active a on a.user_id = e.user_id
 where e.occurred_at >= now() - interval '14 days'
 group by e.event
 order by people desc, times desc;

-- name: menu_scan_speed
-- Menu Scan on people's own phones, by how many pages: how often it works, and
-- how long it takes from tapping "Read the menu" to seeing it. One page should
-- take 8 seconds or less.
select coalesce((props->>'pages')::int, 0) as pages,
       count(*) filter (where event = 'menu_scan_succeeded') as worked,
       count(*) filter (where event = 'menu_scan_failed') as did_not,
       round((percentile_cont(0.5) within group (order by (props->>'ms')::numeric) filter (where event = 'menu_scan_succeeded') / 1000)::numeric, 1) as usual_seconds,
       round((percentile_cont(0.9) within group (order by (props->>'ms')::numeric) filter (where event = 'menu_scan_succeeded') / 1000)::numeric, 1) as slow_seconds,
       round(avg((props->>'dishes')::numeric) filter (where event = 'menu_scan_succeeded'), 0) as dishes
  from public.events
 where event in ('menu_scan_succeeded', 'menu_scan_failed')
   and occurred_at >= now() - interval '14 days'
 group by 1
 order by 1;

-- name: plus_now
-- Plus right now: on a free trial, paying, set to renew, and months given by friends.
select (select count(*) from public.plus_subscriptions where active) as plus_active,
       (select count(*) from public.plus_subscriptions where active and trial) as on_trial,
       (select count(*) from public.plus_subscriptions where active and not trial and months_paid > 0) as paying,
       (select count(*) from public.plus_subscriptions where active and will_renew) as will_renew,
       (select count(*) from public.plus_subscriptions where not active and months_paid > 0) as paid_then_left,
       (select count(distinct user_id) from public.plus_gifts where starts_at <= now() and ends_at > now()) as on_a_friends_month;

-- name: daily_loggers_last_30_days
-- People who logged at least one meal each day (UTC days), for a quick trend line.
select (m.logged_at at time zone 'UTC')::date as day,
       count(distinct m.user_id) as people_logging,
       count(*) as meals
  from public.meals m
 where m.logged_at >= now() - interval '30 days'
 group by 1
 order by 1 desc;
