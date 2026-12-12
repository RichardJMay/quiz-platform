-- Additive. Apply before running the new options-timing client.
-- No historical timing is inferred to be independent or linked to old item rows.
begin;
create table if not exists public.timing_readiness_settings (
 id boolean primary key default true check(id), enabled boolean not null default true
);
insert into public.timing_readiness_settings(id,enabled) values(true,true) on conflict(id) do update set enabled=true;
alter table public.timing_readiness_settings enable row level security;
revoke all on public.timing_readiness_settings from public,anon,authenticated;

create table if not exists public.timing_term_evidence (
 attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 quiz_id uuid not null references public.quizzes(id), term_id uuid not null references public.quiz_term_bank(id),
 question_id uuid not null references public.questions(id), selected_term_id uuid not null references public.quiz_term_bank(id),
 ordinal integer not null check(ordinal>=0), option_count integer not null check(option_count>=1),
 independent boolean not null, is_correct boolean not null, completed_at timestamptz not null,
 primary key(attempt_id,term_id), unique(attempt_id,ordinal)
);
create index if not exists timing_term_evidence_history on public.timing_term_evidence(user_id,quiz_id,term_id,completed_at);
alter table public.timing_term_evidence enable row level security;
drop policy if exists "Read own timing term evidence" on public.timing_term_evidence;
create policy "Read own timing term evidence" on public.timing_term_evidence for select to authenticated using(user_id=(select auth.uid()));
revoke all on public.timing_term_evidence from public,anon,authenticated;
grant select on public.timing_term_evidence to authenticated;
create table if not exists public.timing_readiness_requests (
 attempt_id uuid primary key references public.quiz_attempts(id) on delete cascade,
 user_id uuid not null references auth.users(id), request jsonb not null
);
alter table public.timing_readiness_requests enable row level security;
revoke all on public.timing_readiness_requests from public,anon,authenticated;
-- Only unlocks newly introduced by this feature are tracked for optional rollback.
create table if not exists public.timing_readiness_unlocks (
 user_id uuid not null references auth.users(id) on delete cascade,
 quiz_id uuid not null references public.quizzes(id), unlocked_at timestamptz not null,
 primary key(user_id,quiz_id)
);
alter table public.timing_readiness_unlocks enable row level security;
revoke all on public.timing_readiness_unlocks from public,anon,authenticated;

create or replace function public.refresh_term_readiness(p_user uuid,p_quiz uuid)
returns void language plpgsql security definer set search_path='' as $$
declare t record; v_count integer; v_latest boolean; v_date timestamptz; v_enabled boolean;
begin
 select enabled into v_enabled from public.timing_readiness_settings where id;
 for t in select id from public.active_quiz_terms where quiz_id=p_quiz order by id loop
  insert into public.adaptive_term_state(user_id,quiz_id,term_id,p_known)
   select p_user,p_quiz,t.id,coalesce(s.fallback_prior,0.3) from public.adaptive_pack_settings s where s.quiz_id=p_quiz
   on conflict(user_id,quiz_id,term_id) do nothing;
  perform 1 from public.adaptive_term_state where user_id=p_user and quiz_id=p_quiz and term_id=t.id for update;
  with evidence as (
   select 'adaptive:'||r.session_id::text session_key,r.is_correct,a.completed_at at_time,r.answered_at,r.ordinal
   from public.adaptive_trials r join public.adaptive_sessions a on a.id=r.session_id
   where r.user_id=p_user and r.quiz_id=p_quiz and r.term_id=t.id and a.status='completed'
     and r.is_standard_format and r.support_level=0 and r.is_correct is not null
   union all
   select 'timing:'||e.attempt_id::text,e.is_correct,e.completed_at,e.completed_at,e.ordinal
   from public.timing_term_evidence e join public.quiz_attempts a on a.id=e.attempt_id and a.user_id=e.user_id and a.quiz_id=e.quiz_id
   where v_enabled and e.user_id=p_user and e.quiz_id=p_quiz and e.term_id=t.id and e.independent and a.completed
  ) select count(distinct session_key) filter(where is_correct),
     (array_agg(is_correct order by at_time desc,answered_at desc,session_key desc,ordinal desc))[1]
    into v_count,v_latest from evidence;
  update public.adaptive_term_state set certified_at=case when v_count>=2 and v_latest then coalesce(certified_at,clock_timestamp()) else null end,
    last_independent_correct=v_latest where user_id=p_user and quiz_id=p_quiz and term_id=t.id;
 end loop;
 if exists(select 1 from public.active_quiz_terms where quiz_id=p_quiz) and not exists(
  select 1 from public.active_quiz_terms t left join public.adaptive_term_state st
    on st.term_id=t.id and st.user_id=p_user and st.quiz_id=p_quiz
  where t.quiz_id=p_quiz and st.certified_at is null
 ) then
  insert into public.adaptive_pack_progress(user_id,quiz_id) values(p_user,p_quiz)
    on conflict do nothing returning fluency_unlocked_at into v_date;
  if v_enabled and v_date is not null then
   insert into public.timing_readiness_unlocks(user_id,quiz_id,unlocked_at) values(p_user,p_quiz,v_date) on conflict do nothing;
  end if;
 end if;
