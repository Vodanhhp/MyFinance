# MyFinance — hệ sinh thái 247

Ứng dụng quản lý tài chính cá nhân, thiết kế ưu tiên Android và đồng bộ đa thiết bị qua Supabase.

## Nguyên tắc dữ liệu
- Giữ nguyên dữ liệu giao dịch gốc trong `original_data`; danh mục chuẩn nằm ở trường riêng.
- Không xóa giao dịch trùng; chỉ gắn cờ để đối chiếu.
- Chuyển tiền, nạp/rút, tiết kiệm, chứng khoán, khoản vay và điều chỉnh không mặc định là thu/chi.
- File giao dịch cá nhân không được đưa lên GitHub.
- Bảng MyFinance dùng tiền tố `mf_`, RLS giới hạn theo `auth.uid()`; không sửa bảng hay hàm hiện có của Loto Lab.

## Công nghệ
- React + Vite
- Supabase Auth + PostgreSQL + Row Level Security
- Excel import/export chạy trên trình duyệt
- GitHub Pages, PWA cho Android

## Chạy local
```bash
npm install
cp .env.example .env
npm run dev
```

## Xuất bản
GitHub Actions build và deploy lên GitHub Pages tại `https://vodanhhp.github.io/MyFinance/`.

## Bảo mật
- Frontend chỉ sử dụng Supabase Publishable Key; không sử dụng service-role/secret key.
- RLS chỉ cho phép người dùng đã đăng nhập truy cập dữ liệu của chính họ.
- Repository có thể công khai mã nguồn; không commit workbook, giao dịch cá nhân hoặc mật khẩu.
