# TIẾN ĐỘ DỰ ÁN MYFINANCE

Cập nhật lần cuối: 09/12/2026

## Trạng thái hiện tại
- Ứng dụng MyFinance đang chạy tại: https://vodanhhp.github.io/MyFinance/
- Repository: `Vodanhhp/MyFinance`, nhánh `main`.
- Triển khai bằng GitHub Pages; không sử dụng Vercel.
- Dữ liệu tài chính dùng Supabase project Loto Lab, chỉ thao tác với các đối tượng có tiền tố `mf_`.
- **Nguyên tắc an toàn:** tuyệt đối không sửa hoặc tác động đến dự án BAOTRI. Không sửa bất kỳ bảng, chức năng hay dữ liệu Loto Lab nào ngoài phạm vi MyFinance (`mf_`).

## Công việc đã hoàn thành hôm nay
### Tab Chứng khoán - bản demo giao diện
- Đã thêm tab **Chứng khoán** vào thanh điều hướng, đặt **ngay trước tab Cài đặt**.
- Thứ tự thanh điều hướng hiện tại: Tổng quan → Giao dịch → Báo cáo → Ví tiền → Chứng khoán → Cài đặt.
- Trang demo chỉ hiển thị mã cổ phiếu, giá giả lập và mức tăng/giảm.
- Giá tăng hiển thị màu xanh; giá giảm hiển thị màu đỏ.
- Không hiển thị số lượng nắm giữ, giá vốn, tổng giá trị đầu tư hoặc lãi/lỗ.
- Danh sách mã và giá hiện tại (FPT, ACB, HPG, VNM) chỉ là dữ liệu minh họa, **chưa phải giá thị trường thật**.
- Chưa kết nối ACBS, chưa tích hợp API/nguồn dữ liệu giá.
- Chưa tạo bảng Supabase mới và chưa thay đổi dữ liệu tài chính hiện có.

### Commit và triển khai
- Commit triển khai demo: `8a8562f3b315a2b45c34005e67c8968348dc64df`.
- Build GitHub Actions: run `48352090250` — **success**.
- Deploy GitHub Pages: run `48352090327` — **success**.
- Hai file đã thay đổi: `src/App.jsx`, `src/styles.css`.

## Việc tiếp tục ở buổi làm việc sau
1. Kiểm tra và lựa chọn nguồn dữ liệu giá hợp lệ, ưu tiên tìm hiểu ACBS trước.
2. Xác minh ACBS có API/cơ chế truy cập dữ liệu được phép hay không; không tự ý khai thác API nội bộ hoặc scraping trái điều khoản.
3. Cho phép người dùng tự thêm/xóa các mã cổ phiếu muốn theo dõi; chỉ lưu danh sách mã, không quản lý lãi/lỗ.
4. Hiển thị giá, mức tăng/giảm, màu xanh/đỏ và thời điểm cập nhật.
5. Nếu chưa có nguồn giá realtime hợp lệ, giữ nhãn rõ ràng về dữ liệu mẫu hoặc độ trễ; không giả vờ là realtime.
6. Chỉ khi xác minh được nguồn dữ liệu mới triển khai kết nối thật. Không thay đổi logic số dư ví Chứng khoán hoặc tổng tài sản.

## Những việc đã thống nhất nhưng chưa triển khai
- Buổi sau dự kiến xem xét quản lý tài khoản đăng nhập.
- Tính phương án lưu mã QR nhận tiền cho từng ví/tài khoản ngân hàng trong vùng lưu trữ riêng tư, có phân quyền theo người dùng.
- Không tự ý triển khai các hạng mục này khi chưa trao đổi và chốt yêu cầu.

## Quy tắc làm việc
- MyFinance triển khai trực tiếp trên nhánh `main` trong giai đoạn hiện tại.
- Không tải file Excel tài chính riêng tư lên GitHub công khai.
- Không đưa mật khẩu ACBS vào MyFinance.
- Không chỉnh sửa dữ liệu tài chính gốc chỉ để phục vụ màn hình theo dõi giá cổ phiếu.


## Cập nhật giao diện 10/12/2026
- Đã chuyển giao diện ứng dụng và màn hình đăng nhập sang tông tối (dark mode).
- Tăng cỡ chữ ở tiêu đề, số dư, số liệu, nút bấm, danh sách, biểu mẫu và thanh điều hướng để dễ đọc hơn trên điện thoại.
- Giảm chữ phụ không cần thiết: ẩn dòng phụ dưới logo, dòng chào phụ, nhãn trang dạng eyebrow và chân trang.
- Giữ nguyên màu xanh cho tổng tài sản/thu nhập, màu đỏ cho chi và các trạng thái tăng giảm; giữ nguyên chức năng và dữ liệu.
- Chỉ thay đổi CSS: `src/styles.css`; không sửa App.jsx, Supabase hay dữ liệu tài chính.
- Commit: `d9fff11334ca68d143bf1fe17e002eeb675e3b92`.
- Cần kiểm tra trực tiếp trên điện thoại sau khi GitHub Pages hoàn tất triển khai.


## Cập nhật mục Chứng khoán – ACB và VCB
- Đã bỏ hoàn toàn các mã FPT, HPG, VNM và dữ liệu giá minh họa.
- Danh sách theo dõi chỉ còn ACB và VCB, đều niêm yết HOSE.
- Mỗi mã có tên doanh nghiệp và liên kết mở bảng giá ACBS SMART.
- Không hiển thị giá giả, phần trăm tăng giảm giả hoặc thời gian cập nhật giả.
- Theo tài liệu ACBS SMART, người dùng chưa đăng nhập vẫn có thể tra cứu bảng giá và thông tin thị trường chung; chưa xác định được API công khai được ACBS cho phép để nhúng giá realtime trực tiếp vào MyFinance. <https://smart.acbs.com.vn/>
- Muốn hiển thị giá realtime ngay trong MyFinance cần ACBS cung cấp API/luồng dữ liệu được cấp quyền hoặc một nhà cung cấp dữ liệu có giấy phép phù hợp. Không lấy dữ liệu bằng cách dò/ngược API nội bộ.
- Chỉ sửa `src/App.jsx` và `src/styles.css`; không sửa Supabase, giao dịch hay dữ liệu tài chính.
- Commit giao diện: `c30094ee2232870546ad35a8746cd1313a7f7f46` và `2a06ca0b65945dee30a0de86a6afefa7fe8551b9`.
- Chưa xác nhận trạng thái build/deploy GitHub Pages.


## Tích hợp giá chứng khoán ACB và VCB – 10/12/2026
- Đã chốt nguồn thử nghiệm: Algolab MCP Free (`https://mcp.algolab.vn/free`), không cần tài khoản chứng khoán; chỉ theo dõi ACB và VCB.
- Đã tạo và deploy Supabase Edge Function riêng `mf-stock-quotes` trên project Loto Lab (`dwugmvuzmsclqxqlsldz`), `verify_jwt=true`; function chỉ làm proxy lấy dữ liệu giá, không tạo/sửa bảng dữ liệu và không dùng secret key của nhà cung cấp.
- Function dùng MCP initialize → tools/list để tự đọc schema công cụ `get_quotes` → tools/call cho ACB và VCB; chuẩn hóa giá, % thay đổi, khối lượng và thời điểm nếu nguồn trả về.
- Frontend tab Chứng khoán gọi function khi mở tab và khi bấm Làm mới; thay link ACBS bằng giá lấy từ nguồn, hiển thị trạng thái thiếu dữ liệu/lỗi; không tạo số giá giả.
- Đã cập nhật `src/App.jsx`, `src/styles.css`; lưu mã nguồn function tại `supabase/functions/mf-stock-quotes/index.ts`.
- Trạng thái xác minh: function đã deploy ACTIVE; chưa có lượt gọi API thực tế được xác nhận từ phiên này, cần kiểm tra sau khi GitHub Pages build/deploy xong và đăng nhập MyFinance. Không được kết luận giá thật đã hiển thị cho đến khi kiểm tra response ACB/VCB.
- An toàn: chỉ thêm Edge Function có tiền tố `mf-`; không sửa Edge Function `lotolab-page-views`, không đụng các bảng/function khác của Loto Lab, không truy cập BAOTRI.


## Cập nhật giao diện 10/12/2026
- Đã chuyển Báo cáo khỏi thanh điều hướng dưới; thêm lối vào **Báo cáo tài chính** trong Cài đặt.
- Khi mở Báo cáo, thanh điều hướng đánh dấu Cài đặt; có nút quay lại Cài đặt.
- Thanh điều hướng còn 5 mục và chia đều chiều rộng màn hình điện thoại.


## Cập nhật giá chứng khoán ACB / VCB - 10/12/2026
- Nối lại tab Chứng khoán với Edge Function `mf-stock-quotes` (Algolab MCP Free), chỉ yêu cầu hai mã ACB và VCB trong một lượt gọi.
- Tự lấy giá khi mở tab và có nút Làm mới thủ công; không polling liên tục để tiết kiệm hạn mức.
- Hiển thị giá khớp gần nhất, phần trăm thay đổi và mốc dữ liệu; khi thị trường đóng cửa dùng giá khớp gần nhất do nguồn cung cấp.
- Không ghi dữ liệu giá vào giao dịch/tài sản, không thay đổi bảng dữ liệu MyFinance.
- Cần kiểm tra runtime thực tế sau deploy; chưa tuyên bố đã lấy thành công cho đến khi thấy phản hồi từ Algolab.


## Cập nhật tab Chứng khoán – giao diện và danh sách mã
- Rút gọn mỗi thẻ: chỉ hiện mã cổ phiếu, giá khớp gần nhất và phần trăm thay đổi; bỏ tên doanh nghiệp dài.
- Tối ưu thẻ nền tối, giá nổi bật, tăng/giảm dùng màu riêng; giữ thời điểm cập nhật chung ở cuối danh sách.
- Bổ sung ô nhập mã và nút Thêm mã; mỗi thẻ có nút bỏ theo dõi.
- Danh sách mã lưu riêng trên thiết bị theo tài khoản đăng nhập, mặc định ACB và VCB; tối đa 20 mã.
- Khi thay đổi danh sách, ứng dụng yêu cầu nguồn giá theo đúng các mã đang theo dõi. Không ghi danh sách hay giá vào bảng giao dịch/tài sản Supabase.
- Các thay đổi chỉ ở src/App.jsx, src/styles.css và tài liệu tiến độ. Không sửa dữ liệu tài chính, các đối tượng Supabase ngoài phạm vi MyFinance hoặc BAOTRI.


## Cập nhật bảng giá và đồ thị cổ phiếu – 10/12/2026
- Mã cổ phiếu trên bảng theo dõi là nút mở đồ thị; không hiển thị tên doanh nghiệp dài hoặc dòng mô tả sàn dư thừa.
- Màu mã và giá theo biến động so với tham chiếu: xanh khi tăng, đỏ khi giảm, vàng khi đứng giá/không có biến động được báo về.
- Bổ sung màn hình đồ thị riêng từng mã với các khung 1D, 1W, 1M, 3M, 6M, 1Y; biểu đồ đường giá đóng cửa và các mốc cao/thấp trong vùng dữ liệu.
- Edge Function mf-stock-quotes hỗ trợ lấy giá theo danh sách mã người dùng theo dõi và lịch sử giá cho một mã/khung thời gian; không ghi dữ liệu giá vào cơ sở dữ liệu tài chính.
- Algolab mô tả get_price_history trả dữ liệu OHLCV, khung 1m–1mo; nến ngày là giá điều chỉnh, nến phút là giá thô. MyFinance ghi chú rõ loại giá trên màn hình đồ thị.
- Chỉ sửa App.jsx, styles.css, mã nguồn Edge Function mf-stock-quotes và tài liệu tiến độ. Không tạo bảng mới, không sửa giao dịch/số dư, không tác động BAOTRI hoặc đối tượng Loto Lab ngoài phạm vi mf-stock-quotes.


