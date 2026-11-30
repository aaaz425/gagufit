-- 탈퇴 - 본인 계정만, rooms·room_shares·room_handoffs는 on delete cascade로 함께 삭제
create function public.delete_account() returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

-- 익명 방 넘기기 - 로그인 뒤 이 기기의 익명 방을 계정으로 옮기거나 익명 계정째 폐기
-- 토큰은 익명 계정이 발급하고, 로그인한 계정이 한 번만 쓸 수 있음
-- "다음에 선택"을 위해 익명 계정 보관 기간(90일)만큼 유효
create table public.room_handoffs (
  token text primary key default translate(
    encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_'
  ),
  from_user uuid not null references auth.users on delete cascade,
  expires_at timestamptz not null default now() + interval '90 days'
);

-- 정책 없이 RLS만 켬 - 접근은 아래 함수로만
alter table public.room_handoffs enable row level security;
revoke all on public.room_handoffs from anon, authenticated;

-- 익명 계정만 발급, 이전 토큰과 만료분은 정리, 익명이 아니면 null
create function public.issue_room_handoff() returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  if not coalesce(
    (select u.is_anonymous from auth.users u where u.id = (select auth.uid())),
    false
  ) then
    return null;
  end if;
  delete from public.room_handoffs
  where from_user = (select auth.uid()) or expires_at < now();
  insert into public.room_handoffs (from_user)
  values ((select auth.uid()))
  returning token into v_token;
  return v_token;
end;
$$;

-- 만료 전 토큰이면 발급한 익명 계정의 방을 현재 계정으로 옮기고 옮긴 개수를 돌려줌
-- 로그인한(익명 아닌) 계정만 쓸 수 있고, 맞는 토큰은 한 번 쓰면 사라짐
-- 틀린 토큰은 아무것도 지우지 않고, 만료된 토큰은 쓸 수 없으며 다음 발급 때 정리됨
create function public.claim_room_handoff(p_token text) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_from uuid;
  v_count integer;
begin
  if (select auth.uid()) is null
    or coalesce(
      (select u.is_anonymous from auth.users u where u.id = (select auth.uid())),
      true
    ) then
    return 0;
  end if;
  delete from public.room_handoffs
  where token = p_token and expires_at > now()
  returning from_user into v_from;
  if v_from is null or v_from = (select auth.uid()) then
    return 0;
  end if;
  -- 발급 뒤 소셜 연결 등으로 익명이 아니게 된 계정의 방은 옮기지 않음
  if not exists (
    select 1 from auth.users u where u.id = v_from and u.is_anonymous
  ) then
    return 0;
  end if;
  update public.rooms set owner_id = (select auth.uid()) where owner_id = v_from;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- 폐기 - 토큰을 발급한 익명 계정을 삭제, 방·공유 링크는 on delete cascade로 함께 삭제
-- claim과 같은 조건 - 로그인한 계정만, 맞는 토큰 한 번, 아직 익명인 계정만
create function public.discard_room_handoff(p_token text) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_from uuid;
begin
  if (select auth.uid()) is null
    or coalesce(
      (select u.is_anonymous from auth.users u where u.id = (select auth.uid())),
      true
    ) then
    return;
  end if;
  delete from public.room_handoffs
  where token = p_token and expires_at > now()
  returning from_user into v_from;
  if v_from is null or v_from = (select auth.uid()) then
    return;
  end if;
  delete from auth.users u where u.id = v_from and u.is_anonymous;
end;
$$;

revoke all on function public.issue_room_handoff() from public, anon;
revoke all on function public.claim_room_handoff(text) from public, anon;
grant execute on function public.issue_room_handoff() to authenticated;
grant execute on function public.claim_room_handoff(text) to authenticated;
revoke all on function public.discard_room_handoff(text) from public, anon;
grant execute on function public.discard_room_handoff(text) to authenticated;
