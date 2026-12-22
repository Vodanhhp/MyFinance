import React, { useRef, useState } from "react";
import { BiometricAuth } from "@aparajita/capacitor-biometric-auth";
import { Mail, ShieldCheck, LogOut, LoaderCircle, UserRound, Camera, Trash2, AlertTriangle, X } from "lucide-react";
import { supabase, supabaseUrl } from "./lib/supabase";

const pinKey = userId => "myfinance247.pin.v1." + userId;
// Cụm từ xác nhận xóa: bỏ khoảng trắng thừa, không phân biệt chữ hoa chữ thường.
const DELETE_PHRASE = "XOA TAI KHOAN";
const normalizePhrase = value => String(value || "").trim().replace(/\s+/g, " ").toUpperCase();

// Gọi hàm xóa tài khoản bằng fetch trực tiếp để đọc được mã lỗi thật từ máy chủ.
const callDeleteAccount = async (confirmEmail, confirmPhrase) => {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw new Error("Phiên đăng nhập đã hết hạn. Hãy đăng xuất rồi đăng nhập lại.");
  if (!supabaseUrl) throw new Error("Ứng dụng chưa có địa chỉ máy chủ.");
  let response;
  try {
    response = await fetch(supabaseUrl.replace(/\/$/, "") + "/functions/v1/mf-delete-account", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ confirmEmail, confirmPhrase })
    });
  } catch (error) {
    throw new Error("Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.");
  }
  const text = await response.text().catch(() => "");
  let payload = null;
  try { payload = text ? JSON.parse(text) : null; } catch {}
  if (!response.ok) {
    const detail = payload?.error || payload?.message || text.slice(0, 160);
    throw new Error((detail || "Máy chủ từ chối yêu cầu xóa tài khoản.") + " (mã " + response.status + ")");
  }
  if (payload?.error) throw new Error(payload.error);
  return payload;
};
const bioKey = userId => "mf.quicklock.bio.v1." + userId;

// So sánh passcode với bản ghi PBKDF2 đã lưu trên thiết bị.
const verifyPin = async (pin, record) => {
  if (!globalThis.crypto?.subtle || !record?.salt || !record?.hash) {
    throw new Error("Dữ liệu passcode không hợp lệ hoặc thiết bị không hỗ trợ kiểm tra an toàn.");
  }
  const salt = Uint8Array.from(atob(record.salt), char => char.charCodeAt(0));
  const expected = Uint8Array.from(atob(record.hash), char => char.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(pin)), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt,
    iterations: Number(record.iterations) || 150000,
    hash: "SHA-256"
  }, key, expected.length * 8);
  const actual = new Uint8Array(bits);
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let i = 0; i < actual.length; i++) difference |= actual[i] ^ expected[i];
  return difference === 0;
};

