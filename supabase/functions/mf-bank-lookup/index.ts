import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const APP_ID = Deno.env.get("CASSO_APP_ID") ?? "";
const APP_SECRET = Deno.env.get("CASSO_APP_SECRET") ?? "";
const API_BASE = "https://openapi.casso.vn";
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
let cachedToken = "";
let tokenExpiresAt = 0;

function headersFor(origin: string | null) {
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

async function getAccessToken(): Promise<string> {
  if (!APP_ID || !APP_SECRET) throw new Error("Thiếu cấu hình CASSO_APP_ID hoặc CASSO_APP_SECRET trên Supabase.");
  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) return cachedToken;
  const response = await fetch(API_BASE + "/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ app_id: APP_ID, app_secret: APP_SECRET }),
    signal: AbortSignal.timeout(12_000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload?.access_token) {
    throw new Error("Không xác thực được với dịch vụ tra cứu tài khoản.");
  }
  cachedToken = String(payload.access_token);
  const expiresIn = Math.max(60, Number(payload.expires_in) || 900);
  tokenExpiresAt = Date.now() + expiresIn * 1000;
  return cachedToken;
}

Deno.serve(async (req: Request) => {
  let stage = "request";
  const origin = req.headers.get("Origin");
  const headers = headersFor(origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
  }
  try {
    if (!(req.headers.get("Authorization") || "").startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Bạn cần đăng nhập MyFinance để tra cứu." }), { status: 401, headers });
    }
    const body = await req.json().catch(() => ({}));
    const bin = String(body?.bin ?? "").trim();
    const accountNumber = String(body?.accountNumber ?? "").trim();
    if (!/^\d{6}$/.test(bin)) {
      return new Response(JSON.stringify({ error: "Mã BIN ngân hàng không hợp lệ." }), { status: 400, headers });
    }
    if (!/^\d{6,19}$/.test(accountNumber)) {
      return new Response(JSON.stringify({ error: "Số tài khoản phải có từ 6 đến 19 chữ số để tra cứu." }), { status: 400, headers });
    }

    stage = "oauth";
    const token = await getAccessToken();
    stage = "account_lookup";
    const response = await fetch(API_BASE + "/paykit/v1/lookup", {
      method: "POST",
      headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ bin: Number(bin), accountNumber }),
      signal: AbortSignal.timeout(15_000),
    });
    const responseText = await response.text();
    let payload: Record<string, unknown> = {};
    try { payload = JSON.parse(responseText); } catch {}
    if (response.status === 401) {
      cachedToken = "";
      tokenExpiresAt = 0;
      throw new Error("Phiên tra cứu hết hạn. Vui lòng thử lại.");
    }
    if (response.status === 429) {
      console.error("MF_BANK_LOOKUP_UPSTREAM", { stage, status: response.status, code: payload?.code ?? null });
      return new Response(JSON.stringify({ error: "Dịch vụ tra cứu đã hết hạn mức hoặc đang giới hạn lượt gọi." }), { status: 429, headers });
    }
    if (!response.ok) {
      const providerMessage = String(payload?.desc ?? payload?.message ?? "");
      console.error("MF_BANK_LOOKUP_UPSTREAM", { stage, status: response.status, code: payload?.code ?? null, message: providerMessage.slice(0, 180) });
      const message = response.status === 403
        ? "Dịch vụ tra cứu chưa cấp quyền tra cứu tài khoản (scope)."
        : providerMessage || "Dịch vụ tra cứu đang tạm thời không khả dụng.";
      return new Response(JSON.stringify({ error: message, providerStatus: response.status }), { status: 503, headers });
    }
    if (payload?.code !== "00" || !payload?.data?.accountName) {
      console.warn("MF_BANK_LOOKUP_NOT_FOUND", { stage, code: payload?.code ?? null, desc: String(payload?.desc ?? "").slice(0, 180) });
      return new Response(JSON.stringify({
        verified: false,
        code: String(payload?.code ?? ""),
        error: String(payload?.desc ?? "Không tra cứu được tên chủ tài khoản."),
      }), { status: 200, headers });
    }
    return new Response(JSON.stringify({
      verified: true,
      accountName: String(payload.data.accountName).trim(),
    }), { status: 200, headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Lỗi kết nối dịch vụ tra cứu.";
    console.error("MF_BANK_LOOKUP_FAILURE", { stage, message });
    return new Response(JSON.stringify({ error: stage === "oauth"
      ? "Không xác thực được với dịch vụ tra cứu. Vui lòng thử lại sau."
      : "Kết nối tới dịch vụ tra cứu bị gián đoạn. Vui lòng thử lại." }), { status: 502, headers });
  }
});
