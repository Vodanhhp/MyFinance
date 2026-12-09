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
- Supabase client và bản nháp schema/RLS được chuẩn bị; đồng bộ đa thiết bị chưa bật

## Chạy local
```bash
npm install
npm run dev
```

Tạo `.env` từ `.env.example` nếu cần cấu hình Supabase. Không commit khóa bí mật hoặc file giao dịch cá nhân.


## Lưu ý hiện trạng
- Repository GitHub hiện ở chế độ công khai; chỉ chứa mã nguồn và danh mục mẫu, tuyệt đối không commit giao dịch cá nhân, file Excel, mật khẩu hoặc khóa Supabase.
- Dữ liệu hiện được lưu cục bộ trong trình duyệt Android/desktop. Xóa dữ liệu trình duyệt có thể làm mất dữ liệu chưa sao lưu.
- Bản nháp cấu trúc cơ sở dữ liệu: `docs/database-schema-draft.sql`. Chưa áp dụng vào dự án Supabase nào.
- Cần kiểm thử build, import/export và xác minh số dư trước khi coi là bản phát hành chính thức.
