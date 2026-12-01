-- 커뮤니티 - 닉네임, 게시글(방 스냅숏), 댓글, 신고
-- 모든 표는 계정 삭제 시 on delete cascade로 함께 삭제
-- 읽기는 아래 뷰로만 - 작성자 계정 id를 응답에 담지 않음

-- 닉네임 - 소셜 계정만 가짐, 익명 계정은 없음
create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  -- 한글·영문·숫자, 단어 사이 일반 공백 하나만 - 폭 없는 공백·NBSP 등으로 같아 보이는 이름을 막음
  nickname text not null
    check (
      char_length(nickname) between 2 and 12
      and nickname ~ '^[가-힣A-Za-z0-9]+( [가-힣A-Za-z0-9]+)*$'
    ),
  created_at timestamptz not null default now()
);

-- 대소문자·공백 무시 중복 불가
create unique index profiles_nickname_key
  on public.profiles (lower(replace(nickname, ' ', '')));

alter table public.profiles enable row level security;
create policy profiles_select on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));
create policy profiles_update on public.profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (nickname) on public.profiles to authenticated;

-- 형용사+가구+숫자 4자리 - 겹치면 숫자만 바꿔 20번까지, 그래도 겹치면 가구핏+숫자 8자리로 최대 20번
-- 끝내 못 만들어도 예외를 내지 않음 - 가입·소셜 연결을 막지 않고, 글·댓글을 쓸 때 다시 시도
create function public.ensure_profile(p_user uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_adj text[] := array[
    '포근한', '아늑한', '단정한', '느긋한', '반짝이는', '따뜻한',
    '고요한', '산뜻한', '말랑한', '튼튼한', '깔끔한', '푹신한'
  ];
  v_item text[] := array[
    '소파', '책상', '침대', '의자', '서랍장', '책장',
    '식탁', '러그', '협탁', '옷장', '스툴', '조명'
  ];
  v_try integer := 0;
  v_name text;
begin
  if exists (select 1 from public.profiles where user_id = p_user) then
    return;
  end if;
  while v_try < 40 loop
    v_try := v_try + 1;
    if v_try <= 20 then
      v_name := v_adj[1 + floor(random() * array_length(v_adj, 1))::int]
        || v_item[1 + floor(random() * array_length(v_item, 1))::int]
        || lpad(floor(random() * 10000)::int::text, 4, '0');
    else
      v_name := '가구핏' || lpad(floor(random() * 100000000)::bigint::text, 8, '0');
    end if;
    begin
      insert into public.profiles (user_id, nickname) values (p_user, v_name);
      return;
    exception when unique_violation then
      -- 같은 계정 프로필이 동시에 생겼으면 끝
      if exists (select 1 from public.profiles where user_id = p_user) then
        return;
      end if;
    end;
  end loop;
end;
$$;
revoke all on function public.ensure_profile(uuid) from public, anon, authenticated;

-- 소셜 계정이 생길 때 - 신규 가입, 또는 익명이 아니게 바뀔 때
create function public.handle_social_user() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not new.is_anonymous then
    begin
      perform public.ensure_profile(new.id);
    exception when others then
      -- 닉네임 때문에 가입·소셜 연결이 실패하지 않게
      null;
    end;
  end if;
  return new;
end;
$$;
revoke all on function public.handle_social_user() from public, anon, authenticated;

create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.handle_social_user();
create trigger on_auth_user_social_profile
  after update of is_anonymous on auth.users
  for each row
  when (old.is_anonymous and not new.is_anonymous)
  execute function public.handle_social_user();

-- 기존 소셜 계정
do $$
declare
  r record;
begin
  for r in select id from auth.users where not is_anonymous loop
    perform public.ensure_profile(r.id);
  end loop;
end;
$$;

-- 게시글 - data는 올린 시점 SavedRoom 스냅숏, 원본 방과 이어지지 않음
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 40),
  description text not null default '' check (char_length(btrim(description)) <= 500),
  data jsonb not null check (
    octet_length(data::text) <= 50000
    -- 키가 없으면 null이라 check를 통과하므로 coalesce
    and coalesce(jsonb_typeof(data -> 'schemaVersion') = 'number', false)
    and coalesce(jsonb_typeof(data -> 'room') = 'object', false)
    -- 가구가 하나 이상 있는 방만 - 배열이 아니거나 키가 없으면 거부
    and case
      when jsonb_typeof(data -> 'room' -> 'furniture') = 'array'
        then jsonb_array_length(data -> 'room' -> 'furniture') > 0
      else false
    end
  ),
  -- 신고 5명 이상이면 자동으로 켜짐, 해제는 DB에서만
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index posts_created_idx on public.posts (created_at desc, id desc);
create index posts_author_idx on public.posts (author_id, created_at desc);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  author_id uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 300),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  -- 본문을 고친 시각 - 트리거가 채움
  edited_at timestamptz
);
create index post_comments_post_idx on public.post_comments (post_id, created_at);
create index post_comments_author_idx on public.post_comments (author_id, created_at desc);

