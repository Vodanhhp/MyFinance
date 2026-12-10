import React, { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, ScanLine, History, ShieldCheck, Clock3, X, RefreshCw, CheckCircle2, AlertTriangle, ArrowUpRight } from "lucide-react";

function readTlv(source) {
  const out = {};
  let i = 0;
  while (i + 4 <= source.length) {
    const tag = source.slice(i, i + 2);
    const size = Number(source.slice(i + 2, i + 4));
    if (!Number.isInteger(size) || size < 0 || i + 4 + size > source.length) break;
    out[tag] = source.slice(i + 4, i + 4 + size);
    i += 4 + size;
  }
  return out;
}
function crc16(text) {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
    crc &= 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}
function parseVietQr(raw) {
  const payload = String(raw || "").replace(/[\r\n\t ]/g, "");
  const data = readTlv(payload);
  // VietQR NAPAS may use merchant account templates 26–51;
  // tag 38 is common in bank-issued transfer QR codes.
  const merchantEntries = Object.entries(data)
    .filter(([tag, value]) => Number(tag) >= 26 && Number(tag) <= 51 && value)
    .map(([, value]) => readTlv(value));
  let bankBin = "";
  let account = "";
  for (const merchant of merchantEntries) {
    const candidates = [merchant["01"], merchant["02"], merchant["03"]].filter(Boolean);
    for (const candidate of candidates) {
      const accountInfo = readTlv(candidate);
      const bin = accountInfo["00"] || "";
      const number = accountInfo["01"] || "";
      if (/^\d{6}$/.test(bin) && /^[0-9A-Za-z.-]{4,30}$/.test(number)) {
        bankBin = bin;
        account = number;
        break;
      }
    }
    if (account) break;
  }
  const additional = readTlv(data["62"] || "");
  const crcValue = data["63"] || "";
  const crcMarker = payload.lastIndexOf("6304");
  const crcValid = !!crcValue && crcMarker >= 0 && crc16(payload.slice(0, crcMarker + 4)) === crcValue.toUpperCase();
  const amount = data["54"] || "";
  if (!payload.startsWith("000201") || !account) {
    throw new Error("Không nhận diện được cấu trúc VietQR trong ảnh. Hãy chọn ảnh QR rõ nét, không bị cắt mép; ứng dụng hiện hỗ trợ mã QR chuyển khoản ngân hàng.");
  }
  if (amount && (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0)) {
    throw new Error("Số tiền trong mã QR không hợp lệ.");
  }
  return {
    bankBin, account, name: data["59"] || "", amount,
    note: additional["08"] || "", currency: data["53"] || "704",
    crcValid, raw: payload
  };
}
const money = n => new Intl.NumberFormat("vi-VN").format(Number(n) || 0) + " ₫";

