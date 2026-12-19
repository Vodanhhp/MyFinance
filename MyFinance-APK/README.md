# MyFinance APK (bản Android thuần)

Bản sao riêng để đóng gói APK Android. Không sửa code trong thư mục gốc `MyFinance`.
Toàn bộ mã nguồn web (`src`, `public`, `index.html`, `vite.config.js`) được sao từ dự án gốc.

## Cấu trúc
- `src/`, `public/`, `index.html`, `vite.config.js`: bản sao từ dự án gốc
- `capacitor.config.json`: cấu hình Capacitor (appId `com.vieclamhp247.myfinance`)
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
- Nếu cập nhật code gốc: chép lại `src/`, `public/`, `index.html`, `vite.config.js` vào thư mục này rồi chạy lại lệnh build.
