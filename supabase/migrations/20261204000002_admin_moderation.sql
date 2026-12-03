-- 신고 처리 기록 - 유지·삭제 모두 시각·결과를 남기고 목록에 완료로 남김
-- 삭제는 행을 지우지 않고 사용자에게만 안 보이게 함(resolution = 'remove'), 유지로 다시 바꿀 수 있음

alter table public.posts
  add column resolution text check (resolution in ('keep', 'remove')),
  add column resolved_at timestamptz;
alter table public.post_comments
  add column resolution text check (resolution in ('keep', 'remove')),
  add column resolved_at timestamptz;

-- 상태 - 처리 뒤 새 신고가 없으면 완료, 있으면 다시 숨김(자동 숨김)·대기
-- 삭제는 새 신고가 들어올 수 없어 항상 완료, 신고가 없고 처리도 안 된 항목은 none
create function private.moderation_status(
  p_hidden boolean,
  p_resolution text,
  p_resolved_at timestamptz,
  p_last_report timestamptz
) returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_resolution = 'remove' then 'done'
    when p_resolution = 'keep' and coalesce(p_last_report, '-infinity') <= p_resolved_at then 'done'
    when p_hidden then 'hidden'
    when p_last_report is null then 'none'
    else 'pending'
  end;
$$;
revoke all on function private.moderation_status(boolean, text, timestamptz, timestamptz) from public, anon;

-- 자동 숨김 - 마지막 처리 이후 서로 다른 5명이 신고하면, 신고 기록은 지우지 않음
create or replace function public.reports_after_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.post_id is not null then
    update public.posts p set hidden = true
    where p.id = new.post_id and not p.hidden and p.resolution is distinct from 'remove'
      and (select count(distinct r.reporter_id) from public.reports r
           where r.post_id = p.id and r.created_at > coalesce(p.resolved_at, '-infinity')) >= 5;
  else
    update public.post_comments c set hidden = true
    where c.id = new.comment_id and not c.hidden and c.resolution is distinct from 'remove'
      and (select count(distinct r.reporter_id) from public.reports r
           where r.comment_id = c.id and r.created_at > coalesce(c.resolved_at, '-infinity')) >= 5;
  end if;
  return null;
end;
$$;

-- 삭제 처리된 글·댓글은 작성자에게도 안 보임
drop policy posts_select on public.posts;
create policy posts_select on public.posts
  for select to authenticated
  using (author_id = (select auth.uid()) and resolution is distinct from 'remove');
drop policy posts_update on public.posts;
create policy posts_update on public.posts
  for update to authenticated
  using (author_id = (select auth.uid()) and resolution is distinct from 'remove')
  with check (author_id = (select auth.uid()));
drop policy posts_delete on public.posts;
create policy posts_delete on public.posts
  for delete to authenticated
  using (author_id = (select auth.uid()) and resolution is distinct from 'remove');

drop policy comments_select on public.post_comments;
create policy comments_select on public.post_comments
  for select to authenticated
  using (author_id = (select auth.uid()) and resolution is distinct from 'remove');
drop policy comments_update on public.post_comments;
create policy comments_update on public.post_comments
  for update to authenticated
  using (
    author_id = (select auth.uid())
    and not hidden
    and resolution is distinct from 'remove'
    and public.is_social_user()
    and private.post_is_visible(post_id)
  )
  with check (author_id = (select auth.uid()));
drop policy comments_delete on public.post_comments;
create policy comments_delete on public.post_comments
  for delete to authenticated
  using (author_id = (select auth.uid()) and resolution is distinct from 'remove');

-- 숨겨졌거나 삭제 처리된 글은 보이지 않는 글 - 추천·댓글 쓰기·수정이 모두 이 함수를 거침
create or replace function private.post_is_visible(p_post uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.posts
    where id = p_post and not hidden and resolution is distinct from 'remove'
  );
$$;

create or replace function public.comments_before_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.post_is_visible(new.post_id) then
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

-- 읽기 뷰 - 열 순서는 그대로, 삭제 처리된 글·댓글을 뺌
create or replace view public.posts_public with (security_barrier) as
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
    where c.post_id = p.id and not c.hidden and c.resolution is distinct from 'remove'
  )::int as comment_count,
  exists (
    select 1 from public.reports r
    where r.post_id = p.id and r.reporter_id = (select auth.uid())
  ) as reported,
  (select count(*) from public.post_likes l where l.post_id = p.id)::int as like_count,
  exists (
    select 1 from public.post_likes l
    where l.post_id = p.id and l.user_id = (select auth.uid())
  ) as liked,
  case
    when jsonb_typeof(p.data -> 'room' -> 'width') = 'number'
      and jsonb_typeof(p.data -> 'room' -> 'depth') = 'number'
    then round(
      (p.data -> 'room' ->> 'width')::numeric * (p.data -> 'room' ->> 'depth')::numeric
    )::bigint
  end as area_cm2
from public.posts p
join public.profiles pr on pr.user_id = p.author_id
where p.resolution is distinct from 'remove'
  and (not p.hidden or p.author_id = (select auth.uid()));

create or replace view public.post_comments_public with (security_barrier) as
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
  c.author_id = p.author_id as is_post_author
