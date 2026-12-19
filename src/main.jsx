import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/be-vietnam-pro/800.css";
import "./styles.css";
import "./design-system.css";
import "./dark-luxury.css";
import "./reports-luxury.css";
import "./qr-scanner-luxury.css";
import "./light-luxury.css";
import "./android-perf.css";
document.documentElement.classList.toggle("myfinance-android", Capacitor.getPlatform() === "android");
class RootErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error("MyFinance root render error:", error, info); }
  render() {
    if (this.state.error) return <div style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"#101815",color:"#fff",fontFamily:"sans-serif"}}><div style={{maxWidth:520,width:"100%",padding:24,borderRadius:18,background:"#1b2923"}}><h2>MyFinance gặp lỗi hiển thị</h2><p style={{color:"#ffb4a9",overflowWrap:"anywhere"}}>{String(this.state.error?.message || this.state.error)}</p><p style={{color:"#c2d2ca"}}>Hãy gửi nguyên văn dòng lỗi này để xác định đúng nguyên nhân.</p><button onClick={()=>window.location.reload()} style={{padding:"12px 18px",border:0,borderRadius:10}}>Tải lại ứng dụng</button></div></div>;
    return this.props.children;
  }
}

createRoot(document.getElementById("root")).render(<React.StrictMode><RootErrorBoundary><App /></RootErrorBoundary></React.StrictMode>);
if (Capacitor.isNativePlatform()) {
  // Keep the splash screen until the first screen is painted. A timer hides it in case rendering is blocked.
  const hideSplash = () => SplashScreen.hide().catch(() => {});
  requestAnimationFrame(() => requestAnimationFrame(hideSplash));
  setTimeout(hideSplash, 6000);
}
if ("serviceWorker" in navigator) {
  if (Capacitor.isNativePlatform()) {
    navigator.serviceWorker.getRegistrations().then(list => list.forEach(reg => reg.unregister())).catch(() => {});
    if ("caches" in window) caches.keys().then(keys => keys.forEach(key => caches.delete(key))).catch(() => {});
  } else {
    window.addEventListener("load", () => navigator.serviceWorker.register(import.meta.env.BASE_URL + "sw.js", { updateViaCache: "none" }).then(reg => reg.update()).catch(() => {}));
  }
}
