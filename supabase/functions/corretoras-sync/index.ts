// Jovantech Finanças: lê saldos na Binance e Bybit com chaves SOMENTE LEITURA guardadas em public.corretora_chave
// e grava as posições em public.invest_pos (origem 'api'). Só o dono (is_dono) pode chamar.
import { createClient } from "jsr:@supabase/supabase-js@2";
const URL_ = Deno.env.get("SUPABASE_URL")!, ANON = Deno.env.get("SUPABASE_ANON_KEY")!, SRV = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const STABLE = new Set(["USDT", "USDC", "FDUSD", "BUSD", "DAI", "TUSD", "USDE", "USD1"]);
const enc = new TextEncoder();
async function hmac(secret: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)))].map(b => b.toString(16).padStart(2, "0")).join("");
}
type Pos = { asset: string; qtd: number; preco: number | null };
const add = (m: Map<string, Pos>, asset: string, q: number, p: number | null) => {
  if (!(q > 0)) return; const a = asset.toUpperCase(); const o = m.get(a);
  if (o) { o.qtd += q; if (o.preco == null) o.preco = p; } else m.set(a, { asset: a, qtd: q, preco: p });
};
async function jget(url: string, headers: Record<string, string> = {}, method = "GET") {
  const r = await fetch(url, { method, headers }); const t = await r.text(); let j: any = null; try { j = JSON.parse(t) } catch { }
  if (!r.ok) throw new Error(`HTTP ${r.status}${r.status === 451 || r.status === 403 ? " (acesso bloqueado pela corretora nesta região)" : ""}: ${(j && (j.msg || j.retMsg)) || t.slice(0, 160)}`);
  return j;
}
async function binance(key: string, sec: string) {
  const m = new Map<string, Pos>(), base = "https://api.binance.com", h = { "X-MBX-APIKEY": key };
  const q = `omitZeroBalances=true&recvWindow=10000&timestamp=${Date.now()}`;
  const acc = await jget(`${base}/api/v3/account?${q}&signature=${await hmac(sec, q)}`, h);
  const px: Record<string, number> = {}; try { for (const t of await jget(`${base}/api/v3/ticker/price`)) px[t.symbol] = +t.price } catch { }
  const price = (a: string) => STABLE.has(a) ? 1 : px[a + "USDT"] ?? (px[a + "BTC"] && px["BTCUSDT"] ? px[a + "BTC"] * px["BTCUSDT"] : null);
  for (const b of acc.balances || []) { let a = String(b.asset); if (a.startsWith("LD") && a.length > 3) a = a.slice(2); add(m, a, +b.free + +b.locked, price(a)); }
  try { const q2 = `recvWindow=10000&timestamp=${Date.now()}`; const f = await jget(`${base}/sapi/v1/asset/get-funding-asset?${q2}&signature=${await hmac(sec, q2)}`, h, "POST");
    for (const b of f || []) add(m, b.asset, +b.free + +(b.locked || 0) + +(b.freeze || 0), price(b.asset)); } catch { }
  try { const q3 = `size=100&recvWindow=10000&timestamp=${Date.now()}`; const e = await jget(`${base}/sapi/v1/simple-earn/flexible/position?${q3}&signature=${await hmac(sec, q3)}`, h);
    for (const r of e?.rows || []) add(m, r.asset, +r.totalAmount, price(r.asset)); } catch { }
  return [...m.values()];
}
async function bybit(key: string, sec: string) {
  const m = new Map<string, Pos>(), base = "https://api.bybit.com", rw = "10000";
  const call = async (path: string, qs: string) => { const ts = String(Date.now()); const sign = await hmac(sec, ts + key + rw + qs);
    const j = await jget(`${base}${path}?${qs}`, { "X-BAPI-API-KEY": key, "X-BAPI-TIMESTAMP": ts, "X-BAPI-RECV-WINDOW": rw, "X-BAPI-SIGN": sign });
    if (j.retCode !== 0) throw new Error(`Bybit ${j.retCode}: ${j.retMsg}`); return j.result; };
  const px: Record<string, number> = {}; try { const t = await jget(`${base}/v5/market/tickers?category=spot`); for (const x of t.result?.list || []) px[x.symbol] = +x.lastPrice } catch { }
  const price = (a: string) => STABLE.has(a) ? 1 : px[a + "USDT"] ?? null;
  const u = await call("/v5/account/wallet-balance", "accountType=UNIFIED");
  for (const acc of u.list || []) for (const c of acc.coin || []) { const q = +c.walletBalance; add(m, c.coin, q, q > 0 && +c.usdValue > 0 ? +c.usdValue / q : price(c.coin)); }
  try { const f = await call("/v5/asset/transfer/query-account-coins-balance", "accountType=FUND"); for (const c of f.balance || []) add(m, c.coin, +c.walletBalance, price(c.coin)); } catch { }
  return [...m.values()];
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
  const auth = req.headers.get("Authorization") || "";
  const uc = createClient(URL_, ANON, { global: { headers: { Authorization: auth } } });
  const { data: u } = await uc.auth.getUser(); if (!u?.user) return json({ erro: "não autenticado" }, 401);
  const { data: dono } = await uc.rpc("is_dono"); if (!dono) return json({ erro: "sem acesso" }, 403);
  const uid = u.user.id, sc = createClient(URL_, SRV);
  const { data: keys } = await sc.from("corretora_chave").select("corretora, api_key, api_secret").eq("user_id", uid);
  const out: Record<string, unknown> = {};
  for (const k of keys || []) {
    try {
      const L = (k.corretora === "binance" ? await binance(k.api_key, k.api_secret) : await bybit(k.api_key, k.api_secret))
        .filter(p => p.qtd > 0 && (p.preco == null || p.qtd * p.preco >= 1));
      const { data: old } = await sc.from("invest_pos").select("id, simbolo").eq("user_id", uid).eq("corretora", k.corretora).eq("origem", "api");
      const now = new Date().toISOString(), keep = new Set<string>();
      for (const p of L) {
        const sym = p.asset + "-USD"; keep.add(sym);
        const { error } = await sc.from("invest_pos").upsert({ user_id: uid, corretora: k.corretora, simbolo: sym, rotulo: p.asset, classe: "cm", moeda: "USD", qtd: p.qtd, preco_ref: p.preco, origem: "api", atualizado: now }, { onConflict: "user_id,corretora,simbolo" });
        if (error) throw new Error(error.message);
      }
      const del = (old || []).filter(o => !keep.has(o.simbolo)).map(o => o.id);
      if (del.length) await sc.from("invest_pos").delete().in("id", del);
      await sc.from("corretora_chave").update({ ultimo_sync: now, ultimo_erro: null }).eq("user_id", uid).eq("corretora", k.corretora);
      out[k.corretora] = { ok: true, n: L.length };
    } catch (e) {
      const msg = String((e as Error)?.message || e).slice(0, 300);
      await sc.from("corretora_chave").update({ ultimo_erro: msg }).eq("user_id", uid).eq("corretora", k.corretora);
      out[k.corretora] = { ok: false, erro: msg };
    }
  }
  return json({ res: out });
});
