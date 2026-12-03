-- 관리자 권한 테스트 - 로컬에서 `supabase test db`로 실행, 끝에 롤백해 데이터를 남기지 않음
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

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

-- 일반 로그인 - 대표 하나씩
select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
select throws_ok(
  $$insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000000002')$$,
  '42501', null, '일반 사용자는 스스로 관리자가 될 수 없음'
);
select throws_ok($$select * from public.admin_reports()$$, '42501', null, '일반 사용자는 신고 목록을 읽을 수 없음');
select throws_ok(
  $$select public.admin_delete('post', '10000000-0000-4000-8000-000000000002')$$,
  '42501', null, '일반 사용자는 신고 대상을 지울 수 없음'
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
select throws_ok(
  $$insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000000099')$$,
  '42501', null, '익명 사용자는 스스로 관리자가 될 수 없음'
);
select throws_ok($$select * from public.admin_reports()$$, '42501', null, '익명 사용자는 신고 목록을 읽을 수 없음');
reset role;

-- 관리자
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
select results_eq(
  $$select report_count from public.admin_reports()
    where id in ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002',
                 '20000000-0000-4000-8000-000000000001')$$,
  $$values (5::bigint), (1::bigint), (1::bigint)$$,
  '신고 수 많은 순'
);
-- 기각 - 숨김 여부와 관계없이 숨김을 풀고 신고를 지움
select public.admin_dismiss('post', '10000000-0000-4000-8000-000000000001');
select public.admin_dismiss('post', '10000000-0000-4000-8000-000000000002');
select public.admin_delete('comment', '20000000-0000-4000-8000-000000000001');
reset role;
select is(
  (select hidden from public.posts where id = '10000000-0000-4000-8000-000000000001')
    or exists (select 1 from public.reports where post_id in (
      '10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002')),
  false, '기각하면 숨김이 풀리고 신고가 지워짐'
);
select is(
  (select count(*) from public.post_comments where id = '20000000-0000-4000-8000-000000000001'),
  0::bigint, '관리자는 댓글을 지울 수 있음'
);

-- 상품 - id 수정 불가, 삭제 불가
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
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
