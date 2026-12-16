// One-time patch: apply the Reports page redesign to src/App.jsx.
// Usage: node scripts/patch-reports.mjs [target-file]
import fs from "node:fs";

const target = process.argv[2] || "src/App.jsx";
let source = fs.readFileSync(target, "utf8");

if (source.includes("report-hero")) {
  console.log("App.jsx already contains the Reports redesign. Nothing to do.");
  process.exit(0);
}

const patches = [];

patches.push({
  label: "moneyCompact helper",
  old: `const money = n => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(Math.abs(Number(n)||0)) + " ₫";`,
  new: `const money = n => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(Math.abs(Number(n)||0)) + " ₫";
const moneyCompact = n => {
  const v = Math.abs(Number(n)||0);
  if (v >= 1e9) return (v/1e9).toFixed(v >= 1e10 ? 0 : 1).replace(/\\.0$/, "") + " tỷ";
  if (v >= 1e6) return (v/1e6).toFixed(v >= 1e8 ? 0 : 1).replace(/\\.0$/, "") + " tr";
  if (v >= 1e3) return Math.round(v/1e3).toLocaleString("vi-VN") + "K";
  return money(v);
};`
});

patches.push({
  label: "report state",
  old: `  const [dateTo,setDateTo] = useState("");
  const [showForm,setShowForm] = useState(false);`,
  new: `  const [dateTo,setDateTo] = useState("");
  const [txReviewOnly,setTxReviewOnly] = useState(false);
  const [reportPeriod,setReportPeriod] = useState("month");
  const [showAllCategories,setShowAllCategories] = useState(false);
  const [reportOpen,setReportOpen] = useState({movements:false,review:false});
  const [showForm,setShowForm] = useState(false);`
});

patches.push({
  label: "visible review filter",
  old: `      return !["wallet_transfer","adjustment"].includes(classify(t))&&inPeriod&&inDateRange&&(!q||searchable.includes(q));
    }).sort(sortNewestFirst);
  },[transactions,query,period,dateFrom,dateTo]);`,
  new: `      return !["wallet_transfer","adjustment"].includes(classify(t))&&(!txReviewOnly||t.reviewFlag||t.duplicateFlag||classify(t)==="review")&&inPeriod&&inDateRange&&(!q||searchable.includes(q));
    }).sort(sortNewestFirst);
  },[transactions,query,period,dateFrom,dateTo,txReviewOnly]);`
});

patches.push({
  label: "report computations",
  old: `   const reportMovementTransactions=useMemo(()=>transactions.filter(t=>["wallet_transfer","adjustment"].includes(classify(t))).sort(sortNewestFirst),[transactions]);
  const reviewCount=transactions.filter(t=>t.reviewFlag||t.duplicateFlag||classify(t)==="review").length;`,
  new: `  const reportPeriodLabel=reportPeriod==="month"?"Tháng này":reportPeriod==="previousMonth"?"Tháng trước":reportPeriod==="year"?"Năm nay":"Tất cả";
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
    for(const t of transactions){
      const kind=classify(t),amount=Number(t.amount)||0,d=new Date(t.date);
      if(Number.isNaN(d.getTime()))continue;
      const bucket=buckets.find(b=>b.key===d.getFullYear()+"-"+d.getMonth());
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
  },[reportTransactions]);`
});

patches.push({
  label: "transactions review filter bar",
  old: `<div className="searchbar"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm nội dung, số tiền, ngân hàng, mã giao dịch..."/><Filter size={17}/></div><div className="tx-date-filter"><label><span>Từ ngày</span><input type="date" value={dateFrom} onChange={e=>{setDateFrom(e.target.value);setPeriod("all");}}/></label><label><span>Đến ngày</span><input type="date" value={dateTo} onChange={e=>{setDateTo(e.target.value);setPeriod("all");}}/></label><button type="button" onClick={()=>{setQuery("");setPeriod("all");setDateFrom("");setDateTo("");}}>Xóa lọc</button></div>`,
  new: `<div className="searchbar"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm nội dung, số tiền, ngân hàng, mã giao dịch..."/><Filter size={17}/></div>{txReviewOnly&&<div className="report-active-filter"><span><CircleHelp size={15}/> Đang lọc: Danh mục cần rà soát</span><button type="button" onClick={()=>setTxReviewOnly(false)}>Bỏ lọc</button></div>}<div className="tx-date-filter"><label><span>Từ ngày</span><input type="date" value={dateFrom} onChange={e=>{setDateFrom(e.target.value);setPeriod("all");}}/></label><label><span>Đến ngày</span><input type="date" value={dateTo} onChange={e=>{setDateTo(e.target.value);setPeriod("all");}}/></label><button type="button" onClick={()=>{setQuery("");setPeriod("all");setDateFrom("");setDateTo("");setTxReviewOnly(false);}}>Xóa lọc</button></div>`
});

