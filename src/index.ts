export interface Env {
  DB: D1Database;
  ADMIN_TOKEN?: string;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    }
  });
}

function authorized(request: Request, env: Env): boolean {
  const header = request.headers.get("Authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return Boolean(env.ADMIN_TOKEN && match && match[1] === env.ADMIN_TOKEN);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const contentType = request.headers.get("Content-Type") || "";
  const lengthHeader = request.headers.get("Content-Length");

  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) return null;

  if (lengthHeader !== null) {
    if (!/^\d+$/.test(lengthHeader) || Number(lengthHeader) > 32768) return null;
  }

  if (!request.body) return null;

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;

      total += part.value.byteLength;
      if (total > 32768) {
        await reader.cancel();
        return null;
      }

      chunks.push(part.value);
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }

  try {
    const bytes = new Uint8Array(total);
    let offset = 0;

    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const raw = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes);
    const body: unknown = JSON.parse(raw);
    return isObject(body) ? body : null;
  } catch {
    return null;
  }
}

function validHttpsUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;

  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password;
  } catch {
    return false;
  }
}

function optionalNumber(value: unknown, max: number): number | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  if (value < 0 || value > max) return undefined;
  return value;
}

async function log(env: Env, level: string, message: string): Promise<void> {
  try {
    await env.DB.prepare(
      "INSERT INTO logs(level,message) VALUES(?,?)"
    ).bind(level, message.slice(0, 500)).run();
  } catch {
    // Falha de log nao deve invalidar uma operacao ja concluida.
  }
}