-- 같은 사람이 같은 대상을 두 번 신고할 수 없음
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references auth.users on delete cascade,
  post_id uuid references public.posts on delete cascade,
  comment_id uuid references public.post_comments on delete cascade,
  created_at timestamptz not null default now(),
  check ((post_id is null) <> (comment_id is null)),
  unique (reporter_id, post_id),
  unique (reporter_id, comment_id)
);
create index reports_post_idx on public.reports (post_id);
create index reports_comment_idx on public.reports (comment_id);

-- 쓰기는 익명이 아닌 계정만
create function public.is_social_user() returns boolean
language sql
stable
set search_path = ''
as $$
  select not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, true);
$$;

alter table public.posts enable row level security;
alter table public.post_comments enable row level security;
alter table public.reports enable row level security;

-- 표 직접 읽기는 본인 것만 - 남의 글은 아래 뷰로
create policy posts_select on public.posts
  for select to authenticated using (author_id = (select auth.uid()));
create policy posts_insert on public.posts
  for insert to authenticated
  with check (author_id = (select auth.uid()) and public.is_social_user());
create policy posts_update on public.posts
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));
create policy posts_delete on public.posts
  for delete to authenticated using (author_id = (select auth.uid()));

create policy comments_select on public.post_comments
  for select to authenticated using (author_id = (select auth.uid()));
create policy comments_insert on public.post_comments
  for insert to authenticated
  with check (author_id = (select auth.uid()) and public.is_social_user());
-- 본인의 숨겨지지 않은 댓글만 고침
create policy comments_update on public.post_comments
  for update to authenticated
  using (author_id = (select auth.uid()) and not hidden and public.is_social_user())
  with check (author_id = (select auth.uid()));
create policy comments_delete on public.post_comments
  for delete to authenticated using (author_id = (select auth.uid()));

create policy reports_insert on public.reports
  for insert to authenticated
  with check (reporter_id = (select auth.uid()) and public.is_social_user());

-- hidden은 어떤 경로로도 사용자가 바꿀 수 없게 열 단위로만 허용
revoke all on public.posts, public.post_comments, public.reports from anon, authenticated;
grant select, delete on public.posts, public.post_comments to authenticated;
grant insert (title, description, data) on public.posts to authenticated;
grant update (title, description) on public.posts to authenticated;
grant insert (post_id, body) on public.post_comments to authenticated;
grant update (body) on public.post_comments to authenticated;
grant insert (post_id, comment_id) on public.reports to authenticated;

