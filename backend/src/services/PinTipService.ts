import {
  ForbiddenError,
  NotFoundError,
  RateLimitError,
} from "../domain/errors/AppError.js";
import type {
  AuthenticatedUser,
  ICacheService,
  ICommunityRepository,
  IPinRepository,
  IPinTipService,
  PinTipRecord,
} from "../domain/interfaces/index.js";

function canManageTips(actor: AuthenticatedUser): boolean {
  const perms = actor.permissions;
  return (
    perms.includes("*") ||
    perms.includes("tips:manage") ||
    perms.includes("moderation:review")
  );
}

export class PinTipService implements IPinTipService {
  private readonly communityRepo: ICommunityRepository;
  private readonly pinRepo: IPinRepository;
  private readonly cache: ICacheService;

  constructor(
    communityRepo: ICommunityRepository,
    pinRepo: IPinRepository,
    cache: ICacheService
  ) {
    this.communityRepo = communityRepo;
    this.pinRepo = pinRepo;
    this.cache = cache;
  }

  public async listPinTips(pinSlug: string): Promise<PinTipRecord[]> {
    const pinId = await this.pinRepo.findPublishedIdBySlug(pinSlug);
    if (!pinId) {
      throw new NotFoundError("map.pin.not_found");
    }
    return this.communityRepo.listPinTips(pinId);
  }

  public async createPinTip(input: {
    pinSlug: string;
    content: string;
    actor: AuthenticatedUser;
  }): Promise<PinTipRecord> {
    const rate = await this.cache.checkRateLimit(
      "pin_tip_submit",
      String(input.actor.id),
      10,
      3600
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    const pinId = await this.pinRepo.findPublishedIdBySlug(input.pinSlug);
    if (!pinId) {
      throw new NotFoundError("map.pin.not_found");
    }

    return this.communityRepo.createPinTip({
      pinId,
      userId: input.actor.id,
      content: input.content.trim(),
      authorUsername: input.actor.username,
    });
  }

  public async updateTip(
    tipId: number,
    content: string,
    actor: AuthenticatedUser
  ): Promise<PinTipRecord> {
    const isModerator = canManageTips(actor);
    const updated = await this.communityRepo.updateTip(
      tipId,
      actor.id,
      content.trim(),
      isModerator
    );
    if (!updated) {
      throw new NotFoundError("community.tip.not_found");
    }
    return {
      ...updated,
      authorUsername: updated.authorUsername ?? actor.username,
    };
  }

  public async deleteTip(
    tipId: number,
    actor: AuthenticatedUser
  ): Promise<void> {
    const isModerator = canManageTips(actor);
    const deleted = await this.communityRepo.deleteTip(
      tipId,
      actor.id,
      isModerator
    );
    if (!deleted) {
      if (!isModerator) {
        throw new ForbiddenError("auth.error.forbidden");
      }
      throw new NotFoundError("community.tip.not_found");
    }
  }

  public async votePinTip(
    tipId: number,
    actorId: number
  ): Promise<{ tipId: number; votesCount: number }> {
    const rate = await this.cache.checkRateLimit(
      "pin_tip_vote",
      `${actorId}:${tipId}`,
      3,
      60
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    const updated = await this.communityRepo.incrementTipVotes(tipId, actorId);
    if (!updated) {
      throw new NotFoundError("community.tip.not_found");
    }
    return updated;
  }

  public async unvotePinTip(
    tipId: number,
    actorId: number
  ): Promise<{ tipId: number; votesCount: number }> {
    const updated = await this.communityRepo.removeTipVote(tipId, actorId);
    if (!updated) {
      throw new NotFoundError("community.tip.not_found");
    }
    return updated;
  }
}
