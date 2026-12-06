-- 관리자 지정·해제 테스트 - 로컬에서 `supabase test db`로 실행, 끝에 롤백해 데이터를 남기지 않음
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-4000-8000-0000000000a1', 'grant@example.com', false),
  ('00000000-0000-4000-8000-0000000000a2', null, true);

set local role authenticated;
select throws_ok($$select public.grant_admin('grant@example.com')$$, '42501', null, '로그인 사용자는 지정 불가');
select throws_ok($$select public.revoke_admin('grant@example.com')$$, '42501', null, '로그인 사용자는 해제 불가');
reset role;
set local role anon;
select throws_ok($$select public.grant_admin('grant@example.com')$$, '42501', null, '비로그인은 지정 불가');
reset role;

update auth.users set email = 'anon@example.com' where id = '00000000-0000-4000-8000-0000000000a2';
select throws_ok($$select public.grant_admin('anon@example.com')$$, 'P0001', 'anonymous user: anon@example.com', '익명 계정 거부');
select throws_ok($$select public.grant_admin('none@example.com')$$, 'P0001', 'user not found: none@example.com', '없는 이메일 거부');

select public.grant_admin('Grant@Example.com', 'first');
select is((select note from public.admins where user_id = '00000000-0000-4000-8000-0000000000a1'), 'first', '지정');
select public.grant_admin('grant@example.com', 'second');
select is((select note from public.admins where user_id = '00000000-0000-4000-8000-0000000000a1'), 'second', '재지정은 메모만 갱신');
select public.revoke_admin('grant@example.com');
select is((select count(*) from public.admins where user_id = '00000000-0000-4000-8000-0000000000a1'), 0::bigint, '해제');

select * from finish();
rollback;
