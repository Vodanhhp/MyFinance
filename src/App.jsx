import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { App as CapacitorApp } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Capacitor } from "@capacitor/core";

const MYFINANCE_AUTH_REDIRECT = "https://vodanhhp.github.io/MyFinance/auth-return.html";
import { BiometricAuth } from "@aparajita/capacitor-biometric-auth";
import { Activity, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Bell, BarChart3, Check, ChevronDown, ChevronRight, CircleHelp, Cloud, Download, Eye, EyeOff, FileSpreadsheet, Filter, Fingerprint, Home, Plus, Search, Settings, ShieldCheck, Smartphone, Trash2, Upload, Wallet, X, LogOut, LockKeyhole, Mail, Phone, LoaderCircle, PiggyBank, Banknote, Landmark, UserRound, Pencil, QrCode, CalendarDays } from "lucide-react";
import { CATEGORY_MAP, TRANSFER_GROUPS, categoryFor } from "./category-map";
import PaymentPage from "./PaymentPage";
import AccountSecurity from "./AccountSecurity";
import { APP_VERSION } from "./version";
import { supabase, isSupabaseConfigured } from "./lib/supabase";
import { ensureReminderNotificationPermission, syncReminderNotifications, getReminderOffset, saveReminderOffset, clearReminderNotifications, getReminderNotificationStatus } from "./lib/reminder-notifications";

const VND_FORMAT = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const money = n => VND_FORMAT.format(Math.abs(Number(n)||0)) + " ₫";
const moneyCompact = n => {
  const v = Math.abs(Number(n)||0);
  if (v >= 1e9) return (v/1e9).toFixed(v >= 1e10 ? 0 : 1).replace(/\.0$/, "") + " tỷ";
  if (v >= 1e6) return (v/1e6).toFixed(v >= 1e8 ? 0 : 1).replace(/\.0$/, "") + " tr";
  if (v >= 1e3) return Math.round(v/1e3).toLocaleString("vi-VN") + "K";
  return money(v);
};
const cacheKey = userId => `myfinance247.v2.${userId}`;
const dateLabel = value => {
  if (!value) return "Chưa có ngày";
  const raw = String(value);
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return match[3] + "/" + match[2] + "/" + match[1];
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? raw : date.toLocaleDateString("vi-VN");
};
const localDateTimeParts = () => { const d=new Date(); return {date:new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}; };
const sortNewestFirst = (a,b) => new Date(b.date||0).getTime()-new Date(a.date||0).getTime() || new Date(b.createdAt||0).getTime()-new Date(a.createdAt||0).getTime() || String(b.id||"").localeCompare(String(a.id||""));
const parseVndInput = value => Number(String(value ?? "").replace(/[^0-9]/g, "")) || 0;
// Rung nhẹ khi người dùng giữ lâu hoặc khi ví đổi chỗ. Trên web thì dùng rung của trình duyệt nếu có.
const hapticTap = weight => {
  try{
    if(Capacitor.isNativePlatform()){
      import("@capacitor/haptics").then(({Haptics,ImpactStyle})=>Haptics.impact({style:weight==="medium"?ImpactStyle.Medium:ImpactStyle.Light})).catch(()=>{});
    }else if(navigator.vibrate){
      navigator.vibrate(weight==="medium"?24:10);
    }
  }catch{}
};
const formatVndInput = value => {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};
const DEFAULT_WALLET = "VietinBank";
const DEFAULT_EXPENSE_CATEGORY = "Ăn uống";
const normalizeVi = value => String(value ?? "").trim().normalize("NFC").toLocaleLowerCase("vi");
const pickDefaultWallet = names => {
  const list = (names || []).filter(Boolean);
  return list.find(name => normalizeVi(name) === normalizeVi(DEFAULT_WALLET)) || list[0] || "";
};
const pickDefaultExpenseCategory = rows => {
  const names = (rows || []).filter(row => row.flow_type === "expense").map(row => String(row.canonical_name || "").trim()).filter(Boolean);
  return names.find(name => normalizeVi(name) === normalizeVi(DEFAULT_EXPENSE_CATEGORY)) || names.find(name => normalizeVi(name).includes(normalizeVi(DEFAULT_EXPENSE_CATEGORY))) || "";
};
function VndInput({ value, onChange, suggestions = [], ...props }) {
  const [display, setDisplay] = useState(() => formatVndInput(value));
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const inputRef = useRef(null);
  const pendingDigitCaret = useRef(null);
  const lastExternalValue = useRef(value);
  useLayoutEffect(() => {
    if (pendingDigitCaret.current === null || !inputRef.current) return;
    const target = pendingDigitCaret.current;
    pendingDigitCaret.current = null;
    let position = 0, count = 0;
    while (position < display.length && count < target) {
      if (/\d/.test(display[position])) count++;
      position++;
    }
    inputRef.current.setSelectionRange(position, position);
  }, [display]);
  useEffect(() => {
    if (String(value ?? "") === String(lastExternalValue.current ?? "")) return;
    lastExternalValue.current = value;
    const next = formatVndInput(value);
    setDisplay(current => current === next ? current : next);
    if (!next) setDismissed(false);
  }, [value]);
  const chooseSuggestion = amount => {
    const digits = String(amount);
    setDisplay(formatVndInput(digits));
    onChange?.(digits);
    setDismissed(true);
    inputRef.current?.blur();
  };
  const handleChange = event => {
    const raw = event.currentTarget.value;
    const caret = event.currentTarget.selectionStart ?? raw.length;
    const digitsBeforeCaret = raw.slice(0, caret).replace(/\D/g, "").length;
    const digits = raw.replace(/\D/g, "");
    pendingDigitCaret.current = digitsBeforeCaret;
    setDisplay(formatVndInput(digits));
    setDismissed(false);
    onChange?.(digits);
  };
  const typedDigits = display.replace(/\D/g, "");
  const typedValue = typedDigits ? Number(typedDigits) : 0;
  const quickSuggestions = [];
  if (typedValue > 0) {
    for (let zeros = 3; zeros <= 11; zeros++) {
      const amount = typedValue * Math.pow(10, zeros);
      if (!Number.isSafeInteger(amount) || amount > 100000000000) break;
      quickSuggestions.push(amount);
    }
  }
  const historyMatches = (typedDigits ? suggestions.filter(amount => String(amount).startsWith(typedDigits)) : suggestions).filter(amount => Number(amount) !== typedValue);
  const matchedSuggestions = [...new Set([...quickSuggestions, ...historyMatches])];
  const showSuggestions = focused && !dismissed && matchedSuggestions.length > 0;
  const suggestionsLabel = quickSuggestions.length ? "Gợi ý nhanh" : "Gợi ý từ lịch sử";
  return <div className="vnd-input-wrap">
    <input {...props} ref={inputRef} type="text" inputMode="numeric" value={display} onFocus={event=>{setFocused(true);setDismissed(!!display);props.onFocus?.(event);}} onBlur={event=>{setFocused(false);props.onBlur?.(event);}} onChange={handleChange}/>
    {showSuggestions&&<div className="amount-suggestions" role="group" aria-label="Gợi ý số tiền">
      <span className="amount-suggestions-label">{suggestionsLabel}</span>
      <div className="amount-suggestions-list">{matchedSuggestions.slice(0,5).map(amount=><button type="button" key={amount} onMouseDown={event=>event.preventDefault()} onClick={()=>chooseSuggestion(amount)}>{formatVndInput(amount)} đ</button>)}</div>
    </div>}
  </div>;
}


function CompactPicker({label,value,options,onChange,tone="green"}) {
  const [open,setOpen]=useState(false);
  const choices=[...new Set((options||[]).filter(item=>item!==null&&item!==undefined&&String(item).trim()!=="").map(item=>String(item)))];
  const selected=choices.includes(String(value||""))?String(value):"";
  return <div className="compact-picker-wrap">
    <span className="compact-picker-label">{label}</span>
    <button type="button" className="compact-picker-trigger" onClick={()=>setOpen(true)} aria-haspopup="dialog" aria-expanded={open}>
      <span>{selected||"Chọn "+String(label||"nội dung").toLocaleLowerCase("vi")}</span><ChevronDown size={16}/>
    </button>
    {open&&createPortal(<div className="compact-picker-backdrop" onClick={()=>setOpen(false)}>
      <section className="compact-picker-panel" role="dialog" aria-modal="true" aria-label={label} onClick={event=>event.stopPropagation()}>
        <div className="compact-picker-heading">{label}</div>
        <div className="compact-picker-options">
          {choices.map(item=><button type="button" key={item} className={"compact-picker-option "+(item===selected?"selected tone-"+tone:"")} onClick={()=>{onChange(item);setOpen(false);}}>{item}</button>)}
          {!choices.length&&<p className="compact-picker-empty">Chưa có nội dung để chọn.</p>}
        </div>
      </section>
    </div>,document.body)}
  </div>;
}

const readCache = userId => { try { return JSON.parse(localStorage.getItem(cacheKey(userId))) || { transactions: [], accounts: [] }; } catch { return { transactions: [], accounts: [] }; } };
// Cache chỉ để mở app nhanh khi chưa có mạng. Dữ liệu lớn có thể vượt hạn mức
// localStorage (khoảng 5 MB), nên khi lỗi thì cắt bớt rồi mới bỏ hẳn.
// Giữ phím Tab bên trong hộp thoại đang mở để người dùng bàn phím không lọt ra nền.
const keepFocusInDialog = event => {
  if (event.key !== "Tab") return;
  const dialog = event.target instanceof Element ? event.target.closest('[role="dialog"],[role="alertdialog"]') : null;
  if (!dialog) return;
  const items = [...dialog.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(el => el.offsetParent !== null);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  const inside = dialog.contains(document.activeElement);
  if (event.shiftKey && (!inside || document.activeElement === first)) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && (!inside || document.activeElement === last)) { event.preventDefault(); first.focus(); }
};
const saveDataCache = (userId, payload) => {
  const key = cacheKey(userId);
  const write = value => localStorage.setItem(key, JSON.stringify(value));
  try { write(payload); return; } catch {}
  try {
    const trimmed = { ...payload, transactions: (payload.transactions || []).slice(0, 1500) };
    write(trimmed);
    return;
  } catch {}
  try { localStorage.removeItem(key); } catch {}
};

const keyId = () => globalThis.crypto?.randomUUID?.() || ("xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); }));
const qrCodesStorageKey = userId => `myfinance247.qr-codes.v1.${userId}`;
const QR_CARD_BACKGROUNDS = [
  "linear-gradient(120deg,#15945b 0%,#087344 54%,#064b32 100%)", // xanh lá
  "linear-gradient(120deg,#e34b59 0%,#b9233d 54%,#79182f 100%)", // đỏ
  "linear-gradient(120deg,#9464dc 0%,#6940ad 54%,#43266f 100%)", // tím
  "linear-gradient(120deg,#f2bd43 0%,#d78b18 54%,#9b5b0b 100%)", // vàng
  "linear-gradient(120deg,#398de8 0%,#2162b6 54%,#173d7b 100%)", // xanh dương
  "linear-gradient(120deg,#20b8b0 0%,#087f83 54%,#07545e 100%)", // ngọc
  "linear-gradient(120deg,#ec78ad 0%,#c04483 54%,#81285e 100%)", // hồng
  "linear-gradient(120deg,#8995a8 0%,#596579 54%,#343e50 100%)", // xám
  "linear-gradient(120deg,#e77c3c 0%,#bb4d22 54%,#783018 100%)", // cam
  "linear-gradient(120deg,#a5b94a 0%,#71872b 54%,#46551d 100%)", // xanh olive
  "linear-gradient(120deg,#5c9caa 0%,#356c80 54%,#214555 100%)", // xanh thép
  "linear-gradient(120deg,#b08a65 0%,#806044 54%,#523c2d 100%)" // nâu
];
const qrCardBackground = index => QR_CARD_BACKGROUNDS[((Number(index)||0)%QR_CARD_BACKGROUNDS.length+QR_CARD_BACKGROUNDS.length)%QR_CARD_BACKGROUNDS.length];
const openQrDb = () => new Promise((resolve,reject) => {
  if (!globalThis.indexedDB) { reject(new Error("Trình duyệt không hỗ trợ bộ nhớ cục bộ.")); return; }
  const request = indexedDB.open("myfinance247-local",1);
  request.onupgradeneeded = () => { const db=request.result; if(!db.objectStoreNames.contains("qr-wallets")) db.createObjectStore("qr-wallets",{keyPath:"key"}); };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error || new Error("Không mở được kho ảnh trên thiết bị."));
});
const saveLocalQr = async (userId,item,blob=null) => {
  if (!userId || !item?.id) throw new Error("Thiếu thông tin ví QR.");
  const db=await openQrDb();
  await new Promise((resolve,reject)=>{
    const tx=db.transaction("qr-wallets","readwrite");
    const store=tx.objectStore("qr-wallets");
    const key=userId+":"+item.id;
    const request=store.get(key);
    request.onsuccess=()=>{
      const previous=request.result||{};
      store.put({key,userId,...previous,...item,blob:blob||item.blob||previous.blob||null});
    };
    request.onerror=()=>reject(request.error);
    tx.oncomplete=resolve;
    tx.onerror=()=>reject(tx.error||new Error("Không lưu được dữ liệu Ví QR."));
    tx.onabort=()=>reject(tx.error||new Error("Lưu Ví QR đã bị hủy."));
  });
  db.close();
};
const listLocalQr = async userId => {
  const db=await openQrDb();
  const rows=await new Promise((resolve,reject)=>{
    const tx=db.transaction("qr-wallets","readonly");
    const req=tx.objectStore("qr-wallets").getAll();
    req.onsuccess=()=>resolve(req.result.filter(x=>x.userId===userId));
    req.onerror=()=>reject(req.error);
  });
  db.close();
  return rows.sort((a,b)=>{
    const ao=Number.isFinite(Number(a.order))?Number(a.order):Number.MAX_SAFE_INTEGER;
    const bo=Number.isFinite(Number(b.order))?Number(b.order):Number.MAX_SAFE_INTEGER;
    return ao-bo||new Date(a.createdAt||0)-new Date(b.createdAt||0);
  });
};
const clearLocalQr = async userId => {
  if (!userId) return;
  const db=await openQrDb();
  await new Promise((resolve,reject)=>{
    const tx=db.transaction("qr-wallets","readwrite");
    const store=tx.objectStore("qr-wallets");
    const req=store.getAll();
    req.onsuccess=()=>{req.result.filter(row=>row.userId===userId).forEach(row=>store.delete(row.key));};
    req.onerror=()=>reject(req.error);
    tx.oncomplete=resolve;
    tx.onerror=()=>reject(tx.error||new Error("Không xóa được ảnh QR trên máy."));
    tx.onabort=()=>reject(tx.error||new Error("Xóa ảnh QR đã bị hủy."));
  });
  db.close();
};
const deleteLocalQr = async (userId,id) => {
  const db=await openQrDb();
  await new Promise((resolve,reject)=>{
    const tx=db.transaction("qr-wallets","readwrite");
    tx.objectStore("qr-wallets").delete(userId+":"+id);
    tx.oncomplete=resolve;
    tx.onerror=()=>reject(tx.error||new Error("Không xóa được thẻ QR."));
    tx.onabort=()=>reject(tx.error||new Error("Xóa thẻ QR đã bị hủy."));
  });
  db.close();
};
const blobToDataUrl = blob => new Promise((resolve,reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || ""));
  reader.onerror = () => reject(reader.error || new Error("Không đọc được ảnh."));
  reader.readAsDataURL(blob);
});

function QrWalletManager({qrCodes,setQrCodes,userId,setToast,setActiveQrCode,qrCodeName,setQrCodeName,qrCodeBusy,setQrCodeBusy}) {
  const [selectedId,setSelectedId]=useState(qrCodes[0]?.id||"");
  const stackRef=useRef(null);
  const [pendingQrFile,setPendingQrFile]=useState(null);
  const [pendingDeleteQr,setPendingDeleteQr]=useState(null);
  useEffect(()=>{if(!qrCodes.some(q=>q.id===selectedId))setSelectedId(qrCodes[0]?.id||"");},[qrCodes,selectedId]);
  const selected=qrCodes.find(q=>q.id===selectedId)||null;
  const handleCardClick=q=>{
    // Thẻ phía sau: đưa lên trên. Thẻ đang ở trên cùng: mở mã QR.
    if(selectedId===q.id){setActiveQrCode(q);return;}
    bringCardToFront(q.id);
  };
  const bringCardToFront=async id=>{
    const index=qrCodes.findIndex(q=>q.id===id);
    if(index<0)return;
    const next=[qrCodes[index],...qrCodes.filter(q=>q.id!==id)];
    setQrCodeBusy(true);
    try{
      await Promise.all(next.map((q,order)=>saveLocalQr(userId,{id:q.id,name:q.name,createdAt:q.createdAt,mimeType:q.mimeType,order,colorIndex:q.colorIndex})));
      setQrCodes(next);
      setSelectedId(id);
      requestAnimationFrame(()=>stackRef.current?.scrollTo({top:0,behavior:"smooth"}));
    }catch(error){
      setToast("Chưa lưu được thứ tự thẻ QR trên máy: "+(error.message||"Lỗi không xác định."));
    }finally{setQrCodeBusy(false);}
  };

  useEffect(()=>{
    let active=true;
    const loadWallet=async()=>{
      setQrCodeBusy(true);
      try{
        let localRows=await listLocalQr(userId);
        // Chuyển ảnh QR dạng data URL cũ trong localStorage sang IndexedDB một lần.
        let legacy=[];
        try{const value=JSON.parse(localStorage.getItem(qrCodesStorageKey(userId))||"[]");legacy=Array.isArray(value)?value:[];}catch{}
        const known=new Set(localRows.map(x=>x.id));
        for(const old of legacy){
          if(!old?.id||known.has(old.id)||!String(old.image||"").startsWith("data:image/"))continue;
          try{
            const response=await fetch(old.image);
            if(!response.ok)throw new Error("Không đọc được ảnh QR cũ.");
            const blob=await response.blob();
            const item={id:old.id,name:String(old.name||"Mã QR").slice(0,120),createdAt:old.createdAt||new Date().toISOString(),mimeType:blob.type||"image/jpeg"};
            await saveLocalQr(userId,item,blob);
            known.add(old.id);
          }catch(error){console.warn("MyFinance legacy QR migration:",error);}
        }
        if(legacy.length&&legacy.every(old=>!old?.id||known.has(old.id))){try{localStorage.removeItem(qrCodesStorageKey(userId));}catch{}}
        localRows=await listLocalQr(userId);
        const hydrated=await Promise.all(localRows.map(async(row,index)=>({
          ...row,
          colorIndex:Number.isInteger(row.colorIndex)?row.colorIndex:index%QR_CARD_BACKGROUNDS.length,
          image:row.blob?await blobToDataUrl(row.blob):""
        })));
        if(!active)return;
        const usable=hydrated.filter(item=>item.image);
        setQrCodes(usable);
        setSelectedId(current=>usable.some(item=>item.id===current)?current:(usable[0]?.id||""));
        if(usable.length<hydrated.length)setToast("Một số thẻ QR thiếu ảnh trên máy. Hãy xóa thẻ đó và thêm lại ảnh.");
      }catch(error){
        if(active)setToast("Không đọc được Ví QR trên máy: "+(error.message||"Lỗi bộ nhớ."));
      }finally{if(active)setQrCodeBusy(false);}
    };
    if(userId)loadWallet();
    return()=>{active=false;};
  },[userId]);

  const upload=async e=>{
    const file=e.target.files?.[0];if(!file)return;
    const allowedMime=["image/jpeg","image/png","image/webp","image/gif"];
    if(!allowedMime.includes(String(file.type||"").toLowerCase())){setToast("Định dạng ảnh chưa được hỗ trợ. Hãy chọn ảnh JPG, PNG, WEBP hoặc GIF.");e.target.value="";return;}
    if(file.size>5*1024*1024){setToast("Ảnh QR quá lớn. Vui lòng chọn ảnh dưới 5 MB.");e.target.value="";return;}
    setQrCodeBusy(true);
    try{
      await blobToDataUrl(file);
      setPendingQrFile(file);
      setQrCodeName("");
      setToast("Đã nhận ảnh QR. Bây giờ hãy đặt tên cho ví QR.");
    }catch(error){setToast("Không đọc được ảnh QR: "+(error.message||"Tệp ảnh không hợp lệ."));}
    finally{setQrCodeBusy(false);e.target.value="";}
  };
  const savePendingQr=async()=>{
    if(!pendingQrFile)return;
    const name=qrCodeName.trim();
    if(!name){setToast("Vui lòng nhập tên ví QR.");return;}
    setQrCodeBusy(true);
    const file=pendingQrFile,id=keyId(),item={id,name:name.slice(0,120),createdAt:new Date().toISOString()};
    const newOrder=0, colorIndex=qrCodes.length%QR_CARD_BACKGROUNDS.length;
    try{
      const image=await blobToDataUrl(file);
      const newCard={...item,order:newOrder,colorIndex,mimeType:file.type,image,blob:file};
      const nextCards=[newCard,...qrCodes.map((q,index)=>({...q,order:index+1,colorIndex:Number.isInteger(q.colorIndex)?q.colorIndex:index%QR_CARD_BACKGROUNDS.length}))];
      await saveLocalQr(userId,{...item,order:newOrder,colorIndex,mimeType:file.type},file);
      await Promise.all(nextCards.slice(1).map(q=>saveLocalQr(userId,{id:q.id,name:q.name,createdAt:q.createdAt,mimeType:q.mimeType,order:q.order,colorIndex:q.colorIndex})));
      setQrCodes(nextCards);setSelectedId(id);setPendingQrFile(null);setQrCodeName("");
      setToast("Đã lưu ví QR trên thiết bị này.");
    }catch(error){setToast("Không lưu được thẻ QR trên thiết bị: "+(error.message||"Lỗi không xác định."));}
    finally{setQrCodeBusy(false);}
  };
  const openSelected=()=>{if(selected)setActiveQrCode(selected);};
  const rename=async()=>{
    if(!selected)return;
    const name=window.prompt("Sửa tên mã QR:",selected.name);if(name===null)return;
    const trimmed=name.trim();if(!trimmed){setToast("Tên mã QR không được để trống.");return;}
    try{
      const next={...selected,name:trimmed.slice(0,120)};
      await saveLocalQr(userId,{id:next.id,name:next.name,createdAt:next.createdAt,mimeType:next.mimeType,order:selected.order,colorIndex:next.colorIndex});
      setQrCodes(current=>current.map(q=>q.id===selected.id?next:q));setToast("Đã cập nhật tên thẻ QR trên máy.");
    }catch(error){setToast("Chưa cập nhật được tên ví QR: "+(error.message||"Lỗi bộ nhớ."));}
  };
  const remove=()=>{if(selected)setPendingDeleteQr(selected);};
  const confirmRemove=async()=>{
    if(!pendingDeleteQr)return;
    setQrCodeBusy(true);
    try{
      await deleteLocalQr(userId,pendingDeleteQr.id);
      setQrCodes(current=>current.filter(q=>q.id!==pendingDeleteQr.id));
      setToast("Đã xóa thẻ QR khỏi thiết bị này.");
      setPendingDeleteQr(null);
    }catch(error){setToast("Chưa xóa được thẻ QR: "+(error.message||"Lỗi bộ nhớ."));}
    finally{setQrCodeBusy(false);}
  };
  return <div className="qr-wallet-view">
    <div className="qr-wallet-intro"><div className="qr-wallet-emblem"><Wallet size={25}/></div><div><b>Chiếc ví QR của bạn</b><p>Ảnh QR chỉ lưu trên điện thoại này. Máy khác đăng nhập cùng tài khoản sẽ không tự có các thẻ này.</p></div></div>
    {qrCodes.length===0?<div className="qr-wallet-empty"><div className="qr-wallet-empty-icon"><Wallet size={30}/></div><b>{qrCodeBusy?"Đang đọc Ví QR...":"Ví QR đang trống"}</b><span>{qrCodeBusy?"Đang đọc các thẻ QR đã lưu trên máy.":"Thêm ảnh QR ngân hàng để bắt đầu xếp thẻ vào ví."}</span></div>:<>
      <div className="qr-wallet-stack" ref={stackRef} style={{"--card-count":qrCodes.length}} aria-label="Các thẻ trong Ví QR" tabIndex={0}>
        {qrCodes.map((q,i)=><div role="button" tabIndex={0} key={q.id} className={"qr-wallet-card"+(selectedId===q.id?" is-selected":"")} data-name={q.name} style={{"--card-index":i,"--card-left-inset":Math.min(qrCodes.length-1-i,3)*6+"px","--card-top-inset":Math.min(qrCodes.length-1-i,3)*42+"px",zIndex:qrCodes.length-i+(selectedId===q.id?1000:0),background:qrCardBackground(q.colorIndex)}} onClick={()=>handleCardClick(q)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();handleCardClick(q);}}}>
          <span className="qr-wallet-card-head"><span className="qr-wallet-chip"/><span className="qr-wallet-card-name" title={q.name}>{q.name}</span><span className="qr-wallet-card-mark"><Wallet size={17}/></span></span>
          <span className="qr-wallet-card-body"><span className="qr-wallet-card-preview"><img src={q.image} alt="" draggable="false"/></span><span className="qr-wallet-card-copy"><small>{selectedId===q.id?"Đang ở trên cùng · Chạm để mở mã QR":"Chạm để đưa thẻ lên trên"}</small></span></span>
          {selectedId===q.id&&<span className="qr-wallet-card-footer" onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
            <span className="qr-wallet-card-actions">
              <button type="button" title="Sửa tên thẻ" aria-label="Sửa tên thẻ" disabled={qrCodeBusy} onClick={rename}><Pencil size={14}/></button>
              <button type="button" title="Xóa thẻ QR" aria-label="Xóa thẻ QR" disabled={qrCodeBusy} onClick={remove}><Trash2 size={14}/></button>
            </span>
          </span>}
        </div>)}
      </div>
    </>}
    <div className="qr-wallet-add">
      <div className="qr-wallet-add-heading"><span className="qr-wallet-add-icon"><Plus size={19}/></span><div><b>Thêm thẻ QR mới</b><small>Chọn ảnh QR có sẵn từ điện thoại · tối đa 5 MB</small></div></div>
      <label className="primary-btn qr-upload-btn"><Plus size={17}/> {qrCodeBusy?"Đang xử lý ảnh...":pendingQrFile?"Chọn ảnh khác":"Chọn ảnh QR có sẵn"}<input className="qr-wallet-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={qrCodeBusy} onChange={upload} aria-label="Chọn ảnh QR từ thiết bị"/></label>
      {pendingQrFile&&<div className="qr-name-label"><small>ẢNH ĐÃ CHỌN: {pendingQrFile.name}</small><label>Tên ví QR<input autoFocus value={qrCodeName} onChange={e=>setQrCodeName(e.target.value)} placeholder="Ví dụ: VietinBank · Tài khoản cá nhân"/></label><button type="button" className="primary-btn full" disabled={qrCodeBusy||!qrCodeName.trim()} onClick={savePendingQr}>{qrCodeBusy?"Đang lưu...":"Xác nhận và lưu ví QR"}</button><button type="button" className="text-btn" disabled={qrCodeBusy} onClick={()=>{setPendingQrFile(null);setQrCodeName("");}}>Hủy ảnh đã chọn</button></div>}
    </div>
    <p className="qr-wallet-storage-note">Thẻ QR được lưu riêng trên thiết bị này theo từng tài khoản và không tải lên Cloud. Đổi máy hoặc xóa dữ liệu ứng dụng sẽ mất các thẻ này.</p>
    {pendingDeleteQr&&<div className="modal-backdrop wallet-manager-modal" onClick={()=>!qrCodeBusy&&setPendingDeleteQr(null)}><section className="modal-sheet wallet-delete-confirm" role="dialog" aria-modal="true" aria-labelledby="qr-delete-title" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">QUẢN LÝ VÍ QR</span><h2 id="qr-delete-title">Xóa thẻ QR?</h2></div><button className="icon-btn" type="button" disabled={qrCodeBusy} onClick={()=>setPendingDeleteQr(null)} aria-label="Đóng"><X/></button></div><p>Bạn có chắc muốn xóa thẻ QR <b>{pendingDeleteQr.name}</b> khỏi điện thoại này không?</p><p className="muted">Ảnh QR sẽ bị xóa khỏi bộ nhớ của thiết bị này. Các ví tiền và lịch sử giao dịch không bị ảnh hưởng.</p><div className="category-actions"><button type="button" className="text-btn" disabled={qrCodeBusy} onClick={()=>setPendingDeleteQr(null)}>Hủy</button><button type="button" className="primary-btn danger-btn" disabled={qrCodeBusy} onClick={confirmRemove}>{qrCodeBusy?"Đang xóa...":"Xác nhận xóa"}</button></div></section></div>}
  </div>;
}

