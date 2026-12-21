import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Font Be Vietnam Pro is bundled locally via @fontsource/be-vietnam-pro.
// Drop the remote Google Fonts @import so the app never waits on the network for text to render.
const stripRemoteGoogleFonts = {
  name: "strip-remote-google-fonts",
  enforce: "pre",
  transform(code, id) {
    if (!id.endsWith(".css")) return null;
    if (!code.includes("fonts.googleapis.com")) return null;
    return {
      code: code.replace(/@import\s+url\((['"])https:\/\/fonts\.googleapis\.com[^)]*\)\1;?\s*/g, ""),
      map: null,
    };
  },
};

// Web deploy trên GitHub Pages mặc định (đường dẫn con /MyFinance/): đặt base
// bằng biến môi trường VITE_BASE_PATH trong workflow deploy.
// APK và chạy local dùng gốc "/" (mặc định).
export default defineConfig({ base: process.env.VITE_BASE_PATH || "/", plugins: [stripRemoteGoogleFonts, react()] });