## Thanh toán QR – giai đoạn 1 (10/12/2026)
- Thêm mục Thanh toán riêng vào thanh điều hướng, giữ giao diện tối và ưu tiên điện thoại.
- Tích hợp thư viện jsQR để đọc QR từ camera và ảnh thư viện; hỗ trợ bước đầu mã VietQR chuyển khoản.
- Đọc các trường ngân hàng (BIN), số tài khoản, tên người nhận, số tiền và nội dung chuyển khoản nếu QR có cung cấp.
- Màn hình xác nhận cho phép chỉnh số tiền khi QR không chứa số tiền, chọn ví nguồn và danh mục chi.
- Sau khi người dùng chủ động xác nhận đã chuyển tiền, tạo giao dịch chi trong mf_transactions; dữ liệu QR đi kèm original_data. Không tự động trừ tiền trước xác nhận.
- Lịch sử QR đã ghi nhận lưu cục bộ theo tài khoản/thiết bị; giao dịch chi được đồng bộ lên Supabase như giao dịch MyFinance thông thường.
- Bản đầu chưa có API xác minh giao dịch từ ngân hàng và chưa thể mở chung mọi app ngân hàng bằng một deep link. Người dùng sao chép thông tin rồi tự mở app ngân hàng để chuyển và xác thực.
- Không lưu mật khẩu, PIN hoặc OTP ngân hàng; không tạo bảng mới hoặc sửa số dư mở đầu; không triển khai thanh toán trực tiếp.
- Files: src/PaymentPage.jsx, src/App.jsx, src/styles.css, package.json; thêm dependency jsqr.
- Build GitHub Actions run 48442735372 – success; GitHub Pages deploy run 48442735398 – success. Commit triển khai chức năng: 25d0677bdd272478e4066b830db06bb14db0a4a8.
- Cần kiểm thử thực tế trên điện thoại với QR VietQR thật (camera và ảnh), xác nhận parser của nhiều ngân hàng trước khi xem đây là bản ổn định.


## Nhật ký cập nhật — 10/12/2026

- Theo yêu cầu, bỏ mục **Chứng khoán** khỏi thanh điều hướng và gỡ trang theo dõi giá/biểu đồ cổ phiếu cùng phần gọi nguồn giá.
- Giữ nguyên ví/tài khoản đầu tư, giao dịch chứng khoán đã lưu, dữ liệu lịch sử và cách phân loại các khoản chuyển tiền/đầu tư. Không xóa dữ liệu trong Supabase.
- Giữ nguyên các mục **Tổng quan, Giao dịch, Ví tiền, Thanh toán, Cài đặt**.
- Giao diện tổng thể hiện tại được người dùng đánh giá là ổn; không thay đổi bố cục các mục còn lại.
- Ghi chú: mục **Giao dịch** hiện là nơi xem nhật ký giao dịch; chưa đổi tên thành “Nhật ký”.


## Thông báo lịch hẹn Android — 10/12/2026
- Nâng cấp ngay trong mục **Lịch hẹn** hiện có; không tạo mục/menu mới.
- APK Android sử dụng Capacitor Local Notifications để lên lịch thông báo cục bộ, không cần máy chủ gửi push và vẫn có thể thông báo khi ứng dụng đã đóng.
- Xin quyền thông báo lần đầu sau khi người dùng đăng nhập; cấu hình kênh thông báo có âm thanh và rung.
- Mỗi lịch hẹn chọn được thời điểm nhắc: trước 1 ngày, 3 giờ, 1 giờ (mặc định) hoặc đúng giờ hẹn.
- Khi thêm/sửa/xóa/hoàn thành lịch, danh sách thông báo trên thiết bị được đồng bộ lại; lịch lặp lại sẽ nhắc kỳ kế tiếp sau khi hoàn thành kỳ hiện tại. Khi đăng xuất, thông báo đang chờ được hủy để tránh lộ nội dung giữa các tài khoản trên cùng thiết bị.
- Lựa chọn thời điểm nhắc được lưu cục bộ theo tài khoản và mã lịch hẹn trên từng thiết bị; không thêm cột/bảng Supabase, không sửa dữ liệu lịch hẹn hiện có.
- Bổ sung quyền Android `POST_NOTIFICATIONS`, `VIBRATE`, `SCHEDULE_EXACT_ALARM`; Android có thể yêu cầu người dùng bật quyền báo thức chính xác để giờ nhắc đạt độ chính xác cao. Nếu không được cấp, hệ thống có thể giao thông báo trễ theo cơ chế tiết kiệm pin.
- Giới hạn: thông báo nền cục bộ được hỗ trợ trong APK Android; phiên bản mở bằng trình duyệt/PWA không có cơ chế bảo đảm nhắc lịch khi trình duyệt đã đóng.
- Cần kiểm tra build APK và thử thực tế trên điện thoại: cấp quyền, đóng ứng dụng, sửa/xóa lịch, lặp lại và âm thanh/rung.

### Kiểm tra build sau tích hợp thông báo
- Build web GitHub Actions run #144 (48486495889) — **success**.
- Build APK GitHub Actions run #17 (48486495877) — **success**, artifact `MyFinance-Android-APK` đã được tạo.
- Sau build #17, đã bổ sung thêm dọn thông báo khi đăng xuất, icon trạng thái thông báo riêng và chỉnh thông báo hướng dẫn trong màn hình Lịch hẹn. Các thay đổi cuối này đã có trên `main`; cần chạy lại APK build từ HEAD mới nhất trước khi phát hành bản cài đặt cuối.
- Chưa kiểm thử thực tế trên điện thoại về cấp quyền, âm thanh/rung, đóng ứng dụng, chỉnh/xóa lịch và thời điểm báo thức.


## Khắc phục và kiểm thử thông báo lịch hẹn — 10/12/2026
- Sửa tình huống lịch được tạo sát giờ hẹn: nếu mốc nhắc trước 1 ngày/3 giờ/1 giờ đã trôi qua, ứng dụng không bỏ lịch nữa mà chuyển sang thông báo đúng giờ hẹn.
- Thêm nút **Gửi thông báo thử sau 10 giây** ngay trong mục Lịch hẹn để kiểm tra riêng khả năng hiển thị thông báo Android, kể cả khi đã thoát ứng dụng.
- Không thay đổi bảng, dữ liệu lịch hẹn, giao dịch, ví hoặc bất kỳ dữ liệu Supabase nào.
- Cần build APK mới và kiểm tra trên Oppo: bấm gửi thử, đưa ứng dụng xuống nền/khóa màn hình, xác nhận thông báo xuất hiện; sau đó kiểm tra một lịch hẹn thật.


## Bổ sung thông báo đến hạn ngay trong ứng dụng — 10/12/2026
- Bổ sung bộ theo dõi lịch hẹn đang hoạt động ngay trong giao diện MyFinance; kiểm tra mỗi giây khi người dùng đang mở ứng dụng.
- Khi đến hoặc quá giờ hẹn, MyFinance tự bật cửa sổ nhắc lịch nổi trên màn hình, hiển thị tiêu đề, thời gian, người liên quan và ghi chú (nếu có); đồng thời phát tín hiệu toast/rung/âm thanh theo khả năng trình duyệt hoặc thiết bị.
- Có thao tác **Mở lịch hẹn** để chuyển thẳng đến danh sách lịch và **Đã xem** để đóng cửa sổ nhắc.
- Khi mở lại ứng dụng hoặc quay lại tab sau thời gian chạy nền, ứng dụng kiểm tra ngay các lịch đã đến hạn để không bỏ sót.
- Cơ chế nhắc trong giao diện hoạt động độc lập với quyền thông báo Android; thông báo Android nền vẫn là cơ chế riêng và cần kiểm thử riêng.
- Không tạo bảng/cột Supabase, không sửa/xóa lịch hẹn, giao dịch, ví hoặc dữ liệu tài chính.
- Files: `src/App.jsx`, `src/styles.css`.
- Commit: `17f39f6ba7e4d3ecf9aea02150b7e861e1a6e4dc`, `4acb4fcdb6ab4885176e0ef29cea63e72b4d1e50`.
- Cần build và kiểm tra trên trình duyệt/APK: tạo lịch thử cách hiện tại 1–2 phút, để MyFinance mở, xác nhận cửa sổ nhắc tự xuất hiện đúng hạn; sau đó kiểm tra khi chuyển ứng dụng rồi quay lại.


## Đơn giản hóa nhắc lịch theo kiểu lịch Google — 10/12/2026
- Đã thống nhất trải nghiệm nhắc lịch đơn giản, không biến lịch hẹn thành báo thức hoặc hộp thoại yêu cầu thao tác.
- Mỗi lịch chọn một trong ba mốc: đúng giờ hẹn, trước 5 phút hoặc trước 1 ngày; mặc định cho lịch mới là đúng giờ.
- Android lên lịch thông báo cục bộ theo mốc đã chọn; khi MyFinance đang mở, ứng dụng cũng hiện một thông báo ngắn theo cùng mốc.
- Bỏ cửa sổ nhắc lịch dạng hộp thoại và các nút “Mở lịch hẹn/Đã xem”; bỏ nút thông báo thử khỏi giao diện thường ngày. Sửa, hoàn thành và xóa lịch vẫn thực hiện tại danh sách Lịch hẹn như trước.
- Không thay đổi bảng/cột Supabase, lịch hẹn đã lưu, giao dịch, ví hoặc dữ liệu tài chính. Các lựa chọn nhắc đã lưu trên thiết bị cho lịch cũ được giữ nguyên; lịch mới mặc định đúng giờ.
- Giảm mức ưu tiên kênh thông báo Android và tắt rung do MyFinance cấu hình để thông báo mang tính nhắc việc thông thường, không giống báo thức.
- Files: `src/App.jsx`, `src/lib/reminder-notifications.js`, `docs/TIEN_DO.md`.
- Cần build APK mới và kiểm tra 3 lựa chọn trên điện thoại, cả khi ứng dụng mở và khi chạy nền/đóng.


## Sửa thông báo nền và giờ hẹn 24 giờ — 10/12/2026
- Tăng độ tin cậy của thông báo Android: kiểm tra quyền báo thức chính xác (Alarms & reminders) trên Android 12+, hướng dẫn mở trang cài đặt hệ thống nếu quyền chưa được cấp; tiếp tục dùng thông báo cục bộ native với `allowWhileIdle: true`.
- Giữ nguyên quyền thông báo thông thường và kênh nhắc lịch; không chuyển sang báo thức toàn màn hình, không tạo push server.
- Trường giờ hẹn chuyển sang nhập cố định dạng 24 giờ `HH:mm` (ví dụ `07:30`, `14:05`), tự chèn dấu hai chấm khi nhập 4 chữ số và kiểm tra giờ/phút hợp lệ trước khi lưu.
- Danh sách lịch hiển thị giờ theo chu kỳ 24 giờ; không dùng AM/PM.
- Không thay đổi bảng/cột Supabase, lịch hẹn hiện có, giao dịch, ví hoặc dữ liệu tài chính.
- Cần build APK mới và thử trên Oppo: cấp quyền thông báo + Alarms & reminders; đặt lịch thử vài phút tới; thu nhỏ/khóa màn hình và kiểm tra. Nếu ColorOS vẫn giới hạn nền, cần cho phép MyFinance chạy nền/không tối ưu pin trong cài đặt pin của điện thoại.


## Tăng độ tin cậy đồng bộ thông báo Android khi quay lại ứng dụng — 10/12/2026
- Giữ thông báo lịch hẹn bằng Capacitor Local Notifications; không dùng JavaScript timer làm cơ chế nền.
- Bổ sung đồng bộ lại lịch thông báo native khi ứng dụng được đưa về foreground/focus hoặc WebView chuyển sang trạng thái visible. Việc này xử lý trường hợp Android xóa lịch exact alarm sau khi người dùng thay đổi quyền Alarms & reminders.
- Khi quyền exact alarm chưa được cấp, vẫn tạo lịch thông báo theo cơ chế inexact của Android làm phương án dự phòng; khi người dùng cấp quyền và quay lại ứng dụng, lịch được đồng bộ lại để dùng exact alarm.
- Không mở trang cài đặt quyền exact alarm lặp đi lặp lại; chỉ tự mở một lần, người dùng có thể bật quyền sau trong cài đặt hệ thống.
- Không thay đổi giao diện, schema/dữ liệu Supabase, lịch hẹn, giao dịch hoặc ví.
- Cần build APK mới và kiểm tra trên Oppo: cấp quyền thông báo; bật Alarms & reminders; đặt lịch thử; thu nhỏ app/khóa màn hình; mở lại app rồi kiểm tra lịch vẫn còn sau khi quay lại foreground.


## Khôi phục lịch nhắc sau khi khởi động lại Android — 10/12/2026
- Cập nhật quy trình đóng gói APK để khai báo riêng quyền hệ thống `RECEIVE_BOOT_COMPLETED` cùng các quyền thông báo hiện có; mục tiêu là cho phép thành phần khôi phục lịch của Capacitor Local Notifications đăng ký lại thông báo sau khi điện thoại khởi động lại.
- Không thay đổi giao diện, dữ liệu lịch hẹn, schema Supabase hoặc các chức năng tài chính.
- Build APK mới được kích hoạt tự động từ commit triển khai.
- Phân biệt rõ: vuốt đóng ứng dụng khỏi đa nhiệm không đồng nghĩa với **Buộc dừng** trong Cài đặt. Android có thể hủy báo thức đã lên lịch khi người dùng Buộc dừng; ứng dụng không thể tự vượt qua trạng thái bảo vệ này. Trên ColorOS, cần kiểm tra thêm quyền chạy nền/tự khởi chạy và tối ưu pin nếu vuốt đóng vẫn khiến thông báo không đến.
- Cần kiểm thử APK mới: đặt lịch trong tương lai, vuốt đóng khỏi đa nhiệm, kiểm tra thông báo; sau đó thử khởi động lại điện thoại. Chưa coi là hoàn tất cho đến khi kiểm thử trên thiết bị thực tế.


