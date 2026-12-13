-- Optional early rollback only. Never run this as part of setup.
begin;
set local lock_timeout = '5s';
lock table public.bitesize_progress, public.bitesize_levels,
  public.bitesize_attempts in access exclusive mode;
do $$
begin
  if exists(select 1 from public.bitesize_progress) or
     exists(select 1 from public.bitesize_levels) or
     exists(select 1 from public.bitesize_attempts) then
    raise exception 'Stopping rollback because Bitesize records exist';
  end if;
end;
$$;
drop table public.bitesize_attempts, public.bitesize_levels, public.bitesize_progress;
drop function public.bitesize_guard_final_attempt();
notify pgrst,'reload schema';
commit;
