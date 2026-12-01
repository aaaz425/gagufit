-- 쇼룸 후속 - 숨겨진 글 댓글 수정 막기, 빈도 제한 기록 표, 프로필 없는 작성 막기

-- API에 노출되지 않는 스키마 - /rpc로 호출되지 않게
create schema if not exists private;
grant usage on schema private to authenticated;

-- 글이 숨겨지지 않았는지 - 남의 글은 posts 정책상 직접 못 읽어 소유자 권한으로 확인
create function private.post_is_visible(p_post uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.posts where id = p_post and not hidden);
$$;
revoke all on function private.post_is_visible(uuid) from public, anon;
grant execute on function private.post_is_visible(uuid) to authenticated;

-- 댓글 수정도 쓰기와 같게 - 숨겨진 글의 댓글은 못 고침
drop policy comments_update on public.post_comments;
create policy comments_update on public.post_comments
  for update to authenticated
  using (
    author_id = (select auth.uid())
    and not hidden
    and public.is_social_user()
    and private.post_is_visible(post_id)
  )
  with check (author_id = (select auth.uid()));

-- 글·댓글 작성 기록 - 지워도 남아 빈도 제한이 풀리지 않음, 사용자는 직접 접근 불가
create table public.rate_events (
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('post', 'comment')),
  created_at timestamptz not null default now()
);
create index rate_events_user_idx on public.rate_events (user_id, kind, created_at desc);
alter table public.rate_events enable row level security;
revoke all on public.rate_events from anon, authenticated;

-- 이미 올라온 글·댓글로 기록을 채움 - 제한 창(1시간) 안의 것만
insert into public.rate_events (user_id, kind, created_at)
select author_id, 'post', created_at from public.posts
where created_at > now() - interval '1 hour';
insert into public.rate_events (user_id, kind, created_at)
select author_id, 'comment', created_at from public.post_comments
where created_at > now() - interval '1 hour';

-- 닉네임이 끝내 없으면 뷰 조인에서 빠져 안 보이는 글이 되므로 막음
create or replace function public.posts_before_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.ensure_profile(new.author_id);
  if not exists (select 1 from public.profiles where user_id = new.author_id) then
    raise exception 'profile_unavailable' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext(new.author_id::text));
  if (
    select count(*) from public.rate_events
    where user_id = new.author_id and kind = 'post'
      and created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  -- 제한 창(1시간)을 지난 기록 정리
  delete from public.rate_events
  where user_id = new.author_id and created_at < now() - interval '1 hour';
  insert into public.rate_events (user_id, kind) values (new.author_id, 'post');
  return new;
end;
$$;

create or replace function public.comments_before_insert() returns trigger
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
  if not exists (select 1 from public.profiles where user_id = new.author_id) then
    raise exception 'profile_unavailable' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext(new.author_id::text));
  if (
    select count(*) from public.rate_events
    where user_id = new.author_id and kind = 'comment'
      and created_at > now() - interval '1 minute'
  ) >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  delete from public.rate_events
  where user_id = new.author_id and created_at < now() - interval '1 hour';
  insert into public.rate_events (user_id, kind) values (new.author_id, 'comment');
  return new;
end;
$$;