## Tăng độ an toàn khi đồng bộ thông báo lịch hẹn — 10/12/2026
- Thay đổi đồng bộ thông báo Android từ cách hủy toàn bộ hàng đợi thông báo sang quản lý theo danh sách ID lịch hẹn của từng tài khoản.
- Khi lịch được sửa, hoàn thành hoặc xóa, chỉ cập nhật lịch có cùng ID hoặc hủy các ID lịch hẹn đã không còn hoạt động; không hủy các thông báo Android khác không thuộc MyFinance.
- Lưu danh sách ID thông báo lịch hẹn đã lập lịch cục bộ theo tài khoản; không thêm bảng/cột Supabase và không thay đổi dữ liệu lịch hẹn.
- Giữ nguyên Capacitor Local Notifications, allowWhileIdle, lựa chọn đúng giờ/trước 5 phút/trước 1 ngày, quyền thông báo và quyền báo thức chính xác.
- Việc vuốt đóng khỏi đa nhiệm vẫn phụ thuộc cách ColorOS quản lý nền; cần cài APK mới và thử thực tế trên Oppo. Không coi là hoàn tất chỉ dựa vào build thành công.

## Chẩn đoán hàng đợi thông báo Android — 10/12/2026
- Đã rà soát lại: MyFinance dùng Capacitor Local Notifications để đăng ký lịch cục bộ với Android; không dựa vào JavaScript timer để chạy khi ứng dụng đã đóng. Đây là hướng phù hợp cho lịch hẹn cá nhân, không cần máy chủ push như Zalo.
- Bổ sung chức năng kiểm tra trong mục **Lịch hẹn**: đối chiếu số lịch nhắc đang hoạt động cần lập với hàng đợi thông báo native Android; hiển thị quyền thông báo, quyền Alarms & reminders, số lịch đã khớp và số lịch còn thiếu.
- Mục tiêu: nếu Android vẫn giữ đủ lịch nhưng vuốt đóng app không hiện thông báo, tập trung xử lý giới hạn nền/tối ưu pin của ColorOS; nếu thiếu lịch ngay trong hàng đợi, tiếp tục sửa logic lập lịch trước khi quy lỗi cho hệ điều hành.
- Không thêm bảng/cột Supabase, không thay đổi lịch hẹn, giao dịch, ví hoặc dữ liệu tài chính. Không chuyển sang push server và không yêu cầu MyFinance chạy thường trực.
- Files: `src/App.jsx`, `src/lib/reminder-notifications.js`.
- Commit: `31de71581c5eeaceedefb3480b51e3e639180d0e`, `0a660a65dfad8f031ec3f6d2e61114b3df7101e6`.
- Cần cài APK build từ commit mới nhất, mở **Lịch hẹn → Kiểm tra lịch nhắc trên điện thoại**, sau đó đặt lịch thử trong 2–3 phút và vuốt đóng ứng dụng để kiểm tra thực tế. Build thành công không thay thế kiểm thử trên Oppo/ColorOS.


## VietQR – nâng cấp bộ quét và kiểm tra dữ liệu (10/12/2026)
- Chuyển quét QR trên APK Android sang Google ML Kit qua Capacitor plugin, không phụ thuộc BarcodeDetector của Android WebView.
- Chọn ảnh QR trên Android dùng bộ chọn ảnh hệ thống và ML Kit đọc ảnh; bản web tiếp tục đọc ảnh qua API Barcode Detection của plugin.
- Bộ phân tích kiểm tra cấu trúc EMVCo TLV theo độ dài byte UTF-8, yêu cầu VND (704), quốc gia VN, NAPAS AID `A000000727`, BIN 6 số, số tài khoản/định danh và CRC-16/CCITT-FALSE hợp lệ.
- Đọc số tiền ở trường 54, nội dung chuyển khoản ở trường 62/08, dịch vụ NAPAS nếu có.
- Không tự coi trường tên hiển thị trong QR là tên chủ tài khoản đã được ngân hàng xác minh; giao diện đã ghi rõ giới hạn này.
- Không ghi nhận giao dịch thành công tự động: người dùng chỉ ghi sổ sau khi tự kiểm tra kết quả trong ứng dụng ngân hàng.
- Phạm vi hiện tại: VietQR chuyển khoản NAPAS; không nhận diện QR cửa hàng/QR ví điện tử khác.
- Cần kiểm thử thực tế bằng QR tĩnh, QR động có số tiền, QR có nội dung tiếng Việt, QR ảnh thư viện và QR sai CRC trước khi phát hành APK.


## Mở rộng đọc VietQR trên trình duyệt web — 10/12/2026
- Bổ sung ZXing Browser làm bộ giải mã QR cho web, không phụ thuộc riêng vào BarcodeDetector vốn chưa được hỗ trợ đồng đều giữa các trình duyệt.
- Quét camera web dùng ZXing; chọn ảnh từ thư viện web cũng giải mã bằng ZXing.
- Giữ nguyên nhánh Android native dùng Google ML Kit và giữ nguyên parser EMVCo/NAPAS, kiểm tra CRC, cách hiển thị thông tin người nhận và quy trình người dùng tự xác nhận giao dịch.
- Giai đoạn hiện tại chỉ biên dịch web; chưa build hoặc kiểm thử APK.
- Cần kiểm tra trên trình duyệt desktop/mobile: camera sau (nếu có), ảnh QR tĩnh, QR có số tiền, nội dung tiếng Việt và QR sai CRC.


## Thu gọn giao diện riêng cho APK Android — 10/12/2026
- Đã xác định dark-theme CSS đang ghi đè nhiều cỡ chữ/khoảng cách lớn hơn bộ giao diện cơ sở, làm APK có cảm giác phóng to và các thành phần chật/lệch.
- Thêm nhận diện nền tảng Android bằng Capacitor và lớp CSS compact chỉ áp dụng trong APK trên màn hình điện thoại; website/PWA không bị thay đổi.
- Thu gọn có chọn lọc tiêu đề, thẻ số dư, thẻ thống kê, thao tác nhanh, danh sách, ô nhập, thanh điều hướng, hộp thoại và màn hình QR; không dùng CSS zoom/transform toàn trang.
- Giữ nguyên màu sắc, chức năng, schema/dữ liệu Supabase, lịch hẹn, giao dịch và ví.
- Build APK mới để kiểm tra trực tiếp trên Oppo Reno5/ColorOS; nếu còn thành phần nào quá lớn cần tinh chỉnh tiếp theo ảnh thực tế.


## Tăng độ dễ đọc và định dạng số tiền — 10/12/2026
- Tăng cỡ chữ trên APK Android có kiểm soát, đồng bộ lại chiều cao thanh điều hướng, khoảng cách và kích thước ô nhập để không phóng đại toàn màn hình.
- Các trường số tiền ở giao dịch, lịch hẹn, số dư ban đầu của ví và xác nhận thanh toán QR tự chèn dấu chấm phân cách hàng nghìn theo định dạng Việt Nam.
- Trước khi lưu, ứng dụng loại bỏ dấu phân cách và chuyển về số nguyên VND; không thay đổi cấu trúc dữ liệu hoặc dữ liệu đã lưu.
- Website/PWA không bị áp dụng CSS tăng cỡ chữ dành riêng cho Android.


## Tra cứu tên chủ tài khoản VietQR – 10/12/2026
- Bổ sung Supabase Edge Function riêng `mf-bank-lookup` trên project Loto Lab (`dwugmvuzmsclqxqlsldz`), trạng thái ACTIVE, `verify_jwt=true`; chỉ phục vụ MyFinance, không sửa bảng hoặc dữ liệu tài chính.
- Backend gọi Casso Open Platform theo 2 bước OAuth2 client credentials và API `/paykit/v1/lookup`; access token được cache trong bộ nhớ Edge Function, tự làm mới khi gần hết hạn.
- Dùng Public Starter Key chính thức của Casso cho giai đoạn thử nghiệm; thông tin xác thực chỉ nằm trong mã Edge Function phía server, không đưa vào frontend hoặc APK.
- Sau khi quét VietQR, MyFinance tự gửi BIN + số tài khoản lên Edge Function và hiển thị tên chủ tài khoản tra cứu được. Nếu nhà cung cấp không hỗ trợ hoặc tài khoản không hợp lệ, giao diện báo chưa xác minh và giữ thông tin tên có sẵn trong QR (nếu có).
- Frontend gọi function bằng Supabase session đã đăng nhập; không tự động chuyển tiền. Người dùng vẫn phải đối chiếu và xác thực trong ứng dụng ngân hàng trước khi ghi nhận khoản chi.
- Giới hạn đầu vào hiện tại: BIN 6 chữ số, số tài khoản 6–19 chữ số. Tài khoản dạng alias/chữ chưa hỗ trợ tra cứu ở phiên bản này.
- Mã nguồn Edge Function được lưu tại `supabase/functions/mf-bank-lookup/index.ts`; function đã deploy ACTIVE version 1. Frontend đã cập nhật trong commit `0bb478ee50742b8d7240d2306643d2f9f5507ff3`.
- Chưa xác minh được phản hồi API thật từ một tài khoản ngân hàng trong phiên này; cần kiểm thử bằng APK/web sau khi GitHub Pages deploy xong. Không coi là hoàn tất trước khi thấy tên chủ tài khoản được trả về.


## Tra cứu tên chủ tài khoản VietQR — 10/12/2026
- Xác nhận API tra cứu đang dùng là Casso Open Platform / VietQR Kit: OAuth2 `/oauth/token` và `POST /paykit/v1/lookup`; dùng Public Starter Key, không yêu cầu người dùng đăng ký tài khoản Casso.
- Frontend Thanh toán tiếp tục gọi Edge Function `mf-bank-lookup`; không thay đổi camera, QR parser, lịch sử QR hoặc giao dịch tài chính.
- Cập nhật mã nguồn Edge Function để đọc `CASSO_APP_ID` và `CASSO_APP_SECRET` từ Supabase Edge Function Secrets, không lưu credentials trong GitHub. Giữ kiểm tra trạng thái upstream và chẩn đoán lỗi.
- Commit mã nguồn: `27bd12fe15984b6118ef9c63f06b1afb6fdc096a`.
- Chưa deploy bản mới vì cần cấu hình hai biến môi trường trên Supabase trước; function đang chạy vẫn là version 2. Sau khi cấu hình secrets và deploy, phải thử tra cứu tài khoản thật để xác nhận API trả `data.accountName`.


## Quản lý tài khoản và bảo mật – 10/12/2026
- Bổ sung màn hình quản lý tài khoản trong Cài đặt, dùng Supabase Auth hiện có; không tạo bảng mới và không thay đổi dữ liệu giao dịch.
- Người dùng đã đăng nhập có thể gửi yêu cầu đổi email (yêu cầu xác nhận email), đổi mật khẩu (xác minh mật khẩu hiện tại), hoặc gửi email khôi phục mật khẩu.
- Màn hình đăng nhập bổ sung luồng “Quên mật khẩu?”; liên kết khôi phục mở biểu mẫu đặt mật khẩu mới.
- Giữ chức năng đăng xuất hiện có và thông báo về an toàn tài khoản.
- Mã nguồn: `src/AccountSecurity.jsx`, tích hợp trong `src/App.jsx`.
- Commit: `9214b39395f0a464157fadd250c8756cb46353eb`, `42fa9530fd3a08539a6c720ed2b68f99991bec49`, `b68a46ad6d54b2b6e4d4f7cd96e2c2ea391c853e`, `087ca4ed91c5bbe93a9bde0bc356e72abfb48ff2`.
- Build APK GitHub Actions run #90 đang được kiểm tra; chưa phát hành APK cho đến khi build thành công và xác minh artifact.