export default function PaymentPage({ wallets = [], categories = [], onConfirmPayment, userId = "user" }) {
  const [showHistory, setShowHistory] = useState(false);
  const [scanning, setScanning] = useState(false);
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
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanRef = useRef(false);
  const fileRef = useRef(null);
  const expenseCategories = categories.filter(x => x.flow_type === "expense");
  const storageKey = "myfinance247.qr-history." + userId;

  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem(storageKey) || "[]"); if (Array.isArray(saved)) setHistory(saved); } catch {}
  }, [storageKey]);
  useEffect(() => { if (!wallet && wallets.length) setWallet(wallets[0]); }, [wallets, wallet]);
  useEffect(() => {
    if (!category && expenseCategories.length) setCategory(expenseCategories[0].canonical_name);
  }, [expenseCategories, category]);
  useEffect(() => {
    if (!scanning || !streamRef.current || !videoRef.current) return;
    const video = videoRef.current;
    video.srcObject = streamRef.current;
    video.play().catch(() => setError("Không phát được hình ảnh camera."));
    if (!("BarcodeDetector" in window)) return;
    const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    scanRef.current = true;
    let frame = 0;
    const scanFrame = async () => {
      if (!scanRef.current || !videoRef.current) return;
      if (video.readyState >= 2) {
        try {
          const codes = await detector.detect(video);
          if (codes.length && codes[0].rawValue) { acceptRaw(codes[0].rawValue); return; }
        } catch {}
      }
      if (scanRef.current) frame = requestAnimationFrame(scanFrame);
    };
    frame = requestAnimationFrame(scanFrame);
    return () => { cancelAnimationFrame(frame); };
  }, [scanning]); 
  useEffect(() => () => {
    scanRef.current = false;
    if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
  }, []);

  function stopCamera() {
    scanRef.current = false;
    if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setScanning(false);
  }
  function acceptRaw(raw) {
    try {
      const parsed = parseVietQr(raw);
      setQr(parsed);
      setAmount(parsed.amount || "");
      setNote(parsed.note || "");
      setError(parsed.crcValid ? "" : "Không xác minh được mã CRC của QR. Hãy kiểm tra kỹ thông tin người nhận trước khi chuyển.");
      stopCamera();
    } catch (e) { setError(e.message || "Không đọc được mã QR."); }
  }
  async function startCamera() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || !("BarcodeDetector" in window)) {
      setError("Trình duyệt này chưa hỗ trợ quét QR trực tiếp. Bạn có thể chọn ảnh mã QR từ thư viện.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      scanRef.current = true;
      setScanning(true);
    } catch (e) {
      stopCamera();
      setError(e.name === "NotAllowedError" ? "Bạn chưa cấp quyền camera. Hãy cho phép camera hoặc chọn ảnh QR." : "Không mở được camera trên thiết bị này.");
    }
  }
  async function readImage(file) {
    if (!file) return;
    setError("");
    try {
      if (!("BarcodeDetector" in window) || !window.createImageBitmap) throw new Error("Trình duyệt chưa hỗ trợ đọc QR từ ảnh. Hãy thử Chrome phiên bản mới.");
      const bitmap = await createImageBitmap(file);
      try {
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        const codes = await detector.detect(bitmap);
        if (!codes.length) throw new Error("Không tìm thấy mã QR trong ảnh đã chọn.");
        acceptRaw(codes[0].rawValue);
      } finally { bitmap.close?.(); }
    } catch (e) { setError(e.message || "Không đọc được ảnh QR."); }
  }
  async function confirmPaid() {
    const numericAmount = Number(String(amount).replace(/,/g, ""));
    if (!qr || !wallet || !category || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Kiểm tra số tiền, ví và danh mục chi trước khi xác nhận.");
      return;
    }
    if (!window.confirm("Bạn xác nhận đã tự chuyển " + money(numericAmount) + " cho " + (qr.name || qr.account) + " qua ứng dụng ngân hàng? MyFinance sẽ ghi khoản này thành chi tiêu.")) return;
    setBusy(true); setError("");
    const record = { id: "qr-" + Date.now(), date: new Date().toISOString(), amount: -numericAmount, wallet, category, note: note.trim() || "Chuyển khoản QR · " + (qr.name || qr.account), recipient: qr.name, account: qr.account, bankBin: qr.bankBin };
    try {
      await onConfirmPayment(record);
      const next = [record, ...history].slice(0, 100);
      setHistory(next);
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
      setQr(null); setAmount(""); setNote("");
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
        <div className="payment-scan-icon"><ScanLine size={42}/></div>
        <h2>Thanh toán bằng QR</h2>
        <p>Quét mã VietQR hoặc chọn ảnh mã QR để đọc thông tin chuyển khoản.</p>
        <button className="primary-btn full" onClick={startCamera}><Camera size={18}/> Quét bằng camera</button>
        <button className="payment-secondary-btn full" onClick={() => fileRef.current?.click()}><ImagePlus size={18}/> Chọn ảnh QR từ thư viện</button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => readImage(e.target.files?.[0])}/>
      </div>}
      {scanning && <div className="payment-camera">
        <div className="payment-camera-heading"><b>Đưa mã QR vào khung quét</b><small>Giữ điện thoại ổn định, đủ ánh sáng</small></div>
        <video ref={videoRef} autoPlay muted playsInline/>
        <div className="payment-scan-frame"/>
        {error && <div className="payment-camera-toast"><AlertTriangle size={19}/><span>{error}</span><button onClick={() => setError("")} aria-label="Đóng thông báo"><X size={17}/></button></div>}
        <button className="payment-secondary-btn full" onClick={stopCamera}><X size={17}/> Đóng camera</button>
      </div>}
      {qr && <div className="payment-confirm-card">
        <div className="payment-card-head"><b>Kiểm tra người nhận</b><button className="icon-btn" onClick={() => setQr(null)}><X/></button></div>
        <div className="payment-recipient"><span>Người nhận</span><strong>{qr.name || "Chưa có tên người nhận"}</strong></div>
        <div className="payment-detail-row"><span>Mã ngân hàng (BIN)</span><b>{qr.bankBin || "—"}</b></div>
        <div className="payment-detail-row"><span>Số tài khoản</span><b>{qr.account}</b></div>
        <div className="payment-detail-row"><span>Trạng thái mã</span><b>{qr.crcValid ? "CRC hợp lệ" : "Chưa xác minh CRC"}</b></div>
        <label>Số tiền (VND)<input type="number" inputMode="numeric" min="1" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Nhập số tiền"/></label>
        <label>Nội dung chuyển khoản<input value={note} onChange={e => setNote(e.target.value)} placeholder="Nội dung chuyển khoản"/></label>
        <label>Ví trừ tiền<select value={wallet} onChange={e => setWallet(e.target.value)}>{wallets.map(x => <option key={x} value={x}>{x}</option>)}</select></label>
        <label>Danh mục chi<select value={category} onChange={e => setCategory(e.target.value)}>{expenseCategories.map(x => <option key={x.id} value={x.canonical_name}>{x.canonical_name}</option>)}</select></label>
        <div className="payment-amount-preview">{amount ? money(amount) : "Chưa nhập số tiền"}</div>
        <button className="primary-btn full" onClick={confirmPaid} disabled={busy || !amount || !wallet || !category}><CheckCircle2 size={18}/>{busy ? "Đang lưu..." : "Tôi đã chuyển tiền"}</button>
        <small className="payment-disclaimer">Chỉ bấm sau khi ngân hàng đã báo chuyển khoản thành công. MyFinance không thể tự xác minh giao dịch tại ngân hàng.</small>
      </div>}
      {error && !scanning && <div className="notice-card payment-error"><AlertTriangle size={19}/><div><b>Thông báo</b><p>{error}</p></div></div>}
      {!qr && <div className="payment-flow-card">
        <b>Quy trình thanh toán</b>
        <div className="payment-flow-step"><span>1</span><div><strong>Quét mã VietQR</strong><small>Đọc ngân hàng, số tài khoản và số tiền.</small></div></div>
        <div className="payment-flow-step"><span>2</span><div><strong>Kiểm tra thông tin</strong><small>Chọn ví và danh mục chi trong MyFinance.</small></div></div>
        <div className="payment-flow-step"><span>3</span><div><strong>Chuyển tiền tại ngân hàng</strong><small>Bạn tự xác thực trong ứng dụng ngân hàng.</small></div></div>
        <div className="payment-flow-step"><span>4</span><div><strong>Xác nhận đã chuyển</strong><small>MyFinance mới ghi nhận khoản chi vào sổ giao dịch.</small></div></div>
      </div>}
      <div className="payment-safety-note"><ShieldCheck size={20}/><div><b>Bảo mật là ưu tiên</b><p>MyFinance không giữ tiền, không tự chuyển tiền và không yêu cầu mật khẩu, PIN hay OTP ngân hàng. Chỉ ghi nhận khoản chi sau khi bạn xác nhận.</p></div></div>
    </>}
  </section>;
}
