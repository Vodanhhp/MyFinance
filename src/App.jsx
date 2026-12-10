import React, { useEffect, useMemo, useRef, useState } from "react";
import { Activity, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Bell, BarChart3, Check, ChevronDown, CircleHelp, Cloud, Download, Eye, EyeOff, FileSpreadsheet, Filter, Home, Plus, Search, Settings, ShieldCheck, Smartphone, Trash2, Upload, Wallet, X, LogOut, LockKeyhole, Mail, LoaderCircle, RefreshCw, TrendingUp, PiggyBank, Banknote, Landmark } from "lucide-react";
import { ACCOUNT_NAMES, CATEGORY_MAP, TRANSFER_GROUPS, categoryFor } from "./category-map";
import PaymentPage from "./PaymentPage";
import { supabase, isSupabaseConfigured } from "./lib/supabase";

const money = n => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(Math.abs(Number(n)||0)) + " ₫";
const dateLabel = d => { if(!d) return "—"; const x = new Date(d); return Number.isNaN(+x) ? String(d) : x.toLocaleDateString("vi-VN"); };
const keyId = () => globalThis.crypto?.randomUUID?.() || String(Date.now()) + Math.random().toString(16).slice(2);
const cacheKey = userId => `myfinance247.v2.${userId}`;
const pinStorageKey = userId => `myfinance247.pin.v1.${userId}`;
const bytesToBase64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
async function derivePin(pin, salt, iterations = 150000) {
  if (!globalThis.crypto?.subtle) throw new Error("Thiết bị cần kết nối HTTPS để tạo mã PIN an toàn.");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations,hash:"SHA-256"}, key, 256);
  return bytesToBase64(bits);
}
async function createPinRecord(pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return {salt:bytesToBase64(salt),hash:await derivePin(pin,salt),iterations:150000};
}
async function checkPin(pin, record) {
  const salt = Uint8Array.from(atob(record.salt), c => c.charCodeAt(0));
  return (await derivePin(pin,salt,record.iterations)) === record.hash;
}

const readCache = userId => { try { return JSON.parse(localStorage.getItem(cacheKey(userId))) || { transactions: [], accounts: ACCOUNT_NAMES }; } catch { return { transactions: [], accounts: ACCOUNT_NAMES }; } };
function WalletVisual({name}) {
  const n=String(name||"").toLocaleLowerCase("vi");
  if(/\bacb\b/.test(n)) return <span className="wallet-brand-mark acb">ACB</span>;
  if(/vietin/.test(n)) return <span className="wallet-brand-mark vietin" aria-label="VietinBank" title="VietinBank"><svg viewBox="0 0 40 40" role="img" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#006095"/><path d="M12 11h16v4h-5v10h5v4H12v-4h5V15h-5z" fill="#fff"/><path d="M8.3 24.5a13 13 0 0 0 23.4 0l-3.5-1.7a9.1 9.1 0 0 1-16.4 0z" fill="#D7153A"/></svg></span>;
  if(/chứng khoán|chung khoan|securities|stock/.test(n)) return <span className="wallet-kind-mark stock"><TrendingUp size={21}/></span>;
  if(/tiết kiệm|tiet kiem|savings/.test(n)) return <span className="wallet-kind-mark savings"><PiggyBank size={21}/></span>;
  if(/tiền mặt|tien mat|cash/.test(n)) return <span className="wallet-kind-mark cash"><Banknote size={21}/></span>;
  if(/bank|ngân hàng|ngan hang|mb |vietcom|bidv|techcom|vpbank|tpbank|agribank|shb|sacombank/.test(n)) return <span className="wallet-kind-mark bank"><Landmark size={21}/></span>;
  return <span className="wallet-kind-mark other"><Wallet size={21}/></span>;
}
function classify(tx) {
  if (String(tx.flowType||"").startsWith("loan_")) return "transfer";
  const group = tx.canonicalGroup || categoryFor(tx.originalCategory || tx.category).group;
  const raw = String(tx.originalCategory || "").trim();
  const amount = Number(tx.amount)||0;
  if (String(tx.flowType||"").startsWith("loan_")) return "transfer";
  if (group === "Điều chỉnh – không tính thu chi") return "adjustment";
  if (["Nạp Tiền","Rút Tiền","Chuyển Tiền","Nạp Ví","Gửi Tiết Kiệm","Rút Tiết Kiệm","Nạp Tiền CK","Nap Tiền CK","Rút Tiền CK","Đáo Hạn TK","Tất Toán TK","Chứng Khoán","Góp Họ","Cho Vay","Thu Nợ","Đi Vay"].includes(raw)) return "transfer";
  if (TRANSFER_GROUPS.includes(group) || group.includes("điều chuyển") || group.includes("Cho vay") || group.includes("Vay và trả nợ") || tx.category === "Giao dịch chứng khoán") return "transfer";
  if (raw === "Bán Hàng Shopee" || raw === "Bán Hàng Chotot" || raw === "Chợ Tốt") return "income";
  if (group === "Cần rà soát" || group === "Đầu tư và tài chính – cần đối chiếu" || tx.category === "Lãi / lợi nhuận đầu tư") return "review";
  if (group === "Thu nhập" || group === "Kinh doanh và bán hàng") return amount < 0 ? "expense" : "income";
  return amount < 0 ? "expense" : amount > 0 ? "income" : "review";
}
function parseDate(value) {
  if (value instanceof Date) return value;
  const s = String(value ?? "").trim();
  if (!s) return new Date();
  const vn = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (vn) return new Date(Number(vn[3]), Number(vn[2])-1, Number(vn[1]), 12);
  const d = new Date(s);
  return Number.isNaN(+d) ? new Date() : d;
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
    id: keyId(), sourceIndex: row.index ?? index, date: parseDate(rawDate).toISOString(),
    amount, currency: String(row["Đơn Vị Tiền"] ?? "VND"), wallet, originalCategory: rawCat,
    category: String(row["Danh Mục Chuẩn"] || mapped.canonical), canonicalGroup: String(row["Nhóm Chuẩn"] || mapped.group),
    note, raw: row, duplicateFlag: String(row["Cờ trùng dữ liệu"] || ""),
    reviewFlag: String(row["Cờ rà soát danh mục"] || (mapped.group === "Cần rà soát" ? "Cần rà soát danh mục" : mapped.canonical === "Lãi / lợi nhuận đầu tư" ? "Cần xác minh lãi thực nhận hay tái đầu tư" : ""))
  };
}
function Stat({ label, value, icon: Icon, tone, sub }) { return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className={"stat-icon "+tone}><Icon size={18}/></span></div><strong>{value}</strong>{sub && <small>{sub}</small>}</div>; }
function Empty({title,desc,action}) { return <div className="empty"><div className="empty-icon"><FileSpreadsheet size={25}/></div><b>{title}</b><p>{desc}</p>{action}</div>; }

function PinGate({mode,onSubmit,onCancel,error,busy}) {
  const [currentPin,setCurrentPin]=useState("");
  const [newPin,setNewPin]=useState("");
  const [confirmPin,setConfirmPin]=useState("");
  const setup=mode==="setup", change=mode==="change";
  const submit=async e=>{
    e.preventDefault();
    if(!setup && !/^\d{4,6}$/.test(currentPin)){return;}
    if(setup||change){
      if(!/^\d{4,6}$/.test(newPin)){return;}
      if(newPin!==confirmPin){return;}
    }
    await onSubmit({currentPin,newPin});
  };
  return <div className="auth-shell"><div className="auth-card pin-card">
    <div className="brand auth-brand"><div className="brand-mark">247</div><div><b>MyFinance</b><small>Khóa riêng trên thiết bị này</small></div></div>
    <div className="auth-symbol"><LockKeyhole size={25}/></div>
    <h1>{setup?"Tạo mã PIN":change?"Đổi mã PIN":"Mở khóa MyFinance"}</h1>
    <p className="auth-intro">{setup?"Tạo mã PIN từ 4–6 chữ số. Những lần mở ứng dụng trên thiết bị này sẽ yêu cầu mã PIN.":change?"Nhập mã PIN hiện tại rồi tạo mã mới.":"Phiên đăng nhập vẫn được bảo lưu. Nhập mã PIN để tiếp tục."}</p>
    <form onSubmit={submit}>
      {!setup&&<label>{change?"Mã PIN hiện tại":"Mã PIN"}<div className="auth-input"><LockKeyhole size={17}/><input type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={currentPin} onChange={e=>setCurrentPin(e.target.value.replace(/\D/g,""))} placeholder="4–6 chữ số" required/></div></label>}
      {(setup||change)&&<><label>{change?"Mã PIN mới":"Tạo mã PIN"}<div className="auth-input"><LockKeyhole size={17}/><input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={newPin} onChange={e=>setNewPin(e.target.value.replace(/\D/g,""))} placeholder="4–6 chữ số" required/></div></label><label>Nhập lại mã PIN<div className="auth-input"><LockKeyhole size={17}/><input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={confirmPin} onChange={e=>setConfirmPin(e.target.value.replace(/\D/g,""))} placeholder="Nhập lại mã PIN" required/></div></label></>}
      {error&&<div className="auth-message">{error}</div>}
      <button className="primary-btn full" disabled={busy}>{busy?<LoaderCircle className="spin"/>:null}{setup?"Lưu mã PIN":change?"Đổi mã PIN":"Mở khóa"}</button>
      {change&&<button type="button" className="auth-switch" onClick={onCancel}>Hủy</button>}
    </form>
    <small className="auth-foot">Mã PIN được băm bằng PBKDF2 và lưu cục bộ trên thiết bị; không thay thế mật khẩu tài khoản.</small>
  </div></div>;
}