let BANK_BRANDS = [
  {id:"acb",name:"ACB",mark:"ACB",color:"#0876bd",aliases:["acb","asia commercial bank","ngan hang a chau"]},
  {id:"mb",name:"MB Bank",mark:"MB",color:"#183b8f",aliases:["mb bank","mbbank","mp bank","mpbank","quan doi","military bank","mb"]},
  {id:"vietinbank",name:"VietinBank",mark:"VTB",color:"#b5121b",aliases:["vietinbank","vietin bank","viettinbank","viet tin bank","cong thuong"]},
  {id:"techcombank",name:"Techcombank",mark:"TCB",color:"#e31e25",aliases:["techcombank","techcom bank"]},
  {id:"vietcombank",name:"Vietcombank",mark:"VCB",color:"#087b43",aliases:["vietcombank","vietcom bank","ngoai thuong"]},
  {id:"bidv",name:"BIDV",mark:"BIDV",color:"#0877bd",aliases:["bidv","dau tu va phat trien"]},
  {id:"agribank",name:"Agribank",mark:"Agri",color:"#a71930",aliases:["agribank","nong nghiep"]},
  {id:"vpbank",name:"VPBank",mark:"VP",color:"#159447",aliases:["vpbank","vp bank","viet nam thinh vuong"]},
  {id:"tpbank",name:"TPBank",mark:"TP",color:"#6d2b91",aliases:["tpbank","tp bank","tien phong"]},
  {id:"sacombank",name:"Sacombank",mark:"STB",color:"#07549a",aliases:["sacombank","sacom bank"]},
  {id:"hdbank",name:"HDBank",mark:"HD",color:"#e51c2a",aliases:["hdbank","hd bank","phat trien tp ho chi minh"]},
  {id:"shb",name:"SHB",mark:"SHB",color:"#07549b",aliases:["shb","saigon hanoi"]},
  {id:"vib",name:"VIB",mark:"VIB",color:"#0875b9",aliases:["vib","quoc te"]},
  {id:"msb",name:"MSB",mark:"MSB",color:"#ed1c24",aliases:["msb","hang hai"]},
  {id:"ocb",name:"OCB",mark:"OCB",color:"#087a48",aliases:["ocb","phuong dong"]},
  {id:"eximbank",name:"Eximbank",mark:"EIB",color:"#0877b9",aliases:["eximbank","xuat nhap khau"]},
  {id:"seabank",name:"SeABank",mark:"S",color:"#e51d2a",aliases:["seabank","sea bank","dong nam a"]},
  {id:"lpbank",name:"LPBank",mark:"LP",color:"#ffc928",aliases:["lpbank","lien viet post","lienvietpostbank","lien viet"]},
  {id:"abbank",name:"ABBank",mark:"AB",color:"#e51c2a",aliases:["abbank","an binh"]},
  {id:"namabank",name:"Nam A Bank",mark:"NAB",color:"#087b50",aliases:["nam a bank","namabank"]},
  {id:"bacabank",name:"Bac A Bank",mark:"BAB",color:"#b21e2b",aliases:["bac a bank","bacabank"]},
  {id:"pvcombank",name:"PVcomBank",mark:"PV",color:"#ed1c24",aliases:["pvcombank","pvcom bank"]},
  {id:"vietabank",name:"VietABank",mark:"VAB",color:"#0875a8",aliases:["vietabank","viet a bank"]},
  {id:"kienlongbank",name:"KienlongBank",mark:"KLB",color:"#087d50",aliases:["kienlongbank","kien long bank"]},
  {id:"cake",name:"Cake",mark:"cake",color:"#6c45d8",aliases:["cake by vpbank","cake"]},
  {id:"timo",name:"Timo",mark:"timo",color:"#6d46c7",aliases:["timo"]},
  {id:"hsbc",name:"HSBC",mark:"HSBC",color:"#db0011",aliases:["hsbc"]},
  {id:"shinhan",name:"Shinhan Bank",mark:"SH",color:"#07549a",aliases:["shinhan","shinhan bank"]},
  {id:"standardchartered",name:"Standard Chartered",mark:"SC",color:"#008c8c",aliases:["standard chartered"]},
  {id:"uob",name:"UOB",mark:"UOB",color:"#07549a",aliases:["uob","united overseas bank"]},
  {id:"cimb",name:"CIMB",mark:"CIMB",color:"#7b1c78",aliases:["cimb"]},
  {id:"woori",name:"Woori Bank",mark:"W",color:"#087b50",aliases:["woori","woori bank"]},
  {id:"scb",name:"SCB",mark:"SCB",color:"#a71930",aliases:["scb","saigon commercial bank"]}
];
const normalizeBankName = value => String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("vi").replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();
function findBankBrand(value,bankBrands=BANK_BRANDS) {
  const n=normalizeBankName(value);
  if(!n) return null;
  return bankBrands.find(bank=>bank.aliases.some(alias=>{
    const a=normalizeBankName(alias);
    return (" "+n+" ").includes(" "+a+" ");
  }))||null;
}
const walletProfile = (name,bankBrands=BANK_BRANDS) => {
  const n=normalizeBankName(name);
  const bank=findBankBrand(name,bankBrands);
  if(bank) return {tone:"bank",label:bank.name,accent:bank.color||"#d4af6a"};
  if(/tiet kiem|savings/.test(n)) return {tone:"savings",label:"Tiết kiệm",accent:"#d4af6a"};
  if(/chung khoan|dau tu|investment|stock/.test(n)) return {tone:"stock",label:"Đầu tư",accent:"#8fa8e8"};
  if(/tien mat|cash/.test(n)) return {tone:"cash",label:"Tiền mặt",accent:"#58c98e"};
  if(/bank|ngan hang/.test(n)) return {tone:"bank",label:"Ngân hàng",accent:"#7fb6cf"};
  return {tone:"other",label:"Ví khác",accent:"#c9a86a"};
};
const BANK_LOGO_URLS = {
  acb:"https://cdn.vietqr.io/img/ACB.svg", mb:"https://cdn.vietqr.io/img/MB.svg",
  vietinbank:"https://cdn.vietqr.io/img/ICB.svg", techcombank:"https://cdn.vietqr.io/img/TCB.svg",
  vietcombank:"https://cdn.vietqr.io/img/VCB.svg", bidv:"https://cdn.vietqr.io/img/BIDV.svg",
  agribank:"https://cdn.vietqr.io/img/VBA.svg", vpbank:"https://cdn.vietqr.io/img/VPB.svg",
  tpbank:"https://cdn.vietqr.io/img/TPB.svg", sacombank:"https://cdn.vietqr.io/img/STB.svg",
  hdbank:"https://cdn.vietqr.io/img/HDB.svg", shb:"https://cdn.vietqr.io/img/SHB.svg",
  vib:"https://cdn.vietqr.io/img/VIB.svg", msb:"https://cdn.vietqr.io/img/MSB.svg",
  ocb:"https://cdn.vietqr.io/img/OCB.svg", eximbank:"https://cdn.vietqr.io/img/EIB.svg",
  seabank:"https://cdn.vietqr.io/img/SEAB.svg", lpbank:"https://cdn.vietqr.io/img/LPB.svg",
  abbank:"https://cdn.vietqr.io/img/ABB.svg", namabank:"https://cdn.vietqr.io/img/NAB.svg",
  bacabank:"https://cdn.vietqr.io/img/BAB.svg", pvcombank:"https://cdn.vietqr.io/img/PVCB.svg"
};
const BANK_TEXT_MARKS = {
  acb:{text:"ACB",bg:"#0874bd",fg:"#ffffff",size:"19px",tracking:"1px"},
  vpbank:{text:"VPB",bg:"#16864a",fg:"#ffffff",size:"18px",tracking:"1px"},
  vietinbank:{text:"VTB",bg:"#dceeff",fg:"#064b83",size:"18px",tracking:"1px"},
  techcombank:{text:"TCB",bg:"#e21d2b",fg:"#ffffff",size:"18px",tracking:"1px"},
  agribank:{text:"AGR",bg:"#a71930",fg:"#ffffff",size:"18px",tracking:"1px"}
};
function WalletVisual({name,type,bankBrands=BANK_BRANDS}) {
  const n=normalizeBankName(name);
  const bank=findBankBrand(name,bankBrands);
  const walletType=type||(bank||/bank|ngan hang/.test(n)?"bank":/tiet kiem|savings/.test(n)?"savings":/chung khoan|dau tu|investment|stock/.test(n)?"investment":/tien mat|cash/.test(n)?"cash":"other");
  if(bank) {
    const mark=BANK_TEXT_MARKS[bank.id]||{text:bank.mark||String(bank.name||"NH").replace(/[^A-Za-z]/g,"").slice(0,4).toUpperCase(),bg:bank.color||"#246b9b",fg:"#ffffff",size:"16px",tracking:".5px"};
    return <span className={"wallet-brand-mark wallet-brand-"+bank.id} role="img" aria-label={bank.name} title={bank.name}>
      <span className="wallet-brand-fallback" aria-hidden="true" style={{"--bank-color":mark.bg,"--bank-fg":mark.fg,"--bank-size":mark.size,"--bank-tracking":mark.tracking}}>{mark.text}</span>
    </span>;
  }
  if(walletType==="savings") return <span className="wallet-kind-mark savings"><PiggyBank size={21}/></span>;
  if(walletType==="cash") return <span className="wallet-kind-mark cash"><Banknote size={21}/></span>;
  if(walletType==="investment"||walletType==="stock") return <span className="wallet-kind-mark stock"><BarChart3 size={21}/></span>;
  if(walletType==="bank") return <span className="wallet-brand-mark wallet-brand-generic" role="img" aria-label={"Ngân hàng "+name} title={name}><Landmark size={22}/></span>;
  return <span className="wallet-kind-mark other"><Wallet size={21}/></span>;
}
function groupForTransaction(tx) { return tx.canonicalGroup || categoryFor(tx.originalCategory || tx.category).group; }
const classifyCache = new WeakMap();
function classify(tx) {
  if (tx && typeof tx === "object") {
    const cached = classifyCache.get(tx);
    if (cached) return cached;
  }
  let result;
  if (tx.transferPairId || tx.raw?.walletTransfer) result = "wallet_transfer";
  else if (String(tx.flowType||"")==="adjustment" || groupForTransaction(tx)==="Điều chỉnh – không tính thu chi" || tx.category==="Điều chỉnh số dư") result = "adjustment";
  else if (String(tx.flowType||"").startsWith("loan_")) result = "transfer";
  else {
    const group = tx.canonicalGroup || categoryFor(tx.originalCategory || tx.category).group;
    const raw = String(tx.originalCategory || "").trim();
    const amount = Number(tx.amount)||0;
    if (["Nạp Tiền","Rút Tiền","Chuyển Tiền","Nạp Ví","Gửi Tiết Kiệm","Rút Tiết Kiệm","Nạp Tiền CK","Nap Tiền CK","Rút Tiền CK","Đáo Hạn TK","Tất Toán TK","Chứng Khoán","Góp Họ","Cho Vay","Thu Nợ","Đi Vay"].includes(raw)) result = "transfer";
    else if (TRANSFER_GROUPS.includes(group) || group.includes("điều chuyển") || group.includes("Cho vay") || group.includes("Vay và trả nợ") || tx.category === "Giao dịch chứng khoán") result = "transfer";
    else if (raw === "Bán Hàng Shopee" || raw === "Bán Hàng Chotot" || raw === "Chợ Tốt") result = "income";
    else if (group === "Cần rà soát" || group === "Đầu tư và tài chính – cần đối chiếu" || tx.category === "Lãi / lợi nhuận đầu tư") result = "review";
    else if (group === "Thu nhập" || group === "Kinh doanh và bán hàng") result = amount < 0 ? "expense" : "income";
    else result = amount < 0 ? "expense" : amount > 0 ? "income" : "review";
  }
  if (tx && typeof tx === "object") classifyCache.set(tx, result);
  return result;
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

class AppRenderBoundary extends React.Component {
  constructor(props){super(props);this.state={error:null};}
  static getDerivedStateFromError(error){return {error};}
  componentDidCatch(error,info){console.error("MyFinance render error:",error,info);}
  render(){
    if(this.state.error)return <div className="auth-shell"><div className="auth-card"><h2>Không tải được nội dung trang</h2><p className="auth-intro">{String(this.state.error?.message||this.state.error)}</p><button className="primary-btn full" onClick={()=>window.location.reload()}>Tải lại ứng dụng</button></div></div>;
    return this.props.children;
  }
}

// Passcode cục bộ theo từng tài khoản trên từng thiết bị.
const pinStorageKey = userId => "myfinance247.pin.v1." + userId;
const checkPin = async (pin, record) => {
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

function AuthScreen() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = Browser.addListener("browserFinished", () => setBusy(false));
    return () => { handle.then(h => h.remove()).catch(() => {}); };
  }, []);
  const signInWithGoogle = async () => {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const native = Capacitor.isNativePlatform();
      const redirectTo = native ? MYFINANCE_AUTH_REDIRECT : window.location.origin + window.location.pathname;
      const { data, error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo, skipBrowserRedirect: native }
      });
      if (authError) throw authError;
      if (native) {
        if (!data?.url) throw new Error("Không nhận được địa chỉ đăng nhập Google.");
        await Browser.open({ url: data.url });
      }
    } catch (err) {
      setError(err?.message || "Không thể đăng nhập bằng Google. Vui lòng thử lại.");
      setBusy(false);
    }
  };
  return <div className="auth-shell"><div className="auth-card auth-login-card">
    <div className="auth-hero">
      <div className="auth-logo" aria-hidden="true">247</div>
      <b className="auth-app-name">MyFinance</b>
      <small className="auth-app-tag">Quản lý tài chính cá nhân</small>
    </div>
    <h1>Chào mừng trở lại</h1>
    <p className="auth-intro">Đăng nhập để xem ví, giao dịch và lịch nhắc của bạn.</p>
    <ul className="auth-benefits">
      <li><ShieldCheck size={16}/><span>Dữ liệu tách riêng theo tài khoản</span></li>
      <li><Cloud size={16}/><span>Đồng bộ an toàn với Supabase</span></li>
      <li><Smartphone size={16}/><span>Mở khoá bằng passcode hoặc vân tay</span></li>
    </ul>
    <button type="button" className="google-auth-btn" onClick={signInWithGoogle} disabled={busy}>
      <span className="google-auth-mark" aria-hidden="true">G</span>
      <span>{busy ? "Đang kết nối Google..." : "Tiếp tục với Google"}</span>
      {busy && <LoaderCircle className="spin" size={17}/>} 
    </button>
    {error && <div className="auth-message" role="alert">{error}</div>}
    <small className="auth-foot">Không cần tạo mật khẩu MyFinance.</small>
    <small className="auth-foot auth-foot-sub">Đăng nhập an toàn bằng tài khoản Google.</small>
  </div></div>;
}

