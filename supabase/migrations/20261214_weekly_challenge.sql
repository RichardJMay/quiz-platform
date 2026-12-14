-- Featured battle. Remains open until manually replaced.
begin;
create table if not exists public.bl_weekly_totals (
  edition text primary key check(edition ~ '^[a-z0-9-]{1,48}$'),
  bank text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  starts bigint not null default 0,
  completions bigint not null default 0,
  wins bigint not null default 0,
  site_clicks bigint not null default 0,
  check(ends_at>starts_at),
  exclude using gist (tstzrange(starts_at, ends_at, '[)') with &&)
);
alter table public.bl_weekly_totals enable row level security;
revoke all on public.bl_weekly_totals from public,anon,authenticated;
grant select,update on public.bl_weekly_totals to service_role;
insert into public.bl_weekly_totals(edition,bank,starts_at,ends_at)
select 'mo-01','mo-layla',now(),'infinity'::timestamptz
where not exists(select 1 from public.bl_weekly_totals where edition='mo-01');

-- Upgrade the original single-edition pilot without resetting any counters.
update public.bl_weekly_totals set ends_at='infinity'::timestamptz
where edition='mo-01' and ends_at<'infinity'::timestamptz
  and not exists (select 1 from public.bl_weekly_totals where edition<>'mo-01');

-- Preserve the earlier pilot totals on first upgrade, without recounting them on reruns.
do $$
begin
 if not exists(select 1 from information_schema.columns where table_schema='public'
    and table_name='bl_weekly_totals' and column_name='starts') then
   alter table public.bl_weekly_totals add column starts bigint not null default 0;
   update public.bl_weekly_totals set starts=first_starts+second_starts+third_starts
     where first_starts+second_starts+third_starts>0;
 end if;
end $$;

create or replace function public.bl_weekly_count(p_week text,p_event text)
returns void language sql security invoker set search_path='' as $$
 update public.bl_weekly_totals set
   starts=starts+(p_event='start')::int,
   completions=completions+(p_event in ('finish','win'))::int,
   wins=wins+(p_event='win')::int,
   site_clicks=site_clicks+(p_event='visit')::int
 where edition=p_week and starts_at<=now()
   and now()<ends_at+case when p_event in ('finish','win') then interval '90 seconds' else interval '0 seconds' end
   and p_event in ('start','finish','win','visit');
$$;
revoke all on function public.bl_weekly_count(text,text) from public,anon,authenticated;
grant execute on function public.bl_weekly_count(text,text) to service_role;
commit;
select * from public.bl_weekly_totals order by starts_at desc;