function AuthScreen() {
  const [mode,setMode] = useState("login");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const submit = async e => {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      if (mode === "signup") {
        const {data,error} = await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:window.location.origin+window.location.pathname}});
        if(error) throw error;
        setMessage(data.session ? "Tạo tài khoản thành công." : "Đã gửi email xác nhận. Hãy mở email để kích hoạt tài khoản rồi đăng nhập.");
      } else {
        const {error} = await supabase.auth.signInWithPassword({email:email.trim(),password});
        if(error) throw error;
      }
    } catch(err) { setMessage(err.message || "Không thể xác thực. Vui lòng thử lại."); }
    finally { setBusy(false); }
  };
  return <div className="auth-shell"><div className="auth-card"><div className="brand auth-brand"><div className="brand-mark">247</div><div><b>MyFinance</b><small>Quản lý tài chính cá nhân</small></div></div><div className="auth-symbol"><LockKeyhole size={25}/></div><h1>{mode==="login"?"Đăng nhập":"Tạo tài khoản"}</h1><p className="auth-intro">Dữ liệu tài chính được lưu trong tài khoản riêng của bạn, không công khai trên GitHub.</p><form onSubmit={submit}><label>Email<div className="auth-input"><Mail size={17}/><input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="email@example.com"/></div></label><label>Mật khẩu<div className="auth-input"><LockKeyhole size={17}/><input type="password" autoComplete={mode==="login"?"current-password":"new-password"} minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Tối thiểu 8 ký tự"/></div></label><button className="primary-btn full" disabled={busy}>{busy?<LoaderCircle className="spin"/>:null}{mode==="login"?"Đăng nhập":"Tạo tài khoản"}</button></form>{message&&<div className="auth-message">{message}</div>}<button className="auth-switch" onClick={()=>{setMode(mode==="login"?"signup":"login");setMessage("");}}>{mode==="login"?"Chưa có tài khoản? Đăng ký":"Đã có tài khoản? Đăng nhập"}</button><small className="auth-foot">Kết nối riêng · Mã hóa khi truyền tải · Phân quyền theo tài khoản</small></div></div>;
}