## Chuyển tra cứu tên chủ tài khoản QR sang BankLookup – 10/12/2026
- Người dùng đã thêm BANKLOOKUP_API_KEY và BANKLOOKUP_API_SECRET vào Supabase Secrets của project Loto Lab. Không đọc hoặc hiển thị giá trị secret trong chat hay mã nguồn.
- Frontend gửi chuỗi VietQR đã giải mã (parsed.raw) tới Edge Function mf-bank-lookup; Edge Function gọi BankLookup endpoint POST https://api.banklookup.net/qr-content bằng hai header x-api-key và x-api-secret lấy từ Supabase env.
- Giữ verify_jwt=true, kiểm tra đăng nhập, kiểm tra payload QR, timeout 15 giây, không cache response; API Secret không đưa vào APK, browser hoặc GitHub.
- Xử lý hết credit (402), giới hạn tốc độ (429), lỗi xác thực/IP và không tìm thấy tài khoản; không tự động chuyển tiền.
- Edge Function mf-bank-lookup đã deploy ACTIVE version 10. Frontend commit: 7153eff3bf3522de8ff7df7e2be41436926b6d52.
- GitHub Actions: web deploy run 48581420733, Android APK run 48581420722, web build run 48581420668.
- Chưa xác minh API live trả tên chủ tài khoản thật. Cần đợi build/deploy rồi quét QR VietQR thật. Credit miễn phí có thể bị trừ khi tra cứu thành công; chưa nạp tiền hoặc mua credit.


## Mở ứng dụng ngân hàng từ VietQR và xác nhận quay lại — 10/12/2026
- Bổ sung lựa chọn ứng dụng chuyển tiền: VietinBank iPay (icb), ACB ONE (acb) và MB Bank (mb); ghi nhớ lựa chọn gần nhất trên thiết bị.
- Khi người dùng nhập số tiền và bấm mở ngân hàng, MyFinance tra mã ngân hàng nhận theo BIN từ danh mục VietQR, sau đó tạo deeplink gồm tài khoản nhận, ngân hàng nhận, số tiền, nội dung, tên người nhận (nếu có), ứng dụng chuyển tiền và URL quay lại myfinance://payment-return.
- Chỉ truyền tên người nhận vào deeplink khi BankLookup đã xác minh; tên có sẵn trong payload QR nhưng chưa xác minh không được dùng làm tên đã kiểm chứng.
- Tích hợp Capacitor Browser và App; APK Android khai báo intent-filter cho liên kết quay lại để nhận sự kiện appUrlOpen. Khi người dùng quay lại app, hiển thị nhắc kiểm tra trạng thái giao dịch.
- Việc mở app ngân hàng hoặc quay lại MyFinance tuyệt đối không tự ghi nhận giao dịch. Chỉ nút “Tôi đã chuyển tiền — ghi nhận chi” mới gọi luồng ghi chi hiện có sau xác nhận thủ công.
- Không yêu cầu PIN/OTP, không tự động chuyển tiền, không thêm bảng/cột hoặc sửa dữ liệu Supabase.
- Nguồn deeplink: tài liệu VietQR Kit https://www.vietqr.io/deeplink; danh sách mã app và thông tin autofill phụ thuộc ngân hàng. VietinBank iPay, ACB ONE và MB Bank được VietQR công bố có hỗ trợ autofill.
- Cần kiểm thử APK thực tế trên Oppo Reno5: cài đủ ba app ngân hàng, thử từng lựa chọn; kiểm tra đúng người nhận/số tiền/nội dung; kiểm tra quay lại bằng callback và nút Back; xác nhận MyFinance không ghi chi tự động. Build thành công chưa thay thế kiểm thử ngân hàng thực tế.


## Sửa cách mở liên kết ngân hàng – 10/12/2026
- VietQR Android deeplink API xác nhận VietinBank iPay (icb), ACB ONE (acb), MB Bank (mb) đều được đánh dấu hỗ trợ autofill.
- Giữ cấu trúc tham số thanh toán VietQR: app là ngân hàng gửi do người dùng chọn; ba là tài khoản + mã ngân hàng nhận; am/tn là số tiền/nội dung; bn chỉ gửi khi tên người nhận đã xác minh; url là liên kết quay lại MyFinance.
- Thay cách gọi deeplink Android từ Capacitor Browser Custom Tab sang Capacitor App Launcher để bàn giao URL qua cơ chế mở ứng dụng bên ngoài của Android; giữ luồng web fallback và xử lý callback quay lại.
- Không tự xác nhận giao dịch, không tự ghi khoản chi và không thay đổi dữ liệu tài chính.
- Cần cài APK mới và kiểm tra thực tế cả 3 app trên thiết bị; chưa kết luận đã khắc phục cho đến khi xác nhận màn hình chuyển tiền/điền sẵn thông tin.


## Điều chỉnh thao tác lịch sắp tới trên Tổng quan – 11/12/2026
- Trang Tổng quan chỉ hiển thị danh sách lịch sắp tới và nút “Xem tất cả”; bỏ nút “Sửa” trên từng lịch để không chỉnh sửa trực tiếp tại đây.
- Muốn thêm/sửa/xóa lịch hẹn, người dùng vào mục Lịch hẹn. Giữ nguyên chức năng chỉnh sửa và dữ liệu lịch hẹn ở mục này.
- Chỉ thay đổi giao diện, không thay đổi bảng hoặc dữ liệu Supabase.
- Commit mã nguồn: c5521dc9527f828f0b0dc1923dc7971c55d289bf.


## Chuyển ví và kiểm kê điều chỉnh số dư — 12/12/2026
- Thêm loại giao dịch **Chuyển ví**: một lần nhập tạo hai dòng lịch sử liên kết bằng `transfer_pair_id`, trừ tiền ví nguồn và cộng tiền ví nhận; không tính vào Thu/Chi.
- Thêm loại giao dịch **Điều chỉnh**: ghi một khoản tăng/giảm số dư ví, mặc định bật lựa chọn loại khỏi báo cáo Thu/Chi; lịch sử vẫn được lưu và xem được.
- Màn hình Giao dịch và danh sách giao dịch gần đây trên Tổng quan ẩn hai loại nội bộ này; Báo cáo và lịch sử từng ví vẫn hiển thị đầy đủ.
- Lịch sử ví hiển thị cả hai chiều chuyển ví, khoản điều chỉnh và tên ví đối ứng; báo cáo tách danh sách Chuyển ví/Điều chỉnh khỏi tổng Thu/Chi.
- Bổ sung giờ giao dịch có giây; sắp xếp mới nhất trước theo thời gian phát sinh, sau đó thời điểm tạo bản ghi và ID để phân định khi trùng thời điểm.
- Tận dụng các cột sẵn có `transfer_pair_id`, `excluded_from_reports`, `flow_type` trong `mf_transactions`; không cần migration hay thay đổi cấu trúc Supabase.
- Giữ nguyên toàn bộ giao dịch hiện có; không chỉnh sửa dữ liệu lịch sử; chưa build APK.


## Ví QR lưu cục bộ và bản APK kiểm thử – 13/12/2026
- Người dùng chốt lại phạm vi: **ví QR và ảnh mã QR chỉ lưu trên chính thiết bị**, không đồng bộ ảnh QR lên cloud/Supabase. Không tự ý đổi quyết định này ở các lần phát triển sau.
- Dữ liệu ảnh QR dùng IndexedDB cục bộ (myfinance247-local, object store qr-wallets), khóa theo người dùng và ID ví; có cơ chế chuyển dữ liệu ảnh dạng data URL cũ sang Blob nếu gặp dữ liệu legacy.
- Các thẻ ví QR có màu riêng, chọn từ bảng 12 màu; màu được lưu cùng ví để giữ ổn định khi sắp xếp hoặc mở lại.
- Đã cập nhật thao tác chọn ảnh Android và mở rộng định dạng ảnh chấp nhận; giới hạn hiện tại ghi trong giao diện là tối đa 5 MB. Cần xác minh thêm các ảnh HEIC/HEIF hoặc ảnh có MIME rỗng từ thư viện điện thoại.
- APK GitHub Actions run **49001764019** đã hoàn tất thành công; artifact MyFinance-Android-APK (ZIP chứa app-debug.apk) được tạo từ source commit e786cdd1f5c8f73dfb69d6200277a125ce260195. Artifact ID 16627549349, hết hạn 26/12/2026.
- Workflow đã được khôi phục về chế độ chạy thủ công (workflow_dispatch); không giữ trigger push tạm dùng để build.
- **Chưa xác nhận lỗi lưu ảnh QR trên điện thoại đã được khắc phục.** Build thành công chỉ xác nhận APK biên dịch được, chưa thay thế kiểm thử trên thiết bị thật. Người dùng cần cài đúng APK mới và thử tạo ví QR; nếu vẫn lỗi, phải ghi nhận chính xác thông báo lỗi, loại/MIME/dung lượng ảnh và chẩn đoán lỗi IndexedDB (tên lỗi + message), không đoán nguyên nhân.
- Hướng xử lý tiếp theo nếu lỗi còn tồn tại:
  1. Kiểm tra APK đang chạy có đúng bản build từ commit nêu trên không.
  2. Bổ sung log/chẩn đoán lỗi chọn tệp và lưu IndexedDB, hiển thị nguyên nhân cụ thể thay cho thông báo chung.
  3. Kiểm tra quyền/chọn ảnh Android, MIME HEIC/HEIF và giới hạn dung lượng; nếu cần, chuyển đổi/nén ảnh về JPEG/WebP trước khi lưu cục bộ.
  4. Kiểm tra giao dịch IndexedDB, quota và khả năng đọc lại ảnh sau khi đóng/mở ứng dụng.
- Lưu ý: dữ liệu QR cục bộ của trình duyệt web và dữ liệu QR cục bộ trong APK/WebView là hai vùng lưu trữ riêng; không tự đồng bộ hoặc hứa chuyển dữ liệu giữa hai môi trường.
- Commit màu thẻ QR: acd09f92272c2b1f83ac553d2d9b68d1d66dfc1e. Commit build tạm: e786cdd1f5c8f73dfb69d6200277a125ce260195. Commit khôi phục workflow thủ công: f219e31ff428328780ddd6975526d9929361db92.


## Khôi phục khóa ứng dụng bằng passcode và sinh trắc học – 13/12/2026
- Rà soát mã nguồn cho thấy UI tạo passcode và bật vân tay vẫn còn, nhưng phần kiểm tra khóa trong App.jsx đang gọi pinStorageKey/checkPin mà thiếu định nghĩa. Đây là lỗi làm luồng mở khóa không hoạt động ổn định.
- Khôi phục pinStorageKey theo đúng khóa localStorage mà AccountSecurity đã dùng: myfinance247.pin.v1.{userId}; khôi phục kiểm tra passcode bằng PBKDF2-SHA256, salt ngẫu nhiên, 150.000 vòng lặp, so sánh hash theo kiểu không dừng sớm. Không lưu passcode dạng rõ.
- Bắt buộc tạo passcode 4–6 số trước khi bật sinh trắc học; passcode là phương án dự phòng khi vân tay không nhận diện hoặc người dùng hủy xác thực.
- Giữ cơ chế khóa khi ứng dụng chuyển nền/không còn active và khóa lại khi mở ứng dụng; nếu bật sinh trắc học thì tự yêu cầu xác thực khi mở lại, vẫn cho phép nhập passcode.
- Không thay đổi Supabase schema, tài khoản đăng nhập, giao dịch, số dư, ví QR hoặc dữ liệu tài chính.
- Commit khôi phục hàm kiểm tra: 17bd1c09555f81501dd49f4b6a725c5cd50fbf99. Commit bắt buộc passcode dự phòng trước khi bật sinh trắc học: 4b4000bb80687a24199b57bde6ad30f8093c9cb8.
- Build APK GitHub Actions run 49004211986 (source commit 3e4e98d90cad1e8440282348c1843911235c0049) đang chạy tại thời điểm ghi nhật ký; cần kiểm tra kết quả build và thử trên Android thật trước khi kết luận hoàn tất.


## Điều chỉnh giao diện thẻ Ví QR – 13/12/2026
- Thay dòng nhãn cố định “MYFINANCE · QR WALLET” ở đầu mỗi thẻ bằng tên riêng người dùng đặt cho thẻ (ví dụ MBbank, VietinBank); tên dài được rút gọn bằng dấu ba chấm để không tràn hàng.
- Bỏ tên bị lặp ở phần thân thẻ; phần thân tập trung vào ảnh QR và hướng dẫn chạm để mở/đưa thẻ lên trên.
- Thu chiều cao thẻ từ 142px xuống 132px, đồng thời điều chỉnh khoảng xếp chồng thành 30px/thẻ để các thẻ sát hơn nhưng vẫn lộ rõ hàng tên của từng thẻ.
- Chỉ thay JSX/CSS giao diện Ví QR. Giữ nguyên tên, ảnh, màu, thứ tự, thao tác sửa/xóa và IndexedDB cục bộ; không thay đổi Supabase hoặc dữ liệu tài chính.
- Commit giao diện: 0b851db5f4268c222e0c56902ad2420f7bada2f0, 29ab9fd3b463a24152ea0c452dbc479c2d2cd534, 723c15c4d086bd234152c54dc51108ae984c2a94.
- Cần kiểm tra build web và APK sau thay đổi; chưa xác nhận hiển thị trên điện thoại thật cho đến khi người dùng kiểm tra.


