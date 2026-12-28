-- Рекорди та нагадування Ігротеки. Доступ має лише серверна функція tg (service_role).
create table if not exists public.tg_scores (
  user_id bigint not null,
  game text not null,
  name text not null,
  score int not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, game)
);
create table if not exists public.tg_users (
  user_id bigint primary key,
  notify boolean not null default false,
  last_sent date,
  flair text not null default ''
);
alter table public.tg_scores enable row level security;
alter table public.tg_users enable row level security;
revoke all on public.tg_scores, public.tg_users from anon, authenticated;
grant select, insert, update, delete on public.tg_scores, public.tg_users to service_role;

create or replace function public.tg_submit(p_user bigint, p_name text, p_game text, p_score int, p_lower boolean)
returns int language sql set search_path = '' as $$
  insert into public.tg_scores as s (user_id, game, name, score) values (p_user, p_game, p_name, p_score)
  on conflict (user_id, game) do update set name = excluded.name, updated_at = now(),
    score = case when p_lower then least(s.score, excluded.score) else greatest(s.score, excluded.score) end
  returning score $$;

create or replace function public.tg_top(p_game text, p_user bigint, p_lower boolean)
returns table (place bigint, name text, score int, me boolean, flair text) language sql stable set search_path = '' as $$
  with r as (
    select row_number() over (order by case when p_lower then s.score else -s.score end, s.updated_at) as place, s.name, s.score, s.user_id = p_user as me, coalesce(u.flair, '') as flair
    from public.tg_scores s left join public.tg_users u using (user_id) where s.game = p_game)
  select * from r where r.place <= 20 or r.me order by r.place $$;

create or replace function public.tg_champions(p_lower text[])
returns table (game text, name text, score int) language sql stable set search_path = '' as $$
  select distinct on (s.game) s.game, s.name, s.score from public.tg_scores s
  order by s.game, case when s.game = any (p_lower) then s.score else -s.score end, s.updated_at $$;

create or replace function public.tg_notify(p_user bigint, p_on boolean)
returns void language sql set search_path = '' as $$
  insert into public.tg_users (user_id, notify) values (p_user, p_on)
  on conflict (user_id) do update set notify = excluded.notify $$;

create or replace function public.tg_flair(p_user bigint, p_flair text)
returns void language sql set search_path = '' as $$
  insert into public.tg_users (user_id, flair) values (p_user, p_flair)
  on conflict (user_id) do update set flair = excluded.flair $$;

-- турнір тижня: рекорд гравця за тиждень
create table if not exists public.tg_week (
  week int not null, user_id bigint not null, name text not null, score int not null,
  updated_at timestamptz not null default now(), primary key (week, user_id)
);
create table if not exists public.tg_weeks_closed (week int primary key);
-- подарунки, які гра забирає під час відкриття: запрошення й призи турніру
create table if not exists public.tg_gifts (
  id bigint generated always as identity primary key,
  user_id bigint not null, kind text not null, amount int not null, created_at timestamptz not null default now()
);
create index if not exists tg_gifts_user on public.tg_gifts (user_id);
create table if not exists public.tg_invites (user_id bigint primary key, from_id bigint not null, created_at timestamptz not null default now());
alter table public.tg_week enable row level security;
alter table public.tg_weeks_closed enable row level security;
alter table public.tg_gifts enable row level security;
alter table public.tg_invites enable row level security;
revoke all on public.tg_week, public.tg_weeks_closed, public.tg_gifts, public.tg_invites from anon, authenticated;
grant select, insert, update, delete on public.tg_week, public.tg_weeks_closed, public.tg_gifts, public.tg_invites to service_role;

create or replace function public.tg_week_submit(p_week int, p_user bigint, p_name text, p_score int)
returns void language sql set search_path = '' as $$
  insert into public.tg_week as w (week, user_id, name, score) values (p_week, p_user, p_name, p_score)
  on conflict (week, user_id) do update set name = excluded.name, score = excluded.score, updated_at = now() where excluded.score > w.score $$;

create or replace function public.tg_week_top(p_week int, p_user bigint)
returns table (place bigint, name text, score int, me boolean, flair text) language sql stable set search_path = '' as $$
  with r as (
    select row_number() over (order by w.score desc, w.updated_at) as place, w.name, w.score, w.user_id = p_user as me, coalesce(u.flair, '') as flair
    from public.tg_week w left join public.tg_users u using (user_id) where w.week = p_week)
  select * from r where r.place <= 20 or r.me order by r.place $$;

