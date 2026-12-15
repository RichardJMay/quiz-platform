-- Independent of Auth, learner records and challenge statistics.
begin;
create table if not exists public.bl_beta_waitlist (
  email text primary key check (email = lower(btrim(email)) and char_length(email) between 5 and 254),
  joined_at timestamptz not null default now()
);
alter table public.bl_beta_waitlist enable row level security;
revoke all on table public.bl_beta_waitlist from public, anon, authenticated;
grant insert on table public.bl_beta_waitlist to service_role;
commit;
select count(*) as waitlist_entries from public.bl_beta_waitlist;
