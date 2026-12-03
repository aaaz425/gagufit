-- 관리자 권한 테스트 - 로컬에서 `supabase test db`로 실행, 끝에 롤백해 데이터를 남기지 않음
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

-- 계정: 01 관리자, 02 일반 로그인, 03~07 신고자, 99 익명
insert into auth.users (id, is_anonymous)
select ('00000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid, false
from generate_series(1, 7) i;
insert into auth.users (id, is_anonymous)
values ('00000000-0000-4000-8000-000000000099', true);

create function pg_temp.as_user(p_id text, p_anon boolean default false) returns void
language plpgsql as $$
begin
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', p_id, 'role', 'authenticated', 'is_anonymous', p_anon)::text,
    true
  );
  execute 'set local role authenticated';
end;
$$;
grant execute on function pg_temp.as_user(text, boolean) to public;

insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000000001');

set local session_replication_role = replica;
insert into public.posts (id, author_id, title, data, hidden)
values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'hidden post',
   '{"schemaVersion": 1, "room": {"furniture": [{}]}}', true),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', 'one report',
   '{"schemaVersion": 1, "room": {"furniture": [{}]}}', false);
insert into public.post_comments (id, post_id, author_id, body)
values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002',
        '00000000-0000-4000-8000-000000000002', 'rude');
insert into public.reports (reporter_id, post_id)
select ('00000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid,
       '10000000-0000-4000-8000-000000000001'
from generate_series(3, 7) i;
insert into public.reports (reporter_id, post_id)
values ('00000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002');
insert into public.reports (reporter_id, comment_id)
values ('00000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001');
set local session_replication_role = origin;

-- admins 쓰기·읽기 거부 - 일반 로그인, 익명
select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
select throws_ok(
  $$insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000000002')$$,
  '42501', null, '일반 사용자는 스스로 관리자가 될 수 없음'
);
select throws_ok(
  $$select * from public.admins$$,
  '42501', null, '일반 사용자는 admins를 읽을 수 없음'
);
select is((select public.is_admin()), false, '일반 사용자는 관리자가 아님');
reset role;
select pg_temp.as_user('00000000-0000-4000-8000-000000000099', true);
select throws_ok(
  $$insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000000099')$$,
  '42501', null, '익명 사용자는 스스로 관리자가 될 수 없음'
);
reset role;
select throws_ok(
  $$set local role anon; insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000000099')$$,
  '42501', null, 'anon은 admins에 쓸 수 없음'
);
reset role;

-- 관리자용 조회·쓰기 거부 - 일반 로그인
select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
select throws_ok($$select * from public.admin_reports()$$, '42501', null, '일반 사용자는 신고 목록을 읽을 수 없음');
select throws_ok(
  $$select public.admin_unhide('post', '10000000-0000-4000-8000-000000000001')$$,
  '42501', null, '일반 사용자는 숨김을 해제할 수 없음'
);
select throws_ok(
  $$select public.admin_delete('post', '10000000-0000-4000-8000-000000000002')$$,
  '42501', null, '일반 사용자는 admin_delete를 쓸 수 없음'
);
select throws_ok(
  $$insert into public.products (id, base, name, width, depth, height, url, price, checked_at)
    values ('x', 'chair', 'x', 1, 1, 1, 'u', 1, current_date)$$,
  '42501', null, '일반 사용자는 상품을 추가할 수 없음'
);
update public.products set price = 1 where id = 'chair-chairclub-m2';
reset role;
select isnt((select price from public.products where id = 'chair-chairclub-m2'), 1, '일반 사용자의 상품 수정은 반영되지 않음');

-- 익명
select pg_temp.as_user('00000000-0000-4000-8000-000000000099', true);
select throws_ok($$select * from public.admin_reports()$$, '42501', null, '익명 사용자는 신고 목록을 읽을 수 없음');
select throws_ok(
  $$select public.admin_delete('comment', '20000000-0000-4000-8000-000000000001')$$,
  '42501', null, '익명 사용자는 admin_delete를 쓸 수 없음'
);
reset role;

-- 관리자
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
select is((select public.is_admin()), true, '관리자 확인');
select results_eq(
  $$select kind, report_count from public.admin_reports()$$,
  $$values ('post'::text, 5::bigint), ('post'::text, 1::bigint), ('comment'::text, 1::bigint)$$,
  '신고 수 많은 순'
);
select public.admin_unhide('post', '10000000-0000-4000-8000-000000000001');
select public.admin_delete('comment', '20000000-0000-4000-8000-000000000001');
reset role;
select is(
  (select hidden from public.posts where id = '10000000-0000-4000-8000-000000000001')
    or exists (select 1 from public.reports where post_id = '10000000-0000-4000-8000-000000000001'),
  false, '숨김 해제는 신고도 함께 지움'
);
select is(
  (select count(*) from public.post_comments where id = '20000000-0000-4000-8000-000000000001'),
  0::bigint, '관리자는 댓글을 지울 수 있음'
);

-- 상품 - 가격이 바뀌면 기준일 갱신, id 수정 불가
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
update public.products set price = 12345 where id = 'chair-chairclub-m2';
select is(
  (select checked_at from public.products where id = 'chair-chairclub-m2'),
  current_date, '가격 수정 시 기준일 갱신'
);
select throws_ok(
  $$update public.products set id = 'renamed' where id = 'chair-chairclub-m2'$$,
  '42501', null, '관리자도 상품 id는 수정할 수 없음'
);
select throws_ok(
  $$delete from public.products where id = 'chair-chairclub-m2'$$,
  '42501', null, '관리자도 상품을 지울 수 없음'
);
reset role;

select * from finish();
rollback;
