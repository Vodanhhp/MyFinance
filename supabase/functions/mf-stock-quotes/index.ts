import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const MCP_URL = "https://mcp.algolab.vn/free";
const ALLOWED_ORIGINS = new Set(["https://vodanhhp.github.io/MyFinance","https://vodanhhp.github.io","http://localhost:5173","https://app.myfinance247.local"]);
const corsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://vodanhhp.github.io/MyFinance",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
async function readMcpResponse(response: Response) {
  const text = await response.text();
  if ((response.status === 202 || response.status === 204) && !text.trim()) return null;
  if (!response.ok) throw new Error(`Algolab MCP HTTP ${response.status}: ${text.slice(0, 500)}`);
  if ((response.headers.get("content-type") || "").includes("text/event-stream")) {
    const events = text.split(/\r?\n/).filter(line => line.startsWith("data:")).map(line => line.slice(5).trim()).filter(Boolean);
    for (let i = events.length - 1; i >= 0; i--) { try { return JSON.parse(events[i]); } catch { /* try previous event */ } }
    throw new Error("Algolab trả về luồng dữ liệu không đọc được.");
  }
  try { return JSON.parse(text); } catch { throw new Error("Algolab trả về dữ liệu không đúng định dạng."); }
}
async function mcpPost(body: unknown, sessionId?: string) {
  const headers: Record<string,string> = {"Content-Type":"application/json","Accept":"application/json, text/event-stream","MCP-Protocol-Version":"2025-03-26"};
  if (sessionId) headers["MCP-Session-Id"] = sessionId;
  const response = await fetch(MCP_URL,{method:"POST",headers,body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  return {parsed:await readMcpResponse(response),sessionId:response.headers.get("MCP-Session-Id")||sessionId};
}
function parseToolPayload(result: any) {
  if (result?.isError) throw new Error(result.content?.map((x:any)=>x.text).filter(Boolean).join("\n")||"Algolab không trả được dữ liệu giá.");
  if (result?.structuredContent) return result.structuredContent;
  for (const part of (result?.content||[]).filter((x:any)=>x.type==="text"&&x.text)) { try { return JSON.parse(part.text); } catch { /* try next */ } }
  return result;
}
function normalizedKey(value: unknown) {
  return String(value??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
}
function pickField(row: any, aliases: string[]) {
  if(!row||typeof row!=="object")return undefined;
  const wanted=new Set(aliases.map(normalizedKey));
  for(const [key,value] of Object.entries(row))if(wanted.has(normalizedKey(key))&&value!==null&&value!==undefined&&value!=="")return value;
  return undefined;
}
function asRows(node: any): any[] {
  if (!node) return [];
  if (Array.isArray(node)) return node.flatMap(asRows);
  if (typeof node !== "object") return [];
  if (Array.isArray(node.rows)&&Array.isArray(node.columns)) {
    return node.rows.map((row:any)=>Array.isArray(row)
      ?Object.fromEntries(node.columns.map((col:any,i:number)=>[typeof col==="string"?col:(col?.key||col?.name||col?.field||col?.id||col?.label||col?.title||String(i)),row[i]]))
      :row);
  }
  const symbol=pickField(node,["symbol","ticker","code","stockCode","ma","maChungKhoan"]);
  const price=pickField(node,["price","lastPrice","last_price","matchPrice","match_price","last","close","matchedPrice","lastTradePrice","last_traded_price","trade_price","current_price","gia","giaKhop","giaKhopLenh","giaCuoi","lastMatchedPrice"]);
  const time=pickField(node,["time","date","datetime","timestamp","tradingDate","trading_date","tradeDate","trade_date","thoigian","ngay"]);
  const close=pickField(node,["close","c","closePrice","close_price","cActual","c_actual","adjClose","last","price","giaDongCua"]);
  if((symbol&&price!==undefined)||(time&&close!==undefined))return [node];
  return Object.values(node).flatMap(asRows);
}
function quoteRows(node: any, requestedSymbols: string[], parentKey = "", output: any[] = []): any[] {
  if (node === null || node === undefined) return output;
  if (Array.isArray(node)) {
    for (const item of node) quoteRows(item, requestedSymbols, "", output);
    return output;
  }
  if (typeof node !== "object") {
    const keyed = parentKey.trim().toUpperCase();
    if (requestedSymbols.includes(keyed) && Number.isFinite(Number(node)) && Number(node) > 0) {
      output.push({ symbol: keyed, price: node });
    }
    return output;
  }

  if (Array.isArray(node.columns) && Array.isArray(node.rows)) {
    const columns = node.columns.map((col: any, index: number) =>
      typeof col === "string" ? col : (col?.key || col?.name || col?.field || col?.id || col?.label || col?.title || String(index))
    );
    for (const row of node.rows) {
      if (Array.isArray(row)) {
        output.push(Object.fromEntries(columns.map((column: string, index: number) => [column, row[index]])));
      } else if (row && typeof row === "object") {
        output.push(row);
      }
    }
    return output;
  }

  const symbol = String(pickField(node, ["symbol","ticker","code","stockCode","stock_code","ma","maChungKhoan","instrument"]) || parentKey || "").trim().toUpperCase();
  const rawPrice = pickField(node, [
    "price","lastPrice","last_price","matchPrice","match_price","last","close",
    "matchedPrice","matched_price","lastTradePrice","last_trade_price","last_traded_price",
    "trade_price","current_price","gia","giaKhop","giaKhopLenh","giaCuoi","lastMatchedPrice"
  ]);
  if (requestedSymbols.includes(symbol) && rawPrice !== undefined) {
    output.push({ ...node, symbol });
    return output;
  }

  for (const [key, value] of Object.entries(node)) {
    quoteRows(value, requestedSymbols, key, output);
  }
  return output;
}

function normalizeQuotes(payload: any, requestedSymbols: string[]) {
  const output: Record<string,any> = {};
  const rows = quoteRows(payload?.data ?? payload, requestedSymbols);
  for (const row of rows) {
    const symbol = String(pickField(row, ["symbol","ticker","code","stockCode","stock_code","ma","maChungKhoan","instrument"]) || "").trim().toUpperCase();
    if (!requestedSymbols.includes(symbol)) continue;
    const rawPrice = pickField(row, [
      "price","lastPrice","last_price","matchPrice","match_price","last","close",
      "matchedPrice","matched_price","lastTradePrice","last_trade_price","last_traded_price",
      "trade_price","current_price","gia","giaKhop","giaKhopLenh","giaCuoi","lastMatchedPrice"
    ]);
    const price = Number(String(rawPrice ?? "").replace(/,/g, ""));
    if (!Number.isFinite(price) || price <= 0) continue;
    const rawPct = pickField(row, ["changePercent","change_percent","percentChange","pctChange","changePct","perChange","change_pct","pct","pct_change","thayDoiPct","phanTramThayDoi"]);
    const rawTime = pickField(row, ["updatedAt","updated_at","time","timestamp","tradingTime","trading_time","trading_date","date","asOf","as_of","thoigian","thoigianCapNhat"]);
    output[symbol] = {
      symbol,
      price,
      change: pickField(row, ["change","priceChange","price_change","change_value","changeValue","thayDoi"]) ?? null,
      changePercent: rawPct ?? null,
      volume: pickField(row, ["volume","totalVolume","total_volume","matchVolume","matchedVolume","khoiLuong"]) ?? null,
      updatedAt: rawTime ? String(rawTime) : null,
      session: pickField(row, ["session","marketSession"]) ?? null
    };
  }
  return output;
}
Deno.serve(async(req:Request)=>{
  const origin=req.headers.get("Origin");
  const headers={...corsHeaders(origin),"Content-Type":"application/json","Cache-Control":"no-store"};
  if(req.method==="OPTIONS")return new Response("ok",{headers});
  if(req.method!=="POST")return new Response(JSON.stringify({error:"Method not allowed"}),{status:405,headers});
  try{
    if(!(req.headers.get("Authorization")||"").startsWith("Bearer "))return new Response(JSON.stringify({error:"Bạn cần đăng nhập MyFinance để xem giá."}),{status:401,headers});
    const body=await req.json().catch(()=>({}));
    const action=body?.action==="history"?"history":"quotes";
    const symbols=Array.isArray(body?.symbols)?body.symbols.map((x:any)=>String(x).trim().toUpperCase()).filter((x:string)=>/^[A-Z0-9]{2,6}$/.test(x)).slice(0,20):["ACB","VCB"];
    const symbol=String(body?.symbol||"").trim().toUpperCase();
    if(action==="history"&&!/^[A-Z0-9]{2,6}$/.test(symbol))throw new Error("Mã cổ phiếu không hợp lệ.");
    if(action==="quotes"&&!symbols.length)return new Response(JSON.stringify({source:"Algolab MCP Free",quotes:{},missing:[]}),{status:200,headers});
    const init=await mcpPost({jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:"2025-03-26",capabilities:{},clientInfo:{name:"MyFinance",version:"1.0.0"}}});
    const sessionId=init.sessionId;
    if(init.parsed?.error)throw new Error(init.parsed.error.message||"Không khởi tạo được kết nối Algolab.");
    await mcpPost({jsonrpc:"2.0",method:"notifications/initialized"},sessionId);
    const listed=await mcpPost({jsonrpc:"2.0",id:2,method:"tools/list",params:{}},sessionId);
    if(listed.parsed?.error)throw new Error(listed.parsed.error.message||"Không đọc được danh sách công cụ Algolab.");
    const toolName=action==="history"?"get_price_history":"get_quotes";
    const tool=(listed.parsed?.result?.tools||[]).find((item:any)=>item.name===toolName);
    if(!tool)throw new Error("Algolab chưa công bố công cụ "+toolName+" trên cổng miễn phí.");
    const schema=tool.inputSchema||{},properties=schema.properties||{};
    const args:Record<string,unknown>={};
    if(action==="history"){
      if(properties.symbol)args.symbol=symbol;
      if(properties.interval)args.interval=["1m","5m","15m","30m","1h","1d","1w","1mo"].includes(body.interval)?body.interval:"1d";
      if(properties.limit)args.limit=Math.max(10,Math.min(1000,Number(body.limit)||250));
    }else{
      const key=["symbols","tickers","codes","symbol"].find(name=>properties[name]);
      if(!key)throw new Error("Chưa nhận diện được tham số mã cổ phiếu của Algolab.");
      args[key]=properties[key].type==="array"?symbols:symbols.join(",");
      for(const required of schema.required||[])if(required!==key&&properties[required]?.type==="string")args[required]="HOSE";
    }
    for(const required of schema.required||[])if(args[required]===undefined&&properties[required]?.type==="string")throw new Error("Thiếu tham số Algolab: "+required);
    const called=await mcpPost({jsonrpc:"2.0",id:3,method:"tools/call",params:{name:toolName,arguments:args}},sessionId);
    if(called.parsed?.error)throw new Error(called.parsed.error.message||"Không lấy được dữ liệu từ Algolab.");
    const payload=parseToolPayload(called.parsed?.result);
    const debugInfo = action==="history" ? {
      toolName,
      args,
      resultKeys: Object.keys(called.parsed?.result || {}),
      contentTypes: (called.parsed?.result?.content || []).map((x:any)=>x.type),
      payloadType: Array.isArray(payload) ? "array" : typeof payload,
      payloadKeys: payload && typeof payload==="object" ? Object.keys(payload) : [],
      dataType: payload?.data && typeof payload.data==="object" ? "object" : typeof payload?.data,
      dataKeys: payload?.data && typeof payload.data==="object" ? Object.keys(payload.data) : [],
      barsType: Array.isArray(payload?.data?.bars) ? "array" : typeof payload?.data?.bars,
      barsCount: Array.isArray(payload?.data?.bars) ? payload.data.bars.length : null,
      firstBar: Array.isArray(payload?.data?.bars) ? payload.data.bars[0] : payload?.data?.bars,
      firstBarKeys: payload?.data?.bars && typeof payload.data.bars==="object" && !Array.isArray(payload.data.bars) ? Object.keys(payload.data.bars).slice(0,20) : [],
      meta: payload?.meta ?? null,
      columns: payload?.columns || payload?.data?.columns || null,
      rowCount: Array.isArray(payload?.data?.rows) ? payload.data.rows.length : (Array.isArray(payload?.rows) ? payload.rows.length : null),
      firstRow: (Array.isArray(payload?.data?.rows) ? payload.data.rows[0] : (Array.isArray(payload?.rows) ? payload.rows[0] : null)),
      status: payload?.status ?? null,
      providerError: payload?.error ?? null
    } : null;
    if (action==="history") console.log("MF_STOCK_HISTORY_DIAGNOSTIC", JSON.stringify(debugInfo));
    if(action==="history"){
      const data=payload?.data??payload;
      const columns=payload?.columns||data?.columns||[];
      let rows:any[]=[];
      if(Array.isArray(data?.rows)&&Array.isArray(columns)){
        rows=data.rows.map((row:any)=>Array.isArray(row)
          ?Object.fromEntries(columns.map((col:any,i:number)=>[typeof col==="string"?col:(col?.key||col?.name||col?.field||col?.id||col?.label||col?.title||String(i)),row[i]]))
          :row);
      }else{
        const nested=data?.bars||data?.candles||data?.history||data?.items||data?.records;
        rows=asRows(nested??data);
      }
      const number=(v:any)=>{if(v===null||v===undefined||v==="")return null;const n=Number(String(v).replace(/,/g,""));return Number.isFinite(n)?n:null;};
      const timeValue=(v:any)=>{if(v===null||v===undefined||v==="")return null;if(typeof v==="number"||/^\d{10,13}$/.test(String(v))){const n=Number(v);return new Date(n<1e12?n*1000:n).toISOString();}return String(v);};
      const bars=rows.map((row:any)=>({
        time:timeValue(pickField(row,["time","t","date","datetime","timestamp","tradingDate","trading_date","tradeDate","trade_date","tradeTime","trade_time","thoigian","ngay","ngayGd","ngayGiaoDich"])),
        open:number(pickField(row,["open","o","openPrice","open_price","giaMoCua","moCua","mo"])),
        high:number(pickField(row,["high","h","highPrice","high_price","giaCaoNhat","caoNhat","cao"])),
        low:number(pickField(row,["low","l","lowPrice","low_price","giaThapNhat","thapNhat","thap"])),
        close:number(pickField(row,["close","c","closePrice","close_price","cActual","c_actual","adjClose","last","price","giaDongCua","dongCua","dong"])),
        volume:number(pickField(row,["volume","vol","totalVolume","total_volume","khoiLuong","kl"]))
      })).filter((bar:any)=>bar.time&&bar.close!==null&&Number.isFinite(new Date(bar.time).getTime())).sort((x:any,y:any)=>new Date(x.time).getTime()-new Date(y.time).getTime());
      return new Response(JSON.stringify({source:"Algolab MCP Free",symbol,bars,status:payload?.status||null,providerError:payload?.error?.message||payload?.error||null,asOf:payload?.meta?.as_of||null}),{status:200,headers});
    }
    const quotes=normalizeQuotes(payload,symbols);
    console.log("MF_STOCK_QUOTES_DIAGNOSTIC", JSON.stringify({
      requested: symbols,
      payloadKeys: payload && typeof payload === "object" ? Object.keys(payload) : [],
      dataKeys: payload?.data && typeof payload.data === "object" && !Array.isArray(payload.data) ? Object.keys(payload.data) : [],
      sample: JSON.stringify(payload?.data ?? payload).slice(0, 1800),
      parsedSymbols: Object.keys(quotes),
      missing: symbols.filter((item:string)=>!quotes[item]),
      meta: payload?.meta ?? null
    }));
    return new Response(JSON.stringify({source:"Algolab MCP Free",fetchedAt:new Date().toISOString(),asOf:payload?.meta?.as_of||payload?.meta?.updated_at||payload?.as_of||null,quotes,missing:symbols.filter((item:string)=>!quotes[item])}),{status:200,headers});
  }catch(error){
    const message=error instanceof Error?error.message:"Lỗi kết nối nguồn dữ liệu chứng khoán.";
    return new Response(JSON.stringify({error:message,source:"Algolab MCP Free",fetchedAt:new Date().toISOString()}),{status:502,headers});
  }
});