function PinGate({mode,onSubmit,onCancel,error,busy,onBiometric,biometricAvailable}) {
  const [currentPin,setCurrentPin]=useState("");
  const [newPin,setNewPin]=useState("");
  const [confirmPin,setConfirmPin]=useState("");
  const setup=mode==="setup", change=mode==="change", unlock=!setup&&!change;
  const submit=async e=>{
    e.preventDefault();
    if(!setup && !/^\d{4,6}$/.test(currentPin)){return;}
    if(setup||change){
      if(!/^\d{4,6}$/.test(newPin)){return;}
      if(newPin!==confirmPin){return;}
    }
    await onSubmit({currentPin,newPin});
  };
  return <div className={unlock?"auth-shell pin-unlock-shell":"auth-shell"}><div className={unlock?"auth-card pin-card pin-unlock-card":"auth-card pin-card"}>
    {!unlock&&<div className="brand auth-brand"><div className="brand-mark">247</div><div><b>MyFinance</b><small>Khóa riêng trên thiết bị này</small></div></div>}
    {unlock&&<div className="pin-fingerprint-mark"><Fingerprint size={38} strokeWidth={1.7}/></div>}
    {!unlock&&<div className="auth-symbol"><LockKeyhole size={25}/></div>}
    <h1>{setup?"Tạo mã PIN":change?"Đổi mã PIN":"Mở khóa"}</h1>
    {!unlock&&<p className="auth-intro">{setup?"Tạo mã PIN từ 4–6 chữ số. Những lần mở ứng dụng trên thiết bị này sẽ yêu cầu mã PIN.":"Nhập mã PIN hiện tại rồi tạo mã mới."}</p>}
    <form onSubmit={submit}>
      {!setup&&<label>{change?"Mã PIN hiện tại":"Mã PIN"}<div className="auth-input"><LockKeyhole size={17}/><input type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={currentPin} onChange={e=>setCurrentPin(e.target.value.replace(/\D/g,""))} placeholder="Nhập mã PIN" required/></div></label>}
      {(setup||change)&&<><label>{change?"Mã PIN mới":"Tạo mã PIN"}<div className="auth-input"><LockKeyhole size={17}/><input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={newPin} onChange={e=>setNewPin(e.target.value.replace(/\D/g,""))} placeholder="4–6 chữ số" required/></div></label><label>Nhập lại mã PIN<div className="auth-input"><LockKeyhole size={17}/><input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={confirmPin} onChange={e=>setConfirmPin(e.target.value.replace(/\D/g,""))} placeholder="Nhập lại mã PIN" required/></div></label></>}
      {error&&<div className="auth-message">{error}</div>}
      <button className="primary-btn full" disabled={busy}>{busy?<LoaderCircle className="spin"/>:null}{setup?"Lưu mã PIN":change?"Đổi mã PIN":"Mở khóa bằng PIN"}</button>
      {!setup&&!change&&biometricAvailable&&<button type="button" className="pin-biometric-button" onClick={onBiometric} disabled={busy}><Fingerprint size={25} strokeWidth={1.8}/><span>Dùng vân tay</span></button>}
      {change&&<button type="button" className="auth-switch" onClick={onCancel}>Hủy</button>}
    </form>
    {!unlock&&<small className="auth-foot">Mã PIN được bảo vệ bằng PBKDF2 và lưu trên thiết bị; không thay thế mật khẩu tài khoản.</small>}
  </div></div>;
}

