-- 관리자 지정·해제 - SQL Editor에서 `select public.grant_admin('이메일', '메모');`
alter table public.admins
  add column granted_at timestamptz not null default now(),
  add column note text;

create function public.grant_admin(p_email text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user auth.users;
begin
  select * into v_user from auth.users where lower(email) = lower(p_email);
  if not found then
    raise exception 'user not found: %', p_email;
  end if;
  if v_user.is_anonymous then
    raise exception 'anonymous user: %', p_email;
  end if;
  insert into public.admins (user_id, note) values (v_user.id, p_note)
  on conflict (user_id) do update set note = excluded.note;
end;
$$;

create function public.revoke_admin(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(p_email);
  if not found then
    raise exception 'user not found: %', p_email;
  end if;
  delete from public.admins where user_id = v_id;
end;
$$;

revoke all on function public.grant_admin(text, text) from public, anon, authenticated;
revoke all on function public.revoke_admin(text) from public, anon, authenticated;
grant execute on function public.grant_admin(text, text) to service_role;
grant execute on function public.revoke_admin(text) to service_role;
