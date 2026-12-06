# Afiliados Automáticos Brasil

Starter kit independente para organizar produtos e links de afiliado do Mercado Livre e Shopee, preparar conteúdo e controlar uma fila de publicações.

## Estado inicial
- Cloudflare Worker + D1 + Cron.
- Painel web simples em português.
- Cadastro de produtos por JSON. O CSV em examples é apenas um modelo; a importação CSV ainda não está implementada.
- Fila de conteúdo em estado `draft`/`queued`.
- Nenhuma publicação externa é executada até configurar e validar cada integração oficial.
- Não usa scraping, cookies, tokens de sessão ou automação de navegador nas plataformas.

## Redes configuradas
- Instagram: conta pessoal informada. Manter como conta pessoal; publicação automática pela API permanece desativada.
- Facebook: Página comercial informada. Publicação por API depende de permissões oficiais e autorização da Página.
- TikTok: conta existente. Direct Post exige app registrada, autorização `video.publish` e auditoria/aprovação para visibilidade pública. Até lá, manter conteúdo como rascunho.

## Requisitos
- Node.js LTS, npm, Wrangler 4.
- Conta Cloudflare com Workers e D1.
- Repositório GitHub `operacionalrc21-ship-it/Lojas-Online`.
- Tokens nunca devem ser enviados no chat nem gravados neste repositório.

## Instalação (PowerShell)
```powershell
# Entre na pasta extraída
npm.cmd install
npx.cmd wrangler login
npx.cmd wrangler d1 create afiliados-automatico-db
```
Copie o `database_id` exibido e substitua `COLE_AQUI_O_DATABASE_ID` em `wrangler.jsonc`.
Depois:
```powershell
npx.cmd wrangler d1 migrations apply afiliados-automatico-db --remote
npx.cmd wrangler deploy
```

## Desenvolvimento local
```powershell
npm.cmd install
npx.cmd wrangler d1 migrations apply afiliados-automatico-db --local
npx.cmd wrangler dev
```

## Importar produtos
Use `examples/produtos-exemplo.csv` como modelo. Substitua os exemplos pelos seus próprios links gerados nos painéis oficiais. Importe pelo endpoint autenticado:
```powershell
$env:ADMIN_TOKEN = "um-token-forte"
$headers = @{ Authorization = "Bearer $env:ADMIN_TOKEN" }
$body = @{
  title = "Nome do produto"
  merchant = "mercado_livre"
  category = "Eletrônicos"
  price = 199.90
  affiliate_url = "COLE_SEU_LINK_OFICIAL"
  image_url = ""
  commission_rate = $null
} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "https://SEU-WORKER.workers.dev/api/products" -Headers $headers -ContentType "application/json" -Body $body
```
O endpoint `/api/products` aceita um produto JSON por requisição. Não cole links de terceiros sem verificar os termos do programa.

## Segurança / secrets
Configure o token administrativo:
```powershell
npx.cmd wrangler secret put ADMIN_TOKEN
```
Integrações futuras devem usar secrets separados, por exemplo `META_PAGE_ACCESS_TOKEN`, `TIKTOK_ACCESS_TOKEN`, `META_APP_SECRET`. Não crie esses secrets até ter credenciais oficiais e permissões aprovadas. Nunca use cookies/CSRF/session tokens.

## Automação
O Cron está configurado para rodar diariamente às 12:00 UTC (09:00 no horário de Brasília, UTC-3). Nesta versão ele apenas registra e organiza a fila; não publica em redes. O código bloqueia publicação quando o canal não está marcado como pronto. Ative publicação somente após implementação e teste do adaptador oficial e consentimento da conta.

## Endpoints
- `GET /` painel
- `GET /api/health`
- `GET /api/products`
- `POST /api/products` (Bearer ADMIN_TOKEN)
- `GET /api/queue`
- `POST /api/queue` (Bearer ADMIN_TOKEN)

## GitHub Actions
Adicione os secrets `ADMIN_TOKEN`, `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` no repositório. O workflow valida `ADMIN_TOKEN`, faz o deploy do Worker e então instala o token como secret do Worker. Essa ordem também permite o primeiro deploy, quando o Worker ainda não existe. Até a instalação do secret, os endpoints administrativos permanecem não autorizados. O token Cloudflare deve ter permissão de editar Workers e acessar D1 conforme necessário.

## Observação
O sistema não garante vendas nem comissões. Valores, disponibilidade, regras e atribuição de comissão dependem dos programas de afiliados. Consulte sempre os termos oficiais e use links/canais autorizados.
