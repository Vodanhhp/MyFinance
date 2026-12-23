// Applies the MyFinance Android customizations to the generated "android" folder.
// Run after: npx cap add android / npx cap sync android
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const android = path.join(root, "android");
const res = path.join(android, "app/src/main/res");
const mainDir = path.join(android, "app/src/main");

// 1. MainActivity: WebView tuning
const javaDir = path.join(mainDir, "java/com/vieclamhp247/myfinance");
fs.mkdirSync(javaDir, { recursive: true });
fs.writeFileSync(
  path.join(javaDir, "MainActivity.java"),
  `package com.vieclamhp247.myfinance;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView webView = getBridge().getWebView();
        webView.setBackgroundColor(Color.parseColor("#0b1210"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        webView.getSettings().setTextZoom(100);
    }
}
`
);

// 2. Launcher icons
const iconSvg = path.join(root, "public/icon.svg");
const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [density, size] of Object.entries(densities)) {
  const dir = path.join(res, `mipmap-${density}`);
  fs.mkdirSync(dir, { recursive: true });
  for (const name of ["ic_launcher.png", "ic_launcher_round.png"]) {
    await sharp(iconSvg, { density: 600 }).resize(size, size).png().toFile(path.join(dir, name));
  }
}
fs.rmSync(path.join(res, "mipmap-anydpi-v26"), { recursive: true, force: true });

// Notification small icon
const drawable = path.join(res, "drawable");
fs.mkdirSync(drawable, { recursive: true });
fs.writeFileSync(
  path.join(drawable, "ic_stat_myfinance.xml"),
  `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24"><path android:fillColor="#FFFFFFFF" android:pathData="M12,22c1.1,0 2,-0.9 2,-2h-4c0,1.1 0.9,2 2,2zM18,16v-5c0,-3.07 -1.63,-5.64 -4.5,-6.32V4a1.5,1.5 0,0 0,-3 0v0.68C7.63,5.36 6,7.92 6,11v5l-2,2v1h16v-1z"/></vector>`,
  "utf8"
);

// 3. Legacy splash bitmaps from the branded square splash (dark luxury palette)
const splashSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732">
  <defs>
    <linearGradient id="bg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#050a08"/><stop offset=".55" stop-color="#0b1210"/><stop offset="1" stop-color="#16221b"/></linearGradient>
  </defs>
  <rect width="2732" height="2732" fill="url(#bg)"/>
</svg>`;
// Brand mark that matches the app's dark luxury theme: deep green wallet + gold ring.
const splashMarkSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><linearGradient id="w" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#2f5a45"/><stop offset="1" stop-color="#16261f"/></linearGradient><linearGradient id="g" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#c99b4e"/><stop offset=".5" stop-color="#e8c987"/><stop offset="1" stop-color="#d4af6a"/></linearGradient></defs>
  <circle cx="256" cy="256" r="225" fill="none" stroke="url(#g)" stroke-width="8"/>
  <path d="M115 185l115-78q17-12 34 0l110 78" fill="#d4af6a" stroke="#e8c987" stroke-width="7" stroke-linejoin="round"/>
  <rect x="78" y="176" width="356" height="260" rx="42" fill="url(#w)" stroke="#d4af6a" stroke-width="8"/>
  <rect x="354" y="258" width="92" height="76" rx="20" fill="#141d18" stroke="#d4af6a" stroke-width="6"/>
  <circle cx="386" cy="296" r="19" fill="url(#g)" stroke="#e8c987" stroke-width="4"/>
  <text x="246" y="337" text-anchor="middle" fill="#f1ede1" font-family="Arial,sans-serif" font-size="112" font-weight="800" font-style="italic">247</text>
  <path d="M150 370q95 62 190-18" fill="none" stroke="url(#g)" stroke-width="15" stroke-linecap="round"/>
</svg>`;
const splashSizes = {
  "drawable-port-mdpi": [320, 480], "drawable-port-hdpi": [480, 800], "drawable-port-xhdpi": [720, 1280],
  "drawable-port-xxhdpi": [960, 1600], "drawable-port-xxxhdpi": [1280, 1920],
  "drawable-land-mdpi": [480, 320], "drawable-land-hdpi": [800, 480], "drawable-land-xhdpi": [1280, 720],
  "drawable-land-xxhdpi": [1600, 960], "drawable-land-xxxhdpi": [1920, 1280],
};
for (const [folder, [w, h]] of Object.entries(splashSizes)) {
  const dir = path.join(res, folder);
  fs.mkdirSync(dir, { recursive: true });
  // Render the dark-luxury mark in the center over the dark gradient.
  const markBuf = await sharp(Buffer.from(splashMarkSvg), { density: 600 }).resize(Math.round(Math.min(w, h) * 0.38)).png().toBuffer();
  const base = await sharp(Buffer.from(splashSvg)).resize(w, h, { fit: "cover" }).png().toBuffer();
  await sharp(base)
    .composite([{ input: markBuf, gravity: "center" }])
    .png()
    .toFile(path.join(dir, "splash.png"));
}

