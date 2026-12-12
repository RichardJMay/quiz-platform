-- Run together with reversing the matching client patch. Keeps saved attempts,
-- responses and timing evidence; removes timing credit from cached readiness.
begin;
update public.timing_readiness_settings set enabled=false where id;
do $$ declare p record; begin
 for p in select distinct user_id,quiz_id from public.timing_term_evidence order by user_id,quiz_id loop
  perform public.refresh_term_readiness(p.user_id,p.quiz_id);
 end loop;
end $$;
-- Do not revoke an older permanent unlock, or one now supported by teaching.
delete from public.adaptive_pack_progress p using public.timing_readiness_unlocks u
 where p.user_id=u.user_id and p.quiz_id=u.quiz_id and p.fluency_unlocked_at=u.unlocked_at
 and exists(select 1 from public.active_quiz_terms t left join public.adaptive_term_state s
   on s.term_id=t.id and s.quiz_id=t.quiz_id and s.user_id=p.user_id
   where t.quiz_id=p.quiz_id and s.certified_at is null);
drop trigger if exists completed_adaptive_readiness on public.adaptive_sessions;
do $$ begin
 if to_regprocedure('public.adaptive_answer_teaching_pre_timing(uuid,integer,uuid,boolean,integer)') is not null then
  drop function public.adaptive_answer_teaching(uuid,integer,uuid,boolean,integer);
  alter function public.adaptive_answer_teaching_pre_timing(uuid,integer,uuid,boolean,integer) rename to adaptive_answer_teaching;
 end if;
end $$;
grant execute on function public.adaptive_answer_teaching(uuid,integer,uuid,boolean,integer) to authenticated;
revoke all on function public.save_options_timing_readiness(uuid,jsonb,jsonb) from authenticated;
notify pgrst,'reload schema';
commit;
