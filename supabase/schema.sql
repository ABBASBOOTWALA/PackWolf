-- Run this in your Supabase SQL Editor
-- Project: should-i-take-this

-- Move configurations
create table if not exists moves (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users on delete cascade not null,
  origin_city text not null,
  origin_zip  text not null,
  dest_city   text not null,
  dest_zip    text not null,
  move_type   text not null,
  cost_per_cf numeric(6,2) not null,
  created_at  timestamptz default now()
);

alter table moves enable row level security;
create policy "Users own their moves"
  on moves for all using (auth.uid() = user_id);

-- Item decisions
create table if not exists decisions (
  id                  text primary key,
  user_id             uuid references auth.users on delete cascade not null,
  move_id             uuid references moves on delete set null,
  photo_url           text,
  item_name           text not null,
  item_category       text,
  condition           text,
  ai_verdict          text not null,
  user_verdict        text not null,
  volume_cf           numeric(8,2),
  move_cost_usd       numeric(8,2),
  resale_value_usd    numeric(8,2),
  replacement_cost_usd numeric(8,2),
  reasoning           text,
  confidence          text,
  is_sentimental      boolean default false,
  user_note           text,
  created_at          timestamptz default now()
);

alter table decisions enable row level security;
create policy "Users own their decisions"
  on decisions for all using (auth.uid() = user_id);

-- Pricing cache (shared, read-only from client)
create table if not exists pricing_cache (
  slug        text primary key,
  data        jsonb not null,
  updated_at  timestamptz default now()
);

alter table pricing_cache enable row level security;
create policy "Anyone can read pricing cache"
  on pricing_cache for select using (true);

-- Indexes
create index if not exists decisions_user_id_idx on decisions (user_id, created_at desc);
create index if not exists decisions_move_id_idx on decisions (move_id);