## Sửa dứt điểm đồng bộ Ví QR lên Supabase Cloud – 13/12/2026
- Điều tra lại hai lần triển khai trước, mã nguồn cũ, schema Supabase Loto Lab và Storage logs.
- Kết quả kiểm tra thực tế: bucket `myfinance-qr-wallets` là private, giới hạn 5 MB, MIME JPG/PNG/WEBP/GIF; có 3 object đã upload thành công (tổng dung lượng theo metadata Storage) nhưng bảng `public.mf_qr_wallets` có 0 dòng. RLS Storage có đủ SELECT/INSERT/UPDATE/DELETE theo thư mục user_id; bảng QR có policy owner-only; authenticated có đủ quyền SQL SELECT/INSERT/UPDATE/DELETE.
- Log Storage/Data API ngày 12/12 ghi nhận các request `POST /rest/v1/mf_qr_wallets?on_conflict=id` trả HTTP 400 trong khi các request tải ảnh Storage và GET danh sách đều trả 200. Nguyên nhân đã xác định: mã cũ upsert theo `id` đơn, nhưng khóa chính thực tế là khóa kép `(user_id,id)`; target conflict không khớp constraint. Vì vậy ảnh đã lên Storage nhưng metadata không được lưu, dẫn đến lần tải sau không có dòng để tìm ảnh.
- Sửa mã dùng `onConflict: "user_id,id"`; xác minh phiên bằng `supabase.auth.getUser()` và đối chiếu đúng user_id; giữ bucket private; không dùng service_role ở client.
- Bổ sung luồng tải Cloud → cache IndexedDB; khi Cloud chưa có dữ liệu, chuyển các thẻ đang có trên máy lên Cloud theo từng thẻ, đọc lại danh sách và xác minh số lượng trước khi hiển thị là đã đồng bộ. Có cờ tiếp tục migration dang dở để lần chạy sau không bỏ sót thẻ. Không xóa dữ liệu local gốc khi chuyển thất bại.
- Thêm/sửa/xóa/đổi thứ tự đều ghi Cloud trước; sau đó cập nhật cache cục bộ. Ảnh hỗ trợ đúng các định dạng bucket cho phép; lỗi trả mã và thông điệp cụ thể. Xóa metadata trước rồi dọn object, cảnh báo nếu phần dọn ảnh lỗi.
- Không thay đổi schema, policies, dữ liệu tài chính, giao dịch, số dư hoặc các ví tiền. Ba object Storage cũ không có metadata được giữ nguyên, không tự ý xóa.
- Commit triển khai đồng bộ: `dbb8bf945d8801405c502d55add685e3dc9d6ffb`, `e18d2a1714bf750dd8d35f3cf0205d02197d1abf`, `08bf3c976cb0f5aa0a2002706a55e71405d5597d`, `1e5b2fc0c3aa64754effd74d4e2ad649cad3f3f7`, `4d14157b3c08cbd73f66a7d58ac6684893c1e675`, `20e564e54a34b09e5a095e806f84e79ca6362751`.
- Build web trên commit `1e5b2fc0c3aa64754effd74d4e2ad649cad3f3f7` đã thành công; build mới nhất sau các chỉnh sửa cuối đang chạy. Cần kiểm tra thao tác thật trên điện thoại: thêm một thẻ mới, đăng nhập cùng tài khoản trên trình duyệt/thiết bị khác, xác nhận ảnh tải được rồi mới kết luận end-to-end hoàn tất. APK chưa được build trong lượt này.


## Sửa thanh trạng thái mạng và lỗi thẻ QR đè tiêu đề – 13/12/2026
- Theo ảnh kiểm tra thực tế sau khi Ví QR báo đồng bộ: các nút sửa/xóa của thẻ ví ở vùng nội dung có thể nổi đè lên thanh tiêu đề khi cuộn. Tăng stacking level của topbar lên 2000, giữ thanh tiêu đề luôn nằm trên các thẻ/nút nổi; giới hạn co giãn thương hiệu và pill trạng thái để không chồng chữ trên màn hình hẹp.
- Thay nhãn Cloud chung chung ở góc phải bằng trạng thái mạng trực tiếp: biểu tượng Wi-Fi xanh “Có mạng” và biểu tượng Wi-Fi đỏ “Mất kết nối”. Theo dõi hai sự kiện online/offline của trình duyệt/WebView và cập nhật ngay khi hệ điều hành báo thay đổi; trạng thái được gắn role=status/aria-live để hỗ trợ truy cập.
- Phân biệt rõ đây là trạng thái kết nối mạng do WebView cung cấp, không khẳng định đó là xác nhận giao dịch hoặc đồng bộ Cloud. Lỗi Cloud trong thao tác cụ thể vẫn hiện thông báo riêng.
- Không thay đổi QR data, logic Supabase, ví tiền, số dư, giao dịch hay dữ liệu tài chính.
- Commit: `a73fe7d798f25d803b2af472b1a2f029e70b6d19` (logic trạng thái mạng), `9e3a4c1d44d8a7a36bf16975b73c78082f10cf2e` (giao diện header và lớp nổi).
- Build web commit `9e3a4c1d44d8a7a36bf16975b73c78082f10cf2e` đã thành công; deploy GitHub Pages đang được kiểm tra. Build APK mới run `49104314597` đang chờ/chạy; workflow đã được khôi phục về manual-only sau khi kích hoạt build một lần. Cần kiểm tra trạng thái mạng thật trên Android (tắt/bật Wi-Fi hoặc dữ liệu di động) để xác nhận sự kiện WebView trên thiết bị.


## Sửa trạng thái mạng và bố cục nút Ví QR – 13/12/2026

- Phản hồi lỗi thực tế từ người dùng: trạng thái mất mạng chưa được thông báo khi cuộn trong Cài đặt; nút sửa/xóa thẻ QR vẫn che nội dung đồng bộ.
- Thay cách theo dõi mạng trên Android bằng Capacitor Network (`@capacitor/network`), đồng thời giữ sự kiện `online/offline` của trình duyệt làm dự phòng.
- Bổ sung trạng thái mạng cố định ở mép dưới màn hình, luôn nhìn thấy khi cuộn trang Cài đặt hoặc Ví QR; trạng thái đổi trực tiếp giữa “Đang có kết nối mạng” và “Mất kết nối Internet”.
- Di chuyển hai nút sửa/xóa ra khỏi bề mặt thẻ QR, đặt thành một hàng công cụ riêng bên dưới bộ thẻ, cạnh nhãn “Đã đồng bộ”; không còn dùng vị trí tuyệt đối đè lên nội dung thẻ.
- Không thay đổi dữ liệu QR, quy trình đồng bộ Supabase, dữ liệu tài chính hoặc cấu trúc Database.
- Commit mã nguồn: `2cc769acb9ae20e35bd578f0cfa48c4bf1649445` (trạng thái mạng); `c117e9bbbc275e7b8731b5a9aec16385e8927a1d` (phụ thuộc Network); `b00cdeef2a9bafc5042f00f6be390db3e344d88d` (nút QR); `1a3a0a61a0f29ac784a4218ab30fe2bdc8c69d6e` (CSS).
- Cần build và kiểm thử APK trên Android thực tế; chưa tuyên bố xác minh phần cứng trước khi kiểm tra trên điện thoại.


## Hoàn thiện trạng thái và đồng bộ thủ công từng thẻ QR – 13/12/2026

- Điều chỉnh lại theo xác nhận của người dùng: không dùng banner “Có mạng/Mất mạng” cố định hoặc thanh mạng trên header; trạng thái hiển thị trực tiếp trên thẻ QR đang chọn.
- Mỗi thẻ có trạng thái riêng: xanh lá “Đã đồng bộ” chỉ sau khi ghi Cloud và đọc lại xác minh; vàng chanh/vàng cam “Đang đồng bộ...” kèm spinner trong lúc thao tác; đỏ “Mất kết nối” hoặc “Lỗi đồng bộ” khi thất bại.
- Nút trạng thái trên thẻ là thao tác đồng bộ lại. Khi thêm QR, ứng dụng lưu ảnh vào IndexedDB trước; nếu Cloud lỗi/mất mạng, giữ ảnh và thẻ tại máy, không xóa dữ liệu. Người dùng có thể chạm nút trạng thái ngay trên thẻ để thử lại.
- Đặt nút đồng bộ, sửa và xóa bên trong thẻ QR đã chọn; không đặt nhóm nút bên ngoài thẻ.
- Không thay đổi schema Supabase, policies, ví tiền, giao dịch, số dư hoặc các dữ liệu tài chính khác. Không xóa object QR cũ.
- Mã nguồn: `e243946b6467c98b3768cdfb3754a8a67338b72c`, `9144dc2d3342e96fc690f37f26ab8e8f29f931e5`, `c4fec9cfacd3ef53d52b4af58e23e571ed708066`, `6b265589f91da16af1737a497b1b3efb089cf770`, `957d696d0263528f664b1ca94846141857d7e85d`, `f81d264793684189272baddaf163b0c9499d0f27`.
- Chưa kết luận build hoặc kiểm thử Android thành công. Cần chạy build APK, kiểm tra artifact và thử thực tế trên Oppo Reno5 trước khi xác nhận hoàn tất.


## Nút đồng bộ dữ liệu toàn ứng dụng trên thanh đầu – 13/12/2026

- Làm rõ yêu cầu: nút “Đã đồng bộ” trên cùng là điều khiển đồng bộ toàn bộ dữ liệu MyFinance, không phải nhãn thông báo và không liên quan riêng tới thẻ QR.
- Thêm nút thao tác ở thanh đầu ứng dụng. Chạm nút sẽ tải lại từ Supabase các bảng dữ liệu ứng dụng đang dùng: ví/tài khoản, giao dịch, danh mục và lịch hẹn; sau khi đọc thành công mới báo “Đã đồng bộ”.
- Trạng thái đồng bộ đang chạy dùng spinner quay và màu vàng chanh hơi cam; hoàn tất dùng xanh lá; mất mạng hoặc lỗi truy vấn dùng đỏ “Lỗi kết nối”. Có thể chạm lại để thử đồng bộ.
- Khi mất mạng, trạng thái chuyển đỏ; không báo xanh chỉ vì ứng dụng đang mở hoặc thiết bị có kết nối mạng.
- Gỡ thao tác đồng bộ khỏi thẻ QR. Hai nút sửa/xóa QR vẫn ở bên trong thẻ; luồng lưu QR riêng hiện có không bị gắn với nút đồng bộ toàn ứng dụng.
- Không thay đổi schema Supabase, policies, số dư, giao dịch hoặc dữ liệu tài chính. Nút thủ công đọc lại dữ liệu từ Cloud, không xóa hoặc ghi đè dữ liệu Cloud.
- Commit mã nguồn: `ab789971d9a07003326c168ee37c7e25a98c84c3`, `6c18bb4cf634f73f2cc588eb0f8740f043ae9c7c`, `c99d7bd2f11e0b2a9b5fc861253c79638eabaccf`.
- Cần build APK và kiểm tra thao tác đồng bộ thực tế trên Android trước khi xác nhận hoàn tất.

## Đồng bộ nền tự động, không thông báo – 14/12/2026

- Bỏ nút đồng bộ thủ công và các nhãn/banner trạng thái đồng bộ trên thanh đầu, không hiện thông báo thành công/thất bại chỉ vì hoạt động đồng bộ.
- Khi đăng nhập/mở ứng dụng, luồng tải dữ liệu hiện có tiếp tục đọc ví, giao dịch, danh mục và lịch hẹn từ Supabase.
- Bổ sung Supabase Realtime theo user_id cho các bảng mf_accounts, mf_transactions, mf_categories và mf_reminders. Khi có thay đổi từ phiên/thiết bị khác, ứng dụng đợi debounce ngắn rồi tự tải lại dữ liệu.
- Khi thiết bị có mạng trở lại, cửa sổ ứng dụng được focus/hiện lại hoặc Android đưa app về foreground, tự tải lại dữ liệu để bắt kịp thay đổi trong lúc app ngủ/ngoại tuyến.
- Các thao tác thêm/sửa/xóa hiện có vẫn ghi trực tiếp lên Supabase; thay đổi từ chính thiết bị tiếp tục cập nhật giao diện ngay sau khi server xác nhận. Không thêm hàng đợi ghi offline mới và không thay đổi schema.
- Lỗi đồng bộ nền chỉ ghi log kỹ thuật, không bật toast/banner. Dữ liệu đang hiển thị được giữ lại khi lần tải nền thất bại và sẽ thử lại ở sự kiện kết nối/hoạt động kế tiếp.
- Không thay đổi Ví QR, tài khoản đăng nhập, khóa ứng dụng, dữ liệu số dư, giao dịch hoặc cấu trúc Database.
- Commit triển khai: `f3d78497488235d49c532afa87742258e873214b`.
- Đã bật publication `supabase_realtime` cho cả bốn bảng `mf_accounts`, `mf_transactions`, `mf_categories`, `mf_reminders` trong Supabase project Loto Lab và truy vấn `pg_publication_tables` xác nhận đủ bốn bảng. Các lần mở lại app/đưa app về foreground và sự kiện online vẫn là cơ chế đồng bộ dự phòng nếu realtime tạm ngắt.
- Chưa build APK và chưa kiểm thử trên Oppo Reno5 tại thời điểm ghi nhật ký.