patches.push({
  label: "nav resets review filter",
  old: `<button key={id} className={tab===id||(id==="settings"&&tab==="reports")?"selected":""} onClick={()=>{setTab(id);setQuery("");}}>`,
  new: `<button key={id} className={tab===id||(id==="settings"&&tab==="reports")?"selected":""} onClick={()=>{setTab(id);setQuery("");setTxReviewOnly(false);}}>`
});

patches.push({
  label: "reports page",
  old: `      {tab==="reports"&&<><div className="page-title"><div><span className="eyebrow">PHÂN TÍCH DÒNG TIỀN</span><h1>Báo cáo</h1></div><button className="text-btn" onClick={()=>setTab("settings")}>← Cài đặt</button></div><div className="report-card"><h3>Dòng tiền đã ghi nhận</h3><div className="report-total">{money(totals.income-totals.expense)}</div><div className="bar-row"><span>Thu nhập</span><div className="bar"><i style={{width:(totals.income+totals.expense?totals.income/(totals.income+totals.expense)*100:0)+"%"}}/></div><b>{money(totals.income)}</b></div><div className="bar-row"><span>Chi tiêu</span><div className="bar expense"><i style={{width:(totals.income+totals.expense?totals.expense/(totals.income+totals.expense)*100:0)+"%"}}/></div><b>{money(totals.expense)}</b></div><p className="muted-note">Chuyển ví luôn được loại khỏi Thu/Chi. Điều chỉnh được loại khỏi Thu/Chi theo lựa chọn khi ghi sổ.</p></div><div className="section-head"><h2>Chuyển ví và điều chỉnh</h2><span className="count-pill">{reportMovementTransactions.length} mục</span></div>{reportMovementTransactions.length?<div className="tx-list report-movement-list">{reportMovementTransactions.map(t=><TransactionRow key={t.id} t={t}/>)}</div>:<Empty title="Chưa có chuyển ví hoặc điều chỉnh" desc="Các giao dịch này sẽ xuất hiện tại đây và trong lịch sử từng ví."/>}<div className="section-head"><h2>Danh mục cần rà soát</h2><span className="count-pill">{reviewCount}</span></div><div className="notice-card"><CircleHelp size={19}/><div><b>Kiểm tra trước khi chốt báo cáo</b><p>Các khoản chuyển tiền, nạp/rút, góp họ, lãi nhập vốn và giao dịch chưa phân loại cần được xác minh.</p></div></div><div className="section-head"><h2>Phân bổ theo danh mục</h2></div><div className="category-list">{Object.entries(transactions.reduce((a,t)=>{if(classify(t)==="expense")a[t.category]=(a[t.category]||0)+Math.abs(t.amount);return a;},{})).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([name,val])=><div className="category-row" key={name}><span>{name}</span><b>{money(val)}</b></div>)}</div></>}`,
  new: `      {tab==="reports"&&<>
        <div className="page-title"><div><span className="eyebrow">PHÂN TÍCH DÒNG TIỀN</span><h1>Báo cáo</h1></div><button className="text-btn" onClick={()=>setTab("settings")}>← Cài đặt</button></div>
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
      </>}`
});

for (const patch of patches) {
  const count = source.split(patch.old).length - 1;
  if (count !== 1) throw new Error(`Patch "${patch.label}" expected 1 match, found ${count}`);
  source = source.replace(patch.old, () => patch.new);
}

fs.writeFileSync(target, source);
console.log(`Patched ${target}: ${patches.length} changes applied.`);
