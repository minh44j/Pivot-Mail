-- Staff performance as a pop-up (Minhaj, 2026-12-30): how long people take to answer, how much waits for an answer, and the
-- rhythm of a day. Counts and times only, measured in the person's own browser from Gmail; nothing of a mail is kept.

-- For each day the minutes each answer took (whole list, so a middle can be taken over any days and mailboxes).
create table if not exists daily_reply_times (
  user_id uuid not null references app_users (id) on delete cascade,
  account_id uuid not null references mail_accounts (id) on delete cascade,
  day date not null,
  minutes integer[] not null default '{}' check (cardinality(minutes) <= 1000),
  reported_at timestamptz not null default now(),
  primary key (user_id, account_id, day)
);
alter table daily_reply_times enable row level security;
revoke all on daily_reply_times from anon, authenticated;

-- What waits for an answer in a mailbox right now, as last counted.
create table if not exists mail_waiting (
  user_id uuid not null references app_users (id) on delete cascade,
  account_id uuid not null references mail_accounts (id) on delete cascade,
  waiting integer not null check (waiting between 0 and 100000),
  oldest timestamptz,
  counted_at timestamptz not null default now(),
  primary key (user_id, account_id)
);
alter table mail_waiting enable row level security;
revoke all on mail_waiting from anon, authenticated;

-- Everything the pop-up shows, in one answer (one JSON value, so no row limit cuts it off). Mail is per mailbox: a mailbox that
-- several people open is counted once for the company. `s` of a day: "quarter of an hour:minutes used" pairs, 0 to 95.
create or replace function performance_data(p_from date, p_to date, p_tz text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with people as (
    select u.id, u.name, u.email, u.company, (select max(m.minute) from public.activity_minutes m where m.user_id = u.id) as last
    from public.app_users u where u.status = 'active'
  ),
  slots as (
    select m.user_id, (m.minute at time zone p_tz)::date as day,
           (extract(hour from m.minute at time zone p_tz) * 4 + floor(extract(minute from m.minute at time zone p_tz) / 15))::int as k,
           count(*)::int as n, min(m.minute at time zone p_tz) as a, max(m.minute at time zone p_tz) as b
    from public.activity_minutes m
    where m.minute >= (p_from::timestamp at time zone p_tz) and m.minute < ((p_to + 1)::timestamp at time zone p_tz)
    group by 1, 2, 3
  ),
  use as (
    select user_id, day, sum(n)::int as n, string_agg(k || ':' || n, ' ' order by k) as s, to_char(min(a), 'HH24:MI') as a, to_char(max(b), 'HH24:MI') as b
    from slots group by 1, 2
  )
  select jsonb_build_object(
    'now', now(),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'email', p.email, 'company', p.company, 'last', p.last) order by p.name) from people p), '[]'),
    'mail', coalesce((select jsonb_agg(jsonb_build_object('u', s.user_id, 'a', s.account_id, 'd', s.day, 's', s.sent, 'r', s.received)) from public.daily_mail_stats s join people p on p.id = s.user_id where s.day between p_from and p_to), '[]'),
    'use', coalesce((select jsonb_agg(jsonb_build_object('u', x.user_id, 'd', x.day, 'n', x.n, 's', x.s, 'a', x.a, 'b', x.b)) from use x join people p on p.id = x.user_id), '[]'),
    'replies', coalesce((select jsonb_agg(jsonb_build_object('u', t.user_id, 'a', t.account_id, 'd', t.day, 'm', to_jsonb(t.minutes))) from public.daily_reply_times t join people p on p.id = t.user_id where t.day between p_from and p_to), '[]'),
    'waiting', coalesce((select jsonb_agg(jsonb_build_object('u', w.user_id, 'a', w.account_id, 'n', w.waiting, 'o', w.oldest, 'at', w.counted_at)) from public.mail_waiting w join people p on p.id = w.user_id), '[]')
  )
$$;
revoke all on function performance_data(date, date, text) from public, anon, authenticated;
grant execute on function performance_data(date, date, text) to service_role;