## Khôi phục trạng thái đồng bộ trên thanh đầu – 14/12/2026

- Khôi phục nút trạng thái đồng bộ trên thanh đầu với ba trạng thái: “Đang đồng bộ”, “Đã đồng bộ”, “Lỗi kết nối”. Người dùng có thể chạm nút để tải lại dữ liệu từ Cloud như trước.
- Giữ nguyên đồng bộ tự động khi đăng nhập/mở app, có thay đổi Realtime từ thiết bị khác, có mạng trở lại hoặc app quay lại foreground.
- Đồng bộ tự động không bật toast gây phiền; trạng thái trên nút vẫn phản ánh kết quả lần đồng bộ gần nhất. Khi lỗi, thông tin lỗi hiển thị trong tiêu đề nút và vùng cảnh báo dữ liệu Cloud hiện có.
- Không thay đổi schema, chính sách Supabase, số dư, giao dịch, ví QR hoặc dữ liệu tài chính.
- Commit mã nguồn: 7c83d7e1739e3c0868350900073f9f5412c029b4.
- Cần build APK mới và kiểm tra thực tế trên Android.


## Làm mới giao diện MyFinance – 14/12/2026

- Làm mới phong cách dashboard theo hướng ứng dụng tài chính hiện đại: nền tối xanh rêu, điểm nhấn xanh ngọc, thanh đầu có chiều sâu, thẻ tổng tài sản có họa tiết trang trí nhẹ, thẻ Thu/Chi và thao tác nhanh rõ ràng hơn.
- Tăng phân cấp thị giác cho số dư, biểu tượng giao dịch, nút thao tác và thanh điều hướng dưới; bổ sung trạng thái nhấn nhẹ cho thao tác nhanh.
- Tối ưu lưới thao tác nhanh thành bốn mục cân đối trên điện thoại; vẫn có quy tắc responsive cho màn hình nhỏ.
- Bổ sung phối màu tương ứng cho chế độ sáng; không thay đổi cấu trúc dữ liệu, tính toán số dư, đồng bộ, chức năng giao dịch, QR hoặc lịch hẹn.
- Commit giao diện: e8cf78a00c45f7b2a2843c3b67ae04f260c66907.
- Chưa build APK và chưa kiểm thử trực quan trên thiết bị Android.


## Đưa giao diện demo đã duyệt vào ứng dụng chính – 14/12/2026

- Người dùng đã duyệt phong cách giao diện demo và yêu cầu cập nhật trực tiếp lên nhánh `main`.
- Chuyển ứng dụng về chạy trực tiếp `MainApp`; gỡ chế độ xem thử qua query `?demo=1`, không còn dùng màn hình demo có số liệu giả làm giao diện sản phẩm.
- Áp dụng ngôn ngữ thiết kế đã duyệt lên các màn hình thật: header và nút đồng bộ, lời chào, thẻ tổng tài sản, thẻ thu/chi, thao tác nhanh, danh sách giao dịch/lịch hẹn và thanh điều hướng dưới. Tối ưu bo góc, chiều sâu, tương phản, khoảng cách và hiển thị trên màn hình nhỏ; hỗ trợ cả giao diện tối và sáng.
- Giữ nguyên logic nghiệp vụ và dữ liệu thực: số dư lấy từ ví/giao dịch thật, số dư vẫn ẩn mặc định; nút “Đã đồng bộ” trên header vẫn gọi `syncAllData(true)`; đồng bộ nền, đăng nhập, ví, giao dịch, ví QR, lịch hẹn, báo cáo, cài đặt và bảo mật không bị thay bằng dữ liệu minh họa.
- Không thay đổi Supabase schema, RLS, tài khoản, dữ liệu tài chính, ảnh QR hoặc workflow build APK.
- Commit: `a3dffff2133d7ec3501ee33264b87ee42cb525be` (đưa MainApp thành entry point), `f1c1c9d0bcb961ec2f30e13170f1fab0059976f3` (áp dụng giao diện mới lên màn hình thật).
- Cần kiểm tra build web sau commit và build APK thủ công; chưa xác nhận hiển thị trên điện thoại thật cho đến khi cài APK mới và kiểm tra.


## Build APK giao diện mới đã thành công – 14/12/2026

- Hoàn tất tích hợp giao diện đã duyệt vào ứng dụng chính trên nhánh `main`; build Android APK mới từ commit nguồn `83e16b1e67fdbcc3b9cc9a75c18b1235aca56b5a`.
- GitHub Actions workflow **Build MyFinance Android APK**, run **49200834261**, kết luận `success`. Các bước cài dependencies, build web, tạo Android project, đồng bộ Capacitor, build debug APK và upload artifact đều hoàn tất.
- Artifact: `MyFinance-Android-APK`, ID **16712284152**, dung lượng **18,689,381 bytes**; ZIP chứa APK cài đặt. Thời hạn lưu artifact đến **28/12/2026**.
- Build có bước khóa WebView text scale, áp dụng launcher icon, quyền Android, payment return link, ML Kit barcode model và splash screen Android 12+.
- Workflow đã được trả về chế độ chạy thủ công (`workflow_dispatch`); không giữ trigger push tự động. Commit khôi phục workflow thủ công: `b5d583a2a2cd64a652ca8dc6f25bf149e859ab0a`.
- Build thành công xác nhận APK đã biên dịch và artifact đã upload; **chưa xác nhận giao diện, đồng bộ nền, thông báo lịch hẹn, quét QR/ngân hàng hoặc lưu ảnh QR hoạt động đúng trên điện thoại thật**. Cần cài APK mới trên Oppo Reno5 và kiểm tra các luồng chính trước khi kết luận nghiệm thu.
- Không thay đổi schema Supabase, dữ liệu tài chính, số dư, giao dịch, tài khoản hoặc dữ liệu Ví QR trong lượt build này.
- Tiến trình build: https://github.com/Vodanhhp/MyFinance/actions/runs/49200834261


## Đính chính trạng thái nghiệm thu giao diện mới – 14/12/2026

- Người dùng phản hồi sau build rằng giao diện đang thấy trên ứng dụng vẫn là giao diện cũ; do đó **chưa được xác nhận giao diện mới đã xuất hiện trên thiết bị thực tế**.
- Đã đối chiếu mã nguồn: `src/App.jsx` trên `main` có cấu trúc dashboard mới (lời chào, thẻ tổng tiền, thống kê Thu/Chi, thao tác nhanh); `src/styles.css` có các quy tắc trình bày tương ứng.
- Đã đối chiếu commit build APK `83e16b1e67fdbcc3b9cc9a75c18b1235aca56b5a` với `main`: khác biệt sau commit build chỉ nằm ở workflow và nhật ký, không có thay đổi mã giao diện. Vì vậy artifact run `49200834261` được tạo từ source đã chứa các thay đổi giao diện trên.
- Tuy nhiên, việc build thành công và kiểm tra mã nguồn không chứng minh người dùng đã cài đúng artifact, cũng không thay thế kiểm tra giao diện trên Oppo Reno5. Chưa được ghi nhận là đã nghiệm thu.
- Bước xác minh tiếp theo: xác nhận APK đang được mở có phải artifact từ run `49200834261` hay không; nếu chưa cài đúng bản, cung cấp/cài đúng artifact và kiểm tra lại. Nếu đã cài đúng artifact mà vẫn là giao diện cũ, cần lấy ảnh màn hình hoặc thông tin phiên bản/build đang chạy để truy nguyên WebView/cache/đường dẫn entry point trước khi sửa tiếp.


## Sửa đúng bố cục dashboard đã duyệt – 14/12/2026

- Người dùng xác nhận đã cài APK run `49200834261` nhưng vẫn thấy giao diện cũ. Kiểm tra lại lịch sử commit cho thấy lần tích hợp trước chỉ áp dụng CSS lên dashboard cũ; file demo đã bị xóa mà bố cục demo chưa được chuyển đầy đủ sang màn hình chính. Kết luận trước đó rằng giao diện mới đã tích hợp hoàn chỉnh là sai.
- Đã sửa trực tiếp ứng dụng thật trên `main`:
  - Chuyển bố cục dashboard demo vào màn hình Tổng quan production.
  - Dùng số liệu thật từ giao dịch và ví; không dùng số dư/giao dịch minh họa.
  - Thêm biểu đồ dòng tiền thực tế, chọn 7 ngày hoặc tháng này.
  - Giữ chức năng ẩn/hiện tổng tài sản, thêm giao dịch, quét QR, lịch hẹn, quản lý ví, xem giao dịch gần đây và các lịch nhắc đến hạn.
  - Giữ nguyên các màn hình giao dịch, ví, thanh toán, cài đặt và các luồng dữ liệu hiện có.
- Commit mã giao diện: `6f506aba5c83c3223bd6ec67ef296bc4dac0cacc`; commit CSS: `ad1e860750259299bd723b7aabd051bb2e7c107e`.
- Đã khởi chạy build kiểm tra APK mới: GitHub Actions run **49202092485** (run number 220), từ commit có thay đổi dashboard `f7c0b7bf7ff098c943075409a8ec8bcc1bd1275a`.
- Workflow APK đã được trả về chế độ `workflow_dispatch` sau khi khởi chạy build một lần; không giữ trigger push.
- Trạng thái tại thời điểm ghi: build đang chạy; chưa có APK mới và chưa nghiệm thu trên điện thoại. Chỉ gửi bản cài sau khi build thành công và artifact được xác nhận.
- Không thay đổi dữ liệu, số dư, giao dịch, tài khoản, schema Supabase hoặc dữ liệu Ví QR trong lần sửa giao diện này.


## Kiểm tra phân tách tài khoản và rà soát lỗi – 14/12/2026

- Xác nhận MyFinance dùng Supabase Auth; mỗi lần đăng nhập lấy `session.user.id`. Cache giao dịch được đặt theo khóa `myfinance247.v2.<userId>`; kho QR IndexedDB dùng khóa ghép `userId:id`; PIN/biometric và nhắc lịch cũng phân vùng theo userId.
- Kiểm tra chính sách RLS trực tiếp trên dự án Supabase Loto Lab (`dwugmvuzmsclqxqlsldz`):
  - `mf_accounts`, `mf_transactions`, `mf_reminders`, `mf_import_batches`, `mf_qr_wallets`, `mf_qr_payment_history`: chính sách yêu cầu `auth.uid() = user_id` cho quyền đọc/ghi tương ứng.
  - Storage bucket `myfinance-qr-wallets`: chỉ cho tài khoản truy cập thư mục có tên là UID của chính tài khoản.
  - `mf_categories`: 48 danh mục đều là danh mục hệ thống (`is_system=true`, `user_id=null`), được chia sẻ có chủ đích; danh mục tùy chỉnh bị giới hạn theo UID.
  - Dữ liệu hiện có trong các bảng tài chính/QR/lịch hẹn đều thuộc một UID; không đọc hay tiết lộ email/UID người dùng trong báo cáo.
