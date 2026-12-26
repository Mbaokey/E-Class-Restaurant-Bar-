create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  category text not null,
  price numeric(10, 2) not null check (price >= 0),
  quantity integer not null default 0 check (quantity >= 0),
  image_url text,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products
  add column if not exists name text,
  add column if not exists quantity integer not null default 0;

alter table public.products enable row level security;

-- Add the owner's auth.users.id here after running this setup.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
revoke all on table public.admin_users from public, anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;

revoke all on public.products from public, anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

drop policy if exists "Public can view available products" on public.products;
create policy "Public can view available products"
on public.products
for select
to anon, authenticated
using (is_available = true);

drop policy if exists "Authenticated owners can manage products" on public.products;
create policy "Authenticated owners can manage products"
on public.products
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Authenticated owners can upload product images" on storage.objects;
create policy "Authenticated owners can upload product images"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Authenticated owners can update product images" on storage.objects;
create policy "Authenticated owners can update product images"
on storage.objects
for update
to authenticated
using (bucket_id = 'product-images' and public.is_admin())
with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Authenticated owners can delete product images" on storage.objects;
create policy "Authenticated owners can delete product images"
on storage.objects
for delete
to authenticated
using (bucket_id = 'product-images' and public.is_admin());

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_phone text not null,
  delivery_address text not null,
  notes text not null default '',
  items jsonb not null,
  total numeric(10, 2) not null check (total >= 0),
  status text not null default 'New'
    check (status in ('New', 'Confirmed', 'Preparing', 'Out for delivery', 'Completed', 'Cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders enable row level security;

revoke all on public.orders from public, anon, authenticated;
grant select, update on public.orders to authenticated;

drop policy if exists "Authenticated owners can manage orders" on public.orders;
create policy "Authenticated owners can manage orders"
on public.orders
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

create or replace function public.place_order(
  p_customer_name text,
  p_customer_phone text,
  p_delivery_address text,
  p_notes text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order_id uuid;
  v_item jsonb;
  v_product products%rowtype;
  v_quantity integer;
  v_total numeric(10, 2) := 0;
  v_items jsonb := '[]'::jsonb;
begin
  if nullif(btrim(p_customer_name), '') is null
    or nullif(btrim(p_customer_phone), '') is null
    or nullif(btrim(p_delivery_address), '') is null then
    raise exception 'Customer name, phone number and delivery address are required.';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty.';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    begin
      v_quantity := (v_item ->> 'quantity')::integer;
    exception when invalid_text_representation then
      raise exception 'Every order item must have a valid quantity.';
    end;

    if v_quantity < 1 then
      raise exception 'Every order item must have a quantity of at least one.';
    end if;

    select *
    into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid
      and is_available = true
      and quantity >= v_quantity
    for update;

    if not found then
      raise exception 'One or more products are unavailable or have insufficient stock.';
    end if;

    update public.products
    set quantity = quantity - v_quantity,
        updated_at = now()
    where id = v_product.id;

    v_total := v_total + (v_product.price * v_quantity);
    v_items := v_items || jsonb_build_object(
      'product_id', v_product.id,
      'name', v_product.name,
      'price', v_product.price,
      'quantity', v_quantity
    );
  end loop;

  insert into public.orders (
    customer_name,
    customer_phone,
    delivery_address,
    notes,
    items,
    total
  ) values (
    btrim(p_customer_name),
    btrim(p_customer_phone),
    btrim(p_delivery_address),
    btrim(coalesce(p_notes, '')),
    v_items,
    v_total
  )
  returning id into v_order_id;

  return v_order_id;
end;
$$;

revoke all on function public.place_order(text, text, text, text, jsonb) from public;
grant execute on function public.place_order(text, text, text, text, jsonb) to anon, authenticated;

drop function if exists public.get_customer_orders(text);

create or replace function public.get_customer_order(p_order_id uuid)
returns table (
  id uuid,
  status text,
  created_at timestamptz,
  total numeric,
  items jsonb
)
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select order_row.id, order_row.status, order_row.created_at, order_row.total, order_row.items
  from public.orders as order_row
  where order_row.id = p_order_id;
$$;

revoke all on function public.get_customer_order(uuid) from public, anon, authenticated;
grant execute on function public.get_customer_order(uuid) to anon, authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end;
$$;
