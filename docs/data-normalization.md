# Chuẩn hóa dữ liệu Finance Assist → MyFinance

## Phạm vi
- Tệp trung gian được rà soát có 2.208 giao dịch, 46 danh mục gốc và 3 sheet.
- Sheet nhập chính: `Giao dịch - giữ nguyên`.
- Sheet đối chiếu danh mục: `Chuẩn hóa 46 danh mục`.
- Sheet quy tắc: `Lưu ý`.

## Quy tắc bảo toàn
1. Không sửa giá trị gốc của ngày giờ, số tiền, đơn vị tiền, ví, danh mục, cờ báo cáo, sự kiện, ghi chú và các trường dữ liệu gốc khác.
2. Tên danh mục chuẩn và nhóm chuẩn là các trường bổ sung, không thay thế danh mục gốc.
3. Không tự xóa/gộp giao dịch trùng. Ứng dụng chỉ gắn cờ để người dùng đối chiếu.
4. Danh mục chưa rõ như `Tiền Ngu` giữ nguyên và chuyển sang hàng đợi cần xác minh.
5. Các giao dịch chuyển ví, nạp/rút, gửi/rút tiết kiệm, chứng khoán, cho vay/thu hồi nợ và điều chỉnh không được mặc định cộng vào thu nhập/chi tiêu.
6. Các khoản cần xác minh như góp họ, doanh thu sàn chưa phân loại hoặc lãi nhập vốn cần được kiểm tra trước khi chốt báo cáo.

## Quy tắc nhập
- Chọn sheet `Giao dịch - giữ nguyên` nếu tệp có sheet này.
- Dữ liệu được xử lý trong trình duyệt.
- Không upload tệp Excel lên GitHub hoặc bất kỳ kho mã nguồn công khai nào.
- Khi xuất sao lưu, ứng dụng giữ lại các cột gốc trong sheet `Giao dịch - giữ nguyên`, đồng thời thêm cột chuẩn hóa và sheet rút gọn để xem nhanh.

## Giới hạn triển khai hiện tại
Phiên bản khởi tạo lưu trên trình duyệt của thiết bị. Cơ sở dữ liệu Supabase và chính sách Row Level Security đã được chuẩn bị trong `supabase/migrations`, nhưng chưa bật đồng bộ đám mây. Chỉ bật sau khi tạo/cấu hình một dự án Supabase riêng cho MyFinance và kiểm thử nhập, đăng nhập, khôi phục dữ liệu.
