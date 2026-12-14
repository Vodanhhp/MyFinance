import React, { useRef, useState } from "react";
import { BiometricAuth } from "@aparajita/capacitor-biometric-auth";
import { Mail, LockKeyhole, ShieldCheck, LogOut, LoaderCircle, KeyRound, RefreshCw, UserRound, Camera, Phone, Pencil, Trash2, AlertTriangle } from "lucide-react";
import { supabase } from "./lib/supabase";

const MYFINANCE_AUTH_REDIRECT = "com.vieclamhp247.myfinance://auth/callback";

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
  const [bioEnabled,setBioEnabled] = useState(()=>{try{return localStorage.getItem("mf.quicklock.bio.v1."+user.id)==="1";}catch{return false;}});
  const [mode, setMode] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleteOpen,setDeleteOpen] = useState(false);
  const [deletePassword,setDeletePassword] = useState("");
  const [deletePhrase,setDeletePhrase] = useState("");
  const [deleteBusy,setDeleteBusy] = useState(false);
  const [deleteError,setDeleteError] = useState("");
  const recoveryMode = typeof window !== "undefined" && window.location.hash.includes("type=recovery");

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

  const saveQuickPin = async event => {
    event.preventDefault(); setQuickPinError(""); setQuickPinMessage("");
    if(!/^\d{4,6}$/.test(quickPin)){setQuickPinError("Passcode phải gồm 4–6 chữ số.");return;}
    if(quickPin!==quickPinConfirm){setQuickPinError("Hai lần nhập passcode không khớp.");return;}
    try {
      if(!globalThis.crypto?.subtle) throw new Error("Cần kết nối HTTPS để lưu passcode an toàn.");
      const salt=crypto.getRandomValues(new Uint8Array(16));
      const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(quickPin),"PBKDF2",false,["deriveBits"]);
      const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:150000,hash:"SHA-256"},key,256);
      const record={salt:btoa(String.fromCharCode(...salt)),hash:btoa(String.fromCharCode(...new Uint8Array(bits))),iterations:150000};
      localStorage.setItem("myfinance247.pin.v1."+user.id,JSON.stringify(record));
      setQuickPin("");setQuickPinConfirm("");setQuickPinMessage("Đã bật mở khóa bằng passcode trên thiết bị này.");
    } catch(e){setQuickPinError(e.message||"Không lưu được passcode.");}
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

  const reset = () => {
    setMode(""); setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
    setNewEmail(""); setMessage(""); setError("");
  };
  const reauthenticate = async () => {
    const { error: authError } = await supabase.auth.signInWithPassword({ email: user.email, password: currentPassword });
    if (authError) throw new Error("Mật khẩu hiện tại không chính xác.");
  };
  const changePassword = async event => {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      if (newPassword.length < 8) throw new Error("Mật khẩu mới cần ít nhất 8 ký tự.");
      if (newPassword !== confirmPassword) throw new Error("Mật khẩu xác nhận không khớp.");
      if (!recoveryMode) await reauthenticate();
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      reset(); setMessage("Đã cập nhật mật khẩu.");
      if (recoveryMode) window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
    } catch (e) { setError(e.message || "Không thể cập nhật mật khẩu."); }
    finally { setBusy(false); }
  };
  const changeEmail = async event => {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      if (!newEmail.trim() || newEmail.trim() === user.email) throw new Error("Hãy nhập địa chỉ email mới khác email hiện tại.");
      await reauthenticate();
      const { error: updateError } = await supabase.auth.updateUser({ email: newEmail.trim() }, { emailRedirectTo: MYFINANCE_AUTH_REDIRECT });
      if (updateError) throw updateError;
      setMessage("Đã gửi yêu cầu đổi email. Email chỉ thay đổi sau khi xác nhận.");
      setNewEmail(""); setCurrentPassword(""); setMode("");
    } catch (e) { setError(e.message || "Không thể gửi yêu cầu đổi email."); }
    finally { setBusy(false); }
  };
  const sendRecovery = async () => {
    setBusy(true); setError(""); setMessage("");
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(user.email, { redirectTo: MYFINANCE_AUTH_REDIRECT });
      if (resetError) throw resetError;
      setMessage("Đã gửi email khôi phục mật khẩu.");
    } catch (e) { setError(e.message || "Không gửi được email khôi phục."); }
    finally { setBusy(false); }
  };

  return <div className="account-security">
    <div className="account-panel-title"><div><span className="eyebrow">HỒ SƠ CÁ NHÂN</span><h2><UserRound size={19}/> Tài khoản và bảo mật</h2></div>{onClose&&<button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng"><span>×</span></button>}</div>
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
    <div className="category-editor"><form onSubmit={saveQuickPin}>
      <label>Passcode 4–6 chữ số<input type="password" inputMode="numeric" maxLength={6} autoComplete="new-password" value={quickPin} onChange={e=>setQuickPin(e.target.value.replace(/\D/g,""))} placeholder="Tạo mã mở khóa"/></label>
      <label>Nhập lại passcode<input type="password" inputMode="numeric" maxLength={6} autoComplete="new-password" value={quickPinConfirm} onChange={e=>setQuickPinConfirm(e.target.value.replace(/\D/g,""))} placeholder="Nhập lại mã"/></label>
      <button className="primary-btn full">Lưu passcode</button>
    </form>
    {bioEnabled?<button type="button" className="setting-row" onClick={disableBiometric}><ShieldCheck/><span><b>Tắt mở khóa vân tay</b></span></button>:<button type="button" className="setting-row" onClick={enableBiometric}><ShieldCheck/><span><b>Bật mở khóa bằng vân tay</b></span></button>}
    {quickPinError&&<div className="auth-message">{quickPinError}</div>}{quickPinMessage&&<div className="auth-message">{quickPinMessage}</div>}</div>
    <div className="profile-security-heading"><ShieldCheck size={18}/><b>Bảo mật tài khoản</b></div>
    <div className="notice-card"><Mail size={20}/><div><b>{user.email}</b></div></div>
    {recoveryMode && <div className="category-editor">
      <h3>Đặt mật khẩu mới</h3>
      <form onSubmit={changePassword}>
        <label>Mật khẩu mới<input type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="Tối thiểu 8 ký tự"/></label>
        <label>Nhập lại mật khẩu<input type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Nhập lại mật khẩu mới"/></label>
        <button className="primary-btn full" disabled={busy}>{busy?<LoaderCircle className="spin"/>:"Lưu mật khẩu mới"}</button>
      </form>
    </div>}
    {!recoveryMode && <>
      <button className="setting-row" onClick={()=>{reset();setMode("password");}}><KeyRound/><span><b>Đổi mật khẩu</b></span></button>
      <button className="setting-row" onClick={()=>{reset();setMode("email");}}><Mail/><span><b>Đổi email đăng nhập</b></span></button>
      <button className="setting-row" onClick={sendRecovery} disabled={busy}><RefreshCw/><span><b>Khôi phục mật khẩu qua email</b></span></button>
    </>}
    {mode==="password" && <div className="category-editor"><h3>Đổi mật khẩu</h3><form onSubmit={changePassword}>
      <label>Mật khẩu hiện tại<input type="password" autoComplete="current-password" required value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)}/></label>
      <label>Mật khẩu mới<input type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="Tối thiểu 8 ký tự"/></label>
      <label>Nhập lại mật khẩu mới<input type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></label>
      <div className="category-actions"><button className="primary-btn" disabled={busy}>{busy?<LoaderCircle className="spin"/>:"Cập nhật mật khẩu"}</button><button type="button" className="text-btn" onClick={reset}>Hủy</button></div>
    </form></div>}
    {mode==="email" && <div className="category-editor"><h3>Đổi email đăng nhập</h3><form onSubmit={changeEmail}>
      <label>Email mới<input type="email" autoComplete="email" required value={newEmail} onChange={e=>setNewEmail(e.target.value)} placeholder="email-moi@example.com"/></label>
      <label>Mật khẩu hiện tại<input type="password" autoComplete="current-password" required value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)}/></label>
      <div className="category-actions"><button className="primary-btn" disabled={busy}>{busy?<LoaderCircle className="spin"/>:"Gửi yêu cầu đổi email"}</button><button type="button" className="text-btn" onClick={reset}>Hủy</button></div>
    </form></div>}
    {error&&<div className="auth-message">{error}</div>}
    {message&&<div className="auth-message">{message}</div>}
    <button className="danger-row" onClick={onSignOut}><LogOut/><span><b>Đăng xuất</b></span></button>
    <button type="button" className="danger-row" onClick={()=>{setDeleteOpen(v=>!v);setDeletePassword("");setDeletePhrase("");setDeleteError("");}}><Trash2/><span><b>Xóa tài khoản MyFinance</b><small>Xóa vĩnh viễn tài khoản và dữ liệu tài chính</small></span></button>
    {deleteOpen&&<div className="category-editor account-delete-box">
      <div className="notice-card"><AlertTriangle size={20}/><div><b>Cảnh báo: không thể hoàn tác</b><p>Tài khoản đăng nhập và toàn bộ ví, giao dịch, lịch nhắc, danh mục và lịch sử nhập dữ liệu của tài khoản này sẽ bị xóa vĩnh viễn. Không ảnh hưởng dữ liệu của tài khoản khác.</p></div></div>
      <form onSubmit={async event=>{
        event.preventDefault();setDeleteBusy(true);setDeleteError("");
        try{
          if(!deletePassword)throw new Error("Nhập mật khẩu hiện tại để xác thực.");
          if(deletePhrase!=="XOA TAI KHOAN")throw new Error("Hãy nhập chính xác cụm từ XOA TAI KHOAN.");
          const {data:result,error:invokeError}=await supabase.functions.invoke("mf-delete-account",{body:{password:deletePassword}});
          if(invokeError)throw invokeError;
          if(result?.error)throw new Error(result.error);
          await onAccountDeleted?.();
        }catch(e){setDeleteError(e.message||"Không xóa được tài khoản. Vui lòng thử lại.");}
        finally{setDeleteBusy(false);}
      }}>
        <label>Mật khẩu hiện tại<input type="password" autoComplete="current-password" required value={deletePassword} onChange={e=>setDeletePassword(e.target.value)} placeholder="Nhập mật khẩu tài khoản"/></label>
        <label>Nhập chính xác cụm từ xác nhận<input value={deletePhrase} onChange={e=>setDeletePhrase(e.target.value)} autoCapitalize="characters" placeholder="XOA TAI KHOAN" required/></label>
        {deleteError&&<div className="auth-message">{deleteError}</div>}
        <button type="submit" className="danger-row" disabled={deleteBusy||deletePhrase!=="XOA TAI KHOAN"}><Trash2/><span><b>{deleteBusy?"Đang xác thực và xóa...":"Xác nhận xóa vĩnh viễn"}</b></span></button>
      </form>
      <button type="button" className="text-btn" onClick={()=>{setDeleteOpen(false);setDeletePassword("");setDeletePhrase("");}}>Hủy, giữ tài khoản</button>
    </div>}
  </div>;
}
