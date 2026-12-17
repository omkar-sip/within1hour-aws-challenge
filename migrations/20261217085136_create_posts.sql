create table public.posts (
  id bigint generated always as identity primary key,
  owner_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  body text not null,
  author_name text not null,
  created_at timestamptz not null default now(),
  constraint posts_body_valid check (
    body = btrim(body)
    and char_length(body) between 1 and 180
    and body !~ '[\r\n]'
  ),
  constraint posts_author_name_valid check (
    author_name = btrim(author_name)
    and char_length(author_name) between 1 and 50
    and author_name !~ '[\r\n]'
  )
);

create index posts_newest_idx on public.posts (created_at desc, id desc);
create index posts_owner_id_idx on public.posts (owner_id);

alter table public.posts enable row level security;

create policy posts_select_signed_in on public.posts for select
  to authenticated using (true);
create policy posts_insert_own on public.posts for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy posts_update_own on public.posts for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy posts_delete_own on public.posts for delete
  to authenticated using ((select auth.uid()) = owner_id);

revoke all on public.posts from anon, authenticated;
grant select, delete on public.posts to authenticated;
grant insert (body, author_name) on public.posts to authenticated;
grant update (body) on public.posts to authenticated;