- Kết luận: tài khoản đăng ký mới có UID khác, không tự xem được số dư, giao dịch, ví QR, lịch hẹn hoặc lịch sử QR của tài khoản cũ. Danh mục hệ thống là phần dùng chung.
- Rà soát mã đăng nhập: đăng ký dùng `supabase.auth.signUp`, đăng nhập dùng `signInWithPassword`; sau khi đổi UID, ứng dụng xóa state dữ liệu đang hiển thị và tải lại theo UID. Không thay đổi tài khoản hay dữ liệu thật để thử nghiệm.
- Rà soát log Supabase 24 giờ gần nhất: không có lỗi mức ERROR ở Auth, Edge, Realtime hoặc Storage. Có một lỗi PostgreSQL cũ ngày 13/12 về cột `order_index` không tồn tại; chuỗi `order_index` không còn trong mã App.jsx hiện tại. Một truy vấn bị hủy theo yêu cầu cũng xuất hiện trong log.
- Supabase advisors còn cảnh báo: bảo vệ mật khẩu bị lộ đang tắt; RPC `lotolab_increment_page_views()` (chức năng LotoLab dùng chung project) là SECURITY DEFINER có thể gọi công khai/đã đăng nhập; bảng `mf_categories` có hai policy SELECT chồng lặp (tối ưu hiệu năng); một số khóa ngoại chưa có index (tối ưu hiệu năng). Chưa tự thay đổi các thiết lập/policy này.
- APK mới build thành công: GitHub Actions run `49202092485`, artifact `16713366283`, SHA-256 `4b3855eb575f951759003183c60df11a2667f751a5368520c405eede483e415c`; file APK đã được xác minh là Android package. Chưa kiểm thử cài đặt thực tế trên điện thoại.
- Lưu ý quyền riêng tư: metadata GitHub tại thời điểm rà soát trả về `private=false` cho repo `Vodanhhp/MyFinance`. Cần người dùng xác nhận/chủ động chuyển repo sang Private; không tự thay đổi quyền repo trong lần kiểm tra này.

## Chuẩn bị APK hoạt động không phụ thuộc domain MyFinance — 14/12/2026
- Thay luồng xác nhận đăng ký và khôi phục mật khẩu từ URL web myfinance.vieclamhp247.com sang custom deep link Android: com.vieclamhp247.myfinance://auth/callback.
- Bật Supabase Auth PKCE; ứng dụng nhận appUrlOpen, đổi authorization code bằng exchangeCodeForSession, hỗ trợ cả callback dạng access/refresh token dự phòng.
- Khi sự kiện PASSWORD_RECOVERY tới, ứng dụng tự mở màn hình Tài khoản và bảo mật để người dùng đặt mật khẩu mới.
- Thay URL trả về sau luồng VietQR sang com.vieclamhp247.myfinance://payment/return; Android nhận liên kết và đưa người dùng về tab Thanh toán.
- Workflow tạo APK đăng ký hai Android intent-filter riêng cho host auth và payment, đặt MainActivity singleTask; có bước kiểm tra manifest để build thất bại nếu thiếu cấu hình.
- Không sửa bảng, dữ liệu tài chính, RLS, tài khoản người dùng hoặc Edge Function Supabase.
- Các file thay đổi: src/App.jsx, src/AccountSecurity.jsx, src/PaymentPage.jsx, src/lib/supabase.js, .github/workflows/build-apk.yml.
- Cần hoàn tất thủ công trong Supabase Dashboard → Authentication → URL Configuration: thêm com.vieclamhp247.myfinance://auth/callback vào Redirect URLs (allow list). Có thể đặt Site URL thành cùng deep link nếu xác định không còn dùng luồng web làm fallback.
- Chưa thể kiểm thử thực tế callback email, QR banking hoặc cài APK trên điện thoại trong phiên này. VietQR phải được thử với các app ngân hàng mục tiêu để xác nhận tham số url chấp nhận custom scheme; nếu ngân hàng không trả về custom scheme, có thể cần giữ domain hoặc dùng cơ chế HTTPS App Links.
- APK build mới cần được chạy thủ công qua Actions → Build MyFinance Android APK → Run workflow sau khi hoàn tất Redirect URLs; không thay đổi trigger tự động (workflow vẫn manual-only).
- Bổ sung cả luồng xác nhận đổi email trong Tài khoản và bảo mật dùng cùng callback Android, tránh phụ thuộc Site URL web khi người dùng đổi email đăng nhập.


## Chuẩn bị xóa domain website MyFinance – 14/12/2026

- Rà soát mã ứng dụng: luồng đăng ký/xác nhận email, khôi phục mật khẩu và đổi email dùng callback Android `com.vieclamhp247.myfinance://auth/callback`; luồng trả về từ VietQR dùng `com.vieclamhp247.myfinance://payment/return`.
- Ứng dụng APK kết nối trực tiếp Supabase tại endpoint `https://dwugmvuzmsclqxqlsldz.supabase.co`; endpoint này là backend riêng, không phải domain website MyFinance và không được xóa khi ngừng website.
- Gỡ bước workflow cũ tạo liên kết không còn được ứng dụng sử dụng `myfinance://payment-return`; giữ hai intent-filter Android đang dùng cho host `auth` và `payment`.
- Bổ sung bước kiểm tra sau khi build web: APK sẽ không được build tiếp nếu bundle còn chứa domain website MyFinance, thiếu một trong hai callback native hoặc Supabase endpoint không phải domain `supabase.co`.
- Không thay đổi dữ liệu, schema, RLS, tài khoản, giao dịch, ví, QR hoặc cấu hình backend Supabase.
- Trước khi xóa domain: trong Supabase Dashboard → Authentication → URL Configuration, thêm Redirect URL `com.vieclamhp247.myfinance://auth/callback`. Đặt Site URL thành cùng callback nếu không còn dùng luồng web. Không xóa project Supabase, URL Supabase hoặc API key.
- Chưa được xác nhận callback email và callback ngân hàng hoạt động trên điện thoại thật. Chỉ xóa domain sau khi build APK mới và kiểm thử đăng ký/xác nhận email, khôi phục mật khẩu, đổi email, đồng bộ dữ liệu và quay về từ ứng dụng ngân hàng.
- Lưu ý: luồng VietQR còn phụ thuộc việc app ngân hàng có chuyển tiếp tham số URL custom scheme hay không; nếu ngân hàng bỏ qua tham số này, chức năng quay về tự động có thể không hoạt động dù website domain đã được gỡ khỏi mã.


## Tối ưu tốc độ mở ứng dụng và đồng bộ dữ liệu – 14/12/2026

- Kiểm tra mã nguồn phát hiện luồng khởi động cũ chặn giao diện cho đến khi tải xong toàn bộ dữ liệu; truy vấn giao dịch tải tối đa 10.000 bản ghi trong cả lần đăng nhập và mỗi lần đồng bộ nền.
- Chuyển sang cache-first: đọc dữ liệu giao dịch/ví đã lưu theo UID từ localStorage để hiển thị trước; đồng bộ Supabase chạy nền và không hiện thanh thông báo đồng bộ khi đã có cache. Nếu chưa có cache hoặc chưa có mốc đồng bộ, thực hiện đồng bộ đầy đủ lần đầu.
- Đồng bộ giao dịch tăng dần dựa trên cột `updated_at`, có phân trang 1.000 bản ghi/lượt và vùng chồng lấn 2 giây để hạn chế bỏ sót thay đổi sát thời điểm đồng bộ. Đồng bộ toàn bộ định kỳ mỗi 24 giờ và khi người dùng bấm nút đồng bộ thủ công để đối soát các thay đổi từ phiên bản APK cũ.
- Bổ sung `updated_at` khi ứng dụng upsert giao dịch để các lần sửa giao dịch về sau được nhận diện bởi đồng bộ tăng dần.
- Mỗi lần đồng bộ vẫn làm mới danh sách ví, danh mục và lịch hẹn (các tập dữ liệu nhỏ); nếu danh sách ví đổi tên/thêm/xóa, hoặc nhận sự kiện DELETE từ Realtime, sẽ tải đầy đủ giao dịch để tránh sai lệch.
- Giữ nguyên Realtime, tự đồng bộ khi có mạng/trở lại ứng dụng và nút đồng bộ thủ công. Sự kiện UPDATE/DELETE từ Realtime kích hoạt đối soát toàn bộ; INSERT dùng đồng bộ tăng dần. QR wallet/ảnh QR không nằm trong luồng tải dữ liệu khởi động này.
- Không thay đổi schema, RLS, policy, số dư, giao dịch hiện có, tài khoản, QR, hoặc dữ liệu Supabase. Không xóa dữ liệu local hay cloud.
- Đã tránh đồng bộ lại thông báo Android từ danh sách lịch hẹn rỗng trong lúc cache đang hiển thị nhưng dữ liệu Cloud chưa xác nhận xong.
- Commit mã: `638bb8311992c46db952d12a9982c1010b9efa64`; tinh chỉnh an toàn khởi tạo/nhắc lịch: `5ce72c8c4639ec148fa40a0a771d270ff27a34e0`; sửa merge cache/offline: `4636ecb2717ac958c3a7ac7c5a7b5f598a95ce57`; bổ sung đối soát định kỳ/Realtime: `929d7e5bd6df51fde67e04678459ca7b47afb86c`; ổn định thứ tự phân trang: `a5870a794ec3f88b0103a953aea919a628044b87`; giữ đồng bộ nền im lặng: `b2e6475dafc75f860663859c59cb9c35ba0f35b7`.
- Chưa chạy build Android và chưa kiểm thử trên Oppo Reno5. Cần chạy kiểm tra build, sau đó thử mở app khi online/offline, thêm/sửa giao dịch, cập nhật từ thiết bị thứ hai, xóa giao dịch và kiểm tra lịch nhắc trước khi phát hành APK.


## Tăng cỡ chữ và tinh gọn giao diện mobile – 14/12/2026

- Tăng cỡ chữ các nội dung nhỏ thường gặp: giao dịch, ví, danh mục, cài đặt, lịch hẹn, báo cáo, nhãn nút, điều hướng dưới, biểu mẫu và trang đăng nhập.
- Tăng độ dễ đọc cho màn hình tổng quan: tiêu đề, số liệu, thông tin thu/chi và giao dịch gần đây.
- Thu gọn nhịp dọc: giảm padding một số thẻ, khoảng cách giữa các mục và chiều cao thao tác nhanh; giữ vùng chạm nút đủ lớn.
- Giữ nguyên bố cục màu tối/xanh, chủ đề sáng, dữ liệu, nghiệp vụ và cấu hình đồng bộ.
- Chỉ thay CSS trong `src/styles.css`; không thay đổi logic ứng dụng hoặc Supabase.
- Commit CSS: `9272e04505fd02c2915b889d3db9745390644911`.
- Chưa build APK và chưa kiểm tra trực tiếp trên Oppo Reno5; cần xem lại các màn hình có nhiều cột/số tiền dài để bảo đảm không tràn chữ.


## Giảm đồng bộ lặp và kết thúc trạng thái đồng bộ đúng lúc – 14/12/2026

- Bổ sung khoảng nghỉ 15 giây sau một lần đồng bộ thành công đối với các sự kiện tự động không bắt buộc đối soát toàn bộ; tránh các sự kiện focus/foreground/online nối tiếp gọi lại cùng một truy vấn ngay sau khi dữ liệu vừa cập nhật.
- Gộp các yêu cầu đồng bộ phát sinh trong lúc một lượt đang chạy thành tối đa một lượt tiếp theo, không chạy chồng nhiều truy vấn. Nếu có sự kiện UPDATE/DELETE giao dịch trong lúc đang chạy, yêu cầu đối soát đầy đủ được giữ lại.
- Chỉ UPDATE/DELETE trên bảng mf_transactions mới kích hoạt tải toàn bộ giao dịch; INSERT, Resume, Online và các sự kiện từ bảng ví/danh mục/lịch hẹn dùng đồng bộ tăng dần.
- Tăng debounce Realtime lên 800 ms để gom các thay đổi liên tiếp.
- Giữ nguyên lần đồng bộ đầu tiên, đồng bộ thủ công và đối soát toàn bộ định kỳ 24 giờ; không thay đổi dữ liệu, schema, RLS, tài khoản, số dư, giao dịch hoặc Ví QR.
- Commit mã nguồn: a1af1839dbcec9f10de33f676605cc9dd0cae86b.
- Chưa build APK và chưa kiểm thử trên Oppo Reno5. Cần chạy build thủ công qua GitHub Actions, sau đó kiểm tra thời gian mở app, trạng thái nút đồng bộ, cập nhật từ thiết bị khác và tình huống mất/kết nối lại mạng.

