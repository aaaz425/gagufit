-- 커뮤니티 권한·제한 테스트 - 로컬에서 `supabase test db`로 실행, 끝에 롤백해 데이터를 남기지 않음
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

-- 계정: a 작성자, b 다른 사람, c 글 도배, d 댓글 도배, e 신고 도배, r1~r5 신고자, anon 익명
insert into auth.users (id, is_anonymous)
select ('00000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid, false
from generate_series(1, 11) i;
insert into auth.users (id, is_anonymous)
values ('00000000-0000-4000-8000-000000000099', true);

-- 계정 번호: a=01 b=02 c=03 d=04 e=05 r1~r5=06~10 (11은 여유)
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

-- 준비 - 트리거 없이 a의 글 22개와 b의 댓글 1개
set local session_replication_role = replica;
insert into public.posts (id, author_id, title, data)
select
  ('10000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid,
  '00000000-0000-4000-8000-000000000001',
  'post ' || i,
  '{"schemaVersion": 1, "room": {"furniture": [{}]}}'
from generate_series(1, 22) i;
insert into public.post_comments (id, post_id, author_id, body)
values (
  '20000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
  'hello'
);
insert into public.post_comments (id, post_id, author_id, body, hidden)
values (
  '20000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
  'secret',
  true
);
-- 공유 확인용 방 - a의 빈 방과 가구가 있는 방
insert into public.rooms (id, owner_id, name, data)
values
  ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'empty',
   '{"schemaVersion": 1, "room": {"furniture": []}}'),
  ('30000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'full',
   '{"schemaVersion": 1, "room": {"furniture": [{}]}}');
-- 숨겨진 글 23과 그 글에 달린 b의 댓글
insert into public.posts (id, author_id, title, data, hidden)
values (
  '10000000-0000-4000-8000-000000000023',
  '00000000-0000-4000-8000-000000000001',
  'hidden post',
  '{"schemaVersion": 1, "room": {"furniture": [{}]}}',
  true
);
insert into public.post_comments (id, post_id, author_id, body)
values (
  '20000000-0000-4000-8000-000000000003',
  '10000000-0000-4000-8000-000000000023',
  '00000000-0000-4000-8000-000000000002',
  'on hidden'
);
set local session_replication_role = origin;

select is(
  (select count(*)::int from public.profiles where user_id::text like '00000000-0000-4000-8000-0000000000%' and user_id <> '00000000-0000-4000-8000-000000000099'),
  11,
  '소셜 계정은 닉네임이 자동으로 생기고 익명은 없음'
);

-- 익명 쓰기 거부
select pg_temp.as_user('00000000-0000-4000-8000-000000000099', true);
select throws_ok(
  $$insert into public.posts (title, data) values ('x', '{"schemaVersion":1,"room":{"furniture":[{}]}}')$$,
  '42501', null, '익명은 글을 쓸 수 없음'
);
select throws_ok(
  $$insert into public.reports (post_id) values ('10000000-0000-4000-8000-000000000001')$$,
  '42501', null, '익명은 신고할 수 없음'
);
reset role;

-- 남의 글 수정·남의 댓글 삭제 거부 - 오류 없이 0행
select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
update public.posts set title = 'hacked' where id = '10000000-0000-4000-8000-000000000001';
reset role;
select is(
  (select title from public.posts where id = '10000000-0000-4000-8000-000000000001'),
  'post 1', '남의 글은 고칠 수 없음'
);
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
delete from public.post_comments where id = '20000000-0000-4000-8000-000000000001';
reset role;
select is(
  (select count(*)::int from public.post_comments where id = '20000000-0000-4000-8000-000000000001'),
  1, '남의 댓글은 지울 수 없음'
);

-- 댓글 수정 - 남의 댓글·숨겨진 댓글은 거부, 본인 댓글은 edited_at 갱신
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
update public.post_comments set body = 'hacked' where id = '20000000-0000-4000-8000-000000000001';
select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
update public.post_comments set body = 'edited' where id = '20000000-0000-4000-8000-000000000002';
reset role;
select is(
  (select body from public.post_comments where id = '20000000-0000-4000-8000-000000000001'),
  'hello', '남의 댓글은 고칠 수 없음'
);
select is(
  (select body from public.post_comments where id = '20000000-0000-4000-8000-000000000002'),
  'secret', '숨겨진 댓글은 작성자도 고칠 수 없음'
);
select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
update public.post_comments set body = 'mine edited' where id = '20000000-0000-4000-8000-000000000001';
reset role;
select isnt(
  (select edited_at from public.post_comments where id = '20000000-0000-4000-8000-000000000001'),
  null, '본인 댓글을 고치면 edited_at이 채워짐'
);

select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
update public.post_comments set body = 'edited' where id = '20000000-0000-4000-8000-000000000003';
reset role;
select is(
  (select body from public.post_comments where id = '20000000-0000-4000-8000-000000000003'),
  'on hidden', '숨겨진 글의 댓글은 작성자도 고칠 수 없음'
);

-- 글 작성자가 단 댓글 표시 - 글 1은 a의 글, 댓글 1은 b의 댓글
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
insert into public.post_comments (post_id, body)
values ('10000000-0000-4000-8000-000000000001', 'from author');
select is(
  (select array_agg(is_post_author order by body) from public.post_comments_public
   where body in ('mine edited', 'from author')),
  array[true, false], '글 작성자의 댓글만 is_post_author가 true'
);
reset role;

-- hidden 직접 변경 거부
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
select throws_ok(
  $$update public.posts set hidden = true where id = '10000000-0000-4000-8000-000000000001'$$,
  '42501', null, '작성자도 hidden을 바꿀 수 없음'
);
reset role;

-- 글 시간당 5개
select pg_temp.as_user('00000000-0000-4000-8000-000000000003');
insert into public.posts (title, data)
select 'p' || i, '{"schemaVersion":1,"room":{"furniture":[{}]}}' from generate_series(1, 5) i;
select throws_ok(
  $$insert into public.posts (title, data) values ('p6', '{"schemaVersion":1,"room":{"furniture":[{}]}}')$$,
  'P0001', 'rate_limited', '글은 시간당 5개까지'
);
delete from public.posts where author_id = '00000000-0000-4000-8000-000000000003';
select throws_ok(
  $$insert into public.posts (title, data) values ('p7', '{"schemaVersion":1,"room":{"furniture":[{}]}}')$$,
  'P0001', 'rate_limited', '올린 글을 지워도 한도는 그대로'
);
reset role;

-- 방 데이터 최소 형식
select pg_temp.as_user('00000000-0000-4000-8000-000000000011');
select throws_ok(
  $$insert into public.posts (title, data) values ('x', '{"room":{"furniture":[{}]}}')$$,
  '23514', null, 'schemaVersion 없는 방 데이터는 거부'
);
reset role;

-- 빈 방은 올릴 수 없음
select pg_temp.as_user('00000000-0000-4000-8000-000000000011');
select throws_ok(
  $$insert into public.posts (title, data) values ('x', '{"schemaVersion":1,"room":{"furniture":[]}}')$$,
  '23514', null, '가구가 없는 방은 글로 올릴 수 없음'
);
reset role;

-- 빈 방은 공유 링크를 새로 켤 수 없음
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
select is(
  public.enable_room_share('30000000-0000-4000-8000-000000000001'),
  null, '가구가 없는 방은 공유 링크를 켤 수 없음'
);
select isnt(
  public.enable_room_share('30000000-0000-4000-8000-000000000002'),
  null, '가구가 있는 방은 공유 링크를 켤 수 있음'
);
reset role;

-- 댓글 분당 5개
select pg_temp.as_user('00000000-0000-4000-8000-000000000004');
insert into public.post_comments (post_id, body)
select '10000000-0000-4000-8000-000000000001', 'c' || i from generate_series(1, 5) i;
select throws_ok(
  $$insert into public.post_comments (post_id, body) values ('10000000-0000-4000-8000-000000000001', 'c6')$$,
  'P0001', 'rate_limited', '댓글은 분당 5개까지'
);
reset role;

-- 신고 시간당 20개
select pg_temp.as_user('00000000-0000-4000-8000-000000000005');
insert into public.reports (post_id)
select ('10000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid
from generate_series(2, 21) i;
select throws_ok(
  $$insert into public.reports (post_id) values ('10000000-0000-4000-8000-000000000022')$$,
  'P0001', 'rate_limited', '신고는 시간당 20개까지'
);
reset role;

-- 서로 다른 5명 신고 시 자동 숨김 - 4명까지는 보임
select pg_temp.as_user('00000000-0000-4000-8000-000000000006');
insert into public.reports (post_id) values ('10000000-0000-4000-8000-000000000001');
select throws_ok(
  $$insert into public.reports (post_id) values ('10000000-0000-4000-8000-000000000001')$$,
  '23505', null, '같은 글을 두 번 신고할 수 없음'
);
select is(
  (select reported from public.posts_public where id = '10000000-0000-4000-8000-000000000001'),
  true, '내가 신고한 글은 reported가 true'
);
select pg_temp.as_user('00000000-0000-4000-8000-000000000007');
insert into public.reports (post_id) values ('10000000-0000-4000-8000-000000000001');
select pg_temp.as_user('00000000-0000-4000-8000-000000000008');
insert into public.reports (post_id) values ('10000000-0000-4000-8000-000000000001');
select pg_temp.as_user('00000000-0000-4000-8000-000000000009');
insert into public.reports (post_id) values ('10000000-0000-4000-8000-000000000001');
select is(
  (select count(*)::int from public.posts_public where id = '10000000-0000-4000-8000-000000000001'),
  1, '신고 4명까지는 보임'
);
select pg_temp.as_user('00000000-0000-4000-8000-000000000010');
insert into public.reports (post_id) values ('10000000-0000-4000-8000-000000000001');
select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
select is(
  (select count(*)::int from public.posts_public where id = '10000000-0000-4000-8000-000000000001'),
  0, '신고 5명이면 다른 사람에게 숨겨짐'
);
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
select is(
  (select hidden from public.posts_public where id = '10000000-0000-4000-8000-000000000001'),
  true, '작성자에게는 숨겨진 상태로 보임'
);
reset role;

-- 뷰 응답에 계정 id 없음
select is(
  (select count(*)::int from information_schema.columns
   where table_schema = 'public'
     and table_name in ('posts_public', 'post_comments_public')
     and column_name in ('author_id', 'user_id')),
  0, '뷰에 작성자 계정 id가 없음'
);

-- 닉네임 중복·허용 문자
select set_config('t.nick', (select nickname from public.profiles where user_id = '00000000-0000-4000-8000-000000000001'), false);
select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
select throws_ok(
  format(
    $$update public.profiles set nickname = %L where user_id = '00000000-0000-4000-8000-000000000002'$$,
    current_setting('t.nick')
  ),
  '23505', null, '다른 사람과 같은 닉네임은 안 됨'
);
select throws_ok(
  format(
    $$update public.profiles set nickname = %L where user_id = '00000000-0000-4000-8000-000000000002'$$,
    '가' || chr(160) || '나'
  ),
  '23514', null, '보이지 않는 공백이 든 닉네임은 안 됨'
);
reset role;

-- 추천 - 같은 글 중복 불가, 숨겨진 글 불가, 내 글 불가, 익명 불가
select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
insert into public.post_likes (post_id) values ('10000000-0000-4000-8000-000000000002');
select throws_ok(
  $$insert into public.post_likes (post_id) values ('10000000-0000-4000-8000-000000000002')$$,
  '23505', null, '같은 글을 두 번 추천할 수 없음'
);
reset role;
update public.posts set hidden = true where id = '10000000-0000-4000-8000-000000000003';
select pg_temp.as_user('00000000-0000-4000-8000-000000000002');
select throws_ok(
  $$insert into public.post_likes (post_id) values ('10000000-0000-4000-8000-000000000003')$$,
  'P0001', 'post_unavailable', '숨겨진 글은 추천할 수 없음'
);
reset role;
select pg_temp.as_user('00000000-0000-4000-8000-000000000001');
select throws_ok(
  $$insert into public.post_likes (post_id) values ('10000000-0000-4000-8000-000000000005')$$,
  'P0001', 'post_unavailable', '내 글은 추천할 수 없음'
);
reset role;
select pg_temp.as_user('00000000-0000-4000-8000-000000000099', true);
select throws_ok(
  $$insert into public.post_likes (post_id) values ('10000000-0000-4000-8000-000000000004')$$,
  '42501', null, '익명 계정은 추천할 수 없음'
);
reset role;

select * from finish();
rollback;
