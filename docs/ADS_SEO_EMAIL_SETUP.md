# Guia Operacional — E-mails `@vcguide.com.br`, Buscadores & Google AdSense

Este guia reúne o passo a passo exato de painel/DNS que precisa ser feito fora do código para ativar:
1. As 4 caixas oficiais no **Zoho Mail** + envio transacional via **Resend**;
2. O registro do **vcguide.com.br** nos buscadores (Google, Bing/DuckDuckGo/Yahoo/ChatGPT e Yandex);
3. O **Google AdSense** + banners próprios/afiliados já integrados ao site.

---

## 1. E-mails `@vcguide.com.br` no ar (Zoho Mail + Resend + Cloudflare DNS)

O domínio `vcguide.com.br` já tem 4 canais configurados no projeto e no formulário `/sobre#contato`:
- `contato@vcguide.com.br` (Suporte Geral)
- `comercial@vcguide.com.br` (Comercial & Anúncios)
- `privacidade@vcguide.com.br` (LGPD / DPO)
- `dmca@vcguide.com.br` (Direitos Autorais)

### Passo 1A — Criar o domínio no Zoho Mail (Grátis até 5 usuários)
1. Crie uma conta em **Zoho Mail** (`https://www.zoho.com/mail/` -> plano *Forever Free Plan* -> *Sign Up with existing domain*).
2. Informe o domínio `vcguide.com.br` e crie o usuário principal `contato@vcguide.com.br`.
3. O Zoho vai gerar um registro **TXT de verificação** (`zoho-verification=zb...`).
4. No painel da **Cloudflare** -> **DNS** -> **Records**, adicione os registros abaixo (sempre com **Proxy status = DNS only / nuvem cinza**):

| Tipo | Nome (`@` ou subdomínio) | Conteúdo | Prioridade |
| :--- | :--- | :--- | :---: |
| `TXT` | `@` | Valor de verificação gerado pelo Zoho (`zoho-verification=...`) | — |
| `MX` | `@` | `mx.zoho.com` | `10` |
| `MX` | `@` | `mx2.zoho.com` | `20` |
| `MX` | `@` | `mx3.zoho.com` | `50` |
| `TXT` | `zmail._domainkey` (ou nome pedido no Zoho) | Chave **DKIM** fornecida pelo Zoho | — |
| `TXT` | `_dmarc` | `v=DMARC1; p=quarantine; rua=mailto:contato@vcguide.com.br` | — |

5. Após verificar no Zoho Mail, crie as outras 3 caixas ou aliases (`comercial@`, `privacidade@`, `dmca@`) dentro de *Zoho Admin Console -> Users / Mail Accounts*.

### Passo 1B — Ativar o envio do site via Resend (`POST /v1/public/contact`)
1. Crie uma conta gratuita em `https://resend.com` -> **Domains** -> **Add Domain** (`vcguide.com.br`, região `sa-east-1` São Paulo).
2. O Resend exibirá **um subdomínio `send`** (importante para não conflitar com os registros MX do Zoho!):
   - `MX` em `send` -> `feedback-smtp.sa-east-1.amazonses.com` (Prioridade `10`)
   - `TXT` em `send` -> `v=spf1 include:amazonses.com ~all`
   - `TXT` em `resend._domainkey` -> Chave DKIM gerada pelo Resend
3. **SPF único no domínio raiz (`@`)**: no DNS raiz só pode existir **1 registro SPF**. Use este valor unificado cobrindo Zoho e Resend:
   - Tipo `TXT`, Nome `@`, Conteúdo:
     `v=spf1 include:zoho.com ~all`
4. No Resend -> **API Keys** -> gere uma chave com permissão *Sending access* para `vcguide.com.br`.
5. Adicione no `.env` da VPS:
   ```env
   RESEND_API_KEY=re_sua_chave_aqui
   MAIL_FROM=VC Guide <contato@vcguide.com.br>
   MAIL_CONTACT_TO=contato@vcguide.com.br
   MAIL_COMMERCIAL_TO=comercial@vcguide.com.br
   MAIL_PRIVACY_TO=privacidade@vcguide.com.br
   MAIL_DMCA_TO=dmca@vcguide.com.br
   ```

---

## 2. Registro nos Buscadores & Navegadores

