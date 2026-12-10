import type {
  IConfigProvider,
  IEmailTemplateRenderer,
  IMailService,
  IUserRepository,
} from "../domain/interfaces/index.js";

export type CampaignMode = "invite" | "welcome" | "both";

export interface CampaignRunOptions {
  mode: CampaignMode;
  dryRun: boolean;
  onlyUsername?: string;
  force?: boolean;
  throttleMs?: number;
}

export interface CampaignUserResult {
  userId: number;
  username: string;
  action: "would_send" | "sent" | "skipped";
  kinds: Array<"invite" | "welcome">;
  reason?: string;
  error?: string;
}

export interface CampaignSummary {
  mode: CampaignMode;
  dryRun: boolean;
  matchedUsers: number;
  sentCount: number;
  wouldSendCount: number;
  skippedCount: number;
  failedCount: number;
  results: CampaignUserResult[];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Idempotent campaign service for notifying existing active users about
 * email verification and dispatching deferred welcome emails.
 */
export class AccountEmailCampaignService {
  private readonly userRepo: IUserRepository;
  private readonly configProvider: IConfigProvider;
  private readonly mailService: IMailService;
  private readonly templateRenderer: IEmailTemplateRenderer;

  constructor(deps: {
    userRepo: IUserRepository;
    configProvider: IConfigProvider;
    mailService: IMailService;
    templateRenderer: IEmailTemplateRenderer;
  }) {
    this.userRepo = deps.userRepo;
    this.configProvider = deps.configProvider;
    this.mailService = deps.mailService;
    this.templateRenderer = deps.templateRenderer;
  }

  public async run(options: CampaignRunOptions): Promise<CampaignSummary> {
    if (!options.dryRun && !this.mailService.isConfigured()) {
      throw new Error(
        "Mail service is not configured. Refusing non-dry-run campaign."
      );
    }

    const appConfig = this.configProvider.getAppConfig();
    const canonicalUrl = appConfig.operationalUrls.canonicalUrl.replace(/\/+$/, "");
    const verifyUrl = `${canonicalUrl}/?verify_email=1`;
    const throttleMs = Math.max(0, options.throttleMs ?? 1500);

    const candidates = await this.userRepo.listActiveUsersForEmailCampaign({
      onlyUsername: options.onlyUsername,
      onlyUnverified: false,
    });

    const results: CampaignUserResult[] = [];
    let sentCount = 0;
    let wouldSendCount = 0;
    let skippedCount = 0;
    let failedCount = 0;
    let sentAtLeastOnce = false;

    for (const user of candidates) {
      const kindsToSend: Array<"invite" | "welcome"> = [];

      const wantsInvite = options.mode === "invite" || options.mode === "both";
      const wantsWelcome = options.mode === "welcome" || options.mode === "both";

      if (wantsInvite) {
        const alreadyVerified = user.emailVerifiedAt != null;
        const alreadyNudged = user.verificationNudgeSentAt != null;
        if (options.force || (!alreadyVerified && !alreadyNudged)) {
          kindsToSend.push("invite");
        }
      }

      if (wantsWelcome) {
        const alreadyWelcomed = user.welcomeEmailSentAt != null;
        if (options.force || !alreadyWelcomed) {
          kindsToSend.push("welcome");
        }
      }

      if (kindsToSend.length === 0) {
        skippedCount += 1;
        results.push({
          userId: user.id,
          username: user.username,
          action: "skipped",
          kinds: [],
          reason:
            user.emailVerifiedAt != null
              ? "already_verified"
              : "already_notified",
        });
        continue;
      }

      if (options.dryRun) {
        wouldSendCount += 1;
        results.push({
          userId: user.id,
          username: user.username,
          action: "would_send",
          kinds: kindsToSend,
        });
        continue;
      }

      try {
        for (const kind of kindsToSend) {
          if (sentAtLeastOnce && throttleMs > 0) {
            await sleep(throttleMs);
          }

          const rendered =
            kind === "invite"
              ? this.templateRenderer.renderExistingAccountVerificationInvite({
                  lang: user.preferredLanguage,
                  username: user.username,
                  displayName: user.displayName,
                  verifyUrl,
                })
              : this.templateRenderer.renderWelcome({
                  lang: user.preferredLanguage,
                  username: user.username,
                  displayName: user.displayName,
                });

          const sendResult = await this.mailService.send({
            to: user.email,
            subject: rendered.subject,
            text: rendered.text,
            html: rendered.html,
            audit: {
              category: kind === "invite" ? "verification_invite" : "welcome",
              userId: user.id,
              language: user.preferredLanguage,
            },
          });

          if (!sendResult.delivered) {
            throw new Error(`Mail delivery failed (${sendResult.provider})`);
          }

          sentAtLeastOnce = true;
          const now = Date.now();
          if (kind === "invite") {
            await this.userRepo.markVerificationNudgeSent(user.id, now);
          } else {
            await this.userRepo.markWelcomeEmailSent(user.id, now);
          }
        }

        sentCount += 1;
        results.push({
          userId: user.id,
          username: user.username,
          action: "sent",
          kinds: kindsToSend,
        });
      } catch (err) {
        failedCount += 1;
        results.push({
          userId: user.id,
          username: user.username,
          action: "skipped",
          kinds: kindsToSend,
          error: err instanceof Error ? err.message : "Unknown delivery error",
        });
      }
    }

    return {
      mode: options.mode,
      dryRun: options.dryRun,
      matchedUsers: candidates.length,
      sentCount,
      wouldSendCount,
      skippedCount,
      failedCount,
      results,
    };
  }
}
