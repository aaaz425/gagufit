-- 문의 - 가구 요청·기타를 한 표로, 상태는 answered_at 유무(대기·답변 완료)
create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('furniture', 'other')),
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  -- 가구 요청의 상품 링크
  url text check (url is null or (char_length(url) <= 500 and url ~* '^https?://')),
  answer text check (answer is null or char_length(btrim(answer)) between 1 and 2000),
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  check ((answer is null) = (answered_at is null))
);
create index inquiries_author_idx on public.inquiries (author_id, created_at desc);
create index inquiries_created_idx on public.inquiries (created_at desc);

alter table public.inquiries enable row level security;

-- 본인 문의만 읽고, 쓰기는 익명이 아닌 계정만 - 수정·삭제는 없음, 답변은 관리자 함수로만
create policy inquiries_select on public.inquiries
  for select to authenticated using (author_id = (select auth.uid()));
create policy inquiries_insert on public.inquiries
  for insert to authenticated
  with check (author_id = (select auth.uid()) and public.is_social_user());
revoke all on public.inquiries from public, anon, authenticated;
grant select on public.inquiries to authenticated;
grant insert (kind, body, url) on public.inquiries to authenticated;

-- 도배 방지 - 계정당 시간당 5개, 닉네임이 없는 계정은 보정(관리자 표에 보임)
create function public.inquiries_before_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.ensure_profile(new.author_id);
  perform pg_advisory_xact_lock(hashtext('inquiry' || new.author_id::text));
  if (
    select count(*) from public.inquiries
    where author_id = new.author_id and created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.inquiries_before_insert() from public, anon, authenticated;
create trigger inquiries_before_insert
  before insert on public.inquiries
  for each row execute function public.inquiries_before_insert();

-- 관리자 목록 - 대기를 앞에, 오래된 순(먼저 온 것부터 답함), 답변 완료는 최근 순
-- p_kind는 furniture·other, p_status는 pending·answered, null이면 전체
-- total_count는 필터 뒤 전체 개수
create function public.admin_inquiries(
  p_kind text default null,
  p_status text default null,
  p_limit int default 20,
  p_offset int default 0
)
returns table (
  id uuid,
  kind text,
  body text,
  url text,
  nickname text,
  status text,
  answer text,
  answered_at timestamptz,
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
  with f as (
    select i.id, i.kind, i.body, i.url, pr.nickname,
      case when i.answered_at is null then 'pending' else 'answered' end as status,
      i.answer, i.answered_at, i.created_at
    from public.inquiries i
    left join public.profiles pr on pr.user_id = i.author_id
    where (p_kind is null or i.kind = p_kind)
      and (
        p_status is null
        or (p_status = 'pending' and i.answered_at is null)
        or (p_status = 'answered' and i.answered_at is not null)
      )
  )
  select f.id, f.kind, f.body, f.url, f.nickname, f.status, f.answer, f.answered_at,
    f.created_at, count(*) over ()
  from f
  order by (f.status = 'answered'),
    case when f.status = 'pending' then f.created_at end asc,
    f.created_at desc, f.id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;

create function public.admin_inquiry(p_id uuid)
returns table (
  id uuid,
  kind text,
  body text,
  url text,
  nickname text,
  status text,
  answer text,
  answered_at timestamptz,
  created_at timestamptz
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
  select i.id, i.kind, i.body, i.url, pr.nickname,
    case when i.answered_at is null then 'pending' else 'answered' end,
    i.answer, i.answered_at, i.created_at
  from public.inquiries i
  left join public.profiles pr on pr.user_id = i.author_id
  where i.id = p_id;
end;
$$;

-- 답변 저장·수정 - 저장할 때마다 답변 시각을 갱신
create function public.admin_answer_inquiry(p_id uuid, p_answer text) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.inquiries set answer = btrim(p_answer), answered_at = now() where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_inquiries(text, text, int, int) from public, anon;
revoke all on function public.admin_inquiry(uuid) from public, anon;
revoke all on function public.admin_answer_inquiry(uuid, text) from public, anon;
grant execute on function public.admin_inquiries(text, text, int, int) to authenticated;
grant execute on function public.admin_inquiry(uuid) to authenticated;
grant execute on function public.admin_answer_inquiry(uuid, text) to authenticated;