function MainApp() {
  const [session,setSession] = useState(null);
  const [authChecked,setAuthChecked] = useState(false);
  const [data,setData] = useState({transactions:[],accounts:[]});
  const [cloudReady,setCloudReady] = useState(false);
  const [accountOpeningBalances,setAccountOpeningBalances] = useState({});
  const [categoryRows,setCategoryRows] = useState([]);
  const [categoryForm,setCategoryForm] = useState({id:"",name:"",kind:"expense"});
  const [categoryBusy,setCategoryBusy] = useState(false);
  const [categoryEditTarget,setCategoryEditTarget] = useState(null);
  const [pendingDeleteCategory,setPendingDeleteCategory] = useState(null);
  const [reminders,setReminders] = useState([]);
  const [reminderNotificationStatus,setReminderNotificationStatus] = useState(null);
  const [checkingReminderNotifications,setCheckingReminderNotifications] = useState(false);
  const dueAlertKeys = useRef(new Set());
  const [showReminderForm,setShowReminderForm] = useState(false);
  const [editingReminder,setEditingReminder] = useState(null);
  const [reminderBusy,setReminderBusy] = useState(false);
  const [reminderForm,setReminderForm] = useState({title:"",note:"",date:new Date().toLocaleDateString("en-CA"),time:"08:00",recurrence:"",customRecurrence:"",type:"general",person:"",amount:"",notificationOffsetMinutes:"0"});
  const [showTotalBalance,setShowTotalBalance] = useState(false);
  const [dashboardRange,setDashboardRange] = useState("week");
  const [cloudBusy,setCloudBusy] = useState(false);
  const [cloudMessage,setCloudMessage] = useState("");
  const [cloudSyncStatus,setCloudSyncStatus] = useState("synced");
  const [tab,setTab] = useState("home");
  const [theme,setTheme] = useState(()=>{try{return localStorage.getItem("myfinance.theme.v1")==="light"?"light":"dark";}catch{return "dark";}});
  const [bankBrands,setBankBrands] = useState(BANK_BRANDS);
  useEffect(()=>{document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;try{localStorage.setItem("myfinance.theme.v1",theme);}catch{}},[theme]);
  const [showAccountPanel,setShowAccountPanel] = useState(false);
  const [showCategoryPanel,setShowCategoryPanel] = useState(false);
  const [showFirstLoginGuide,setShowFirstLoginGuide] = useState(false);
  const [guideBusy,setGuideBusy] = useState(false);
  const [guideError,setGuideError] = useState("");
  const [isLocked,setIsLocked] = useState(false);
  const [appIsActive,setAppIsActive] = useState(false);
  const [lockError,setLockError] = useState("");
  const [lockBusy,setLockBusy] = useState(false);
  const biometricAttempted = useRef(false);
  const [query,setQuery] = useState("");
  const [period,setPeriod] = useState("all");
  const [dateFrom,setDateFrom] = useState("");
  const [dateTo,setDateTo] = useState("");
  const [txReviewOnly,setTxReviewOnly] = useState(false);
  const [reportPeriod,setReportPeriod] = useState("month");
  const [showAllCategories,setShowAllCategories] = useState(false);
  const [reportOpen,setReportOpen] = useState({movements:false,review:false});
  const [showForm,setShowForm] = useState(false);
  const [showImport,setShowImport] = useState(false);
  const [showWalletForm,setShowWalletForm] = useState(false);
  const [showWalletPanel,setShowWalletPanel] = useState(false);
  const [showQrPanel,setShowQrPanel] = useState(false);
  const [walletForm,setWalletForm] = useState({name:"",type:"bank",opening:"0"});
  const [walletBusy,setWalletBusy] = useState(false);
  const [pendingDeleteWallet,setPendingDeleteWallet] = useState("");
  const [qrCodes,setQrCodes] = useState([]);
  const [qrCodeName,setQrCodeName] = useState("");
  const [qrCodeBusy,setQrCodeBusy] = useState(false);
  const [activeQrCode,setActiveQrCode] = useState(null);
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
  const [activeWalletName,setActiveWalletName] = useState("");
  const [walletHistoryFilter,setWalletHistoryFilter] = useState("all");
  const [walletOrder,setWalletOrder] = useState([]);
  const walletHoldTimer = useRef(null);
  const walletHoldTriggered = useRef(false);
  const walletHoldStart = useRef(null);
  // Sắp xếp ví bằng cách giữ và kéo: bật khi giữ lâu, tắt khi chạm ra ngoài ví.
  const [walletSorting,setWalletSorting] = useState(false);
  const [draggingWallet,setDraggingWallet] = useState("");
  const walletCardRefs = useRef(new Map());
  const walletDragOrder = useRef([]);
  const walletDragName = useRef("");
  const [form,setForm] = useState(()=>({...localDateTimeParts(),amount:"",kind:"expense",wallet:"",fromWallet:"",toWallet:"",adjustmentDirection:"decrease",excludeAdjustment:true,category:"",note:"",counterparty:""}));
  useEffect(()=>{const names=data.accounts||[];setForm(f=>({...f,wallet:names.includes(f.wallet)?f.wallet:(pickDefaultWallet(names)||names[0]||""),fromWallet:names.includes(f.fromWallet)?f.fromWallet:(pickDefaultWallet(names)||names[0]||""),toWallet:names.includes(f.toWallet)?f.toWallet:(names.find(x=>x!==(f.fromWallet||pickDefaultWallet(names)||names[0]))||names[0]||"")}));},[session?.user?.id,data.accounts]);
  useEffect(()=>{const fallback=pickDefaultExpenseCategory(categoryRows);if(!fallback)return;setForm(f=>{if(f.kind!=="expense")return f;const valid=(categoryRows||[]).some(row=>row.flow_type==="expense"&&String(row.canonical_name||"").trim()===String(f.category||"").trim());return valid?f:{...f,category:fallback};});},[categoryRows,form.kind]);
  const openTransactionForm=()=>{setForm(f=>({...f,...localDateTimeParts(),kind:"expense",wallet:pickDefaultWallet(data.accounts)||f.wallet,category:pickDefaultExpenseCategory(categoryRows)||f.category}));setShowForm(true);};
  useEffect(()=>{setQrCodes([]);setActiveQrCode(null);},[session?.user?.id]);
  const fileRef = useRef(null);
  const transactions = data.transactions || [];
  const amountSuggestions = useMemo(() => {
    const flow = form.kind === "income" ? "income" : form.kind === "expense" ? "expense" : form.kind === "wallet_transfer" ? "wallet_transfer" : form.kind.startsWith("loan_") ? "loan" : "all";
    const stats = new Map();
    for (const tx of transactions) {
      const amount = Math.round(Math.abs(Number(tx.amount) || 0));
      if (!amount) continue;
      const txFlow = tx.flowType || tx.raw?.flowType || classify(tx);
      const matches = flow === "all" || flow === "wallet_transfer" ? (flow === "all" || txFlow === "wallet_transfer" || classify(tx) === "wallet_transfer") : flow === "loan" ? String(txFlow).startsWith("loan_") : classify(tx) === flow;
      if (!matches) continue;
      const current = stats.get(amount) || { count: 0, recent: 0 };
      current.count += 1;
      current.recent = Math.max(current.recent, new Date(tx.createdAt || tx.date || 0).getTime() || 0);
      stats.set(amount, current);
    }
    return [...stats.entries()].sort((a,b)=>b[1].count-a[1].count||b[1].recent-a[1].recent).slice(0,60).map(([amount])=>amount);
  }, [transactions, form.kind]);

  useEffect(()=>{
    if(!isSupabaseConfigured){setAuthChecked(true);return;}
    let alive=true;
    let recoveryAuthPending=false;
    const handleAuthDeepLink=async url=>{
      try{
        const incoming=new URL(url);
        if(incoming.protocol!=="com.vieclamhp247.myfinance:")return;
        if(incoming.hostname==="payment"&&incoming.pathname==="/return"){
          setTab("payment");
          return;
        }
        if(incoming.hostname!=="auth"||incoming.pathname!=="/callback")return;
        const params=new URLSearchParams(incoming.search);
        const hashParams=new URLSearchParams(incoming.hash.replace(/^#/,""));
        const errorDescription=params.get("error_description")||hashParams.get("error_description");
        if(errorDescription)throw new Error(errorDescription);
        const code=params.get("code");
        if(code){
          const {error}=await supabase.auth.exchangeCodeForSession(code);
          if(error)throw error;
          await Browser.close().catch(()=>{});
        }else{
          const access_token=hashParams.get("access_token")||params.get("access_token");
          const refresh_token=hashParams.get("refresh_token")||params.get("refresh_token");
          if(access_token&&refresh_token){
            const {error}=await supabase.auth.setSession({access_token,refresh_token});
            if(error)throw error;
          }else{
            throw new Error("Liên kết xác thực không chứa mã đăng nhập hợp lệ. Hãy yêu cầu gửi lại email.");
          }
        }
        const recovery=(params.get("type")||hashParams.get("type"))==="recovery"||recoveryAuthPending;
        if(recovery){
          window.history.replaceState({},document.title,window.location.pathname+window.location.search+"#type=recovery");
          setShowAccountPanel(true);
        }else{
          window.history.replaceState({},document.title,window.location.pathname+window.location.search);
          setShowAccountPanel(false);
        }
      }catch(error){
        console.error("MyFinance auth deep link:",error);
        setToast("Không hoàn tất được xác thực: "+(error?.message||"Liên kết không hợp lệ."));
      }
    };
    let listener;
    Promise.resolve(CapacitorApp.addListener("appUrlOpen",event=>handleAuthDeepLink(event.url)))
      .then(handle=>{listener=handle;if(!alive)handle.remove();})
      .catch(error=>console.warn("Không đăng ký được bộ nhận liên kết ứng dụng:",error));
    CapacitorApp.getLaunchUrl().then(launch=>{if(launch?.url)handleAuthDeepLink(launch.url);}).catch(()=>{});
    supabase.auth.getSession().then(({data:{session}})=>{if(alive){const userId=session?.user?.id;let shouldLock=false;if(userId){try{shouldLock=!!localStorage.getItem(pinStorageKey(userId));}catch{}}setIsLocked(shouldLock);biometricAttempted.current=false;setSession(session);setAuthChecked(true);}});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,next)=>{if(event==="SIGNED_IN"||event==="SIGNED_OUT"){const userId=next?.user?.id;let shouldLock=false;if(userId){try{shouldLock=!!localStorage.getItem(pinStorageKey(userId));}catch{}}setIsLocked(shouldLock);biometricAttempted.current=false;}setSession(next);if(event==="PASSWORD_RECOVERY"){recoveryAuthPending=true;window.history.replaceState({},document.title,window.location.pathname+window.location.search+"#type=recovery");setShowAccountPanel(true);}});
    return ()=>{alive=false;listener?.remove();subscription.unsubscribe();};
  },[]);

  useEffect(()=>{
    const userId=session?.user?.id;
    if(!userId)return;
    let active=true;
    const loadBankCatalog=async()=>{
      const {data:rows,error}=await supabase.from("mf_bank_brands").select("id,name,mark,color,aliases,logo_url,sort_order").eq("is_active",true).order("sort_order");
      if(error){console.warn("Không tải được danh mục ngân hàng từ Supabase:",error.message);return;}
      if(!active||!Array.isArray(rows)||!rows.length)return;
      const catalog=rows.map(row=>({id:row.id,name:row.name,mark:row.mark,color:row.color,aliases:Array.isArray(row.aliases)?row.aliases:[],logoUrl:row.logo_url||BANK_LOGO_URLS[row.id]||null}));
      BANK_BRANDS=catalog;
      setBankBrands(catalog);
      const {data:accounts}=await supabase.from("mf_accounts").select("id,name,bank_code").eq("user_id",userId).is("bank_code",null);
      for(const account of accounts||[]){
        const matched=findBankBrand(account.name,catalog);
        if(matched)await supabase.from("mf_accounts").update({bank_code:matched.id}).eq("id",account.id).eq("user_id",userId);
      }
    };
    loadBankCatalog();
    return()=>{active=false;};
  },[session?.user?.id]);

  useEffect(()=>{
    if(!session?.user?.id) { setIsLocked(false); return; }
    let enabled=false;
    try { enabled=!!localStorage.getItem(pinStorageKey(session.user.id)); } catch {}
    setIsLocked(enabled);
    setLockError("");
    biometricAttempted.current=false;
  },[session?.user?.id]);

  useEffect(()=>{
    let handle;
    let active=true;
    const onAppState=({isActive})=>{
      setAppIsActive(!!isActive);
      if(!isActive) {
        biometricAttempted.current=false;
        if(session?.user?.id) {
          try { if(localStorage.getItem(pinStorageKey(session.user.id))) setIsLocked(true); } catch {}
        }
      }
    };
    CapacitorApp.addListener("appStateChange",onAppState).then(h=>{handle=h;if(!active)h.remove();}).catch(()=>{});
    CapacitorApp.getState().then(state=>{if(active)setAppIsActive(!!state.isActive);}).catch(()=>{if(active)setAppIsActive(true);});
    return ()=>{active=false;handle?.remove();};
  },[session?.user?.id]);

  useEffect(()=>{
    if(!appIsActive || !isLocked || !session?.user?.id || biometricAttempted.current) return;
    let enabled=false;
    try { enabled=localStorage.getItem("mf.quicklock.bio.v1."+session.user.id)==="1"; } catch {}
    if(!enabled) return;
    biometricAttempted.current=true;
    BiometricAuth.authenticate({reason:"Mở khóa MyFinance",allowDeviceCredential:true,androidTitle:"Mở khóa MyFinance",androidSubtitle:"Xác thực để xem dữ liệu tài chính",cancelTitle:"Dùng passcode",iosFallbackTitle:"Dùng mã thiết bị"})
      .then(()=>{setIsLocked(false);setLockError("");})
      .catch(()=>{biometricAttempted.current=false;});
  },[appIsActive,isLocked,session?.user?.id]);

  // Nút Back của Android và phím Escape: đóng lớp đang mở trước.
  const backAction = useRef(null);
  backAction.current = () => {
    if(showFirstLoginGuide)return true;
    if(activeQrCode){setActiveQrCode(null);return true;}
    if(categoryEditTarget||pendingDeleteCategory){if(!categoryBusy){setCategoryEditTarget(null);setPendingDeleteCategory(null);}return true;}
    if(pendingDeleteWallet){if(!walletBusy)setPendingDeleteWallet("");return true;}
    if(showForm){setShowForm(false);return true;}
    if(showReminderForm){setShowReminderForm(false);return true;}
    if(showImport){setShowImport(false);return true;}
    if(showWalletForm){setShowWalletForm(false);return true;}
    if(showWalletPanel){setShowWalletPanel(false);return true;}
    if(showQrPanel){setShowQrPanel(false);return true;}
    if(showCategoryPanel){setShowCategoryPanel(false);return true;}
    if(showAccountPanel){setShowAccountPanel(false);return true;}
    if(tab!=="home"){setTab("home");return true;}
    return false;
  };
  useEffect(()=>{
    if(!Capacitor.isNativePlatform())return;
    let disposed=false;
    let handle=null;
    CapacitorApp.addListener("backButton",()=>{
      const handled=backAction.current?.();
      if(!handled)CapacitorApp.exitApp().catch(()=>{});
    }).then(h=>{handle=h;if(disposed)h.remove();}).catch(error=>console.warn("Không đăng ký được nút Back:",error));
    return()=>{disposed=true;handle?.remove();};
  },[]);
  // Phím Escape đóng lớp đang mở; phím Tab chỉ di chuyển bên trong hộp thoại đang mở.
  useEffect(()=>{
    const onKeyDown=event=>{
      if(event.key==="Escape"){if(backAction.current?.())event.preventDefault();return;}
      keepFocusInDialog(event);
    };
    document.addEventListener("keydown",onKeyDown);
    return()=>document.removeEventListener("keydown",onKeyDown);
  },[]);

  useEffect(()=>{
    const userId=session?.user?.id;
    if(!userId){setCloudReady(false);setData({transactions:[],accounts:[]});setReminders([]);setCategoryRows([]);setAccountOpeningBalances({});setWalletOrder([]);setWalletSorting(false);return;}
    dueAlertKeys.current.clear();
    let hasCache=false;
    try{
      const raw=localStorage.getItem(cacheKey(userId));
      if(raw){
        const cached=JSON.parse(raw);
        if(cached&&Array.isArray(cached.transactions)&&Array.isArray(cached.accounts)){
          setData(cached);setCloudReady(true);hasCache=true;
        }
      }
    }catch(error){console.warn("MyFinance local cache:",error?.message||error);}
    if(!hasCache){setCloudReady(false);setData({transactions:[],accounts:[]});setReminders([]);setCategoryRows([]);setAccountOpeningBalances({});setWalletOrder([]);setWalletSorting(false);}
    setCloudBusy(!hasCache);setCloudSyncStatus("syncing");setCloudMessage("");
    // Cache-first: hiển thị dữ liệu trên máy trước, đồng bộ Cloud chạy nền.
    Promise.resolve().then(()=>syncAllDataRef.current?.(false,!hasCache)).catch(error=>console.warn("MyFinance startup sync:",error?.message||error));
  },[session?.user?.id]);

  useEffect(()=>{
    const offline=()=>{setCloudSyncStatus("error");setCloudMessage("Thiết bị đang mất kết nối mạng.");};
    window.addEventListener("offline",offline);
    return()=>window.removeEventListener("offline",offline);
  },[]);

  const syncAllDataRef=useRef(null);
  const autoSyncTimer=useRef(null);
  const autoSyncRunning=useRef(false);
  const lastSuccessfulSyncAt=useRef(0);
  const pendingSync=useRef({requested:false,manual:false,forceFull:false});
  const activeUserIdRef=useRef(null);
  activeUserIdRef.current=session?.user?.id||null;
  const syncAllData=async(manual=false,forceFull=false)=>{
    const userId=session?.user?.id;
    if(!userId||!supabase)return;
    // Gộp sự kiện phát sinh trong lúc đang đồng bộ thành tối đa một lượt tiếp theo.
    if(autoSyncRunning.current){
      pendingSync.current.requested=true;
      pendingSync.current.manual=pendingSync.current.manual||manual;
      pendingSync.current.forceFull=pendingSync.current.forceFull||forceFull;
      return;
    }
    // Focus/Resume/Realtime có thể phát liên tiếp; bỏ lượt kiểm tra trùng ngay sau lần thành công.
    if(!manual&&!forceFull&&Date.now()-lastSuccessfulSyncAt.current<15000)return;
    if(!navigator.onLine){setCloudSyncStatus("error");setCloudMessage("Thiết bị đang mất kết nối mạng.");setCloudBusy(false);if(manual)setToast("Không thể đồng bộ: thiết bị đang mất kết nối mạng.");return;}
    autoSyncRunning.current=true;
    const syncStartedAt=new Date().toISOString();
    setCloudSyncStatus("syncing");setCloudMessage("");
    try{
      const [a,c,r]=await Promise.all([
        supabase.from("mf_accounts").select("*").eq("user_id",userId).order("name"),
        supabase.from("mf_categories").select("id,user_id,original_name,canonical_name,group_name,flow_type,is_system").or("user_id.is.null,user_id.eq."+userId).order("canonical_name"),
        supabase.from("mf_reminders").select("*").eq("user_id",userId).order("due_at")
      ]);
      if(a.error||c.error||r.error)throw a.error||c.error||r.error;
      // Tài khoản đã đổi trong lúc chờ mạng: bỏ kết quả cũ để không trộn dữ liệu hai tài khoản.
      if(activeUserIdRef.current!==userId)return;
      const accounts=a.data||[];
      const accountNames=accounts.map(x=>x.name);
      const cachedNames=(data.accounts||[]).slice().sort().join("|");
      const nextNames=accountNames.slice().sort().join("|");
      const cursorKey="myfinance247.sync-cursor.v1."+userId;
      const savedCursor=localStorage.getItem(cursorKey);
      const lastFullSync=Number(localStorage.getItem("myfinance247.full-sync-at.v1."+userId)||0);
      const fullSync=forceFull||!savedCursor||!cloudReady||cachedNames!==nextNames||Date.now()-lastFullSync>24*60*60*1000;
      const transactionRows=[];
      const pageSize=1000;
      for(let offset=0;;offset+=pageSize){
        let query=supabase.from("mf_transactions").select("*").eq("user_id",userId)
          .order("occurred_at",{ascending:false}).order("created_at",{ascending:false}).order("id",{ascending:true})
          .range(offset,offset+pageSize-1);
        if(!fullSync){
          const overlap=new Date(Math.max(0,Date.parse(savedCursor)-2000)).toISOString();
          query=query.gte("updated_at",overlap);
        }
        const {data:page,error}=await query;
        if(error)throw error;
        transactionRows.push(...(page||[]));
        if(!page||page.length<pageSize)break;
      }
      const accountNameById=new Map(accounts.map(account=>[account.id,account.name]));
      const tx=transactionRows.map(x=>{
        const savedFlowType=x.original_data?.flowType||x.flow_type;
        return {id:x.id,date:x.occurred_at,createdAt:x.created_at,amount:Number(x.amount),currency:x.currency,wallet:accountNameById.get(x.account_id)||"Chưa xác định",category:x.canonical_category||"Chưa phân loại",originalCategory:x.original_category||"",canonicalGroup:x.canonical_group||"Cần rà soát",note:x.note||"",duplicateFlag:x.duplicate_flag||"",reviewFlag:x.review_flag||"",flowType:savedFlowType,transferPairId:x.transfer_pair_id||null,excludedFromReports:!!x.excluded_from_reports,raw:{...(x.original_data||{}),flowType:savedFlowType,walletTransfer:!!x.transfer_pair_id}};
      });
      const loadedCategories=Array.isArray(c.data)?c.data.filter(x=>x&&typeof x==="object"):[];
      // Bảo đảm mỗi tài khoản có danh mục Chi "Góp họ"; chỉ bổ sung nếu chưa tồn tại,
      // không sửa danh mục cũ hoặc giao dịch đã ghi nhận.
      const hasGopHoExpense=loadedCategories.some(x=>x.flow_type==="expense"&&String(x.canonical_name||"").trim().normalize("NFC").toLocaleLowerCase("vi")==="góp họ");
      if(!hasGopHoExpense){
        const {data:gopHoCategory,error:gopHoError}=await supabase.from("mf_categories").insert({
          user_id:userId,original_name:"Góp họ",canonical_name:"Góp họ",
          group_name:"Chi tiêu",flow_type:"expense",is_system:false
        }).select("id,user_id,original_name,canonical_name,group_name,flow_type,is_system").single();
        if(gopHoError)throw gopHoError;
        loadedCategories.push(gopHoCategory);
      }
      if(activeUserIdRef.current!==userId)return;
      setCategoryRows(loadedCategories);
      setReminders(r.data||[]);
      setAccountOpeningBalances(Object.fromEntries(accounts.map(x=>[x.name,Number(x.opening_balance)||0])));
      setData(current=>{
        const merged=fullSync?tx:[...new Map([...(current.transactions||[]),...tx].map(item=>[item.id,item])).values()];
        return {transactions:merged.sort(sortNewestFirst),accounts:accountNames};
      });
      try{
        localStorage.setItem(cursorKey,syncStartedAt);
        if(fullSync)localStorage.setItem("myfinance247.full-sync-at.v1."+userId,String(Date.now()));
      }catch(error){console.warn("MyFinance sync cursor:",error);}
      setCloudReady(true);setCloudSyncStatus("synced");setCloudBusy(false);
      lastSuccessfulSyncAt.current=Date.now();
    }catch(error){
      // Giữ nguyên cache đang hiển thị; lần có mạng hoặc sự kiện tiếp theo sẽ thử đồng bộ lại.
      console.warn("MyFinance background sync:",error?.message||error);
      setCloudSyncStatus("error");
      setCloudBusy(false);
      if(manual)setToast("Chưa đồng bộ được: "+(error?.message||"Lỗi kết nối."));
    }finally{
      autoSyncRunning.current=false;
      if(pendingSync.current.requested){
        const next=pendingSync.current;
        pendingSync.current={requested:false,manual:false,forceFull:false};
        // Lượt này được yêu cầu trong lúc truy vấn trước đang chạy nên phải được phép chạy ngay.
        lastSuccessfulSyncAt.current=0;
        setTimeout(()=>syncAllDataRef.current?.(next.manual,next.forceFull),500);
      }
    }
  };
  syncAllDataRef.current=syncAllData;

  // Tải lại dữ liệu im lặng khi có thay đổi từ thiết bị khác hoặc khi ứng dụng kết nối lại.
  useEffect(()=>{
    const userId=session?.user?.id;
    if(!userId||!supabase)return;
    let disposed=false;
    const scheduleSync=payload=>{
      if(autoSyncTimer.current)clearTimeout(autoSyncTimer.current);
      // Chỉ UPDATE/DELETE giao dịch mới cần đối soát toàn bộ; Resume/Online và INSERT là tăng dần.
      const forceFull=payload?.table==="mf_transactions"&&(payload?.eventType==="UPDATE"||payload?.eventType==="DELETE");
      autoSyncTimer.current=setTimeout(()=>{if(!disposed)syncAllDataRef.current?.(false,forceFull);},800);
    };
    const channel=supabase.channel("myfinance-live-"+userId)
      .on("postgres_changes",{event:"*",schema:"public",table:"mf_accounts",filter:"user_id=eq."+userId},scheduleSync)
      .on("postgres_changes",{event:"*",schema:"public",table:"mf_transactions",filter:"user_id=eq."+userId},scheduleSync)
      .on("postgres_changes",{event:"*",schema:"public",table:"mf_categories",filter:"user_id=eq."+userId},scheduleSync)
      .on("postgres_changes",{event:"*",schema:"public",table:"mf_reminders",filter:"user_id=eq."+userId},scheduleSync)
      .subscribe();
    const onReconnect=()=>scheduleSync();
    const onVisible=()=>{if(document.visibilityState==="visible")scheduleSync();};
    window.addEventListener("online",onReconnect);
    window.addEventListener("focus",onReconnect);
    document.addEventListener("visibilitychange",onVisible);
    const appListener=CapacitorApp.addListener("appStateChange",state=>{if(state.isActive)scheduleSync();});
    return()=>{
      disposed=true;
      if(autoSyncTimer.current)clearTimeout(autoSyncTimer.current);
      window.removeEventListener("online",onReconnect);
      window.removeEventListener("focus",onReconnect);
      document.removeEventListener("visibilitychange",onVisible);
      channel.unsubscribe();
      appListener.then(listener=>listener.remove()).catch(()=>{});
    };
  },[session?.user?.id]);

  useEffect(()=>{
    if(!session?.user?.id||!cloudReady)return;
    if(session.user.user_metadata?.myfinance_onboarding_pending===true){setShowFirstLoginGuide(true);setGuideError("");}
    else setShowFirstLoginGuide(false);
  },[session?.user?.id,session?.user?.user_metadata?.myfinance_onboarding_pending,cloudReady]);
  const dismissFirstLoginGuide=async()=>{
    if(!session?.user?.id)return;
    setGuideBusy(true);setGuideError("");
    try{
      const nextMetadata={...(session.user.user_metadata||{}),myfinance_onboarding_pending:false};
      const {data:updated,error}=await supabase.auth.updateUser({data:nextMetadata});
      if(error)throw error;
      if(updated?.user)setSession(current=>current?({...current,user:updated.user}):current);
      setShowFirstLoginGuide(false);
    }catch(e){setGuideError(e.message||"Chưa lưu được trạng thái đã xem hướng dẫn. Hãy thử lại.");}
    finally{setGuideBusy(false);}
  };
  useEffect(()=>{
    if(!session?.user?.id||!cloudReady)return;
    try{saveDataCache(session.user.id,data);}
    catch(error){console.warn("MyFinance cache save:",error);}
  },[data,session?.user?.id,cloudReady]);

  // Lập lịch bằng Android native khi dữ liệu thay đổi; đồng bộ lại mỗi lần quay lại app.
  // Android có thể xóa exact alarms khi người dùng đổi quyền Alarms & reminders.
  useEffect(()=>{
    if(!session?.user?.id||!cloudReady||cloudSyncStatus!=="synced")return;
    let active=true;
    let syncing=false;
    const syncNativeReminders=async()=>{
      if(syncing)return;
      syncing=true;
      try{
        const allowed=await ensureReminderNotificationPermission(session.user.id);
        if(active&&allowed)await syncReminderNotifications(session.user.id,reminders);
      }finally{syncing=false;}
    };
    syncNativeReminders();
    const onResume=()=>{
      if(document.visibilityState==="visible")syncNativeReminders();
    };
    window.addEventListener("focus",onResume);
    document.addEventListener("visibilitychange",onResume);
    return()=>{
      active=false;
      window.removeEventListener("focus",onResume);
      document.removeEventListener("visibilitychange",onResume);
    };
  },[session?.user?.id,cloudReady,reminders]);
  // Nhắc nhẹ trong ứng dụng theo đúng mốc người dùng đã chọn.
  useEffect(()=>{
    if(!session?.user?.id||!cloudReady)return;
    const checkReminderTimes=()=>{
      const now=Date.now();
      const dueNow=reminders.filter(item=>{
        if(item.status!=="active")return false;
        const dueAt=new Date(item.due_at).getTime();
        if(!Number.isFinite(dueAt))return false;
        const notifyAt=dueAt-getReminderOffset(session.user.id,item.id)*60000;
        const key=String(item.id)+":"+String(item.due_at)+":"+String(notifyAt);
        if(notifyAt>now||dueAlertKeys.current.has(key))return false;
        dueAlertKeys.current.add(key);
        return true;
      });
      if(dueNow.length)setToast(dueNow.length===1?"Đến lịch: "+dueNow[0].title:"Bạn có "+dueNow.length+" lịch cần nhớ.");
    };
    checkReminderTimes();
    const timer=setInterval(checkReminderTimes,15000);
    const onResume=()=>checkReminderTimes();
    window.addEventListener("focus",onResume);
    document.addEventListener("visibilitychange",onResume);
    return()=>{clearInterval(timer);window.removeEventListener("focus",onResume);document.removeEventListener("visibilitychange",onResume);};
  },[session?.user?.id,cloudReady,reminders]);
  useEffect(()=>{if(!session?.user?.id)return;try{const saved=JSON.parse(localStorage.getItem(`myfinance247.wallet-order.${session.user.id}`)||"[]");if(Array.isArray(saved))setWalletOrder(saved);}catch{}},[session?.user?.id]);
  useEffect(()=>{
    if(!session?.user?.id||!walletOrder.length)return;
    try{localStorage.setItem(`myfinance247.wallet-order.${session.user.id}`,JSON.stringify(walletOrder));}
    catch(error){console.warn("MyFinance wallet order:",error);}
  },[walletOrder,session?.user?.id]);
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(""),3000);return()=>clearTimeout(t);},[toast]);

  const searchIndex=useMemo(()=>{
    const map=new Map();
    for(const t of transactions){
      map.set(t,[t.note,t.category,t.originalCategory,t.canonicalGroup,t.wallet,t.counterparty,t.recipient,t.bank,t.bankName,t.accountNumber,t.transactionId,t.reference,t.id,t.sourceName,t.reviewFlag,t.duplicateFlag,String(t.amount),money(t.amount),t.raw?JSON.stringify(t.raw):""].filter(Boolean).join(" ").toLocaleLowerCase("vi"));
    }
    return map;
  },[transactions]);
  const recentTransactions=useMemo(()=>transactions.slice().sort(sortNewestFirst).slice(0,5),[transactions]);
  const visible=useMemo(()=>{
    const q=query.trim().toLocaleLowerCase("vi");
    const now=new Date();
    const previousMonthStart=new Date(now.getFullYear(),now.getMonth()-1,1);
    const previousMonthEnd=new Date(now.getFullYear(),now.getMonth(),0,23,59,59,999);
    const from=dateFrom?new Date(dateFrom+"T00:00:00"):null;
    const to=dateTo?new Date(dateTo+"T23:59:59.999"):null;
    return transactions.filter(t=>{
      const d=new Date(t.date);
      const inPeriod=period==="all"||(period==="month"&&d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear())||(period==="year"&&d.getFullYear()===now.getFullYear())||(period==="previousMonth"&&d>=previousMonthStart&&d<=previousMonthEnd);
      const inDateRange=(!from||d>=from)&&(!to||d<=to);
      const searchable=searchIndex.get(t)||"";
      const kind=classify(t);
      return !["wallet_transfer","adjustment"].includes(kind)&&(!txReviewOnly||t.reviewFlag||t.duplicateFlag||kind==="review")&&inPeriod&&inDateRange&&(!q||searchable.includes(q));
    }).sort(sortNewestFirst);
  },[transactions,searchIndex,query,period,dateFrom,dateTo,txReviewOnly]);
  const totals=useMemo(()=>transactions.reduce((a,t)=>{const kind=classify(t),amount=Number(t.amount)||0;if(kind==="income")a.income+=Math.abs(amount);else if(kind==="expense")a.expense+=Math.abs(amount);else if(kind==="adjustment"&&!t.excludedFromReports){if(amount>0)a.income+=amount;else if(amount<0)a.expense+=Math.abs(amount);}if(kind==="wallet_transfer"||kind==="transfer")a.transfer+=Math.abs(amount);return a;},{income:0,expense:0,transfer:0}),[transactions]);
   const dashboardMonthTotals=useMemo(()=>{
    const now=new Date();
    return transactions.reduce((sum,t)=>{
      const d=new Date(t.date),kind=classify(t),amount=Math.abs(Number(t.amount)||0);
      if(d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth()){
        if(kind==="income")sum.income+=amount;
        else if(kind==="expense")sum.expense+=amount;
      }
      return sum;
    },{income:0,expense:0});
  },[transactions]);
  const dashboardSeries=useMemo(()=>{
    const now=new Date();
    const buckets=dashboardRange==="month"
      ? Array.from({length:Math.min(5,Math.ceil(now.getDate()/7))},(_,i)=>({label:"T"+(i+1),income:0,expense:0}))
      : Array.from({length:7},(_,i)=>{const d=new Date(now);d.setDate(now.getDate()-6+i);return {label:["CN","T2","T3","T4","T5","T6","T7"][d.getDay()],date:d.toLocaleDateString("en-CA"),income:0,expense:0};});
    const bucketsByDate=dashboardRange==="month"?null:new Map(buckets.map(b=>[b.date,b]));
    for(const t of transactions){
      const kind=classify(t);
      if(kind!=="income"&&kind!=="expense")continue;
      const d=new Date(t.date);
      if(Number.isNaN(d.getTime()))continue;
      if(dashboardRange==="month"){
        if(d.getFullYear()!==now.getFullYear()||d.getMonth()!==now.getMonth())continue;
        const index=Math.floor((d.getDate()-1)/7);
        if(buckets[index])buckets[index][kind]+=Math.abs(Number(t.amount)||0);
      }else{
        const bucket=bucketsByDate.get(d.toLocaleDateString("en-CA"));
        if(bucket)bucket[kind]+=Math.abs(Number(t.amount)||0);
      }
    }
    const max=Math.max(1,...buckets.flatMap(x=>[x.income,x.expense]));
    return buckets.map(x=>({...x,incomeHeight:Math.max(3,x.income/max*100),expenseHeight:Math.max(3,x.expense/max*100)}));
  },[transactions,dashboardRange]);
  const reportPeriodLabel=reportPeriod==="month"?"Tháng này":reportPeriod==="previousMonth"?"Tháng trước":reportPeriod==="year"?"Năm nay":"Tất cả";
  const reportTransactions=useMemo(()=>{
    const now=new Date();
    const from=reportPeriod==="month"?new Date(now.getFullYear(),now.getMonth(),1):reportPeriod==="previousMonth"?new Date(now.getFullYear(),now.getMonth()-1,1):reportPeriod==="year"?new Date(now.getFullYear(),0,1):null;
    const to=reportPeriod==="month"?new Date(now.getFullYear(),now.getMonth()+1,0,23,59,59,999):reportPeriod==="previousMonth"?new Date(now.getFullYear(),now.getMonth(),0,23,59,59,999):reportPeriod==="year"?new Date(now.getFullYear(),11,31,23,59,59,999):null;
    return transactions.filter(t=>{const d=new Date(t.date);return (!from||d>=from)&&(!to||d<=to);});
  },[transactions,reportPeriod]);
  const reportTotals=useMemo(()=>reportTransactions.reduce((a,t)=>{
    const kind=classify(t),amount=Number(t.amount)||0;
    if(kind==="income")a.income+=Math.abs(amount);
    else if(kind==="expense")a.expense+=Math.abs(amount);
    else if(kind==="adjustment"&&!t.excludedFromReports){if(amount>0)a.income+=amount;else if(amount<0)a.expense+=Math.abs(amount);}
    return a;
  },{income:0,expense:0}),[reportTransactions]);
  const reportMovementTransactions=useMemo(()=>reportTransactions.filter(t=>["wallet_transfer","adjustment"].includes(classify(t))).sort(sortNewestFirst),[reportTransactions]);
  const reviewTransactions=useMemo(()=>transactions.filter(t=>t.reviewFlag||t.duplicateFlag||classify(t)==="review").sort(sortNewestFirst),[transactions]);
  const reviewCount=reviewTransactions.length;
  const reportTrend=useMemo(()=>{
    const now=new Date();
    const buckets=Array.from({length:6},(_,i)=>{const d=new Date(now.getFullYear(),now.getMonth()-5+i,1);return {key:d.getFullYear()+"-"+d.getMonth(),label:"T"+(d.getMonth()+1),current:i===5,income:0,expense:0};});
    const bucketByKey=new Map(buckets.map(b=>[b.key,b]));
    for(const t of transactions){
      const kind=classify(t),amount=Number(t.amount)||0,d=new Date(t.date);
      if(Number.isNaN(d.getTime()))continue;
      const bucket=bucketByKey.get(d.getFullYear()+"-"+d.getMonth());
      if(!bucket)continue;
      if(kind==="income")bucket.income+=Math.abs(amount);
      else if(kind==="expense")bucket.expense+=Math.abs(amount);
      else if(kind==="adjustment"&&!t.excludedFromReports){if(amount>0)bucket.income+=amount;else if(amount<0)bucket.expense+=Math.abs(amount);}
    }
    const max=Math.max(1,...buckets.flatMap(b=>[b.income,b.expense]));
    return buckets.map(b=>({...b,incomeHeight:b.income?Math.max(4,b.income/max*100):0,expenseHeight:b.expense?Math.max(4,b.expense/max*100):0}));
  },[transactions]);
  const categoryBreakdown=useMemo(()=>{
    const map={};
    for(const t of reportTransactions){if(classify(t)==="expense")map[t.category]=(map[t.category]||0)+Math.abs(Number(t.amount)||0);}
    const rows=Object.entries(map).sort((a,b)=>b[1]-a[1]);
    const categoryTotal=rows.reduce((s,[,v])=>s+v,0),max=Math.max(1,...rows.map(([,v])=>v));
    return rows.map(([name,val])=>({name,val,pct:categoryTotal?val/categoryTotal*100:0,width:Math.max(3,val/max*100)}));
  },[reportTransactions]);
  const byWallet=useMemo(()=>{
    const sums=new Map();
    for(const t of transactions){
      const current=sums.get(t.wallet)||{net:0,count:0};
      current.net+=Number(t.amount)||0;
      current.count+=1;
      sums.set(t.wallet,current);
    }
    return (data.accounts||[]).map(name=>{
      const sum=sums.get(name)||{net:0,count:0};
      const opening=Number(accountOpeningBalances[name])||0;
      return {name,net:opening+sum.net,opening,count:sum.count};
    });
  },[data,transactions,accountOpeningBalances]);
  const orderedWallets=useMemo(()=>{const rank=new Map(walletOrder.map((name,i)=>[name,i]));return [...byWallet].sort((a,b)=>(rank.get(a.name)??9999)-(rank.get(b.name)??9999)||a.name.localeCompare(b.name,"vi"));},[byWallet,walletOrder]);
  const walletTotalNet=useMemo(()=>orderedWallets.reduce((sum,w)=>sum+w.net,0),[orderedWallets]);
  const walletTotalOpening=useMemo(()=>orderedWallets.reduce((sum,w)=>sum+w.opening,0),[orderedWallets]);
  const walletTotalCount=useMemo(()=>orderedWallets.reduce((sum,w)=>sum+w.count,0),[orderedWallets]);
  const activeWallet=orderedWallets.find(w=>w.name===activeWalletName)||null;
  const activeWalletProfile=activeWallet?walletProfile(activeWallet.name,bankBrands):null;
  const activeWalletTransactions=useMemo(()=>transactions.filter(t=>t.wallet===activeWalletName).sort(sortNewestFirst),[transactions,activeWalletName]);
  const activeWalletTotals=useMemo(()=>activeWalletTransactions.reduce((sum,t)=>{const kind=classify(t),signed=Number(t.amount)||0,amount=Math.abs(signed);if(kind==="income")sum.income+=amount;else if(kind==="expense")sum.expense+=amount;else if(kind==="adjustment"&&!t.excludedFromReports){if(signed>0)sum.income+=amount;else sum.expense+=amount;}else sum.other+=amount;return sum;},{income:0,expense:0,other:0}),[activeWalletTransactions]);
  const visibleWalletTransactions=useMemo(()=>activeWalletTransactions.filter(t=>{const kind=classify(t);return walletHistoryFilter==="all"||(walletHistoryFilter==="income"&&kind==="income")||(walletHistoryFilter==="expense"&&kind==="expense")||(walletHistoryFilter==="other"&&kind!=="income"&&kind!=="expense");}),[activeWalletTransactions,walletHistoryFilter]);

  const endWalletSort=()=>{setWalletSorting(false);setDraggingWallet("");walletDragName.current="";};
  const beginWalletSort=name=>{
    clearTimeout(walletHoldTimer.current);
    walletHoldTriggered.current=true;
    walletDragOrder.current=orderedWallets.map(w=>w.name);
    walletDragName.current=name;
    setDraggingWallet(name);
    setWalletSorting(true);
    hapticTap("medium");
  };
  const startWalletHold=(name,event)=>{
    walletHoldTriggered.current=false;
    clearTimeout(walletHoldTimer.current);
    if(walletSorting){beginWalletSort(name);return;}
    walletHoldStart.current={x:event.clientX,y:event.clientY};
    walletHoldTimer.current=setTimeout(()=>beginWalletSort(name),450);
  };
  const cancelWalletHold=()=>{clearTimeout(walletHoldTimer.current);};
  const moveWalletHold=event=>{
    if(walletSorting)return;
    const start=walletHoldStart.current;
    if(start&&Math.hypot(event.clientX-start.x,event.clientY-start.y)>10)clearTimeout(walletHoldTimer.current);
  };
  useEffect(()=>{
    if(!walletSorting)return;
    let dragging=walletDragName.current;
    const cardAt=y=>{
      for(const [name,el] of walletCardRefs.current){
        if(!el||!el.isConnected)continue;
        const rect=el.getBoundingClientRect();
        if(y>=rect.top&&y<=rect.bottom)return name;
      }
      return "";
    };
    const place=target=>{
      if(!dragging||!target||target===dragging)return;
      const names=walletDragOrder.current.slice();
      const from=names.indexOf(dragging),to=names.indexOf(target);
      if(from<0||to<0||from===to)return;
      names.splice(from,1);names.splice(to,0,dragging);
      walletDragOrder.current=names;
      setWalletOrder(names);
      hapticTap("light");
    };
    const onDown=event=>{
      const card=event.target?.closest?.(".wallet-card");
      if(!card){endWalletSort();return;}
      const name=card.getAttribute("data-wallet")||"";
      if(!name)return;
      dragging=name;walletDragName.current=name;setDraggingWallet(name);
    };
    const onMove=event=>{
      if(!dragging)return;
      if(event.cancelable)event.preventDefault();
      place(cardAt(event.clientY));
      if(event.clientY<110)window.scrollBy(0,-14);
      else if(event.clientY>window.innerHeight-110)window.scrollBy(0,14);
    };
    const onTouchMove=event=>{if(dragging&&event.cancelable)event.preventDefault();};
    const onUp=()=>{dragging="";walletDragName.current="";setDraggingWallet("");};
    window.addEventListener("pointerdown",onDown,true);
    window.addEventListener("pointermove",onMove,{passive:false});
    window.addEventListener("touchmove",onTouchMove,{passive:false});
    window.addEventListener("pointerup",onUp,true);
    window.addEventListener("pointercancel",onUp,true);
    return ()=>{
      window.removeEventListener("pointerdown",onDown,true);
      window.removeEventListener("pointermove",onMove);
      window.removeEventListener("touchmove",onTouchMove);
      window.removeEventListener("pointerup",onUp,true);
      window.removeEventListener("pointercancel",onUp,true);
    };
  },[walletSorting]);
  const loanBalances=useMemo(()=>transactions.reduce((a,t)=>{const k=t.flowType||t.raw?.flowType;const n=Math.abs(Number(t.amount)||0);if(k==="loan_out")a.receivable+=n;if(k==="loan_collect")a.receivable-=n;if(k==="loan_in")a.payable+=n;if(k==="loan_repay")a.payable-=n;return a;},{receivable:0,payable:0}),[transactions]);
  const totalAssets=useMemo(()=>byWallet.reduce((sum,w)=>sum+w.net,0)+loanBalances.receivable-loanBalances.payable,[byWallet,loanBalances]);

  const saveRows=async(rows,batchId=null)=>{
    const userId=session.user.id;
    const names=[...new Set(rows.map(t=>t.wallet||"Chưa xác định"))];
    const accountRows=names.map(name=>({user_id:userId,name,account_type:/chứng khoán/i.test(name)?"investment":/tiết kiệm/i.test(name)?"savings":/bank|acb|vietin/i.test(name)?"bank":"cash",bank_code:findBankBrand(name,bankBrands)?.id||null}));
    const accountRequest=supabase.from("mf_accounts").upsert(accountRows,{onConflict:"user_id,name"}).select("id,name");
    const categoryRequest=supabase.from("mf_categories").select("id,original_name,canonical_name,group_name,flow_type").or("user_id.is.null,user_id.eq."+userId);
    const [{data:accounts,error:accountError},{data:cats,error:catError}]=await Promise.all([accountRequest,categoryRequest]);
    if(accountError)throw accountError;
    if(catError)throw catError;
    const accountByName=new Map((accounts||[]).map(a=>[a.name,a.id]));
    const catByOriginal=new Map((cats||[]).filter(c=>c.original_name).map(c=>[c.original_name,c]));
    const catByCanonical=new Map((cats||[]).filter(c=>c.canonical_name).map(c=>[c.canonical_name,c]));
    const payload=rows.map(t=>{
      const c=catByOriginal.get(t.originalCategory)||catByCanonical.get(t.category);
      return {id:t.id,user_id:userId,updated_at:new Date().toISOString(),account_id:accountByName.get(t.wallet||"Chưa xác định")||null,occurred_at:parseDate(t.date).toISOString(),amount:Number(t.amount)||0,currency:t.currency||"VND",flow_type:(String(t.flowType||"").startsWith("loan_")||classify(t)==="wallet_transfer")?"transfer":(t.flowType||classify(t)),category_id:c?.id||null,original_category:t.originalCategory||null,canonical_category:t.category||c?.canonical_name||"Chưa phân loại",canonical_group:t.canonicalGroup||c?.group_name||"Cần rà soát",note:t.note||"",excluded_from_reports:classify(t)==="adjustment"?!!t.excludedFromReports:!["income","expense"].includes(classify(t)),transfer_pair_id:t.transferPairId||null,created_at:t.createdAt||new Date().toISOString(),duplicate_flag:t.duplicateFlag||null,review_flag:t.reviewFlag||null,source_name:t.sourceName||null,source_row_number:t.sourceIndex??null,original_data:{...(t.raw||{}),...(String(t.flowType||"").startsWith("loan_")?{flowType:t.flowType}: {})},import_batch_id:batchId};
    });
    for(let i=0;i<payload.length;i+=250){
      const {error}=await supabase.from("mf_transactions").upsert(payload.slice(i,i+250),{onConflict:"id"});
      if(error)throw error;
    }
    return names;
  };

  const saveQrPayment=async record=>{
    const selected=categoryRows.find(x=>x.canonical_name===record.category&&x.flow_type==="expense");
    const item={id:record.id,date:new Date(record.date).toISOString(),createdAt:new Date().toISOString(),amount:-Math.abs(Number(record.amount)||0),currency:"VND",wallet:record.wallet,category:record.category,originalCategory:selected?.original_name||record.category,canonicalGroup:selected?.group_name||"Chi tiêu",note:record.note||("Chuyển khoản QR · "+(record.recipient||record.account||"")),flowType:"expense",raw:{source:"VietQR",recipient:record.recipient||"",account:record.account||"",bankBin:record.bankBin||""}};
    await saveRows([item]);
    setData(d=>({...d,transactions:[...d.transactions,item],accounts:[...new Set([...(d.accounts||[]),item.wallet])]}));
    setToast("Đã ghi nhận khoản chi chuyển khoản QR.");
  };

  const addTx=async()=>{
    const amount=parseVndInput(form.amount);
    if(!amount||!form.date){setToast("Vui lòng chọn ngày giao dịch và nhập số tiền.");return;}
    const occurredAt=new Date(form.date+"T12:00:00").toISOString();
    const recordedAt=new Date().toISOString();
    if(form.kind==="wallet_transfer"){
      if(!form.fromWallet||!form.toWallet){setToast("Bạn cần chọn đủ ví nguồn và ví nhận.");return;}
      if(form.fromWallet===form.toWallet){setToast("Ví nguồn và ví nhận phải khác nhau.");return;}
      const pairId=keyId(),note=form.note.trim()||("Chuyển từ "+form.fromWallet+" sang "+form.toWallet);
      const pair=[
        {id:keyId(),transferPairId:pairId,date:occurredAt,createdAt:recordedAt,amount:-amount,currency:"VND",wallet:form.fromWallet,category:"Chuyển ví",originalCategory:"Chuyển ví",canonicalGroup:"Chuyển ví nội bộ",note,flowType:"transfer",raw:{walletTransfer:true,transferPairId:pairId,direction:"out",counterWallet:form.toWallet}},
        {id:keyId(),transferPairId:pairId,date:occurredAt,createdAt:recordedAt,amount:amount,currency:"VND",wallet:form.toWallet,category:"Chuyển ví",originalCategory:"Chuyển ví",canonicalGroup:"Chuyển ví nội bộ",note,flowType:"transfer",raw:{walletTransfer:true,transferPairId:pairId,direction:"in",counterWallet:form.fromWallet}}
      ];
      try{setCloudBusy(true);await saveRows(pair);setData(d=>({...d,transactions:[...d.transactions,...pair],accounts:[...new Set([...d.accounts,form.fromWallet,form.toWallet])]}));setShowForm(false);setForm(f=>({...f,...localDateTimeParts(),amount:"",note:"",kind:"expense",wallet:pickDefaultWallet([...(data.accounts||[]),form.fromWallet,form.toWallet]),category:pickDefaultExpenseCategory(categoryRows)}));setToast("Đã chuyển ví. Số dư hai ví đã được cập nhật.");}
      catch(e){setToast("Chưa chuyển được: "+(e.message||"Lỗi kết nối"));}
      finally{setCloudBusy(false);}
      return;
    }
    if(!form.wallet){setToast("Bạn cần chọn ví trước khi ghi giao dịch.");setTab("settings");return;}
    if(form.kind==="adjustment"){
      const signed=form.adjustmentDirection==="increase"?amount:-amount;
      const item={id:keyId(),date:occurredAt,createdAt:recordedAt,amount:signed,currency:"VND",wallet:form.wallet,category:"Điều chỉnh số dư",originalCategory:"Điều chỉnh",canonicalGroup:"Điều chỉnh – không tính thu chi",note:form.note.trim()||"Kiểm kê và điều chỉnh số dư",flowType:"adjustment",excludedFromReports:!!form.excludeAdjustment,raw:{adjustment:true,direction:form.adjustmentDirection,excludedFromReports:!!form.excludeAdjustment}};
      try{setCloudBusy(true);await saveRows([item]);setData(d=>({...d,transactions:[...d.transactions,item],accounts:[...new Set([...d.accounts,item.wallet])]}));setShowForm(false);setForm(f=>({...f,...localDateTimeParts(),amount:"",note:"",kind:"expense",excludeAdjustment:true,wallet:pickDefaultWallet([...(data.accounts||[]),item.wallet]),category:pickDefaultExpenseCategory(categoryRows)}));setToast("Đã điều chỉnh số dư ví và lưu lịch sử kiểm kê.");}
      catch(e){setToast("Chưa điều chỉnh được: "+(e.message||"Lỗi kết nối"));}
      finally{setCloudBusy(false);}
      return;
    }
    const selected=categoryRows.find(x=>x.canonical_name===form.category && x.flow_type===form.kind);
    const loanKinds=["loan_out","loan_collect","loan_in","loan_repay"];
    const flowType=loanKinds.includes(form.kind)?form.kind:null;
    const signedAmount=["expense","loan_out","loan_repay"].includes(form.kind)?-amount:amount;
    const loanLabel={loan_out:"Cho vay",loan_collect:"Thu hồi nợ",loan_in:"Đi vay",loan_repay:"Trả nợ"}[form.kind];
    const item={id:keyId(),date:occurredAt,createdAt:recordedAt,amount:signedAmount,currency:"VND",wallet:form.wallet,category:loanLabel||form.category,originalCategory:loanLabel||selected?.original_name||form.category,canonicalGroup:flowType?"Vay và trả nợ":(selected?.group_name|| (form.kind==="income"?"Thu nhập":"Chi tiêu")),note:form.note|| (loanLabel?loanLabel+" · "+form.counterparty:""),raw:{flowType,counterparty:form.counterparty},flowType,reviewFlag:""};
    try{setCloudBusy(true);await saveRows([item]);setData(d=>({...d,transactions:[...d.transactions,item],accounts:[...new Set([...d.accounts,item.wallet])]}));setShowForm(false);setForm(f=>({...f,...localDateTimeParts(),amount:"",note:"",counterparty:"",kind:"expense",wallet:pickDefaultWallet([...(data.accounts||[]),item.wallet]),category:pickDefaultExpenseCategory(categoryRows)}));setToast("Đã lưu giao dịch lên đám mây.");}
    catch(e){setToast("Chưa lưu được: "+(e.message||"Lỗi kết nối"));}
    finally{setCloudBusy(false);}
  };

  const importFile=async file=>{
    if(!file)return;
    try{
      const XLSX=await import("xlsx");const buf=await file.arrayBuffer();const wb=XLSX.read(buf,{type:"array",cellDates:true,cellFormula:false,cellHTML:false});
      const sheetName=wb.SheetNames.find(n=>n==="Giao dịch - giữ nguyên")||wb.SheetNames[0];
      const rows=XLSX.utils.sheet_to_json(wb.Sheets[sheetName],{defval:"",raw:true});
      const imported=rows.map(normalizeRow).map(t=>({...t,createdAt:new Date().toISOString()}));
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
  const saveWallet=async()=>{const name=walletForm.name.trim();const opening=parseVndInput(walletForm.opening);if(!name){setToast("Nhập tên ví.");return;}if((data.accounts||[]).some(x=>x.toLocaleLowerCase("vi")===name.toLocaleLowerCase("vi"))){setToast("Tên ví đã tồn tại.");return;}setWalletBusy(true);try{const bank=findBankBrand(name,bankBrands);const {data:created,error}=await supabase.from("mf_accounts").insert({user_id:session.user.id,name,account_type:walletForm.type,opening_balance:opening,opening_balance_date:new Date().toLocaleDateString("en-CA"),bank_code:bank?.id||null}).select("*").single();if(error)throw error;setData(d=>({...d,accounts:[...(d.accounts||[]),created.name]}));setAccountOpeningBalances(v=>({...v,[created.name]:Number(created.opening_balance)||0}));setWalletOrder(v=>[...v,created.name]);setWalletForm({name:"",type:"bank",opening:"0"});setShowWalletForm(false);setToast(bank?"Đã thêm ví và tự động gắn icon "+bank.name+".":"Đã thêm ví mới.");}catch(e){setToast("Không thêm được ví: "+(e.message||"Lỗi"));}finally{setWalletBusy(false);}};
  const renameWallet=async oldName=>{const name=window.prompt("Sửa tên ví:",oldName);if(name===null)return;const trimmed=name.trim();if(!trimmed){setToast("Tên ví không được để trống.");return;}if(trimmed===oldName)return;if((data.accounts||[]).some(x=>x!==oldName&&x.toLocaleLowerCase("vi")===trimmed.toLocaleLowerCase("vi"))){setToast("Tên ví đã tồn tại.");return;}setWalletBusy(true);try{const {data:account,error:findError}=await supabase.from("mf_accounts").select("id").eq("user_id",session.user.id).eq("name",oldName).maybeSingle();if(findError)throw findError;if(!account)throw new Error("Không tìm thấy ví.");const {data:updated,error}=await supabase.from("mf_accounts").update({name:trimmed}).eq("id",account.id).eq("user_id",session.user.id).select("id,name").single();if(error)throw error;setData(d=>({...d,accounts:(d.accounts||[]).map(x=>x===oldName?updated.name:x)}));setAccountOpeningBalances(v=>{const n={...v};if(Object.prototype.hasOwnProperty.call(n,oldName)){n[updated.name]=n[oldName];delete n[oldName];}return n;});setWalletOrder(v=>v.map(x=>x===oldName?updated.name:x));setToast("Đã đổi tên ví thành "+updated.name+".");}catch(e){setToast("Không sửa được tên ví: "+(e.message||"Lỗi"));}finally{setWalletBusy(false);}};
  const deleteWallet=name=>setPendingDeleteWallet(name);
  const confirmDeleteWallet=async()=>{const name=pendingDeleteWallet;if(!name)return;setWalletBusy(true);try{const {data:account,error:findError}=await supabase.from("mf_accounts").select("id").eq("user_id",session.user.id).eq("name",name).maybeSingle();if(findError)throw findError;if(!account){throw new Error("Không tìm thấy ví.");}const {count,error:countError}=await supabase.from("mf_transactions").select("id",{count:"exact",head:true}).eq("user_id",session.user.id).eq("account_id",account.id);if(countError)throw countError;if((count||0)>0){setToast("Ví đang có "+count+" giao dịch. Không xóa để bảo toàn lịch sử.");setPendingDeleteWallet("");return;}const {error}=await supabase.from("mf_accounts").delete().eq("id",account.id).eq("user_id",session.user.id);if(error)throw error;setData(d=>({...d,accounts:(d.accounts||[]).filter(x=>x!==name)}));setAccountOpeningBalances(v=>{const n={...v};delete n[name];return n;});setWalletOrder(v=>v.filter(x=>x!==name));setToast("Đã xóa ví.");setPendingDeleteWallet("");}catch(e){setToast("Không xóa được ví: "+(e.message||"Lỗi"));}finally{setWalletBusy(false);}};
  const saveCategory=async()=>{const name=categoryForm.name.trim();if(!name){setToast("Nhập tên danh mục.");return;}setCategoryBusy(true);try{const payload={user_id:session.user.id,original_name:name,canonical_name:name,group_name:categoryForm.kind==="income"?"Thu nhập":"Chi tiêu",flow_type:categoryForm.kind,is_system:false};let result;if(categoryForm.id){result=await supabase.from("mf_categories").update(payload).eq("id",categoryForm.id).eq("user_id",session.user.id).select().single();}else{result=await supabase.from("mf_categories").insert(payload).select().single();}if(result.error)throw result.error;setCategoryRows(rows=>categoryForm.id?rows.map(x=>x.id===categoryForm.id?result.data:x):[...rows,result.data]);setCategoryForm({id:"",name:"",kind:"expense"});setToast("Đã lưu danh mục.");}catch(e){setToast("Không lưu được danh mục: "+(e.message||"Lỗi"));}finally{setCategoryBusy(false);}};
  const renameCategory=async()=>{if(!categoryEditTarget)return;const name=categoryEditTarget.name.trim();if(!name){setToast("Tên danh mục không được để trống.");return;}setCategoryBusy(true);try{const {data:updated,error}=await supabase.from("mf_categories").update({original_name:name,canonical_name:name,group_name:categoryEditTarget.kind==="income"?"Thu nhập":"Chi tiêu",flow_type:categoryEditTarget.kind,is_system:false}).eq("id",categoryEditTarget.id).eq("user_id",session.user.id).select().single();if(error)throw error;setCategoryRows(rows=>rows.map(x=>x.id===updated.id?updated:x));setCategoryEditTarget(null);setToast("Đã cập nhật tên danh mục.");}catch(e){setToast("Không sửa được danh mục: "+(e.message||"Lỗi"));}finally{setCategoryBusy(false);}};
  const deleteCategory=async()=>{if(!pendingDeleteCategory)return;const id=pendingDeleteCategory.id;setCategoryBusy(true);try{const {data:archived,error}=await supabase.from("mf_categories").update({flow_type:"review",group_name:"Danh mục đã ẩn"}).eq("id",id).eq("user_id",session.user.id).select().single();if(error)throw error;setCategoryRows(rows=>rows.map(x=>x.id===id?archived:x));setPendingDeleteCategory(null);setToast("Đã xóa danh mục. Giao dịch cũ vẫn được giữ nguyên.");}catch(e){setToast("Không xóa được danh mục: "+(e.message||"Lỗi"));}finally{setCategoryBusy(false);}};
  
  const checkReminderNotifications=async()=>{
    setCheckingReminderNotifications(true);
    try{
      await ensureReminderNotificationPermission(session.user.id);
      await syncReminderNotifications(session.user.id,reminders);
      const status=await getReminderNotificationStatus(session.user.id,reminders);
      setReminderNotificationStatus(status);
      if(!status.supported)setToast(status.reason||"Thiết bị không hỗ trợ kiểm tra.");
      else if(status.permission!=="granted")setToast("Chưa có quyền thông báo. Mở Cài đặt điện thoại → Ứng dụng → MyFinance → Thông báo để bật.");
      else if(status.missing>0)setToast("Android chưa giữ đủ lịch nhắc. Hãy kiểm tra quyền và pin nền.");
      else setToast("Android đang giữ đủ "+status.matched+" lịch nhắc.");
    }catch(error){
      setReminderNotificationStatus({supported:true,error:error?.message||"Không đọc được trạng thái Android."});
      setToast("Không kiểm tra được hàng đợi thông báo.");
    }finally{setCheckingReminderNotifications(false);}
  };
  const saveReminder=async()=>{if(!reminderForm.title.trim()||!reminderForm.date){setToast("Nhập tiêu đề và ngày hẹn.");return;}if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(reminderForm.time||"")){setToast("Nhập giờ theo định dạng 24 giờ HH:mm, ví dụ 07:30.");return;}const recurrenceValue=reminderForm.recurrence==="custom"?reminderForm.customRecurrence:reminderForm.recurrence;const recurrenceDays=recurrenceValue?Number(recurrenceValue):null;if(recurrenceDays!==null&&(!Number.isInteger(recurrenceDays)||recurrenceDays<1||recurrenceDays>3650)){setToast("Số ngày lặp phải là số nguyên từ 1 đến 3650.");return;}setReminderBusy(true);try{const dueAt=new Date(reminderForm.date+"T"+(reminderForm.time||"08:00")+":00").toISOString();const payload={user_id:session.user.id,title:reminderForm.title.trim(),note:reminderForm.note.trim()||null,due_at:dueAt,recurrence_days:recurrenceDays,reminder_type:reminderForm.type,person:reminderForm.person.trim()||null,amount:reminderForm.amount?parseVndInput(reminderForm.amount):null,status:"active"};let result;if(editingReminder){result=await supabase.from("mf_reminders").update(payload).eq("id",editingReminder.id).eq("user_id",session.user.id).select().single();}else{result=await supabase.from("mf_reminders").insert(payload).select().single();}if(result.error)throw result.error;saveReminderOffset(session.user.id,result.data.id,Number(reminderForm.notificationOffsetMinutes??60));setReminders(rows=>editingReminder?rows.map(x=>x.id===editingReminder.id?result.data:x):[...rows,result.data].sort((a,b)=>new Date(a.due_at)-new Date(b.due_at)));setShowReminderForm(false);setEditingReminder(null);setToast("Đã lưu lịch hẹn và cập nhật nhắc trên điện thoại.");}catch(e){setToast("Không lưu được lịch: "+(e.message||"Lỗi"));}finally{setReminderBusy(false);}};
  const openNewReminder=()=>{setEditingReminder(null);setReminderForm({title:"",note:"",date:new Date().toLocaleDateString("en-CA"),time:"08:00",recurrence:"",customRecurrence:"",type:"general",person:"",amount:"",notificationOffsetMinutes:"0"});setShowReminderForm(true);};
  const editReminder=r=>{setEditingReminder(r);const d=new Date(r.due_at);const days=r.recurrence_days?Number(r.recurrence_days):0;const preset=["5","7","10","15","30"].includes(String(days))?String(days):days?"custom":"";setReminderForm({title:r.title||"",note:r.note||"",date:new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10),time:d.toTimeString().slice(0,5),recurrence:preset,customRecurrence:preset==="custom"?String(days):"",type:r.reminder_type||"general",person:r.person||"",amount:r.amount?formatVndInput(r.amount):"",notificationOffsetMinutes:String(getReminderOffset(session.user.id,r.id))});setShowReminderForm(true);};
  const completeReminder=async r=>{setReminderBusy(true);try{if(r.recurrence_days){const next=new Date(r.due_at);do{next.setDate(next.getDate()+Number(r.recurrence_days));}while(next<=new Date());const {data:updated,error}=await supabase.from("mf_reminders").update({due_at:next.toISOString(),last_completed_at:new Date().toISOString()}).eq("id",r.id).eq("user_id",session.user.id).select().single();if(error)throw error;setReminders(rows=>rows.map(x=>x.id===r.id?updated:x));setToast("Đã hoàn thành kỳ này. Lịch tiếp theo đã được tạo.");}else{const {data:updated,error}=await supabase.from("mf_reminders").update({status:"completed",last_completed_at:new Date().toISOString()}).eq("id",r.id).eq("user_id",session.user.id).select().single();if(error)throw error;setReminders(rows=>rows.map(x=>x.id===r.id?updated:x));setToast("Đã hoàn thành lịch hẹn.");}}catch(e){setToast("Chưa cập nhật được: "+(e.message||"Lỗi"));}finally{setReminderBusy(false);}};
  const deleteReminder=async r=>{if(!window.confirm("Xóa lịch hẹn này?"))return;setReminderBusy(true);try{const {error}=await supabase.from("mf_reminders").delete().eq("id",r.id).eq("user_id",session.user.id);if(error)throw error;setReminders(rows=>rows.filter(x=>x.id!==r.id));setToast("Đã xóa lịch hẹn.");}catch(e){setToast("Không xóa được: "+(e.message||"Lỗi"));}finally{setReminderBusy(false);}};
  const dueReminders=reminders.filter(r=>r.status==="active"&&new Date(r.due_at)<=new Date());
  const signOut=async()=>{ await clearReminderNotifications(session?.user?.id);setForm(f=>({...f,wallet:"",amount:"",note:"",counterparty:""}));await supabase.auth.signOut();setCloudReady(false);setReminders([]);setCategoryRows([]);setAccountOpeningBalances({});setWalletOrder([]);setWalletSorting(false);setShowTotalBalance(false);setData({transactions:[],accounts:[]});};
      const nav=[["home","Tổng quan",Home],["transactions","Giao dịch",ArrowLeftRight],["wallets","Ví tiền",Wallet],["payment","Thanh toán",Banknote],["settings","Cài đặt",Settings]];
  const openImport=()=>setShowImport(true);

  // Nhập sai passcode 5 lần thì chờ 2 giây, sau đó 4, 8… tối đa 30 giây.
  const lockFails = useRef(0);
  const submitUnlock = async ({currentPin}) => {
    setLockBusy(true);
    setLockError("");
    try{
      const raw=localStorage.getItem(pinStorageKey(session.user.id));
      if(!raw){setIsLocked(false);return;}
      const ok=await checkPin(currentPin,JSON.parse(raw));
      if(ok){lockFails.current=0;setIsLocked(false);return;}
      lockFails.current+=1;
      const count=lockFails.current;
      if(count%5===0){
        const wait=Math.min(30,2**Math.ceil(count/5));
        setLockError("Nhập sai "+count+" lần. Chờ "+wait+" giây rồi thử lại.");
        await new Promise(resolve=>setTimeout(resolve,wait*1000));
      }else{
        setLockError("Mã passcode chưa đúng. Hãy thử lại.");
      }
    }catch(e){setLockError(e.message||"Không kiểm tra được passcode.");}
    finally{setLockBusy(false);}
  };
  if(!isSupabaseConfigured)return <div className="auth-shell"><div className="auth-card"><div className="brand auth-brand"><div className="brand-mark">247</div><div><b>MyFinance</b><small>Quản lý tài chính cá nhân</small></div></div><h1>Chưa cấu hình máy chủ</h1><p className="auth-intro">Website đã được dựng nhưng cần URL và Publishable Key của Supabase trong biến môi trường để bật đăng nhập và đồng bộ.</p></div></div>;
  if(!authChecked)return <div className="auth-shell"><LoaderCircle className="spin"/></div>;
  if(!session)return <AuthScreen/>;
  if(isLocked)return <PinGate mode="unlock" onSubmit={submitUnlock} busy={lockBusy} error={lockError} biometricAvailable={localStorage.getItem("mf.quicklock.bio.v1."+session.user.id)==="1"} onBiometric={()=>{setLockBusy(true);BiometricAuth.authenticate({reason:"Mở khóa MyFinance",allowDeviceCredential:true,androidTitle:"Mở khóa MyFinance",androidSubtitle:"Xác thực để xem dữ liệu tài chính",cancelTitle:"Dùng passcode",iosFallbackTitle:"Dùng mã thiết bị"}).then(()=>{setIsLocked(false);setLockError("");}).catch(e=>setLockError(e.message||"Xác thực không thành công.")).finally(()=>setLockBusy(false));}} />;
  if(!cloudReady)return <div className="auth-shell"><div className="sync-strip"><LoaderCircle className="spin" size={16}/> Đang tải dữ liệu riêng của bạn...</div></div>;

  return <div className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-mark">247</div><div><b>MyFinance</b><small>Quản lý tài chính cá nhân</small></div></div><button type="button" className={`topbar-sync-button is-${cloudSyncStatus}`} onClick={()=>syncAllData(true)} disabled={cloudBusy||cloudSyncStatus==="syncing"} title={cloudSyncStatus==="error"?(cloudMessage||"Đồng bộ thất bại"):cloudSyncStatus==="syncing"?"Đang đồng bộ dữ liệu":"Chạm để đồng bộ toàn bộ dữ liệu"}>{cloudSyncStatus==="syncing"||cloudBusy?<><LoaderCircle size={16} className="spin"/> Đang đồng bộ</>:cloudSyncStatus==="error"?<><Cloud size={16}/> Lỗi kết nối</>:<><Check size={16}/> Đã đồng bộ</>}</button></header>
    <AppRenderBoundary key={tab}><main className={tab==="home"?"content home-redesign":"content"}>
      {cloudMessage&&<div className="notice-card"><Cloud size={20}/><div><b>Chưa kết nối được dữ liệu đám mây</b><p>{cloudMessage}</p></div></div>}
      {cloudBusy&&<div className="sync-strip"><LoaderCircle className="spin" size={15}/> Đang đồng bộ dữ liệu...</div>}
      {tab==="home"&&<>
        <div className="mf-demo-content">
          <div className="mf-demo-heading">
            <div>
              <span className="mf-demo-kicker">{new Date().toLocaleDateString("vi-VN",{weekday:"long",day:"2-digit",month:"long"})}</span>
              <h1>{new Date().getHours()<11?"Chào buổi sáng!":new Date().getHours()<18?"Chào buổi chiều!":"Chào buổi tối!"}</h1>
              <p>Cùng xem lại dòng tiền của bạn hôm nay.</p>
            </div>
            <div className="mf-demo-avatar" aria-label="Ảnh đại diện">
              {session.user.user_metadata?.avatar_url
                ? <img src={session.user.user_metadata.avatar_url} alt="Ảnh đại diện" onError={event=>{event.currentTarget.style.display="none";}}/>
                : (session.user.user_metadata?.full_name||session.user.email?.split("@")[0]||"M").trim().split(/\s+/).filter(Boolean).slice(-2).map(part=>part.charAt(0).toLocaleUpperCase("vi")).join("")}
            </div>
          </div>

          <section className="mf-demo-balance">
            <div className="mf-demo-balance-top">
              <span><span className="mf-demo-live-dot"/> TỔNG TÀI SẢN</span>
              <span className="mf-demo-private"><ShieldCheck size={13}/> Riêng tư</span>
            </div>
            <div className="mf-demo-total">
              <strong>{showTotalBalance?money(totalAssets):"••••••••••"}</strong>
              <button type="button" onClick={()=>setShowTotalBalance(v=>!v)} aria-label={showTotalBalance?"Ẩn số dư":"Hiện số dư"}>{showTotalBalance?<EyeOff size={19}/>:<Eye size={19}/>}</button>
            </div>
            <div className="mf-demo-balance-bottom">
              <div><span>Thu tháng này</span><b>+ {money(dashboardMonthTotals.income)}</b></div>
              <div><span>Chi tháng này</span><b>− {money(dashboardMonthTotals.expense)}</b></div>
            </div>
            <div className="mf-demo-balance-glow"/>
          </section>

          <div className="mf-demo-stats">
            <div className="mf-demo-stat"><div className="mf-demo-stat-icon income"><ArrowDownLeft size={17}/></div><span>Tổng thu</span><b>{money(dashboardMonthTotals.income)}</b><small>Trong tháng này</small></div>
            <div className="mf-demo-stat"><div className="mf-demo-stat-icon expense"><ArrowUpRight size={17}/></div><span>Tổng chi</span><b>{money(dashboardMonthTotals.expense)}</b><small>Trong tháng này</small></div>
          </div>

          <div className="mf-demo-section-title">
            <div><h2>Dòng tiền của bạn</h2><p>Theo dõi thu chi theo thời gian</p></div>
            <select aria-label="Khoảng thời gian biểu đồ" value={dashboardRange} onChange={e=>setDashboardRange(e.target.value)}>
              <option value="week">7 ngày</option><option value="month">Tháng này</option>
            </select>
          </div>
          <section className="mf-demo-chart">
            <div className="mf-demo-chart-legend">
              <span><i className="income-dot"/> Thu vào</span><span><i className="expense-dot"/> Chi ra</span>
              <b>{dashboardMonthTotals.income-dashboardMonthTotals.expense>=0?"+":"−"}{money(Math.abs(dashboardMonthTotals.income-dashboardMonthTotals.expense))}</b>
            </div>
            <div className="mf-demo-bars" style={{gridTemplateColumns:`repeat(${dashboardSeries.length},minmax(0,1fr))`}}>
              {dashboardSeries.map((d,i)=><div className="mf-demo-bar-day" key={d.date||d.label+i}>
                <div className="mf-demo-bar-pair"><i title={"Thu "+money(d.income)} style={{height:d.incomeHeight+"%"}}/><i title={"Chi "+money(d.expense)} style={{height:d.expenseHeight+"%"}}/></div>
                <small>{d.label}</small>
              </div>)}
            </div>
          </section>

          <div className="mf-demo-section-title"><div><h2>Thao tác nhanh</h2><p>Những việc bạn thường dùng</p></div></div>
          <div className="mf-demo-actions">
            <button onClick={openTransactionForm}><span className="action-green"><Plus/></span><b>Thêm giao dịch</b></button>
            <button onClick={()=>setTab("payment")}><span className="action-violet"><QrCode/></span><b>Quét mã QR</b></button>
            <button onClick={()=>setTab("reminders")}><span className="action-amber"><CalendarDays/></span><b>Lịch hẹn</b></button>
            <button onClick={()=>setShowQrPanel(true)}><span className="action-blue"><Wallet/></span><b>Ví QR</b></button>
          </div>

          {dueReminders.length>0&&<>
            <div className="mf-demo-section-title"><div><h2><Bell size={15}/> Đến lịch cần nhớ</h2><p>{dueReminders.length} lịch cần xử lý</p></div></div>
            <div className="reminder-list">{dueReminders.map(r=><div className="reminder-card due" key={r.id}><div className="reminder-main"><b>{r.title}</b><small>{dateLabel(r.due_at)} · {r.person||r.note||"Đến hạn"}</small>{r.amount?<strong>{money(r.amount)}</strong>:null}</div><div className="reminder-actions"><button className="text-btn" onClick={()=>editReminder(r)}>Sửa</button><button className="primary-btn" disabled={reminderBusy} onClick={()=>completeReminder(r)}>{r.recurrence_days?"Xong kỳ này":"Hoàn thành"}</button></div></div>)}</div>
          </>}

          <div className="mf-demo-section-title"><div><h2>Giao dịch gần đây</h2><p>Các khoản phát sinh mới nhất</p></div><button className="mf-demo-link" onClick={()=>setTab("transactions")}>Xem tất cả <span>›</span></button></div>
          <section className="mf-demo-transactions">
            {transactions.length===0?<div className="mf-demo-tx-empty">Chưa có giao dịch. Hãy thêm giao dịch đầu tiên.</div>:recentTransactions.map(t=>{
              const kind=classify(t),income=kind==="income",move=["transfer","wallet_transfer","adjustment"].includes(kind);
              const Icon=income?ArrowDownLeft:move?ArrowLeftRight:ArrowUpRight;
              const type=income?"in":move?"move":"out";
              return <div className="mf-demo-tx" key={t.id}>
                <span className={"mf-demo-tx-icon "+type}><Icon size={17}/></span>
                <div><b>{t.note||t.category||"Giao dịch"}</b><small>{dateLabel(t.date)} · {t.wallet}</small></div>
                <strong className={income?"positive":kind==="expense"?"negative":""}>{(Number(t.amount)||0)>0?"+":"−"} {money(t.amount)}</strong>
              </div>;
            })}
          </section>
        </div>
      </>}
      {tab==="reminders"&&<><div className="page-title"><div><span className="eyebrow">NHẮC VIỆC CÁ NHÂN</span><h1>Lịch hẹn</h1></div></div><div className="notice-card"><Bell size={20}/><div><b>Nhắc lịch tự động</b><p>Chọn nhắc đúng giờ, trước 5 phút hoặc trước 1 ngày cho từng lịch. MyFinance sẽ hiện thông báo khi đến thời điểm đã chọn.</p></div></div><div className="info-card"><b>Trạng thái thông báo Android</b><p>Kiểm tra xem Android đã lưu lịch nhắc hay chưa. Nếu đã lưu đủ mà vuốt đóng vẫn không báo, cần xử lý quyền chạy nền/tối ưu pin của ColorOS.</p><button className="text-btn" disabled={checkingReminderNotifications} onClick={checkReminderNotifications}>{checkingReminderNotifications?"Đang kiểm tra…":"Kiểm tra lịch nhắc trên điện thoại"}</button>{reminderNotificationStatus&&<small className="notification-diagnostic">{reminderNotificationStatus.error||(!reminderNotificationStatus.supported?reminderNotificationStatus.reason:`Quyền thông báo: ${reminderNotificationStatus.permission} · Báo thức chính xác: ${reminderNotificationStatus.exact} · Đã lưu: ${reminderNotificationStatus.matched}/${reminderNotificationStatus.expected} lịch · Hàng đợi Android: ${reminderNotificationStatus.pending}`)}</small>}</div>{reminders.filter(r=>r.status==="active").length?<div className="reminder-list">{reminders.filter(r=>r.status==="active").map(r=><div className={"reminder-card "+(new Date(r.due_at)<=new Date()?"due":"")} key={r.id}><div className="reminder-main"><b>{r.title}</b><small>{dateLabel(r.due_at)} · {new Date(r.due_at).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit",hourCycle:"h23"})} {r.recurrence_days?`· Lặp ${r.recurrence_days} ngày/lần`:"· Một lần"}</small>{r.person&&<small>Người liên quan: {r.person}</small>}{r.amount?<strong>{money(r.amount)}</strong>:null}{r.note&&<p>{r.note}</p>}</div><div className="reminder-actions"><button className="text-btn" onClick={()=>editReminder(r)}>Sửa</button><button className="primary-btn" disabled={reminderBusy} onClick={()=>completeReminder(r)}>Xong</button><button className="text-btn danger-text" onClick={()=>deleteReminder(r)}>Xóa</button></div></div>)}</div>:<Empty title="Chưa có lịch hẹn" desc="Thêm lịch góp họ, mua bán, đòi nợ hoặc việc cần nhớ." action={<button className="primary-btn" onClick={openNewReminder}>Thêm lịch hẹn</button>}/>}<div className="section-head"><h2>Đã hoàn thành</h2></div><div className="reminder-list">{reminders.filter(r=>r.status==="completed").slice(0,10).map(r=><div className="reminder-card completed" key={r.id}><div className="reminder-main"><b>{r.title}</b><small>Đã hoàn thành · {dateLabel(r.last_completed_at)}</small></div></div>)}</div></>}
      {tab==="transactions"&&<><div className="page-title"><div><span className="eyebrow">SỔ GIAO DỊCH</span><h1>Giao dịch</h1></div></div><div className="searchbar"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm nội dung, số tiền, ngân hàng, mã giao dịch..."/><Filter size={17}/></div>{txReviewOnly&&<div className="report-active-filter"><span><CircleHelp size={15}/> Đang lọc: Danh mục cần rà soát</span><button type="button" onClick={()=>setTxReviewOnly(false)}>Bỏ lọc</button></div>}<div className="tx-date-filter"><label><span>Từ ngày</span><input type="date" value={dateFrom} onChange={e=>{setDateFrom(e.target.value);setPeriod("all");}}/></label><label><span>Đến ngày</span><input type="date" value={dateTo} onChange={e=>{setDateTo(e.target.value);setPeriod("all");}}/></label><button type="button" onClick={()=>{setQuery("");setPeriod("all");setDateFrom("");setDateTo("");setTxReviewOnly(false);}}>Xóa lọc</button></div><div className="chips">{[["all","Tất cả"],["month","Tháng này"],["previousMonth","Tháng trước"],["year","Năm nay"]].map(([v,l])=><button key={v} className={period===v?"active":""} onClick={()=>{setPeriod(v);setDateFrom("");setDateTo("");}}>{l}</button>)}</div><div className="list-summary"><span>{visible.length.toLocaleString("vi-VN")} giao dịch</span><span>Tổng cộng: {money(visible.reduce((s,t)=>s+(Number(t.amount)||0),0))}</span></div>{visible.length?<div className="tx-list">{visible.map(t=><TransactionRow key={t.id} t={t}/>)}</div>:<Empty title="Không tìm thấy giao dịch" desc="Thử thay đổi bộ lọc hoặc nhập dữ liệu từ Excel."/>}</>}
      {tab==="reports"&&<div className="account-panel-backdrop report-panel-backdrop" onClick={()=>setTab("settings")}><section className="account-panel report-panel" role="dialog" aria-modal="true" aria-label="Báo cáo tài chính" onClick={e=>e.stopPropagation()}>
        <div className="account-panel-title"><div><span className="eyebrow">PHÂN TÍCH DÒNG TIỀN</span><h2><BarChart3 size={19}/> Báo cáo tài chính</h2></div><button type="button" className="icon-btn" onClick={()=>setTab("settings")} aria-label="Đóng"><X/></button></div>
        <div className="chips report-chips">{[['month','Tháng này'],['previousMonth','Tháng trước'],['year','Năm nay'],['all','Tất cả']].map(([v,l])=><button key={v} type="button" className={reportPeriod===v?"active":""} onClick={()=>{setReportPeriod(v);setShowAllCategories(false);}}>{l}</button>)}</div>

        <div className="report-card report-hero">
          <div className="report-hero-head">
            <div><span className="report-kicker">DÒNG TIỀN RÒNG</span><h3>Thu nhập trừ chi tiêu</h3></div>
            <span className="report-period-badge">{reportPeriodLabel}</span>
          </div>
          <div className={"report-total"+(reportTotals.income-reportTotals.expense<0?" is-down":"")}>{(reportTotals.income-reportTotals.expense<0?"−":"+")} {money(reportTotals.income-reportTotals.expense)}</div>
          <div className="report-total-caption">Thu nhập − Chi tiêu · {reportPeriodLabel}</div>
          <div className="report-split" aria-hidden="true">
            <i className="income" style={{width:(reportTotals.income+reportTotals.expense?reportTotals.income/(reportTotals.income+reportTotals.expense)*100:0)+"%"}}/>
            <i className="expense" style={{width:(reportTotals.income+reportTotals.expense?reportTotals.expense/(reportTotals.income+reportTotals.expense)*100:0)+"%"}}/>
          </div>
          <div className="report-kpi-grid">
            <div className="report-kpi income"><span><ArrowDownLeft size={15}/> Thu nhập</span><b title={money(reportTotals.income)}>{moneyCompact(reportTotals.income)}</b><small>{reportTotals.income+reportTotals.expense?Math.round(reportTotals.income/(reportTotals.income+reportTotals.expense)*100):0}% tổng dòng tiền</small></div>
            <div className="report-kpi expense"><span><ArrowUpRight size={15}/> Chi tiêu</span><b title={money(reportTotals.expense)}>{moneyCompact(reportTotals.expense)}</b><small>{reportTotals.income+reportTotals.expense?Math.round(reportTotals.expense/(reportTotals.income+reportTotals.expense)*100):0}% tổng dòng tiền</small></div>
          </div>
          <div className="report-savings">
            <PiggyBank size={17}/>
            <span>Tỷ lệ tiết kiệm</span>
            <b className={reportTotals.income&&reportTotals.income-reportTotals.expense<0?"is-neg":""}>{reportTotals.income?Math.round((reportTotals.income-reportTotals.expense)/reportTotals.income*100)+"%":"—"}</b>
          </div>
          <p className="muted-note">Chuyển ví luôn được loại khỏi Thu/Chi. Điều chỉnh được loại khỏi Thu/Chi theo lựa chọn khi ghi sổ.</p>
        </div>

        <div className="section-head"><h2>Phân bổ theo danh mục</h2>{categoryBreakdown.length>0&&<span className="count-pill">{categoryBreakdown.length} mục</span>}</div>
        {categoryBreakdown.length?<div className="category-list report-category-list">
          {categoryBreakdown.slice(0,showAllCategories?categoryBreakdown.length:8).map((c,i)=><div className="category-row report-cat-row" key={c.name}>
            <div className="report-cat-head">
              <span className="report-cat-name"><i className={"report-cat-dot report-tone-"+(i%6)}/>{c.name}</span>
              <span className="report-cat-val"><b>{money(c.val)}</b><small>{c.pct.toFixed(0)}%</small></span>
            </div>
            <div className="report-cat-bar"><i className={"report-tone-"+(i%6)} style={{width:c.width+"%"}}/></div>
          </div>)}
          {categoryBreakdown.length>8&&<button type="button" className="text-btn report-show-all" onClick={()=>setShowAllCategories(v=>!v)}>{showAllCategories?"Thu gọn":"Xem tất cả "+categoryBreakdown.length+" danh mục"}</button>}
        </div>:<Empty title="Chưa có khoản chi nào" desc="Chọn kỳ khác hoặc thêm giao dịch chi tiêu để xem phân bổ theo danh mục."/>}

        <div className="section-head"><h2><BarChart3 size={16}/> Xu hướng 6 tháng</h2><span className="count-pill">Thu · Chi</span></div>
        <section className="report-trend">
          <div className="report-trend-legend"><span><i className="income-dot"/> Thu nhập</span><span><i className="expense-dot"/> Chi tiêu</span></div>
          <div className="report-trend-bars">
            {reportTrend.map(m=><div className={"report-trend-col"+(m.current?" is-current":"")} key={m.key}>
              <div className="report-trend-pair"><i className="income" title={"Thu "+money(m.income)} style={{height:m.incomeHeight+"%"}}/><i className="expense" title={"Chi "+money(m.expense)} style={{height:m.expenseHeight+"%"}}/></div>
              <small>{m.label}</small>
            </div>)}
          </div>
        </section>

        <div className="section-head"><h2>Danh mục cần rà soát</h2><button type="button" className="count-pill report-review-pill" title="Mở danh sách trong Giao dịch" onClick={()=>{setTab("transactions");setQuery("");setPeriod("all");setDateFrom("");setDateTo("");setTxReviewOnly(true);}}>{reviewCount} mục</button></div>
        <div className="report-accordion">
          <button type="button" className="report-accordion-head" aria-expanded={reportOpen.review} onClick={()=>setReportOpen(o=>({...o,review:!o.review}))}>
            <span className="report-accordion-title"><CircleHelp size={18}/><span><b>Kiểm tra trước khi chốt báo cáo</b><small>{reviewCount?reviewCount+" giao dịch cần được xác minh":"Không có giao dịch cần xác minh"}</small></span></span>
            <ChevronDown size={18} className={"report-chevron"+(reportOpen.review?" open":"")}/>
          </button>
          {reportOpen.review&&<div className="report-accordion-body">
            <p>Các khoản chuyển tiền, nạp/rút, góp họ, lãi nhập vốn và giao dịch chưa phân loại cần được xác minh.</p>
            {reviewCount>0&&<button type="button" className="text-btn" onClick={()=>{setTab("transactions");setQuery("");setPeriod("all");setDateFrom("");setDateTo("");setTxReviewOnly(true);}}>Mở {reviewCount} giao dịch trong Giao dịch →</button>}
          </div>}
        </div>

        <div className="section-head"><h2>Chuyển ví và điều chỉnh</h2><span className="count-pill">{reportMovementTransactions.length} mục</span></div>
        <div className="report-accordion">
          <button type="button" className="report-accordion-head" aria-expanded={reportOpen.movements} onClick={()=>setReportOpen(o=>({...o,movements:!o.movements}))}>
            <span className="report-accordion-title"><ArrowLeftRight size={18}/><span><b>Giao dịch không tính vào Thu/Chi</b><small>{reportMovementTransactions.length} khoản · {reportPeriodLabel.toLowerCase()}</small></span></span>
            <ChevronDown size={18} className={"report-chevron"+(reportOpen.movements?" open":"")}/>
          </button>
          {reportOpen.movements&&(reportMovementTransactions.length?<div className="tx-list report-movement-list">{reportMovementTransactions.map(t=><TransactionRow key={t.id} t={t}/>)}</div>:<Empty title="Chưa có chuyển ví hoặc điều chỉnh" desc="Các giao dịch này sẽ xuất hiện tại đây và trong lịch sử từng ví."/>)} 
        </div>
      </section></div>}
      {tab==="wallets"&&<div className="wallets-page">
        <div className="page-title wallet-page-title">
          <div>
            <span className="eyebrow">TÀI KHOẢN CỦA BẠN</span>
            <h1>Ví tiền</h1>
            <p className="wallet-page-sub">Theo dõi số dư và dòng tiền của từng ví.</p>
          </div>
          <button type="button" className="round-primary wallet-add-btn" onClick={()=>setShowWalletForm(true)} aria-label="Thêm ví mới"><Plus size={21}/></button>
        </div>
        {orderedWallets.length===0?<Empty title="Bạn chưa có ví nào" desc="Hãy thêm ví ngân hàng, tiền mặt hoặc tiết kiệm. Số dư ban đầu có thể để 0 đồng." action={<button className="primary-btn" onClick={()=>setShowWalletForm(true)}>Thêm ví đầu tiên</button>}/>:<>
          <div className="wallet-list-head">
            <div><span className="eyebrow">DANH SÁCH VÍ</span><h2>{orderedWallets.length} ví đang quản lý</h2></div>
            <span className="wallet-list-hint">{walletSorting?"Kéo ví lên xuống · chạm ra ngoài để xong":"Giữ ví để sắp xếp"}</span>
          </div>
          <div className="wallet-list">
            {orderedWallets.map(w=>{const profile=walletProfile(w.name,bankBrands);return <div className={"wallet-card"+(walletSorting?" wallet-card-sorting":"")+(draggingWallet===w.name?" wallet-card-dragging":"")} data-wallet={w.name} ref={el=>{if(el)walletCardRefs.current.set(w.name,el);else walletCardRefs.current.delete(w.name);}} style={{"--wallet-accent":profile.accent}} key={w.name} onPointerDown={e=>startWalletHold(w.name,e)} onPointerMove={moveWalletHold} onPointerUp={cancelWalletHold} onPointerLeave={cancelWalletHold} onPointerCancel={cancelWalletHold} onContextMenu={e=>{e.preventDefault();beginWalletSort(w.name);}} onClick={e=>{if(walletHoldTriggered.current||walletSorting){walletHoldTriggered.current=false;return;}setActiveWalletName(w.name);setWalletHistoryFilter("all");}} onKeyDown={e=>{if(!walletSorting&&(e.key==="Enter"||e.key===" ")&&e.target===e.currentTarget){e.preventDefault();setActiveWalletName(w.name);setWalletHistoryFilter("all");}}} role="button" tabIndex={0} aria-label={"Mở chi tiết ví "+w.name}>
              <div className="wallet-card-main">
                <div className="wallet-logo"><WalletVisual name={w.name} type={w.type} bankBrands={bankBrands}/></div>
                <div className="wallet-info">
                  <b>{w.name}</b>
                  <span className={"wallet-kind-chip tone-"+profile.tone}>{profile.label}</span>
                  <small>Số dư gốc {money(w.opening)} · {w.count} giao dịch</small>
                </div>
                <div className="wallet-balance"><small>Số dư hiện tại</small><strong className={w.net<0?"negative":""}>{money(w.net)}</strong></div>
                <span className="wallet-card-chevron" aria-hidden="true"><ChevronRight size={18}/></span>
              </div>
            </div>;})}
          </div>
        </>}
      </div>}
{activeWalletName&&activeWallet&&<div className="wallet-detail-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget){setActiveWalletName("");setWalletHistoryFilter("all");}}}>
        <section className="wallet-detail-modal" role="dialog" aria-modal="true" aria-label={"Chi tiết ví "+activeWallet.name}>
          <div className="wallet-detail-modal-head"><div><span className="eyebrow">CHI TIẾT TÀI KHOẢN</span><h2>{activeWallet.name}</h2></div><button type="button" className="wallet-detail-close" aria-label="Đóng cửa sổ chi tiết ví" onClick={()=>{setActiveWalletName("");setWalletHistoryFilter("all");}}><X size={21}/></button></div>
          <section className="wallet-detail-hero" style={{"--wallet-accent":activeWalletProfile?.accent||"#d4af6a"}}>
            <div className="wallet-detail-brand"><WalletVisual name={activeWallet.name} bankBrands={bankBrands}/></div>
            <span className="wallet-detail-name">{activeWallet.name}</span>
            <span className={"wallet-kind-chip tone-"+(activeWalletProfile?.tone||"other")}>{activeWalletProfile?.label||"Ví khác"}</span>
            <small>Số dư hiện tại</small>
            <strong className={activeWallet.net<0?"negative":""}>{money(activeWallet.net)}</strong>
            <div className="wallet-detail-opening">Số dư gốc: {money(activeWallet.opening)} · {activeWallet.count} giao dịch</div>
          </section>
          <div className="wallet-detail-stats">
            <div className="wallet-detail-stat income"><span><ArrowDownLeft size={16}/> Tổng thu</span><b>{money(activeWalletTotals.income)}</b></div>
            <div className="wallet-detail-stat expense"><span><ArrowUpRight size={16}/> Tổng chi</span><b>{money(activeWalletTotals.expense)}</b></div>
          </div>
          <div className="wallet-history-heading"><div><span className="eyebrow">DÒNG TIỀN</span><h2>Lịch sử giao dịch</h2></div><span>{activeWalletTransactions.length} giao dịch</span></div>
          <div className="wallet-history-filters">
            { [["all","Tất cả"],["income","Thu"],["expense","Chi"],["other","Khác"]].map(([key,label])=><button type="button" key={key} className={walletHistoryFilter===key?"active":""} onClick={()=>setWalletHistoryFilter(key)}>{label}</button>)}
          </div>
          {visibleWalletTransactions.length===0?<Empty title="Chưa có giao dịch" desc="Ví này chưa có giao dịch thuộc bộ lọc đang chọn."/>:
            <div className="wallet-history-list">{visibleWalletTransactions.map(t=>{const kind=classify(t),signed=Number(t.amount)||0,isIncome=kind==="income"||(kind==="adjustment"&&!t.excludedFromReports&&signed>0),isExpense=kind==="expense"||(kind==="adjustment"&&!t.excludedFromReports&&signed<0),isTransfer=kind==="wallet_transfer"||kind==="transfer"||(kind==="adjustment"&&t.excludedFromReports)||kind==="review",Icon=isTransfer?ArrowLeftRight:isIncome?ArrowDownLeft:isExpense?ArrowUpRight:Activity;const stamp=new Date(t.date);const dateText=Number.isNaN(stamp.getTime())?String(t.date||"Chưa rõ ngày"):stamp.toLocaleDateString("vi-VN",{day:"2-digit",month:"2-digit",year:"numeric"});return <div className="wallet-history-row" key={t.id}><span className={"wallet-history-icon "+(isIncome?"income":isTransfer?"other":"expense")}><Icon size={18}/></span><span className="wallet-history-main"><b>{t.note||t.category||"Giao dịch"}</b><small>{dateText}</small><small>{t.category||"Chưa phân loại"}</small></span><strong className={isIncome?"positive":isTransfer?"transferred":"negative"}>{signed>0?"+":signed<0?"−":""}{money(Math.abs(signed))}</strong></div>;})}</div>}
        </section>
      </div>}
            {tab==="payment"&&<PaymentPage wallets={data.accounts||[]} categories={categoryRows} onConfirmPayment={saveQrPayment} userId={session.user.id} supabaseClient={supabase}/>}
            {tab==="settings"&&<div className="settings-page"><div className="page-title"><div><h1>Cài đặt</h1></div></div>
<div className="theme-setting"><div className="theme-setting-copy"><b>Giao diện ứng dụng</b><small>Áp dụng đồng bộ cho toàn bộ MyFinance trên thiết bị này.</small></div><div className="theme-choice" role="group" aria-label="Chọn giao diện"><button type="button" className={theme==="light"?"active":""} aria-pressed={theme==="light"} onClick={()=>setTheme("light")}><span aria-hidden="true">☀</span> Trắng</button><button type="button" className={theme==="dark"?"active":""} aria-pressed={theme==="dark"} onClick={()=>setTheme("dark")}><span aria-hidden="true">☾</span> Dark</button></div></div>
<button className="setting-row" onClick={()=>setShowAccountPanel(true)}><UserRound/><span><b>Tài khoản và bảo mật</b></span><ChevronDown className="chevron"/></button>
<button className="setting-row" onClick={()=>setTab("reports")}><BarChart3/><span><b>Báo cáo tài chính</b></span><ChevronDown className="chevron"/></button>
<div className="section-head"><h2>Dữ liệu và sao lưu</h2></div>
<button className="setting-row" onClick={openImport}><Upload/><span><b>Nhập dữ liệu Excel</b></span><ChevronDown className="chevron"/></button>
<button className="setting-row" onClick={exportData}><Download/><span><b>Xuất bản sao Excel</b></span><ChevronDown className="chevron"/></button>
<button className="setting-row" onClick={()=>setShowWalletPanel(true)}><Wallet/><span><b>Quản lý ví</b></span><ChevronDown className="chevron"/></button>
<button className="setting-row" onClick={()=>setShowQrPanel(true)}><QrCode/><span><b>Ví QR</b></span><ChevronDown className="chevron"/></button>
<button className="setting-row" onClick={()=>setShowCategoryPanel(true)}><FileSpreadsheet/><span><b>Quản lý danh mục</b><small>Thêm, sửa và ẩn danh mục Thu / Chi</small></span><ChevronDown className="chevron"/></button><div className="about-contact-section"><div className="section-head"><h2>Giới thiệu / Liên hệ</h2></div><div className="about-contact-card"><div className="about-contact-brand"><div className="about-contact-mark">247</div><div><b>MyFinance</b><small>Ứng dụng quản lý tài chính cá nhân</small><small className="about-version">Phiên bản {APP_VERSION}</small></div></div><a className="about-contact-link" href="tel:0912500396"><span className="about-contact-icon"><Phone size={18}/></span><span><small>Điện thoại</small><b>0912500396</b></span><span className="about-contact-action">Gọi điện</span></a><a className="about-contact-link" href="mailto:tuanluongpham@gmail.com"><span className="about-contact-icon"><Mail size={18}/></span><span><small>Email</small><b>tuanluongpham@gmail.com</b></span><span className="about-contact-action">Gửi thư</span></a></div></div></div>}
    </main></AppRenderBoundary>
    {(tab==="home"||tab==="transactions"||tab==="reminders")&&<button type="button" className="round-primary fab-btn" aria-label={tab==="reminders"?"Thêm lịch hẹn":"Thêm giao dịch"} onClick={tab==="reminders"?openNewReminder:openTransactionForm}><Plus size={22}/></button>}
    <nav className="bottom-nav">{nav.map(([id,label,Icon])=><button key={id} className={tab===id||(id==="settings"&&tab==="reports")?"selected":""} onClick={()=>{setTab(id);setQuery("");setTxReviewOnly(false);}}><Icon size={21}/><span>{label}</span></button>)}</nav>

    {showFirstLoginGuide&&<div className="modal-backdrop first-login-guide-backdrop"><section className="modal-sheet first-login-guide" role="dialog" aria-modal="true" aria-labelledby="first-login-guide-title"><div className="modal-head"><div><span className="eyebrow">BẮT ĐẦU SỬ DỤNG</span><h2 id="first-login-guide-title">Chào mừng bạn đến với MyFinance</h2></div></div><p className="guide-intro">Tài khoản mới bắt đầu với số dư 0. Bạn chủ động tạo ví và nhập dữ liệu của mình.</p><div className="guide-step"><b>1. Thêm ví</b><p>Vào Ví tiền hoặc Cài đặt → Quản lý ví → Thêm ví. Có thể để số dư ban đầu là 0 đồng.</p></div><div className="guide-step"><b>2. Ghi giao dịch</b><p>Chọn Thêm giao dịch, chọn ví, ngày, số tiền và danh mục Thu/Chi.</p></div><div className="guide-step"><b>3. Tạo lịch nhắc</b><p>Ở Tổng quan, chọn Lịch hẹn để thêm việc cần nhớ, ngày giờ và thời điểm thông báo.</p></div><div className="guide-step"><b>4. Đổi tài khoản</b><p>Vào Cài đặt → Tài khoản và bảo mật → Đăng xuất. Mỗi email có dữ liệu riêng.</p></div>{guideError&&<div className="auth-message">{guideError}</div>}<button className="primary-btn full" disabled={guideBusy} onClick={dismissFirstLoginGuide}>{guideBusy?"Đang lưu...":"Tôi đã hiểu — bắt đầu sử dụng"}</button></section></div>}
    {activeQrCode&&<div className="qr-fullscreen" role="dialog" aria-modal="true" aria-label={"Mã QR "+activeQrCode.name} onClick={()=>setActiveQrCode(null)}><div className="qr-fullscreen-head"><b>{activeQrCode.name}</b><button type="button" className="icon-btn" onClick={()=>setActiveQrCode(null)} aria-label="Đóng"><X/></button></div><img src={activeQrCode.image} alt={activeQrCode.name} onClick={e=>e.stopPropagation()}/><span>Chạm ra ngoài ảnh để đóng</span></div>}
        {showCategoryPanel&&<div className="account-panel-backdrop" onClick={()=>setShowCategoryPanel(false)}><section className="account-panel category-panel" role="dialog" aria-modal="true" aria-label="Quản lý danh mục" onClick={e=>e.stopPropagation()}><div className="account-panel-title"><div><h2><FileSpreadsheet size={20}/> Quản lý danh mục</h2></div><button className="icon-btn" onClick={()=>setShowCategoryPanel(false)} aria-label="Đóng"><X/></button></div><div className="category-editor"><div className="kind-switch"><button className={categoryForm.kind==="income"?"active income":""} onClick={()=>setCategoryForm(f=>({...f,kind:"income"}))}>Nguồn thu</button><button className={categoryForm.kind==="expense"?"active expense":""} onClick={()=>setCategoryForm(f=>({...f,kind:"expense"}))}>Khoản chi</button></div><label>Tên danh mục<input value={categoryForm.name} onChange={e=>setCategoryForm(f=>({...f,name:e.target.value}))} placeholder={categoryForm.kind==="income"?"Tên nguồn thu":"Tên khoản chi"}/></label><div className="category-actions"><button className="primary-btn" disabled={categoryBusy} onClick={saveCategory}>{categoryForm.id?"Cập nhật":"Thêm danh mục"}</button>{categoryForm.id&&<button className="text-btn" onClick={()=>setCategoryForm({id:"",name:"",kind:"expense"})}>Hủy</button>}</div><div className="category-manage-list"><div><b>{categoryForm.kind==="income"?"Danh sách nguồn Thu":"Danh sách khoản Chi"}</b>{[...new Map(categoryRows.filter(x=>x.flow_type===categoryForm.kind).map(x=>[String(x.canonical_name||"").trim().normalize("NFC").toLocaleLowerCase("vi"),x])).values()].sort((a,b)=>{const order=["Doanh thu bán hàng","Doanh thu Sửa chữa","Lãi nhập vốn","Rút tiết kiệm","Rút chứng khoán","Lương","Thưởng","Thu nhập khác"];if(categoryForm.kind==="income"){const ai=order.indexOf(a.canonical_name),bi=order.indexOf(b.canonical_name);return (ai<0?99:ai)-(bi<0?99:bi);}return String(a.canonical_name||"").localeCompare(String(b.canonical_name||""),"vi");}).map(x=><div className="category-manage-row" key={x.id}><span>{x.canonical_name}{x.is_system?<small> · Mặc định</small>:null}</span><span className="category-row-actions"><button type="button" className="text-btn" disabled={categoryBusy} onClick={()=>setCategoryEditTarget({id:x.id,name:x.canonical_name,kind:categoryForm.kind})}>Sửa</button><button type="button" className="text-btn danger-text" disabled={categoryBusy} onClick={()=>setPendingDeleteCategory({id:x.id,name:x.canonical_name})}>Xóa</button></span></div>)}{categoryRows.filter(x=>x.flow_type===categoryForm.kind).length===0&&<p className="muted">Chưa có danh mục.</p>}</div></div></div></section></div>}
{(categoryEditTarget||pendingDeleteCategory)&&createPortal(<div className="category-action-backdrop" onClick={()=>{if(!categoryBusy){setCategoryEditTarget(null);setPendingDeleteCategory(null);}}}>{categoryEditTarget&&<section className="category-action-dialog" role="dialog" aria-modal="true" aria-label="Sửa tên danh mục" onClick={e=>e.stopPropagation()}><h3>Sửa tên danh mục</h3><input autoFocus value={categoryEditTarget.name} onChange={e=>setCategoryEditTarget(v=>({...v,name:e.target.value}))} onKeyDown={e=>{if(e.key==="Enter")renameCategory();if(e.key==="Escape")setCategoryEditTarget(null);}}/><div className="category-action-buttons"><button type="button" className="category-dialog-cancel" disabled={categoryBusy} onClick={()=>setCategoryEditTarget(null)}>Hủy</button><button type="button" className="category-dialog-confirm" disabled={categoryBusy||!categoryEditTarget.name.trim()} onClick={renameCategory}>{categoryBusy?"Đang lưu...":"Lưu"}</button></div></section>}{pendingDeleteCategory&&<section className="category-action-dialog" role="alertdialog" aria-modal="true" aria-label="Xác nhận xóa danh mục" onClick={e=>e.stopPropagation()}><h3>Xác nhận xóa?</h3><p>Bạn có chắc muốn xóa danh mục “{pendingDeleteCategory.name}”? Giao dịch cũ vẫn được giữ nguyên.</p><div className="category-action-buttons"><button type="button" className="category-dialog-cancel" disabled={categoryBusy} onClick={()=>setPendingDeleteCategory(null)}>Không</button><button type="button" className="category-dialog-delete" disabled={categoryBusy} onClick={deleteCategory}>{categoryBusy?"Đang xóa...":"Có, xóa"}</button></div></section>}</div>,document.body)}
    {showQrPanel&&<div className="account-panel-backdrop" onClick={()=>setShowQrPanel(false)}><section className="account-panel qr-wallet-panel" role="dialog" aria-modal="true" aria-label="Ví QR" onClick={e=>e.stopPropagation()}><div className="account-panel-title"><div><span className="eyebrow">MÃ THANH TOÁN CỦA BẠN</span><h2><QrCode size={19}/> Ví QR</h2></div><button type="button" className="icon-btn" onClick={()=>setShowQrPanel(false)} aria-label="Đóng"><X/></button></div><QrWalletManager qrCodes={qrCodes} setQrCodes={setQrCodes} userId={session.user.id} setToast={setToast} setActiveQrCode={setActiveQrCode} qrCodeName={qrCodeName} setQrCodeName={setQrCodeName} qrCodeBusy={qrCodeBusy} setQrCodeBusy={setQrCodeBusy}/></section></div>}
    {showWalletPanel&&<div className="account-panel-backdrop" onClick={()=>setShowWalletPanel(false)}><section className="account-panel" role="dialog" aria-modal="true" aria-label="Quản lý ví" onClick={e=>e.stopPropagation()}><div className="account-panel-title"><div><span className="eyebrow">TÀI SẢN CỦA BẠN</span><h2><Wallet size={19}/> Quản lý ví</h2></div><button type="button" className="icon-btn" onClick={()=>setShowWalletPanel(false)} aria-label="Đóng"><X/></button></div><div className="section-head"><h2>Danh sách ví</h2><button className="text-btn" onClick={()=>setShowWalletForm(true)}>+ Thêm ví</button></div><div className="category-editor wallet-manager">{(data.accounts||[]).map(name=><div className="category-manage-row wallet-manager-row" key={name}><span><b>{name}</b><small> · {money(byWallet.find(w=>w.name===name)?.net||0)}</small></span><div className="qr-wallet-card-actions wallet-manager-actions"><button type="button" title="Sửa tên ví" aria-label={"Sửa tên ví "+name} disabled={walletBusy} onClick={()=>renameWallet(name)}><Pencil size={14}/></button><button type="button" title="Xóa ví" aria-label={"Xóa ví "+name} disabled={walletBusy} onClick={()=>deleteWallet(name)}><Trash2 size={14}/></button></div></div>)}</div></section></div>}
    {showAccountPanel&&<div className="account-panel-backdrop" onClick={()=>setShowAccountPanel(false)}><section className="account-panel" role="dialog" aria-modal="true" aria-label="Tài khoản và bảo mật" onClick={e=>e.stopPropagation()}><AccountSecurity user={session.user} onSignOut={signOut} onClose={()=>setShowAccountPanel(false)} onProfileUpdated={updatedUser=>setSession(current=>current?({...current,user:updatedUser}):current)} onAccountDeleted={async()=>{await clearReminderNotifications(session.user.id);try{await clearLocalQr(session.user.id);}catch(error){console.warn("MyFinance QR cleanup:",error);}try{localStorage.removeItem(cacheKey(session.user.id));localStorage.removeItem(pinStorageKey(session.user.id));localStorage.removeItem("mf.quicklock.bio.v1."+session.user.id);localStorage.removeItem("myfinance247.wallet-order."+session.user.id);localStorage.removeItem("myfinance247.qr-history."+session.user.id);localStorage.removeItem(qrCodesStorageKey(session.user.id));}catch{}await supabase.auth.signOut({scope:"local"});setShowAccountPanel(false);setData({transactions:[],accounts:[]});setReminders([]);setCategoryRows([]);setAccountOpeningBalances({});setWalletOrder([]);setWalletSorting(false);setCloudReady(false);}}/></section></div>}
    {showForm&&<div className="modal-backdrop" onClick={()=>setShowForm(false)}><div className="modal-sheet" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">GHI NHẬN MỚI</span><h2>Thêm giao dịch</h2></div><button className="icon-btn" onClick={()=>setShowForm(false)}><X/></button></div><div className="kind-switch transaction-kind-switch"><button className={form.kind==="income"?"active income":""} onClick={()=>setForm(f=>({...f,kind:"income",category:categoryRows.find(x=>x.flow_type==="income")?.canonical_name||""}))}>Thu</button><button className={form.kind==="expense"?"active expense":""} onClick={()=>setForm(f=>({...f,kind:"expense",category:pickDefaultExpenseCategory(categoryRows)||categoryRows.find(x=>x.flow_type==="expense")?.canonical_name||""}))}>Chi</button><button className={form.kind.startsWith("loan_")?"active loan":""} onClick={()=>setForm(f=>({...f,kind:"loan_out"}))}>Vay/Nợ</button><button className={form.kind==="wallet_transfer"?"active transfer":""} onClick={()=>setForm(f=>({...f,kind:"wallet_transfer"}))}>Chuyển ví</button><button className={form.kind==="adjustment"?"active adjustment":""} onClick={()=>setForm(f=>({...f,kind:"adjustment",excludeAdjustment:true}))}>Điều chỉnh</button></div>
    {form.kind.startsWith("loan_")&&<><CompactPicker label="Loại khoản vay / nợ" value={{loan_out:"Cho người khác vay",loan_collect:"Thu hồi khoản đã cho vay",loan_in:"Mình đi vay / nhận nợ",loan_repay:"Trả khoản đang nợ"}[form.kind]} options={["Cho người khác vay","Thu hồi khoản đã cho vay","Mình đi vay / nhận nợ","Trả khoản đang nợ"]} tone="blue" onChange={value=>setForm(f=>({...f,kind:({"Cho người khác vay":"loan_out","Thu hồi khoản đã cho vay":"loan_collect","Mình đi vay / nhận nợ":"loan_in","Trả khoản đang nợ":"loan_repay"}[value]||f.kind)}))}/><label>Người liên quan<input placeholder="Tên người vay / chủ nợ" value={form.counterparty} onChange={e=>setForm(f=>({...f,counterparty:e.target.value}))}/></label></>}{form.kind==="wallet_transfer"&&<><CompactPicker label="Chọn ví nguồn" value={form.fromWallet} options={data.accounts||ACCOUNT_NAMES} onChange={value=>setForm(f=>({...f,fromWallet:value}))}/><CompactPicker label="Chọn ví nhận" value={form.toWallet} options={data.accounts||ACCOUNT_NAMES} onChange={value=>setForm(f=>({...f,toWallet:value}))}/></>}
     <label>Ngày giao dịch<input type="date" value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))}/></label><label>Số tiền (VND)<VndInput suggestions={amountSuggestions} pattern="[0-9.]*" autoComplete="off" placeholder="Ví dụ: 150000" value={form.amount} onChange={value=>setForm(f=>({...f,amount:value}))}/></label>{form.kind!=="wallet_transfer"&&<CompactPicker label="Ví / tài khoản" value={form.wallet} options={data.accounts||ACCOUNT_NAMES} onChange={value=>setForm(f=>({...f,wallet:value}))}/>}{form.kind==="adjustment"&&<><label>Hướng điều chỉnh<select value={form.adjustmentDirection} onChange={e=>setForm(f=>({...f,adjustmentDirection:e.target.value}))}><option value="increase">Tăng số dư</option><option value="decrease">Giảm số dư</option></select></label><label className="report-exclusion-toggle"><input type="checkbox" checked={!!form.excludeAdjustment} onChange={e=>setForm(f=>({...f,excludeAdjustment:e.target.checked}))}/> Không đưa khoản điều chỉnh này vào báo cáo Thu/Chi</label></>}{!form.kind.startsWith("loan_")&&form.kind!=="wallet_transfer"&&form.kind!=="adjustment"&&<CompactPicker label={form.kind==="income"?"Nguồn thu":"Danh mục chi"} value={form.category} options={[...new Map(categoryRows.filter(x=>x.flow_type===form.kind).map(x=>[String(x.canonical_name||"").trim().normalize("NFC").toLocaleLowerCase("vi"),x])).values()].sort((a,b)=>form.kind==="income"?(["Doanh thu bán hàng","Doanh thu Sửa chữa","Lãi nhập vốn","Rút tiết kiệm","Rút chứng khoán","Lương","Thưởng","Thu nhập khác"].indexOf(a.canonical_name)<0?99:["Doanh thu bán hàng","Doanh thu Sửa chữa","Lãi nhập vốn","Rút tiết kiệm","Rút chứng khoán","Lương","Thưởng","Thu nhập khác"].indexOf(a.canonical_name))- (["Doanh thu bán hàng","Doanh thu Sửa chữa","Lãi nhập vốn","Rút tiết kiệm","Rút chứng khoán","Lương","Thưởng","Thu nhập khác"].indexOf(b.canonical_name)<0?99:["Doanh thu bán hàng","Doanh thu Sửa chữa","Lãi nhập vốn","Rút tiết kiệm","Rút chứng khoán","Lương","Thưởng","Thu nhập khác"].indexOf(b.canonical_name)):String(a.canonical_name||"").localeCompare(String(b.canonical_name||""),"vi")).map(x=>x.canonical_name)} onChange={value=>setForm(f=>({...f,category:value}))} tone={form.kind==="income"?"green":"red"}/> }<label>Ghi chú<input placeholder="Nội dung giao dịch..." value={form.note} onChange={e=>setForm(f=>({...f,note:e.target.value}))}/></label><button className="primary-btn full" disabled={cloudBusy} onClick={addTx}><Check size={18}/> Lưu giao dịch</button></div></div>}
    {showReminderForm&&<div className="modal-backdrop" onClick={()=>setShowReminderForm(false)}><div className="modal-sheet" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">NHẮC VIỆC CỦA BẠN</span><h2>{editingReminder?"Sửa lịch hẹn":"Thêm lịch hẹn"}</h2></div><button className="icon-btn" onClick={()=>setShowReminderForm(false)}><X/></button></div><label>Tên lịch / việc cần nhớ<input value={reminderForm.title} onChange={e=>setReminderForm(f=>({...f,title:e.target.value}))} placeholder="Ví dụ: Góp họ, đòi tiền anh A..."/></label><label>Loại lịch<select value={reminderForm.type} onChange={e=>setReminderForm(f=>({...f,type:e.target.value}))}><option value="general">Việc cần nhớ</option><option value="contribution">Góp họ / đóng tiền</option><option value="appointment">Lịch hẹn</option><option value="debt">Đòi nợ / thu hồi tiền</option><option value="purchase_sale">Mua bán</option></select></label><label>Ngày nhắc<input type="date" value={reminderForm.date} onChange={e=>setReminderForm(f=>({...f,date:e.target.value}))}/></label><label>Giờ nhắc (24 giờ)<input type="text" inputMode="numeric" maxLength={5} placeholder="Nhập 4 số · ví dụ 0730" value={reminderForm.time} onChange={e=>{const digits=e.target.value.replace(/\D/g,"").slice(0,4);const time=digits.length>2?digits.slice(0,2)+":"+digits.slice(2):digits;setReminderForm(f=>({...f,time}));}}/></label><label>Lặp lại<select value={reminderForm.recurrence} onChange={e=>setReminderForm(f=>({...f,recurrence:e.target.value}))}><option value="">Không lặp · Một lần</option><option value="5">5 ngày/lần</option><option value="7">7 ngày/lần</option><option value="10">10 ngày/lần</option><option value="15">15 ngày/lần</option><option value="30">30 ngày/lần</option><option value="custom">Tùy chỉnh số ngày...</option></select></label>{reminderForm.recurrence==="custom"&&<label>Số ngày lặp<input type="number" min="1" max="3650" value={reminderForm.customRecurrence||""} onChange={e=>setReminderForm(f=>({...f,customRecurrence:e.target.value}))} placeholder="Ví dụ: 5"/></label>}<label>Người liên quan (không bắt buộc)<input value={reminderForm.person} onChange={e=>setReminderForm(f=>({...f,person:e.target.value}))} placeholder="Tên người góp họ / người nợ..."/></label><label>Số tiền (không bắt buộc)<VndInput suggestions={amountSuggestions} pattern="[0-9.]*" autoComplete="off" value={reminderForm.amount} onChange={value=>setReminderForm(f=>({...f,amount:value}))} placeholder="VND"/></label><label>Ghi chú<input value={reminderForm.note} onChange={e=>setReminderForm(f=>({...f,note:e.target.value}))} placeholder="Thông tin cần nhớ..."/></label><label>Thời điểm nhắc<select value={reminderForm.notificationOffsetMinutes??"0"} onChange={e=>setReminderForm(f=>({...f,notificationOffsetMinutes:e.target.value}))}><option value="0">Đúng giờ hẹn</option><option value="5">Trước 5 phút</option><option value="1440">Trước 1 ngày</option></select></label><button className="primary-btn full" disabled={reminderBusy} onClick={()=>{saveReminder()}}><Check size={18}/> Lưu lịch hẹn</button></div></div>}
    {pendingDeleteWallet&&<div className="modal-backdrop wallet-manager-modal" onClick={()=>!walletBusy&&setPendingDeleteWallet("")}><section className="modal-sheet wallet-delete-confirm" role="dialog" aria-modal="true" aria-labelledby="wallet-delete-title" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">QUẢN LÝ VÍ</span><h2 id="wallet-delete-title">Xóa ví?</h2></div><button className="icon-btn" type="button" disabled={walletBusy} onClick={()=>setPendingDeleteWallet("")} aria-label="Đóng"><X/></button></div><p>Bạn có chắc muốn xóa ví <b>{pendingDeleteWallet}</b> không?</p><p className="muted">Chỉ xóa được ví chưa có giao dịch. Ví đã có lịch sử sẽ được giữ nguyên để bảo toàn dữ liệu.</p><div className="category-actions"><button type="button" className="text-btn" disabled={walletBusy} onClick={()=>setPendingDeleteWallet("")}>Hủy</button><button type="button" className="primary-btn danger-btn" disabled={walletBusy} onClick={confirmDeleteWallet}>{walletBusy?"Đang kiểm tra...":"Xác nhận xóa"}</button></div></section></div>}
    {showWalletForm&&<div className="modal-backdrop wallet-manager-modal" onClick={()=>setShowWalletForm(false)}><div className="modal-sheet" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">TÀI SẢN CỦA BẠN</span><h2>Thêm ví mới</h2></div><button className="icon-btn" onClick={()=>setShowWalletForm(false)}><X/></button></div><label>Tên ví / tài khoản<input value={walletForm.name} onChange={e=>setWalletForm(v=>({...v,name:e.target.value}))} placeholder="Ví dụ: Tiền mặt, MB Bank..."/>{walletForm.name.trim()&&<span className="wallet-form-bank-preview"><WalletVisual name={walletForm.name} type={walletForm.type} bankBrands={bankBrands}/><small>{findBankBrand(walletForm.name,bankBrands)?.name||"Icon mặc định"}</small></span>}</label><label>Loại ví<select value={walletForm.type} onChange={e=>setWalletForm(v=>({...v,type:e.target.value}))}><option value="cash">Tiền mặt</option><option value="bank">Ngân hàng</option><option value="savings">Tiết kiệm</option><option value="investment">Chứng khoán / đầu tư</option></select></label><label>Số dư ban đầu (VND)<VndInput suggestions={amountSuggestions} pattern="[0-9.]*" autoComplete="off" value={walletForm.opening} onChange={value=>setWalletForm(f=>({...f,opening:value}))}/></label><button className="primary-btn full" disabled={walletBusy} onClick={saveWallet}><Check size={18}/> Lưu ví</button></div></div>}
    {showImport&&<div className="modal-backdrop" onClick={()=>setShowImport(false)}><div className="modal-sheet" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">CHUYỂN DỮ LIỆU</span><h2>Nhập từ Finance Assist</h2></div><button className="icon-btn" onClick={()=>setShowImport(false)}><X/></button></div><div className="import-drop" onClick={()=>fileRef.current?.click()}><div className="import-icon"><FileSpreadsheet/></div><b>Chọn tệp Excel (.xlsx, .xls)</b><p>Ưu tiên sheet “Giao dịch - giữ nguyên”. Tệp được đọc trong trình duyệt rồi đồng bộ vào tài khoản của bạn.</p><span className="primary-btn"><Upload size={17}/> Chọn tệp</span><input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={e=>importFile(e.target.files?.[0])}/></div><div className="import-rules"><b>Quy tắc nhập an toàn</b><p><Check size={15}/> Giữ nguyên từng dòng dữ liệu gốc trong original_data.</p><p><Check size={15}/> Bổ sung danh mục chuẩn, không ghi đè danh mục gốc.</p><p><Check size={15}/> Đánh dấu giao dịch nghi trùng, tuyệt đối không tự xóa.</p><p><Check size={15}/> Chuyển tiền, tiết kiệm và đầu tư không tự động tính là thu/chi.</p></div></div></div>}
    {toast&&<div className="toast">{toast}</div>}
    <footer className="app-footer">MYFINANCE <span>·</span> HỆ SINH THÁI 247</footer>
  </div>;
}
function TransactionRow({t}) {
  const [opened,setOpened]=useState(false);
  const kind=classify(t),positive=kind==="income"||(Number(t.amount)||0)>0&&["wallet_transfer","adjustment"].includes(kind),Icon=kind==="wallet_transfer"||kind==="transfer"?ArrowLeftRight:kind==="adjustment"?Activity:positive?ArrowDownLeft:ArrowUpRight;
  const date=new Date(t.date);
  const recordedAt=t.createdAt?new Date(t.createdAt):null;
  const dateTime=recordedAt&&!Number.isNaN(+recordedAt)?recordedAt.toLocaleString("vi-VN",{dateStyle:"full",timeStyle:"medium"}):"Chưa có thời điểm ghi nhận";
  const detail=(label,value)=>value!==undefined&&value!==null&&String(value)!==""?<div className="tx-detail-item"><small>{label}</small><b>{String(value)}</b></div>:null;
  return <>
    <button type="button" className="tx-row tx-row-button" onClick={()=>setOpened(true)} aria-label={"Xem chi tiết giao dịch "+(t.note||t.category||"")}>
      <div className={"tx-icon "+(positive?"in":kind==="transfer"||kind==="wallet_transfer"?"move":kind==="adjustment"?"adjusted":"out")}><Icon size={18}/></div>
      <div className="tx-main"><b>{t.note||t.category||"Giao dịch"}</b><small>{dateLabel(t.date)} · {t.wallet}{t.raw?.counterWallet?" · "+t.raw.counterWallet:""} · {t.category}</small>{(t.reviewFlag||t.duplicateFlag)&&<em>{t.reviewFlag||t.duplicateFlag}</em>}</div>
      <strong className={positive?"positive":kind==="transfer"||kind==="wallet_transfer"?"transferred":kind==="adjustment"?"adjusted-text":"negative"}>{(Number(t.amount)||0)>0?"+":"−"}{money(t.amount)}</strong>
    </button>
    {opened&&<div className="tx-detail-backdrop" onClick={()=>setOpened(false)}>
      <section className="tx-detail-modal" role="dialog" aria-modal="true" aria-label="Chi tiết giao dịch" onClick={e=>e.stopPropagation()}>
        <header className="tx-detail-header"><div><span>CHI TIẾT GIAO DỊCH</span><h2>{t.note||t.category||"Giao dịch"}</h2></div><button type="button" onClick={()=>setOpened(false)} aria-label="Đóng">×</button></header>
        <div className={"tx-detail-amount "+(positive?"positive":kind==="transfer"||kind==="wallet_transfer"?"transferred":kind==="adjustment"?"adjusted-text":"negative")}>{(Number(t.amount)||0)>0?"+":"−"}{money(t.amount)}</div>
        <div className="tx-detail-grid">
          {detail("Ngày giao dịch",dateLabel(t.date))}
          {detail("Thời điểm ghi nhận",dateTime)}
          {detail("Loại giao dịch",kind==="income"?"Thu nhập":kind==="expense"?"Chi tiêu":kind==="wallet_transfer"?"Chuyển ví":kind==="adjustment"?"Điều chỉnh số dư":"Chuyển tiền / Vay nợ")}
          {detail("Ví / tài khoản",t.wallet)}
          {detail("Ví liên quan",t.raw?.counterWallet)}
          {detail("Tính vào báo cáo Thu/Chi",kind==="adjustment"?(t.excludedFromReports?"Không":"Có"):(kind==="wallet_transfer"?"Không":"Theo loại giao dịch"))}
          {detail("Danh mục",t.category)}
          {detail("Danh mục gốc",t.originalCategory)}
          {detail("Nhóm danh mục",t.canonicalGroup)}
          {detail("Đơn vị tiền",t.currency||"VND")}
          {detail("Người nhận / đối tượng",t.raw?.recipient||t.recipient||t.raw?.counterparty||t.counterparty)}
          {detail("Số tài khoản",t.raw?.account||t.account)}
          {detail("Ngân hàng",t.raw?.bankBin||t.bankBin)}
          {detail("Nguồn dữ liệu",t.raw?.source||t.sourceName)}
          {detail("Mã giao dịch",t.id)}
          {detail("Trạng thái rà soát",t.reviewFlag)}
          {detail("Cờ nghi trùng",t.duplicateFlag)}
        </div>
        {t.note&&<div className="tx-detail-note"><small>GHI CHÚ</small><p>{t.note}</p></div>}
        {t.raw&&Object.keys(t.raw).length>0&&<details className="tx-detail-raw"><summary>Xem dữ liệu gốc đầy đủ</summary><pre>{JSON.stringify(t.raw,null,2)}</pre></details>}
        <button type="button" className="primary-btn tx-detail-close" onClick={()=>setOpened(false)}>Đóng</button>
      </section>
    </div>}
  </>;
}

export default MainApp;

// Rebuild after category dialog styling update
