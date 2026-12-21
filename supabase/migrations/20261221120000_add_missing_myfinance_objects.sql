-- Bổ sung các bảng và cột còn thiếu mà MyFinance đang dùng.
-- Chạy được nhiều lần: chỉ tạo khi chưa có, không sửa dữ liệu hiện có.
-- Bảng mf_qr_wallets không còn dùng vì Ví QR chuyển sang lưu trên thiết bị.

-- Cột mã ngân hàng cho ví, dùng để gắn logo và nhận diện ngân hàng.
alter table public.mf_accounts
  add column if not exists bank_code text;

create table if not exists public.mf_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  note text,
  due_at timestamptz not null,
  recurrence_days integer,
  reminder_type text not null default 'general',
  person text,
  amount numeric(20,2),
  status text not null default 'active' check (status in ('active','completed')),
  last_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.mf_reminders
  add column if not exists recurrence_days integer,
  add column if not exists reminder_type text not null default 'general',
  add column if not exists person text,
  add column if not exists amount numeric(20,2),
  add column if not exists last_completed_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists mf_reminders_user_due_idx
  on public.mf_reminders(user_id, due_at);

-- Danh mục ngân hàng do người dùng đọc. Ghi vào bảng này chỉ dùng service role.
create table if not exists public.mf_bank_brands (
  id text primary key,
  name text not null,
  mark text,
  color text,
  aliases jsonb not null default '[]'::jsonb,
  logo_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Lịch sử thanh toán QR, khóa duy nhất theo (user_id, id) cho lệnh upsert.
create table if not exists public.mf_qr_payment_history (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  occurred_at timestamptz not null,
  amount numeric(20,2) not null default 0,
  wallet text,
  category text,
  note text,
  recipient text,
  account text,
  bank_bin text,
  created_at timestamptz not null default now()
);

alter table public.mf_qr_payment_history
  add column if not exists wallet text,
  add column if not exists category text,
  add column if not exists note text,
  add column if not exists recipient text,
  add column if not exists account text,
  add column if not exists bank_bin text;

create unique index if not exists mf_qr_payment_history_user_id_uq
  on public.mf_qr_payment_history(user_id, id);

alter table public.mf_reminders enable row level security;
alter table public.mf_bank_brands enable row level security;
alter table public.mf_qr_payment_history enable row level security;

drop policy if exists mf_reminders_owner_all on public.mf_reminders;
create policy mf_reminders_owner_all on public.mf_reminders for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists mf_bank_brands_read on public.mf_bank_brands;
create policy mf_bank_brands_read on public.mf_bank_brands for select to authenticated
  using (true);

drop policy if exists mf_qr_payment_history_owner_all on public.mf_qr_payment_history;
create policy mf_qr_payment_history_owner_all on public.mf_qr_payment_history for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.mf_reminders, public.mf_bank_brands, public.mf_qr_payment_history from anon, public;
grant select, insert, update, delete on public.mf_reminders to authenticated;
grant select on public.mf_bank_brands to authenticated;
grant select, insert, update, delete on public.mf_qr_payment_history to authenticated;
grant all on public.mf_reminders, public.mf_bank_brands, public.mf_qr_payment_history to service_role;

-- Bảng mf_bank_brands có thể để trống. App tự dùng danh sách ngân hàng mặc định
-- cho tới khi bảng này có dữ liệu.
