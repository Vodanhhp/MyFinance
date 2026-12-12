-- Add stable ordering and visual grouping metadata for private MyFinance QR wallets.
alter table public.mf_qr_wallets
  add column if not exists sort_order integer not null default 0,
  add column if not exists color_index integer not null default 0;

create index if not exists mf_qr_wallets_owner_order_idx
  on public.mf_qr_wallets(user_id, sort_order, created_at);
