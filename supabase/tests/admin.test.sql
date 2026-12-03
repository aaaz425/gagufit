-- 관리자 권한·신고 처리 테스트 - 로컬에서 `supabase test db`로 실행, 끝에 롤백해 데이터를 남기지 않음
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

-- 계정: 01 관리자, 02 글 작성자, 03~12 신고자·열람자, 99 익명
insert into auth.users (id, is_anonymous)
select ('00000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid, false
from generate_series(1, 12) i;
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
select public.ensure_profile('00000000-0000-4000-8000-000000000002');

-- 글 1은 신고 5건으로 숨겨진 상태(처리 전 신고는 2시간 전), 글 2는 신고 1건과 댓글 하나(신고 1건)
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
insert into public.reports (reporter_id, post_id, created_at)
select ('00000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid,
       '10000000-0000-4000-8000-000000000001', now() - interval '2 hours'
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
  $$select public.admin_resolve('post', '10000000-0000-4000-8000-000000000002', 'remove')$$,
  '42501', null, '일반 사용자는 신고를 처리할 수 없음'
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

-- 관리자 - 미처리 우선, 신고 수 많은 순 (내 데이터만 골라 비교)
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
select results_eq(
  $$select report_count from public.admin_reports()
    where id in ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002',
                 '20000000-0000-4000-8000-000000000001')$$,
  $$values (5::bigint), (1::bigint), (1::bigint)$$,
  '신고 수 많은 순'
);

-- 유지 - 숨김이 풀리고 완료, 신고 기록은 남음
select public.admin_resolve('post', '10000000-0000-4000-8000-000000000001', 'keep');
select is(
  (select status from public.admin_reports('post', 'done')
   where id = '10000000-0000-4000-8000-000000000001'),
  'done', '유지하면 완료'
);
select is(
  (select count(*) from public.admin_reports(null, 'open')
   where id = '10000000-0000-4000-8000-000000000001'),
  0::bigint, '미처리 필터에서는 완료가 빠짐'
);
reset role;
select is(
  (select hidden from public.posts where id = '10000000-0000-4000-8000-000000000001'),
  false, '유지하면 숨김이 풀림'
);
select is(
  (select count(*) from public.reports where post_id = '10000000-0000-4000-8000-000000000001'),
  5::bigint, '신고 기록은 지워지지 않음'
);

-- 자동 숨김은 처리 이후 신고만 셈 - 새 4건은 그대로, 5건째에 숨김
update public.posts set resolved_at = now() - interval '1 hour'
where id = '10000000-0000-4000-8000-000000000001';
insert into public.reports (reporter_id, post_id)
select ('00000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid,
       '10000000-0000-4000-8000-000000000001'
from generate_series(8, 11) i;
select is(
  (select hidden from public.posts where id = '10000000-0000-4000-8000-000000000001'),
  false, '처리 이후 신고 4건으로는 숨겨지지 않음'
);
insert into public.reports (reporter_id, post_id)
values ('00000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000001');
select is(
  (select hidden from public.posts where id = '10000000-0000-4000-8000-000000000001'),
  true, '처리 이후 5건째 신고에 다시 숨겨짐'
);

-- 삭제 처리 - 사용자 조회에서 빠짐, 유지로 되돌리면 다시 보임
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
select public.admin_resolve('post', '10000000-0000-4000-8000-000000000002', 'remove');
reset role;
select pg_temp.as_user('00000000-0000-4000-8000-000000000003');
select is(
  (select count(*) from public.posts_public where id = '10000000-0000-4000-8000-000000000002'),
  0::bigint, '삭제 처리된 글은 쇼룸 조회에서 빠짐'
);
select is(
  (select count(*) from public.post_comments_public where post_id = '10000000-0000-4000-8000-000000000002'),
  0::bigint, '삭제 처리된 글의 댓글도 빠짐'
);
reset role;
select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
select is(
  (select count(*) from public.posts where id = '10000000-0000-4000-8000-000000000002'),
  0::bigint, '작성자도 삭제 처리된 글을 볼 수 없음'
);
reset role;
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
select public.admin_resolve('post', '10000000-0000-4000-8000-000000000002', 'keep');
select public.admin_resolve('comment', '20000000-0000-4000-8000-000000000001', 'remove');
reset role;
select pg_temp.as_user('00000000-0000-4000-8000-000000000003');
select is(
  (select count(*) from public.posts_public where id = '10000000-0000-4000-8000-000000000002'),
  1::bigint, '유지로 되돌리면 글이 다시 보임'
);
select is(
  (select count(*) from public.post_comments_public where post_id = '10000000-0000-4000-8000-000000000002'),
  0::bigint, '삭제 처리된 댓글은 조회에서 빠짐'
);
reset role;

-- 상품 - id 수정 불가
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
