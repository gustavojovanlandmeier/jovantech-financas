// Jovantech Finanças: serve o site (pasta site/) e a rota /api/cotacoes (cotações públicas via Yahoo Finance, cache de 60 s).
const OK = /^[A-Za-z0-9.^=\-]{1,20}$/;
async function quote(sym) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=1d&interval=15m&includePrePost=false`;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36', Accept: 'application/json' }, cf: { cacheTtl: 60 } });
    if (!r.ok) return { s: sym, erro: 'HTTP ' + r.status };
    const j = await r.json(), res = j && j.chart && j.chart.result && j.chart.result[0];
    if (!res) return { s: sym, erro: 'sem dados' };
    const m = res.meta || {}, cl = ((res.indicators || {}).quote || [{}])[0].close || [];
    const price = m.regularMarketPrice, prev = m.chartPreviousClose ?? m.previousClose;
    if (price == null) return { s: sym, erro: 'sem preço' };
    return { s: sym, nome: m.longName || m.shortName || '', moeda: m.currency || '', preco: price, ant: prev ?? null,
      var: prev != null ? price - prev : null, pct: prev ? (price - prev) / prev * 100 : null,
      t: m.regularMarketTime || null, spark: cl.filter(v => v != null).slice(-60) };
  } catch (e) { return { s: sym, erro: String(e && e.message || e) }; }
}
export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (u.pathname === '/api/cotacoes') {
      const syms = [...new Set((u.searchParams.get('s') || '').split(',').map(x => x.trim()).filter(x => OK.test(x)))].slice(0, 80);
      if (!syms.length) return Response.json({ erro: 'informe ?s=SIMBOLO,SIMBOLO' }, { status: 400 });
      const key = new Request('https://cache.local/cot?' + syms.slice().sort().join(','));
      const c = caches.default, hit = await c.match(key);
      if (hit) return hit;
      const data = await Promise.all(syms.map(quote));
      const resp = Response.json({ em: Date.now(), q: data }, { headers: { 'Cache-Control': 'public, max-age=60' } });
      ctx.waitUntil(c.put(key, resp.clone()));
      return resp;
    }
    return env.ASSETS.fetch(req);
  }
};
