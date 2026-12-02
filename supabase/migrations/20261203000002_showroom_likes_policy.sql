-- 추천 검사를 트리거에서 insert 정책으로 - 숨겨진 글·내 글은 정책 거부(42501)

drop trigger post_likes_before_insert on public.post_likes;
drop function public.post_likes_before_insert();

-- 내 글은 posts 정책으로 읽히므로 not exists로 확인, 남의 글 숨김은 private.post_is_visible
drop policy post_likes_insert on public.post_likes;
create policy post_likes_insert on public.post_likes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_social_user()
    and private.post_is_visible(post_id)
    and not exists (
      select 1 from public.posts p
      where p.id = post_id and p.author_id = (select auth.uid())
    )
  );
