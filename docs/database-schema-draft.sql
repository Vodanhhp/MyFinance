-- MyFinance: private-by-owner schema. Never import personal transactions into GitHub.
create extension if not exists pgcrypto;

create table if not exists public.finance_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  account_type text not null default 'cash',
  opening_balance numeric(20,2) not null default 0,
  opening_balance_date date,
  currency text not null default 'VND',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, name)
);

create table if not exists public.finance_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  original_name text,
  name text not null,
  group_name text not null,
  flow_type text not null default 'review' check (flow_type in ('income','expense','transfer','adjustment','review')),
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references public.finance_accounts(id) on delete set null,
  occurred_at timestamptz not null,
  amount numeric(20,2) not null,
  currency text not null default 'VND',
  flow_type text not null check (flow_type in ('income','expense','transfer','adjustment','review')),
  category_id uuid references public.finance_categories(id) on delete set null,
  original_category text,
  canonical_category text,
  canonical_group text,
  note text not null default '',
  event_name text,
  excluded_from_reports boolean not null default false,
  transfer_pair_id uuid,
  duplicate_flag text,
  review_flag text,
  source_name text,
  source_row_number integer,
  original_data jsonb not null default '{}'::jsonb,
  import_batch_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.finance_import_batches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  imported_count integer not null default 0,
  review_count integer not null default 0,
  duplicate_count integer not null default 0,
  created_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists finance_transactions_user_date_idx on public.finance_transactions(user_id, occurred_at desc);
create index if not exists finance_transactions_user_account_idx on public.finance_transactions(user_id, account_id);
create index if not exists finance_transactions_user_category_idx on public.finance_transactions(user_id, category_id);
create index if not exists finance_categories_owner_idx on public.finance_categories(user_id, name);

alter table public.finance_accounts enable row level security;
alter table public.finance_categories enable row level security;
alter table public.finance_transactions enable row level security;
alter table public.finance_import_batches enable row level security;

create policy "accounts_owner_all" on public.finance_accounts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "categories_owner_read" on public.finance_categories for select to authenticated using (user_id is null or (select auth.uid()) = user_id);
create policy "categories_owner_write" on public.finance_categories for all to authenticated using ((select auth.uid()) = user_id and user_id is not null) with check ((select auth.uid()) = user_id and user_id is not null);
create policy "transactions_owner_all" on public.finance_transactions for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "import_batches_owner_all" on public.finance_import_batches for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Supabase Data API grants; RLS policies above restrict rows to the signed-in owner.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_accounts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_import_batches TO authenticated;
