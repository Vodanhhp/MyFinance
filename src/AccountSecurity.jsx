import React, { useState } from "react";
import { Mail, LockKeyhole, ShieldCheck, LogOut, LoaderCircle, KeyRound, RefreshCw } from "lucide-react";
import { supabase } from "./lib/supabase";

export default function AccountSecurity({ user, onSignOut }) {
  const [mode, setMode] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const recoveryMode = typeof window !== "undefined" && window.location.hash.includes("type=recovery");

  const reset = () => {
    setMode("");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setNewEmail("");
    setMessage("");
    setError("");
  };

  const reauthenticate = async () => {
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword
    });
    if (authError) throw new Error("Mật khẩu hiện tại không chính xác.");
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      if (newPassword.length < 8) throw new Error("Mật khẩu mới cần ít nhất 8 ký tự.");
      if (newPassword !== confirmPassword) throw new Error("Mật khẩu xác nhận không khớp.");
      if (!recoveryMode) await reauthenticate();
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      reset();
      setMessage("Đã cập nhật mật khẩu. Hãy ghi nhớ mật khẩu mới và không chia sẻ cho người khác.");
      if (recoveryMode) window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
    } catch (e) {
      setError(e.message || "Không thể cập nhật mật khẩu.");
    } finally { setBusy(false); }
  };

  const changeEmail = async (event) => {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      if (!newEmail.trim() || newEmail.trim() === user.email) throw new Error("Hãy nhập địa chỉ email mới khác email hiện tại.");
      await reauthenticate();
      const { error: updateError } = await supabase.auth.updateUser({ email: newEmail.trim() });
      if (updateError) throw updateError;
      setMessage("Đã gửi yêu cầu đổi email. Hãy mở hộp thư theo hướng dẫn xác nhận của Supabase; email chỉ thay đổi sau khi xác nhận thành công.");
      setNewEmail(""); setCurrentPassword("");
      setMode("");
    } catch (e) {
      setError(e.message || "Không thể gửi yêu cầu đổi email.");
    } finally { setBusy(false); }
  };

  const sendRecovery = async () => {
    setBusy(true); setError(""); setMessage("");
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: window.location.origin + window.location.pathname
      });
      if (resetError) throw resetError;
      setMessage("Đã gửi email khôi phục mật khẩu. Mở email và làm theo liên kết để đặt mật khẩu mới.");
    } catch (e) {
      setError(e.message || "Không gửi được email khôi phục.");
    } finally { setBusy(false); }
  };

  return <div className="account-security">
    <div className="section-head"><h2><ShieldCheck size={18}/> Tài khoản và bảo mật</h2></div>
    <div className="notice-card"><Mail size={20}/><div><b>{user.email}</b><p>Email đăng nhập hiện tại. Mọi thay đổi email cần xác nhận qua hộp thư.</p></div></div>

    {recoveryMode && <div className="category-editor">
      <h3>Đặt mật khẩu mới</h3>
      <p className="muted-note">Bạn đã mở liên kết khôi phục. Hãy tạo mật khẩu mới cho tài khoản.</p>
      <form onSubmit={changePassword}>
        <label>Mật khẩu mới<input type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="Tối thiểu 8 ký tự"/></label>
        <label>Nhập lại mật khẩu<input type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Nhập lại mật khẩu mới"/></label>
        <button className="primary-btn full" disabled={busy}>{busy?<LoaderCircle className="spin"/>:"Lưu mật khẩu mới"}</button>
      </form>
    </div>}

    {!recoveryMode && <>
      <button className="setting-row" onClick={()=>{reset();setMode("password");}}><KeyRound/><span><b>Đổi mật khẩu</b><small>Xác minh mật khẩu hiện tại trước khi đổi</small></span></button>
      <button className="setting-row" onClick={()=>{reset();setMode("email");}}><Mail/><span><b>Đổi email đăng nhập</b><small>Gửi yêu cầu xác nhận đến email mới</small></span></button>
      <button className="setting-row" onClick={sendRecovery} disabled={busy}><RefreshCw/><span><b>Khôi phục mật khẩu qua email</b><small>Gửi liên kết đặt lại mật khẩu đến email hiện tại</small></span></button>
    </>}

    {mode==="password" && <div className="category-editor">
      <h3>Đổi mật khẩu</h3>
      <form onSubmit={changePassword}>
        <label>Mật khẩu hiện tại<input type="password" autoComplete="current-password" required value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} /></label>
        <label>Mật khẩu mới<input type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="Tối thiểu 8 ký tự"/></label>
        <label>Nhập lại mật khẩu mới<input type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} /></label>
        <div className="category-actions"><button className="primary-btn" disabled={busy}>{busy?<LoaderCircle className="spin"/>:"Cập nhật mật khẩu"}</button><button type="button" className="text-btn" onClick={reset}>Hủy</button></div>
      </form>
    </div>}

    {mode==="email" && <div className="category-editor">
      <h3>Đổi email đăng nhập</h3>
      <form onSubmit={changeEmail}>
        <label>Email mới<input type="email" autoComplete="email" required value={newEmail} onChange={e=>setNewEmail(e.target.value)} placeholder="email-moi@example.com"/></label>
        <label>Mật khẩu hiện tại<input type="password" autoComplete="current-password" required value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} /></label>
        <div className="category-actions"><button className="primary-btn" disabled={busy}>{busy?<LoaderCircle className="spin"/>:"Gửi yêu cầu đổi email"}</button><button type="button" className="text-btn" onClick={reset}>Hủy</button></div>
      </form>
    </div>}

    {error && <div className="auth-message">{error}</div>}
    {message && <div className="auth-message">{message}</div>}
    <div className="info-card"><b>Bảo vệ tài khoản</b><p>Không chia sẻ mật khẩu hoặc mã xác nhận. MyFinance không yêu cầu cung cấp mật khẩu qua tin nhắn. Dữ liệu giao dịch vẫn gắn với tài khoản hiện tại.</p></div>
    <button className="danger-row" onClick={onSignOut}><LogOut/><span><b>Đăng xuất</b><small>Đóng phiên làm việc trên thiết bị này</small></span></button>
  </div>;
}
