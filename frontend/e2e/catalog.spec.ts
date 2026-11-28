import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("GTA6 Maps — Outfits, Vehicles & Easter Eggs Catalog E2E", () => {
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

  test("renderiza /outfits com filtros, peças e rota de compras", async ({
    page,
  }) => {
    await page.goto("/outfits");
    await expect(
      page.getByRole("heading", { name: /Outfits/i })
    ).toBeVisible();
    await expect(page.getByText(/Vice Beach Sunset/i).first()).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Traçar rota de compras/i }).first()
    ).toBeVisible();

    const axeResults = await new AxeBuilder({ page })
      .disableRules(["color-contrast"])
      .analyze();
    expect(
      axeResults.violations.filter((v) => v.impact === "critical")
    ).toEqual([]);
  });

  test("renderiza /veiculos com badges WAiNK e Key Cloner", async ({
    page,
  }) => {
    await page.goto("/veiculos");
    await expect(
      page.getByRole("heading", { name: /Veículos & Garagem/i })
    ).toBeVisible();
    await page.getByRole("button", { name: /Compatível WAiNK/i }).click();
    await expect(page.getByText(/Cousin Carlo's Akane/i).first()).toBeVisible();
  });

  test("renderiza /easter-eggs e revela guia protegido por anti-spoiler", async ({
    page,
  }) => {
    await page.goto("/easter-eggs");
    await expect(
      page.getByRole("heading", { name: /Guias & Easter Eggs/i })
    ).toBeVisible();
    await expect(
      page.getByText(/Este guia contém spoilers/i).first()
    ).toBeVisible();
    await page
      .getByRole("button", { name: /Revelar Spoilers/i })
      .first()
      .click();
    await expect(
      page.getByText(/Aproximar-se da base da torre/i).first()
    ).toBeVisible();
  });

  test("exibe Catálogo da Loja dentro do drawer ao selecionar uma loja no mapa", async ({
    page,
  }) => {
    await page.goto("/?pin=gps-clothing-3");
    await expect(page.getByText(/Catálogo da Loja/i).first()).toBeVisible();
  });
});
