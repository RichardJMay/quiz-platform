-- Apply after 20261011_fluency_aim_and_test_access.sql.
-- One successful Choose the term sprint opens available application practice.
-- Mastery is calculated from two distinct dates in the app. No data backfill.
begin;
do $$
begin
 if to_regclass('public.practice_test_access') is null
    or to_regprocedure('public.context_practice_access(uuid)') is null
    or to_regprocedure('public.options_fluency_aim_date(uuid)') is null then
   raise exception 'Missing October practice migration';
 end if;
end $$;

-- No test overrides here: this helper returns earned options aim evidence only.
create or replace function public.options_fluency_aim_date(p_quiz_id uuid)
returns timestamptz language sql stable security definer set search_path='' as $$
 select min(a.completed_at) from public.quiz_attempts a
 where auth.uid() is not null and a.user_id=auth.uid() and a.quiz_id=p_quiz_id
   and a.completed is true and a.completed_at is not null and isfinite(a.completed_at)
   and a.attempt_purpose in ('fluency_probe','fluency_practice')
   and a.independent is true and a.assistance_used is false
   and a.hint_used_any is distinct from true and a.fewer_options_used is distinct from true
   and a.terminal_option_condition is distinct from false
   and a.total_questions>0 and a.correct_answers=a.total_questions
   and a.total_time_minutes>0 and a.total_time_minutes<=30
   and a.fluency_rate>=14 and a.fluency_rate::text not in ('NaN','Infinity','-Infinity');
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
 if exists(select 1 from public.context_practice_unlocks where user_id=auth.uid() and quiz_id=p_quiz_id) then return true; end if;
 if public.options_fluency_aim_date(p_quiz_id) is not null then
  insert into public.context_practice_unlocks(user_id,quiz_id) values(auth.uid(),p_quiz_id) on conflict do nothing;
  return true;
 end if;
 -- A test grant alone never creates a permanent unlock.
 return exists(select 1 from public.practice_test_access
   where user_id=auth.uid() and quiz_id=p_quiz_id and expires_at>now());
end $$;
revoke all on function public.context_practice_access(uuid) from public,anon;
grant execute on function public.context_practice_access(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
