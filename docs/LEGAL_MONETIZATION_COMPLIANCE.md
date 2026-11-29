# Auditoria Jurídica, Propriedade Intelectual, LGPD & Monetização — VC Guide (VCG)

Documento consolidado de conformidade legal do **VC Guide (`vcguide.com.br`)** visando operação segura em produção no Brasil (LGPD / Marco Civil / LDA / CDC / CONAR) e no mercado internacional (DMCA / Google AdSense / Google Consent Mode v2 / Take-Two IP Guidelines).

> **Aviso:** Este documento registra os controles técnicos e textos jurídicos implementados na plataforma para fins de governança de engenharia e prontidão de monetização. Não substitui aconselhamento jurídico formal de advogado habilitado antes de campanhas comerciais de grande porte.

---

## Matriz de Conformidade Legal & Monetização

| Pilar Jurídico | Norma / Diretriz | Estado | Evidência Técnica no Repositório |
| :--- | :--- | :---: | :--- |
| **1. Domínio, Marca & Trademarks** | LPI (Lei 9.279/96), Lanham Act, Política UDRP e Take-Two IP / Fan-Site Policy | **Conforme** | Substituição integral da marca/domínio `GTA6 Maps` por **VC Guide (`VCG` / `vcguide.com.br`)** — marca descritiva sem inclusão de `GTA` ou `Grand Theft Auto` no nome de domínio ou logomarca principal. Disclaimers explícitos de não afiliação à Rockstar Games / Take-Two em `/termos`, `/creditos` e `GtaFooter`. |
| **2. Identidade Visual Original** | Direitos Autorais (LDA Lei 9.610/98) & Marca Figurativa | **Conforme** | Identidade visual **Vice Neon Deco** autoral (`frontend/public/assets/brand/*` e `brand-kit/*`) com bússola geométrica neon original, sem contorno ou vetor protegido de radar proprietário; 101 ícones SVG próprios + Lucide Icons (ISC). |
| **3. Licenciamento Cartográfico** | Creative Commons Attribution 4.0 (`CC BY 4.0`) & GeoLite2 (`CC BY-SA 4.0`) | **Conforme** | Créditos completos e descrição de modificações em `/creditos` e rodapé (`gtadb.org and all contributors`), além de atribuição comercialmente compatível do GeoJS / MaxMind GeoLite2. |
| **4. Privacidade & Dados Pessoais** | LGPD (Lei 13.709/2018 — Arts. 7, 8, 14, 18, 19, 33, 41) & Res. CD/ANPD 18/2024 | **Conforme** | Navegação anônima 100% funcional; maioridade (18+) declarada no cadastro; senha `bcrypt` (custo 12); Encarregado/DPO (`privacidade@vcguide.com.br`) com SLA de 15 dias em `/privacidade`; **Exportação JSON completa (Art. 18)** em `/v1/me/export` incluindo `createdOutfits`, `savedOutfitIds`, `outfitVotes`, `garageVehicleIds`, `easterEggProgress`, **`submittedStoreItems`**, **`submittedVehicles`** e **`submittedEasterEggGuides`**; exclusão definitiva de conta + caches Redis/PG em `/v1/me`. |
| **5. Consentimento Granular & AdSense** | LGPD Art. 8 § 4, GDPR e Google Consent Mode v2 (CMP) | **Conforme** | Banner `CookieConsentBanner` sem agrupamento com Termos de Uso; botões em pé de igualdade (*Apenas essenciais*, *Personalizar*, *Aceitar tudo*); estado inicial `default: denied` para `ad_storage`, `ad_user_data`, `ad_personalization` e `analytics_storage` em `layout.tsx`, atualizado dinamicamente por `applyGoogleConsentMode` e salvo sem bloqueio do uso anônimo do mapa. |
| **6. UGC & Remoção de Conteúdo** | Marco Civil (Lei 12.965/2014 Art. 19), LDA e DMCA (17 U.S.C. § 512) | **Conforme** | Canal formal em `/dmca` (`dmca@vcguide.com.br`), SLA de 48h úteis, procedimento de contranotificação, embeds oficiais de vídeo (YouTube) e encerramento de reincidentes (§ 512(i)). Fila de moderação `/admin` para envios de jogadores (Outfits, Peças, Veículos, Easter Eggs, Fotos, Vídeos, Marcadores) + bloqueio a vazamentos (leaks) nas `/diretrizes`. |
| **7. Publicidade & Monetização** | Google AdSense Program Policies, CDC Art. 36 e Código CONAR | **Conforme (Pronto para Ativar)** | Páginas editoriais ricas (`/`, `/outfits`, `/veiculos`, `/easter-eggs`, `/codigos`, `/locais/[slug]`, `/categorias/[slug]`, `/sobre`, páginas legais completas), `frontend/public/ads.txt` pré-configurado, loader condicional de AdSense + Consent Mode v2 em `config/app.config.json` (`monetization`), e transparência em `/termos` e `/cookies` declarando que anúncios/planos financiam apenas a infraestrutura web e trabalho editorial independente (jamais ativos de jogos da Rockstar). |

---

## Checklist para Virada de Domínio (`vcguide.com.br`) & Ativação do Google AdSense

1. **DNS & SSL na VPS:**
   - Apontar registros `A` de `vcguide.com.br`, `www.vcguide.com.br` e `grafana.vcguide.com.br` para o IP da VPS.
   - Copiar `infra/nginx/host-vcguide.conf` e `infra/nginx/host-grafana.vcguide.conf` para `/etc/nginx/sites-available/`, habilitar em `sites-enabled/` e rodar `certbot --nginx -d vcguide.com.br -d www.vcguide.com.br -d grafana.vcguide.com.br`.
   - Atualizar variáveis `.env` / GitHub Secrets (`NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_URL`, `CORS_ORIGIN`, `NEXT_PUBLIC_GRAFANA_URL`) para `https://vcguide.com.br` e `https://grafana.vcguide.com.br`.
2. **E-mails Oficiais (`@vcguide.com.br`):**
   - Configurar caixas/encaminhamento para `contato@vcguide.com.br`, `comercial@vcguide.com.br`, `privacidade@vcguide.com.br` e `dmca@vcguide.com.br`.
3. **Ativação do Google AdSense (quando o domínio estiver ativo):**
   - Inserir o seu Publisher ID real em [`frontend/public/ads.txt`](../frontend/public/ads.txt) (`google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`).
   - Em [`config/app.config.json`](../config/app.config.json), alterar `"monetization.adsenseEnabled": true`, `"monetization.adsenseClientId": "ca-pub-XXXXXXXXXXXXXXXX"` e `"monetization.adsTxtConfigured": true`.
   - Submeter o site no painel do Google AdSense após garantir densidade inicial de guias/locais aprovados e verificar no navegador que `dataLayer` emite `consent default denied` antes do consentimento e `consent update granted` apenas após autorização do visitante.
