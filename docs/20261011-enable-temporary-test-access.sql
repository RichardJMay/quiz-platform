-- OPTIONAL: run in Supabase SQL Editor AFTER the migration.
-- Replace the placeholder with the email used to SIGN IN to BehaviorLingo.
-- Grants only Schedules of Reinforcement 1 for seven days. It does not mark mastery.
begin;
do $$
declare v_user uuid; v_count integer;
begin
 select count(*), (array_agg(id))[1] into v_count,v_user
 from auth.users where lower(email)=lower('REPLACE_WITH_YOUR_LOGIN_EMAIL');
 if v_count<>1 then raise exception 'Replace the placeholder with your login email; exactly one account must match. No test access granted.'; end if;
 insert into public.practice_test_access(user_id,quiz_id,created_at,expires_at)
 values(v_user,'baba7b0f-8c17-4b94-b9cf-6846040debc3',now(),now()+interval '7 days')
 on conflict(user_id,quiz_id) do update set created_at=excluded.created_at,expires_at=excluded.expires_at;
end $$;
commit;

-- To revoke immediately, run separately after replacing the SAME email:
-- delete from public.practice_test_access
-- where user_id=(select id from auth.users where lower(email)=lower('REPLACE_WITH_YOUR_LOGIN_EMAIL'))
-- and quiz_id='baba7b0f-8c17-4b94-b9cf-6846040debc3';
