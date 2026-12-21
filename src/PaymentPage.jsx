import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { Camera, ImagePlus, ScanLine, History, Clock3, X, CheckCircle2, AlertTriangle, ArrowUpRight, Flashlight, ChevronLeft } from "lucide-react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { AppLauncher } from "@capacitor/app-launcher";


function PaymentCompactPicker({ label, value, options = [], onChange, valueKey, labelKey, tone = "green" }) {
  const [open, setOpen] = useState(false);
  const selected = options.find(item => String(valueKey ? item?.[valueKey] : item) === String(value ?? ""));
  const selectedLabel = selected ? (labelKey ? selected?.[labelKey] : selected) : "Chọn " + label.toLowerCase();
  return <div className="payment-picker-wrap">
    <span className="payment-picker-label">{label}</span>
    <button type="button" className="payment-picker-trigger" onClick={() => setOpen(true)}>
      <span>{selectedLabel}</span><span className="payment-picker-chevron">⌄</span>
    </button>
    {open && createPortal(<div className="compact-picker-backdrop payment-picker-backdrop" onClick={() => setOpen(false)}>
      <div className="compact-picker-panel payment-picker-panel" role="dialog" aria-label={label} onClick={event => event.stopPropagation()}>
        <div className="compact-picker-heading">{label}</div>
        <div className="compact-picker-options">
          {options.map((item,index) => {
            const itemValue = valueKey ? item?.[valueKey] : item;
            const itemLabel = labelKey ? item?.[labelKey] : item;
            const active = String(itemValue) === String(value ?? "");
            return <button type="button" key={String(itemValue ?? index)} className={"compact-picker-option" + (active ? " selected tone-" + tone : "")}
              onClick={() => { onChange(itemValue); setOpen(false); }}>{itemLabel}</button>;
          })}
          {!options.length && <div className="compact-picker-empty">Chưa có lựa chọn</div>}
        </div>
      </div>
    </div>, document.body)}
  </div>;
}

const parseVndInput = value => Number(String(value ?? "").replace(/[^0-9]/g, "")) || 0;
const formatVndInput = value => String(value ?? "").replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
function VndInput({ value, onChange, ...props }) {
  const [display, setDisplay] = useState(() => formatVndInput(value));
  const inputRef = useRef(null);
  const pendingDigitCaret = useRef(null);
  const lastExternalValue = useRef(value);
  useLayoutEffect(() => {
    if (pendingDigitCaret.current === null || !inputRef.current) return;
    const target = pendingDigitCaret.current;
    pendingDigitCaret.current = null;
    let position = 0, count = 0;
    while (position < display.length && count < target) {
      if (/\d/.test(display[position])) count++;
      position++;
    }
    inputRef.current.setSelectionRange(position, position);
  }, [display]);
  useEffect(() => {
    if (String(value ?? "") === String(lastExternalValue.current ?? "")) return;
    lastExternalValue.current = value;
    const next = formatVndInput(value);
    setDisplay(current => current === next ? current : next);
  }, [value]);
  const handleChange = event => {
    const raw = event.currentTarget.value;
    const caret = event.currentTarget.selectionStart ?? raw.length;
    const digitsBeforeCaret = raw.slice(0, caret).replace(/\D/g, "").length;
    const digits = raw.replace(/\D/g, "");
    pendingDigitCaret.current = digitsBeforeCaret;
    setDisplay(formatVndInput(digits));
    onChange?.(digits);
  };
  return <input {...props} ref={inputRef} type="text" inputMode="numeric" value={display} onChange={handleChange}/>;
}

function readTlv(source) {
  const bytes = source instanceof Uint8Array ? source : new TextEncoder().encode(String(source ?? ""));
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const fields = Object.create(null);
  let offset = 0;
  while (offset < bytes.length) {
    if (offset + 4 > bytes.length) throw new Error("Dữ liệu QR bị thiếu phần độ dài TLV.");
    const tag = String.fromCharCode(bytes[offset], bytes[offset + 1]);
    const lengthText = String.fromCharCode(bytes[offset + 2], bytes[offset + 3]);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lengthText)) throw new Error("Cấu trúc TLV của mã QR không hợp lệ.");
    const length = Number(lengthText);
    offset += 4;
    if (offset + length > bytes.length) throw new Error("Độ dài trường dữ liệu QR không khớp.");
    if (Object.prototype.hasOwnProperty.call(fields, tag)) throw new Error("Mã QR có trường dữ liệu bị lặp.");
    try { fields[tag] = decoder.decode(bytes.slice(offset, offset + length)); }
    catch { throw new Error("Mã QR chứa dữ liệu không đúng chuẩn UTF-8."); }
    offset += length;
  }
  return fields;
}
function crc16(text) {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
    crc &= 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}