O código já entrega:
- **`/sitemap.xml`** com todas as páginas, rotas SEO e pinos;
- **`/robots.txt`** liberando `Googlebot`, `Bingbot`, `DuckDuckBot`, `Applebot`, `Yandex`, `GPTBot`, `ClaudeBot` e `PerplexityBot`;
- **`/opensearch.xml`** registrado em `<head>` para Chrome, Edge e Firefox adicionarem o VC Guide como buscador direto pela barra de endereços;
- **`/api/indexnow/key.txt`** e script `backend/scripts/submit-indexnow.mjs`.

### Passo 2A — Google Search Console (Chrome / Google / Android)
1. Acesse `https://search.google.com/search-console` -> **Adicionar propriedade** -> **Prefixo do URL**: `https://vcguide.com.br`.
2. Em **Tag HTML**, copie apenas o código dentro de `content="..."`.
3. Coloque no `.env` da VPS:
   ```env
   NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=SEU_CODIGO_GOOGLE
   ```
4. Reconstrua o container `frontend` na VPS para injetar a meta tag no HTML, clique em **Verificar** no Google Search Console e envie o sitemap **`sitemap.xml`**.

### Passo 2B — Bing Webmaster Tools (Bing, DuckDuckGo, Yahoo, Ecosia, Edge & ChatGPT Search)
1. Acesse `https://www.bing.com/webmasters` (pode importar direto do Google Search Console!) ou usar a **Meta Tag HTML** (`msvalidate.01`).
2. Coloque no `.env`:
   ```env
   NEXT_PUBLIC_BING_SITE_VERIFICATION=SEU_CODIGO_BING
   ```
3. Envie `https://vcguide.com.br/sitemap.xml` no painel do Bing.

### Passo 2C — Yandex Webmaster (opcional) & IndexNow
1. Se quiser cadastrar também no Yandex (`https://webmaster.yandex.com`), preencha:
   ```env
   NEXT_PUBLIC_YANDEX_SITE_VERIFICATION=SEU_CODIGO_YANDEX
   ```
2. Gere uma chave aleatória (32 chars hex, ex: `openssl rand -hex 16`) para o IndexNow, coloque no `.env`:
   ```env
   INDEXNOW_KEY=sua_chave_hex_32_chars
   ```
3. Após subir a aplicação com `INDEXNOW_KEY`, notifique todos os buscadores compatíveis instantaneamente com:
   ```bash
   node backend/scripts/submit-indexnow.mjs
   ```

---

## 3. Google AdSense & Outros Métodos de Anúncios

O projeto agora usa um sistema híbrido em [AdSlot.tsx](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/frontend/src/components/monetization/AdSlot.tsx) respeitando **Google Consent Mode v2** e **LGPD**:
- Se o usuário aceitou cookies de anúncios e o **Google AdSense** estiver configurado com Client ID + Slot ID válidos, o bloco exibe o anúncio oficial do **AdSense**.
- Caso o AdSense ainda esteja em aprovação, sem consentimento personalizado ou com o slot vazio, o bloco exibe automaticamente seus **banners próprios / afiliados** (`Amazon`, `Nuuvem` e `Anuncie no VC Guide`).

### Como ativar o Google AdSense quando sua conta for aprovada:
1. Cadastre `https://vcguide.com.br` em `https://www.google.com/adsense/`.
2. Copie seu **Publisher ID** (`ca-pub-XXXXXXXXXXXXXXXX`) e atualize:
   - Em [frontend/public/ads.txt](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/frontend/public/ads.txt), descomente e substitua o ID:
     ```txt
     google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0
     ```
   - No `.env` da VPS:
     ```env
     NEXT_PUBLIC_ADSENSE_CLIENT_ID=ca-pub-XXXXXXXXXXXXXXXX
     ```
3. Crie 3 blocos de anúncio display responsivos no AdSense e preencha os `adsenseSlotId` em [config/app.config.json](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/config/app.config.json) dentro de `monetization.slots`:
   - `catalog_bottom` (rodapé de `/outfits`, `/veiculos`, `/easter-eggs`, `/codigos`)
   - `progress_bottom` (rodapé de `/progresso/*`)
   - `pin_drawer_bottom` (base da gaveta lateral do pino no mapa)
4. Também em [config/app.config.json](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/config/app.config.json), troque os links em `monetization.affiliates` pelos seus links de afiliado **Amazon Associados** (`?tag=seucodigo-20`) e **Nuuvem / PlayStation / Xbox**, ou adicione novos patrocinadores diretos sem mexer em código!
