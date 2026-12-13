-- Run supabase-products.sql first to create public.is_admin().
alter table public.reviews
  add column if not exists owner_reply text,
  add column if not exists owner_reply_at timestamptz;

update public.reviews
set status = 'Approved'
where status is null or status = 'Pending review';

alter table public.reviews enable row level security;

grant select on table public.reviews to anon, authenticated;
revoke update, delete on table public.reviews from public, anon, authenticated;
grant update, delete on table public.reviews to authenticated;

drop policy if exists "Allow public review reads" on public.reviews;
create policy "Allow public review reads"
on public.reviews
for select
to anon, authenticated
using (status = 'Approved');

drop policy if exists "Allow authenticated owner replies" on public.reviews;
create policy "Allow authenticated owner replies"
on public.reviews
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Allow authenticated owner deletion" on public.reviews;
create policy "Allow authenticated owner deletion"
on public.reviews
for delete
to authenticated
using (public.is_admin());

INSERT INTO public.admin_users (user_id)
VALUES ('YOUR-ADMIN-USER-UUID')
ON CONFLICT DO NOTHING;
