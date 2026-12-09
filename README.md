# MyFinance — 247 ecosystem

Ứng dụng quản lý tài chính cá nhân, thiết kế mobile-first cho Android và desktop.

## Nguyên tắc dữ liệu
- Không sửa/xóa dữ liệu giao dịch gốc khi nhập.
- Danh mục chuẩn được lưu ở trường riêng; giữ nguyên tên danh mục gốc để đối chiếu.
- Giao dịch chuyển ví, nạp/rút tiền, tiết kiệm và chứng khoán không mặc định là thu/chi.
- Giao dịch nghi trùng chỉ được gắn cờ, không tự xóa.
- File nhập được đọc ngay trên thiết bị; không đưa dữ liệu tài chính cá nhân lên GitHub.

## Công nghệ
- React + Vite
- Local-first storage ở giai đoạn khởi tạo
- Supabase adapter/schema được chuẩn bị cho đồng bộ đa thiết bị sau khi cấu hình dự án riêng

## Chạy local
```bash
npm install
npm run dev
```

Tạo `.env` từ `.env.example` nếu cần cấu hình Supabase. Không commit khóa bí mật hoặc file giao dịch cá nhân.
