-- BehaviorLingo Bitesize, stage 1. Run once in the Supabase SQL Editor.
-- No changes to Fluency, Battles, billing, Auth users or existing grants.
-- Fail on a name collision rather than adopting a table we do not own.
begin;
set local lock_timeout = '5s';

-- The resume pointer is independent of the completion and assessment histories.
create table public.bitesize_progress (
  user_id uuid not null,
  module_id text not null check (btrim(module_id) <> ''),
  last_level_id text check (btrim(last_level_id) <> ''),
  content_release text not null check (btrim(content_release) <> ''),
  started_at timestamptz not null default now(),
  last_visited_at timestamptz not null default now(),
  primary key (user_id, module_id),
  check (last_visited_at >= started_at)
);

-- One first completion for each version of a level's rule.
-- Counts describe the successful run only. NULL means not measured.
create table public.bitesize_levels (
  user_id uuid not null,
  module_id text not null check (btrim(module_id) <> ''),
  level_id text not null check (btrim(level_id) <> ''),
  rule_version text not null check (btrim(rule_version) <> ''),
  content_release text not null check (btrim(content_release) <> ''),
  completed_at timestamptz not null default now(),
  run_trials integer,
  run_errors integer,
  primary key (user_id, module_id, level_id, rule_version),
  check ((run_trials is null and run_errors is null) or
         (run_trials is not null and run_errors is not null
          and run_trials >= 0 and run_errors between 0 and run_trials))
);

-- A verified server opens an attempt, pins its form and later finalises it once.
-- item_refs holds ordered stable IDs and revisions. No prompts or answer keys.
-- responses holds one scored response per item on submission, not teaching events.
create table public.bitesize_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  module_id text not null check (btrim(module_id) <> ''),
  assessment_id text not null check (btrim(assessment_id) <> ''),
  assessment_version text not null check (btrim(assessment_version) <> ''),
  content_release text not null check (btrim(content_release) <> ''),
  assessment_sha256 text not null check (assessment_sha256 ~ '^[0-9a-f]{64}$'),
  item_refs jsonb not null,
  possible_score integer not null check (possible_score > 0),
  pass_score integer not null check (pass_score between 1 and possible_score),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  abandoned_at timestamptz,
  responses jsonb,
  score integer check (score between 0 and possible_score),
  passed boolean generated always as (score >= pass_score) stored,
  check (jsonb_typeof(item_refs) = 'array' and jsonb_array_length(item_refs) > 0),
  check (abandoned_at is null or abandoned_at >= started_at),
  check (
    (submitted_at is null and score is null and responses is null)
    or
    (submitted_at is not null and submitted_at >= started_at and abandoned_at is null
     and score is not null and responses is not null and jsonb_typeof(responses) = 'array'
     and jsonb_array_length(responses) = jsonb_array_length(item_refs))
  )
);

create unique index bitesize_one_open_attempt
  on public.bitesize_attempts (user_id, module_id, assessment_id)
  where submitted_at is null and abandoned_at is null;
create index bitesize_attempt_history
  on public.bitesize_attempts (user_id, module_id, assessment_id, started_at desc);

-- A duplicate submission cannot replace an earlier outcome. The future submit
-- handler should filter on both end dates being NULL, then return the saved result.
create function public.bitesize_guard_final_attempt()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.submitted_at is not null or old.abandoned_at is not null then
    raise exception 'Bitesize attempt already closed' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.bitesize_guard_final_attempt() from public, anon, authenticated, service_role;
create trigger bitesize_final_attempt
before update on public.bitesize_attempts
for each row execute function public.bitesize_guard_final_attempt();

alter table public.bitesize_progress enable row level security;
alter table public.bitesize_levels enable row level security;
alter table public.bitesize_attempts enable row level security;
revoke all on public.bitesize_progress, public.bitesize_levels, public.bitesize_attempts
  from public, anon, authenticated, service_role;

-- History belongs to the learner even if access to new content expires.
-- Account identity is never evidence of a paid subscription.
create policy bitesize_own_progress on public.bitesize_progress
  for select to authenticated using (user_id = (select auth.uid()));
create policy bitesize_own_levels on public.bitesize_levels
  for select to authenticated using (user_id = (select auth.uid()));
create policy bitesize_own_attempts on public.bitesize_attempts
  for select to authenticated using (user_id = (select auth.uid()));

grant select on public.bitesize_progress, public.bitesize_levels to authenticated;
grant select (id, user_id, module_id, assessment_id, assessment_version,
  content_release, possible_score, pass_score, started_at, submitted_at,
  abandoned_at, score, passed) on public.bitesize_attempts to authenticated;

