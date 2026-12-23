-- Work the server does while Pivot Mail is closed (Minhaj 2026-12-23): Send later, and alerts on phones.
-- Still no mail here: a scheduled mail waits as a draft in the person's own Gmail (only its id and time are kept), and an alert is
-- read from Gmail, encrypted for that one phone and sent on; nothing of it is stored.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Mail to send at a time: which Gmail draft, in which mailbox, when.
create table scheduled_sends (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references mail_accounts (id) on delete cascade,
  user_id uuid not null references app_users (id) on delete cascade,
  -- our own Message-ID: the same mail offered twice is one row, and Gmail can be asked whether it has gone
  message_id text not null check (length(message_id) between 5 and 200),
  draft_id text not null check (length(draft_id) between 1 and 100),
  -- the draft's message in Gmail, so every device can show it under Scheduled
  gmail_id text not null check (length(gmail_id) between 1 and 100),
  due_at timestamptz not null,
  next_at timestamptz not null,
  status text not null default 'waiting' check (status in ('waiting', 'sending', 'sent', 'failed', 'gone', 'cancelled')),
  attempts integer not null default 0,
  claimed_at timestamptz,
  reason text not null default '',
  -- the person has been told about a mail that did not go
  seen boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index scheduled_sends_message_key on scheduled_sends (message_id);
create index scheduled_sends_due_idx on scheduled_sends (next_at) where status in ('waiting', 'sending');
create index scheduled_sends_account_idx on scheduled_sends (account_id);
create index scheduled_sends_user_idx on scheduled_sends (user_id);
create trigger scheduled_sends_updated before update on scheduled_sends for each row execute function set_updated_at();

-- Phones that want alerts. One row per phone and person.
create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_users (id) on delete cascade,
  endpoint text not null check (length(endpoint) < 1000),
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  -- mailboxes this phone does not want alerts for
  muted uuid[] not null default '{}',
  -- hashes of blocked senders and ids of ignored conversations on this phone
  skip text[] not null default '{}',
  -- the sign-in it belongs to: "Sign out of all devices" also ends the alerts
  session_at timestamptz not null,
  -- refreshed whenever Pivot Mail is opened on that phone; one not opened for 60 days is dropped
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create unique index push_subscriptions_endpoint_key on push_subscriptions (endpoint);
create index push_subscriptions_user_idx on push_subscriptions (user_id);

-- How far each mailbox has been looked at for alerts (Gmail's own change number).
create table mail_watch (
  account_id uuid primary key references mail_accounts (id) on delete cascade,
  history_id text not null,
  checked_at timestamptz not null default now()
);

-- The server's own key pair for phone alerts, made by the server on first use. The private half is encrypted like the Google tokens.
create table server_keys (
  name text primary key,
  public_key text not null,
  private_enc text not null,
  created_at timestamptz not null default now()
);

alter table scheduled_sends enable row level security;
alter table push_subscriptions enable row level security;
alter table mail_watch enable row level security;
alter table server_keys enable row level security;
revoke all on scheduled_sends, push_subscriptions, mail_watch, server_keys from anon, authenticated;

-- The timer. Its password is random, made here and kept in the database's vault: in no code, no setting and no person's hands.
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'background_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'background_key', 'Lets the timer call /api/background');
  end if;
end $$;

-- Is this the timer's password? Only the server may ask.
create or replace function background_key_ok(p_key text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'background_key' and length(p_key) = 64 and extensions.digest(decrypted_secret, 'sha256') = extensions.digest(p_key, 'sha256'));
$$;
revoke all on function background_key_ok(text) from public, anon, authenticated;
grant execute on function background_key_ok(text) to service_role;

-- Every minute, and only when there is something to do.
create or replace function background_tick() returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.scheduled_sends where status in ('waiting', 'sending') and next_at <= now())
     or exists (select 1 from public.push_subscriptions) then
    perform net.http_post(
      url := 'https://mail.pivotscl.com/api/background',
      headers := jsonb_build_object('content-type', 'application/json', 'x-pivot-key', (select decrypted_secret from vault.decrypted_secrets where name = 'background_key')),
      body := '{}'::jsonb,
      timeout_milliseconds := 55000);
  end if;
  delete from public.scheduled_sends where status in ('sent', 'cancelled', 'gone', 'failed') and updated_at < now() - interval '14 days';
  delete from public.push_subscriptions where last_seen_at < now() - interval '60 days';
end $$;
revoke all on function background_tick() from public, anon, authenticated;

select cron.schedule('pivot-mail-background', '* * * * *', 'select public.background_tick()');
