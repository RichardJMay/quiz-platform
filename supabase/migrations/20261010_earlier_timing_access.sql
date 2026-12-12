-- Align timing saving with the existing baseline / earlier-unlock rules.
-- This migration changes functions only. It does not rewrite or delete attempts.
begin;

create or replace function public.options_timing_access(p_quiz_id uuid)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare
 v_user uuid:=auth.uid(); v_prior record;
 v_run integer:=0; v_previous_session uuid:=null;
begin
 if v_user is null then return false; end if;
 if exists(select 1 from public.adaptive_sessions s where s.user_id=v_user and s.quiz_id=p_quiz_id and s.kind='baseline' and s.status='completed')
 or exists(select 1 from public.adaptive_pack_progress p where p.user_id=v_user and p.quiz_id=p_quiz_id) then return true; end if;
 -- Same transition allowance as recognisesEarlierTimings: two distinct dates,
 -- whole-pack correct, legacy metadata absent. This is access, not mastery.
 if (select count(distinct coalesce(a.completed_day_ldn::text, to_char(a.completed_at at time zone 'UTC','YYYY-MM-DD')))
     from public.quiz_attempts a where a.user_id=v_user and a.quiz_id=p_quiz_id
       and a.attempt_purpose is null and a.completed_at is not null
       and a.total_questions>0 and a.correct_answers=a.total_questions)>=2 then return true; end if;
 -- Match the earlier accuracy gate, including permanent unlock once passed.
 for v_prior in select a.* from public.quiz_attempts a
     where a.user_id=v_user and a.quiz_id=p_quiz_id and a.attempt_purpose='accuracy_probe'
     order by a.completed_at asc nulls last,a.id asc loop
   if coalesce(v_prior.completed,false) and coalesce(v_prior.independent,false)
      and v_prior.assistance_used=false and coalesce(v_prior.terminal_option_condition,false)
      and v_prior.total_questions>0 and v_prior.correct_answers=v_prior.total_questions
      and v_prior.session_id is not null then
     if v_previous_session is distinct from v_prior.session_id then v_run:=v_run+1; end if;
     v_previous_session:=v_prior.session_id;
     if v_run>=2 then return true; end if;
   else
     v_run:=0; v_previous_session:=null;
   end if;
 end loop;
 return false;
end $$;
revoke all on function public.options_timing_access(uuid) from public,anon;
grant execute on function public.options_timing_access(uuid) to authenticated;

-- Edit only the access guard in the LIVE function definition. Preserve all
-- existing response validation, account checks, atomic saving and bug fixes.
do $migration$
declare
 v_definition text;
 v_old text:=$guard$if not exists(select 1 from public.adaptive_sessions where user_id=v_user and quiz_id=v_quiz and kind='baseline' and status='completed')
    and not exists(select 1 from public.adaptive_pack_progress where user_id=v_user and quiz_id=v_quiz) then raise exception 'Complete the baseline first'; end if;$guard$;
 v_new text:=$guard$if not public.options_timing_access(v_quiz) then raise exception 'Complete the baseline first'; end if;$guard$;
begin
 if to_regprocedure('public.save_options_timing_readiness(uuid,jsonb,jsonb)') is null then
   raise exception 'Install the timing readiness migration first. No changes committed.';
 end if;
 select pg_get_functiondef('public.save_options_timing_readiness(uuid,jsonb,jsonb)'::regprocedure) into v_definition;
 if strpos(v_definition,v_new)>0 then return; end if;
 if strpos(v_definition,v_old)=0 then
   raise exception 'The timing function access guard has changed. No changes committed; share its current definition for review.';
 end if;
 execute replace(v_definition,v_old,v_new);
end $migration$;
notify pgrst,'reload schema';
commit;
