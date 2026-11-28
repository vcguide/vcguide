import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("GTA6 Maps — Smoke & E2E", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem("gta6maps-welcome-dismissed-v1", "1");
      window.localStorage.setItem(
        "gta6maps-consent-v1",
        JSON.stringify({
          essential: true,
          analytics: false,
          ads: false,
          termsAccepted: true,
          updatedAt: Date.now(),
        })
      );
    });
  });

  test("carrega o mapa principal, barra lateral, alterna idioma PT-BR/EN-US e abre busca rápida", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText("GTA6 Maps").first()).toBeVisible();
    await expect(page.getByText("Mapa de Exploração").first()).toBeVisible();

    /* Alterna idioma para EN-US via dropdown */
    await page.getByRole("button", { name: /Idioma/i }).click();
    await page.getByRole("option", { name: /English \(US\)/i }).click();
    await expect(page.getByText("Exploration Map").first()).toBeVisible();

    /* Volta para PT-BR */
    await page.getByRole("button", { name: /Language/i }).click();
    await page.getByRole("option", { name: /Português \(Brasil\)/i }).click();
    await expect(page.getByText("Mapa de Exploração").first()).toBeVisible();

    // Abre busca rápida (Ctrl+K) e fecha com ESC
    await page.keyboard.press("Control+k");
    await expect(
      page.getByPlaceholder(/Buscar locais, categorias ou regiões/i)
    ).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("seleciona pino pela URL, marca no checklist e abre modal de autenticação", async ({
    page,
  }) => {
    await page.goto("/?pin=gps-ammu-nation-1");
    const markBtn = page.getByRole("button", { name: /Marcar encontrado/i });
    await expect(markBtn).toBeVisible();
    await markBtn.click();
    await expect(
      page.getByRole("button", { name: /Encontrado/i }).first()
    ).toBeVisible();

    const loginBtn = page.getByRole("button", { name: /Entrar/i }).first();
    await loginBtn.click();
    await expect(
      page.getByRole("heading", { name: /Entrar/i })
    ).toBeVisible();
    await expect(page.getByText(/Manter conectado/i)).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("redireciona usuário não autorizado ao acessar /admin", async ({
    page,
  }) => {
    await page.goto("/admin");
    await page.waitForURL((url) => url.pathname === "/");
    expect(new URL(page.url()).pathname).toBe("/");
  });

  test("carrega página de códigos de trapaça apenas com PS5 e Xbox", async ({
    page,
  }) => {
    await page.goto("/codigos");
    await expect(
      page.getByRole("heading", { name: /Códigos de Trapaça/i })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /PlayStation 5/i })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Xbox Series X\|S/i })
    ).toBeVisible();

    const axeResults = await new AxeBuilder({ page })
      .disableRules(["color-contrast"])
      .analyze();
    const criticalViolations = axeResults.violations.filter(
      (v) => v.impact === "critical"
    );
    expect(criticalViolations).toEqual([]);
  });

  test("renderiza HUD mobile (390x844) sem erros críticos de acessibilidade", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByText("Mapa de Exploração").first()).toBeVisible();
    await page.getByRole("button", { name: /Abrir menu de navegação/i }).click();
    await expect(page.getByRole("link", { name: /Códigos/i })).toBeVisible();

    const axeResults = await new AxeBuilder({ page })
      .disableRules(["color-contrast"])
      .analyze();
    const criticalViolations = axeResults.violations.filter(
      (v) => v.impact === "critical"
    );
    expect(criticalViolations).toEqual([]);
  });

  test("expõe manifest PWA instalável", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.short_name).toBe("GTA6 Maps");
    expect(json.display).toBe("standalone");
  });
});
