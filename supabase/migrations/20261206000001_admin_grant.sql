-- 관리자 지정·해제
alter table public.admins
  add column granted_at timestamptz not null default now(),
  add column note text;

create function public.grant_admin(p_email text, p_note text default null)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_user auth.users;
begin
  begin
    select * into strict v_user from auth.users where lower(email) = lower(p_email);
  exception
    when no_data_found then raise exception 'user not found: %', p_email;
    when too_many_rows then raise exception 'multiple users: %', p_email;
  end;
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
set search_path = ''
as $$
declare
  v_id uuid;
begin
  begin
    select id into strict v_id from auth.users where lower(email) = lower(p_email);
  exception
    when no_data_found then raise exception 'user not found: %', p_email;
    when too_many_rows then raise exception 'multiple users: %', p_email;
  end;
  delete from public.admins where user_id = v_id;
end;
$$;

revoke all on function public.grant_admin(text, text) from public, anon, authenticated;
revoke all on function public.revoke_admin(text) from public, anon, authenticated;
