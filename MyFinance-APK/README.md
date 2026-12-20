# MyFinance APK (bản Android thuần)

Thư mục này chỉ chứa phần đóng gói Android. Mã nguồn web chỉ có **một bản duy nhất** ở thư mục gốc `MyFinance`:
`src/`, `public/`, `index.html`, `vite.config.js`.

Không sửa code trong thư mục này. Khi build APK, script tự sao tạm các tệp trên từ thư mục gốc rồi xóa đi sau khi build xong.

## Cấu trúc
- `capacitor.config.json`: cấu hình Capacitor (appId `com.vieclamhp247.myfinance`)
- `scripts/build-apk.sh`: build APK, tự sao mã nguồn gốc vào để build rồi dọn sạch
- `scripts/prepare-android.mjs`: tạo icon, splash, quyền, deep link và tinh chỉnh WebView
- `android/`: dự án Android (sinh bởi `npx cap add android`)
- `android/app/build/outputs/apk/debug/app-debug.apk`: APK sau khi build

## Build lại APK
Trong Git Bash, tại thư mục này:
```bash
bash scripts/build-apk.sh
```
Cần: Node.js, JDK 21, Android SDK. Đặt `JAVA_HOME` và `ANDROID_HOME` nếu đường dẫn khác.

## Ghi chú
- APK là bản debug, ký bằng debug keystore.
- Muốn đổi giao diện hoặc chức năng: sửa ở `../src` rồi chạy lại lệnh build. Không cần chép tay.
