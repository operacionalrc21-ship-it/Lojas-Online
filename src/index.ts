export interface Env {
  DB: D1Database;
  ADMIN_TOKEN?: string;
}

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization"
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { "content-type": "application/json; charset=utf-8", ...cors }
  });
}
function authorized(request: Request, env: Env) {
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  return Boolean(env.ADMIN_TOKEN && token && token === env.ADMIN_TOKEN);
}
async function log(env: Env, level: string, message: string) {
  await env.DB.prepare("INSERT INTO logs(level,message) VALUES(?,?)").bind(level, message).run();
}

const dashboard = `<!doctype html>
<html lang="pt-br"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Afiliados Automáticos Brasil</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#101114;color:#f5f5f5;font:15px system-ui}
main{max-width:1100px;margin:auto;padding:28px}.hero{padding:28px;border:1px solid #38332a;border-radius:18px;background:linear-gradient(120deg,#201d17,#141518)}
h1{margin:0 0 8px;color:#e6bd67}p{color:#b8b8b8}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin:20px 0}
.card{background:#1a1c20;border:1px solid #303238;border-radius:14px;padding:18px}.status{color:#e6bd67;font-weight:700}
button{background:#c89c45;color:#161616;border:0;border-radius:9px;padding:10px 14px;font-weight:700;cursor:pointer}
small{color:#aaa}#products{display:grid;gap:8px}.item{padding:12px;background:#202228;border-radius:10px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
</style></head><body><main>
<section class="hero"><h1>Afiliados Automáticos Brasil</h1><p>Painel inicial • Mercado Livre + Shopee • Cloudflare</p><span class="status">Automação preparada — publicações externas ainda desativadas</span></section>
<div class="grid">
<div class="card"><h3>Produtos</h3><strong id="count">—</strong><p>Itens cadastrados</p></div>
<div class="card"><h3>Fila</h3><strong id="queue">—</strong><p>Rascunhos e agendamentos</p></div>
<div class="card"><h3>Redes sociais</h3><strong>0 publicações</strong><p>Integrações aguardando configuração oficial</p></div>
</div>
<section class="card"><h2>Produtos cadastrados</h2><div id="products">Carregando…</div></section>
<p><small>Não compartilhe senhas, cookies ou tokens. Use somente links gerados nos portais oficiais de afiliados.</small></p>
</main><script>
async function load(){try{const [p,q]=await Promise.all([fetch('/api/products').then(r=>r.json()),fetch('/api/queue').then(r=>r.json())]);document.getElementById('count').textContent=p.length;document.getElementById('queue').textContent=q.length;document.getElementById('products').innerHTML=p.map(x=>'<div class="item"><b>'+esc(x.title)+'</b><span>'+esc(x.merchant)+' · '+esc(x.category)+'</span></div>').join('')||'Nenhum produto cadastrado ainda.'}catch(e){document.getElementById('products').textContent='Não foi possível carregar os dados.'}}
function esc(s){return String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}load();
</script></body></html>`;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(request.url);
    if (url.pathname === "/" && request.method === "GET")
      return new Response(dashboard, { headers: { "content-type": "text/html; charset=utf-8" } });
    if (url.pathname === "/api/health") return json({ ok: true, app: "afiliados-automatico", version: "0.1.0" });

    if (url.pathname === "/api/products" && request.method === "GET") {
      const { results } = await env.DB.prepare("SELECT id,title,merchant,category,price,commission_rate,affiliate_url,image_url,active,created_at FROM products WHERE active=1 ORDER BY created_at DESC LIMIT 200").all();
      return json(results);
    }
    if (url.pathname === "/api/products" && request.method === "POST") {
      if (!authorized(request, env)) return json({ error: "Não autorizado" }, 401);
      const p = await request.json() as Record<string, unknown>;
      const required = ["title","merchant","category","affiliate_url"];
      if (required.some(k => typeof p[k] !== "string" || !(p[k] as string).trim()))
        return json({ error: "Informe título, merchant, categoria e link de afiliado." }, 400);
      if (!["mercado_livre","shopee"].includes(String(p.merchant)))
        return json({ error: "Merchant inválido." }, 400);
      const result = await env.DB.prepare("INSERT INTO products(title,merchant,category,price,commission_rate,affiliate_url,image_url) VALUES(?,?,?,?,?,?,?)")
        .bind(p.title, p.merchant, p.category, Number(p.price) || null, Number(p.commission_rate) || null, p.affiliate_url, p.image_url || null).run();
      await log(env, "info", `Produto cadastrado: ${String(p.title).slice(0,100)}`);
      return json({ ok: true, id: result.meta.last_row_id }, 201);
    }
    if (url.pathname === "/api/queue" && request.method === "GET") {
      const { results } = await env.DB.prepare("SELECT posts.id,products.title,posts.channel,posts.caption,posts.status,posts.scheduled_at FROM posts JOIN products ON products.id=posts.product_id ORDER BY posts.created_at DESC LIMIT 200").all();
      return json(results);
    }
    if (url.pathname === "/api/queue" && request.method === "POST") {
      if (!authorized(request, env)) return json({ error: "Não autorizado" }, 401);
      const p = await request.json() as Record<string, unknown>;
      if (!Number.isInteger(Number(p.product_id)) || typeof p.channel !== "string" || typeof p.caption !== "string")
        return json({ error: "Informe product_id, channel e caption." }, 400);
      const channel = await env.DB.prepare("SELECT status FROM channels WHERE channel=?").bind(p.channel).first<{status:string}>();
      if (!channel) return json({ error: "Canal desconhecido." }, 400);
      const status = channel.status === "ready" ? "queued" : "blocked";
      const result = await env.DB.prepare("INSERT INTO posts(product_id,channel,caption,media_url,status,scheduled_at) VALUES(?,?,?,?,?,?)")
        .bind(Number(p.product_id), p.channel, p.caption, p.media_url || null, status, p.scheduled_at || null).run();
      await log(env, "info", `Conteúdo ${status} para ${p.channel}`);
      return json({ ok: true, id: result.meta.last_row_id, status }, 201);
    }
    return json({ error: "Rota não encontrada" }, 404);
  },
  async scheduled(_event: ScheduledController, env: Env, _ctx: ExecutionContext) {
    const due = await env.DB.prepare("SELECT COUNT(*) AS total FROM posts WHERE status='queued' AND (scheduled_at IS NULL OR scheduled_at<=datetime('now'))").first<{total:number}>();
    await log(env, "info", `Rotina executada. Itens prontos para adaptadores oficiais: ${due?.total ?? 0}. Nenhuma publicação externa nesta versão.`);
  }
};
