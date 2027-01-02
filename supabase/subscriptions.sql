-- Run after schema.sql and platform.sql. New accounts only receive the 3-day trial.
create table if not exists public.subscriptions (
 user_id uuid primary key references auth.users(id) on delete cascade,
 plan_slug text not null default 'premium-monthly' check(plan_slug='premium-monthly'),
 price_egp integer not null default 49 check(price_egp=49),
 billing_interval text not null default 'month' check(billing_interval='month'),
 status text not null default 'trialing' check(status in('trialing','active','past_due','canceled','expired')),
 trial_started_at timestamptz not null default now(),
 trial_ends_at timestamptz not null,
 current_period_start timestamptz,
 current_period_end timestamptz,
 cancel_at_period_end boolean not null default false,
 provider text,
 provider_customer_id text,
 provider_subscription_id text unique,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(trial_ends_at>trial_started_at),
 check(current_period_end is null or current_period_start is null or current_period_end>current_period_start)
);
create index if not exists subscriptions_status_period_idx on public.subscriptions(status,current_period_end);
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon,authenticated;
grant select on public.subscriptions to authenticated;
drop policy if exists "users can read own subscription" on public.subscriptions;
create policy "users can read own subscription" on public.subscriptions for select to authenticated using(auth.uid()=user_id);
create or replace function public.start_medixa_trial_for_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.subscriptions(user_id,status,trial_started_at,trial_ends_at)
 values(new.id,'trialing',coalesce(new.created_at,now()),coalesce(new.created_at,now())+interval '3 days')
 on conflict(user_id) do nothing;
 return new;
end;$$;
drop trigger if exists medixa_new_user_trial on auth.users;
create trigger medixa_new_user_trial after insert on auth.users for each row execute function public.start_medixa_trial_for_new_user();
create or replace function public.has_medixa_premium_access(target_user uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.subscriptions s where s.user_id=target_user and
 ((s.status='trialing' and s.trial_ends_at>now()) or (s.status='active' and s.current_period_end>now())));
$$;
revoke all on function public.has_medixa_premium_access(uuid) from public;
grant execute on function public.has_medixa_premium_access(uuid) to service_role;
