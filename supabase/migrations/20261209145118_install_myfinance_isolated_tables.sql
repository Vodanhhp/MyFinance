
-- MyFinance additive install for Loto Lab. Does not alter or replace any Loto Lab object.
create table if not exists public.mf_accounts (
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

create table if not exists public.mf_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  original_name text,
  canonical_name text not null,
  group_name text not null,
  flow_type text not null default 'review' check (flow_type in ('income','expense','transfer','adjustment','review')),
  source_count integer not null default 0,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  check ((is_system and user_id is null and original_name is not null) or (not is_system and user_id is not null))
);

create table if not exists public.mf_import_batches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  imported_count integer not null default 0,
  review_count integer not null default 0,
  duplicate_count integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.mf_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references public.mf_accounts(id) on delete set null,
  occurred_at timestamptz not null,
  amount numeric(20,2) not null,
  currency text not null default 'VND',
  flow_type text not null check (flow_type in ('income','expense','transfer','adjustment','review')),
  category_id uuid references public.mf_categories(id) on delete set null,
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
  import_batch_id uuid references public.mf_import_batches(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists mf_categories_system_original_uq
  on public.mf_categories(original_name) where is_system;
create unique index if not exists mf_categories_user_canonical_uq
  on public.mf_categories(user_id, canonical_name) where not is_system;
create index if not exists mf_transactions_user_date_idx on public.mf_transactions(user_id, occurred_at desc);
create index if not exists mf_transactions_user_account_idx on public.mf_transactions(user_id, account_id);
create index if not exists mf_transactions_user_category_idx on public.mf_transactions(user_id, category_id);
create index if not exists mf_categories_owner_idx on public.mf_categories(user_id, canonical_name);

alter table public.mf_accounts enable row level security;
alter table public.mf_categories enable row level security;
alter table public.mf_import_batches enable row level security;
alter table public.mf_transactions enable row level security;

drop policy if exists mf_accounts_owner_all on public.mf_accounts;
create policy mf_accounts_owner_all on public.mf_accounts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists mf_categories_read on public.mf_categories;
create policy mf_categories_read on public.mf_categories for select to authenticated
  using (is_system or (select auth.uid()) = user_id);
drop policy if exists mf_categories_owner_write on public.mf_categories;
create policy mf_categories_owner_write on public.mf_categories for all to authenticated
  using (not is_system and (select auth.uid()) = user_id)
  with check (not is_system and (select auth.uid()) = user_id);
drop policy if exists mf_import_batches_owner_all on public.mf_import_batches;
create policy mf_import_batches_owner_all on public.mf_import_batches for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists mf_transactions_owner_all on public.mf_transactions;
create policy mf_transactions_owner_all on public.mf_transactions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.mf_accounts, public.mf_categories, public.mf_import_batches, public.mf_transactions from anon, public;
grant select, insert, update, delete on public.mf_accounts, public.mf_import_batches, public.mf_transactions to authenticated;
grant select, insert, update, delete on public.mf_categories to authenticated;
grant all on public.mf_accounts, public.mf_categories, public.mf_import_batches, public.mf_transactions to service_role;

insert into public.mf_categories
  (original_name, canonical_name, group_name, flow_type, source_count, is_system, created_at)
values
('Mua Hàng','Mua sắm','Chi tiêu','expense','271', true, now()),
('LK, TB Sửa chữa','Linh kiện và thiết bị sửa chữa','Công việc / sửa chữa','expense','229', true, now()),
('Bảo Trì & Sửa Chữa','Bảo trì và sửa chữa','Công việc / sửa chữa','expense','173', true, now()),
('Nạp Tiền','Nạp tiền / điều chuyển','Điều chuyển tiền – cần đối chiếu','transfer','169', true, now()),
('Tiền Ăn','Ăn uống','Sinh hoạt','expense','143', true, now()),
('Rút Tiền','Rút tiền mặt','Điều chuyển tiền – cần đối chiếu','transfer','137', true, now()),
('Tiền Bán Hàng','Doanh thu bán hàng','Thu nhập','income','120', true, now()),
('Phí & Lệ Phí','Phí và lệ phí','Chi tiêu','expense','109', true, now()),
('Thẻ Đt','Điện thoại và viễn thông','Sinh hoạt','expense','95', true, now()),
('Lãi Nhập Vốn','Lãi / lợi nhuận đầu tư','Đầu tư và tài chính','review','90', true, now()),
('Góp Họ','Góp họ','Đầu tư và tài chính – cần đối chiếu','review','81', true, now()),
('Thu Nhập Khác','Thu nhập khác','Thu nhập','income','63', true, now()),
('Tiền Nước','Tiền nước','Hóa đơn gia đình','expense','60', true, now()),
('Chuyển Tiền','Chuyển tiền','Điều chuyển tiền – cần đối chiếu','transfer','57', true, now()),
('Tiền Lương','Lương','Thu nhập','income','56', true, now()),
('Bán Hàng Shopee ','Chưa phân loại','Cần rà soát','review','48', true, now()),
('Gửi Tiết Kiệm','Gửi tiết kiệm','Tiết kiệm và đầu tư','transfer','40', true, now()),
('Rút Tiết Kiệm','Rút tiết kiệm','Tiết kiệm và đầu tư','transfer','37', true, now()),
('Mua Linh Tinh','Mua sắm khác','Chi tiêu','expense','23', true, now()),
('Chứng Khoán','Giao dịch chứng khoán','Đầu tư và tài chính','review','21', true, now()),
('Rút Tiền CK','Rút tiền từ chứng khoán','Đầu tư và tài chính – điều chuyển','transfer','19', true, now()),
('Chi Tiêu','Chi tiêu khác','Chi tiêu','expense','17', true, now()),
('Điều Chỉnh','Điều chỉnh số dư','Điều chỉnh – không tính thu chi','adjustment','16', true, now()),
('Thuốc','Thuốc','Sức khỏe','expense','16', true, now()),
('Nạp Tiền CK','Nạp tiền vào chứng khoán','Đầu tư và tài chính – điều chuyển','transfer','15', true, now()),
('Nạp Ví','Nạp ví','Điều chuyển tiền – cần đối chiếu','transfer','14', true, now()),
('Trả Khách','Hoàn tiền / trả khách','Kinh doanh và bán hàng','review','13', true, now()),
('Nap Tiền CK','Nạp tiền vào chứng khoán','Đầu tư và tài chính – điều chuyển','transfer','12', true, now()),
('Bảo Hiểm','Bảo hiểm','Bảo hiểm','expense','11', true, now()),
('Hoá Đơn','Hóa đơn khác','Hóa đơn gia đình','expense','10', true, now()),
('Tiền Điện','Tiền điện','Hóa đơn gia đình','expense','10', true, now()),
('Thiết Yếu','Chi tiêu thiết yếu','Sinh hoạt','expense','9', true, now()),
('Cho Vay','Cho vay','Cho vay và thu hồi nợ','review','3', true, now()),
('Học Phí','Học phí','Giáo dục','expense','3', true, now()),
('Sức Khoẻ','Chăm sóc sức khỏe','Sức khỏe','expense','3', true, now()),
('Thu Nợ','Thu hồi nợ','Cho vay và thu hồi nợ','review','2', true, now()),
('Đáo Hạn TK','Đáo hạn tiết kiệm','Tiết kiệm và đầu tư – điều chuyển','transfer','2', true, now()),
('Bán Hàng Chotot','Doanh thu bán hàng','Thu nhập','income','2', true, now()),
('Khám Chữa Bệnh','Khám chữa bệnh','Sức khỏe','expense','2', true, now()),
('Chợ Tốt','Doanh thu bán hàng','Thu nhập','income','1', true, now()),
('Quảng cáo ','Chưa phân loại','Cần rà soát','review','1', true, now()),
('Tất Toán TK','Tất toán tiết kiệm','Tiết kiệm và đầu tư – điều chuyển','transfer','1', true, now()),
('Tiền Ngu','Chưa phân loại – cần xác minh','Cần rà soát','review','1', true, now()),
('Hoàn Hàng Shopee ','Chưa phân loại','Cần rà soát','review','1', true, now()),
('Sách,TL','Sách và tài liệu','Giáo dục và tài liệu','expense','1', true, now()),
('Đi Vay','Nhận tiền vay','Vay và trả nợ','review','1', true, now())
on conflict (original_name) where is_system
do update set canonical_name=excluded.canonical_name, group_name=excluded.group_name,
  flow_type=excluded.flow_type, source_count=excluded.source_count;