from public.post_comments c
join public.posts p on p.id = c.post_id
join public.profiles pr on pr.user_id = c.author_id
where p.resolution is distinct from 'remove'
  and c.resolution is distinct from 'remove'
  and (not p.hidden or p.author_id = (select auth.uid()))
  and (not c.hidden or c.author_id = (select auth.uid()));

-- 관리자 조회·처리 - 모두 is_admin()일 때만, 아니면 42501
drop function public.admin_reports();
drop function public.admin_dismiss(text, uuid);
drop function public.admin_delete(text, uuid);

-- 신고된 글·댓글 한 목록 - 미처리(대기·숨김)를 앞에, 그 안에서 신고 수 많은 순
-- p_kind는 post·comment, p_status는 pending·hidden·done, null이면 전체
-- total_count는 필터 뒤 전체 개수
create function public.admin_reports(
  p_kind text default null,
  p_status text default null,
  p_limit int default 20,
  p_offset int default 0
)
returns table (
  kind text,
  id uuid,
  post_id uuid,
  title text,
  body text,
  nickname text,
  status text,
  resolution text,
  report_count bigint,
  created_at timestamptz,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  with t as (
    select 'post'::text as kind, p.id, p.id as post_id, p.title, null::text as body,
      pr.nickname,
      private.moderation_status(p.hidden, p.resolution, p.resolved_at, max(r.created_at)) as status,
      p.resolution, count(*) as report_count, p.created_at, max(r.created_at) as last_reported
    from public.reports r
    join public.posts p on p.id = r.post_id
    left join public.profiles pr on pr.user_id = p.author_id
    group by p.id, pr.nickname
    union all
    select 'comment'::text, c.id, c.post_id, p.title, c.body,
      pr.nickname,
      private.moderation_status(c.hidden, c.resolution, c.resolved_at, max(r.created_at)),
      c.resolution, count(*), c.created_at, max(r.created_at)
    from public.reports r
    join public.post_comments c on c.id = r.comment_id
    join public.posts p on p.id = c.post_id
    left join public.profiles pr on pr.user_id = c.author_id
    group by c.id, p.title, pr.nickname
  ), f as (
    select * from t
    where (p_kind is null or t.kind = p_kind)
      and (p_status is null or t.status = p_status)
  )
  select f.kind, f.id, f.post_id, f.title, f.body, f.nickname, f.status, f.resolution,
    f.report_count, f.created_at, count(*) over ()
  from f
  order by (f.status = 'done'), f.report_count desc, f.last_reported desc, f.id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;

-- 글 한 건 - 숨김·삭제 처리된 글도
create function public.admin_post(p_id uuid)
returns table (
  id uuid,
  title text,
  description text,
  data jsonb,
  nickname text,
  created_at timestamptz,
  status text,
  resolution text,
  report_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select p.id, p.title, p.description, p.data, pr.nickname, p.created_at,
    private.moderation_status(p.hidden, p.resolution, p.resolved_at,
      (select max(r.created_at) from public.reports r where r.post_id = p.id)),
    p.resolution,
    (select count(*) from public.reports r where r.post_id = p.id)
  from public.posts p
  left join public.profiles pr on pr.user_id = p.author_id
  where p.id = p_id;
end;
$$;

-- 글의 댓글 전체 - 숨김·삭제 처리된 것 포함
create function public.admin_post_comments(p_post uuid)
returns table (
  id uuid,
  body text,
  nickname text,
  created_at timestamptz,
  status text,
  resolution text,
  report_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select c.id, c.body, pr.nickname, c.created_at,
    private.moderation_status(c.hidden, c.resolution, c.resolved_at,
      (select max(r.created_at) from public.reports r where r.comment_id = c.id)),
    c.resolution,
    (select count(*) from public.reports r where r.comment_id = c.id)
  from public.post_comments c
  left join public.profiles pr on pr.user_id = c.author_id
  where c.post_id = p_post
  order by c.created_at, c.id;
end;
$$;

-- 처리 - keep은 숨김을 풀고, remove는 사용자에게 안 보이게 함, 다시 처리하면 바뀜
create function public.admin_resolve(p_kind text, p_id uuid, p_resolution text) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_resolution not in ('keep', 'remove') then
    raise exception 'invalid resolution' using errcode = '22023';
  end if;
  if p_kind = 'post' then
    update public.posts
    set resolution = p_resolution, resolved_at = now(),
        hidden = hidden and p_resolution <> 'keep'
    where id = p_id;
  elsif p_kind = 'comment' then
    update public.post_comments
    set resolution = p_resolution, resolved_at = now(),
        hidden = hidden and p_resolution <> 'keep'
    where id = p_id;
  else
    raise exception 'invalid kind' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.admin_reports(text, text, int, int) from public, anon;
revoke all on function public.admin_post(uuid) from public, anon;
revoke all on function public.admin_post_comments(uuid) from public, anon;
revoke all on function public.admin_resolve(text, uuid, text) from public, anon;
grant execute on function public.admin_reports(text, text, int, int) to authenticated;
grant execute on function public.admin_post(uuid) to authenticated;
grant execute on function public.admin_post_comments(uuid) to authenticated;
grant execute on function public.admin_resolve(text, uuid, text) to authenticated;