-- Only trusted server code may write. Never put a service key in the client.
grant select, insert on public.bitesize_progress, public.bitesize_levels,
  public.bitesize_attempts to service_role;
grant update (last_level_id, content_release, last_visited_at)
  on public.bitesize_progress to service_role;
grant update (submitted_at, abandoned_at, responses, score)
  on public.bitesize_attempts to service_role;

-- Test two synthetic identities inside this transaction before adding Auth FKs.
-- Savepoint rollback discards the fixtures, role and request claims. No Auth rows.
savepoint bitesize_smoke;
set local role service_role;
insert into public.bitesize_progress (user_id,module_id,content_release)
values ('00000000-0000-4000-8000-000000000001','demo','1'),
       ('00000000-0000-4000-8000-000000000002','demo','1');
insert into public.bitesize_levels (user_id,module_id,level_id,rule_version,content_release)
select user_id,module_id,'examples','1',content_release from public.bitesize_progress;
insert into public.bitesize_levels (user_id,module_id,level_id,rule_version,content_release)
select user_id,module_id,'examples','1',content_release from public.bitesize_progress
on conflict do nothing;
insert into public.bitesize_attempts
  (user_id,module_id,assessment_id,assessment_version,content_release,
   assessment_sha256,item_refs,possible_score,pass_score)
select user_id,module_id,'check','1',content_release,repeat('a',64),
       '[{"id":"demo","revision":1}]'::jsonb,1,1 from public.bitesize_progress;
update public.bitesize_attempts set submitted_at=now(),score=1,
  responses='[{"id":"demo","choice":"A","correct":true}]'::jsonb
where module_id='demo' and assessment_id='check'
  and user_id in ('00000000-0000-4000-8000-000000000001',
                  '00000000-0000-4000-8000-000000000002')
  and submitted_at is null and abandoned_at is null;

do $test$
begin
  if (select count(*) from public.bitesize_levels) <> 2 or
     (select count(*) from public.bitesize_attempts where passed) <> 2 then
    raise exception 'Completion or scoring test failed';
  end if;
  begin
    update public.bitesize_attempts set score=0
    where module_id='demo' and assessment_id='check'
      and user_id='00000000-0000-4000-8000-000000000001'
      and submitted_at is not null and score=1;
    raise exception 'A closed result was editable';
  exception when check_violation then null;
  end;
end;
$test$;

reset role;
set local role authenticated;
do $test$
declare
  learner uuid;
  t text;
begin
  foreach learner in array array['00000000-0000-4000-8000-000000000001'::uuid,
                                 '00000000-0000-4000-8000-000000000002'::uuid] loop
    perform set_config('request.jwt.claim.sub',learner::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',learner)::text,true);
    if (select count(user_id) from public.bitesize_progress) <> 1 or
       (select count(user_id) from public.bitesize_levels) <> 1 or
       (select count(user_id) from public.bitesize_attempts) <> 1 or
       (select user_id from public.bitesize_progress) is distinct from learner or
       (select user_id from public.bitesize_levels) is distinct from learner or
       (select user_id from public.bitesize_attempts) is distinct from learner then
      raise exception 'Learner isolation test failed';
    end if;
  end loop;
  foreach t in array array['public.bitesize_progress','public.bitesize_levels','public.bitesize_attempts'] loop
    if has_any_column_privilege(t,'INSERT,UPDATE') or has_table_privilege(t,'DELETE,TRUNCATE')
       or has_any_column_privilege('anon',t,'SELECT,INSERT,UPDATE') or
          has_table_privilege('anon',t,'DELETE,TRUNCATE') then
      raise exception 'Unexpected learner or visitor permissions on %',t;
    end if;
  end loop;
  if has_column_privilege('public.bitesize_attempts','item_refs','SELECT')
     or has_column_privilege('public.bitesize_attempts','responses','SELECT') then
    raise exception 'Private assessment details exposed';
  end if;
end;
$test$;
reset role;
rollback to savepoint bitesize_smoke;

alter table public.bitesize_progress add foreign key (user_id) references auth.users(id) on delete cascade;
alter table public.bitesize_levels add foreign key (user_id) references auth.users(id) on delete cascade;
alter table public.bitesize_attempts add foreign key (user_id) references auth.users(id) on delete cascade;

notify pgrst,'reload schema';
commit;
select 'Bitesize stage 1 passed' as result, '3 tables, no learner data added' as details;
