import { expect, test } from "@playwright/test";

test.describe("GTA6 Maps — Smoke E2E", () => {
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

  test("carrega o mapa principal, barra lateral e abre busca rápida", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText("GTA6 Maps").first()).toBeVisible();
    await expect(page.getByText("Mapa de Exploração").first()).toBeVisible();

    // Abre busca rápida (Ctrl+K) e fecha com ESC
    await page.keyboard.press("Control+k");
    await expect(
      page.getByPlaceholder(/Buscar locais, categorias ou regiões/i)
    ).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("abre o modal de autenticação e valida campos de login", async ({
    page,
  }) => {
    await page.goto("/");
    const loginBtn = page.getByRole("button", { name: /Entrar/i }).first();
    await loginBtn.click();
    await expect(
      page.getByRole("heading", { name: /Entrar/i })
    ).toBeVisible();
    await expect(page.getByText(/Manter conectado/i)).toBeVisible();
    await page.keyboard.press("Escape");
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
  });

  test("expõe manifest PWA instalável", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.short_name).toBe("GTA6 Maps");
    expect(json.display).toBe("standalone");
  });
});