export default function AccountSecurity({ user, onSignOut, onProfileUpdated, onAccountDeleted, onClose }) {
  const meta = user?.user_metadata || {};
  const [fullName, setFullName] = useState(meta.full_name || "");
  const [phone, setPhone] = useState(meta.phone_number || "");
  const [avatarUrl, setAvatarUrl] = useState(meta.avatar_url || "");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const avatarInput = useRef(null);
  const [quickPin,setQuickPin] = useState("");
  const [quickPinConfirm,setQuickPinConfirm] = useState("");
  const [quickPinMessage,setQuickPinMessage] = useState("");
  const [quickPinError,setQuickPinError] = useState("");
  const [pinEnabled,setPinEnabled] = useState(()=>{try{return !!localStorage.getItem(pinKey(user.id));}catch{return false;}});
  const [pinView,setPinView] = useState("");
  const [currentPin,setCurrentPin] = useState("");
  const [newPin,setNewPin] = useState("");
  const [newPinConfirm,setNewPinConfirm] = useState("");
  const [pinBusy,setPinBusy] = useState(false);
  const [bioEnabled,setBioEnabled] = useState(()=>{try{return localStorage.getItem("mf.quicklock.bio.v1."+user.id)==="1";}catch{return false;}});
  const [deleteOpen,setDeleteOpen] = useState(false);
  const [deleteEmail,setDeleteEmail] = useState("");
  const [deletePhrase,setDeletePhrase] = useState("");
  const [deleteBusy,setDeleteBusy] = useState(false);
  const [deleteError,setDeleteError] = useState("");

  const chooseAvatar = async file => {
    if (!file) return;
    setProfileError(""); setProfileMessage("");
    if (!file.type.startsWith("image/")) { setProfileError("Hãy chọn tệp hình ảnh."); return; }
    if (file.size > 8 * 1024 * 1024) { setProfileError("Ảnh quá lớn. Hãy chọn ảnh dưới 8 MB."); return; }
    try {
      const source = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Không đọc được ảnh."));
        reader.readAsDataURL(file);
      });
      const image = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Ảnh không hợp lệ."));
        img.src = source;
      });
      const canvas = document.createElement("canvas");
      canvas.width = 96; canvas.height = 96;
      const ctx = canvas.getContext("2d");
      const side = Math.min(image.width, image.height);
      ctx.drawImage(image, (image.width-side)/2, (image.height-side)/2, side, side, 0, 0, 96, 96);
      setAvatarUrl(canvas.toDataURL("image/jpeg", 0.62));
    } catch (e) { setProfileError(e.message || "Không xử lý được ảnh đại diện."); }
  };

  // Ghi passcode mới dưới dạng PBKDF2-SHA256, không lưu chuỗi gốc.
  const storePin = async pin => {
    if(!globalThis.crypto?.subtle) throw new Error("Cần kết nối HTTPS để lưu passcode an toàn.");
    const salt=crypto.getRandomValues(new Uint8Array(16));
    const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(pin),"PBKDF2",false,["deriveBits"]);
    const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:150000,hash:"SHA-256"},key,256);
    const record={salt:btoa(String.fromCharCode(...salt)),hash:btoa(String.fromCharCode(...new Uint8Array(bits))),iterations:150000};
    localStorage.setItem(pinKey(user.id),JSON.stringify(record));
  };

  const resetPinForms = () => { setQuickPin("");setQuickPinConfirm("");setCurrentPin("");setNewPin("");setNewPinConfirm(""); };

  const saveQuickPin = async event => {
    event.preventDefault(); setQuickPinError(""); setQuickPinMessage("");
    if(!/^\d{4,6}$/.test(quickPin)){setQuickPinError("Passcode phải gồm 4–6 chữ số.");return;}
    if(quickPin!==quickPinConfirm){setQuickPinError("Hai lần nhập passcode không khớp.");return;}
    try {
      await storePin(quickPin);
      resetPinForms(); setPinEnabled(true);
      setQuickPinMessage("Đã bật mở khóa bằng passcode trên thiết bị này.");
    } catch(e){setQuickPinError(e.message||"Không lưu được passcode.");}
  };

  const changePasscode = async event => {
    event.preventDefault(); setQuickPinError(""); setQuickPinMessage("");
    if(!/^\d{4,6}$/.test(newPin)){setQuickPinError("Passcode mới phải gồm 4–6 chữ số.");return;}
    if(newPin!==newPinConfirm){setQuickPinError("Hai lần nhập passcode mới không khớp.");return;}
    setPinBusy(true);
    try {
      const raw = localStorage.getItem(pinKey(user.id));
      if(!raw) throw new Error("Thiết bị này chưa có passcode.");
      if(!(await verifyPin(currentPin, JSON.parse(raw)))) throw new Error("Passcode hiện tại chưa đúng.");
      await storePin(newPin);
      resetPinForms(); setPinView("");
      setQuickPinMessage("Đã đổi passcode.");
    } catch(e){setQuickPinError(e.message||"Không đổi được passcode.");}
    finally{setPinBusy(false);}
  };

  const removePasscode = async event => {
    event.preventDefault(); setQuickPinError(""); setQuickPinMessage("");
    setPinBusy(true);
    try {
      const raw = localStorage.getItem(pinKey(user.id));
      if(!raw) throw new Error("Thiết bị này chưa có passcode.");
      if(!(await verifyPin(currentPin, JSON.parse(raw)))) throw new Error("Passcode hiện tại chưa đúng.");
      localStorage.removeItem(pinKey(user.id));
      // Vân tay cần passcode làm phương án dự phòng, nên tắt luôn.
      localStorage.removeItem(bioKey(user.id));
      setBioEnabled(false); setPinEnabled(false); setPinView("");
      resetPinForms();
      setQuickPinMessage("Đã tắt passcode. Ứng dụng không khóa khi mở trên thiết bị này nữa.");
    } catch(e){setQuickPinError(e.message||"Không tắt được passcode.");}
    finally{setPinBusy(false);}
  };

  const enableBiometric = async () => {
    setQuickPinError("");setQuickPinMessage("");
    try {
      if (!localStorage.getItem("myfinance247.pin.v1."+user.id)) {
        throw new Error("Hãy tạo và lưu passcode 4–6 số trước khi bật sinh trắc học. Passcode là phương án dự phòng khi vân tay không nhận diện được.");
      }
      const info=await BiometricAuth.checkBiometry();
      if(!info.isAvailable) throw new Error(info.reason||"Chưa đăng ký vân tay trong cài đặt Android.");
      await BiometricAuth.authenticate({reason:"Bật mở khóa MyFinance",allowDeviceCredential:true,androidTitle:"Bật vân tay MyFinance",androidSubtitle:"Xác nhận danh tính",cancelTitle:"Hủy",iosFallbackTitle:"Dùng mã thiết bị"});
      localStorage.setItem("mf.quicklock.bio.v1."+user.id,"1");setBioEnabled(true);setQuickPinMessage("Đã bật mở khóa sinh trắc học.");
    } catch(e){setQuickPinError(e.message||"Không bật được vân tay.");}
  };
  const disableBiometric=()=>{localStorage.removeItem("mf.quicklock.bio.v1."+user.id);setBioEnabled(false);setQuickPinMessage("Đã tắt mở khóa sinh trắc học.");};

  const saveProfile = async event => {
    event.preventDefault(); setProfileBusy(true); setProfileError(""); setProfileMessage("");
    try {
      const name = fullName.trim();
      if (!name) throw new Error("Hãy nhập họ tên.");
      const { data: updateData, error: updateError } = await supabase.auth.updateUser({ data: {
        ...meta, full_name: name, phone_number: phone.trim(), avatar_url: avatarUrl
      }});
      if (updateError) throw updateError;
      if (updateData?.user) onProfileUpdated?.(updateData.user);
      setProfileMessage("Đã lưu hồ sơ cá nhân.");
    } catch (e) { setProfileError(e.message || "Không lưu được hồ sơ."); }
    finally { setProfileBusy(false); }
  };

  return <div className="account-security">
    <div className="account-panel-title"><div><span className="eyebrow">HỒ SƠ CÁ NHÂN</span><h2><UserRound size={19}/> Tài khoản và bảo mật</h2></div>{onClose&&<button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng"><X/></button>}</div>
    <form className="profile-card" onSubmit={saveProfile}>
      <div className="profile-card-heading"><b>Hồ sơ cá nhân</b></div>
      <div className="profile-avatar-row">
        <button type="button" className="profile-avatar-edit" onClick={() => avatarInput.current?.click()} aria-label="Thay ảnh đại diện">
          {avatarUrl&&<img src={avatarUrl} alt="Ảnh đại diện" onError={e=>{e.currentTarget.style.display="none";if(e.currentTarget.nextElementSibling)e.currentTarget.nextElementSibling.style.display="grid";}}/>}<span style={{display:avatarUrl?"none":"grid"}}>{(fullName || user.email || "M").trim().charAt(0).toUpperCase()}</span>
          <i><Camera size={15}/></i>
        </button>
        <div><b>Ảnh đại diện</b><input ref={avatarInput} type="file" accept="image/*" hidden onChange={e => chooseAvatar(e.target.files?.[0])}/></div>
      </div>
      <label>Họ và tên<input value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Nhập họ và tên" autoComplete="name" required/></label>
      <label>Số điện thoại<input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Nhập số điện thoại" inputMode="tel" autoComplete="tel"/></label>
      <button className="primary-btn full" disabled={profileBusy}>{profileBusy?<LoaderCircle className="spin"/>:"Lưu hồ sơ"}</button>
      {profileError&&<div className="auth-message">{profileError}</div>}
      {profileMessage&&<div className="auth-message">{profileMessage}</div>}
    </form>
    <div className="profile-security-heading"><ShieldCheck size={18}/><b>Mở khóa nhanh</b></div>
    <div className="category-editor">
      {!pinEnabled&&<form onSubmit={saveQuickPin}>
        <label>Passcode 4–6 chữ số<input type="password" inputMode="numeric" maxLength={6} autoComplete="new-password" value={quickPin} onChange={e=>setQuickPin(e.target.value.replace(/\D/g,""))} placeholder="Tạo mã mở khóa"/></label>
        <label>Nhập lại passcode<input type="password" inputMode="numeric" maxLength={6} autoComplete="new-password" value={quickPinConfirm} onChange={e=>setQuickPinConfirm(e.target.value.replace(/\D/g,""))} placeholder="Nhập lại mã"/></label>
        <button className="primary-btn full">Lưu passcode</button>
      </form>}
      {pinEnabled&&!pinView&&<>
        <button type="button" className="setting-row" onClick={()=>{setPinView("change");setQuickPinError("");setQuickPinMessage("");resetPinForms();}}><ShieldCheck/><span><b>Đổi passcode</b><small>Cần nhập passcode hiện tại</small></span></button>
        <button type="button" className="setting-row" onClick={()=>{setPinView("remove");setQuickPinError("");setQuickPinMessage("");resetPinForms();}}><Trash2/><span><b>Tắt passcode</b><small>Gỡ khóa mở ứng dụng và tắt luôn vân tay</small></span></button>
      </>}
      {pinEnabled&&pinView==="change"&&<form onSubmit={changePasscode}>
        <label>Passcode hiện tại<input type="password" inputMode="numeric" maxLength={6} autoComplete="off" value={currentPin} onChange={e=>setCurrentPin(e.target.value.replace(/\D/g,""))} placeholder="Nhập passcode hiện tại" required/></label>
        <label>Passcode mới<input type="password" inputMode="numeric" maxLength={6} autoComplete="new-password" value={newPin} onChange={e=>setNewPin(e.target.value.replace(/\D/g,""))} placeholder="4–6 chữ số" required/></label>
        <label>Nhập lại passcode mới<input type="password" inputMode="numeric" maxLength={6} autoComplete="new-password" value={newPinConfirm} onChange={e=>setNewPinConfirm(e.target.value.replace(/\D/g,""))} placeholder="Nhập lại mã mới" required/></label>
        <button className="primary-btn full" disabled={pinBusy}>{pinBusy?<LoaderCircle className="spin"/>:"Đổi passcode"}</button>
        <button type="button" className="text-btn" onClick={()=>{setPinView("");resetPinForms();setQuickPinError("");}}>Hủy</button>
      </form>}
      {pinEnabled&&pinView==="remove"&&<form onSubmit={removePasscode}>
        <div className="notice-card"><AlertTriangle size={20}/><div><b>Tắt khóa mở ứng dụng</b><p>Nhập passcode hiện tại để xác nhận. Sau đó ứng dụng sẽ không hỏi passcode hay vân tay khi mở trên thiết bị này.</p></div></div>
        <label>Passcode hiện tại<input type="password" inputMode="numeric" maxLength={6} autoComplete="off" value={currentPin} onChange={e=>setCurrentPin(e.target.value.replace(/\D/g,""))} placeholder="Nhập passcode hiện tại" required/></label>
        <button type="submit" className="danger-row" disabled={pinBusy||currentPin.length<4}><Trash2/><span><b>{pinBusy?"Đang kiểm tra...":"Tắt passcode"}</b></span></button>
        <button type="button" className="text-btn" onClick={()=>{setPinView("");resetPinForms();setQuickPinError("");}}>Hủy, giữ passcode</button>
      </form>}
    {bioEnabled?<button type="button" className="setting-row" onClick={disableBiometric}><ShieldCheck/><span><b>Tắt mở khóa vân tay</b></span></button>:<button type="button" className="setting-row" onClick={enableBiometric}><ShieldCheck/><span><b>Bật mở khóa bằng vân tay</b></span></button>}
    {quickPinError&&<div className="auth-message">{quickPinError}</div>}{quickPinMessage&&<div className="auth-message">{quickPinMessage}</div>}</div>
    <div className="profile-security-heading"><ShieldCheck size={18}/><b>Bảo mật tài khoản</b></div>
    <div className="notice-card"><Mail size={20}/><div><b>{user.email}</b></div></div>
    <div className="notice-card"><ShieldCheck size={20}/><div><b>Đăng nhập bằng Google</b><p>Tài khoản MyFinance được xác thực qua Google. Hãy quản lý mật khẩu và bảo mật trực tiếp trong tài khoản Google của bạn.</p></div></div>
    <button className="danger-row" onClick={onSignOut}><LogOut/><span><b>Đăng xuất</b></span></button>
    <button type="button" className="danger-row" onClick={()=>{setDeleteOpen(v=>!v);setDeleteEmail("");setDeletePhrase("");setDeleteError("");}}><Trash2/><span><b>Xóa tài khoản MyFinance</b><small>Xóa vĩnh viễn tài khoản và dữ liệu tài chính</small></span></button>
    {deleteOpen&&<div className="category-editor account-delete-box">
      <div className="notice-card"><AlertTriangle size={20}/><div><b>Cảnh báo: không thể hoàn tác</b><p>Tài khoản đăng nhập và toàn bộ ví, giao dịch, lịch nhắc, danh mục và lịch sử nhập dữ liệu của tài khoản này sẽ bị xóa vĩnh viễn. Không ảnh hưởng dữ liệu của tài khoản khác.</p></div></div>
      <form onSubmit={async event=>{
        event.preventDefault();setDeleteBusy(true);setDeleteError("");
        try{
          const phrase=normalizePhrase(deletePhrase);
          if(phrase!==DELETE_PHRASE)throw new Error("Hãy nhập chính xác cụm từ "+DELETE_PHRASE+".");
          if(!deleteEmail.trim()||deleteEmail.trim().toLowerCase()!==String(user.email||"").toLowerCase())throw new Error("Email xác nhận chưa khớp với tài khoản đang đăng nhập.");
          await callDeleteAccount(deleteEmail.trim(),phrase);
          try{await onAccountDeleted?.();}catch(error){console.warn("MyFinance delete cleanup:",error);}
        }catch(e){setDeleteError(e.message||"Không xóa được tài khoản. Vui lòng thử lại.");}
        finally{setDeleteBusy(false);}
      }}>
        <p className="auth-intro">Tài khoản MyFinance đăng nhập bằng Google nên không cần mật khẩu để xóa. Để tránh xóa nhầm, hãy nhập đúng email đang đăng nhập và cụm từ xác nhận bên dưới.</p>
        <label>Email tài khoản<input type="email" value={deleteEmail} onChange={e=>setDeleteEmail(e.target.value)} autoComplete="email" placeholder={user.email||""} required/></label>
        <label>Nhập chính xác cụm từ xác nhận<input value={deletePhrase} onChange={e=>setDeletePhrase(e.target.value)} autoCapitalize="characters" placeholder="XOA TAI KHOAN" required/></label>
        {deleteError&&<div className="auth-message">{deleteError}</div>}
        <button type="submit" className="danger-row" disabled={deleteBusy||normalizePhrase(deletePhrase)!==DELETE_PHRASE||!deleteEmail.trim()}><Trash2/><span><b>{deleteBusy?"Đang xác thực và xóa...":"Xác nhận xóa vĩnh viễn"}</b></span></button>
        {!deleteBusy&&(normalizePhrase(deletePhrase)!==DELETE_PHRASE||!deleteEmail.trim())&&<p className="muted">Nhập đúng email đang đăng nhập và cụm từ XOA TAI KHOAN để bật nút xóa. Chữ hoa hay thường đều được.</p>}
      </form>
      <button type="button" className="text-btn" onClick={()=>{setDeleteOpen(false);setDeleteEmail("");setDeletePhrase("");}}>Hủy, giữ tài khoản</button>
    </div>}
  </div>;
}
