-- 모델룸 RLS·제한 테스트 - 로컬에서 `supabase test db`로 실행, 끝에 롤백
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, is_anonymous)
values
  ('00000000-0000-4000-8000-000000000001', false),
  ('00000000-0000-4000-8000-000000000002', false);
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000000001');

insert into public.model_rooms (id, name, pyeong, published, data)
values
  ('t-open', '공개', 4, true, '{"schemaVersion":3,"room":{}}'),
  ('t-hidden', '비공개', 4, false, '{"schemaVersion":3,"room":{}}');

create function pg_temp.as_user(p_id text) returns void
language plpgsql as $$
begin
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', p_id, 'role', 'authenticated', 'is_anonymous', false)::text,
    true
  );
  execute 'set local role authenticated';
end;
$$;
grant execute on function pg_temp.as_user(text) to public;

set local role anon;
select is(
  (select count(*) from public.model_rooms where id like 't-%'), 1::bigint,
  'anon은 공개된 것만 읽음'
);
reset role;

select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
select is(
  (select count(*) from public.model_rooms where id like 't-%'), 1::bigint,
  '일반 계정도 공개된 것만 읽음'
);
select throws_ok(
  $$insert into public.model_rooms (name, pyeong, data)
    values ('x', 4, '{"room":{}}')$$,
  '42501', null, '일반 계정은 등록할 수 없음'
);
update public.model_rooms set name = 'y' where id = 't-open';
delete from public.model_rooms where id = 't-open';
reset role;

select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
select is(
  (select count(*) from public.model_rooms where id like 't-%'), 2::bigint,
  '관리자는 비공개도 읽음'
);
select lives_ok(
  $$insert into public.model_rooms (name, pyeong, data)
    values ('새 방', 6, '{"schemaVersion":3,"room":{}}')$$,
  '관리자는 등록'
);
select throws_ok(
  $$insert into public.model_rooms (name, pyeong, data)
    values ('큰 방', 6, jsonb_build_object('room', jsonb_build_object('pad', repeat('a', 50000))))$$,
  '23514', null, '50KB를 넘으면 거부'
);
select lives_ok(
  $$update public.model_rooms set published = false where id = 't-open'$$,
  '관리자는 공개 전환'
);
select is(
  (select name from public.model_rooms where id = 't-open'), '공개',
  '일반 계정의 수정은 적용되지 않음'
);
select is(
  (select count(*) from public.model_rooms where id = 't-open'), 1::bigint,
  '일반 계정의 삭제는 적용되지 않음'
);
select throws_ok(
  $$update public.model_rooms set id = 'other' where id = 't-open'$$,
  '42501', null, 'id는 바꿀 수 없음'
);
delete from public.model_rooms where id = 't-hidden';
select is(
  (select count(*) from public.model_rooms where id = 't-hidden'), 0::bigint,
  '관리자는 삭제'
);
reset role;

select * from finish();
rollback;
