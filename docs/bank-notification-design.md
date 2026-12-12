# Thiết kế nhận thông báo ngân hàng — MyFinance

## Phạm vi an toàn
- Chỉ repository `Vodanhhp/MyFinance`; tuyệt đối không thay đổi BAOTRI Mini.
- Phương án A: mọi thông báo tạo giao dịch nháp; người dùng phải xác nhận trước khi ghi giao dịch và cập nhật số dư.
- Ngân hàng khởi đầu: ACB, VietinBank, MB Bank.
- Không đọc OTP, mật khẩu hoặc thông báo ngoài các ứng dụng ngân hàng được người dùng chọn.
- Nội dung thông báo thô xử lý cục bộ trên thiết bị; không đồng bộ nguyên văn lên Supabase.

## Bản xem trước giao diện
Trang Cài đặt > Nhận thông báo ngân hàng thể hiện:
- Chọn ngân hàng được phép nhận.
- Trạng thái tích hợp Android.
- Luồng nhận → phân tích → chờ xác nhận.
- Danh sách giao dịch chờ duyệt (ban đầu trống).
- Nêu rõ web không thể đọc thông báo điện thoại.

Các checkbox trong bản xem trước chưa bật dịch vụ nhận thông báo thực tế; nút cấp quyền Android bị khóa có chủ đích để không tạo cảm giác tính năng đã hoạt động.

## Kiến trúc triển khai thực tế tiếp theo
1. Android `NotificationListenerService` lọc package ID của ngân hàng đã chọn.
2. Parser tạo bản nháp có amount, direction, bank, memo, timestamp và mã tham chiếu nếu có.
3. Dedupe bằng mã tham chiếu; fallback hash nội dung chuẩn hóa + thời gian + ngân hàng.
4. Pending review lưu cục bộ trước; không ghi `mf_transactions` trước khi người dùng duyệt.
5. Khi xác nhận, gọi luồng lưu giao dịch hiện có của MyFinance; không tự cập nhật số dư độc lập.
6. Ghi trạng thái accepted / dismissed / parse_failed để kiểm tra, không lưu OTP hoặc toàn bộ lịch sử notification.

## Điều kiện nghiệm thu
- Bản web hiển thị trang cấu hình nhưng không tuyên bố có thể đọc thông báo.
- APK xin quyền Notification Access bằng trang cài đặt hệ thống, sau khi người dùng chủ động thao tác.
- Test thực tế trên ACB, VietinBank, MB Bank; thông báo bị ẩn hoặc thiếu số tiền phải chuyển sang nhập tay.
- Thử app foreground, background, màn hình khóa và app bị vuốt khỏi recent; không cam kết bắt 100% nếu Android/OEM chặn dịch vụ.
- Xác nhận lưu mới tạo đúng một giao dịch và cập nhật số dư theo logic hiện tại.
