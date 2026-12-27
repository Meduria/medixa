-- Atomic server-side rate limiting. Only service_role may execute the RPC.
create table if not exists public.api_rate_limits (
  key_hash text not null,
  route text not null,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0,
  primary key (key_hash, route)
);

alter table public.api_rate_limits enable row level security;
revoke all on public.api_rate_limits from public, anon, authenticated;

create or replace function public.consume_api_rate_limit(
  p_key_hash text,
  p_route text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_count integer;
begin
  if p_key_hash is null or length(p_key_hash) <> 64
     or p_route is null or length(p_route) > 80
     or p_limit < 1 or p_limit > 1000
     or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid rate-limit parameters';
  end if;

  insert into public.api_rate_limits(key_hash, route, window_started_at, request_count)
  values (p_key_hash, p_route, now(), 1)
  on conflict (key_hash, route) do update
    set request_count = case
          when public.api_rate_limits.window_started_at
               <= now() - make_interval(secs => p_window_seconds) then 1
          else public.api_rate_limits.request_count + 1
        end,
        window_started_at = case
          when public.api_rate_limits.window_started_at
               <= now() - make_interval(secs => p_window_seconds) then now()
          else public.api_rate_limits.window_started_at
        end
  returning request_count into current_count;

  return current_count <= p_limit;
end;
$$;

revoke all on function public.consume_api_rate_limit(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_api_rate_limit(text, text, integer, integer) to service_role;
