import React, { useState } from "react";
import { ArrowLeft, Bell, ShieldCheck, Smartphone, Clock3, ChevronRight, Info, Volume2, Play, Check, Music2 } from "lucide-react";

const BANKS = [
  { id: "acb", name: "ACB", mark: "ACB", color: "#1677c8" },
  { id: "vietinbank", name: "VietinBank", mark: "VTB", color: "#087c45" },
  { id: "mbbank", name: "MB Bank", mark: "MB", color: "#183b78" },
];

const SOUND_PRESETS = [
  { id: "received", title: "Tiền đã về", description: "Ba nốt sáng, vui tai khi có tiền vào", icon: "💰" },
  { id: "success", title: "Giao dịch thành công", description: "Âm báo xác nhận ngắn, rõ ràng", icon: "✨" },
  { id: "alert", title: "Thông báo mới", description: "Hai tiếng chuông nhẹ, không gây giật mình", icon: "🔔" },
];

function playPreview(kind) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  const ctx = new AudioContextClass();
  const now = ctx.currentTime;
  const patterns = {
    received: [{ f: 659.25, t: 0, d: .14 }, { f: 783.99, t: .16, d: .14 }, { f: 987.77, t: .32, d: .24 }],
    success: [{ f: 523.25, t: 0, d: .12 }, { f: 659.25, t: .13, d: .12 }, { f: 783.99, t: .26, d: .2 }],
    alert: [{ f: 880, t: 0, d: .11 }, { f: 1174.66, t: .19, d: .16 }],
  };
  (patterns[kind] || patterns.alert).forEach(({ f, t, d }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f, now + t);
    gain.gain.setValueAtTime(.0001, now + t);
    gain.gain.exponentialRampToValueAtTime(.12, now + t + .018);
    gain.gain.exponentialRampToValueAtTime(.0001, now + t + d);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + t);
    osc.stop(now + t + d + .02);
  });
  window.setTimeout(() => ctx.close(), 1200);
}

export default function BankNotificationSettings({ onBack }) {
  const [selected, setSelected] = useState(["acb", "vietinbank", "mbbank"]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [selectedSound, setSelectedSound] = useState("received");
  const [vibrationEnabled, setVibrationEnabled] = useState(true);
  const toggleBank = id => setSelected(current => current.includes(id) ? current.filter(x => x !== id) : [...current, id]);

  return <section className="bank-notify-page">
    <div className="page-title bank-notify-title">
      <button className="icon-btn" type="button" onClick={onBack} aria-label="Quay lại cài đặt"><ArrowLeft size={20}/></button>
      <div><h1>Nhận thông báo ngân hàng</h1><p>Đọc biến động số dư để tạo giao dịch chờ xác nhận.</p></div>
    </div>

    <div className="bank-notify-status">
      <div className="bank-notify-status-icon"><Bell size={22}/></div>
      <div className="bank-notify-status-copy"><b>Chưa bật nhận thông báo</b><small>Dịch vụ Android chưa được kết nối trong bản xem trước này.</small></div>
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

    <div className="section-head"><h2>Âm thanh & rung</h2><Music2 size={18}/></div>
    <div className="bank-sound-panel">
      <label className="bank-sound-toggle">
        <span className="bank-sound-icon"><Volume2 size={20}/></span>
        <span><b>Bật âm thanh thông báo</b><small>Phát âm báo khi có giao dịch ngân hàng mới.</small></span>
        <input type="checkbox" checked={soundEnabled} onChange={e => setSoundEnabled(e.target.checked)}/>
      </label>
      <div className="bank-sound-divider"/>
      <div className="bank-sound-heading">Chọn âm thanh</div>
      {SOUND_PRESETS.map(sound => <div className={"bank-sound-option " + (selectedSound === sound.id ? "active" : "")} key={sound.id}>
        <button type="button" className="bank-sound-choice" onClick={() => setSelectedSound(sound.id)} aria-pressed={selectedSound === sound.id}>
          <span className="bank-sound-emoji">{sound.icon}</span>
          <span className="bank-sound-copy"><b>{sound.title}</b><small>{sound.description}</small></span>
          <span className="bank-sound-radio">{selectedSound === sound.id ? <Check size={14}/> : null}</span>
        </button>
        <button type="button" className="bank-sound-preview" disabled={!soundEnabled} onClick={() => playPreview(sound.id)} aria-label={"Nghe thử " + sound.title}><Play size={15}/> Nghe thử</button>
      </div>)}
      <label className="bank-sound-toggle bank-sound-vibration">
        <span className="bank-sound-icon">〰</span>
        <span><b>Rung khi có thông báo</b><small>Rung nhẹ cùng âm báo trên điện thoại.</small></span>
        <input type="checkbox" checked={vibrationEnabled} onChange={e => setVibrationEnabled(e.target.checked)}/>
      </label>
      <small className="bank-sound-footnote">Đây là âm thanh mẫu được tạo trực tiếp trên thiết bị để bạn nghe thử. Âm báo nền của APK sẽ được tích hợp ở bước Android tiếp theo.</small>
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