// 4. Android 12+ splash icon (transparent canvas, dark luxury palette) + branding
const splashDir = path.join(res, "drawable-nodpi");
fs.mkdirSync(splashDir, { recursive: true });
await sharp(Buffer.from(splashMarkSvg), { density: 600 }).resize(432, 432).png().toFile(path.join(splashDir, "myfinance_splash_logo.png"));

const brandingSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="240" viewBox="0 0 1200 240">
  <text x="600" y="112" text-anchor="middle" fill="#f1ede1" font-family="Arial, sans-serif" font-size="92" font-weight="700" letter-spacing="2">MyFinance</text>
  <text x="600" y="190" text-anchor="middle" fill="#a3b0a8" font-family="Arial, sans-serif" font-size="42" letter-spacing="3">VÍ TIÊU DÙNG THÔNG MINH</text>
</svg>`;
await sharp(Buffer.from(brandingSvg)).resize(1200, 240).png().toFile(path.join(splashDir, "myfinance_splash_branding.png"));

const v31 = path.join(res, "values-v31");
fs.mkdirSync(v31, { recursive: true });
fs.writeFileSync(
  path.join(v31, "styles.xml"),
  `<resources>
    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="windowSplashScreenBackground">#0b1210</item>
        <item name="windowSplashScreenAnimatedIcon">@drawable/myfinance_splash_logo</item>
        <item name="windowSplashScreenIconBackgroundColor">#0b1210</item>
        <item name="android:windowSplashScreenBrandingImage">@drawable/myfinance_splash_branding</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>
</resources>`,
  "utf8"
);

// 5. AndroidManifest: permissions, ML Kit barcode model, deep links
const manifestPath = path.join(mainDir, "AndroidManifest.xml");
let m = fs.readFileSync(manifestPath, "utf8");
const marker = '<manifest xmlns:android="http://schemas.android.com/apk/res/android">';
for (const permission of [
  "android.permission.INTERNET",
  "android.permission.CAMERA",
  "android.permission.VIBRATE",
  "android.permission.POST_NOTIFICATIONS",
  "android.permission.SCHEDULE_EXACT_ALARM",
  "android.permission.RECEIVE_BOOT_COMPLETED",
]) {
  if (!m.includes(`android:name="${permission}"`)) {
    m = m.replace(marker, `${marker}\n    <uses-permission android:name="${permission}" />`);
  }
}
const mlkit = '<meta-data android:name="com.google.mlkit.vision.DEPENDENCIES" android:value="barcode_ui" />';
if (!m.includes("com.google.mlkit.vision.DEPENDENCIES")) {
  m = m.replace(/<application\b[^>]*>/, (t) => `${t}\n        ${mlkit}`);
}
for (const host of ["auth", "payment"]) {
  if (!m.includes(`android:host="${host}"`)) {
    m = m.replace(
      /<\/activity>/,
      `    <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="com.vieclamhp247.myfinance" android:host="${host}" />
            </intent-filter>
        </activity>`
    );
  }
}
fs.writeFileSync(manifestPath, m, "utf8");

console.log("Android project prepared.");
