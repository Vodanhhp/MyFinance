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

// App dùng tên miền riêng (CNAME) nên chạy ở gốc "/".
// Nếu deploy vào đường dẫn con như /MyFinance/ thì phải đổi base cho khớp.
export default defineConfig({ base: "/", plugins: [stripRemoteGoogleFonts, react()] });
