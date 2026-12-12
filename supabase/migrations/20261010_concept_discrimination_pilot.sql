-- Untimed example/nonexample pilot: Schedules of Reinforcement 1 only.
-- Run after the existing context-practice migration. Existing content and
-- fluency/accuracy records are not rewritten. Disable via concept_pack_settings.
begin;
create table if not exists public.concept_pack_settings (
 quiz_id uuid primary key references public.quizzes(id), enabled boolean not null default false
);
create table if not exists public.concept_practice_items (
 id uuid primary key default gen_random_uuid(), quiz_id uuid not null references public.quizzes(id),
 term_id uuid not null references public.quiz_term_bank(id), item_code text not null,
 version integer not null check(version>0), content jsonb not null,
 is_current boolean not null default true,
 unique(quiz_id,item_code,version),
 check(jsonb_typeof(content)='object'),
 check(jsonb_typeof(content->'options')='array' and jsonb_array_length(content->'options')=4)
);
create unique index if not exists concept_current_item_idx on public.concept_practice_items(quiz_id,term_id) where is_current;
create table if not exists public.concept_practice_sessions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 quiz_id uuid not null references public.quizzes(id), item_ids uuid[] not null,
 option_orders jsonb not null, current_ordinal integer not null default 0,
 status text not null default 'in_progress' check(status in ('in_progress','completed')),
 correct_answers integer not null default 0, created_at timestamptz not null default now(), completed_at timestamptz,
 check(cardinality(item_ids)>0), check(current_ordinal>=0 and current_ordinal<cardinality(item_ids)),
 check(correct_answers>=0 and correct_answers<=cardinality(item_ids))
);
create unique index if not exists concept_one_active_session_idx on public.concept_practice_sessions(user_id,quiz_id) where status='in_progress';
create index if not exists concept_session_history_idx on public.concept_practice_sessions(user_id,quiz_id,completed_at);
create index if not exists concept_session_items_idx on public.concept_practice_sessions using gin(item_ids);
create table if not exists public.concept_practice_responses (
 session_id uuid not null references public.concept_practice_sessions(id) on delete cascade,
 item_id uuid not null references public.concept_practice_items(id),
 user_id uuid not null references auth.users(id) on delete cascade,
 selected_option_id text not null, is_correct boolean not null, responded_at timestamptz not null default now(),
 primary key(session_id,item_id)
);
alter table public.concept_pack_settings enable row level security;
alter table public.concept_practice_items enable row level security;
alter table public.concept_practice_sessions enable row level security;
alter table public.concept_practice_responses enable row level security;
revoke all on public.concept_pack_settings,public.concept_practice_items,public.concept_practice_sessions,public.concept_practice_responses from anon,authenticated;
grant select on public.concept_practice_sessions,public.concept_practice_responses to authenticated;
drop policy if exists "Own concept sessions" on public.concept_practice_sessions;
create policy "Own concept sessions" on public.concept_practice_sessions for select to authenticated using(user_id=auth.uid());
drop policy if exists "Own concept responses" on public.concept_practice_responses;
create policy "Own concept responses" on public.concept_practice_responses for select to authenticated using(user_id=auth.uid());

-- Content used by a session cannot be changed in place. To revise a used item,
-- mark it noncurrent and insert a new version; existing sessions keep their text.
create or replace function public.protect_used_concept_item()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and new.id=old.id and new.quiz_id=old.quiz_id and new.term_id=old.term_id
    and new.item_code=old.item_code and new.version=old.version and new.content=old.content then return new; end if;
 if exists(select 1 from public.concept_practice_sessions s where s.item_ids @> array[old.id]) then
   raise exception 'This item has practice history. Create a new version instead of changing or deleting it.';
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
revoke all on function public.protect_used_concept_item() from public,anon,authenticated;
drop trigger if exists protect_used_concept_item on public.concept_practice_items;
create trigger protect_used_concept_item before update or delete on public.concept_practice_items for each row execute function public.protect_used_concept_item();

