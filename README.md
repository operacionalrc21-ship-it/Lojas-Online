# Afiliados AutomÃ¡ticos Brasil

Starter kit independente para organizar produtos e links de afiliado do Mercado Livre e Shopee, preparar conteÃºdo e controlar uma fila de publicaÃ§Ãµes.

## Estado inicial
- Cloudflare Worker + D1 + Cron.
- Painel web simples em portuguÃªs.
- Cadastro/importaÃ§Ã£o de produtos por CSV ou JSON (dados e links obtidos nos portais oficiais).
- Fila de conteÃºdo em estado `draft`/`queued`.
- Nenhuma publicaÃ§Ã£o externa Ã© executada atÃ© configurar e validar cada integraÃ§Ã£o oficial.
- NÃ£o usa scraping, cookies, tokens de sessÃ£o ou automaÃ§Ã£o de navegador nas plataformas.

## Redes configuradas
- Instagram: conta pessoal informada. A API de publicaÃ§Ã£o nÃ£o Ã© habilitada para conta pessoal; mudar para conta profissional e concluir a configuraÃ§Ã£o Meta antes de ativar.
- Facebook: perfil pessoal informado. PublicaÃ§Ã£o por API deverÃ¡ ser feita em uma PÃ¡gina administrada pelo usuÃ¡rio.
- TikTok: conta existente. Direct Post exige app registrada, autorizaÃ§Ã£o `video.publish` e auditoria/aprovaÃ§Ã£o para visibilidade pÃºblica. AtÃ© lÃ¡, manter conteÃºdo como rascunho.

## Requisitos
- Node.js LTS, npm, Wrangler 4.
- Conta Cloudflare com Workers e D1.
- RepositÃ³rio GitHub `afiliados-automatico` (crie-o na conta desejada).
- Tokens nunca devem ser enviados no chat nem gravados neste repositÃ³rio.

## InstalaÃ§Ã£o (PowerShell)
```powershell
# Entre na pasta extraÃ­da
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
Use `examples/produtos-exemplo.csv` como modelo. Substitua os exemplos pelos seus prÃ³prios links gerados nos painÃ©is oficiais. Importe pelo endpoint autenticado:
```powershell
$env:ADMIN_TOKEN = "um-token-forte"
$headers = @{ Authorization = "Bearer $env:ADMIN_TOKEN" }
$body = @{
  title = "Nome do produto"
  merchant = "mercado_livre"
  category = "EletrÃ´nicos"
  price = 199.90
  affiliate_url = "COLE_SEU_LINK_OFICIAL"
  image_url = ""
  commission_rate = $null
} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "https://SEU-WORKER.workers.dev/api/products" -Headers $headers -ContentType "application/json" -Body $body
```
O endpoint `/api/products` aceita um produto JSON por requisiÃ§Ã£o. NÃ£o cole links de terceiros sem verificar os termos do programa.

## SeguranÃ§a / secrets
Configure o token administrativo:
```powershell
npx.cmd wrangler secret put ADMIN_TOKEN
```
IntegraÃ§Ãµes futuras devem usar secrets separados, por exemplo `META_PAGE_ACCESS_TOKEN`, `TIKTOK_ACCESS_TOKEN`, `META_APP_SECRET`. NÃ£o crie esses secrets atÃ© ter credenciais oficiais e permissÃµes aprovadas. Nunca use cookies/CSRF/session tokens.

## AutomaÃ§Ã£o
O Cron estÃ¡ configurado para rodar diariamente Ã s 12:00 UTC (09:00 em BrasÃ­lia, quando UTCâˆ’3). Nesta versÃ£o ele apenas registra e organiza a fila; nÃ£o publica em redes. O cÃ³digo bloqueia publicaÃ§Ã£o quando o canal nÃ£o estÃ¡ marcado como pronto. Ative publicaÃ§Ã£o somente apÃ³s implementaÃ§Ã£o e teste do adaptador oficial e consentimento da conta.

## Endpoints
- `GET /` painel
- `GET /api/health`
- `GET /api/products`
- `POST /api/products` (Bearer ADMIN_TOKEN)
- `GET /api/queue`
- `POST /api/queue` (Bearer ADMIN_TOKEN)

## GitHub Actions
Adicione os secrets `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` no repositÃ³rio. O workflow faz deploy em push na `main`. O token Cloudflare deve ter permissÃ£o de editar Workers e acessar D1 conforme necessÃ¡rio.

## ObservaÃ§Ã£o
O sistema nÃ£o garante vendas nem comissÃµes. Valores, disponibilidade, regras e atribuiÃ§Ã£o de comissÃ£o dependem dos programas de afiliados. Consulte sempre os termos oficiais e use links/canais autorizados.

