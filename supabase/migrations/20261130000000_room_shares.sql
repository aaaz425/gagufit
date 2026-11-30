-- 공유 상태는 rooms 밖에 둠 - rooms 갱신은 updated_at 트리거라 편집기 저장 충돌 감지가 깨짐
create table public.room_shares (
  room_id uuid primary key references public.rooms on delete cascade,
  token text not null unique default translate(
    encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_'
  ),
  created_at timestamptz not null default now()
);

-- 정책 없이 RLS만 켬 - 접근은 아래 함수로만
alter table public.room_shares enable row level security;
revoke all on public.room_shares from anon, authenticated;

-- 내 방이면 기존 링크 그대로, 없으면 새로 만듦
create function public.enable_room_share(p_room_id uuid) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  if not exists (
    select 1 from public.rooms
    where id = p_room_id and owner_id = (select auth.uid())
  ) then
    return null;
  end if;
  insert into public.room_shares (room_id) values (p_room_id)
  on conflict (room_id) do nothing;
  select token into v_token from public.room_shares where room_id = p_room_id;
  return v_token;
end;
$$;

-- 지우면 다시 켤 때 새 토큰
create function public.disable_room_share(p_room_id uuid) returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.room_shares s
  using public.rooms r
  where s.room_id = p_room_id
    and r.id = s.room_id
    and r.owner_id = (select auth.uid());
$$;

-- 꺼져 있거나 내 방이 아니면 null
create function public.get_room_share(p_room_id uuid) returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.token
  from public.room_shares s
  join public.rooms r on r.id = s.room_id
  where s.room_id = p_room_id
    and r.owner_id = (select auth.uid());
$$;

-- 로그인 없이 읽는 단 하나의 경로 - 방 하나의 이름·데이터·수정일만
create function public.get_shared_room(p_token text)
returns table (name text, data jsonb, updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.name, r.data, r.updated_at
  from public.room_shares s
  join public.rooms r on r.id = s.room_id
  where s.token = p_token;
$$;

revoke all on function public.enable_room_share(uuid) from public, anon;
revoke all on function public.disable_room_share(uuid) from public, anon;
revoke all on function public.get_room_share(uuid) from public, anon;
revoke all on function public.get_shared_room(text) from public;
grant execute on function public.enable_room_share(uuid) to authenticated;
grant execute on function public.disable_room_share(uuid) to authenticated;
grant execute on function public.get_room_share(uuid) to authenticated;
grant execute on function public.get_shared_room(text) to anon, authenticated;
