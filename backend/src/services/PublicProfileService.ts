import { NotFoundError } from "../domain/errors/AppError.js";
import type {
  ICommunityRepository,
  IPublicProfileService,
  PublicUserProfileRecord,
} from "../domain/interfaces/index.js";

export class PublicProfileService implements IPublicProfileService {
  private readonly communityRepo: ICommunityRepository;

  constructor(communityRepo: ICommunityRepository) {
    this.communityRepo = communityRepo;
  }

  public async getPublicUserProfile(
    username: string
  ): Promise<PublicUserProfileRecord> {
    const profile = await this.communityRepo.getPublicUserProfile(username);
    if (!profile) {
      throw new NotFoundError("user.error.not_found");
    }
    return profile;
  }
}
