-- add post images

alter table public.posts
  add column image_key text,
  add column image_content_type text;

alter table public.posts drop constraint posts_body_valid;
alter table public.posts add constraint posts_body_valid check (
  body = btrim(body)
  and char_length(body) <= 180
  and body !~ '[\r\n]'
  and (char_length(body) > 0 or image_key is not null)
);

alter table public.posts add constraint posts_image_valid check (
  (image_key is null and image_content_type is null)
  or (
    image_key ~ '^posts/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and image_content_type in ('image/jpeg', 'image/png', 'image/webp', 'image/gif')
  )
);

grant insert (image_key, image_content_type) on public.posts to authenticated;
