-- 관리자 - 신고 처리, 상품 관리
-- 지정은 SQL로 직접 insert만: insert into public.admins (user_id) values ('<auth.users id>');
create table public.admins (
  user_id uuid primary key references auth.users on delete cascade
);
alter table public.admins enable row level security;
-- 정책 없음 + 권한 회수 - 앱 역할은 읽기·쓰기 모두 불가
revoke all on public.admins from public, anon, authenticated;

create function public.is_admin() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 상품 - id는 저장된 방의 presetId라 수정 불가, 삭제 권한 없음
create policy products_insert on public.products
  for insert to authenticated with check ((select public.is_admin()));
create policy products_update on public.products
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
grant insert on public.products to authenticated;
grant update (base, name, width, depth, height, color, url, price, checked_at, image_url)
  on public.products to authenticated;

-- 가격이 바뀌면 기준일도 오늘로 - 같은 수정에서 기준일을 직접 바꿨으면 그대로
create function public.products_before_update() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.price is distinct from old.price
    and new.checked_at is not distinct from old.checked_at then
    new.checked_at := current_date;
  end if;
  return new;
end;
$$;
revoke all on function public.products_before_update() from public, anon, authenticated;
create trigger products_before_update
  before update on public.products
  for each row execute function public.products_before_update();

-- 신고된 글·댓글 - 신고 수 많은 순, 관리자만
-- 반환 id는 글·댓글 id, post_id는 댓글이 달린 글(글이면 자기 id)
create function public.admin_reports()
returns table (
  kind text,
  id uuid,
  post_id uuid,
  excerpt text,
  hidden boolean,
  report_count bigint,
  last_reported_at timestamptz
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
  select 'post'::text, p.id, p.id, p.title, p.hidden, count(*), max(r.created_at)
  from public.reports r join public.posts p on p.id = r.post_id
  group by p.id
  union all
  select 'comment'::text, c.id, c.post_id, c.body, c.hidden, count(*), max(r.created_at)
  from public.reports r join public.post_comments c on c.id = r.comment_id
  group by c.id
  order by 6 desc, 7 desc;
end;
$$;

-- 숨김 해제 - 신고도 함께 지움, 남기면 다음 신고 한 건에 바로 다시 숨겨짐
create function public.admin_unhide(p_kind text, p_id uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_kind = 'post' then
    update public.posts set hidden = false where id = p_id;
    delete from public.reports where post_id = p_id;
  elsif p_kind = 'comment' then
    update public.post_comments set hidden = false where id = p_id;
    delete from public.reports where comment_id = p_id;
  else
    raise exception 'invalid kind' using errcode = '22023';
  end if;
end;
$$;

-- 삭제 - 신고·댓글은 cascade
create function public.admin_delete(p_kind text, p_id uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_kind = 'post' then
    delete from public.posts where id = p_id;
  elsif p_kind = 'comment' then
    delete from public.post_comments where id = p_id;
  else
    raise exception 'invalid kind' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.admin_reports() from public, anon;
revoke all on function public.admin_unhide(text, uuid) from public, anon;
revoke all on function public.admin_delete(text, uuid) from public, anon;
grant execute on function public.admin_reports() to authenticated;
grant execute on function public.admin_unhide(text, uuid) to authenticated;
grant execute on function public.admin_delete(text, uuid) to authenticated;