## Khóa ứng dụng bằng PIN và sinh trắc học — 14/12/2026
- Kiểm tra cấu trúc hiện tại: Supabase Auth đã bật `persistSession: true` và `autoRefreshToken: true`; thư viện `@aparajita/capacitor-biometric-auth` đã được cài; ứng dụng đã có PIN PBKDF2 cục bộ, bật/tắt sinh trắc học trong Tài khoản và bảo mật, màn hình PIN và khóa lại khi Android báo ứng dụng chuyển sang nền.
- Không thêm dependency, không thay đổi schema/database, RLS, bảng, dữ liệu tài chính, QR, lịch hẹn hoặc cấu hình Supabase.
- Sửa thứ tự khởi tạo phiên: kiểm tra PIN cục bộ và đặt trạng thái khóa trước khi render giao diện đã đăng nhập sau khi khôi phục phiên Supabase; cũng áp dụng khi sự kiện Auth SIGNED_IN/SIGNED_OUT xảy ra. Mục tiêu là tránh lóe màn hình dữ liệu trước màn hình khóa khi mở lại app.
- Khi app chuyển inactive, tiếp tục khóa nếu tài khoản trên thiết bị đã có PIN; khi app active, tự thử sinh trắc học nếu đã bật, nếu hủy/thất bại thì giữ màn hình PIN để nhập thủ công. Khi vuốt đóng/tiến trình bị kết thúc, lần mở lại khôi phục phiên Supabase nhưng yêu cầu khóa cục bộ trước khi hiển thị dữ liệu.
- Commit mã nguồn: 49214e0e0b0249c36e7ad4ef6661f2eec4518eae.
- Lưu ý: PIN hiện hỗ trợ 4–6 chữ số; bản ghi PIN và trạng thái bật sinh trắc học lưu cục bộ theo user ID trên thiết bị. PIN/vân tay chỉ mở khóa giao diện thiết bị, không thay thế xác thực Supabase.
- Chưa chạy build APK hoặc kiểm thử trên Oppo Reno5. Cần build từ HEAD mới nhất và kiểm tra: mở app lần đầu sau đăng nhập, đưa app nền rồi quay lại, vuốt đóng và mở lại, thử vân tay thành công/hủy/thất bại, PIN đúng/sai, đăng xuất và đăng nhập tài khoản khác.


## Tinh gọn màn hình khóa PIN/vân tay — 14/12/2026
- Màn hình mở khóa được rút gọn: bỏ logo/đoạn giới thiệu/chân trang dài; đặt biểu tượng vân tay lớn ở trên, một ô PIN và nút mở khóa đơn giản.
- Nút sinh trắc học có biểu tượng vân tay rõ ràng kèm chữ “Dùng vân tay”; giữ PIN làm phương án dự phòng và giữ cơ chế tự gọi sinh trắc học đã có.
- Chỉ thay giao diện PinGate ở chế độ mở khóa và CSS liên quan; màn hình tạo/đổi PIN, xác thực, lưu PIN, sinh trắc học, Supabase và dữ liệu không đổi.
- Commits: giao diện `90d99be4c9c2991170d181c329f4ca8e3580c025`, CSS `343f42870787a4a641fe3d110ea2112e3e564099`, sửa kiểm tra ký tự số `9363b153ae4c0164f624c7c185743a0b74358934`.
- Chưa build APK và chưa kiểm tra trực tiếp trên điện thoại.


## Phân biệt màu sắc các loại giao dịch — 14/12/2026
- Màu Thu: xanh lá; Chi: đỏ; Vay/Nợ: xanh lam; Chuyển ví: xanh cyan; Điều chỉnh: vàng hổ phách.
- Áp dụng cho nút chọn loại giao dịch trong biểu mẫu, biểu tượng giao dịch và số tiền trong danh sách/chi tiết.
- Có bảng màu riêng cho giao diện tối và giao diện sáng, giữ tương phản để dễ phân biệt trên màn hình điện thoại.
- Chỉ thay CSS; không thay đổi logic phân loại, dữ liệu giao dịch, số dư, Supabase hoặc cấu hình đồng bộ.
- Commit CSS: `e42ddf3c52001d9c74cb2d1eb857f7915d9bb299`.
- Chưa build APK và chưa kiểm tra trực tiếp trên Oppo Reno5.


## Hoàn thiện giao diện quét VietQR – 15/12/2026

- Thống nhất màn hình quét theo mẫu giao diện ngân hàng: nền xanh đậm MyFinance 247, thanh tiêu đề, vùng camera lớn, bốn góc khung quét xanh phát sáng, tia quét ngang chuyển động bên trong vùng quét, các nút chức năng phía dưới.
- Sửa bố trí camera: video camera trên trình duyệt được đặt bên trong vùng quét thay vì nằm ngoài khung. Vùng camera phải hiển thị hình ảnh trực tiếp; phần bên ngoài vùng quét dùng nền xanh tối. Với Android/Capacitor ML Kit, giữ WebView trong suốt để camera native hiển thị xuyên qua vùng quét.
- Bỏ dòng hướng dẫn dư phía trên khung quét theo yêu cầu; giữ hiệu ứng tia quét.
- Tinh gọn màn hình trước khi mở camera: bỏ nút “Chọn mã QR từ thư viện ảnh” vì chức năng này đã có trong màn hình quét; chỉ giữ nút mở camera.
- Trong màn hình đang quét: bỏ nút đèn pin ở góc trên bên phải; giữ nút bật/tắt đèn pin ở hàng chức năng phía dưới, cùng nút chọn ảnh và lịch sử.
- Giữ nguyên luồng đọc và kiểm tra VietQR/EMVCo, xác thực CRC, chọn ví/danh mục, mở ứng dụng ngân hàng và bước người dùng xác nhận ghi nhận chi. Không thay đổi schema, RLS, dữ liệu giao dịch hoặc cấu hình Supabase.
- Commits giao diện/quét: `99da030677617a44ae29f133a77cec23349c95bd`, `30065932d1d8e94cf1eec4390977cf2576e7b0de`; bố cục camera: `b1a36468d8441d4581a4322fafb2a61b70bd58f6`, sửa CSS vùng camera: `b9a17ba87c0a485c512ccc8419b9470a747308ba`; bỏ nút chọn ảnh trùng và nút đèn pin trên thanh tiêu đề: `1af4255b92426e67a9aaa9b4732d3028d9f96e93`.
- Build Android trước thay đổi cuối đã chạy thành công ở workflow `49512459413`; thay đổi cuối cùng đã kích hoạt build mới `49515067274`. Cần chờ build này hoàn tất và cài APK mới để kiểm tra thực tế trên Oppo Reno5: vùng giữa khung phải thấy camera, nền ngoài khung không che camera, tia quét nằm trên hình ảnh, chọn ảnh/đèn pin/lịch sử hoạt động đúng và không bị trùng nút.
- Trạng thái: mã nguồn đã cập nhật trên nhánh `main`; APK chứa toàn bộ thay đổi cuối cùng và kiểm thử trên điện thoại vẫn đang chờ.


## Chuẩn giao diện Dark Luxury – cập nhật 16/12/2026

- Người dùng đã đổi màu chủ đạo toàn ứng dụng từ xanh 247 sang Dark Luxury: nền đen xanh, thẻ tối, viền và điểm nhấn Gold.
- Đã tạo tài liệu chuẩn tại `docs/DESIGN_SYSTEM.md`, ghi đầy đủ bảng màu, typography, spacing, kích thước control, modal/picker, quy tắc nút/thẻ và màn hình quét VietQR.
- File CSS nguồn: `src/design-system.css`, `src/dark-luxury.css`, `src/reports-luxury.css`, `src/qr-scanner-luxury.css`.
- Quy định cho các lần phát triển tiếp theo: ưu tiên biến `--mf-*`; không tự ý đưa xanh lá cũ trở lại làm màu chủ đạo; giữ Thu xanh, Chi đỏ cam, Vay/Nợ xanh tím; không thay đổi chức năng khi chỉ yêu cầu chỉnh giao diện.
- Đây là chuẩn giao diện chính thức hiện tại của MyFinance cho Android/WebView và web.

## Quy tắc tăng phiên bản – áp dụng từ 21/12/2026
- Phiên bản hiển thị tại Cài đặt → Giới thiệu / Liên hệ, lấy từ `src/version.js` (`APP_VERSION`). Chỉ sửa số ở file này, không ghi số trực tiếp trong giao diện.
- Mốc bắt đầu: **1.0.4**.
- Sửa nhỏ (sửa lỗi nhỏ, chỉnh chữ, chỉnh số liệu): cộng 1 vào số cuối. Ví dụ 1.0.4 → 1.0.5.
- Sửa lớn (thêm chức năng, đổi luồng xử lý, đổi dữ liệu): cộng 1 vào số giữa. Ví dụ 1.0.4 → 1.1.4.
- Sửa giao diện (đổi bố cục, màu, màn hình): cộng 1 vào số đầu. Ví dụ 1.0.4 → 2.0.4.
- Chỉ cộng một lần cho mỗi đợt sửa; ghi lại mốc mới và nội dung sửa vào file này.
- Đã áp dụng: 1.0.4 → **2.0.4** cho đợt đổi giao diện màn hình đăng nhập, thêm nút đổi/tắt passcode và kéo thả sắp xếp ví.
- 21/12/2026 (2.0.5): sửa chậm quay lại app sau khi đăng nhập Google. Trước đây `redirect_to` là deep link `com.vieclamhp247.myfinance://auth/callback`, Chrome không mở được scheme nên phải chờ báo lỗi. Nay dùng trang cầu nối `https://vodanhhp.github.io/MyFinance/auth-return.html` (tệp `public/auth-return.html`) để chuyển `code`/`state`/`error` về app. Cần trang này đã deploy lên GitHub Pages thì APK mới đăng nhập được.
- 21/12/2026: bỏ tên miền riêng, web chạy tại `https://vodanhhp.github.io/MyFinance/`. Đã xóa tệp `CNAME`, đặt `VITE_BASE_PATH=/MyFinance/` trong `.github/workflows/deploy.yml` (APK vẫn dùng base `/`). Trang cầu nối đăng nhập và thanh toán đổi sang `https://vodanhhp.github.io/MyFinance/auth-return.html` và `.../payment-return.html`, nên không còn phụ thuộc tên miền riêng.
- 21/12/2026 (2.0.6): sửa 3 lỗi sau rà soát toàn bộ. (1) Nút Back Android đóng lớp đang mở trước, chỉ thoát app khi ở Tổng quan (`backButton` trong `App.jsx`). (2) Ghi cache có `try/catch` và cắt còn 1.500 giao dịch nếu vượt hạn mức localStorage (`saveDataCache`), tránh trắng màn hình khi dữ liệu lớn. (3) Xóa tài khoản xóa luôn ảnh Ví QR trong IndexedDB (`clearLocalQr`). Còn treo: giới hạn số lần nhập sai passcode, thời gian chờ khi gọi API VietQR, quyền thông báo Android chỉ xin một lần, phím Escape và focus trong modal, tệp APK nằm trong git.
- 21/12/2026 (2.0.7): hoàn tất 5 việc còn treo. (1) Nhập sai passcode 5 lần thì chờ 2 giây, sau đó 4, 8… tối đa 30 giây (`submitUnlock`). (2) Gọi API VietQR có thời gian chờ 15 giây (`fetchWithTimeout`). (3) Báo rõ cách bật quyền thông báo khi đã từ chối. (4) Phím Escape đóng lớp đang mở và phím Tab giữ trong hộp thoại (`keepFocusInDialog`). (5) Bỏ tệp APK khỏi git và thêm `*.apk` vào `.gitignore`; APK vẫn build ở máy.
- 21/12/2026 (2.0.8): bọc try/catch cho ba chỗ ghi localStorage còn lại (con trỏ đồng bộ, mốc đồng bộ toàn bộ, thứ tự ví), tránh lỗi hạn mức bộ nhớ làm hỏng luồng đồng bộ.
- 22/12/2026 (3.0.8): thêm nút **+ Thêm giao dịch** nổi ở tab Tổng quan (trước chỉ có ở Giao dịch và Lịch hẹn). Đổi hiệu ứng giữ ví để sắp xếp: bỏ kiểu lắc xoay, thay bằng thẻ nổi nhẹ lên xuống (lệch nhịp từng thẻ), thẻ đang kéo thì lớn hơn và nghiêng nhẹ. Thêm rung phản hồi khi giữ lâu (rung vừa) và khi ví đổi chỗ (rung nhẹ) — `hapticTap` trong `src/App.jsx`. Tăng số đầu vì đổi giao diện: 2.0.8 → 3.0.8.
- 22/12/2026 (3.0.9): sửa chức năng xóa tài khoản. Cụm từ xác nhận không còn phân biệt chữ hoa/thường và bỏ khoảng trắng thừa, nên nút xóa bật đúng. Gọi hàm `mf-delete-account` bằng `fetch` trực tiếp (hàm `callDeleteAccount` trong `src/AccountSecurity.jsx`) để hiện mã lỗi thật từ máy chủ, thay vì câu lỗi chung. Dọn máy cục bộ lỗi không còn chặn bước đăng xuất. Thêm dòng nhắc khi nút xóa còn bị khóa.

- 23/12/2026 (3.1.9): mặc định ví VietinBank và danh mục Chi Ăn uống khi thêm giao dịch (chọn theo tên, có tên khác thì lấy ví/danh mục đầu tiên). VndInput gợi ý nhanh số tiền: nhập 23 hiện 23.000, 230.000, 2.300.000… kèm gợi ý lịch sử. Tăng số giữa vì thêm chức năng: 3.0.9 → 3.1.9.