-- 도배 방지 - 게시글 계정당 시간당 5개, 댓글 분당 5개(신고는 아래), 숨겨진 글에는 댓글 불가
create function public.posts_before_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- 닉네임이 없는 계정 보정
  perform public.ensure_profile(new.author_id);
  -- 같은 계정의 병렬 요청이 한도를 넘지 않게 직렬화
  perform pg_advisory_xact_lock(hashtext(new.author_id::text));
  if (
    select count(*) from public.posts
    where author_id = new.author_id and created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create function public.comments_before_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.posts where id = new.post_id and not hidden
  ) then
    raise exception 'post_unavailable' using errcode = 'P0001';
  end if;
  perform public.ensure_profile(new.author_id);
  perform pg_advisory_xact_lock(hashtext(new.author_id::text));
  if (
    select count(*) from public.post_comments
    where author_id = new.author_id and created_at > now() - interval '1 minute'
  ) >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- 신고는 계정당 시간당 20개
create function public.reports_before_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.reporter_id::text));
  if (
    select count(*) from public.reports
    where reporter_id = new.reporter_id and created_at > now() - interval '1 hour'
  ) >= 20 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create function public.comments_before_update() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.body is distinct from old.body then
    new.edited_at = now();
  end if;
  return new;
end;
$$;

-- 서로 다른 5명이 신고하면 자동 숨김
create function public.reports_after_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.post_id is not null then
    update public.posts set hidden = true
    where id = new.post_id and not hidden
      and (select count(distinct reporter_id) from public.reports
           where post_id = new.post_id) >= 5;
  else
    update public.post_comments set hidden = true
    where id = new.comment_id and not hidden
      and (select count(distinct reporter_id) from public.reports
           where comment_id = new.comment_id) >= 5;
  end if;
  return null;
end;
$$;

revoke all on function public.posts_before_insert() from public, anon, authenticated;
revoke all on function public.comments_before_insert() from public, anon, authenticated;
revoke all on function public.reports_before_insert() from public, anon, authenticated;
revoke all on function public.reports_after_insert() from public, anon, authenticated;

create trigger posts_before_insert
  before insert on public.posts
  for each row execute function public.posts_before_insert();
create trigger comments_before_insert
  before insert on public.post_comments
  for each row execute function public.comments_before_insert();
create trigger comments_before_update
  before update on public.post_comments
  for each row execute function public.comments_before_update();
create trigger reports_before_insert
  before insert on public.reports
  for each row execute function public.reports_before_insert();
create trigger reports_after_insert
  after insert on public.reports
  for each row execute function public.reports_after_insert();

-- 읽기 뷰 - 숨겨지지 않은 글, 작성자 본인은 숨겨진 글도
-- 소유자 권한으로 읽고(security_invoker 끔) 작성자 id 대신 닉네임과 mine만 내려 줌
create view public.posts_public with (security_barrier) as
select
  p.id,
  p.title,
  p.description,
  p.data,
  p.created_at,
  p.hidden,
  pr.nickname,
  p.author_id = (select auth.uid()) as mine,
  (
    select count(*) from public.post_comments c
    where c.post_id = p.id and not c.hidden
  )::int as comment_count,
  -- 내가 이미 신고했는지 - 다른 사람의 신고는 알 수 없음
  exists (
    select 1 from public.reports r
    where r.post_id = p.id and r.reporter_id = (select auth.uid())
  ) as reported
from public.posts p
join public.profiles pr on pr.user_id = p.author_id
where not p.hidden or p.author_id = (select auth.uid());

create view public.post_comments_public with (security_barrier) as
select
  c.id,
  c.post_id,
  c.body,
  c.created_at,
  c.hidden,
  pr.nickname,
  c.author_id = (select auth.uid()) as mine,
  exists (
    select 1 from public.reports r
    where r.comment_id = c.id and r.reporter_id = (select auth.uid())
  ) as reported,
  c.edited_at,
  -- 글 작성자가 단 댓글 - 계정 id 대신 여부만
  c.author_id = p.author_id as is_post_author
from public.post_comments c
join public.posts p on p.id = c.post_id
join public.profiles pr on pr.user_id = c.author_id
where (not p.hidden or p.author_id = (select auth.uid()))
  and (not c.hidden or c.author_id = (select auth.uid()));

revoke all on public.posts_public, public.post_comments_public from public, anon;
grant select on public.posts_public, public.post_comments_public to authenticated;
