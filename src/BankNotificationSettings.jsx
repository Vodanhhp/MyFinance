import React, { useState } from "react";
import { ArrowLeft, Bell, ShieldCheck, Smartphone, CircleCheck, Clock3, Landmark, ChevronRight, Info } from "lucide-react";

const BANKS = [
  { id: "acb", name: "ACB", mark: "ACB", color: "#1677c8" },
  { id: "vietinbank", name: "VietinBank", mark: "VTB", color: "#087c45" },
  { id: "mbbank", name: "MB Bank", mark: "MB", color: "#183b78" },
];

export default function BankNotificationSettings({ onBack }) {
  const [selected, setSelected] = useState(["acb", "vietinbank", "mbbank"]);
  const [enabled, setEnabled] = useState(false);
  const toggleBank = id => setSelected(current => current.includes(id) ? current.filter(x => x !== id) : [...current, id]);

  return <section className="bank-notify-page">
    <div className="page-title bank-notify-title">
      <button className="icon-btn" type="button" onClick={onBack} aria-label="Quay lại cài đặt"><ArrowLeft size={20}/></button>
      <div><h1>Nhận thông báo ngân hàng</h1><p>Đọc biến động số dư để tạo giao dịch chờ xác nhận.</p></div>
    </div>

    <div className="bank-notify-status">
      <div className="bank-notify-status-icon"><Bell size={22}/></div>
      <div className="bank-notify-status-copy"><b>{enabled ? "Đã bật cấu hình nhận thông báo" : "Chưa bật nhận thông báo"}</b><small>Dịch vụ Android chưa được kết nối trong bản xem trước này.</small></div>
      <span className="bank-notify-pill">Bản xem trước</span>
    </div>

    <div className="section-head"><h2>Ngân hàng được phép nhận</h2></div>
    <div className="bank-notify-list">
      {BANKS.map(bank => <label className="bank-notify-bank" key={bank.id}>
        <span className="bank-notify-mark" style={{ "--bank-color": bank.color }}>{bank.mark}</span>
        <span className="bank-notify-bank-name"><b>{bank.name}</b><small>Chỉ xử lý thông báo từ ứng dụng này</small></span>
        <input type="checkbox" checked={selected.includes(bank.id)} onChange={() => toggleBank(bank.id)} aria-label={"Cho phép " + bank.name}/>
      </label>)}
    </div>

    <div className="section-head"><h2>Quy trình xác nhận</h2></div>
    <div className="bank-notify-flow">
      <div><span className="bank-notify-step">1</span><span><b>Nhận thông báo</b><small>Chỉ từ các ngân hàng bạn đã chọn.</small></span></div>
      <ChevronRight size={17}/>
      <div><span className="bank-notify-step">2</span><span><b>Tạo giao dịch nháp</b><small>Phân tích số tiền, nội dung và thời gian.</small></span></div>
      <ChevronRight size={17}/>
      <div><span className="bank-notify-step">3</span><span><b>Bạn xác nhận</b><small>Chỉ lưu sau khi bạn bấm xác nhận.</small></span></div>
    </div>

    <div className="bank-notify-policy">
      <ShieldCheck size={20}/>
      <div><b>Luôn xác nhận trước khi lưu</b><p>MyFinance không tự ghi giao dịch, không tự điều chỉnh số dư ví. Bạn có thể sửa số tiền, loại Thu/Chi, ví và danh mục trước khi lưu.</p></div>
    </div>

    <div className="section-head"><h2>Giao dịch chờ xác nhận</h2><span className="bank-notify-count">0</span></div>
    <div className="bank-notify-empty"><Clock3 size={25}/><b>Chưa có giao dịch chờ duyệt</b><small>Khi kết nối dịch vụ Android và có thông báo ngân hàng mới, giao dịch nháp sẽ xuất hiện tại đây.</small></div>

    <div className="bank-notify-notice"><Info size={18}/><span>Để nhận thông báo khi ứng dụng chạy nền hoặc màn hình tắt, MyFinance cần dịch vụ Android và quyền “Truy cập thông báo”. Bản web không có quyền đọc thông báo của điện thoại.</span></div>
    <button type="button" className="primary-btn full" disabled title="Chưa tích hợp dịch vụ Android"> <Smartphone size={18}/> Kết nối quyền thông báo Android</button>
    <small className="bank-notify-footnote">Các lựa chọn ngân hàng hiện chỉ dùng để xem giao diện. Chưa có dữ liệu thông báo nào được đọc hoặc gửi lên cloud.</small>
  </section>;
}
