export interface DefaultAutomatedEmailTemplateSeed {
  slug: string;
  name: string;
  description: string;
  subject: string;
  htmlBody: string;
  scheduleCron: string | null;
}

export const WEEKEND_CALL_SLUG = "weekend_call";

export const WEEKEND_CALL_DEFAULT_HTML = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="dark" />
  <title>O final de semana pede GTA 6!</title>
</head>
<body style="margin:0;padding:0;background-color:#0d0a1a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f4f2ff;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">E aí, {user}! Seu progresso em Leonida está em {progress} ({pins_found} de {pins_total} pinos). Bora avançar neste fim de semana!</div>
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#0d0a1a;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:580px;background-color:#191430;border:1px solid #352b63;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#2a1f52 0%,#18122b 100%);background-color:#261c4b;padding:24px 26px;border-bottom:1px solid #3e3170;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td>
                    <span style="display:inline-block;background-color:#141026;border:1px solid #a78bfa;color:#c4b5fd;font-size:11px;font-weight:800;letter-spacing:1.2px;padding:4px 9px;border-radius:5px;text-transform:uppercase;">
                      VC GUIDE &bull; LEONIDA
                    </span>
                  </td>
                  <td align="right">
                    <span style="display:inline-block;background-color:rgba(139,114,255,0.22);border:1px solid #8b72ff;color:#e9e4ff;font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;text-transform:uppercase;letter-spacing:0.6px;">
                      CHAMADA DO FINAL DE SEMANA
                    </span>
                  </td>
                </tr>
              </table>
              <h1 style="margin:16px 0 6px 0;font-size:24px;line-height:1.25;font-weight:800;color:#ffffff;">
                O final de semana pede GTA 6!
              </h1>
              <p style="margin:0;font-size:14px;line-height:1.5;color:#c7bfe8;">
                Seu resumo de exploração interativa no mapa de Leonida.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 26px 24px 26px;">
              <p style="margin:0 0 14px 0;font-size:17px;line-height:1.55;font-weight:700;color:#c4b5fd;">
                E aí, {user}! Bora progredir no mapa de exploração de Leonida?
              </p>
              <p style="margin:0 0 22px 0;font-size:15px;line-height:1.65;color:#e2dff5;">
                O fim de semana chegou &mdash; momento perfeito para continuar desbloqueando bairros, segredos, veículos e pontos de interesse no VC Guide com sua conta conectada na nuvem.
              </p>

              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 22px 0;background-color:#120e24;border:1px solid #352b63;border-radius:12px;">
                <tr>
                  <td style="padding:18px 20px;border-bottom:1px solid #28204a;">
                    <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                      <tr>
                        <td style="font-size:11px;font-weight:800;letter-spacing:1.3px;text-transform:uppercase;color:#a78bfa;">
                          PROGRESSO ATUAL
                        </td>
                        <td align="right" style="font-size:22px;font-weight:800;color:#ffffff;">
                          {progress}
                        </td>
                      </tr>
                    </table>
                    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-top:10px;background-color:#261f47;border-radius:999px;overflow:hidden;">
                      <tr>
                        <td style="padding:0;">
                          <div style="height:8px;width:{progress_percent}%;background:linear-gradient(90deg,#7c3aed 0%,#a78bfa 100%);background-color:#8b5cf6;border-radius:999px;"></div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:18px 20px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                      <tr>
                        <td style="font-size:11px;font-weight:800;letter-spacing:1.3px;text-transform:uppercase;color:#a78bfa;">
                          PINS ENCONTRADOS
                        </td>
                        <td align="right" style="font-size:22px;font-weight:800;color:#34d399;">
                          {pins_found} <span style="font-size:14px;font-weight:600;color:#9b90c7;">/ {pins_total}</span>
                        </td>
                      </tr>
                    </table>
                    <div style="margin-top:6px;font-size:12px;line-height:1.5;color:#9b90c7;">
                      Faltam <strong style="color:#e9e4ff;">{pins_remaining}</strong> pinos publicados para completar 100% do mapa.
                    </div>
                  </td>
                </tr>
              </table>

              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:24px 0 12px 0;">
                <tr>
                  <td align="center">
                    <a href="{site_url}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:linear-gradient(135deg,#7c3aed 0%,#4f46e5 100%);background-color:#6d28d9;color:#ffffff;font-size:14px;font-weight:800;letter-spacing:0.8px;text-transform:uppercase;text-decoration:none;padding:14px 28px;border-radius:10px;border:1px solid #9f8bff;">
                      Explorar Mapa de Leonida
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:18px 0 0 0;font-size:12px;line-height:1.55;color:#9b90c7;text-align:center;">
                Dica: faça login com <strong>@{username}</strong> para sincronizar cada pino encontrado em tempo real entre desktop e celular.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#130e24;padding:16px 26px;border-top:1px solid #2d2452;">
              <p style="margin:0 0 6px 0;font-size:11px;line-height:1.5;color:#9b90c7;">
                Enviado automaticamente pelo VC Guide &bull; Chamada do Final de Semana.
              </p>
              <p style="margin:0;font-size:11px;line-height:1.5;color:#9b90c7;">
                Dúvidas? <a href="mailto:contato@vcguide.com.br" style="color:#c4b5fd;text-decoration:none;">contato@vcguide.com.br</a> &bull; <a href="{site_url}" style="color:#c4b5fd;text-decoration:none;">{site_url}</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

export const DEFAULT_AUTOMATED_EMAIL_TEMPLATES: DefaultAutomatedEmailTemplateSeed[] =
  [
    {
      slug: WEEKEND_CALL_SLUG,
      name: "CHAMADA DO FINAL DE SEMANA",
      description:
        "Convite de fim de semana personalizado com o progresso atual (%) e a contagem de pinos encontrados de cada jogador em Leonida.",
      subject: "O final de semana pede GTA 6!",
      htmlBody: WEEKEND_CALL_DEFAULT_HTML,
      scheduleCron: "0 18 * * 5",
    },
  ];