export default function App() {
  const [session,setSession] = useState(null);
  const [authChecked,setAuthChecked] = useState(false);
  const [data,setData] = useState({transactions:[],accounts:ACCOUNT_NAMES});
  const [cloudReady,setCloudReady] = useState(false);
  const [accountOpeningBalances,setAccountOpeningBalances] = useState({});
  const [categoryRows,setCategoryRows] = useState([]);
  const [categoryForm,setCategoryForm] = useState({id:"",name:"",kind:"expense"});
  const [categoryBusy,setCategoryBusy] = useState(false);
  const [reminders,setReminders] = useState([]);
  const [showReminderForm,setShowReminderForm] = useState(false);
  const [editingReminder,setEditingReminder] = useState(null);
  const [reminderBusy,setReminderBusy] = useState(false);
  const [reminderForm,setReminderForm] = useState({title:"",note:"",date:new Date().toLocaleDateString("en-CA"),time:"08:00",recurrence:"",type:"general",person:"",amount:""});
  const [showTotalBalance,setShowTotalBalance] = useState(false);
  const [cloudBusy,setCloudBusy] = useState(false);
  const [cloudMessage,setCloudMessage] = useState("");
  const [tab,setTab] = useState("home");
  const [stockQuotes,setStockQuotes] = useState({});
  const [stockBusy,setStockBusy] = useState(false);
  const [stockError,setStockError] = useState("");
  const [stockAsOf,setStockAsOf] = useState("");
  const [stockSymbols,setStockSymbols] = useState(["ACB","VCB"]);
  const [stockSymbolsReady,setStockSymbolsReady] = useState(false);
  const [stockInput,setStockInput] = useState("");
  const [selectedStock,setSelectedStock] = useState("");
  const [stockHistory,setStockHistory] = useState([]);
  const [stockHistoryBusy,setStockHistoryBusy] = useState(false);
  const [stockHistoryError,setStockHistoryError] = useState("");
  const [stockRange,setStockRange] = useState("1M");
  const [stockChartType,setStockChartType] = useState("line");
  const [query,setQuery] = useState("");
  const [period,setPeriod] = useState("all");
  const [showForm,setShowForm] = useState(false);
  const [showImport,setShowImport] = useState(false);
  const [showWalletForm,setShowWalletForm] = useState(false);
  const [walletForm,setWalletForm] = useState({name:"",type:"bank",opening:"0"});
  const [walletBusy,setWalletBusy] = useState(false);
  const [toast,setToastState] = useState("");
  const setToast = message => {
    setToastState(message);
    if (!message) return;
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
  const [selectedWallet,setSelectedWallet] = useState("");
  const [walletOrder,setWalletOrder] = useState([]);
  const walletHoldTimer = useRef(null);
  const walletHoldTriggered = useRef(false);
  const [form,setForm] = useState({date:new Date().toISOString().slice(0,10),amount:"",kind:"expense",wallet:"ACB",category:"Ăn uống",note:"",counterparty:""});
  const fileRef = useRef(null);
  const transactions = data.transactions || [];
  const loadStockHistory = async (symbol, range="1M") => {
    const ranges={"1D":{interval:"5m",limit:80},"1W":{interval:"1h",limit:120},"1M":{interval:"1d",limit:30},"3M":{interval:"1d",limit:65},"6M":{interval:"1d",limit:130},"1Y":{interval:"1d",limit:250}};
    const selected=ranges[range]||ranges["1M"];
    setStockHistoryBusy(true);setStockHistoryError("");setStockHistory([]);
    try{const {data:result,error}=await supabase.functions.invoke("mf-stock-quotes",{body:{action:"history",symbol,interval:selected.interval,limit:selected.limit}});if(error)throw error;if(result?.error)throw new Error(result.error);if(!Array.isArray(result?.bars)||!result.bars.length)throw new Error("Nguồn chưa trả về dữ liệu đồ thị cho mã "+symbol+".");setStockHistory(result.bars);}catch(e){setStockHistoryError(e?.message||"Không tải được lịch sử giá.");}finally{setStockHistoryBusy(false);}
  };
  const openStockChart = symbol => {setSelectedStock(symbol);setStockRange("1M");loadStockHistory(symbol,"1M");};
  const refreshStockQuotes = async () => {
    if (!session?.user?.id || stockBusy) return;
    setStockBusy(true); setStockError("");
    try {
      const symbols=stockSymbols;
      if(!symbols.length){setStockQuotes({});setStockAsOf("");return;}
      const {data:result,error} = await supabase.functions.invoke("mf-stock-quotes",{body:{symbols}});
      if(error) throw error;
      if(result?.error) throw new Error(result.error);
      const quotes=result?.quotes||{};
      if(!symbols.some(symbol=>quotes[symbol])) throw new Error("Nguồn dữ liệu chưa trả về giá cho các mã đang theo dõi. Bạn thử làm mới sau.");
      setStockQuotes(quotes);
      setStockAsOf(result?.asOf||result?.fetchedAt||new Date().toISOString());
    } catch(e) {
      setStockError(e?.message||"Không kết nối được nguồn giá chứng khoán.");
    } finally { setStockBusy(false); }
  };

  useEffect(()=>{
    if(!isSupabaseConfigured){setAuthChecked(true);return;}
    let alive=true;
    supabase.auth.getSession().then(({data:{session}})=>{if(alive){setSession(session);setAuthChecked(true);}});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);});
    return ()=>{alive=false;subscription.unsubscribe();};
  },[]);

  useEffect(()=>{
    if(session?.user?.id){try{localStorage.removeItem(pinStorageKey(session.user.id));}catch{}}
  },[session?.user?.id]);

  useEffect(()=>{
    let alive=true;
    const load=async()=>{
      if(!session?.user?.id){setCloudReady(false);setData({transactions:[],accounts:ACCOUNT_NAMES});setReminders([]);return;}
      setCloudBusy(true);setCloudMessage("");
      const [a,t,c,r]=await Promise.all([
        supabase.from("mf_accounts").select("*").eq("user_id",session.user.id).order("name"),
        supabase.from("mf_transactions").select("*").eq("user_id",session.user.id).order("occurred_at",{ascending:false}).range(0,9999),
        supabase.from("mf_categories").select("id,user_id,original_name,canonical_name,group_name,flow_type,is_system").order("canonical_name"),
        supabase.from("mf_reminders").select("*").eq("user_id",session.user.id).order("due_at")
      ]);
      if(!alive)return;
      if(a.error||t.error||c.error||r.error){setCloudMessage(a.error?.message||t.error?.message||c.error?.message||r.error?.message||"Không tải được dữ liệu.");setCloudBusy(false);return;}
      const accounts=a.data||[];
      setCategoryRows(c.data||[]);
      setReminders(r.data||[]);
      setAccountOpeningBalances(Object.fromEntries(accounts.map(x=>[x.name,Number(x.opening_balance)||0])));
      const tx=(t.data||[]).map(x=>({id:x.id,date:x.occurred_at,amount:Number(x.amount),currency:x.currency,wallet:accounts.find(a=>a.id===x.account_id)?.name||"Chưa xác định",category:x.canonical_category||"Chưa phân loại",originalCategory:x.original_category||"",canonicalGroup:x.canonical_group||"Cần rà soát",note:x.note||"",raw:x.original_data||{},duplicateFlag:x.duplicate_flag||"",reviewFlag:x.review_flag||"",flowType:x.flow_type,raw:{...(x.original_data||{}),flowType:x.flow_type}}));
      setData({transactions:tx,accounts:accounts.length?accounts.map(x=>x.name):ACCOUNT_NAMES});
      setCloudReady(true);setCloudBusy(false);
    };
    load();
    return ()=>{alive=false;};
  },[session?.user?.id]);

  useEffect(()=>{if(session?.user?.id&&cloudReady)localStorage.setItem(cacheKey(session.user.id),JSON.stringify(data));},[data,session?.user?.id,cloudReady]);
  useEffect(()=>{if(!session?.user?.id)return;try{const saved=JSON.parse(localStorage.getItem(`myfinance247.wallet-order.${session.user.id}`)||"[]");if(Array.isArray(saved))setWalletOrder(saved);}catch{}},[session?.user?.id]);
  useEffect(()=>{if(session?.user?.id&&walletOrder.length)localStorage.setItem(`myfinance247.wallet-order.${session.user.id}`,JSON.stringify(walletOrder));},[walletOrder,session?.user?.id]);
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(""),3000);return()=>clearTimeout(t);},[toast]);
  useEffect(()=>{if(!session?.user?.id)return;setStockSymbolsReady(false);try{const saved=JSON.parse(localStorage.getItem(`myfinance247.stock-symbols.${session.user.id}`)||"null");setStockSymbols(Array.isArray(saved)?saved.filter(x=>typeof x==="string"&&/^[A-Z0-9]{2,6}$/.test(x)).slice(0,20):["ACB","VCB"]);}catch{setStockSymbols(["ACB","VCB"]);}setStockSymbolsReady(true);},[session?.user?.id]);
  useEffect(()=>{if(tab==="stocks"&&session?.user?.id&&stockSymbolsReady)refreshStockQuotes();},[tab,session?.user?.id,stockSymbols,stockSymbolsReady]);
  const saveStockSymbols = symbols=>{const next=[...new Set(symbols.map(x=>String(x).trim().toUpperCase()).filter(x=>/^[A-Z0-9]{2,6}$/.test(x)))].slice(0,20);setStockSymbols(next);try{if(session?.user?.id)localStorage.setItem(`myfinance247.stock-symbols.${session.user.id}`,JSON.stringify(next));}catch{}setStockQuotes({});setStockAsOf("");setStockError("");};
  const addStockSymbol = e=>{e.preventDefault();const symbol=stockInput.trim().toUpperCase();if(!/^[A-Z0-9]{2,6}$/.test(symbol)){setToast("Mã cổ phiếu gồm 2–6 ký tự chữ hoặc số.");return;}if(stockSymbols.includes(symbol)){setToast("Mã này đã có trong danh sách.");return;}if(stockSymbols.length>=20){setToast("Danh sách tối đa 20 mã.");return;}saveStockSymbols([...stockSymbols,symbol]);setStockInput("");};

  const visible=useMemo(()=>{
    const q=query.trim().toLocaleLowerCase("vi");
    return transactions.filter(t=>{
      const d=new Date(t.date),now=new Date();
      const inPeriod=period==="all"||(period==="month"&&d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear())||(period==="year"&&d.getFullYear()===now.getFullYear());
      return inPeriod&&(!q||[t.note,t.category,t.originalCategory,t.wallet,String(t.amount)].join(" ").toLocaleLowerCase("vi").includes(q));
    }).sort((a,b)=>new Date(b.date)-new Date(a.date));
  },[transactions,query,period]);
  const totals=useMemo(()=>transactions.reduce((a,t)=>{const kind=classify(t);if(kind==="income")a.income+=Math.abs(Number(t.amount)||0);if(kind==="expense")a.expense+=Math.abs(Number(t.amount)||0);if(kind==="transfer")a.transfer+=Math.abs(Number(t.amount)||0);return a;},{income:0,expense:0,transfer:0}),[transactions]);
  const reviewCount=transactions.filter(t=>t.reviewFlag||t.duplicateFlag||classify(t)==="review").length;
  const byWallet=useMemo(()=>(data.accounts||ACCOUNT_NAMES).map(name=>({name,net:(Number(accountOpeningBalances[name])||0)+transactions.filter(t=>t.wallet===name).reduce((s,t)=>s+(Number(t.amount)||0),0),opening:Number(accountOpeningBalances[name])||0,count:transactions.filter(t=>t.wallet===name).length})),[data,transactions,accountOpeningBalances]);
  const orderedWallets=useMemo(()=>{const rank=new Map(walletOrder.map((name,i)=>[name,i]));return [...byWallet].sort((a,b)=>(rank.get(a.name)??9999)-(rank.get(b.name)??9999)||a.name.localeCompare(b.name,"vi"));},[byWallet,walletOrder]);
  const moveWallet=(name,delta)=>{const names=orderedWallets.map(w=>w.name);const i=names.indexOf(name),j=i+delta;if(i<0||j<0||j>=names.length)return;[names[i],names[j]]=[names[j],names[i]];setWalletOrder(names);};
  const startWalletHold=name=>{walletHoldTriggered.current=false;clearTimeout(walletHoldTimer.current);walletHoldTimer.current=setTimeout(()=>{walletHoldTriggered.current=true;setSelectedWallet(name);},500);};
  const endWalletHold=()=>clearTimeout(walletHoldTimer.current);
  const loanBalances=useMemo(()=>transactions.reduce((a,t)=>{const k=t.flowType||t.raw?.flowType;const n=Math.abs(Number(t.amount)||0);if(k==="loan_out")a.receivable+=n;if(k==="loan_collect")a.receivable-=n;if(k==="loan_in")a.payable+=n;if(k==="loan_repay")a.payable-=n;return a;},{receivable:0,payable:0}),[transactions]);
  const totalAssets=useMemo(()=>byWallet.reduce((sum,w)=>sum+w.net,0)+loanBalances.receivable-loanBalances.payable,[byWallet,loanBalances]);

  const saveRows=async(rows,batchId=null)=>{
    const userId=session.user.id;
    const names=[...new Set(rows.map(t=>t.wallet||"Chưa xác định"))];
    const accountRows=names.map(name=>({user_id:userId,name,account_type:/chứng khoán/i.test(name)?"investment":/tiết kiệm/i.test(name)?"savings":/bank|acb|vietin/i.test(name)?"bank":"cash"}));
    const {data:accounts,error:accountError}=await supabase.from("mf_accounts").upsert(accountRows,{onConflict:"user_id,name"}).select("id,name");
    if(accountError)throw accountError;
    const accountByName=new Map((accounts||[]).map(a=>[a.name,a.id]));
    const {data:cats,error:catError}=await supabase.from("mf_categories").select("id,original_name,canonical_name,group_name,flow_type");
    if(catError)throw catError;
    const catByOriginal=new Map((cats||[]).filter(c=>c.original_name).map(c=>[c.original_name,c]));
    const payload=rows.map(t=>{
      const c=catByOriginal.get(t.originalCategory)|| (cats||[]).find(x=>x.canonical_name===t.category);
      return {id:t.id,user_id:userId,account_id:accountByName.get(t.wallet||"Chưa xác định")||null,occurred_at:parseDate(t.date).toISOString(),amount:Number(t.amount)||0,currency:t.currency||"VND",flow_type:t.flowType||classify(t),category_id:c?.id||null,original_category:t.originalCategory||null,canonical_category:t.category||c?.canonical_name||"Chưa phân loại",canonical_group:t.canonicalGroup||c?.group_name||"Cần rà soát",note:t.note||"",excluded_from_reports:!["income","expense"].includes(classify(t)),duplicate_flag:t.duplicateFlag||null,review_flag:t.reviewFlag||null,source_name:t.sourceName||null,source_row_number:t.sourceIndex??null,original_data:t.raw||{},import_batch_id:batchId};
    });
    for(let i=0;i<payload.length;i+=250){
      const {error}=await supabase.from("mf_transactions").upsert(payload.slice(i,i+250),{onConflict:"id"});
      if(error)throw error;
    }
    return names;
  };

  const saveQrPayment=async record=>{
    const selected=categoryRows.find(x=>x.canonical_name===record.category&&x.flow_type==="expense");
    const item={id:record.id,date:new Date(record.date).toISOString(),amount:-Math.abs(Number(record.amount)||0),currency:"VND",wallet:record.wallet,category:record.category,originalCategory:selected?.original_name||record.category,canonicalGroup:selected?.group_name||"Chi tiêu",note:record.note||("Chuyển khoản QR · "+(record.recipient||record.account||"")),flowType:"expense",raw:{source:"VietQR",recipient:record.recipient||"",account:record.account||"",bankBin:record.bankBin||""}};
    await saveRows([item]);
    setData(d=>({...d,transactions:[...d.transactions,item],accounts:[...new Set([...(d.accounts||ACCOUNT_NAMES),item.wallet])]}));
    setToast("Đã ghi nhận khoản chi chuyển khoản QR.");
  };

  const addTx=async()=>{
    const amount=Math.abs(Number(form.amount));
    if(!amount||!form.date){setToast("Vui lòng nhập ngày và số tiền.");return;}
    const selected=categoryRows.find(x=>x.canonical_name===form.category && x.flow_type===form.kind);
    const loanKinds=["loan_out","loan_collect","loan_in","loan_repay"];
    const flowType=loanKinds.includes(form.kind)?form.kind:null;
    const signedAmount=["expense","loan_out","loan_repay"].includes(form.kind)?-amount:amount;
    const loanLabel={loan_out:"Cho vay",loan_collect:"Thu hồi nợ",loan_in:"Đi vay",loan_repay:"Trả nợ"}[form.kind];
    const item={id:keyId(),date:new Date(form.date+"T12:00:00").toISOString(),amount:signedAmount,currency:"VND",wallet:form.wallet,category:loanLabel||form.category,originalCategory:loanLabel||selected?.original_name||form.category,canonicalGroup:flowType?"Vay và trả nợ":(selected?.group_name|| (form.kind==="income"?"Thu nhập":"Chi tiêu")),note:form.note|| (loanLabel?loanLabel+" · "+form.counterparty:""),raw:{flowType,counterparty:form.counterparty},flowType,reviewFlag:""};
    try{setCloudBusy(true);await saveRows([item]);setData(d=>({...d,transactions:[...d.transactions,item],accounts:[...new Set([...d.accounts,item.wallet])]}));setShowForm(false);setForm(f=>({...f,amount:"",note:"",counterparty:"",kind:"expense"}));setToast("Đã lưu giao dịch lên đám mây.");}
    catch(e){setToast("Chưa lưu được: "+(e.message||"Lỗi kết nối"));}finally{setCloudBusy(false);}
  };

  const importFile=async file=>{
    if(!file)return;
    try{
      const XLSX=await import("xlsx");const buf=await file.arrayBuffer();const wb=XLSX.read(buf,{type:"array",cellDates:true,cellFormula:false,cellHTML:false});
      const sheetName=wb.SheetNames.find(n=>n==="Giao dịch - giữ nguyên")||wb.SheetNames[0];
      const rows=XLSX.utils.sheet_to_json(wb.Sheets[sheetName],{defval:"",raw:true});
      const imported=rows.map(normalizeRow);
      if(!window.confirm("Tệp có "+imported.length.toLocaleString("vi-VN")+" dòng. MyFinance sẽ giữ nguyên tất cả, kể cả giao dịch nghi trùng. Tiếp tục nhập lên tài khoản riêng của bạn?"))return;
      const seen=new Set(transactions.map(t=>[t.date,t.amount,t.wallet,t.originalCategory,t.note].join("|")));
      let duplicates=0;
      imported.forEach(t=>{const sig=[t.date,t.amount,t.wallet,t.originalCategory,t.note].join("|");if(seen.has(sig)){duplicates++;t.duplicateFlag=t.duplicateFlag||"Nghi trùng – cần đối chiếu";}else seen.add(sig);});
      setCloudBusy(true);
      const {data:batch,error:batchError}=await supabase.from("mf_import_batches").insert({user_id:session.user.id,file_name:file.name,imported_count:imported.length,review_count:imported.filter(t=>t.reviewFlag).length,duplicate_count:duplicates,metadata:{sheet:sheetName}}).select("id").single();
      if(batchError)throw batchError;
      await saveRows(imported,batch.id);
      setData(d=>({...d,transactions:[...d.transactions,...imported],accounts:[...new Set([...d.accounts,...imported.map(t=>t.wallet).filter(Boolean)])]}));
      setToast("Đã đồng bộ "+imported.length.toLocaleString("vi-VN")+" giao dịch. "+duplicates+" dòng nghi trùng được giữ lại, không tự xóa.");
      setShowImport(false);
    }catch(e){setToast("Nhập chưa hoàn tất: "+(e.message||"Lỗi đọc tệp hoặc kết nối"));}
    finally{setCloudBusy(false);}
  };

  const exportData=async()=>{
    const XLSX=await import("xlsx");
    const preserved=transactions.map(t=>Object.keys(t.raw||{}).length?({...t.raw,"Danh Mục Chuẩn":t.category,"Nhóm Chuẩn":t.canonicalGroup,"Cờ trùng dữ liệu":t.duplicateFlag||"","Cờ rà soát danh mục":t.reviewFlag||""}):({"Thời Gian":t.date,"Số Tiền":t.amount,"Đơn Vị Tiền":t.currency||"VND","Ví":t.wallet,"Danh Mục":t.originalCategory||t.category,"Ghi Chú":t.note,"Danh Mục Chuẩn":t.category,"Nhóm Chuẩn":t.canonicalGroup,"Cờ trùng dữ liệu":t.duplicateFlag||"","Cờ rà soát danh mục":t.reviewFlag||""}));
    const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(preserved), "Giao dịch - giữ nguyên");XLSX.writeFile(wb,"MyFinance-sao-luu-"+new Date().toISOString().slice(0,10)+".xlsx");
  };
  const saveWallet=async()=>{const name=walletForm.name.trim();const opening=Number(walletForm.opening)||0;if(!name){setToast("Nhập tên ví.");return;}if((data.accounts||[]).some(x=>x.toLocaleLowerCase("vi")===name.toLocaleLowerCase("vi"))){setToast("Tên ví đã tồn tại.");return;}setWalletBusy(true);try{const {data:created,error}=await supabase.from("mf_accounts").insert({user_id:session.user.id,name,account_type:walletForm.type,opening_balance:opening,opening_balance_date:new Date().toLocaleDateString("en-CA")}).select("*").single();if(error)throw error;setData(d=>({...d,accounts:[...(d.accounts||[]),created.name]}));setAccountOpeningBalances(v=>({...v,[created.name]:Number(created.opening_balance)||0}));setWalletOrder(v=>[...v,created.name]);setWalletForm({name:"",type:"bank",opening:"0"});setShowWalletForm(false);setToast("Đã thêm ví mới.");}catch(e){setToast("Không thêm được ví: "+(e.message||"Lỗi"));}finally{setWalletBusy(false);}};
  const deleteWallet=async name=>{const ok=window.confirm("Xóa ví “"+name+"”? Chỉ xóa được khi ví chưa có giao dịch. Ví có lịch sử sẽ được giữ để bảo toàn dữ liệu.");if(!ok)return;setWalletBusy(true);try{const {data:account,error:findError}=await supabase.from("mf_accounts").select("id").eq("user_id",session.user.id).eq("name",name).maybeSingle();if(findError)throw findError;if(!account){throw new Error("Không tìm thấy ví.");}const {count,error:countError}=await supabase.from("mf_transactions").select("id",{count:"exact",head:true}).eq("user_id",session.user.id).eq("account_id",account.id);if(countError)throw countError;if((count||0)>0){setToast("Ví đang có "+count+" giao dịch. Không xóa để tránh mất lịch sử.");return;}const {error}=await supabase.from("mf_accounts").delete().eq("id",account.id).eq("user_id",session.user.id);if(error)throw error;setData(d=>({...d,accounts:(d.accounts||[]).filter(x=>x!==name)}));setAccountOpeningBalances(v=>{const n={...v};delete n[name];return n;});setWalletOrder(v=>v.filter(x=>x!==name));setToast("Đã xóa ví.");}catch(e){setToast("Không xóa được ví: "+(e.message||"Lỗi"));}finally{setWalletBusy(false);}};
  const saveCategory=async()=>{const name=categoryForm.name.trim();if(!name){setToast("Nhập tên danh mục.");return;}setCategoryBusy(true);try{const payload={user_id:session.user.id,original_name:name,canonical_name:name,group_name:categoryForm.kind==="income"?"Thu nhập":"Chi tiêu",flow_type:categoryForm.kind,is_system:false};let result;if(categoryForm.id){result=await supabase.from("mf_categories").update(payload).eq("id",categoryForm.id).eq("user_id",session.user.id).select().single();}else{result=await supabase.from("mf_categories").insert(payload).select().single();}if(result.error)throw result.error;setCategoryRows(rows=>categoryForm.id?rows.map(x=>x.id===categoryForm.id?result.data:x):[...rows,result.data]);setCategoryForm({id:"",name:"",kind:"expense"});setToast("Đã lưu danh mục.");}catch(e){setToast("Không lưu được danh mục: "+(e.message||"Lỗi"));}finally{setCategoryBusy(false);}};
  const deleteCategory=async id=>{if(!window.confirm("Xóa danh mục này khỏi danh sách? Giao dịch cũ vẫn được giữ nguyên."))return;setCategoryBusy(true);try{const {data:archived,error}=await supabase.from("mf_categories").update({flow_type:"review",group_name:"Danh mục đã ẩn"}).eq("id",id).eq("user_id",session.user.id).select().single();if(error)throw error;setCategoryRows(rows=>rows.map(x=>x.id===id?archived:x));if(categoryForm.id===id)setCategoryForm({id:"",name:"",kind:"expense"});setToast("Đã xóa danh mục.");}catch(e){setToast("Không xóa được danh mục: "+(e.message||"Lỗi"));}finally{setCategoryBusy(false);}};
  const saveReminder=async()=>{if(!reminderForm.title.trim()||!reminderForm.date){setToast("Nhập tiêu đề và ngày hẹn.");return;}setReminderBusy(true);try{const dueAt=new Date(reminderForm.date+"T"+(reminderForm.time||"08:00")+":00").toISOString();const payload={user_id:session.user.id,title:reminderForm.title.trim(),note:reminderForm.note.trim()||null,due_at:dueAt,recurrence_days:(reminderForm.recurrence==="custom"?reminderForm.customRecurrence:reminderForm.recurrence)?Number(reminderForm.recurrence==="custom"?reminderForm.customRecurrence:reminderForm.recurrence):null,reminder_type:reminderForm.type,person:reminderForm.person.trim()||null,amount:reminderForm.amount?Number(reminderForm.amount):null,status:"active"};let result;if(editingReminder){result=await supabase.from("mf_reminders").update(payload).eq("id",editingReminder.id).eq("user_id",session.user.id).select().single();}else{result=await supabase.from("mf_reminders").insert(payload).select().single();}if(result.error)throw result.error;setReminders(rows=>editingReminder?rows.map(x=>x.id===editingReminder.id?result.data:x):[...rows,result.data].sort((a,b)=>new Date(a.due_at)-new Date(b.due_at)));setShowReminderForm(false);setEditingReminder(null);setToast("Đã lưu lịch hẹn.");}catch(e){setToast("Không lưu được lịch: "+(e.message||"Lỗi"));}finally{setReminderBusy(false);}};
  const openNewReminder=()=>{setEditingReminder(null);setReminderForm({title:"",note:"",date:new Date().toLocaleDateString("en-CA"),time:"08:00",recurrence:"",type:"general",person:"",amount:""});setShowReminderForm(true);};
  const editReminder=r=>{setEditingReminder(r);const d=new Date(r.due_at);setReminderForm({title:r.title||"",note:r.note||"",date:new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10),time:d.toTimeString().slice(0,5),recurrence:r.recurrence_days?String(r.recurrence_days):"",type:r.reminder_type||"general",person:r.person||"",amount:r.amount?String(r.amount):""});setShowReminderForm(true);};
  const completeReminder=async r=>{setReminderBusy(true);try{if(r.recurrence_days){const next=new Date(r.due_at);do{next.setDate(next.getDate()+Number(r.recurrence_days));}while(next<=new Date());const {data:updated,error}=await supabase.from("mf_reminders").update({due_at:next.toISOString(),last_completed_at:new Date().toISOString()}).eq("id",r.id).eq("user_id",session.user.id).select().single();if(error)throw error;setReminders(rows=>rows.map(x=>x.id===r.id?updated:x));setToast("Đã hoàn thành kỳ này. Lịch tiếp theo đã được tạo.");}else{const {data:updated,error}=await supabase.from("mf_reminders").update({status:"completed",last_completed_at:new Date().toISOString()}).eq("id",r.id).eq("user_id",session.user.id).select().single();if(error)throw error;setReminders(rows=>rows.map(x=>x.id===r.id?updated:x));setToast("Đã hoàn thành lịch hẹn.");}}catch(e){setToast("Chưa cập nhật được: "+(e.message||"Lỗi"));}finally{setReminderBusy(false);}};
  const deleteReminder=async r=>{if(!window.confirm("Xóa lịch hẹn này?"))return;setReminderBusy(true);try{const {error}=await supabase.from("mf_reminders").delete().eq("id",r.id).eq("user_id",session.user.id);if(error)throw error;setReminders(rows=>rows.filter(x=>x.id!==r.id));setToast("Đã xóa lịch hẹn.");}catch(e){setToast("Không xóa được: "+(e.message||"Lỗi"));}finally{setReminderBusy(false);}};
  const dueReminders=reminders.filter(r=>r.status==="active"&&new Date(r.due_at)<=new Date());
  const signOut=async()=>{await supabase.auth.signOut();setCloudReady(false);setReminders([]);setCategoryRows([]);setAccountOpeningBalances({});setShowTotalBalance(false);setData({transactions:[],accounts:ACCOUNT_NAMES});};
      const nav=[["home","Tổng quan",Home],["transactions","Giao dịch",ArrowLeftRight],["wallets","Ví tiền",Wallet],["stocks","Chứng khoán",TrendingUp],["payment","Thanh toán",Banknote],["settings","Cài đặt",Settings]];
  const openImport=()=>setShowImport(true);

  if(!isSupabaseConfigured)return <div className="auth-shell"><div className="auth-card"><div className="brand auth-brand"><div className="brand-mark">247</div><div><b>MyFinance</b><small>Quản lý tài chính cá nhân</small></div></div><h1>Chưa cấu hình máy chủ</h1><p className="auth-intro">Website đã được dựng nhưng cần URL và Publishable Key của Supabase trong biến môi trường để bật đăng nhập và đồng bộ.</p></div></div>;
  if(!authChecked)return <div className="auth-shell"><LoaderCircle className="spin"/></div>;
  if(!session)return <AuthScreen/>;
  if(!cloudReady)return <div className="auth-shell"><div className="sync-strip"><LoaderCircle className="spin" size={16}/> Đang tải dữ liệu riêng của bạn...</div></div>;

  return <div className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-mark">247</div><div><b>MyFinance</b><small>Quản lý tài chính cá nhân</small></div></div><div className={`topbar-sync ${cloudMessage?"is-warning":""}`}>{cloudBusy?<><LoaderCircle className="spin" size={14}/><span>Đang đồng bộ</span></>:cloudMessage?<><Cloud size={14}/><span>Chưa đồng bộ</span></>:<><Cloud size={14}/><span>Đã đồng bộ</span></>}</div></header>
    <main className="content">
      {cloudMessage&&<div className="notice-card"><Cloud size={20}/><div><b>Chưa kết nối được dữ liệu đám mây</b><p>{cloudMessage}</p></div></div>}
      {cloudBusy&&<div className="sync-strip"><LoaderCircle className="spin" size={15}/> Đang đồng bộ dữ liệu...</div>}
      {tab==="home"&&<><section className="welcome"><div><span className="eyebrow">TỔNG QUAN TÀI CHÍNH</span><h1>Xin chào!</h1><p>Theo dõi dòng tiền của bạn mỗi ngày.</p></div><div className="welcome-art"><Activity size={32}/></div></section>
        <div className="balance-card"><div className="balance-head"><span>Tổng tiền hiện có</span><span className="secure"><ShieldCheck size={14}/> Riêng tư</span></div><div className="balance-amount-row"><strong>{showTotalBalance?money(totalAssets):"******** ₫"}</strong><button type="button" className="balance-visibility" onClick={()=>setShowTotalBalance(v=>!v)} aria-label={showTotalBalance?"Ẩn tổng tiền":"Hiện tổng tiền"} title={showTotalBalance?"Ẩn tổng tiền":"Hiện tổng tiền"}>{showTotalBalance?<EyeOff size={21}/>:<Eye size={21}/>}</button></div><div className="balance-foot"><span><ArrowDownLeft size={15}/> Thu {money(totals.income)}</span><span><ArrowUpRight size={15}/> Chi {money(totals.expense)}</span></div></div>
        <div className="stats-grid"><Stat label="Tổng thu" value={money(totals.income)} icon={ArrowDownLeft} tone="green" sub="Theo giao dịch đã nhập"/><Stat label="Tổng chi" value={money(totals.expense)} icon={ArrowUpRight} tone="orange" sub="Theo giao dịch đã nhập"/></div>
        <div className="section-head"><h2>Thao tác nhanh</h2></div><div className="quick-grid"><button onClick={()=>setShowForm(true)}><span className="quick-icon green"><Plus/></span><b>Thêm giao dịch</b></button><button onClick={openNewReminder}><span className="quick-icon orange"><Bell/></span><b>Lịch hẹn</b></button><button onClick={()=>setTab("reports")}><span className="quick-icon purple"><BarChart3/></span><b>Xem báo cáo</b></button></div>
        {dueReminders.length>0&&<><div className="section-head"><h2><Bell size={17}/> Đến lịch cần nhớ</h2><span className="count-pill">{dueReminders.length}</span></div><div className="reminder-list">{dueReminders.map(r=><div className="reminder-card due" key={r.id}><div className="reminder-main"><b>{r.title}</b><small>{dateLabel(r.due_at)} · {r.person||r.note||"Đến hạn"}</small>{r.amount? <strong>{money(r.amount)}</strong>:null}</div><div className="reminder-actions"><button className="text-btn" onClick={()=>editReminder(r)}>Sửa</button><button className="primary-btn" disabled={reminderBusy} onClick={()=>completeReminder(r)}>{r.recurrence_days?"Xong kỳ này":"Hoàn thành"}</button></div></div>)}</div></>}
        <div className="section-head"><h2>Lịch sắp tới</h2><button className="text-btn" onClick={()=>{setTab("reminders");}}>Xem tất cả</button></div><div className="reminder-list">{reminders.filter(r=>r.status==="active"&&new Date(r.due_at)>new Date()).slice(0,3).map(r=><div className="reminder-card" key={r.id}><div className="reminder-main"><b>{r.title}</b><small>{dateLabel(r.due_at)} · {r.person||r.note||"Lịch hẹn"}</small></div><button className="text-btn" onClick={()=>editReminder(r)}>Sửa</button></div>)}</div>
        <div className="section-head"><h2>Giao dịch gần đây</h2><button className="text-btn" onClick={()=>setTab("transactions")}>Xem tất cả</button></div>
        {transactions.length===0?<Empty title="Chưa có giao dịch nào" desc="Tạo giao dịch đầu tiên để bắt đầu theo dõi tài chính."/>:<div className="tx-list">{[...transactions].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,5).map(t=><TransactionRow key={t.id} t={t}/>)}</div>}
      </>}
      {tab==="reminders"&&<><div className="page-title"><div><span className="eyebrow">NHẮC VIỆC CÁ NHÂN</span><h1>Lịch hẹn</h1></div><button className="round-primary" onClick={openNewReminder}><Plus/></button></div><div className="notice-card"><Bell size={20}/><div><b>Nhắc lịch ngay trên trang Tổng quan</b><p>Lịch đến hạn sẽ nổi bật khi bạn mở MyFinance. Lịch lặp lại sẽ tự chuyển sang kỳ tiếp theo khi bạn đánh dấu hoàn thành.</p></div></div>{reminders.filter(r=>r.status==="active").length?<div className="reminder-list">{reminders.filter(r=>r.status==="active").map(r=><div className={"reminder-card "+(new Date(r.due_at)<=new Date()?"due":"")} key={r.id}><div className="reminder-main"><b>{r.title}</b><small>{dateLabel(r.due_at)} · {new Date(r.due_at).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})} {r.recurrence_days?`· Lặp ${r.recurrence_days} ngày/lần`:"· Một lần"}</small>{r.person&&<small>Người liên quan: {r.person}</small>}{r.amount?<strong>{money(r.amount)}</strong>:null}{r.note&&<p>{r.note}</p>}</div><div className="reminder-actions"><button className="text-btn" onClick={()=>editReminder(r)}>Sửa</button><button className="primary-btn" disabled={reminderBusy} onClick={()=>completeReminder(r)}>Xong</button><button className="text-btn danger-text" onClick={()=>deleteReminder(r)}>Xóa</button></div></div>)}</div>:<Empty title="Chưa có lịch hẹn" desc="Thêm lịch góp họ, mua bán, đòi nợ hoặc việc cần nhớ." action={<button className="primary-btn" onClick={openNewReminder}>Thêm lịch hẹn</button>}/>}<div className="section-head"><h2>Đã hoàn thành</h2></div><div className="reminder-list">{reminders.filter(r=>r.status==="completed").slice(0,10).map(r=><div className="reminder-card completed" key={r.id}><div className="reminder-main"><b>{r.title}</b><small>Đã hoàn thành · {dateLabel(r.last_completed_at)}</small></div></div>)}</div></>}
      {tab==="transactions"&&<><div className="page-title"><div><span className="eyebrow">SỔ GIAO DỊCH</span><h1>Giao dịch</h1></div><button className="round-primary" onClick={()=>setShowForm(true)}><Plus/></button></div><div className="searchbar"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm nội dung, danh mục, ví..."/><Filter size={17}/></div><div className="chips">{[["all","Tất cả"],["month","Tháng này"],["year","Năm nay"]].map(([v,l])=><button key={v} className={period===v?"active":""} onClick={()=>setPeriod(v)}>{l}</button>)}</div><div className="list-summary"><span>{visible.length.toLocaleString("vi-VN")} giao dịch</span><span>Tổng cộng: {money(visible.reduce((s,t)=>s+(Number(t.amount)||0),0))}</span></div>{visible.length?<div className="tx-list">{visible.map(t=><TransactionRow key={t.id} t={t}/>)}</div>:<Empty title="Không tìm thấy giao dịch" desc="Thử thay đổi bộ lọc hoặc nhập dữ liệu từ Excel."/>}</>}
      {tab==="reports"&&<><div className="page-title"><div><span className="eyebrow">PHÂN TÍCH DÒNG TIỀN</span><h1>Báo cáo</h1></div><button className="text-btn" onClick={()=>setTab("settings")}>← Cài đặt</button></div><div className="report-card"><h3>Dòng tiền đã ghi nhận</h3><div className="report-total">{money(totals.income-totals.expense)}</div><div className="bar-row"><span>Thu nhập</span><div className="bar"><i style={{width:(totals.income+totals.expense?totals.income/(totals.income+totals.expense)*100:0)+"%"}}/></div><b>{money(totals.income)}</b></div><div className="bar-row"><span>Chi tiêu</span><div className="bar expense"><i style={{width:(totals.income+totals.expense?totals.expense/(totals.income+totals.expense)*100:0)+"%"}}/></div><b>{money(totals.expense)}</b></div><p className="muted-note">Không tính chuyển ví, gửi/rút tiết kiệm và điều chỉnh vào thu – chi.</p></div><div className="section-head"><h2>Danh mục cần rà soát</h2><span className="count-pill">{reviewCount}</span></div><div className="notice-card"><CircleHelp size={19}/><div><b>Kiểm tra trước khi chốt báo cáo</b><p>Các khoản chuyển tiền, nạp/rút, góp họ, lãi nhập vốn và giao dịch chưa phân loại cần được xác minh.</p></div></div><div className="section-head"><h2>Phân bổ theo danh mục</h2></div><div className="category-list">{Object.entries(transactions.reduce((a,t)=>{if(classify(t)==="expense")a[t.category]=(a[t.category]||0)+Math.abs(t.amount);return a;},{})).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([name,val])=><div className="category-row" key={name}><span>{name}</span><b>{money(val)}</b></div>)}</div></>}
      {tab==="wallets"&&<><div className="page-title"><div><span className="eyebrow">TÀI KHOẢN CỦA BẠN</span><h1>Ví tiền</h1></div></div><div className="notice-card"><Wallet size={20}/><div><b>Số dư tài khoản hiện tại</b><p>Được tính từ số dư ban đầu cộng/trừ các giao dịch phát sinh sau ngày thiết lập.</p></div></div>{orderedWallets.map((w,i)=><div className={`wallet-card ${selectedWallet===w.name?"wallet-card-selected":""}`} key={w.name} onPointerDown={()=>startWalletHold(w.name)} onPointerUp={endWalletHold} onPointerLeave={endWalletHold} onPointerCancel={endWalletHold} onContextMenu={e=>{e.preventDefault();setSelectedWallet(w.name);}}><div className="wallet-logo"><WalletVisual name={w.name}/></div><div className="wallet-info"><b>{w.name}</b><small>Số dư gốc {money(w.opening)} · {w.count} giao dịch mới</small></div><strong className={w.net<0?"negative":""}>{money(w.net)}</strong>{selectedWallet===w.name&&<div className="wallet-order-controls"><button type="button" aria-label="Đưa ví lên" disabled={i===0} onPointerDown={e=>e.stopPropagation()} onClick={()=>moveWallet(w.name,-1)}>↑</button><button type="button" aria-label="Đưa ví xuống" disabled={i===orderedWallets.length-1} onPointerDown={e=>e.stopPropagation()} onClick={()=>moveWallet(w.name,1)}>↓</button><button type="button" aria-label="Bỏ chọn ví" onPointerDown={e=>e.stopPropagation()} onClick={()=>setSelectedWallet("")}>×</button></div>}</div>)}</>}
      {tab==="stocks"&&<>
        {selectedStock?(()=>{const bars=stockHistory;const closes=bars.map(b=>Number(b.close)).filter(v=>Number.isFinite(v)&&v>0);const allPrices=bars.flatMap(b=>[b.low,b.high,b.close].map(Number).filter(v=>Number.isFinite(v)&&v>0));const min=Math.min(...allPrices),max=Math.max(...allPrices),span=max-min||1;const points=bars.map((b,i)=>{const x=10+(i/Math.max(1,bars.length-1))*300;const y=118-((Number(b.close)-min)/span)*100;return x.toFixed(1)+","+y.toFixed(1);}).join(" ");const last=bars[bars.length-1];return <><div className="page-title stock-chart-title"><div><button className="stock-back" onClick={()=>setSelectedStock("")}>← Danh sách</button><h1>{selectedStock}</h1><small className="stock-subtitle">Biểu đồ giá · Dữ liệu Algolab</small></div><button className="text-btn stock-refresh" onClick={()=>loadStockHistory(selectedStock,stockRange)} disabled={stockHistoryBusy}><RefreshCw size={16} className={stockHistoryBusy?"spin":""}/></button></div><div className="stock-chart-summary"><div><small>Giá gần nhất trong biểu đồ</small><strong>{last?new Intl.NumberFormat("vi-VN",{maximumFractionDigits:2}).format(last.close):"—"}</strong></div><div><small>Cao nhất</small><b>{closes.length?new Intl.NumberFormat("vi-VN",{maximumFractionDigits:2}).format(max):"—"}</b></div><div><small>Thấp nhất</small><b>{closes.length?new Intl.NumberFormat("vi-VN",{maximumFractionDigits:2}).format(min):"—"}</b></div></div><div className="stock-chart-mode"><button className={stockChartType==="line"?"active":""} onClick={()=>setStockChartType("line")}>Đường</button><button className={stockChartType==="candle"?"active":""} onClick={()=>setStockChartType("candle")}>Nến</button></div><div className="stock-range-switch">{["1D","1W","1M","3M","6M","1Y"].map(r=><button key={r} className={stockRange===r?"active":""} onClick={()=>{setStockRange(r);loadStockHistory(selectedStock,r);}}>{r}</button>)}</div><div className="stock-chart-panel">{stockHistoryBusy?<div className="stock-chart-empty">Đang tải biểu đồ…</div>:stockHistoryError?<div className="stock-chart-empty error">{stockHistoryError}</div>:bars.length>1?<><svg viewBox="0 0 320 140" role="img" aria-label={"Biểu đồ giá "+selectedStock} preserveAspectRatio="none"><defs><linearGradient id="stockChartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#2ecb83" stopOpacity=".28"/><stop offset="100%" stopColor="#2ecb83" stopOpacity="0"/></linearGradient></defs>{[18,52,86,120].map(y=><line key={y} x1="8" y1={y} x2="312" y2={y} stroke="#52645a" strokeOpacity=".32" strokeDasharray="3 4"/>)}{stockChartType==="line"?<><polygon points={"10,130 "+points+" 310,130"} fill="url(#stockChartFill)"/><polyline points={points} fill="none" stroke="#36cf8b" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round"/></>:bars.map((b,i)=>{const x=10+(i/Math.max(1,bars.length-1))*300;const o=Number(b.open)||Number(b.close),c=Number(b.close),h=Number(b.high)||Math.max(o,c),l=Number(b.low)||Math.min(o,c);const yy=v=>118-((v-min)/span)*100;const color=c>o?"#36cf8b":c<o?"#ff777e":"#f1ca42";const w=Math.max(1,Math.min(6,280/bars.length*.65));return <g key={i}><line x1={x} x2={x} y1={yy(h)} y2={yy(l)} stroke={color} strokeWidth="1.2"/><rect x={x-w/2} y={Math.min(yy(o),yy(c))} width={w} height={Math.max(1,Math.abs(yy(o)-yy(c)))} fill={color}/></g>;})}</svg><div className="stock-chart-dates"><span>{new Date(bars[0].time).toLocaleDateString("vi-VN")}</span><span>{new Date(last.time).toLocaleDateString("vi-VN")}</span></div></>:<div className="stock-chart-empty">Chưa đủ dữ liệu để vẽ biểu đồ.</div>}</div><p className="market-data-note">Nến ngày dùng giá điều chỉnh; nến phút dùng giá khớp thô. Biểu đồ thể hiện giá đóng cửa từng nến.</p></>})():<><div className="page-title"><div><h1>Chứng khoán</h1><small className="stock-subtitle">Theo dõi giá khớp gần nhất</small></div><div className="stock-page-actions"><button className="text-btn stock-refresh" onClick={refreshStockQuotes} disabled={stockBusy||stockSymbols.length===0}><RefreshCw size={15} className={stockBusy?"spin":""}/></button><a className="market-source-link" href="https://smart.acbs.com.vn/" target="_blank" rel="noreferrer">Bảng giá ↗</a></div></div><form className="stock-add-form" onSubmit={addStockSymbol}><input aria-label="Mã cổ phiếu cần thêm" value={stockInput} onChange={e=>setStockInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6))} placeholder="Nhập mã cổ phiếu, ví dụ FPT"/><button className="primary-btn" type="submit" disabled={!stockInput.trim()||stockSymbols.length>=20}><Plus size={16}/> Thêm mã</button></form><div className="market-watchlist">{stockSymbols.map(symbol=>{const quote=stockQuotes[symbol];const pct=quote?.changePercent===null||quote?.changePercent===undefined?null:Number(String(quote.changePercent).replace("%","").replace(",","."));const pctLabel=quote?.changePercent===null||quote?.changePercent===undefined?"":String(quote.changePercent).includes("%")?String(quote.changePercent):String(quote.changePercent)+"%";const change=quote?.change===null||quote?.change===undefined?null:Number(String(quote.change).replace(",","."));const tone=change>0||pct>0?"up":change<0||pct<0?"down":"flat";return <article className={"market-watch-card tone-"+tone} key={symbol}><div className="market-watch-main"><button type="button" className={"market-ticker tone-"+tone} onClick={()=>openStockChart(symbol)} aria-label={"Mở biểu đồ "+symbol}>{symbol}</button><div className="market-watch-name"><span>Giá khớp gần nhất</span></div></div><div className="market-watch-quote"><strong className={"tone-text-"+tone}>{quote?new Intl.NumberFormat("vi-VN",{maximumFractionDigits:2}).format(Number(quote.price)||0)+" ₫":stockBusy?"Đang lấy giá…":"Chưa có dữ liệu"}</strong><span className={"tone-text-"+tone}>{pctLabel||"—"}</span></div><button type="button" className="stock-remove" aria-label={"Bỏ theo dõi "+symbol} title="Bỏ mã này" onClick={()=>saveStockSymbols(stockSymbols.filter(x=>x!==symbol))}><X size={16}/></button></article>})}{stockSymbols.length===0&&<div className="stock-empty">Chưa có mã nào. Nhập mã cổ phiếu phía trên để thêm vào danh sách theo dõi.</div>}</div>{stockError&&<div className="notice-card"><CircleHelp size={19}/><div><b>Chưa lấy được giá</b><p>{stockError}</p></div></div>}<p className="market-data-note">Nguồn: Algolab MCP · {stockAsOf?"Cập nhật: "+new Date(stockAsOf).toLocaleString("vi-VN"):"Chưa có thời điểm cập nhật"}. Giá hiển thị là giá khớp gần nhất nguồn cung cấp. Chạm vào mã để xem đồ thị.</p></>}</>}
            {tab==="payment"&&<PaymentPage wallets={data.accounts||ACCOUNT_NAMES} categories={categoryRows} onConfirmPayment={saveQrPayment} userId={session.user.id}/>}
            {tab==="settings"&&<><div className="page-title"><div><span className="eyebrow">QUẢN LÝ ỨNG DỤNG</span><h1>Cài đặt</h1></div></div><button className="setting-row" onClick={()=>setTab("reports")}><BarChart3/><span><b>Báo cáo tài chính</b><small>Tổng thu, tổng chi và phân bổ theo danh mục</small></span><ChevronDown className="chevron"/></button><div className="settings-card"><div className="settings-icon"><Smartphone/></div><div><b>Ưu tiên Android</b><p>Giao diện tối ưu cho màn hình điện thoại, có thể thêm vào màn hình chính.</p></div></div><div className="section-head"><h2>Dữ liệu và sao lưu</h2></div><button className="setting-row" onClick={openImport}><Upload/><span><b>Nhập dữ liệu Excel</b><small>Đọc và đồng bộ lên tài khoản riêng</small></span><ChevronDown className="chevron"/></button><button className="setting-row" onClick={exportData}><Download/><span><b>Xuất bản sao Excel</b><small>Tải giao dịch gốc và danh mục chuẩn</small></span><ChevronDown className="chevron"/></button><div className="section-head"><h2>Quản lý ví</h2><button className="text-btn" onClick={()=>setShowWalletForm(true)}>+ Thêm ví</button></div><div className="info-card"><b>Ví và tài khoản tiền</b><p>Thêm ví mới để theo dõi tiền mặt, ngân hàng, tiết kiệm hoặc đầu tư. Ví đã có giao dịch sẽ không thể xóa để bảo toàn lịch sử.</p></div><div className="category-editor wallet-manager">{(data.accounts||[]).map(name=><div className="category-manage-row" key={name}><span><b>{name}</b><small> · Số dư {money(byWallet.find(w=>w.name===name)?.net||0)}</small></span><button className="text-btn danger-text" disabled={walletBusy} onClick={()=>deleteWallet(name)}>Xóa</button></div>)}</div><div className="section-head"><h2>Quản lý thẻ</h2></div><div className="info-card"><b>Quản lý thẻ ngân hàng và thẻ thanh toán</b><p>Mục này đã được bố trí trước. Chức năng thêm thẻ, liên kết với ví và theo dõi hạn mức sẽ được phát triển ở giai đoạn sau.</p></div><div className="section-head"><h2>Quản lý danh mục</h2></div><div className="info-card"><b>Danh mục Thu và Chi được tách riêng</b><p>Danh mục Thu chỉ hiện nguồn tiền vào; danh mục Chi chỉ hiện khoản chi tiêu. Danh mục tự tạo được đồng bộ theo tài khoản của bạn.</p></div><div className="category-editor"><div className="kind-switch"><button className={categoryForm.kind==="income"?"active income":""} onClick={()=>setCategoryForm(f=>({...f,kind:"income"}))}>Nguồn thu</button><button className={categoryForm.kind==="expense"?"active expense":""} onClick={()=>setCategoryForm(f=>({...f,kind:"expense"}))}>Khoản chi</button></div><label>Tên danh mục<input value={categoryForm.name} onChange={e=>setCategoryForm(f=>({...f,name:e.target.value}))} placeholder={categoryForm.kind==="income"?"Ví dụ: Tiền thưởng":"Ví dụ: Đi lại"}/></label><div className="category-actions"><button className="primary-btn" disabled={categoryBusy} onClick={saveCategory}>{categoryForm.id?"Cập nhật danh mục":"Thêm danh mục"}</button>{categoryForm.id&&<button className="text-btn" onClick={()=>setCategoryForm({id:"",name:"",kind:"expense"})}>Hủy sửa</button>}</div><div className="category-manage-list"><div><b>{categoryForm.kind==="income"?"Danh sách nguồn Thu":"Danh sách khoản Chi"}</b>{[...new Map(categoryRows.filter(x=>x.flow_type===categoryForm.kind).map(x=>[String(x.canonical_name||"").trim().normalize("NFC").toLocaleLowerCase("vi"),x])).values()].sort((a,b)=>{const order=["Doanh thu bán hàng","Doanh thu Sửa chữa","Lãi nhập vốn","Rút tiết kiệm","Rút chứng khoán","Lương","Thưởng","Thu nhập khác"];if(categoryForm.kind==="income"){const ai=order.indexOf(a.canonical_name),bi=order.indexOf(b.canonical_name);return (ai<0?99:ai)-(bi<0?99:bi);}return a.canonical_name.localeCompare(b.canonical_name,"vi");}).map(x=><div className="category-manage-row" key={x.id}><span>{x.canonical_name}{x.is_system?<small> · Mặc định</small>:null}</span>{!x.is_system&&<span><button className="text-btn" onClick={()=>setCategoryForm({id:x.id,name:x.canonical_name,kind:categoryForm.kind})}>Sửa</button><button className="text-btn danger-text" onClick={()=>deleteCategory(x.id)}>Xóa</button></span>}</div>)}{categoryRows.filter(x=>x.flow_type===categoryForm.kind).length===0&&<p className="muted">Chưa có danh mục. Bạn có thể thêm ở phía trên.</p>}</div></div></div><div className="section-head"><h2>Tài khoản và bảo mật</h2></div><div className="notice-card"><ShieldCheck size={20}/><div><b>{session.user.email}</b><p>Dữ liệu được phân quyền theo tài khoản đăng nhập. Mỗi người chỉ truy cập giao dịch của chính mình.</p></div></div><button className="danger-row" onClick={signOut}><LogOut/><span><b>Đăng xuất</b><small>Đóng phiên làm việc trên thiết bị này</small></span></button></>}
    </main>
    <nav className="bottom-nav">{nav.map(([id,label,Icon])=><button key={id} className={tab===id||(id==="settings"&&tab==="reports")?"selected":""} onClick={()=>{setTab(id);setQuery("");}}><Icon size={21}/><span>{label}</span></button>)}</nav>
    {showForm&&<div className="modal-backdrop" onClick={()=>setShowForm(false)}><div className="modal-sheet" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">GHI NHẬN MỚI</span><h2>Thêm giao dịch</h2></div><button className="icon-btn" onClick={()=>setShowForm(false)}><X/></button></div><div className="kind-switch transaction-kind-switch"><button className={form.kind==="income"?"active income":""} onClick={()=>setForm(f=>({...f,kind:"income",category:categoryRows.find(x=>x.flow_type==="income")?.canonical_name||""}))}>Thu</button><button className={form.kind==="expense"?"active expense":""} onClick={()=>setForm(f=>({...f,kind:"expense",category:categoryRows.find(x=>x.flow_type==="expense")?.canonical_name||""}))}>Chi</button><button className={form.kind.startsWith("loan_")?"active loan":""} onClick={()=>setForm(f=>({...f,kind:"loan_out"}))}>Vay/Nợ</button></div>
    {form.kind.startsWith("loan_")&&<><label>Loại khoản vay / nợ<select value={form.kind} onChange={e=>setForm(f=>({...f,kind:e.target.value}))}><option value="loan_out">Cho người khác vay</option><option value="loan_collect">Thu hồi khoản đã cho vay</option><option value="loan_in">Mình đi vay / nhận nợ</option><option value="loan_repay">Trả khoản đang nợ</option></select></label><label>Người liên quan<input placeholder="Tên người vay / chủ nợ" value={form.counterparty} onChange={e=>setForm(f=>({...f,counterparty:e.target.value}))}/></label></>}<label>Ngày giao dịch<input type="date" value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))}/></label><label>Số tiền (VND)<input type="number" inputMode="numeric" placeholder="Ví dụ: 150000" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))}/></label><label>Ví / tài khoản<select value={form.wallet} onChange={e=>setForm(f=>({...f,wallet:e.target.value}))}>{(data.accounts||ACCOUNT_NAMES).map(x=><option key={x}>{x}</option>)}</select></label>{!form.kind.startsWith("loan_")&&<label>{form.kind==="income"?"Nguồn thu":"Danh mục chi"}<select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}>{[...new Map(categoryRows.filter(x=>x.flow_type===form.kind).map(x=>[String(x.canonical_name||"").trim().normalize("NFC").toLocaleLowerCase("vi"),x])).values()].sort((a,b)=>form.kind==="income"?(["Doanh thu bán hàng","Doanh thu Sửa chữa","Lãi nhập vốn","Rút tiết kiệm","Rút chứng khoán","Lương","Thưởng","Thu nhập khác"].indexOf(a.canonical_name)<0?99:["Doanh thu bán hàng","Doanh thu Sửa chữa","Lãi nhập vốn","Rút tiết kiệm","Rút chứng khoán","Lương","Thưởng","Thu nhập khác"].indexOf(a.canonical_name))- (["Doanh thu bán hàng","Doanh thu Sửa chữa","Lãi nhập vốn","Rút tiết kiệm","Rút chứng khoán","Lương","Thưởng","Thu nhập khác"].indexOf(b.canonical_name)<0?99:["Doanh thu bán hàng","Doanh thu Sửa chữa","Lãi nhập vốn","Rút tiết kiệm","Rút chứng khoán","Lương","Thưởng","Thu nhập khác"].indexOf(b.canonical_name)):a.canonical_name.localeCompare(b.canonical_name,"vi")).map(x=><option key={x.id} value={x.canonical_name}>{x.canonical_name}</option>)}</select></label>}<label>Ghi chú<input placeholder="Nội dung giao dịch..." value={form.note} onChange={e=>setForm(f=>({...f,note:e.target.value}))}/></label><button className="primary-btn full" disabled={cloudBusy} onClick={addTx}><Check size={18}/> Lưu giao dịch</button></div></div>}
    {showReminderForm&&<div className="modal-backdrop" onClick={()=>setShowReminderForm(false)}><div className="modal-sheet" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">NHẮC VIỆC CỦA BẠN</span><h2>{editingReminder?"Sửa lịch hẹn":"Thêm lịch hẹn"}</h2></div><button className="icon-btn" onClick={()=>setShowReminderForm(false)}><X/></button></div><label>Tên lịch / việc cần nhớ<input value={reminderForm.title} onChange={e=>setReminderForm(f=>({...f,title:e.target.value}))} placeholder="Ví dụ: Góp họ, đòi tiền anh A..."/></label><label>Loại lịch<select value={reminderForm.type} onChange={e=>setReminderForm(f=>({...f,type:e.target.value}))}><option value="general">Việc cần nhớ</option><option value="contribution">Góp họ / đóng tiền</option><option value="appointment">Lịch hẹn</option><option value="debt">Đòi nợ / thu hồi tiền</option><option value="purchase_sale">Mua bán</option></select></label><label>Ngày nhắc<input type="date" value={reminderForm.date} onChange={e=>setReminderForm(f=>({...f,date:e.target.value}))}/></label><label>Giờ nhắc<input type="time" value={reminderForm.time} onChange={e=>setReminderForm(f=>({...f,time:e.target.value}))}/></label><label>Lặp lại<select value={reminderForm.recurrence} onChange={e=>setReminderForm(f=>({...f,recurrence:e.target.value}))}><option value="">Không lặp · Một lần</option><option value="5">5 ngày/lần</option><option value="7">7 ngày/lần</option><option value="10">10 ngày/lần</option><option value="15">15 ngày/lần</option><option value="30">30 ngày/lần</option><option value="custom">Tùy chỉnh số ngày...</option></select></label>{reminderForm.recurrence==="custom"&&<label>Số ngày lặp<input type="number" min="1" max="3650" value={reminderForm.customRecurrence||""} onChange={e=>setReminderForm(f=>({...f,customRecurrence:e.target.value}))} placeholder="Ví dụ: 5"/></label>}<label>Người liên quan (không bắt buộc)<input value={reminderForm.person} onChange={e=>setReminderForm(f=>({...f,person:e.target.value}))} placeholder="Tên người góp họ / người nợ..."/></label><label>Số tiền (không bắt buộc)<input type="number" inputMode="numeric" value={reminderForm.amount} onChange={e=>setReminderForm(f=>({...f,amount:e.target.value}))} placeholder="VND"/></label><label>Ghi chú<input value={reminderForm.note} onChange={e=>setReminderForm(f=>({...f,note:e.target.value}))} placeholder="Thông tin cần nhớ..."/></label><button className="primary-btn full" disabled={reminderBusy} onClick={()=>{saveReminder()}}><Check size={18}/> Lưu lịch hẹn</button></div></div>}
    {showWalletForm&&<div className="modal-backdrop" onClick={()=>setShowWalletForm(false)}><div className="modal-sheet" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">TÀI SẢN CỦA BẠN</span><h2>Thêm ví mới</h2></div><button className="icon-btn" onClick={()=>setShowWalletForm(false)}><X/></button></div><label>Tên ví / tài khoản<input value={walletForm.name} onChange={e=>setWalletForm(v=>({...v,name:e.target.value}))} placeholder="Ví dụ: Tiền mặt, MB Bank..."/></label><label>Loại ví<select value={walletForm.type} onChange={e=>setWalletForm(v=>({...v,type:e.target.value}))}><option value="cash">Tiền mặt</option><option value="bank">Ngân hàng</option><option value="savings">Tiết kiệm</option><option value="investment">Chứng khoán / đầu tư</option></select></label><label>Số dư ban đầu (VND)<input type="number" inputMode="numeric" value={walletForm.opening} onChange={e=>setWalletForm(v=>({...v,opening:e.target.value}))}/></label><button className="primary-btn full" disabled={walletBusy} onClick={saveWallet}><Check size={18}/> Lưu ví</button></div></div>}
    {showImport&&<div className="modal-backdrop" onClick={()=>setShowImport(false)}><div className="modal-sheet" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">CHUYỂN DỮ LIỆU</span><h2>Nhập từ Finance Assist</h2></div><button className="icon-btn" onClick={()=>setShowImport(false)}><X/></button></div><div className="import-drop" onClick={()=>fileRef.current?.click()}><div className="import-icon"><FileSpreadsheet/></div><b>Chọn tệp Excel (.xlsx, .xls)</b><p>Ưu tiên sheet “Giao dịch - giữ nguyên”. Tệp được đọc trong trình duyệt rồi đồng bộ vào tài khoản của bạn.</p><span className="primary-btn"><Upload size={17}/> Chọn tệp</span><input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={e=>importFile(e.target.files?.[0])}/></div><div className="import-rules"><b>Quy tắc nhập an toàn</b><p><Check size={15}/> Giữ nguyên từng dòng dữ liệu gốc trong original_data.</p><p><Check size={15}/> Bổ sung danh mục chuẩn, không ghi đè danh mục gốc.</p><p><Check size={15}/> Đánh dấu giao dịch nghi trùng, tuyệt đối không tự xóa.</p><p><Check size={15}/> Chuyển tiền, tiết kiệm và đầu tư không tự động tính là thu/chi.</p></div></div></div>}
    {toast&&<div className="toast">{toast}</div>}
    <footer className="app-footer">MYFINANCE <span>·</span> HỆ SINH THÁI 247</footer>
  </div>;
}
function TransactionRow({t}) {
  const kind=classify(t),positive=kind==="income",Icon=kind==="transfer"?ArrowLeftRight:positive?ArrowDownLeft:ArrowUpRight;
  return <div className="tx-row"><div className={"tx-icon "+(positive?"in":kind==="transfer"?"move":"out")}><Icon size={18}/></div><div className="tx-main"><b>{t.note||t.category||"Giao dịch"}</b><small>{dateLabel(t.date)} · {t.wallet} · {t.category}</small>{(t.reviewFlag||t.duplicateFlag)&&<em>{t.reviewFlag||t.duplicateFlag}</em>}</div><strong className={positive?"positive":kind==="transfer"?"transferred":"negative"}>{(Number(t.amount)||0)>0?"+":"−"}{money(t.amount)}</strong></div>;
}
