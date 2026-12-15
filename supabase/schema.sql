-- Medixa paid-access foundation
-- Run in the Supabase SQL Editor only after creating a Supabase project.
-- IMPORTANT: Do not put service-role keys in browser code.

create extension if not exists pgcrypto;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text,
  product_type text not null check (product_type in ('subscription', 'course', 'question_bank')),
  price_egp integer not null check (price_egp >= 0),
  billing_period text check (billing_period in ('month', 'quarter', 'year', 'one_time')),
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id),
  provider text not null check (provider in ('kashier', 'paymob')),
  provider_order_id text unique,
  provider_transaction_id text unique,
  amount_egp integer not null check (amount_egp >= 0),
  currency text not null default 'EGP',
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunded')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table if not exists public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id),
  purchase_id uuid references public.purchases(id),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- Content belongs in the database, not in publicly deployed HTML/JavaScript.
create table if not exists public.learning_items (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  item_type text not null check (item_type in ('question', 'lesson', 'article', 'explanation')),
  topic text,
  content jsonb not null,
  sort_order integer not null default 0,
  is_free_preview boolean not null default false,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists purchases_user_status_idx on public.purchases(user_id, status);
create index if not exists entitlements_user_product_idx on public.entitlements(user_id, product_id);
create unique index if not exists entitlements_purchase_unique on public.entitlements(purchase_id) where purchase_id is not null;
create index if not exists learning_items_product_order_idx on public.learning_items(product_id, sort_order);
create unique index if not exists learning_items_product_sort_unique on public.learning_items(product_id, sort_order);

alter table public.products enable row level security;
alter table public.purchases enable row level security;
alter table public.entitlements enable row level security;
alter table public.learning_items enable row level security;

-- Public can see active product descriptions/prices, never payment records.
drop policy if exists "Anyone can view active products" on public.products;

create policy "Anyone can view active products"
  on public.products for select
  using (active = true);

drop policy if exists "Users can view their own purchases" on public.purchases;

create policy "Users can view their own purchases"
  on public.purchases for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can view their own entitlements" on public.entitlements;

create policy "Users can view their own entitlements"
  on public.entitlements for select to authenticated
  using (auth.uid() = user_id);

-- Only published free previews are public. Paid items require a current entitlement.
create or replace function public.has_learning_access(target_product uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.entitlements e
    where e.user_id = auth.uid()
      and e.product_id = target_product
      and e.revoked_at is null
      and e.starts_at <= now()
      and (e.expires_at is null or e.expires_at > now())
  );
$$;

revoke all on function public.has_learning_access(uuid) from public;
grant execute on function public.has_learning_access(uuid) to anon, authenticated;

drop policy if exists "Published previews and entitled content are readable" on public.learning_items;

create policy "Published previews and entitled content are readable"
  on public.learning_items for select
  using (
    published = true
    and (
      is_free_preview = true
      or (auth.uid() is not null and public.has_learning_access(product_id))
    )
  );

-- There are intentionally no client INSERT/UPDATE/DELETE policies for purchases,
-- entitlements, or learning content. A trusted server/webhook using the service
-- role must verify provider signatures and grant/revoke access.
