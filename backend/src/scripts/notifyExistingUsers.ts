import { ConfigRegistry } from "../config/ConfigRegistry.js";
import { EnvConfig } from "../config/EnvConfig.js";
import { PostgresDatabase } from "../infrastructure/database/PostgresDatabase.js";
import { AuditedMailService } from "../infrastructure/mail/AuditedMailService.js";
import { EmailTemplateRenderer } from "../infrastructure/mail/EmailTemplateRenderer.js";
import { MailServiceFactory } from "../infrastructure/mail/MailServiceFactory.js";
import { MailObservabilityRepository } from "../repositories/MailObservabilityRepository.js";
import { UserRepository } from "../repositories/UserRepository.js";
import {
  AccountEmailCampaignService,
  type CampaignMode,
} from "../services/AccountEmailCampaignService.js";
import { TranslationService } from "../shared/translations/TranslationService.js";

function parseArgs(argv: string[]): {
  mode: CampaignMode;
  dryRun: boolean;
  onlyUsername?: string;
  force: boolean;
  throttleMs: number;
} {
  let mode: CampaignMode = "invite";
  let dryRun = false;
  let onlyUsername: string | undefined;
  let force = false;
  let throttleMs = 1500;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--force") {
      force = true;
    } else if (arg.startsWith("--only-username=")) {
      onlyUsername = arg.slice("--only-username=".length).trim();
    } else if (arg === "--only-username" && argv[i + 1]) {
      onlyUsername = argv[++i]!.trim();
    } else if (arg.startsWith("--mode=")) {
      const value = arg.slice("--mode=".length).trim();
      if (value === "invite" || value === "welcome" || value === "both") {
        mode = value;
      } else {
        throw new Error(`Invalid --mode value: ${value}`);
      }
    } else if (arg === "--mode" && argv[i + 1]) {
      const value = argv[++i]!.trim();
      if (value === "invite" || value === "welcome" || value === "both") {
        mode = value;
      } else {
        throw new Error(`Invalid --mode value: ${value}`);
      }
    } else if (arg.startsWith("--throttle-ms=")) {
      const parsed = Number(arg.slice("--throttle-ms=".length));
      if (Number.isFinite(parsed) && parsed >= 0) {
        throttleMs = parsed;
      }
    }
  }

  return {
    mode,
    dryRun,
    onlyUsername: onlyUsername || undefined,
    force,
    throttleMs,
  };
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  const env = new EnvConfig();
  const configProvider = new ConfigRegistry(env.values.CONFIG_DIR);
  const appConfig = configProvider.getAppConfig();
  const translator = new TranslationService(
    configProvider.getConfigDir(),
    appConfig.locale
  );
  const database = new PostgresDatabase(env.values.DATABASE_URL);
  const mailObservabilityRepo = new MailObservabilityRepository(database);
  const mailService = new AuditedMailService({
    inner: MailServiceFactory.create(env),
    repo: mailObservabilityRepo,
    defaultFrom: env.values.MAIL_FROM,
  });
  const templateRenderer = new EmailTemplateRenderer(configProvider, translator);
  const userRepo = new UserRepository(database);

  try {
    const campaign = new AccountEmailCampaignService({
      userRepo,
      configProvider,
      mailService,
      templateRenderer,
    });

    const summary = await campaign.run({
      mode: opts.mode,
      dryRun: opts.dryRun,
      onlyUsername: opts.onlyUsername,
      force: opts.force,
      throttleMs: opts.throttleMs,
    });

    console.info(JSON.stringify(summary, null, 2));
    if (summary.failedCount > 0) {
      process.exitCode = 1;
    }
  } finally {
    await mailService.close?.().catch(() => undefined);
    await database.close().catch(() => undefined);
  }
}

main().catch((err) => {
  console.error(
    "Account email campaign failed:",
    err instanceof Error ? err.message : String(err)
  );
  process.exit(1);
});
