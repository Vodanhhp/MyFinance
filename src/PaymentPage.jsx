import React, { useState } from "react";
import { Camera, ImagePlus, ScanLine, History, ShieldCheck, Clock3, ArrowRight } from "lucide-react";

export default function PaymentPage() {
  const [showHistory, setShowHistory] = useState(false);
  return <section className="payment-page">
    <div className="page-title">
      <div><span className="eyebrow">THANH TOÁN AN TOÀN</span><h1>Thanh toán</h1><small className="stock-subtitle">Chuyển khoản bằng mã VietQR</small></div>
      <button className="text-btn payment-history-toggle" onClick={() => setShowHistory(v => !v)}><History size={17}/> {showHistory ? "Quét QR" : "Lịch sử"}</button>
    </div>
    {showHistory ? <div className="payment-history-list">
      <div className="section-head"><h2>Lịch sử giao dịch QR</h2><span>0 giao dịch</span></div>
      <div className="payment-empty"><Clock3 size={30}/><b>Chưa có giao dịch QR</b><p>Các khoản chuyển khoản QR được bạn xác nhận sẽ xuất hiện tại đây.</p></div>
    </div> : <>
      <div className="payment-scan-card">
        <div className="payment-scan-icon"><ScanLine size={42}/></div>
        <h2>Thanh toán bằng QR</h2>
        <p>Quét mã VietQR hoặc chọn ảnh mã QR để chuẩn bị thông tin chuyển khoản.</p>
        <button className="primary-btn full payment-disabled-action" disabled><Camera size={18}/> Quét bằng camera <span>Sắp có</span></button>
        <button className="payment-secondary-btn full payment-disabled-action" disabled><ImagePlus size={18}/> Chọn ảnh QR <span>Sắp có</span></button>
      </div>
      <div className="payment-flow-card">
        <b>Quy trình thanh toán</b>
        <div className="payment-flow-step"><span>1</span><div><strong>Quét mã VietQR</strong><small>Đọc ngân hàng, số tài khoản và số tiền.</small></div></div>
        <div className="payment-flow-step"><span>2</span><div><strong>Kiểm tra thông tin</strong><small>Chọn ví và danh mục chi trong MyFinance.</small></div></div>
        <div className="payment-flow-step"><span>3</span><div><strong>Chuyển tiền tại ngân hàng</strong><small>Bạn tự xác thực trong ứng dụng ngân hàng.</small></div></div>
        <div className="payment-flow-step"><span>4</span><div><strong>Xác nhận đã chuyển</strong><small>MyFinance mới ghi nhận khoản chi vào sổ giao dịch.</small></div></div>
      </div>
      <div className="payment-safety-note"><ShieldCheck size={20}/><div><b>Bảo mật là ưu tiên</b><p>MyFinance không giữ tiền, không tự chuyển tiền và không yêu cầu mật khẩu, PIN hay OTP ngân hàng. Chỉ ghi nhận khoản chi sau khi bạn xác nhận.</p></div></div>
    </>}
  </section>;
}
