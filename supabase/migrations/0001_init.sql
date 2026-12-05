-- LayerUp schema (run in Supabase SQL editor)
create extension if not exists "pgcrypto";

create table if not exists workshops (
  id uuid primary key,
  name text not null,
  invite_code text unique,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists workshop_members (
  id uuid primary key,
  workshop_id uuid references workshops(id) on delete cascade,
  user_id uuid not null,
  email text,
  role text check (role in ('owner','operator')),
  updated_at timestamptz default now()
);

create table if not exists cost_settings (
  id uuid primary key,
  workshop_id uuid references workshops(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz default now()
);

create table if not exists filament_spools (
  id uuid primary key,
  workshop_id uuid references workshops(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz default now()
);

create table if not exists product_templates (
  id uuid primary key,
  workshop_id uuid references workshops(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz default now()
);

create table if not exists jobs (
  id uuid primary key,
  workshop_id uuid references workshops(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz default now()
);

create table if not exists workplaces (
  id uuid primary key,
  workshop_id uuid references workshops(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz default now()
);

create table if not exists customer_orders (
  id uuid primary key,
  workshop_id uuid references workshops(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz default now()
);

create table if not exists stock_movements (
  id uuid primary key,
  workshop_id uuid references workshops(id) on delete cascade,
  spool_id uuid,
  job_id uuid,
  delta_grams numeric not null,
  reason text,
  created_at timestamptz default now()
);

-- Enable RLS and allow authenticated workshop members (customize as needed)
alter table workshops enable row level security;
alter table jobs enable row level security;
alter table product_templates enable row level security;
alter table filament_spools enable row level security;
alter table workplaces enable row level security;
alter table customer_orders enable row level security;

create or replace function public.apply_stock_movement(
  p_spool_id uuid,
  p_delta numeric,
  p_workshop_id uuid,
  p_job_id uuid default null,
  p_reason text default 'adjust'
) returns void
language plpgsql
security definer
as $$
begin
  insert into stock_movements(id, workshop_id, spool_id, job_id, delta_grams, reason)
  values (gen_random_uuid(), p_workshop_id, p_spool_id, p_job_id, p_delta, p_reason);
end;
$$;
