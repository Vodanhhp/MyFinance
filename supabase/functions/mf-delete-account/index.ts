import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
function readKeySet(name: string): Record<string, string> {
  try {
    const parsed = JSON.parse(Deno.env.get(name) ?? "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
const publishableKey = readKeySet("SUPABASE_PUBLISHABLE_KEYS").default
  || Deno.env.get("SUPABASE_ANON_KEY")
  || "";
const secretKey = readKeySet("SUPABASE_SECRET_KEYS").default
  || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  || "";

const ALLOWED_ORIGINS = new Set([
  "https://vodanhhp.github.io/MyFinance",
  "https://vodanhhp.github.io",
  "http://localhost:5173",
  "http://localhost",
  "https://localhost",
  "capacitor://localhost",
  "ionic://localhost",
  "https://app.myfinance247.local",
]);

function responseHeaders(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.has(origin)
      ? origin
      : "https://vodanhhp.github.io/MyFinance",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };
}

function json(body: Record<string, unknown>, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers });
}

Deno.serve(async (req: Request) => {
  const headers = responseHeaders(req.headers.get("Origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, headers);
  if (!SUPABASE_URL || !publishableKey || !secretKey) {
    console.error("MF_DELETE_ACCOUNT_CONFIG_MISSING");
    return json({ error: "Máy chủ chưa cấu hình chức năng xóa tài khoản." }, 500, headers);
  }

  try {
    const authorization = req.headers.get("Authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return json({ error: "Phiên đăng nhập không hợp lệ. Hãy đăng nhập lại." }, 401, headers);

    const body = await req.json().catch(() => ({}));
    const confirmEmail = typeof body?.confirmEmail === "string" ? body.confirmEmail.trim().toLowerCase() : "";
    const confirmPhrase = typeof body?.confirmPhrase === "string" ? body.confirmPhrase.trim() : "";
    if (confirmPhrase !== "XOA TAI KHOAN") {
      return json({ error: "Cụm từ xác nhận chưa đúng." }, 400, headers);
    }

    const userClient = createClient(SUPABASE_URL, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data: userResult, error: userError } = await userClient.auth.getUser(token);
    const user = userResult?.user;
    if (userError || !user?.id || !user.email) {
      return json({ error: "Không xác minh được tài khoản đang đăng nhập. Hãy đăng nhập lại." }, 401, headers);
    }

    // Tài khoản MyFinance đăng nhập bằng Google nên không có mật khẩu MyFinance.
    // Xác thực bằng email đang đăng nhập và cụm từ xác nhận đã gửi ở trên.
    if (confirmEmail !== user.email.trim().toLowerCase()) {
      return json({ error: "Email xác nhận chưa khớp với tài khoản đang đăng nhập." }, 400, headers);
    }

    const adminClient = createClient(SUPABASE_URL, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);
    if (deleteError) {
      console.error("MF_DELETE_ACCOUNT_FAILED", { userId: user.id, message: deleteError.message });
      return json({ error: "Chưa thể xóa tài khoản. Dữ liệu chưa bị xóa; vui lòng liên hệ hỗ trợ." }, 500, headers);
    }

    return json({ success: true, message: "Tài khoản MyFinance đã được xóa." }, 200, headers);
  } catch (error) {
    console.error("MF_DELETE_ACCOUNT_UNEXPECTED", error instanceof Error ? error.message : "unknown");
    return json({ error: "Có lỗi khi xử lý yêu cầu xóa tài khoản. Dữ liệu chưa được xác nhận đã xóa." }, 500, headers);
  }
});