-- Build a safe view: no answer key or feedback before a response is saved.
create or replace function public.concept_practice_view(p_session_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_session public.concept_practice_sessions%rowtype; v_item public.concept_practice_items%rowtype;
 v_response public.concept_practice_responses%rowtype; v_options jsonb; v_feedback jsonb:=null; v_title text;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select * into v_session from public.concept_practice_sessions where id=p_session_id and user_id=auth.uid();
 if not found then raise exception 'Practice session not found'; end if;
 if not exists(select 1 from public.concept_pack_settings where quiz_id=v_session.quiz_id and enabled)
    or not public.context_practice_access(v_session.quiz_id) then raise exception 'Practice questions are locked'; end if;
 select * into v_item from public.concept_practice_items where id=v_session.item_ids[v_session.current_ordinal+1];
 if not found then raise exception 'Practice content not found'; end if;
 select title into v_title from public.quizzes where id=v_session.quiz_id;
 select jsonb_agg(jsonb_build_object('option_id',o.value->>'option_id','text',o.value->>'text') order by ids.position)
 into v_options from jsonb_array_elements_text(v_session.option_orders->v_item.id::text) with ordinality ids(option_id,position)
 join lateral jsonb_array_elements(v_item.content->'options') o(value) on o.value->>'option_id'=ids.option_id;
 select * into v_response from public.concept_practice_responses where session_id=v_session.id and item_id=v_item.id and user_id=auth.uid();
 if found then
  select jsonb_build_object('selected_option_id',v_response.selected_option_id,'is_correct',v_response.is_correct,
    'selected_feedback',(select o->>'feedback' from jsonb_array_elements(v_item.content->'options') o where o->>'option_id'=v_response.selected_option_id),
    'correct_option_id',o->>'option_id','correct_text',o->>'text','correct_feedback',o->>'feedback')
  into v_feedback from jsonb_array_elements(v_item.content->'options') o where (o->>'is_correct')::boolean;
 end if;
 return jsonb_build_object('session_id',v_session.id,'quiz_id',v_session.quiz_id,'title',v_title,
   'status',v_session.status,'ordinal',v_session.current_ordinal,'total',cardinality(v_session.item_ids),
   'correct_answers',v_session.correct_answers,'answered',v_feedback is not null,'feedback',v_feedback,
   'question',jsonb_build_object('id',v_item.id,'term',(v_item.content->>'term'),'stem',v_item.content->>'stem','options',v_options));
end $$;
revoke all on function public.concept_practice_view(uuid) from public,anon,authenticated;

create or replace function public.concept_practice_start(p_quiz_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_session uuid; v_ids uuid[]; v_orders jsonb; v_item record; v_order jsonb;
begin
 if v_user is null then raise exception 'Sign in required'; end if;
 if not exists(select 1 from public.concept_pack_settings where quiz_id=p_quiz_id and enabled)
    or not public.context_practice_access(p_quiz_id) then raise exception 'Reach the options fluency aim to unlock this practice'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text||':'||p_quiz_id::text,2));
 select id into v_session from public.concept_practice_sessions where user_id=v_user and quiz_id=p_quiz_id and status='in_progress';
 if found then return public.concept_practice_view(v_session); end if;
 select array_agg(i.id order by random()) into v_ids from public.concept_practice_items i
 join public.quiz_term_bank t on t.id=i.term_id and t.quiz_id=i.quiz_id and t.is_active
 where i.quiz_id=p_quiz_id and i.is_current;
 if coalesce(cardinality(v_ids),0)=0 or cardinality(v_ids)<>(select count(*) from public.active_quiz_terms where quiz_id=p_quiz_id) then
   raise exception 'Every active term needs one current concept question'; end if;
 v_orders:='{}'::jsonb;
 for v_item in select id,content from public.concept_practice_items where id=any(v_ids) loop
  if (select count(*) from jsonb_array_elements(v_item.content->'options') o where (o->>'is_correct')::boolean)<>1
     or (select count(distinct o->>'option_id') from jsonb_array_elements(v_item.content->'options') o)<>4 then
    raise exception 'Each question needs four distinct option IDs and one correct answer'; end if;
  select jsonb_agg(o->>'option_id' order by random()) into v_order from jsonb_array_elements(v_item.content->'options') o;
  v_orders:=v_orders||jsonb_build_object(v_item.id::text,v_order);
 end loop;
 insert into public.concept_practice_sessions(user_id,quiz_id,item_ids,option_orders)
 values(v_user,p_quiz_id,v_ids,v_orders) returning id into v_session;
 return public.concept_practice_view(v_session);
end $$;