const dashboard = `<!doctype html>
<html lang="pt-br">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Afiliados Automáticos Brasil</title>
<style>
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:#101114;color:#f5f5f5;font:15px system-ui}
main{max-width:1100px;margin:auto;padding:28px}
.hero{padding:28px;border:1px solid #38332a;border-radius:18px;background:linear-gradient(120deg,#201d17,#141518)}
h1{margin:0 0 8px;color:#e6bd67}
p{color:#b8b8b8}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin:20px 0}
.card{background:#1a1c20;border:1px solid #303238;border-radius:14px;padding:18px}
.status{color:#e6bd67;font-weight:700}
small{color:#aaa}
#products{display:grid;gap:8px}
.item{padding:12px;background:#202228;border-radius:10px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
</style>
</head>
<body>
<main>
<section class="hero">
<h1>Afiliados Automáticos Brasil</h1>
<p>Painel inicial - Mercado Livre + Shopee - Cloudflare</p>
<span class="status">Publicações externas desativadas</span>
</section>
<div class="grid">
<div class="card"><h3>Produtos</h3><strong id="count">-</strong><p>Itens cadastrados</p></div>
<div class="card"><h3>Fila</h3><strong>Restrita</strong><p>Acesso administrativo necessário</p></div>
<div class="card"><h3>Redes sociais</h3><strong>0 publicações</strong><p>Integrações aguardando autorização oficial</p></div>
</div>
<section class="card">
<h2>Produtos cadastrados</h2>
<div id="products">Carregando...</div>
</section>
<p><small>Não compartilhe senhas, cookies ou tokens. Utilize somente links gerados nos portais oficiais de afiliados.</small></p>
</main>
<script>
function esc(s){
 return String(s??'').replace(/[&<>"']/g,c=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
 }[c]));
}
async function load(){
 const target=document.getElementById('products');
 try{
  const response=await fetch('/api/products');
  if(!response.ok) throw new Error('Falha');
  const products=await response.json();
  document.getElementById('count').textContent=products.length;
  target.innerHTML=products.map(x=>
   '<div class="item"><b>'+esc(x.title)+'</b><span>'+
   esc(x.merchant)+' · '+esc(x.category)+'</span></div>'
  ).join('')||'Nenhum produto cadastrado ainda.';
 }catch(e){
  target.textContent='Não foi possível carregar os produtos.';
 }
}
load();
</script>
</body>
</html>`;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204 });
    }

    try {
      const url = new URL(request.url);
      const path = url.pathname;

      if (path === "/" && request.method === "GET") {
        return new Response(dashboard, {
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store"
          }
        });
      }

      if (path === "/api/health" && request.method === "GET") {
        return json({ ok: true, app: "afiliados-automatico", version: "0.2.0" });
      }

      if (path === "/api/products" && request.method === "GET") {
        const { results } = await env.DB.prepare(
          "SELECT id,title,merchant,category,price,commission_rate,image_url,created_at FROM products WHERE active=1 ORDER BY created_at DESC LIMIT 200"
        ).all();
        return json(results);
      }

      if (path === "/api/products" && request.method === "POST") {
        if (!authorized(request, env)) {
          return json({ error: "Não autorizado." }, 401);
        }

        const p = await readBody(request);
        if (!p) return json({ error: "Envie um JSON válido." }, 400);

        if (
          typeof p.title !== "string" || !p.title.trim() || p.title.length > 180 ||
          typeof p.category !== "string" || !p.category.trim() || p.category.length > 80 ||
          !["mercado_livre", "shopee"].includes(String(p.merchant)) ||
          !validHttpsUrl(p.affiliate_url)
        ) {
          return json({ error: "Dados do produto inválidos. Confira título, categoria, loja e link HTTPS." }, 400);
        }

        const price = optionalNumber(p.price, 100000000);
        const commission = optionalNumber(p.commission_rate, 100);

        if (price === undefined || commission === undefined) {
          return json({ error: "Preço ou comissão inválidos." }, 400);
        }

        if (
          p.image_url !== undefined &&
          p.image_url !== null &&
          p.image_url !== "" &&
          !validHttpsUrl(p.image_url)
        ) {
          return json({ error: "A imagem deve utilizar uma URL HTTPS válida." }, 400);
        }

        const result = await env.DB.prepare(
          "INSERT INTO products(title,merchant,category,price,commission_rate,affiliate_url,image_url) VALUES(?,?,?,?,?,?,?)"
        ).bind(
          p.title.trim(),
          p.merchant,
          p.category.trim(),
          price,
          commission,
          p.affiliate_url,
          p.image_url || null
        ).run();

        await log(env, "info", "Produto cadastrado: " + p.title.trim().slice(0, 100));

        return json({ ok: true, id: result.meta.last_row_id }, 201);
      }

      if (path === "/api/queue" && request.method === "GET") {
        if (!authorized(request, env)) {
          return json({ error: "Não autorizado." }, 401);
        }

        const { results } = await env.DB.prepare(
          "SELECT posts.id,products.title,posts.channel,posts.caption,posts.status,posts.scheduled_at FROM posts JOIN products ON products.id=posts.product_id ORDER BY posts.created_at DESC LIMIT 200"
        ).all();

        return json(results);
      }

      if (path === "/api/queue" && request.method === "POST") {
        if (!authorized(request, env)) {
          return json({ error: "Não autorizado." }, 401);
        }

        const p = await readBody(request);
        if (!p) return json({ error: "Envie um JSON válido." }, 400);

        const productId = p.product_id;
        if (
          typeof productId !== "number" ||
          !Number.isSafeInteger(productId) ||
          productId <= 0 ||
          !["instagram", "facebook_page", "tiktok"].includes(String(p.channel)) ||
          typeof p.caption !== "string" ||
          !p.caption.trim() ||
          p.caption.length > 2200
        ) {
          return json({ error: "Produto, canal ou legenda inválidos." }, 400);
        }

        if (
          p.media_url !== undefined &&
          p.media_url !== null &&
          p.media_url !== "" &&
          !validHttpsUrl(p.media_url)
        ) {
          return json({ error: "A mídia deve utilizar uma URL HTTPS válida." }, 400);
        }

        let scheduledAt: string | null = null;
        if (p.scheduled_at !== undefined && p.scheduled_at !== null && p.scheduled_at !== "") {
          if (typeof p.scheduled_at !== "string" || !Number.isFinite(Date.parse(p.scheduled_at))) {
            return json({ error: "Data de agendamento inválida." }, 400);
          }
          scheduledAt = new Date(p.scheduled_at).toISOString();
        }

        const product = await env.DB.prepare(
          "SELECT id FROM products WHERE id=? AND active=1"
        ).bind(productId).first<{ id: number }>();

        if (!product) {
          return json({ error: "Produto não encontrado ou inativo." }, 404);
        }

        const channel = await env.DB.prepare(
          "SELECT status FROM channels WHERE channel=?"
        ).bind(p.channel).first<{ status: string }>();

        if (!channel) return json({ error: "Canal não cadastrado." }, 400);

        const status = channel.status === "ready" ? "queued" : "blocked";

        const result = await env.DB.prepare(
          "INSERT INTO posts(product_id,channel,caption,media_url,status,scheduled_at) VALUES(?,?,?,?,?,?)"
        ).bind(
          productId,
          p.channel,
          p.caption.trim(),
          p.media_url || null,
          status,
          scheduledAt
        ).run();

        await log(env, "info", "Conteúdo " + status + " para " + p.channel);

        return json({ ok: true, id: result.meta.last_row_id, status }, 201);
      }

      return json({ error: "Rota não encontrada." }, 404);
    } catch {
      return json({ error: "Erro interno. Verifique a configuração e os registros do serviço." }, 500);
    }
  },

  async scheduled(_event: ScheduledController, env: Env, _ctx: ExecutionContext) {
    const due = await env.DB.prepare(
      "SELECT COUNT(*) AS total FROM posts WHERE status='queued' AND (scheduled_at IS NULL OR scheduled_at<=datetime('now'))"
    ).first<{ total: number }>();

    await log(
      env,
      "info",
      "Rotina executada. Itens aguardando adaptadores oficiais: " +
      (due?.total ?? 0) +
      ". Nenhuma publicação externa nesta versão."
    );
  }
};