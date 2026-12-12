begin;

-- Development access is separate from earned unlocks. Only SQL Editor/admin can grant it.
create table if not exists public.practice_test_access (
 user_id uuid not null references auth.users(id) on delete cascade,
 quiz_id uuid not null references public.quizzes(id),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 primary key(user_id,quiz_id),
 check(expires_at>created_at and expires_at<=created_at+interval '7 days')
);
alter table public.practice_test_access enable row level security;
revoke all on public.practice_test_access from public,anon,authenticated;
grant select on public.practice_test_access to authenticated;
drop policy if exists "Own temporary practice access" on public.practice_test_access;
create policy "Own temporary practice access" on public.practice_test_access for select to authenticated using(user_id=auth.uid());

-- No test overrides here: this helper returns earned options aim evidence only.
create or replace function public.options_fluency_aim_date(p_quiz_id uuid)
returns timestamptz language sql stable security definer set search_path='' as $$
 with valid as (
  select a.*,coalesce(a.learner_local_date,a.completed_day_ldn,(a.completed_at at time zone 'Europe/London')::date) timing_day,
   (a.attempt_purpose is null or (a.completed is true and a.independent is true))
    and a.assistance_used is distinct from true and a.hint_used_any is distinct from true
    and a.fewer_options_used is distinct from true as unassisted
  from public.quiz_attempts a where auth.uid() is not null and a.user_id=auth.uid() and a.quiz_id=p_quiz_id
   and a.completed is distinct from false and a.completed_at is not null
   and a.total_questions>0 and a.correct_answers between 0 and a.total_questions
   and a.total_time_minutes>0 and a.total_time_minutes<=30
   and (a.attempt_purpose is null or a.attempt_purpose in ('fluency_probe','fluency_practice'))
   and a.fluency_rate>=0 and a.fluency_rate::text not in ('NaN','Infinity','-Infinity')
 ), unique_runs as (
  select distinct on(coalesce(session_id,id)) * from valid order by coalesce(session_id,id),completed_at,id
 ), probes as (
  select *,row_number() over(partition by timing_day order by completed_at,id) probe_position
  from unique_runs where unassisted and attempt_purpose is distinct from 'fluency_practice'
 ), windows as (
  select *,count(*) over w window_size,
   bool_and(unassisted and correct_answers=total_questions) over w all_perfect,
   avg(fluency_rate) over w mean_rate
  from unique_runs window w as(partition by timing_day order by completed_at,id rows between 2 preceding and current row)
 ), successes as (
  select completed_at from probes where probe_position=1 and correct_answers=total_questions and fluency_rate>=14
  union all
  select completed_at from windows where window_size=3 and all_perfect and mean_rate>=14
 ) select min(completed_at) from successes;
$$;
revoke all on function public.options_fluency_aim_date(uuid) from public,anon,authenticated;

create or replace function public.context_practice_access(p_quiz_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if not exists(select 1 from public.quizzes where id=p_quiz_id and is_listed
  and quiz_mode='banked' and coalesce(response_mode,'options')='options') then return false; end if;
 if not exists(select 1 from public.questions q join public.quiz_term_bank t on t.id=q.correct_term_id
  where q.quiz_id=p_quiz_id and q.prompt_kind='definition' and q.definition_variant=0
  and nullif(trim(q.context_question),'') is not null and t.is_active) then return false; end if;
 -- Test access never inserts into permanent mastery/unlock tables.
 if exists(select 1 from public.practice_test_access where user_id=auth.uid() and quiz_id=p_quiz_id and expires_at>now()) then return true; end if;
 if exists(select 1 from public.context_practice_unlocks where user_id=auth.uid() and quiz_id=p_quiz_id) then return true; end if;
 if not public.context_options_accuracy_ready(p_quiz_id) then return false; end if;
 if public.options_fluency_aim_date(p_quiz_id) is not null then
  insert into public.context_practice_unlocks(user_id,quiz_id) values(auth.uid(),p_quiz_id) on conflict do nothing;
  return true;
 end if;
 return false;
end $$;
revoke all on function public.context_practice_access(uuid) from public,anon;
grant execute on function public.context_practice_access(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