create or replace function public.concept_practice_answer(p_session_id uuid,p_item_id uuid,p_option_id text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_session public.concept_practice_sessions%rowtype; v_option jsonb; v_existing text; v_correct integer;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select * into v_session from public.concept_practice_sessions where id=p_session_id and user_id=auth.uid() for update;
 if not found then raise exception 'Practice session not found'; end if;
 perform public.concept_practice_view(p_session_id); -- checks enabled pack and access
 if p_item_id is distinct from v_session.item_ids[v_session.current_ordinal+1] then raise exception 'This question has advanced. Return to the pack to resume.'; end if;
 select selected_option_id into v_existing from public.concept_practice_responses where session_id=p_session_id and item_id=p_item_id;
 if found then
  if v_existing is distinct from p_option_id then raise exception 'An answer has already been recorded for this question'; end if;
  return public.concept_practice_view(p_session_id);
 end if;
 if v_session.status<>'in_progress' then raise exception 'This practice is complete'; end if;
 select o into v_option from public.concept_practice_items i cross join lateral jsonb_array_elements(i.content->'options') o
 where i.id=p_item_id and o->>'option_id'=p_option_id;
 if not found then raise exception 'Option does not belong to this question'; end if;
 insert into public.concept_practice_responses(session_id,item_id,user_id,selected_option_id,is_correct)
 values(p_session_id,p_item_id,auth.uid(),p_option_id,(v_option->>'is_correct')::boolean);
 select count(*) into v_correct from public.concept_practice_responses where session_id=p_session_id and is_correct;
 update public.concept_practice_sessions set correct_answers=v_correct,
   status=case when current_ordinal=cardinality(item_ids)-1 then 'completed' else status end,
   completed_at=case when current_ordinal=cardinality(item_ids)-1 then now() else completed_at end where id=p_session_id;
 return public.concept_practice_view(p_session_id);
end $$;

create or replace function public.concept_practice_next(p_session_id uuid,p_item_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_session public.concept_practice_sessions%rowtype;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select * into v_session from public.concept_practice_sessions where id=p_session_id and user_id=auth.uid() for update;
 if not found then raise exception 'Practice session not found'; end if;
 perform public.concept_practice_view(p_session_id);
 -- Retrying Next after a lost response must not skip another question.
 if p_item_id is distinct from v_session.item_ids[v_session.current_ordinal+1] then return public.concept_practice_view(p_session_id); end if;
 if not exists(select 1 from public.concept_practice_responses where session_id=p_session_id and item_id=p_item_id) then raise exception 'Answer this question first'; end if;
 if v_session.status='in_progress' then
  update public.concept_practice_sessions set current_ordinal=current_ordinal+1 where id=p_session_id;
 end if;
 return public.concept_practice_view(p_session_id);
end $$;
revoke all on function public.concept_practice_start(uuid),public.concept_practice_answer(uuid,uuid,text),public.concept_practice_next(uuid,uuid) from public,anon;
grant execute on function public.concept_practice_start(uuid),public.concept_practice_answer(uuid,uuid,text),public.concept_practice_next(uuid,uuid) to authenticated;

-- Seed the reviewed pilot only. Match real term IDs instead of inventing them.
create temporary table concept_pilot_import(content jsonb) on commit drop;
insert into concept_pilot_import(content) values
('{"term": "Fixed Interval (FI)", "item_code": "CP-SCH1-FIXED-INTERVAL-FI", "stem": "Which situation is an example of Fixed Interval (FI)?", "options": [{"option_id": "a", "text": "In a laboratory, the first lever press after each two-minute period produces food; earlier presses produce nothing. The timer restarts after each food delivery.", "is_correct": true, "feedback": "Correct. The first response after a fixed time since the last reinforcer is reinforced.", "critical_feature_analysis": "All critical attributes present.", "misconception_targeted": null}, {"option_id": "b", "text": "In a laboratory, food is delivered every two minutes, whether or not the rat presses the lever. The timer restarts after each food delivery.", "is_correct": false, "feedback": "Not FI. Food is delivered on a fixed time base regardless of responding: a fixed-time schedule.", "critical_feature_analysis": "No response requirement.", "misconception_targeted": "Any time-based schedule is an interval schedule."}, {"option_id": "c", "text": "In a laboratory, every tenth lever press produces food, however quickly or slowly the presses are made, and the count restarts after each food delivery.", "is_correct": false, "feedback": "Not FI. Reinforcement depends on a fixed number of responses: a fixed-ratio schedule.", "critical_feature_analysis": "Response count rather than time.", "misconception_targeted": "Fixed ratio and fixed interval are the same."}, {"option_id": "d", "text": "In a laboratory, the first lever press after a period that varies unpredictably, averaging two minutes, produces food. The timer restarts after each food delivery.", "is_correct": false, "feedback": "Not FI. The interval varies: a variable-interval schedule.", "critical_feature_analysis": "Matched nonexample: variable rather than fixed interval.", "misconception_targeted": "Any interval schedule is fixed."}], "source_definition": {"original": "Schedule in which reinforcement follows first response after fixed time since last reinforcement", "rephrased": "A schedule in which reinforcement follows the first response after a fixed time has passed since the last reinforcer"}, "review_notes": null}'::jsonb),
('{"term": "Behavioral Contrast", "item_code": "CP-SCH1-BEHAVIORAL-CONTRAST", "stem": "Which situation is an example of Behavioral Contrast?", "options": [{"option_id": "d", "text": "A pigeon has two keys available at the same time, each on its own interval schedule. When food on the left key is stopped, the pigeon shifts its pecking to the right key.", "is_correct": false, "feedback": "Not behavioural contrast. With options available concurrently, responding is reallocated; contrast is defined for alternating components of a multiple schedule.", "critical_feature_analysis": "Concurrent schedule reallocation.", "misconception_targeted": "Any shift between options is contrast."}, {"option_id": "a", "text": "In a multiple schedule, a pigeon pecks during alternating red and green periods, each with its own interval schedule. Food in green periods is stopped; pecking in green falls and pecking in unchanged red periods rises.", "is_correct": true, "feedback": "Correct. A change in one component is accompanied by an opposite change in response rate in the other.", "critical_feature_analysis": "All critical attributes present.", "misconception_targeted": null}, {"option_id": "b", "text": "In a multiple schedule, a pigeon pecks during alternating red and green periods, each with its own interval schedule. Food in green periods is stopped; pecking falls in green and also falls in red.", "is_correct": false, "feedback": "Not behavioural contrast. Response rates change in the same direction in both components.", "critical_feature_analysis": "Matched nonexample: same-direction change.", "misconception_targeted": "Any change in one component affects the other in the opposite way."}, {"option_id": "c", "text": "In a multiple schedule, a pigeon pecks during alternating red and green periods, each with its own interval schedule. Food in green periods is stopped; pecking falls in green, and red stays unchanged.", "is_correct": false, "feedback": "Not behavioural contrast. Only the changed component is affected.", "critical_feature_analysis": "Change in one component only.", "misconception_targeted": "Any change in a multiple schedule is contrast."}], "source_definition": {"original": "Rate change in one multiple schedule component accompanying opposite change in other", "rephrased": "A change in response rate in one component of a multiple schedule, accompanied by an opposite change in the other component"}, "review_notes": null}'::jsonb),
('{"term": "Conjunctive Schedule", "item_code": "CP-SCH1-CONJUNCTIVE-SCHEDULE", "stem": "Which situation is an example of Conjunctive Schedule?", "options": [{"option_id": "c", "text": "In a laboratory, a rat must first make 10 lever presses, which turns on a light; then the first press after two minutes with the light on produces food.", "is_correct": false, "feedback": "Not conjunctive. The requirements must be met in a set order with a stimulus for each: a chained schedule.", "critical_feature_analysis": "Set order with component stimuli.", "misconception_targeted": "Chained and conjunctive schedules are the same."}, {"option_id": "d", "text": "In a laboratory, left-lever presses produce food after every 10 presses, while right-lever presses produce food on a separate two-minute interval schedule.", "is_correct": false, "feedback": "Not conjunctive. Two independent schedules operate at once for different responses: a concurrent schedule.", "critical_feature_analysis": "Independent schedules.", "misconception_targeted": "Two schedules always form a conjunctive schedule."}, {"option_id": "a", "text": "In a laboratory, food is delivered only when a rat has made at least 10 lever presses and at least two minutes have passed since the last food delivery.", "is_correct": true, "feedback": "Correct. Both requirements must be met before reinforcement.", "critical_feature_analysis": "All critical attributes present.", "misconception_targeted": null}, {"option_id": "b", "text": "In a laboratory, food is delivered when a rat has made 10 lever presses or when two minutes have passed since the last food delivery, whichever comes first.", "is_correct": false, "feedback": "Not conjunctive. Meeting either requirement is enough: an alternative schedule.", "critical_feature_analysis": "Matched nonexample: either rather than both.", "misconception_targeted": "Any schedule with two requirements is conjunctive."}], "source_definition": {"original": "Reinforcement after completing ALL requirements for 2+ schedules", "rephrased": "A schedule in which reinforcement follows completion of all the requirements of two or more schedules"}, "review_notes": null}'::jsonb),
('{"term": "Intermittent Schedule of Reinforcement", "item_code": "CP-SCH1-INTERMITTENT-SCHEDULE-OF-REINFORCEMENT", "stem": "Which situation is an example of Intermittent Schedule of Reinforcement?", "options": [{"option_id": "b", "text": "At an arcade, a children''s prize machine releases a small prize on every single attempt that a player makes.", "is_correct": false, "feedback": "Not intermittent. Every attempt is reinforced: continuous reinforcement.", "critical_feature_analysis": "Continuous reinforcement.", "misconception_targeted": "Any machine game is intermittent."}, {"option_id": "c", "text": "At an arcade, a claw machine has been switched to display mode, so it never releases a prize, whatever players do or however often they try.", "is_correct": false, "feedback": "Not intermittent. No attempts are reinforced: extinction.", "critical_feature_analysis": "Extinction.", "misconception_targeted": "Rare reinforcement and no reinforcement are the same."}, {"option_id": "d", "text": "At an arcade, a promotional machine drops a free token into its tray every ten minutes, whether or not anyone plays it.", "is_correct": false, "feedback": "Not an intermittent schedule of reinforcement for playing. Tokens are delivered on a time basis, independent of behaviour.", "critical_feature_analysis": "Time-based delivery.", "misconception_targeted": "Occasional rewards always mean intermittent reinforcement."}, {"option_id": "a", "text": "At an arcade, a claw machine releases a prize on some attempts but not on others, in an unpredictable pattern that players cannot work out.", "is_correct": true, "feedback": "Correct. Some, but not all, attempts are reinforced.", "critical_feature_analysis": "All critical attributes present.", "misconception_targeted": null}], "source_definition": {"original": "Some but not all behaviors produce reinforcement", "rephrased": "A schedule in which some, but not all, occurrences of a behavior produce reinforcement"}, "review_notes": "Options are short (13–20 words); extend if needed."}'::jsonb),
('{"term": "Fixed Ratio (FR)", "item_code": "CP-SCH1-FIXED-RATIO-FR", "stem": "Which situation is an example of Fixed Ratio (FR)?", "options": [{"option_id": "a", "text": "In a clothing workshop, Ravi is paid £5 for every 20 garments he finishes, however long they take.", "is_correct": true, "feedback": "Correct. A fixed number of responses (20 garments) is required for each reinforcer.", "critical_feature_analysis": "All critical attributes present.", "misconception_targeted": null}, {"option_id": "b", "text": "In a clothing workshop, Ravi is paid £5 after an unpredictable number of finished garments that averages 20.", "is_correct": false, "feedback": "Not FR. The number of responses varies: a variable-ratio schedule.", "critical_feature_analysis": "Matched nonexample: varying ratio.", "misconception_targeted": "Any ratio schedule is fixed."}, {"option_id": "c", "text": "In a clothing workshop, Ravi is paid £5 for the first garment he finishes after each hour has passed.", "is_correct": false, "feedback": "Not FR. Reinforcement depends on the first response after a fixed time: a fixed-interval schedule.", "critical_feature_analysis": "Interval rather than ratio.", "misconception_targeted": "Ratio and interval schedules are the same."}, {"option_id": "d", "text": "In a clothing workshop, Ravi is paid £5 at the end of every hour, however many garments he finishes.", "is_correct": false, "feedback": "Not FR. Payment is time-based and independent of responding: a fixed-time arrangement.", "critical_feature_analysis": "No response requirement.", "misconception_targeted": "Any regular payment is a fixed ratio."}], "source_definition": {"original": "Schedule requiring fixed number of responses for reinforcement", "rephrased": "A schedule requiring a fixed number of responses for each reinforcer"}, "review_notes": "Options are shorter than the target range (around 15–20 words) but closely matched; extend if needed."}'::jsonb),
('{"term": "Behavior Chain", "item_code": "CP-SCH1-BEHAVIOR-CHAIN", "stem": "Which situation is an example of Behavior Chain?", "options": [{"option_id": "d", "text": "Sam''s morning list has three unrelated tasks: check email, water the plants and print the agenda. He does them in any order and is thanked for each.", "is_correct": false, "feedback": "Not a behaviour chain. The tasks are separately reinforced and do not set the occasion for one another.", "critical_feature_analysis": "No links between responses.", "misconception_targeted": "A list of tasks is a chain."}, {"option_id": "a", "text": "Making a cup of tea: filling the kettle produces a full kettle, which signals switching it on; the click of the boiled kettle signals pouring; the filled cup signals adding milk.", "is_correct": true, "feedback": "Correct. Each response produces a stimulus change that reinforces it and signals the next response.", "critical_feature_analysis": "All critical attributes present.", "misconception_targeted": null}, {"option_id": "b", "text": "To get his manager''s attention, Sam sometimes emails, sometimes knocks on her door and sometimes calls; any one of these gets her attention.", "is_correct": false, "feedback": "Not a behaviour chain. These are alternative forms with the same function (a response class), not a linked sequence.", "critical_feature_analysis": "Response class.", "misconception_targeted": "Any set of related responses is a chain."}, {"option_id": "c", "text": "Each time Sam finishes filling the kettle at work, a colleague thanks him, and he fills it more often as a result.", "is_correct": false, "feedback": "Not a behaviour chain. A single response is reinforced on its own; it does not link to the next response.", "critical_feature_analysis": "Single reinforced response.", "misconception_targeted": "Any reinforced response is a chain."}], "source_definition": {"original": "Response sequence where response produces an event which is both a reinforcer and SD for next response", "rephrased": "A sequence of responses in which each response produces a stimulus change that functions both as a reinforcer for that response and as an SD for the next"}, "review_notes": "Option a uses a familiar domestic routine; reviewers should check that each link''s dual function is clear enough without technical wording."}'::jsonb),
('{"term": "Lag Reinforcement Schedule", "item_code": "CP-SCH1-LAG-REINFORCEMENT-SCHEDULE", "stem": "Which situation is an example of Lag Reinforcement Schedule?", "options": [{"option_id": "c", "text": "In speech therapy, Lucy used to be praised for naming the same animal, but praise has stopped. She now names a variety of different animals.", "is_correct": false, "feedback": "Not a lag schedule. Variability occurs because reinforcement has stopped (extinction-induced variability), not because varied responses are reinforced.", "critical_feature_analysis": "Extinction-induced variability.", "misconception_targeted": "Any varied responding reflects a lag schedule."}, {"option_id": "d", "text": "In speech therapy, Lucy is praised after every third animal she names, whether or not any of them are different.", "is_correct": false, "feedback": "Not a lag schedule. Reinforcement depends on the number of responses (a fixed ratio), not on differing from previous ones.", "critical_feature_analysis": "Ratio schedule.", "misconception_targeted": "Any intermittent schedule promotes variety."}, {"option_id": "a", "text": "In speech therapy, Lucy is praised for naming an animal only if it differs from the two animals she named just before.", "is_correct": true, "feedback": "Correct. Reinforcement depends on a response that differs from a set number (two) of previous responses.", "critical_feature_analysis": "All critical attributes present.", "misconception_targeted": null}, {"option_id": "b", "text": "In speech therapy, Lucy is praised every time she names an animal, even if she repeats one she has just named.", "is_correct": false, "feedback": "Not a lag schedule. Every response is reinforced, whether or not it differs: continuous reinforcement.", "critical_feature_analysis": "No variability requirement.", "misconception_targeted": "Praising answers always promotes variety."}], "source_definition": {"original": "Reinforcement contingent on response differing from n previous responses", "rephrased": "A schedule in which reinforcement depends on a response differing from a set number of previous responses"}, "review_notes": null}'::jsonb),
('{"term": "Continuous Reinforcement (CRF)", "item_code": "CP-SCH1-CONTINUOUS-REINFORCEMENT-CRF", "stem": "Which situation is an example of Continuous Reinforcement (CRF)?", "options": [{"option_id": "b", "text": "During training, every second time a puppy sits when asked, its owner gives it a small treat straight away.", "is_correct": false, "feedback": "Not CRF. Only some sits are reinforced (every second one): an intermittent, fixed-ratio schedule.", "critical_feature_analysis": "Matched nonexample: intermittent.", "misconception_targeted": "Frequent reinforcement is continuous."}, {"option_id": "c", "text": "During training, a puppy''s owner gives it a small treat every five minutes, whether or not it has sat when asked.", "is_correct": false, "feedback": "Not CRF. Treats are delivered on a time basis, independent of sitting.", "critical_feature_analysis": "Time-based delivery.", "misconception_targeted": "Frequent treats mean continuous reinforcement."}, {"option_id": "d", "text": "During training, a puppy''s owner gives it a treat after an unpredictable number of sits, averaging one in three.", "is_correct": false, "feedback": "Not CRF. Only some sits are reinforced: an intermittent, variable-ratio schedule.", "critical_feature_analysis": "Intermittent.", "misconception_targeted": "Any regular reinforcement is continuous."}, {"option_id": "a", "text": "During training, every time a puppy sits when asked, its owner gives it a small treat straight away.", "is_correct": true, "feedback": "Correct. Every occurrence of sitting is reinforced.", "critical_feature_analysis": "All critical attributes present.", "misconception_targeted": null}], "source_definition": {"original": "Schedule providing reinforcement for each target behavior occurrence", "rephrased": "A schedule that reinforces every occurrence of the target behavior"}, "review_notes": "Options are slightly short of the 25-word guide."}'::jsonb),
('{"term": "Concurrent Schedule", "item_code": "CP-SCH1-CONCURRENT-SCHEDULE", "stem": "Which situation is an example of Concurrent Schedule?", "options": [{"option_id": "a", "text": "In a laboratory, two levers are available at the same time. Presses on the left lever are reinforced on one interval schedule, and presses on the right lever on a separate, independent one.", "is_correct": true, "feedback": "Correct. Two independent contingencies operate at the same time for different responses.", "critical_feature_analysis": "All critical attributes present.", "misconception_targeted": null}, {"option_id": "b", "text": "In a laboratory, one lever is available. When a red light is on, presses are reinforced on one interval schedule; when a green light is on, presses are reinforced on another.", "is_correct": false, "feedback": "Not concurrent. The schedules alternate rather than operating at the same time: a multiple schedule.", "critical_feature_analysis": "Alternation rather than simultaneity.", "misconception_targeted": "Any two schedules form a concurrent schedule."}, {"option_id": "c", "text": "In a laboratory, one lever is available. Completing one schedule turns on a light, and completing a second schedule while the light is on produces food.", "is_correct": false, "feedback": "Not concurrent. Schedules must be completed in sequence for one reinforcer: a chained schedule.", "critical_feature_analysis": "Sequence for one reinforcer.", "misconception_targeted": "Any compound schedule is concurrent."}, {"option_id": "d", "text": "In a laboratory, two levers are available. Food is delivered only after the rat has met the requirements on both the left and the right lever.", "is_correct": false, "feedback": "Not concurrent. The requirements are not independent; both must be met for one reinforcer: a conjunctive schedule.", "critical_feature_analysis": "Requirements combined, not independent.", "misconception_targeted": "Two levers always mean a concurrent schedule."}], "source_definition": {"original": "2+ reinforcement contingencies operating independently but simultaneously for different behaviors", "rephrased": "Two or more reinforcement contingencies operating independently and at the same time for different behaviors"}, "review_notes": null}'::jsonb),
('{"term": "Fixed-Time Schedule (FT)", "item_code": "CP-SCH1-FIXED-TIME-SCHEDULE-FT", "stem": "Which situation is an example of Fixed-Time Schedule (FT)?", "options": [{"option_id": "d", "text": "In a residential service, staff give Max a few minutes of friendly attention each time he asks for it politely.", "is_correct": false, "feedback": "Not FT. Attention is contingent on a response every time: continuous reinforcement.", "critical_feature_analysis": "Contingent delivery.", "misconception_targeted": "Any frequent attention is time-based."}, {"option_id": "a", "text": "In a residential service, staff give Max a few minutes of friendly attention every 10 minutes, whatever he is doing at the time.", "is_correct": true, "feedback": "Correct. Attention is delivered at a constant interval, independent of behaviour.", "critical_feature_analysis": "All critical attributes present.", "misconception_targeted": null}, {"option_id": "b", "text": "In a residential service, staff give Max a few minutes of friendly attention at unpredictable times, averaging every 10 minutes, whatever he is doing.", "is_correct": false, "feedback": "Not FT. The interval varies: a variable-time schedule.", "critical_feature_analysis": "Matched nonexample: varying interval.", "misconception_targeted": "Any time-based schedule is fixed."}, {"option_id": "c", "text": "In a residential service, staff give Max a few minutes of friendly attention the first time he asks for it after each 10-minute period.", "is_correct": false, "feedback": "Not FT. Attention depends on a response after the interval: a fixed-interval schedule.", "critical_feature_analysis": "Response required.", "misconception_targeted": "Interval and time schedules are the same."}], "source_definition": {"original": "Noncontingent stimuli delivery at constant intervals", "rephrased": "Delivering a stimulus at a constant time interval, independent of behavior"}, "review_notes": null}'::jsonb),
('{"term": "Chained Schedule", "item_code": "CP-SCH1-CHAINED-SCHEDULE", "stem": "Which situation is an example of Chained Schedule?", "options": [{"option_id": "c", "text": "In a laboratory, a green light and a red light alternate every five minutes. During green, every 10th press produces food; during red, the first press after 30 seconds produces food.", "is_correct": false, "feedback": "Not chained. Each component produces food independently as the signals alternate: a multiple schedule.", "critical_feature_analysis": "Alternating, separately reinforced components.", "misconception_targeted": "Signalled schedules are always chained."}, {"option_id": "d", "text": "In a laboratory, food is delivered once a rat has made 10 lever presses and 30 seconds have passed, in either order, with no change of light.", "is_correct": false, "feedback": "Not chained. Both requirements must be met, but in no set order and without component signals: a conjunctive schedule.", "critical_feature_analysis": "No set order; no component stimuli.", "misconception_targeted": "Chained and conjunctive schedules are the same."}, {"option_id": "a", "text": "In a laboratory, while a green light is on, 10 lever presses turn the light red. While the light is red, the first press after 30 seconds produces food, and the light turns green again.", "is_correct": true, "feedback": "Correct. Two components are completed in order, each with its own signal, and food follows the final component.", "critical_feature_analysis": "All critical attributes present.", "misconception_targeted": null}, {"option_id": "b", "text": "In a laboratory, 10 lever presses followed by the first press after 30 seconds produce food. A white light stays on throughout, and nothing changes between the two requirements.", "is_correct": false, "feedback": "Not chained. The sequence is the same, but there is no stimulus for each component: a tandem schedule.", "critical_feature_analysis": "Matched nonexample: no component stimuli.", "misconception_targeted": "Any sequence of schedules is chained."}], "source_definition": {"original": "Schedule where response requirment of 2 or more schedules arranged in a specific order need to be met. SD is correlated with each component.", "rephrased": "A schedule in which the requirements of two or more schedules must be met in a set order, with a discriminative stimulus correlated with each component"}, "review_notes": null}'::jsonb);

do $seed$
declare
 v_quiz uuid:='baba7b0f-8c17-4b94-b9cf-6846040debc3'; v_row record; v_term uuid; v_matches integer; v_existing jsonb;
begin
 if not exists(select 1 from public.quizzes q where q.id=v_quiz and q.title='Principles: Schedules of Reinforcement 1'
   and q.quiz_mode='banked' and q.response_mode='options' and q.is_listed) then raise exception 'Pilot options pack did not match. No changes committed.'; end if;
 if (select count(*) from public.active_quiz_terms where quiz_id=v_quiz)<>11 then raise exception 'Pilot expects 11 active terms. No changes committed.'; end if;
 for v_row in select content from concept_pilot_import loop
  select count(*) into v_matches from public.active_quiz_terms t where t.quiz_id=v_quiz and lower(trim(t.term_text))=lower(trim(v_row.content->>'term'));
  if v_matches<>1 then raise exception 'Pilot term did not match uniquely: %. No changes committed.',v_row.content->>'term'; end if;
  select t.id into v_term from public.active_quiz_terms t where t.quiz_id=v_quiz and lower(trim(t.term_text))=lower(trim(v_row.content->>'term'));
  select content into v_existing from public.concept_practice_items where quiz_id=v_quiz and item_code=v_row.content->>'item_code' and version=1;
  if found then
   if v_existing is distinct from v_row.content then raise exception 'Pilot version 1 has been edited. Create a new version instead of reapplying this import.'; end if;
  else
   insert into public.concept_practice_items(quiz_id,term_id,item_code,version,content)
   values(v_quiz,v_term,v_row.content->>'item_code',1,v_row.content);
  end if;
 end loop;
 insert into public.concept_pack_settings(quiz_id,enabled) values(v_quiz,true) on conflict(quiz_id) do nothing;
end $seed$;
notify pgrst,'reload schema';
commit;
