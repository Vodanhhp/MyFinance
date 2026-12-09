import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const MCP_URL = "https://mcp.algolab.vn/free";
const ALLOWED_ORIGINS = new Set(["https://myfinance.vieclamhp247.com","https://vodanhhp.github.io","http://localhost:5173"]);
const corsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://myfinance.vieclamhp247.com",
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
function asRows(node: any): any[] {
  if (!node) return [];
  if (Array.isArray(node)) return node.flatMap(asRows);
  if (typeof node !== "object") return [];
  if (Array.isArray(node.rows)&&Array.isArray(node.columns)) return node.rows.map((row:any)=>Array.isArray(row)?Object.fromEntries(node.columns.map((col:any,i:number)=>[typeof col==="string"?col:(col?.name||col?.key||String(i)),row[i]])):row);
  const symbol=String(node.symbol||node.ticker||node.code||node.stockCode||"").toUpperCase();
  const price=node.price??node.lastPrice??node.last_price??node.matchPrice??node.match_price??node.last??node.close??node.matchedPrice;
  return [...(symbol&&price!==undefined?[node]:[]),...Object.values(node).flatMap(asRows)];
}
function normalizeQuotes(payload: any) {
  const output: Record<string,any>={};
  for (const row of asRows(payload)) {
    const symbol=String(row.symbol||row.ticker||row.code||row.stockCode||"").toUpperCase();
    if(symbol!=="ACB"&&symbol!=="VCB")continue;
    const rawPrice=row.price??row.lastPrice??row.last_price??row.matchPrice??row.match_price??row.last??row.close??row.matchedPrice;
    const price=Number(String(rawPrice??"").replace(/,/g,""));
    if(!Number.isFinite(price)||price<=0)continue;
    const rawPct=row.changePercent??row.change_percent??row.percentChange??row.pctChange??row.changePct??row.perChange;
    const rawTime=row.updatedAt??row.updated_at??row.time??row.timestamp??row.tradingTime??row.trading_date??row.date;
    output[symbol]={symbol,price,change:row.change??row.priceChange??row.change_value??null,changePercent:rawPct??null,volume:row.volume??row.totalVolume??row.total_volume??row.matchVolume??null,updatedAt:rawTime?String(rawTime):null,session:row.session??row.marketSession??null};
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
    const init=await mcpPost({jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:"2025-03-26",capabilities:{},clientInfo:{name:"MyFinance",version:"1.0.0"}}});
    const sessionId=init.sessionId;
    if(init.parsed?.error)throw new Error(init.parsed.error.message||"Không khởi tạo được kết nối Algolab.");
    await mcpPost({jsonrpc:"2.0",method:"notifications/initialized"},sessionId);
    const listed=await mcpPost({jsonrpc:"2.0",id:2,method:"tools/list",params:{}},sessionId);
    if(listed.parsed?.error)throw new Error(listed.parsed.error.message||"Không đọc được danh sách công cụ Algolab.");
    const tool=(listed.parsed?.result?.tools||[]).find((item:any)=>item.name==="get_quotes");
    if(!tool)throw new Error("Algolab chưa công bố công cụ get_quotes trên cổng miễn phí.");
    const schema=tool.inputSchema||{},properties=schema.properties||{};
    const key=["symbols","tickers","codes","symbol"].find(name=>properties[name]);
    if(!key)throw new Error("Chưa nhận diện được tham số mã cổ phiếu của Algolab.");
    const args:Record<string,unknown>={[key]:properties[key].type==="array"?["ACB","VCB"]:"ACB,VCB"};
    for(const required of schema.required||[])if(required!==key&&properties[required]?.type==="string")args[required]="HOSE";
    const called=await mcpPost({jsonrpc:"2.0",id:3,method:"tools/call",params:{name:"get_quotes",arguments:args}},sessionId);
    if(called.parsed?.error)throw new Error(called.parsed.error.message||"Không lấy được giá từ Algolab.");
    const payload=parseToolPayload(called.parsed?.result),quotes=normalizeQuotes(payload);
    return new Response(JSON.stringify({source:"Algolab MCP Free",fetchedAt:new Date().toISOString(),quotes,missing:["ACB","VCB"].filter(symbol=>!quotes[symbol]),providerData:Object.keys(quotes).length?undefined:payload}),{status:200,headers});
  }catch(error){
    const message=error instanceof Error?error.message:"Lỗi kết nối nguồn dữ liệu chứng khoán.";
    return new Response(JSON.stringify({error:message,source:"Algolab MCP Free",fetchedAt:new Date().toISOString()}),{status:502,headers});
  }
});
