-- Filters and colours in one list (2026-12-31): each person's own list (names, colours, order), the same on every device.
-- Names of filters only; which mail has which colour is a label in the person's own Gmail and never comes here.
alter table public.app_users add column if not exists filters jsonb;
alter table public.app_users drop constraint if exists app_users_filters_list;
alter table public.app_users add constraint app_users_filters_list check (filters is null or (jsonb_typeof(filters) = 'array' and length(filters::text) < 4000));
