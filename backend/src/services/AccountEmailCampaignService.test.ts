import path from "node:path";
import { describe, expect, it } from "vitest";
import { ConfigRegistry } from "../config/ConfigRegistry.js";
import { EmailTemplateRenderer } from "../infrastructure/mail/EmailTemplateRenderer.js";
import { TranslationService } from "../shared/translations/TranslationService.js";
import {
  createInMemoryAuthDeps,
  createInMemoryMailService,
} from "../test-utils/inMemoryRepos.js";
import { AccountEmailCampaignService } from "./AccountEmailCampaignService.js";

describe("AccountEmailCampaignService", () => {
  const configDir = path.resolve(import.meta.dirname, "../../../config");

  async function setup() {
    const authDeps = createInMemoryAuthDeps();
    const { mailService, sentEmails } = createInMemoryMailService({
      configured: true,
    });
    const configProvider = new ConfigRegistry(configDir);
    const translator = new TranslationService(configDir, "pt-BR");
    const templateRenderer = new EmailTemplateRenderer(configProvider, translator);
    const role = await authDeps.roleRepo.findDefaultRole();
    const passwordHash = await authDeps.passwordHasher.hash("StrongPassword123!");

    const u1 = await authDeps.userRepo.createWithDefaults({
      username: "lucas",
      displayName: "Lucas",
      email: "lucas@vcguide.com.br",
      passwordHash,
      roleId: role!.id,
      plan: "administration",
      status: "active",
      ip: "127.0.0.1",
      proxy: null,
      version: "1.0.0",
      platform: "web_desktop",
      preferredLanguage: "pt-BR",
      fastLogin: true,
    });

    const u2 = await authDeps.userRepo.createWithDefaults({
      username: "jason",
      displayName: "Jason",
      email: "jason@vcguide.com.br",
      passwordHash,
      roleId: role!.id,
      plan: "free",
      status: "active",
      ip: "127.0.0.1",
      proxy: null,
      version: "1.0.0",
      platform: "web_desktop",
      preferredLanguage: "en-US",
      fastLogin: true,
    });

    const campaign = new AccountEmailCampaignService({
      userRepo: authDeps.userRepo,
      configProvider,
      mailService,
      templateRenderer,
    });

    return { authDeps, sentEmails, campaign, u1, u2 };
  }

  it("supports --dry-run, --only-username, and idempotent invite tracking", async () => {
    const { authDeps, sentEmails, campaign, u1 } = await setup();

    /* 1. Dry-run sees both active unverified users without sending emails */
    const drySummary = await campaign.run({
      mode: "invite",
      dryRun: true,
      throttleMs: 0,
    });
    expect(drySummary.matchedUsers).toBe(2);
    expect(drySummary.wouldSendCount).toBe(2);
    expect(sentEmails).toHaveLength(0);

    /* 2. Target only @lucas -> sends 1 bilingual email with verify_email=1 link & stamps nudge */
    const lucasRun = await campaign.run({
      mode: "invite",
      dryRun: false,
      onlyUsername: "lucas",
      throttleMs: 0,
    });
    expect(lucasRun.matchedUsers).toBe(1);
    expect(lucasRun.sentCount).toBe(1);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]?.to).toBe("lucas@vcguide.com.br");
    expect(sentEmails[0]?.html).toContain("?verify_email=1");

    const lucasFresh = await authDeps.userRepo.findById(u1.id);
    expect(lucasFresh?.verificationNudgeSentAt).toBeTypeOf("number");

    /* 3. Re-running full invite campaign skips @lucas (idempotent) and sends only @jason */
    const restRun = await campaign.run({
      mode: "invite",
      dryRun: false,
      throttleMs: 0,
    });
    expect(restRun.matchedUsers).toBe(2);
    expect(restRun.skippedCount).toBe(1);
    expect(restRun.sentCount).toBe(1);
    expect(sentEmails).toHaveLength(2);
    expect(sentEmails[1]?.to).toBe("jason@vcguide.com.br");
    expect(sentEmails[1]?.subject).toContain("Account registered successfully");
  });
});
