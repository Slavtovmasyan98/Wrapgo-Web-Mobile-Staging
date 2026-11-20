# Суперанта для применения миграций в Supabase Dashboard

## 🎯 Задача
Применить 3 SQL миграции (Phase 1) для подготовки backend к Phase 3 rollout.

## 📋 Пошаговая инструкция

### Шаг 1: Откройте Supabase Dashboard
1. Перейдите на https://app.supabase.com/
2. Выберите проект **WrapGO** (rshhhtxokegviwblosur)
3. В меню слева нажмите **SQL Editor**

### Шаг 2: Создайте новый query
Нажмите **+ New Query**

---

## Миграция 1️⃣: C3b (Storage security)

**Статус:** Настройка хранилища для приватного доступа  
**Файл:** `supabase/migrations/20261120_c3b_make_bucket_private.sql`

### SQL для применения:

```sql
-- C3b: Migrate existing URLs to bare paths (remove public CDN URLs)
update public.drivers
   set selfie = regexp_replace(selfie, '^.*/object/public/documents/', '')
 where selfie like '%/object/public/documents/%';

update public.vehicles
   set left_img = regexp_replace(left_img, '^.*/object/public/documents/', '')
 where left_img like '%/object/public/documents/%';

update public.vehicles
   set right_img = regexp_replace(right_img, '^.*/object/public/documents/', '')
 where right_img like '%/object/public/documents/%';

update public.vehicles
   set registration_front = regexp_replace(registration_front, '^.*/object/public/documents/', '')
 where registration_front like '%/object/public/documents/%';

update public.vehicles
   set registration_back = regexp_replace(registration_back, '^.*/object/public/documents/', '')
 where registration_back like '%/object/public/documents/%';
```

**После выполнения SQL:**
1. Нажмите кнопку **Run** (или Ctrl+Enter)
2. Проверьте результат: должно быть обновлено несколько строк
3. Перейдите в **Storage** → выберите bucket **documents**
4. Нажмите кнопку редактирования (карандаш ✏️)
5. **Снимите флаг** "Make this storage public"
6. Нажмите **Save**

✅ **Проверка:** Bucket должен быть отмечен как **Private** в списке Storage

---

## Миграция 2️⃣: C5 (Location tracking)

**Статус:** Создание таблицы и функций для GPS точек  
**Файл:** `supabase/migrations/20261120_c5_driver_location_points.sql`

### SQL для применения:

```sql
-- C5: Create driver_location_points table for immutable GPS data storage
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

-- Function to get weekly statistics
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
```

**После выполнения:**
1. Нажмите **Run**
2. Ожидайте завершения (может занять 10-30 секунд)
3. Результат: "Query OK" без ошибок

✅ **Проверка:** Новая таблица и функции должны быть созданы. Проверьте:
```sql
SELECT table_name FROM information_schema.tables 
WHERE table_name = 'driver_location_points' AND table_schema = 'public';

SELECT routine_name FROM information_schema.routines 
WHERE routine_name IN ('ingest_location_batch', 'my_weekly_stats') AND routine_schema = 'public';
```

---

## Миграция 3️⃣: M10 (Wrap photos submission)

**Статус:** Создание атомарной функции для отправки фото  
**Файл:** `supabase/migrations/20261120_m10_submit_wrap_photos.sql`

### SQL для применения:

```sql
-- M10: Create atomic transaction for wrap photo submission
create or replace function public.submit_wrap_photos(p_contract bigint, p_left text, p_right text)
returns void language plpgsql security definer set search_path = public as $$
declare mail text := auth.jwt()->>'email';
begin
  if p_left is null or p_right is null then raise exception 'both photos are required'; end if;

  update vehicles set left_img = p_left, right_img = p_right where signeddriveremail = mail;
  if not found then raise exception 'no vehicle assigned'; end if;

  update fleet_signed_contracts set status = 'under review', signed_at = now()
   where contract_id = p_contract and driver_email = mail and lower(trim(status)) = 'in progress';
  if not found then raise exception 'contract not eligible'; end if;
end $$;

grant execute on function public.submit_wrap_photos(bigint, text, text) to authenticated;
```

**После выполнения:**
1. Нажмите **Run**
2. Результат: "Query OK" без ошибок

✅ **Проверка:** Функция должна быть создана. Проверьте:
```sql
SELECT routine_name FROM information_schema.routines 
WHERE routine_name = 'submit_wrap_photos' AND routine_schema = 'public';
```

---

## 🎓 Итоговая проверка всех миграций

Выполните этот SQL для полной проверки:

```sql
-- Проверить все созданные объекты
SELECT 
  'table' as type,
  table_name as name
FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name IN ('driver_location_points')

UNION ALL

SELECT 
  'function' as type,
  routine_name as name
FROM information_schema.routines 
WHERE routine_schema = 'public' 
  AND routine_name IN ('ingest_location_batch', 'my_weekly_stats', 'submit_wrap_photos')

ORDER BY type, name;
```

**Ожидаемый результат:**
```
type      | name
--------  | ---
table     | driver_location_points
function  | ingest_location_batch
function  | my_weekly_stats
function  | submit_wrap_photos
```

---

## ✅ Контрольный список завершения

- [ ] Миграция C3b: Storage URLs обновлены
- [ ] Миграция C3b: Storage bucket сделан приватным (dashboard)
- [ ] Миграция C5: Таблица `driver_location_points` создана
- [ ] Миграция C5: Функции `ingest_location_batch` и `my_weekly_stats` созданы
- [ ] Миграция M10: Функция `submit_wrap_photos` создана
- [ ] Все проверочные queries выполнены успешно
- [ ] Нет ошибок в SQL Editor

---

## 🚀 Следующие шаги

После успешного применения всех миграций:

1. **Завершить M20 AsyncStorage замену** (10+ файлов)
2. **Запустить тесты:** `npm test`
3. **Собрать app:** `npx expo prebuild --clean`
4. **Получить ответы от владельца** на 4 открытых вопроса
5. **Начать Phase 3 rollout**

---

**🔗 Файлы миграций:** `supabase/migrations/20261120_*.sql`  
**📚 Полная инструкция:** `MIGRATIONS_MANUAL_APPLICATION.md`  
**📖 Handbook:** `HANDBOOK.md` (работа Phase 1 и 3)
