import React, { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { Activity, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Bell, CalendarDays, BarChart3, Check, ChevronDown, CircleHelp, Cloud, Download, FileSpreadsheet, Filter, Home, Menu, Plus, Search, Settings, ShieldCheck, Smartphone, Trash2, Upload, Wallet, X } from "lucide-react";
import { ACCOUNT_NAMES, CATEGORY_MAP, TRANSFER_GROUPS, categoryFor } from "./category-map";

const STORE = "myfinance247.v1";
const money = n => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(Math.abs(Number(n)||0)) + " ₫";
const dateLabel = d => { if(!d) return "—"; const x = new Date(d); return Number.isNaN(+x) ? String(d) : x.toLocaleDateString("vi-VN"); };
const keyId = () => globalThis.crypto?.randomUUID?.() || String(Date.now()) + Math.random().toString(16).slice(2);
const readStored = () => { try { return JSON.parse(localStorage.getItem(STORE)) || { transactions: [], accounts: ACCOUNT_NAMES }; } catch { return { transactions: [], accounts: ACCOUNT_NAMES }; } };
function classify(tx) {
  const group = tx.canonicalGroup || categoryFor(tx.originalCategory || tx.category).group;
  const amount = Number(tx.amount)||0;
  if (group === "Điều chỉnh – không tính thu chi") return "adjustment";
  if (TRANSFER_GROUPS.includes(group) || group.includes("điều chuyển") || group.includes("Cho vay") || group.includes("Vay và trả nợ") || tx.category === "Giao dịch chứng khoán") return "transfer";
  if (group === "Cần rà soát" || group === "Đầu tư và tài chính – cần đối chiếu" || tx.category === "Lãi / lợi nhuận đầu tư") return "review";
  if (group === "Thu nhập" || group === "Kinh doanh và bán hàng") return amount < 0 ? "expense" : "income";
  return amount < 0 ? "expense" : amount > 0 ? "income" : "review";
}
function normalizeRow(row, index) {
  const rawCat = String(row["Danh Mục"] ?? row["Danh mục"] ?? row["category"] ?? "");
  const mapped = categoryFor(rawCat);
  const rawAmount = row["Số Tiền"] ?? row["Số tiền"] ?? row["amount"] ?? 0;
  const amount = typeof rawAmount === "number" ? rawAmount : Number(String(rawAmount).replace(/[^0-9.-]/g,"")) || 0;
  const rawDate = row["Thời Gian"] ?? row["Thời gian"] ?? row["date"] ?? "";
  const wallet = String(row["Ví"] ?? row["wallet"] ?? "Chưa xác định").trim();
  const note = String(row["Ghi Chú"] ?? row["Ghi chú"] ?? row["note"] ?? "");
  return {
    id: keyId(), sourceIndex: row.index ?? index, date: rawDate instanceof Date ? rawDate.toISOString() : String(rawDate),
    amount, currency: String(row["Đơn Vị Tiền"] ?? "VND"), wallet, originalCategory: rawCat,
    category: String(row["Danh Mục Chuẩn"] || mapped.canonical), canonicalGroup: String(row["Nhóm Chuẩn"] || mapped.group),
    note, raw: row, duplicateFlag: String(row["Cờ trùng dữ liệu"] || ""),
    reviewFlag: String(row["Cờ rà soát danh mục"] || (mapped.group === "Cần rà soát" ? "Cần rà soát danh mục" : mapped.canonical === "Lãi / lợi nhuận đầu tư" ? "Cần xác minh lãi thực nhận hay tái đầu tư" : ""))
  };
}
function Stat({ label, value, icon: Icon, tone, sub }) { return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className={"stat-icon "+tone}><Icon size={18}/></span></div><strong>{value}</strong>{sub && <small>{sub}</small>}</div>; }
function Empty({title,desc,action}) { return <div className="empty"><div className="empty-icon"><FileSpreadsheet size={25}/></div><b>{title}</b><p>{desc}</p>{action}</div>; }

export default function App() {
  const [data,setData] = useState(readStored);
  const [tab,setTab] = useState("home");
  const [query,setQuery] = useState("");
  const [period,setPeriod] = useState("all");
  const [showForm,setShowForm] = useState(false);
  const [showImport,setShowImport] = useState(false);
  const [toast,setToast] = useState("");
  const [form,setForm] = useState({date:new Date().toISOString().slice(0,10),amount:"",kind:"expense",wallet:"Tiền Mặt",category:"Ăn uống",note:""});
  const fileRef = useRef(null);
  const transactions = data.transactions || [];
  useEffect(()=>{ localStorage.setItem(STORE,JSON.stringify(data)); },[data]);
  useEffect(()=>{ if(!toast) return; const t=setTimeout(()=>setToast(""),2800); return ()=>clearTimeout(t); },[toast]);
  const visible = useMemo(()=>{
    const q=query.trim().toLocaleLowerCase("vi");
    return transactions.filter(t=>{
      const d=new Date(t.date); const now=new Date();
      const inPeriod=period==="all" || (period==="month" && d.getMonth()===now.getMonth() && d.getFullYear()===now.getFullYear()) || (period==="year" && d.getFullYear()===now.getFullYear());
      return inPeriod && (!q || [t.note,t.category,t.originalCategory,t.wallet,String(t.amount)].join(" ").toLocaleLowerCase("vi").includes(q));
    }).sort((a,b)=>new Date(b.date)-new Date(a.date));
  },[transactions,query,period]);
  const totals = useMemo(()=>transactions.reduce((a,t)=>{ const kind=classify(t); if(kind==="income") a.income+=Number(t.amount)||0; if(kind==="expense") a.expense+=Math.abs(Number(t.amount)||0); if(kind==="transfer") a.transfer+=Math.abs(Number(t.amount)||0); return a; },{income:0,expense:0,transfer:0}),[transactions]);
  const reviewCount=transactions.filter(t=>t.reviewFlag || t.duplicateFlag || classify(t)==="review").length;
  const byWallet=useMemo(()=> (data.accounts||ACCOUNT_NAMES).map(name=>({name,net:transactions.filter(t=>t.wallet===name).reduce((s,t)=>s+(Number(t.amount)||0),0),count:transactions.filter(t=>t.wallet===name).length})),[data,transactions]);
  const addTx=()=>{
    const amount=Math.abs(Number(form.amount));
    if(!amount || !form.date){setToast("Vui lòng nhập ngày và số tiền.");return;}
    const selectedCategory=CATEGORY_MAP.find(x=>x.canonical===form.category); const item={id:keyId(),date:form.date,amount:form.kind==="expense"?-amount:amount,currency:"VND",wallet:form.wallet,category:form.category,originalCategory:selectedCategory?.original||form.category,canonicalGroup:selectedCategory?.group||"Cần rà soát",note:form.note,raw:{},reviewFlag:""};
    setData(d=>({...d,transactions:[...d.transactions,item]})); setShowForm(false); setForm(f=>({...f,amount:"",note:""})); setToast("Đã thêm giao dịch.");
  };
  const importFile=async file=>{
    if(!file) return;
    try{
      const buf=await file.arrayBuffer(); const wb=XLSX.read(buf,{type:"array",cellDates:true});
      const sheetName=wb.SheetNames.find(n=>n==="Giao dịch - giữ nguyên") || wb.SheetNames[0];
      const rows=XLSX.utils.sheet_to_json(wb.Sheets[sheetName],{defval:"",raw:true});
      const imported=rows.map(normalizeRow);
      if(!window.confirm("Tệp có "+imported.length.toLocaleString("vi-VN")+" dòng. MyFinance sẽ giữ nguyên tất cả, kể cả giao dịch nghi trùng. Tiếp tục nhập?")) return;
      const seen=new Set(transactions.map(t=>[t.date,t.amount,t.wallet,t.originalCategory,t.note].join("|")));
      let duplicates=0;
      imported.forEach(t=>{const sig=[t.date,t.amount,t.wallet,t.originalCategory,t.note].join("|"); if(seen.has(sig)){duplicates++;t.duplicateFlag=t.duplicateFlag||"Nghi trùng – cần đối chiếu";}else{seen.add(sig);}});
      setData(d=>({...d,transactions:[...d.transactions,...imported],accounts:[...new Set([...(d.accounts||ACCOUNT_NAMES),...imported.map(t=>t.wallet).filter(Boolean)])]}));
      setToast("Đã nhập "+imported.length.toLocaleString("vi-VN")+" giao dịch. Có "+duplicates+" dòng trùng với dữ liệu đang có; ứng dụng giữ nguyên, không tự xóa.");
      setShowImport(false);
    }catch(e){setToast("Không đọc được tệp. Hãy chọn Excel .xlsx hoặc .xls.");}
  };
  const exportData=()=>{
    const rows=transactions.map(t=>({Ngày:t.date,Số_tiền:t.amount,Ví:t.wallet,Danh_mục_gốc:t.originalCategory,Danh_mục_chuẩn:t.category,Nhóm:t.canonicalGroup,Ghi_chú:t.note,Cờ_trùng:t.duplicateFlag,Cờ_rà_soát:t.reviewFlag}));
    const preserved=transactions.map(t=>Object.keys(t.raw||{}).length?({...t.raw,"Danh Mục Chuẩn":t.category,"Nhóm Chuẩn":t.canonicalGroup,"Cờ trùng dữ liệu":t.duplicateFlag||"","Cờ rà soát danh mục":t.reviewFlag||""}):({"Thời Gian":t.date,"Số Tiền":t.amount,"Đơn Vị Tiền":t.currency||"VND","Ví":t.wallet,"Danh Mục":t.originalCategory||t.category,"Ghi Chú":t.note,"Danh Mục Chuẩn":t.category,"Nhóm Chuẩn":t.canonicalGroup,"Cờ trùng dữ liệu":t.duplicateFlag||"","Cờ rà soát danh mục":t.reviewFlag||""})); const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(preserved),"Giao dịch - giữ nguyên"); XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),"Báo cáo rút gọn"); XLSX.writeFile(wb,"MyFinance-sao-luu-"+new Date().toISOString().slice(0,10)+".xlsx");
  };
  const clearData=()=>{if(window.confirm("Xóa toàn bộ dữ liệu đang lưu trên thiết bị này? Hãy xuất bản sao trước. Hành động không thể hoàn tác.")){setData({transactions:[],accounts:ACCOUNT_NAMES});setToast("Đã xóa dữ liệu trên thiết bị.");}};
  const nav=[["home","Tổng quan",Home],["transactions","Giao dịch",ArrowLeftRight],["reports","Báo cáo",ChartNoAxesCombined],["wallets","Ví tiền",Wallet],["settings","Cài đặt",Settings]];
  const openImport=()=>{setShowImport(true);};
  return <div className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-mark">247</div><div><b>MyFinance</b><small>Quản lý tài chính cá nhân</small></div></div><button className="icon-btn" aria-label="Thông báo"><Bell size={20}/>{reviewCount>0&&<i/>}</button></header>
    <main className="content">
      {tab==="home" && <><section className="welcome"><div><span className="eyebrow">TỔNG QUAN TÀI CHÍNH</span><h1>Xin chào!</h1><p>Theo dõi dòng tiền của bạn mỗi ngày.</p></div><div className="welcome-art"><Activity size={32}/></div></section>
        <div className="balance-card"><div className="balance-head"><span>Tổng thu – chi đã ghi nhận</span><span className="secure"><ShieldCheck size={14}/> Riêng tư trên thiết bị</span></div><strong>{money(totals.income-totals.expense)}</strong><div className="balance-foot"><span><ArrowDownLeft size={15}/> Thu {money(totals.income)}</span><span><ArrowUpRight size={15}/> Chi {money(totals.expense)}</span></div></div>
        <div className="stats-grid"><Stat label="Tổng thu" value={money(totals.income)} icon={ArrowDownLeft} tone="green" sub="Theo giao dịch đã nhập"/><Stat label="Tổng chi" value={money(totals.expense)} icon={ArrowUpRight} tone="orange" sub="Theo giao dịch đã nhập"/></div>
        <div className="section-head"><h2>Thao tác nhanh</h2></div><div className="quick-grid"><button onClick={()=>setShowForm(true)}><span className="quick-icon green"><Plus/></span><b>Thêm giao dịch</b></button><button onClick={openImport}><span className="quick-icon blue"><Upload/></span><b>Nhập dữ liệu</b></button><button onClick={()=>setTab("reports")}><span className="quick-icon purple"><ChartNoAxesCombined/></span><b>Xem báo cáo</b></button></div>
        <div className="section-head"><h2>Giao dịch gần đây</h2><button className="text-btn" onClick={()=>setTab("transactions")}>Xem tất cả</button></div>
        {transactions.length===0?<Empty title="Chưa có giao dịch nào" desc="Bạn có thể nhập tệp Excel Finance Assist hoặc tạo giao dịch đầu tiên." action={<button className="primary-btn" onClick={openImport}><Upload size={17}/> Nhập dữ liệu Excel</button>}/>:<div className="tx-list">{[...transactions].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,5).map(t=><TransactionRow key={t.id} t={t}/>)}</div>}
      </>}
      {tab==="transactions" && <><div className="page-title"><div><span className="eyebrow">SỔ GIAO DỊCH</span><h1>Giao dịch</h1></div><button className="round-primary" onClick={()=>setShowForm(true)}><Plus/></button></div><div className="searchbar"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm nội dung, danh mục, ví..."/><Filter size={17}/></div><div className="chips">{[["all","Tất cả"],["month","Tháng này"],["year","Năm nay"]].map(([v,l])=><button key={v} className={period===v?"active":""} onClick={()=>setPeriod(v)}>{l}</button>)}</div><div className="list-summary"><span>{visible.length.toLocaleString("vi-VN")} giao dịch</span><span>Tổng cộng: {money(visible.reduce((s,t)=>s+(Number(t.amount)||0),0))}</span></div>{visible.length?<div className="tx-list">{visible.map(t=><TransactionRow key={t.id} t={t}/>)}</div>:<Empty title="Không tìm thấy giao dịch" desc="Thử thay đổi bộ lọc hoặc nhập dữ liệu từ Excel."/>}</>}
      {tab==="reports" && <><div className="page-title"><div><span className="eyebrow">PHÂN TÍCH DÒNG TIỀN</span><h1>Báo cáo</h1></div></div><div className="report-card"><h3>Dòng tiền đã ghi nhận</h3><div className="report-total">{money(totals.income-totals.expense)}</div><div className="bar-row"><span>Thu nhập</span><div className="bar"><i style={{width:(totals.income+totals.expense?totals.income/(totals.income+totals.expense)*100:0)+"%"}}/></div><b>{money(totals.income)}</b></div><div className="bar-row"><span>Chi tiêu</span><div className="bar expense"><i style={{width:(totals.income+totals.expense?totals.expense/(totals.income+totals.expense)*100:0)+"%"}}/></div><b>{money(totals.expense)}</b></div><p className="muted-note">Không tính các giao dịch chuyển ví, gửi/rút tiết kiệm và điều chỉnh vào thu – chi.</p></div><div className="section-head"><h2>Danh mục cần rà soát</h2><span className="count-pill">{reviewCount}</span></div><div className="notice-card"><CircleHelp size={19}/><div><b>Kiểm tra trước khi chốt báo cáo</b><p>Các khoản chuyển tiền, nạp/rút, góp họ, lãi nhập vốn và giao dịch chưa phân loại cần được xác minh để tránh tính sai thu nhập hoặc chi tiêu.</p></div></div><div className="section-head"><h2>Phân bổ theo danh mục</h2></div><div className="category-list">{Object.entries(transactions.reduce((a,t)=>{if(classify(t)==="expense"){a[t.category]=(a[t.category]||0)+Math.abs(t.amount);}return a;},{})).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([name,val])=><div className="category-row" key={name}><span>{name}</span><b>{money(val)}</b></div>)}</div></>}
      {tab==="wallets" && <><div className="page-title"><div><span className="eyebrow">TÀI KHOẢN CỦA BẠN</span><h1>Ví tiền</h1></div></div><div className="notice-card"><Wallet size={20}/><div><b>Biến động theo dữ liệu đã nhập</b><p>Số dưới đây là tổng phát sinh ròng trong tệp, không phải số dư ngân hàng hiện tại. Cần số dư đầu kỳ để tính số dư chính xác.</p></div></div>{byWallet.map(w=><div className="wallet-card" key={w.name}><div className="wallet-logo"><Wallet/></div><div className="wallet-info"><b>{w.name}</b><small>{w.count} giao dịch</small></div><strong className={w.net<0?"negative":""}>{money(w.net)}</strong></div>)}</>}
      {tab==="settings" && <><div className="page-title"><div><span className="eyebrow">QUẢN LÝ ỨNG DỤNG</span><h1>Cài đặt</h1></div></div><div className="settings-card"><div className="settings-icon"><Smartphone/></div><div><b>Chế độ ưu tiên Android</b><p>Giao diện tối ưu cho màn hình điện thoại, có thể thêm vào màn hình chính từ trình duyệt.</p></div></div><div className="section-head"><h2>Dữ liệu và sao lưu</h2></div><button className="setting-row" onClick={openImport}><Upload/><span><b>Nhập dữ liệu Excel</b><small>Đọc tệp ngay trên thiết bị</small></span><ChevronDown className="chevron"/></button><button className="setting-row" onClick={exportData}><Download/><span><b>Xuất bản sao Excel</b><small>Tải giao dịch và danh mục chuẩn</small></span><ChevronDown className="chevron"/></button><div className="section-head"><h2>Danh mục chuẩn hóa</h2></div><div className="info-card"><b>{CATEGORY_MAP.length} danh mục gốc</b><p>Giữ tên danh mục gốc, bổ sung tên chuẩn và nhóm chuẩn. Các khoản chưa rõ vẫn được đánh dấu để bạn xác minh.</p><div className="mini-tag">Không tự xóa giao dịch trùng</div></div><div className="section-head"><h2>Kết nối và đồng bộ</h2></div><div className="notice-card"><Cloud size={20}/><div><b>Đang ở chế độ lưu cục bộ</b><p>Dữ liệu hiện lưu trong trình duyệt trên thiết bị này. Đồng bộ an toàn giữa điện thoại và máy tính cần cấu hình Supabase riêng trước khi bật.</p></div></div><button className="danger-row" onClick={clearData}><Trash2/><span><b>Xóa dữ liệu trên thiết bị</b><small>Chỉ dùng khi đã có bản sao lưu</small></span></button></>}
    </main>
    <nav className="bottom-nav">{nav.map(([id,label,Icon])=><button key={id} className={tab===id?"selected":""} onClick={()=>{setTab(id);setQuery("");}}><Icon size={21}/><span>{label}</span></button>)}</nav>
    {showForm&&<div className="modal-backdrop" onClick={()=>setShowForm(false)}><div className="modal-sheet" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">GHI NHẬN MỚI</span><h2>Thêm giao dịch</h2></div><button className="icon-btn" onClick={()=>setShowForm(false)}><X/></button></div><div className="kind-switch"><button className={form.kind==="expense"?"active expense":""} onClick={()=>setForm(f=>({...f,kind:"expense"}))}>Khoản chi</button><button className={form.kind==="income"?"active income":""} onClick={()=>setForm(f=>({...f,kind:"income"}))}>Khoản thu</button></div><label>Ngày giao dịch<input type="date" value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))}/></label><label>Số tiền (VND)<input type="number" inputMode="numeric" placeholder="Ví dụ: 150000" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))}/></label><label>Ví / tài khoản<select value={form.wallet} onChange={e=>setForm(f=>({...f,wallet:e.target.value}))}>{(data.accounts||ACCOUNT_NAMES).map(x=><option key={x}>{x}</option>)}</select></label><label>Danh mục<select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}>{[...new Set(CATEGORY_MAP.map(x=>x.canonical))].map(x=><option key={x}>{x}</option>)}</select></label><label>Ghi chú<input placeholder="Nội dung giao dịch..." value={form.note} onChange={e=>setForm(f=>({...f,note:e.target.value}))}/></label><button className="primary-btn full" onClick={addTx}><Check size={18}/> Lưu giao dịch</button></div></div>}
    {showImport&&<div className="modal-backdrop" onClick={()=>setShowImport(false)}><div className="modal-sheet" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">CHUYỂN DỮ LIỆU</span><h2>Nhập từ Finance Assist</h2></div><button className="icon-btn" onClick={()=>setShowImport(false)}><X/></button></div><div className="import-drop" onClick={()=>fileRef.current?.click()}><div className="import-icon"><FileSpreadsheet/></div><b>Chọn tệp Excel (.xlsx, .xls)</b><p>Ưu tiên sheet “Giao dịch - giữ nguyên” trong tệp chuẩn hóa. Dữ liệu được đọc trong trình duyệt, không tải lên máy chủ.</p><span className="primary-btn"><Upload size={17}/> Chọn tệp</span><input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={e=>importFile(e.target.files?.[0])}/></div><div className="import-rules"><b>Quy tắc nhập an toàn</b><p><Check size={15}/> Giữ nguyên ngày, số tiền, ví, ghi chú và danh mục gốc.</p><p><Check size={15}/> Lưu riêng danh mục chuẩn và nhóm chuẩn.</p><p><Check size={15}/> Không tự xóa các dòng nghi trùng.</p><p><Check size={15}/> Các giao dịch chuyển tiền không mặc định là thu/chi.</p></div></div></div>}
    {toast&&<div className="toast">{toast}</div>}
    <footer className="app-footer">MYFINANCE <span>·</span> HỆ SINH THÁI 247</footer>
  </div>;
}
function TransactionRow({t}) {
  const kind=classify(t); const positive=kind==="income"; const Icon=kind==="transfer"?ArrowLeftRight:positive?ArrowDownLeft:ArrowUpRight;
  return <div className="tx-row"><div className={"tx-icon "+(positive?"in":kind==="transfer"?"move":"out")}><Icon size={18}/></div><div className="tx-main"><b>{t.note||t.category||"Giao dịch"}</b><small>{dateLabel(t.date)} · {t.wallet} · {t.category}</small>{(t.reviewFlag||t.duplicateFlag)&&<em>{t.reviewFlag||t.duplicateFlag}</em>}</div><strong className={positive?"positive":kind==="transfer"?"transferred":"negative"}>{(Number(t.amount)||0)>0?"+":"−"}{money(t.amount)}</strong></div>;
}
