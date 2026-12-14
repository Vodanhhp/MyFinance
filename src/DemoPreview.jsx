import React, { useState } from "react";
import { Activity, ArrowDownLeft, ArrowUpRight, Bell, ChartNoAxesCombined, ChevronRight, CircleHelp, Eye, EyeOff, Home, Plus, QrCode, RefreshCw, Settings, ShieldCheck, Wallet, CalendarDays, Search, MoreHorizontal } from "lucide-react";

const fmt = n => new Intl.NumberFormat("vi-VN").format(n) + " ₫";

export default function DemoPreview() {
  const [tab,setTab] = useState("home");
  const [visible,setVisible] = useState(false);
  const [sync,setSync] = useState("done");
  const [period,setPeriod] = useState("Tuần này");
  const [toast,setToast] = useState("");
  const syncNow = () => {
    if(sync==="loading") return;
    setSync("loading");
    window.setTimeout(()=>{setSync("done");setToast("Dữ liệu minh họa đã được làm mới");window.setTimeout(()=>setToast(""),2200);},950);
  };
  const nav = [{id:"home",label:"Tổng quan",Icon:Home},{id:"transactions",label:"Giao dịch",Icon:ArrowLeftRightIcon},{id:"wallets",label:"Ví tiền",Icon:Wallet},{id:"qr",label:"Ví QR",Icon:QrCode},{id:"settings",label:"Cài đặt",Icon:Settings}];
  return <div className="mf-demo-shell">
    <div className="mf-demo-top">
      <div className="mf-demo-brand"><div className="mf-demo-logo">247</div><div><b>MyFinance</b><small>Quản lý tài chính cá nhân</small></div></div>
      <button className={"mf-demo-sync "+(sync==="loading"?"loading":"")} onClick={syncNow}><RefreshCw size={15}/><span>{sync==="loading"?"Đang đồng bộ":"Đã đồng bộ"}</span></button>
    </div>
    <main className="mf-demo-content">
      <div className="mf-demo-heading"><div><span className="mf-demo-kicker">THỨ HAI, 14 THÁNG 12</span><h1>{tab==="home"?"Chào buổi sáng!":nav.find(x=>x.id===tab)?.label||"MyFinance"}</h1><p>{tab==="home"?"Cùng xem lại dòng tiền của bạn hôm nay.":"Tổng hợp thông tin tài chính của bạn."}</p></div><div className="mf-demo-avatar">T</div></div>
      {tab==="home" ? <>
        <section className="mf-demo-balance">
          <div className="mf-demo-balance-top"><span><span className="mf-demo-live-dot"/> TỔNG TÀI SẢN</span><span className="mf-demo-private"><ShieldCheck size={13}/> Riêng tư</span></div>
          <div className="mf-demo-total"><strong>{visible?fmt(279903264):"••••••••••"}</strong><button onClick={()=>setVisible(!visible)} aria-label="Ẩn hoặc hiện số dư">{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button></div>
          <div className="mf-demo-balance-bottom"><div><span>Thu tháng này</span><b>+ 8.500.000 ₫</b></div><div><span>Chi tháng này</span><b>− 3.240.000 ₫</b></div></div>
          <div className="mf-demo-balance-glow"/>
        </section>
        <div className="mf-demo-stats"><div className="mf-demo-stat"><div className="mf-demo-stat-icon income"><ArrowDownLeft size={17}/></div><span>Tổng thu</span><b>8.500.000 ₫</b><small><i>↗ 12,8%</i> so với tháng trước</small></div><div className="mf-demo-stat"><div className="mf-demo-stat-icon expense"><ArrowUpRight size={17}/></div><span>Tổng chi</span><b>3.240.000 ₫</b><small>Trong tháng 12</small></div></div>
        <div className="mf-demo-section-title"><div><h2>Dòng tiền của bạn</h2><p>Theo dõi thu chi theo thời gian</p></div><select value={period} onChange={e=>setPeriod(e.target.value)}><option>Tuần này</option><option>Tháng này</option><option>7 ngày</option></select></div>
        <section className="mf-demo-chart"><div className="mf-demo-chart-legend"><span><i className="income-dot"/> Thu vào</span><span><i className="expense-dot"/> Chi ra</span><b>+5.260.000 ₫</b></div><div className="mf-demo-bars">{[["T2",58,27],["T3",76,38],["T4",43,24],["T5",88,42],["T6",65,32],["T7",96,50],["CN",72,28]].map(([d,a,b])=><div className="mf-demo-bar-day" key={d}><div className="mf-demo-bar-pair"><i style={{height:a+"%"}}/><i style={{height:b+"%"}}/></div><small>{d}</small></div>)}</div></section>
        <div className="mf-demo-section-title"><div><h2>Thao tác nhanh</h2><p>Những việc bạn thường dùng</p></div><button className="mf-demo-link" onClick={()=>setTab("settings")}>Tùy chỉnh</button></div>
        <div className="mf-demo-actions"><button onClick={()=>setToast("Đây là bản xem trước giao diện")}><span className="action-green"><Plus/></span><b>Thêm giao dịch</b></button><button onClick={()=>setTab("qr")}><span className="action-violet"><QrCode/></span><b>Quét mã QR</b></button><button onClick={()=>setToast("Lịch hẹn sẽ được mở trong ứng dụng thật")}><span className="action-amber"><CalendarDays/></span><b>Lịch hẹn</b></button><button onClick={()=>setTab("wallets")}><span className="action-blue"><Wallet/></span><b>Quản lý ví</b></button></div>
        <div className="mf-demo-section-title"><div><h2>Giao dịch gần đây</h2><p>Các khoản phát sinh mới nhất</p></div><button className="mf-demo-link" onClick={()=>setTab("transactions")}>Xem tất cả <ChevronRight size={14}/></button></div>
        <section className="mf-demo-transactions">{[{name:"Lương tháng 12",sub:"Hôm nay · Vietinbank",amount:"+ 8.000.000 ₫",type:"in",Icon:ArrowDownLeft},{name:"Ăn uống",sub:"Hôm qua · ACB",amount:"− 125.000 ₫",type:"out",Icon:ArrowUpRight},{name:"Chuyển vào tiết kiệm",sub:"12/12 · Tiết kiệm",amount:"− 1.000.000 ₫",type:"move",Icon:Wallet}].map(x=><div className="mf-demo-tx" key={x.name}><span className={"mf-demo-tx-icon "+x.type}><x.Icon size={17}/></span><div><b>{x.name}</b><small>{x.sub}</small></div><strong className={x.type==="in"?"positive":x.type==="out"?"negative":""}>{x.amount}</strong></div>)}</section>
      </> : <section className="mf-demo-placeholder"><div className="mf-demo-placeholder-icon">{tab==="qr"?<QrCode/>:tab==="wallets"?<Wallet/>:tab==="transactions"?<ChartNoAxesCombined/>:<Settings/>}</div><h2>{nav.find(x=>x.id===tab)?.label}</h2><p>Đây là bản demo phong cách giao diện mới. Các màn hình chức năng sẽ được giữ nguyên nghiệp vụ hiện có khi áp dụng thiết kế.</p><button onClick={()=>setTab("home")}>Quay lại tổng quan</button></section>}
      <div className="mf-demo-footnote">BẢN DEMO GIAO DIỆN · DỮ LIỆU MINH HỌA</div>
    </main>
    <nav className="mf-demo-nav">{nav.map(({id,label,Icon})=><button key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}><Icon size={20}/><span>{label}</span></button>)}</nav>
    {toast&&<div className="mf-demo-toast">{toast}</div>}
  </div>;
}
function ArrowLeftRightIcon(props){return <Activity {...props}/>;}
