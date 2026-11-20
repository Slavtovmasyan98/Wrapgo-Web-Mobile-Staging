-- Phase 3: C5. Move distance and hours calculation to the database
-- Create driver_location_points table to store every GPS point once
-- Replaces the deprecated driver_location_updates table

create table if not exists public.driver_location_points (
  user_id uuid not null references auth.users on delete cascade,
  recorded_at timestamptz not null,
  lat float8 not null,
  lng float8 not null,
  speed float8,
  accuracy float8,
  seg_km float8 not null default 0,
  seg_hours float8 not null default 0,
  primary key (user_id, recorded_at));

alter table public.driver_location_points enable row level security;

create policy points_own_read on public.driver_location_points for select to authenticated
  using (user_id = (select auth.uid()));

-- Function to ingest a batch of location points and calculate distance/hours
-- Validates points, deduplicates by primary key, calculates segments, and updates driver totals
create or replace function public.ingest_location_batch(points jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  first_new timestamptz;
  km float8;
  hrs float8;
  week_start timestamptz := date_trunc('week', now() at time zone 'Asia/Yerevan') at time zone 'Asia/Yerevan';
begin
  if uid is null then raise exception 'not authenticated'; end if;

  -- 1. Insert new points. The primary key makes a replay a no-op.
  with ins as (
    insert into driver_location_points (user_id, recorded_at, lat, lng, speed, accuracy)
    select uid, to_timestamp((p->>'timestamp')::float8 / 1000),
           (p->>'latitude')::float8, (p->>'longitude')::float8,
           (p->>'speed')::float8, (p->>'accuracy')::float8
    from jsonb_array_elements(points) p
    where coalesce((p->>'mocked')::boolean, false) = false
      and coalesce((p->>'accuracy')::float8, 0) <= 50
      and to_timestamp((p->>'timestamp')::float8 / 1000)
          between now() - interval '7 days' and now() + interval '5 minutes'
    on conflict do nothing
    returning recorded_at)
  select min(recorded_at) into first_new from ins;
  if first_new is null then return; end if;

  -- 2. Measure each new segment against the point before it.
  with seg as (
    select recorded_at,
      extract(epoch from recorded_at - lag(recorded_at) over w) / 3600 as h,
      6371 * 2 * asin(least(1, sqrt(
        power(sin(radians(lat - lag(lat) over w) / 2), 2)
        + cos(radians(lat)) * cos(radians(lag(lat) over w))
        * power(sin(radians(lng - lag(lng) over w) / 2), 2)))) as d
    from driver_location_points
    where user_id = uid and recorded_at >= first_new - interval '30 minutes'
    window w as (order by recorded_at)),
  upd as (
    update driver_location_points p
       set seg_km = s.d, seg_hours = s.h
      from seg s
     where p.user_id = uid and p.recorded_at = s.recorded_at
       and p.recorded_at >= first_new and p.seg_km = 0
       and s.h > 0 and s.h <= 0.5 and s.d >= 0.02 and s.d / s.h between 10 and 160
    returning p.seg_km, p.seg_hours)
  select coalesce(sum(seg_km), 0), coalesce(sum(seg_hours), 0) into km, hrs from upd;

  -- 3. Update the driver in one statement.
  update drivers d set
    totaldistance = coalesce(d.totaldistance, 0) + km,
    zonehourse = coalesce(d.zonehourse, 0) + hrs,
    current_week_distance = w.km,
    current_week_hourse = w.hrs,
    lat = l.lat,
    lan = l.lng
  from (select lat, lng from driver_location_points
         where user_id = uid order by recorded_at desc limit 1) l,
       (select coalesce(sum(seg_km), 0) as km, coalesce(sum(seg_hours), 0) as hrs
          from driver_location_points where user_id = uid and recorded_at >= week_start) w
  where d.userid = uid;
end $$;

revoke execute on function public.ingest_location_batch(jsonb) from anon, public;
grant execute on function public.ingest_location_batch(jsonb) to authenticated;

-- Function to get weekly statistics for the current and past 3 weeks
-- Returns aggregated distance and hours by week (Monday to Sunday in Yerevan time)
create or replace function public.my_weekly_stats()
returns table (week_start date, km float8, hours float8)
language sql stable set search_path = public as $$
  select date_trunc('week', recorded_at at time zone 'Asia/Yerevan')::date,
         round(sum(seg_km)::numeric, 2)::float8,
         round(sum(seg_hours)::numeric, 2)::float8
  from driver_location_points
  where user_id = auth.uid() and recorded_at >= now() - interval '28 days'
  group by 1 order by 1 desc
$$;

grant execute on function public.my_weekly_stats() to authenticated;
