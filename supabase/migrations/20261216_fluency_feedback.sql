-- Apply once via the Supabase SQL editor. No changes to learning records.
begin;
create table public.fluency_reviewers (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.fluency_reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  reporter uuid references auth.users(id) on delete set null,
  request_id uuid not null,
  pack_id uuid not null, pack text not null,
  question_id uuid not null, term_id uuid not null,
  mode text not null check(mode in ('baseline','teaching','accuracy','context','choose','typed')),
  prompt text not null, choices jsonb not null, example text,
  answer text not null,
  issue text not null check(issue in ('unclear','multiple','wrong','typo','other')),
  note text not null default '',
  status text not null default 'new' check(status in ('new','reviewed','resolved')),
  unique(reporter,request_id)
);
create index fluency_reports_queue on public.fluency_reports(status,created_at desc);
create index fluency_reports_rate on public.fluency_reports(reporter,created_at);
alter table public.fluency_reviewers enable row level security;
alter table public.fluency_reports enable row level security;
revoke all on public.fluency_reviewers,public.fluency_reports from public,anon,authenticated;
grant select on public.fluency_reviewers to authenticated;
create policy check_own_reviewer on public.fluency_reviewers for select to authenticated
  using (user_id=(select auth.uid()));
grant select(id,created_at,pack_id,pack,question_id,term_id,mode,prompt,choices,example,answer,issue,note,status),
  update(status) on public.fluency_reports to authenticated;
create policy reviewer_read on public.fluency_reports for select to authenticated
  using (exists(select 1 from public.fluency_reviewers where user_id=(select auth.uid())));
create policy reviewer_status on public.fluency_reports for update to authenticated
  using (exists(select 1 from public.fluency_reviewers where user_id=(select auth.uid())))
  with check (exists(select 1 from public.fluency_reviewers where user_id=(select auth.uid())));

-- Never return the key to the learner. Resolve it from the pack or owned plan.
create function public.submit_fluency_report(p_item jsonb,p_issue text,p_note text)
returns void language plpgsql security definer set search_path='' as $$
declare
  who uuid:=auth.uid();
  req uuid:=(p_item->>'requestId')::uuid;
  pack_key uuid:=(p_item->>'quizId')::uuid;
  practice text:=p_item->>'mode';
  qid uuid; tid uuid; label text; correct text;
begin
  if who is null or req is null or pack_key is null or
     coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Sign in required'; end if;
  if octet_length(p_item::text)>65536 or length(p_note)>1000 or
    coalesce(length(trim(p_item->>'prompt')),0) not between 1 and 5000 or
    length(p_item->>'example')>5000 or jsonb_typeof(p_item->'choices') is distinct from 'array'
    then raise exception 'Invalid report'; end if;
  if jsonb_array_length(p_item->'choices')>200 or exists(
    select 1 from jsonb_array_elements(p_item->'choices') as x(v)
      where jsonb_typeof(v)<>'string' or length(v::text)>1002
  ) then raise exception 'Invalid choices'; end if;
  perform pg_advisory_xact_lock(hashtextextended('fluency-report:'||who::text,0));
  if exists(select 1 from public.fluency_reports where reporter=who and request_id=req) then return; end if;
  if (select count(*) from public.fluency_reports where reporter=who and created_at>now()-interval '1 hour')>=60
    then raise exception 'Report limit reached'; end if;

  if practice in ('baseline','teaching') then
    select p.question_id,p.term_id into qid,tid
    from public.adaptive_sessions s join (
      select session_id,ordinal,question_id,term_id from public.adaptive_baseline_plan where practice='baseline'
      union all
      select session_id,ordinal,question_id,term_id from public.adaptive_teaching_plan where practice='teaching'
    ) p on p.session_id=s.id
    where s.id=(p_item->>'sessionId')::uuid and s.user_id=who and s.kind=practice
      and s.quiz_id=pack_key and p.ordinal=(p_item->>'ordinal')::integer;
  elsif practice in ('accuracy','context','choose','typed') then
    select id,correct_term_id into qid,tid from public.questions
      where id=(p_item->>'questionId')::uuid and quiz_id=pack_key;
  end if;
  select q.title,t.term_text into label,correct from public.quizzes q
    join public.quiz_term_bank t on t.quiz_id=q.id where q.id=pack_key and t.id=tid;
  if qid is null or correct is null then raise exception 'Unknown item'; end if;
  insert into public.fluency_reports
    (reporter,request_id,pack_id,pack,question_id,term_id,mode,prompt,choices,example,answer,issue,note)
    values (who,req,pack_key,label,qid,tid,practice,p_item->>'prompt',p_item->'choices',
      nullif(p_item->>'example',''),correct,p_issue,trim(coalesce(p_note,'')));
end $$;
revoke all on function public.submit_fluency_report(jsonb,text,text) from public,anon,authenticated;
grant execute on function public.submit_fluency_report(jsonb,text,text) to authenticated;
-- Abort this migration if the basic access checks fail.
do $$
begin
  if has_function_privilege('anon','public.submit_fluency_report(jsonb,text,text)','execute')
    or not has_function_privilege('authenticated','public.submit_fluency_report(jsonb,text,text)','execute')
    or has_any_column_privilege('anon','public.fluency_reports','select')
    or has_any_column_privilege('authenticated','public.fluency_reviewers','insert')
    or has_any_column_privilege('authenticated','public.fluency_reports','insert')
    or has_column_privilege('authenticated','public.fluency_reports','reporter','select')
    or has_column_privilege('authenticated','public.fluency_reports','answer','update')
    or not has_column_privilege('authenticated','public.fluency_reports','status','update')
    or not (select relrowsecurity from pg_class where oid='public.fluency_reports'::regclass)
    or not (select relrowsecurity from pg_class where oid='public.fluency_reviewers'::regclass)
    then raise exception 'Unexpected fluency feedback permissions';
  end if;
end $$;
commit;