end $$;
revoke all on function public.refresh_term_readiness(uuid,uuid) from public,anon,authenticated;

-- Deferred: run after the existing teaching function's certification writes.
create or replace function public.refresh_completed_adaptive_readiness()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform public.refresh_term_readiness(new.user_id,new.quiz_id);
 return new;
end $$;
revoke all on function public.refresh_completed_adaptive_readiness() from public,anon,authenticated;
drop trigger if exists completed_adaptive_readiness on public.adaptive_sessions;
create constraint trigger completed_adaptive_readiness after insert or update on public.adaptive_sessions
 deferrable initially deferred for each row when(new.status='completed') execute function public.refresh_completed_adaptive_readiness();

-- Preserve the original answer implementation; refresh before building feedback.
do $$ begin
 if to_regprocedure('public.adaptive_answer_teaching_pre_timing(uuid,integer,uuid,boolean,integer)') is null then
  alter function public.adaptive_answer_teaching(uuid,integer,uuid,boolean,integer) rename to adaptive_answer_teaching_pre_timing;
 end if;
end $$;
revoke all on function public.adaptive_answer_teaching_pre_timing(uuid,integer,uuid,boolean,integer) from public,anon,authenticated;
create or replace function public.adaptive_answer_teaching(p_session_id uuid,p_ordinal integer,p_selected_term_id uuid,p_dont_know boolean,p_latency_ms integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_result jsonb; s public.adaptive_sessions%rowtype;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select * into s from public.adaptive_sessions where id=p_session_id and user_id=auth.uid();
 if not found then raise exception 'Teaching session not found'; end if;
 perform pg_advisory_xact_lock(hashtextextended(s.user_id::text||':'||s.quiz_id::text,1));
 v_result:=public.adaptive_answer_teaching_pre_timing(p_session_id,p_ordinal,p_selected_term_id,p_dont_know,p_latency_ms);
 if (select status from public.adaptive_sessions where id=s.id)='completed' then
  perform public.refresh_term_readiness(s.user_id,s.quiz_id);
  if v_result->>'status'='feedback' then v_result:=jsonb_set(v_result,'{next}',public.adaptive_teaching_view(s.id)); end if;
 end if;
 return v_result;
end $$;
revoke all on function public.adaptive_answer_teaching(uuid,integer,uuid,boolean,integer) from public,anon;
grant execute on function public.adaptive_answer_teaching(uuid,integer,uuid,boolean,integer) to authenticated;

-- Saves a completed options timing and its item evidence in ONE transaction.
create or replace function public.save_options_timing_readiness(p_attempt_id uuid,p_attempt jsonb,p_responses jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_user uuid:=auth.uid(); v_quiz uuid; v_count integer; v_correct integer:=0; v_minutes double precision;
 v_bank uuid[]; v_remaining uuid[]; v_seen uuid[]:='{}'; v_question uuid; v_selected uuid; v_term uuid;
 v_item jsonb; v_ok boolean; v_help boolean; v_supported boolean:=false;
 v_at timestamptz:=clock_timestamp(); v_request jsonb; v_saved public.timing_readiness_requests%rowtype;
 v_ordinal integer:=0; v_option_count integer; v_remaining_record public.quiz_attempts%rowtype;
begin
 if v_user is null then raise exception 'Sign in required'; end if;
 if not coalesce((select enabled from public.timing_readiness_settings where id),false) then raise exception 'Timing readiness is disabled'; end if;
 if p_attempt_id is null or jsonb_typeof(p_attempt) is distinct from 'object' or jsonb_typeof(p_responses) is distinct from 'array' then raise exception 'Invalid timing request'; end if;
 v_quiz:=(p_attempt->>'quiz_id')::uuid; v_minutes:=(p_attempt->>'total_time_minutes')::double precision;
 if v_minutes is null or not(v_minutes>0 and v_minutes<=30) then raise exception 'Invalid timing duration'; end if;
 if p_attempt->>'attempt_purpose' not in ('fluency_probe','fluency_practice') or p_attempt->>'attempt_purpose' is null then raise exception 'Not an options fluency timing'; end if;
 if not exists(select 1 from public.quizzes q join public.adaptive_pack_settings s on s.quiz_id=q.id
    where q.id=v_quiz and q.response_mode='options' and q.quiz_mode='banked' and q.is_listed and s.enabled) then raise exception 'Adaptive options pack not found'; end if;
 if not exists(select 1 from public.adaptive_sessions where user_id=v_user and quiz_id=v_quiz and kind='baseline' and status='completed')
    and not exists(select 1 from public.adaptive_pack_progress where user_id=v_user and quiz_id=v_quiz) then raise exception 'Complete the baseline first'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text||':'||v_quiz::text,1));
 perform pg_advisory_xact_lock(hashtextextended(p_attempt_id::text,0));
 v_request:=jsonb_build_object('attempt',p_attempt,'responses',p_responses);
 select * into v_saved from public.timing_readiness_requests where attempt_id=p_attempt_id;
 if found then
  if v_saved.user_id<>v_user or v_saved.request<>v_request then raise exception 'Timing ID already has a different saved request'; end if;
  return jsonb_build_object('saved',true,'attempt_id',p_attempt_id);
 end if;
 if exists(select 1 from public.quiz_attempts where id=p_attempt_id) then raise exception 'Timing ID unavailable'; end if;
 select array_agg(id order by id),count(*) into v_bank,v_count from public.active_quiz_terms where quiz_id=v_quiz;
 if v_count<1 or v_count>500 or jsonb_array_length(p_responses)<>v_count then raise exception 'Timing must answer every active term once'; end if;
 v_remaining:=v_bank;
 -- Validate all responses before saving the attempt; correctness is computed here.
 for v_item in select value from jsonb_array_elements(p_responses) loop
  v_question:=(v_item->>'question_id')::uuid; v_selected:=(v_item->>'selected_term_id')::uuid;
  select correct_term_id into v_term from public.active_definition_questions
    where id=v_question and quiz_id=v_quiz and definition_variant=0;
  if not found or v_term=any(v_seen) or v_selected is null or not(v_selected=any(v_remaining)) then raise exception 'Invalid or repeated timing response'; end if;
  v_seen:=array_append(v_seen,v_term); v_ok:=v_selected=v_term;
  v_help:=coalesce((v_item->>'hint_used')::boolean,false) or coalesce((v_item->>'fewer_options_used')::boolean,false);
  v_supported:=v_supported or v_help;
  if v_ok then v_correct:=v_correct+1; v_remaining:=array_remove(v_remaining,v_term); end if;
 end loop;
 v_supported:=v_supported or coalesce((p_attempt->>'assistance_used')::boolean,false) or coalesce((p_attempt->>'hint_used_any')::boolean,false) or coalesce((p_attempt->>'fewer_options_used')::boolean,false);
 -- Convert through the existing column type (uuid[] or jsonb in older schemas).
 v_remaining_record:=jsonb_populate_record(null::public.quiz_attempts,jsonb_build_object('remaining_term_ids',to_jsonb(v_remaining)));
 insert into public.quiz_attempts(id,user_id,user_email,quiz_id,student_name,total_questions,correct_answers,accuracy_percentage,
   fluency_rate,total_time_minutes,remaining_term_ids,attempt_purpose,session_id,learner_local_date,response_mode,
   independent,assistance_used,terminal_option_condition,hint_used_any,fewer_options_used,completed,completed_at)
 values(p_attempt_id,v_user,auth.jwt()->>'email',v_quiz,p_attempt->>'student_name',v_count,v_correct,round(100.0*v_correct/v_count),
   v_correct/v_minutes,v_minutes,v_remaining_record.remaining_term_ids,p_attempt->>'attempt_purpose',p_attempt_id,(p_attempt->>'learner_local_date')::date,'options',
   not v_supported,v_supported,not coalesce((p_attempt->>'fewer_options_used')::boolean,false),
   coalesce((p_attempt->>'hint_used_any')::boolean,false),coalesce((p_attempt->>'fewer_options_used')::boolean,false),true,v_at);
 insert into public.timing_readiness_requests(attempt_id,user_id,request) values(p_attempt_id,v_user,v_request);
 v_remaining:=v_bank;
 for v_item in select value from jsonb_array_elements(p_responses) loop
  v_question:=(v_item->>'question_id')::uuid; v_selected:=(v_item->>'selected_term_id')::uuid;
  select correct_term_id into v_term from public.active_definition_questions where id=v_question and quiz_id=v_quiz;
  v_ok:=v_selected=v_term; v_option_count:=cardinality(v_remaining);
  v_help:=coalesce((v_item->>'hint_used')::boolean,false) or coalesce((v_item->>'fewer_options_used')::boolean,false);
  insert into public.timing_term_evidence(attempt_id,user_id,quiz_id,term_id,question_id,selected_term_id,ordinal,option_count,independent,is_correct,completed_at)
   values(p_attempt_id,v_user,v_quiz,v_term,v_question,v_selected,v_ordinal,v_option_count,not v_help,v_ok,v_at);
  insert into public.student_responses(user_id,student_name,question_id,selected_term_id,is_correct,hint_used)
   values(v_user,p_attempt->>'student_name',v_question,v_selected,v_ok,coalesce((v_item->>'hint_used')::boolean,false));
  if v_ok then v_remaining:=array_remove(v_remaining,v_term); end if;
  v_ordinal:=v_ordinal+1;
 end loop;
 perform public.refresh_term_readiness(v_user,v_quiz);
 return jsonb_build_object('saved',true,'attempt_id',p_attempt_id);
end $$;
revoke all on function public.save_options_timing_readiness(uuid,jsonb,jsonb) from public,anon;
grant execute on function public.save_options_timing_readiness(uuid,jsonb,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
