-- 쇼룸 추천 - 계정당 글마다 1회, 목록 정렬·필터용 열 추가

create table public.post_likes (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  -- 같은 글 중복 추천 불가
  primary key (post_id, user_id)
);
create index post_likes_user_idx on public.post_likes (user_id);

alter table public.post_likes enable row level security;
create policy post_likes_select on public.post_likes
  for select to authenticated using (user_id = (select auth.uid()));
create policy post_likes_insert on public.post_likes
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_social_user());
create policy post_likes_delete on public.post_likes
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.post_likes from anon, authenticated;
grant select, delete on public.post_likes to authenticated;
grant insert (post_id) on public.post_likes to authenticated;

-- 숨겨졌거나 없는 글, 내 글은 추천 불가 - 남의 글은 표를 직접 못 읽어 트리거에서 확인
create function public.post_likes_before_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.posts
    where id = new.post_id and not hidden and author_id <> new.user_id
  ) then
    raise exception 'post_unavailable' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.post_likes_before_insert() from public, anon, authenticated;

create trigger post_likes_before_insert
  before insert on public.post_likes
  for each row execute function public.post_likes_before_insert();

-- 기존 열 순서를 지키고 끝에 추가 - area_cm2는 방 바닥 면적(cm²), 치수가 없으면 null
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
    where c.post_id = p.id and not c.hidden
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
where not p.hidden or p.author_id = (select auth.uid());

revoke all on public.posts_public from public, anon;
grant select on public.posts_public to authenticated;
