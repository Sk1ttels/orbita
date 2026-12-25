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

-- бере тих, кому сьогодні ще не писали, і одразу позначає, щоб не надіслати двічі
create or replace function public.tg_due(p_limit int)
returns setof bigint language sql set search_path = '' as $$
  update public.tg_users set last_sent = current_date where user_id in (
    select u.user_id from public.tg_users u where u.notify and u.last_sent is distinct from current_date limit p_limit for update skip locked)
  returning user_id $$;

revoke execute on function public.tg_submit(bigint, text, text, int, boolean), public.tg_top(text, bigint, boolean),
  public.tg_champions(text[]), public.tg_notify(bigint, boolean), public.tg_flair(bigint, text), public.tg_due(int) from public, anon, authenticated;
grant execute on function public.tg_submit(bigint, text, text, int, boolean), public.tg_top(text, bigint, boolean),
  public.tg_champions(text[]), public.tg_notify(bigint, boolean), public.tg_flair(bigint, text), public.tg_due(int) to service_role;

-- щодня о 18:00 за Києвом узимку (19:00 влітку); 10 запусків по 500 людей
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('tg-remind', '0-9 16 * * *', $cron$
  select net.http_post(url := '__URL__/remind', headers := '{"x-cron-secret":"__CRON__"}'::jsonb, timeout_milliseconds := 60000) $cron$);