-- прибирає вже отримане, роздає призи за завершені тижні (один раз) і повертає те, що чекає
create or replace function public.tg_gifts_sync(p_user bigint, p_ack bigint[], p_week int)
returns table (id bigint, kind text, amount int) language plpgsql set search_path = '' as $$
begin
  delete from public.tg_gifts g where g.user_id = p_user and g.id = any (p_ack);
  with closed as (
    insert into public.tg_weeks_closed (week) select distinct w.week from public.tg_week w where w.week < p_week on conflict do nothing returning week),
  ranked as (
    select w.user_id, row_number() over (partition by w.week order by w.score desc, w.updated_at) as place from public.tg_week w join closed c using (week))
  insert into public.tg_gifts (user_id, kind, amount) select r.user_id, 'cup' || r.place, (array[300, 200, 100])[r.place::int] from ranked r where r.place <= 3;
  return query select g.id, g.kind, g.amount from public.tg_gifts g where g.user_id = p_user order by g.id limit 50;
end $$;

-- покупки за зірки: один платіж видає річ рівно один раз, навіть якщо Telegram повторить повідомлення
create table if not exists public.tg_payments (
  charge_id text primary key, user_id bigint not null, item text not null, stars int not null, created_at timestamptz not null default now()
);
alter table public.tg_payments enable row level security;
revoke all on public.tg_payments from anon, authenticated;
grant select, insert, update, delete on public.tg_payments to service_role;
create or replace function public.tg_paid(p_charge text, p_user bigint, p_item text, p_stars int)
returns boolean language plpgsql set search_path = '' as $$
begin
  insert into public.tg_payments (charge_id, user_id, item, stars) values (p_charge, p_user, p_item, p_stars) on conflict do nothing;
  if not found then return false; end if;
  insert into public.tg_gifts (user_id, kind, amount) values (p_user, 'item:' || p_item, 0);
  return true;
end $$;
revoke execute on function public.tg_paid(text, bigint, text, int) from public, anon, authenticated;
grant execute on function public.tg_paid(text, bigint, text, int) to service_role;

-- true, якщо це справді новий гравець за запрошенням: обом по 50 (той, хто кличе, максимум за 20 друзів)
create or replace function public.tg_invite(p_user bigint, p_from bigint)
returns boolean language plpgsql set search_path = '' as $$
declare fresh boolean;
begin
  insert into public.tg_users (user_id) values (p_user) on conflict do nothing;
  fresh := found and not exists (select 1 from public.tg_scores s where s.user_id = p_user);
  if not fresh or p_from = p_user or not exists (select 1 from public.tg_users u where u.user_id = p_from union all select 1 from public.tg_scores s where s.user_id = p_from) then return false; end if;
  insert into public.tg_invites (user_id, from_id) values (p_user, p_from) on conflict do nothing;
  insert into public.tg_gifts (user_id, kind, amount) values (p_user, 'friend', 50);
  if (select count(*) from public.tg_invites i where i.from_id = p_from) <= 20 then
    insert into public.tg_gifts (user_id, kind, amount) values (p_from, 'friend', 50);
  end if;
  return true;
end $$;

-- бере тих, кому сьогодні ще не писали, і одразу позначає, щоб не надіслати двічі
create or replace function public.tg_due(p_limit int)
returns setof bigint language sql set search_path = '' as $$
  update public.tg_users set last_sent = current_date where user_id in (
    select u.user_id from public.tg_users u where u.notify and u.last_sent is distinct from current_date limit p_limit for update skip locked)
  returning user_id $$;

revoke execute on function public.tg_submit(bigint, text, text, int, boolean), public.tg_top(text, bigint, boolean),
  public.tg_champions(text[]), public.tg_notify(bigint, boolean), public.tg_flair(bigint, text), public.tg_week_submit(int, bigint, text, int), public.tg_week_top(int, bigint),
  public.tg_gifts_sync(bigint, bigint[], int), public.tg_invite(bigint, bigint), public.tg_due(int) from public, anon, authenticated;
grant execute on function public.tg_submit(bigint, text, text, int, boolean), public.tg_top(text, bigint, boolean),
  public.tg_champions(text[]), public.tg_notify(bigint, boolean), public.tg_flair(bigint, text), public.tg_week_submit(int, bigint, text, int), public.tg_week_top(int, bigint),
  public.tg_gifts_sync(bigint, bigint[], int), public.tg_invite(bigint, bigint), public.tg_due(int) to service_role;

-- щодня о 18:00 за Києвом узимку (19:00 влітку); 10 запусків по 500 людей
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('tg-remind', '0-9 16 * * *', $cron$
  select net.http_post(url := '__URL__/remind', headers := '{"x-cron-secret":"__CRON__"}'::jsonb, timeout_milliseconds := 60000) $cron$);
