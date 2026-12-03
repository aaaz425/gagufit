-- 신고 표에 작성자 닉네임·작성일·댓글의 글 제목을 함께 내려 줌
drop function public.admin_reports();

-- 글은 title, 댓글은 body와 달린 글의 title - 신고 수 많은 순, 같으면 최근 신고 순
create function public.admin_reports()
returns table (
  kind text,
  id uuid,
  title text,
  body text,
  nickname text,
  hidden boolean,
  report_count bigint,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select t.kind, t.id, t.title, t.body, t.nickname, t.hidden, t.report_count, t.created_at
  from (
    select 'post'::text as kind, p.id, p.title, null::text as body, pr.nickname,
      p.hidden, count(*) as report_count, p.created_at, max(r.created_at) as last_reported
    from public.reports r
    join public.posts p on p.id = r.post_id
    left join public.profiles pr on pr.user_id = p.author_id
    group by p.id, pr.nickname
    union all
    select 'comment'::text, c.id, p.title, c.body, pr.nickname,
      c.hidden, count(*), c.created_at, max(r.created_at)
    from public.reports r
    join public.post_comments c on c.id = r.comment_id
    join public.posts p on p.id = c.post_id
    left join public.profiles pr on pr.user_id = c.author_id
    group by c.id, p.title, pr.nickname
  ) t
  order by t.report_count desc, t.last_reported desc;
end;
$$;
revoke all on function public.admin_reports() from public, anon;
grant execute on function public.admin_reports() to authenticated;
