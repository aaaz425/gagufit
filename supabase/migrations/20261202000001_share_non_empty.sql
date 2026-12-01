-- 공유 링크는 가구가 하나 이상 있는 방만 새로 켬 - 이미 켜진 링크는 그대로 유지
create or replace function public.enable_room_share(p_room_id uuid) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
  v_furniture jsonb;
begin
  select r.data -> 'room' -> 'furniture' into v_furniture
  from public.rooms r
  where r.id = p_room_id and r.owner_id = (select auth.uid());
  if not found then
    return null;
  end if;
  select token into v_token from public.room_shares where room_id = p_room_id;
  if v_token is not null then
    return v_token;
  end if;
  if jsonb_typeof(v_furniture) is distinct from 'array'
    or jsonb_array_length(v_furniture) = 0 then
    return null;
  end if;
  insert into public.room_shares (room_id) values (p_room_id)
  on conflict (room_id) do nothing;
  select token into v_token from public.room_shares where room_id = p_room_id;
  return v_token;
end;
$$;
