-- 신고 목록 상태 필터에 미처리(open = 대기+숨김) 추가

-- 신고된 글·댓글 한 목록 - 미처리(대기·숨김)를 앞에, 그 안에서 신고 수 많은 순
-- p_kind는 post·comment, p_status는 pending·hidden·done·open(대기+숨김), null이면 전체
-- total_count는 필터 뒤 전체 개수
create or replace function public.admin_reports(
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
      and (
        p_status is null
        or t.status = p_status
        or (p_status = 'open' and t.status in ('pending', 'hidden'))
      )
  )
  select f.kind, f.id, f.post_id, f.title, f.body, f.nickname, f.status, f.resolution,
    f.report_count, f.created_at, count(*) over ()
  from f
  order by (f.status = 'done'), f.report_count desc, f.last_reported desc, f.id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;
