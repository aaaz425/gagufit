-- 문의 RLS·작성 제한·관리자 함수 테스트 - 로컬에서 `supabase test db`로 실행, 끝에 롤백
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

-- 계정: 01 관리자, 02·03 일반, 99 익명
insert into auth.users (id, is_anonymous)
select ('00000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid, false
from generate_series(1, 3) i;
insert into auth.users (id, is_anonymous)
values ('00000000-0000-4000-8000-000000000099', true);
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000000001');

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

-- 익명은 쓸 수 없음
select pg_temp.as_user('00000000-0000-4000-8000-000000000099', true);
select throws_ok(
  $$insert into public.inquiries (author_id, kind, body)
    values ('00000000-0000-4000-8000-000000000099', 'other', 'hi')$$,
  '42501', null, '익명은 문의를 쓸 수 없음'
);
reset role;

-- 일반 로그인
select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
select lives_ok(
  $$insert into public.inquiries (author_id, kind, body, url)
    values ('00000000-0000-4000-8000-000000000002', 'furniture', 'need this', 'https://example.com/a')$$,
  '로그인하면 문의를 쓸 수 있음'
);
select throws_ok(
  $$insert into public.inquiries (author_id, kind, body)
    values ('00000000-0000-4000-8000-000000000003', 'other', 'spoof')$$,
  '42501', null, '남의 이름으로는 쓸 수 없음'
);
select throws_ok(
  $$insert into public.inquiries (author_id, kind, body, url)
    values ('00000000-0000-4000-8000-000000000002', 'furniture', 'x', 'javascript:alert(1)')$$,
  '23514', null, 'http(s)가 아닌 링크는 거부'
);
select throws_ok(
  $$insert into public.inquiries (author_id, kind, body, answer, answered_at)
    values ('00000000-0000-4000-8000-000000000002', 'other', 'x', 'self', now())$$,
  '42501', null, '스스로 답변을 넣을 수 없음'
);
-- 시간당 5개 - 이미 1개
insert into public.inquiries (author_id, kind, body)
select '00000000-0000-4000-8000-000000000002', 'other', 'n' || i from generate_series(1, 4) i;
select throws_ok(
  $$insert into public.inquiries (author_id, kind, body)
    values ('00000000-0000-4000-8000-000000000002', 'other', 'sixth')$$,
  'P0001', 'rate_limited', '시간당 5개를 넘으면 거부'
);
select throws_ok($$select * from public.admin_inquiries()$$, '42501', null, '일반 사용자는 관리자 목록을 읽을 수 없음');
reset role;

-- 다른 계정은 남의 문의가 안 보임
select pg_temp.as_user('00000000-0000-4000-8000-000000000003');
select is((select count(*)::int from public.inquiries), 0, '본인 문의만 읽힘');
reset role;

-- 관리자
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
select is(
  (select count(*)::int from public.admin_inquiries('furniture', 'pending')),
  1, '관리자는 유형·상태로 걸러 읽음'
);
select public.admin_answer_inquiry(
  (select id from public.admin_inquiries('furniture') limit 1), ' 곧 추가할게요 '
);
select is(
  (select status || answer from public.admin_inquiries('furniture') limit 1),
  'answered곧 추가할게요', '답변을 저장하면 답변 완료'
);
reset role;
select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
select is(
  (select answer from public.inquiries where kind = 'furniture'),
  '곧 추가할게요', '작성자가 답변을 읽음'
);

select * from finish();
rollback;
