# MyFinance 247 — Design System

**Trạng thái:** Chuẩn giao diện chính thức hiện tại  
**Tên phong cách:** Dark Luxury  
**Áp dụng:** Toàn bộ ứng dụng Android/WebView và web MyFinance.  
**Nguyên tắc:** Không tự ý đưa màu xanh lá 247 cũ trở lại làm màu chủ đạo. Khi tạo/sửa giao diện, ưu tiên dùng biến `--mf-*` trong `src/design-system.css` và các quy tắc tại `src/dark-luxury.css`.

## 1. Bảng màu nền tảng

| Vai trò | Mã màu / giá trị |
|---|---|
| Nền trang | `#0b1210` |
| Nền bề mặt/thẻ | `#141d18` |
| Bề mặt phụ | `#18231d` |
| Bề mặt nổi | `#1b2821` |
| Chữ chính | `#f1ede1` |
| Chữ phụ | `#a3b0a8` |
| Chữ mờ | `#84938b` |
| Viền Gold | `rgba(212,175,106,.18)` |
| Viền Gold đậm | `rgba(212,175,106,.34)` |
| Overlay | `rgba(3,8,6,.72)` |

## 2. Gold nhận diện

| Vai trò | Mã màu |
|---|---|
| Gold chính `--mf-gold` | `#d4af6a` |
| Gold sáng `--mf-gold-bright` | `#e8c987` |
| Gold đậm `--mf-gold-deep` | `#c99b4e` |
| Brand | `#d4af6a` |
| Brand mạnh | `#e8c987` |
| Brand nền nhẹ | `rgba(212,175,106,.12)` |

Dùng Gold cho nút chính, biểu tượng được chọn, đường viền, trạng thái đang chọn và điểm nhấn. Không tô vàng tràn lan các vùng nội dung.

## 3. Màu ngữ nghĩa giao dịch

| Loại | Màu chữ | Nền nhẹ |
|---|---|---|
| Thu nhập | `#7fd9a8` | `rgba(88,200,140,.14)` |
| Chi tiêu | `#ee9c85` | `rgba(230,120,95,.14)` |
| Vay/Nợ | `#9db4ea` | `rgba(120,150,220,.14)` |
| Cảnh báo | `#e8c987` | — |
| Nguy hiểm | `#f08d7a` | — |

Màu ngữ nghĩa Thu/Chi/Vay-Nợ được giữ riêng, không thay bằng Gold.

## 4. Typography

- Font chính: `'Be Vietnam Pro', system-ui, sans-serif`.
- Cỡ chữ: XS 10px; SM 12px; MD 14px; LG 16px.
- Tiêu đề trang 24px; tiêu đề hộp thoại 20px.
- Độ đậm: 400 / 500 / 600 / 700.
- Ưu tiên dễ đọc trên màn hình điện thoại; không tự ý thu nhỏ chữ hoặc làm dày đặc giao diện.

## 5. Khoảng cách và kích thước

- Thang khoảng cách: 4 / 8 / 12 / 16 / 20 / 24px.
- Chiều cao control chuẩn: 44px.
- Vùng chạm tối thiểu: 40px.
- Bo góc control: 11px; thẻ: 16px; hộp thoại: 22px.

## 6. Modal và picker

- Modal mobile: bottom-sheet rộng 100%, cao tối đa 92dvh.
- Modal desktop: rộng tối đa 520px.
- Picker: rộng tối đa 340px, cao tối đa 64dvh, bo góc 14px.
- Picker phải gọn, tương phản rõ, dễ thao tác; dùng cùng chuẩn cho Ví tiền, Danh mục và Loại khoản vay/nợ.

## 7. Thẻ, nút và hiệu ứng

- Thẻ dùng nền tối phân lớp, viền Gold mảnh, bóng đổ mềm; tránh viền sáng quá mạnh.
- Nút chính dùng gradient Gold, chữ tối để đảm bảo tương phản.
- Nút phụ dùng nền tối và viền Gold nhẹ.
- Focus-visible dùng viền Gold sáng.
- Thanh điều hướng dưới nền đen xanh; mục đang chọn dùng Gold.
- Giữ hiệu ứng chuyển động vừa phải, không gây rối hoặc ảnh hưởng hiệu năng trên Android.

## 8. Màn hình quét VietQR

- Đồng bộ Dark Luxury: nền ngoài vùng camera đen xanh, khung/góc quét và tia quét Gold.
- Hình ảnh camera phải hiển thị trực tiếp bên trong vùng quét; tuyệt đối không phủ lớp nền đặc lên vùng camera.
- Các góc khung và tia quét là lớp phủ phía trên hình camera.
- Nút bật đèn pin, chọn ảnh và lịch sử dùng cùng tông Gold.
- Không thêm lại nút chọn ảnh trùng ở màn hình trước khi mở camera; không thêm nút đèn pin trùng ở góc trên phải.
- Giữ nguyên logic đọc VietQR, xác thực, xác nhận thanh toán và lưu giao dịch khi chỉ chỉnh giao diện.

## 9. Quy tắc khi phát triển

1. Đọc và tái sử dụng `src/design-system.css`, `src/dark-luxury.css`, `src/reports-luxury.css`, `src/qr-scanner-luxury.css` trước khi viết CSS mới.
2. Ưu tiên biến `--mf-*`; tránh hard-code màu khác nếu đã có biến tương ứng.
3. Không tự ý đổi bố cục/chức năng khi yêu cầu chỉ là đổi màu.
4. Giữ màu Thu/Chi/Vay-Nợ theo ngữ nghĩa.
5. Kiểm tra cả màn hình nhỏ và Android WebView sau khi thay đổi.
6. Tài liệu này mô tả chuẩn thiết kế; CSS trong source là phần triển khai thực tế. Khi cập nhật một trong hai, cần cập nhật đồng bộ.

## 10. File nguồn liên quan

- `src/design-system.css` — biến thiết kế, typography, spacing, kích thước control, modal và picker.
- `src/dark-luxury.css` — theme Dark Luxury toàn ứng dụng.
- `src/reports-luxury.css` — giao diện báo cáo.
- `src/qr-scanner-luxury.css` — giao diện camera/quét QR theo Dark Luxury.