function parseVietQr(raw) {
  const payload = String(raw ?? "").replace(/[\r\n]+$/g, "");
  if (!payload || payload.length < 20) throw new Error("Mã QR trống hoặc không đủ dữ liệu.");
  const data = readTlv(payload);
  if (data["00"] !== "01" || !["11", "12"].includes(data["01"])) throw new Error("Đây không phải mã QR thanh toán theo cấu trúc EMVCo.");
  if (data["53"] !== "704" || data["58"] !== "VN") throw new Error("Mã QR không khai báo tiền tệ VND và quốc gia Việt Nam.");

  const crcOffset = payload.length - 8;
  if (crcOffset < 0 || payload.slice(crcOffset, crcOffset + 4) !== "6304") throw new Error("Mã QR thiếu trường CRC ở cuối dữ liệu.");
  const expectedCrc = payload.slice(crcOffset + 4).toUpperCase();
  if (!/^[0-9A-F]{4}$/.test(expectedCrc) || crc16(payload.slice(0, crcOffset + 4)) !== expectedCrc) {
    throw new Error("Mã QR không vượt qua kiểm tra CRC. Không sử dụng mã này để chuyển tiền.");
  }

  let bankBin = "", account = "", serviceCode = "";
  for (const [tag, value] of Object.entries(data)) {
    const id = Number(tag);
    if (id < 26 || id > 51 || !value) continue;
    let merchant;
    try { merchant = readTlv(value); } catch { continue; }
    if (merchant["00"] !== "A000000727" || !merchant["01"]) continue;
    let consumer;
    try { consumer = readTlv(merchant["01"]); } catch { continue; }
    const candidateBin = consumer["00"] || "";
    const candidateAccount = consumer["01"] || "";
    const candidateService = consumer["02"] || "";
    if (/^\d{6}$/.test(candidateBin) && /^[A-Za-z0-9.-]{4,30}$/.test(candidateAccount)) {
      bankBin = candidateBin; account = candidateAccount; serviceCode = candidateService; break;
    }
  }
  if (!bankBin || !account) throw new Error("Không tìm thấy thông tin tài khoản NAPAS VietQR hợp lệ (AID, BIN và số tài khoản).");
  if (serviceCode && !/^QRIBFTT/.test(serviceCode)) throw new Error("Mã QR này không phải luồng chuyển khoản VietQR được MyFinance hỗ trợ.");

  const amount = data["54"] || "";
  if (amount && (!/^\d+(?:\.\d{1,2})?$/.test(amount) || !Number.isFinite(Number(amount)) || Number(amount) <= 0)) {
    throw new Error("Số tiền VND trong mã QR không hợp lệ.");
  }
  const additional = data["62"] ? readTlv(data["62"]) : {};
  return {
    bankBin, account, name: data["59"] || "", amount,
    note: additional["08"] || "", serviceCode,
    currency: data["53"], country: data["58"], crcValid: true, raw: payload
  };
}
const VND_FORMAT = new Intl.NumberFormat("vi-VN");
const money = n => VND_FORMAT.format(Number(n) || 0) + " ₫";
const FALLBACK_BANK_APPS = [{ appId: "icb", appName: "VietinBank iPay", deeplink: "https://dl.vietqr.io/pay?app=icb", autofill: 1 }, { appId: "acb", appName: "ACB ONE", deeplink: "https://dl.vietqr.io/pay?app=acb", autofill: 1 }, { appId: "mb", appName: "MB Bank", deeplink: "https://dl.vietqr.io/pay?app=mb", autofill: 1 }];
// VietQR chỉ chuyển dữ liệu khi url là http(s). Scheme riêng làm nó trả về lệnh mở app rỗng.
// Trang này là cầu nối: ngân hàng mở trang, trang mở lại app qua scheme riêng.
const PAYMENT_RETURN_URL = "https://vodanhhp.github.io/MyFinance/payment-return.html";
// Giới hạn thời gian chờ để nút mở ngân hàng không quay vô hạn khi mạng yếu.
const VIETQR_TIMEOUT_MS = 15000;
const fetchWithTimeout = (url, ms = VIETQR_TIMEOUT_MS) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(url, { headers: { Accept: "application/json" }, signal: controller.signal })
    .catch(error => {
      if (error?.name === "AbortError") throw new Error("VietQR không phản hồi sau " + Math.round(ms / 1000) + " giây. Hãy kiểm tra mạng và thử lại.");
      throw error;
    })
    .finally(() => clearTimeout(timer));
};
const normalizeTransferText = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim();

export default function PaymentPage({ wallets = [], categories = [], onConfirmPayment, userId = "user", supabaseClient }) {
  const [showHistory, setShowHistory] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [qr, setQr] = useState(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [wallet, setWallet] = useState(wallets[0] || "");
  const [category, setCategory] = useState("");
  const [error, setErrorState] = useState("");
  const signalNotice = () => {
    try { if (navigator.vibrate) navigator.vibrate([90, 45, 90]); } catch {}
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine"; osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(); osc.stop(ctx.currentTime + 0.17);
        osc.onended = () => ctx.close().catch(() => {});
      }
    } catch {}
  };
  const setError = message => { setErrorState(message); if (message) signalNotice(); };
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState([]);
  const [bankApp, setBankApp] = useState(() => { try { return localStorage.getItem("myfinance247.qr-bank-app") || "mb"; } catch { return "mb"; } });
  const [bankApps, setBankApps] = useState(() => { try { const saved = JSON.parse(localStorage.getItem("myfinance247.qr-bank-apps") || "null"); return Array.isArray(saved) && saved.length ? saved : FALLBACK_BANK_APPS; } catch { return FALLBACK_BANK_APPS; } });
  const [bankLaunchHint, setBankLaunchHint] = useState("");
  const [openingBank, setOpeningBank] = useState(false);
  const [bankAppOpened, setBankAppOpened] = useState(false);
  const [bankReturnPending, setBankReturnPending] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanRef = useRef(false);
  const fileRef = useRef(null);
  const nativeScannerRef = useRef(false);
  const nativeListenerRef = useRef(null);
  const browserReaderRef = useRef(null);
  const expenseCategories = categories.filter(x => x.flow_type === "expense");
  const storageKey = "myfinance247.qr-history." + userId;

  useEffect(() => {
    let active = true;
    const loadHistory = async () => {
      let local = [];
      try { const saved = JSON.parse(localStorage.getItem(storageKey) || "[]"); if (Array.isArray(saved)) local = saved; } catch {}
      if (!supabaseClient || !userId) { if (active) setHistory(local); return; }
      try {
        const { data, error } = await supabaseClient.from("mf_qr_payment_history")
          .select("id,occurred_at,amount,wallet,category,note,recipient,account,bank_bin")
          .eq("user_id", userId).order("occurred_at", { ascending: false }).limit(100);
        if (error) throw error;
        const remote = (data || []).map(row => ({
          id: row.id, date: row.occurred_at, amount: Number(row.amount), wallet: row.wallet,
          category: row.category, note: row.note, recipient: row.recipient, account: row.account, bankBin: row.bank_bin
        }));
        const remoteIds = new Set(remote.map(item => item.id));
        const pendingLocal = local.filter(item => item?.id && !remoteIds.has(item.id)).slice(0, 100);
        if (pendingLocal.length) {
          const payload = pendingLocal.map(item => ({
            id: item.id, user_id: userId, occurred_at: item.date, amount: Number(item.amount),
            wallet: item.wallet || "", category: item.category || "", note: item.note || "",
            recipient: item.recipient || "", account: item.account || "", bank_bin: item.bankBin || ""
          }));
          const { error: syncError } = await supabaseClient.from("mf_qr_payment_history").upsert(payload, { onConflict: "user_id,id" });
          if (syncError) console.warn("MyFinance QR history migration:", syncError);
        }
        const merged = [...remote, ...pendingLocal].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 100);
        if (active) {
          setHistory(merged);
          try { localStorage.setItem(storageKey, JSON.stringify(merged)); } catch {}
        }
      } catch (error) {
        console.warn("MyFinance QR history cloud load:", error);
        if (active) setHistory(local);
      }
    };
    loadHistory();
    return () => { active = false; };
  }, [storageKey, userId, supabaseClient]);
  useEffect(() => { if (!wallet && wallets.length) setWallet(wallets[0]); }, [wallets, wallet]);
  useEffect(() => { try { localStorage.setItem("myfinance247.qr-bank-app", bankApp); } catch {} }, [bankApp]);
  useEffect(() => {
    let active = true;
    fetchWithTimeout("https://api.vietqr.io/v2/android-app-deeplinks")
      .then(response => { if (!response.ok) throw new Error("Không tải được danh sách ngân hàng"); return response.json(); })
      .then(payload => {
        const apps = Array.isArray(payload?.apps) ? payload.apps.filter(app => app?.appId && app?.appName && app?.deeplink) : [];
        if (!active || !apps.length) return;
        setBankApps(apps);
        try { localStorage.setItem("myfinance247.qr-bank-apps", JSON.stringify(apps)); } catch {}
        setBankApp(current => apps.some(app => app.appId === current) ? current : (apps.some(app => app.appId === "mb") ? "mb" : apps[0].appId));
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let disposed = false;
    const handles = [];
    const add = promise => promise.then(handle => { if (disposed) void handle.remove(); else handles.push(handle); }).catch(() => {});
    add(CapacitorApp.addListener("appUrlOpen", event => {
      if (String(event?.url || "").startsWith("com.vieclamhp247.myfinance://payment")) {
        setBankReturnPending(true);
        setBankAppOpened(true);
      }
    }));
    add(CapacitorApp.addListener("appStateChange", state => {
      if (state?.isActive && bankAppOpened) setBankReturnPending(true);
    }));
    return () => { disposed = true; handles.forEach(handle => void handle.remove()); };
  }, [bankAppOpened]);
  useEffect(() => {
    if (!category && expenseCategories.length) setCategory(expenseCategories[0].canonical_name);
  }, [expenseCategories, category]);
  useEffect(() => {
    if (!scanning || Capacitor.isNativePlatform() || !videoRef.current) return;
    scanRef.current = true;
    const reader = new BrowserMultiFormatReader();
    let controls;
    reader.decodeFromVideoDevice(undefined, videoRef.current, (result, error, activeControls) => {
      if (activeControls) controls = activeControls;
      if (result?.getText?.() && scanRef.current) {
        scanRef.current = false;
        acceptRaw(result.getText());
      }
    }).then(activeControls => {
      controls = activeControls;
      if (!scanRef.current) controls?.stop?.();
    }).catch(error => {
      if (scanRef.current) setError(error?.name === "NotAllowedError" ? "Bạn chưa cấp quyền camera. Hãy cho phép camera hoặc chọn ảnh QR." : "Không mở được camera hoặc trình duyệt không hỗ trợ quét QR.");
    });
    return () => {
      scanRef.current = false;
      controls?.stop?.();
    };
  }, [scanning]);
  useEffect(() => () => {
    scanRef.current = false;
    if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
    nativeListenerRef.current?.remove?.();
    if (nativeScannerRef.current) import("@capacitor-mlkit/barcode-scanning").then(({ BarcodeScanner }) => BarcodeScanner.stopScan()).catch(() => {});
    document.body.classList.remove("barcode-scanner-active");
    document.documentElement.classList.remove("barcode-scanner-active");
  }, []);

  async function stopCamera() {
    scanRef.current = false;
    setTorchOn(false);
    if (nativeScannerRef.current) {
      nativeScannerRef.current = false;
      try { await nativeListenerRef.current?.remove?.(); } catch {}
      nativeListenerRef.current = null;
      try {
        const { BarcodeScanner } = await import("@capacitor-mlkit/barcode-scanning");
        await BarcodeScanner.stopScan();
      } catch {}
      document.body.classList.remove("barcode-scanner-active");
      document.documentElement.classList.remove("barcode-scanner-active");
    }
    if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    try { browserReaderRef.current?.reset?.(); } catch {}
    browserReaderRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setScanning(false);
  }
  async function toggleTorch() {
    if (!scanning) return;
    try {
      if (Capacitor.isNativePlatform()) {
        const { BarcodeScanner } = await import("@capacitor-mlkit/barcode-scanning");
        if (torchOn) await BarcodeScanner.disableTorch();
        else await BarcodeScanner.enableTorch();
      } else {
        const track = videoRef.current?.srcObject?.getVideoTracks?.()[0];
        if (!track) throw new Error("Camera hiện tại không hỗ trợ bật đèn pin.");
        await track.applyConstraints({ advanced: [{ torch: !torchOn }] });
      }
      setTorchOn(value => !value);
    } catch {
      setError("Thiết bị hoặc camera hiện tại không hỗ trợ điều khiển đèn pin.");
    }
  }
  function acceptRaw(raw) {
    try {
      const parsed = parseVietQr(raw);
      setQr(parsed);
      setAmount(formatVndInput(parsed.amount || ""));
      setNote(parsed.note || "");
      setBankAppOpened(false);
      setBankReturnPending(false);
      setError("");
      void stopCamera();
    } catch (e) { setError(e.message || "Không đọc được mã QR."); }
  }
  async function startCamera() {
    setError("");
    if (Capacitor.isNativePlatform()) {
      try {
        const { BarcodeScanner, BarcodeFormat } = await import("@capacitor-mlkit/barcode-scanning");
        const { supported } = await BarcodeScanner.isSupported();
        if (!supported) throw new Error("Thiết bị không hỗ trợ camera quét mã QR.");
        const permission = await BarcodeScanner.requestPermissions();
        if (permission.camera !== "granted") throw new Error("Bạn chưa cấp quyền camera cho MyFinance.");
        scanRef.current = true;
        setScanning(true);
        document.documentElement.classList.add("barcode-scanner-active");
        document.body.classList.add("barcode-scanner-active");
        nativeScannerRef.current = true;
        nativeListenerRef.current = await BarcodeScanner.addListener("barcodesScanned", async event => {
          if (!scanRef.current) return;
          const raw = event.barcodes?.find(item => item.rawValue)?.rawValue;
          if (!raw) return;
          await stopCamera();
          acceptRaw(raw);
        });
        await BarcodeScanner.startScan({ formats: [BarcodeFormat.QrCode] });
      } catch (e) {
        await stopCamera();
        setError(e.message || "Không khởi động được bộ quét QR trên điện thoại.");
      }
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Trình duyệt không hỗ trợ camera. Bạn có thể chọn ảnh mã QR từ thư viện.");
      return;
    }
    scanRef.current = true;
    setScanning(true);
  }
  async function readImage(file) {
    setError("");
    try {
      const { BarcodeScanner, BarcodeFormat } = await import("@capacitor-mlkit/barcode-scanning");
      let result;
      if (Capacitor.isNativePlatform()) {
        const { Camera, CameraResultType, CameraSource } = await import("@capacitor/camera");
        const photo = await Camera.getPhoto({ quality: 100, allowEditing: false, resultType: CameraResultType.Uri, source: CameraSource.Photos });
        if (!photo.path) throw new Error("Không lấy được đường dẫn ảnh từ thư viện.");
        result = await BarcodeScanner.readBarcodesFromImage({ path: photo.path, formats: [BarcodeFormat.QrCode] });
      } else {
        if (!file) return;
        const reader = new BrowserMultiFormatReader();
        const imageUrl = URL.createObjectURL(file);
        try {
          const decoded = await reader.decodeFromImageUrl(imageUrl);
          const raw = decoded?.getText?.();
          if (!raw) throw new Error("Không tìm thấy mã QR trong ảnh đã chọn.");
          acceptRaw(raw);
        } finally {
          URL.revokeObjectURL(imageUrl);
          reader.reset();
        }
        return;
      }
      const raw = result.barcodes?.find(item => item.rawValue)?.rawValue;
      if (!raw) throw new Error("Không tìm thấy mã QR trong ảnh đã chọn.");
      acceptRaw(raw);
    } catch (e) {
      setError(e.message || "Không đọc được ảnh QR. Hãy chọn ảnh rõ nét, đủ bốn góc mã.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  async function openBankApp() {
    const numericAmount = parseVndInput(amount);
    if (!qr || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Hãy nhập số tiền hợp lệ trước khi mở ứng dụng ngân hàng.");
      return;
    }
    setOpeningBank(true);
    setError("");
    try {
      const [banksResponse, appLinksResponse] = await Promise.all([
        fetchWithTimeout("https://api.vietqr.io/v3/banks"),
        fetchWithTimeout("https://api.vietqr.io/v2/android-app-deeplinks")
      ]);
      if (!banksResponse.ok) throw new Error("Chưa lấy được danh sách mã ngân hàng nhận tiền từ VietQR.");
      if (!appLinksResponse.ok) throw new Error("Chưa lấy được liên kết chính thức của ứng dụng ngân hàng.");
      const [banksPayload, appLinksPayload] = await Promise.all([banksResponse.json(), appLinksResponse.json()]);
      const banks = Array.isArray(banksPayload?.data) ? banksPayload.data : [];
      const recipientBank = banks.find(item => String(item?.bin || "") === String(qr.bankBin));
      const recipientBankCode = String(recipientBank?.code || "").trim().toLowerCase();
      if (!recipientBankCode || recipientBank?.transferSupported === false) {
        throw new Error("VietQR chưa xác nhận mã ngân hàng nhận " + qr.bankBin + " hỗ trợ chuyển khoản. Bạn hãy kiểm tra lại QR hoặc chuyển thủ công trong ngân hàng.");
      }
      const liveApps = Array.isArray(appLinksPayload?.apps) ? appLinksPayload.apps : [];
      const supportedApp = liveApps.find(item => String(item?.appId || "").toLowerCase() === String(bankApp).toLowerCase()) || bankApps.find(item => String(item?.appId || "").toLowerCase() === String(bankApp).toLowerCase());
      if (!supportedApp?.deeplink) throw new Error("Không tìm thấy liên kết mở ứng dụng " + bankApp + ". Hãy thử tải lại danh sách ngân hàng.");
      const transferContent = normalizeTransferText(note || "Chuyen khoan").slice(0, 40);
      // VietQR yêu cầu giữ nguyên "@" trong ba và giữ nguyên giá trị url.
      // URLSearchParams mã hóa thành %40 và https%3A%2F%2F, làm ngân hàng chỉ mở app
      // mà không tự điền số tài khoản, số tiền và nội dung. Vì vậy ghép query thủ công.
      const deeplink = new URL(supportedApp.deeplink);
      const queryParts = [];
      for (const [key, value] of deeplink.searchParams.entries()) {
        if (["ba", "am", "tn", "bn", "url"].includes(key)) continue;
        queryParts.push(encodeURIComponent(key) + "=" + encodeURIComponent(value));
      }
      queryParts.push("ba=" + encodeURIComponent(qr.account) + "@" + encodeURIComponent(recipientBankCode));
      queryParts.push("am=" + encodeURIComponent(String(numericAmount)));
      queryParts.push("tn=" + encodeURIComponent(transferContent));
      // Không gửi bn vì tên trong mã QR chưa được xác minh.
      queryParts.push("url=" + PAYMENT_RETURN_URL);
      const paymentUrl = deeplink.origin + deeplink.pathname + "?" + queryParts.join("&");
      const supportsAutofill = Number(supportedApp.autofill) === 1 || supportedApp.autofill === true;
      setBankLaunchHint(supportsAutofill
        ? "VietQR đánh dấu ứng dụng này hỗ trợ tự điền. Vẫn cần kiểm tra người nhận, số tiền và nội dung trong ngân hàng."
        : "Ứng dụng này có thể được mở, nhưng VietQR chưa đánh dấu hỗ trợ tự điền. Có thể bạn cần tự nhập hoặc quét lại QR trong ngân hàng.");
      setBankAppOpened(true);
      setBankReturnPending(false);
      if (Capacitor.isNativePlatform()) {
        // Mở bằng trình duyệt ngoài. Trang VietQR cần chạy JavaScript và cookie
        // để đổi link thành liên kết có số tài khoản, số tiền và nội dung.
        try {
          await AppLauncher.openUrl({ url: paymentUrl });
        } catch {
          window.location.assign(paymentUrl);
        }
      } else {
        const opened = window.open(paymentUrl, "_blank");
        if (!opened) window.location.assign(paymentUrl);
      }
    } catch (e) {
      setBankAppOpened(false);
      setBankReturnPending(false);
      setError(e?.message || "Không mở được ứng dụng ngân hàng. Bạn có thể mở app ngân hàng và quét lại mã QR.");
    } finally {
      setOpeningBank(false);
    }
  }

  async function confirmPaid() {
    const numericAmount = parseVndInput(amount);
    if (!qr || !wallet || !category || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Kiểm tra số tiền, ví và danh mục chi trước khi xác nhận.");
      return;
    }
    if (!window.confirm("Bạn xác nhận đã tự chuyển " + money(numericAmount) + " cho " + (qr.name || qr.account) + " qua ứng dụng ngân hàng? MyFinance sẽ ghi khoản này thành chi tiêu.")) return;
    setBusy(true); setError("");
    const record = { id: globalThis.crypto?.randomUUID?.() || "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); }), date: new Date().toISOString(), amount: -numericAmount, wallet, category, note: note.trim() || "Chuyển khoản QR · " + (qr.name || qr.account), recipient: qr.name, account: qr.account, bankBin: qr.bankBin };
    try {
      await onConfirmPayment(record);
      const next = [record, ...history.filter(item => item.id !== record.id)].slice(0, 100);
      setHistory(next);
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
      let historySyncWarning = "";
      if (supabaseClient && userId) {
        const { error: historyError } = await supabaseClient.from("mf_qr_payment_history").upsert({
          id: record.id, user_id: userId, occurred_at: record.date, amount: record.amount,
          wallet: record.wallet || "", category: record.category || "", note: record.note || "",
          recipient: record.recipient || "", account: record.account || "", bank_bin: record.bankBin || ""
        }, { onConflict: "user_id,id" });
        if (historyError) historySyncWarning = historyError.message || "Lỗi đồng bộ Cloud";
      }
      if (historySyncWarning) setErrorState("Khoản chi đã được ghi nhận, nhưng lịch sử QR chưa đồng bộ Cloud: " + historySyncWarning);
      setQr(null); setAmount(""); setNote(""); setBankAppOpened(false); setBankReturnPending(false);
    } catch (e) { setError("Chưa lưu được giao dịch: " + (e.message || "Lỗi kết nối")); }
    finally { setBusy(false); }
  }

  return <section className="payment-page">
    <div className="page-title">
      <div><span className="eyebrow">THANH TOÁN AN TOÀN</span><h1>Thanh toán</h1><small className="stock-subtitle">Quét mã VietQR chuyển khoản</small></div>
      <button className="text-btn payment-history-toggle" onClick={() => setShowHistory(v => !v)}><History size={17}/> {showHistory ? "Quét QR" : "Lịch sử"}</button>
    </div>
    {showHistory ? <div className="payment-history-list">
      <div className="section-head"><h2>Lịch sử giao dịch QR</h2><span>{history.length} giao dịch</span></div>
      {history.length ? history.map(item => <div className="payment-history-row" key={item.id}><div><b>{item.recipient || item.account || "Chuyển khoản QR"}</b><small>{new Date(item.date).toLocaleString("vi-VN")} · {item.wallet}</small><small>{item.note}</small></div><strong>{money(Math.abs(item.amount))}</strong></div>) : <div className="payment-empty"><Clock3 size={30}/><b>Chưa có giao dịch QR</b><p>Các khoản chuyển khoản QR được bạn xác nhận sẽ xuất hiện tại đây.</p></div>}
    </div> : <>
      {!qr && !scanning && <div className="payment-scan-card">
        <div className="payment-scan-topline"><span className="payment-scan-live-dot"/> MYFINANCE SCAN <span>VIETQR</span></div>
        <div className="payment-scan-visual">
          <div className="payment-scan-icon"><ScanLine size={39}/></div>
          <span className="payment-scan-orbit payment-scan-orbit-one"/>
          <span className="payment-scan-orbit payment-scan-orbit-two"/>
        </div>
        <h2>Quét mã QR thanh toán</h2>
        <p>Đưa camera vào mã VietQR để tự động nhận diện ngân hàng, số tài khoản và nội dung chuyển khoản.</p>
        <button className="primary-btn full payment-scan-primary" onClick={startCamera}><Camera size={19}/> Mở camera quét QR</button>
        <div className="payment-scan-benefits"><span><CheckCircle2 size={14}/> Nhận diện tự động</span><span><CheckCircle2 size={14}/> Bạn xác nhận trước khi lưu</span></div>
      </div>}
      {scanning && <div className={`payment-camera payment-camera-live ${Capacitor.isNativePlatform() ? "barcode-scanner-modal" : ""}`}>
        <div className="payment-camera-toolbar">
          <button type="button" className="payment-camera-back" onClick={stopCamera} aria-label="Đóng camera"><ChevronLeft size={23}/></button>
          <strong>QUÉT MÃ QR</strong>
          <span aria-hidden="true"/>
        </div>
        <div className="payment-camera-hint"><ScanLine size={17}/> Tự động nhận diện mã VietQR</div>
        <div className="payment-camera-stage">
          {!Capacitor.isNativePlatform() && <video ref={videoRef} autoPlay muted playsInline/>}
          <div className="payment-scan-frame"><span className="payment-scan-line"/></div>
        </div>
        {error && <div className="payment-camera-toast"><AlertTriangle size={19}/><span>{error}</span><button onClick={() => setError("")} aria-label="Đóng thông báo"><X size={17}/></button></div>}
        <div className="payment-camera-actions">
          <button type="button" onClick={toggleTorch}><span className={torchOn ? "active" : ""}><Flashlight size={22}/></span><small>{torchOn ? "Tắt đèn pin" : "Bật đèn pin"}</small></button>
          <button type="button" onClick={() => Capacitor.isNativePlatform() ? readImage() : fileRef.current?.click()}><span><ImagePlus size={22}/></span><small>Chọn từ ảnh</small></button>
          <button type="button" onClick={() => { void stopCamera(); setShowHistory(true); }}><span><History size={22}/></span><small>Lịch sử</small></button>
        </div>
        <div className="payment-camera-caption"><b>Quét để chuyển khoản hoặc thanh toán</b><small><CheckCircle2 size={13}/> Quét nhanh <i/> <CheckCircle2 size={13}/> An toàn <i/> <CheckCircle2 size={13}/> Bảo mật</small></div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => readImage(e.target.files?.[0])}/>
      </div>}
      {qr && <div className="payment-confirm-card">
        <div className="payment-card-head"><b>Kiểm tra người nhận</b><button className="icon-btn" onClick={() => setQr(null)}><X/></button></div>
        <div className="payment-recipient"><span>{qr.name ? "Tên ghi trong mã QR (chưa xác minh)" : "Tên người nhận"}</span><strong>{qr.name || "Ngân hàng sẽ hiển thị tên khi mở thanh toán"}</strong></div>
        <small className="payment-disclaimer">MyFinance không cần tra cứu tên. Hãy kiểm tra tên người nhận và số tài khoản do ứng dụng ngân hàng hiển thị trước khi xác nhận chuyển tiền.</small>
        <div className="payment-detail-row"><span>Mã ngân hàng (BIN)</span><b>{qr.bankBin || "—"}</b></div>
        <div className="payment-detail-row"><span>Số tài khoản / định danh</span><b>{qr.account}</b></div>
        {qr.serviceCode && <div className="payment-detail-row"><span>Dịch vụ NAPAS</span><b>{qr.serviceCode}</b></div>}
        <div className="payment-detail-row"><span>Trạng thái mã</span><b>VietQR · CRC hợp lệ</b></div>
        <label>Số tiền (VND)<VndInput pattern="[0-9]*" autoComplete="off" value={amount} onChange={setAmount} placeholder="Nhập số tiền"/></label>
        <label>Nội dung chuyển khoản<input value={note} onChange={e => setNote(e.target.value)} placeholder="Nội dung chuyển khoản"/></label>
        <PaymentCompactPicker label="Ví trừ tiền" value={wallet} options={wallets} onChange={setWallet} tone="green"/>
        <PaymentCompactPicker label="Danh mục chi" value={category} options={expenseCategories} valueKey="canonical_name" labelKey="canonical_name" onChange={setCategory} tone="red"/>
        <div className="payment-amount-preview">{amount ? money(amount) : "Chưa nhập số tiền"}</div>
        <PaymentCompactPicker label="Ứng dụng ngân hàng chuyển tiền" value={bankApp} options={bankApps} valueKey="appId" labelKey="appName" onChange={value => { setBankApp(value); setBankLaunchHint(""); setBankAppOpened(false); setBankReturnPending(false); }} tone="blue"/>
        <small className="payment-disclaimer">Danh sách được đồng bộ từ VietQR ({bankApps.length} ứng dụng). “Tự điền” là khả năng do VietQR công bố; các ứng dụng còn lại vẫn có thể mở nhưng có thể cần nhập thông tin thủ công.</small>
        {bankAppOpened && <div className="payment-bank-return" role="status"><b>{bankReturnPending ? "Bạn đã quay lại MyFinance" : "Đã yêu cầu mở ứng dụng ngân hàng"}</b><span>{bankReturnPending ? "Hãy kiểm tra trạng thái giao dịch trong ngân hàng. Việc quay lại không tự xác nhận đã chuyển tiền." : (bankLaunchHint || "Kiểm tra thông tin người nhận trong ngân hàng trước khi xác nhận.")}</span></div>}
        <button className="primary-btn full payment-open-bank" onClick={openBankApp} disabled={openingBank || !amount}><ArrowUpRight size={18}/>{openingBank ? "Đang mở ngân hàng..." : "Mở " + (bankApps.find(app => app.appId === bankApp)?.appName || "ngân hàng")}</button>
        <button className="primary-btn full" onClick={confirmPaid} disabled={busy || !amount || !wallet || !category}><CheckCircle2 size={18}/>{busy ? "Đang lưu..." : "Tôi đã chuyển tiền — ghi nhận chi"}</button>
        
      </div>}
      {error && !scanning && <div className="notice-card payment-error"><AlertTriangle size={19}/><div><b>Thông báo</b><p>{error}</p></div></div>}
      {!qr && <div className="payment-flow-card">
        <b>Quy trình thanh toán</b>
        <div className="payment-flow-step"><span>1</span><div><strong>Quét mã VietQR</strong><small>Đọc ngân hàng, số tài khoản, số tiền và nội dung; không cần tra cứu tên.</small></div></div>
        <div className="payment-flow-step"><span>2</span><div><strong>Kiểm tra thông tin</strong><small>Chọn ví và danh mục chi trong MyFinance.</small></div></div>
        <div className="payment-flow-step"><span>3</span><div><strong>Mở ứng dụng ngân hàng</strong><small>Chọn trong danh sách ứng dụng được VietQR cập nhật; tự điền chỉ hoạt động ở ngân hàng có hỗ trợ.</small></div></div>
        <div className="payment-flow-step"><span>4</span><div><strong>Quay lại và xác nhận thủ công</strong><small>Kiểm tra ngân hàng báo thành công rồi bấm ghi nhận chi trong MyFinance.</small></div></div>
      </div>}
      
    </>}
  </section>;
}
