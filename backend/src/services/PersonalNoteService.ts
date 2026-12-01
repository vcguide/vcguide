import { CacheKeys } from "../config/CacheKeys.js";
import { NotFoundError } from "../domain/errors/AppError.js";
import type {
  ICacheService,
  IPersonalNoteRepository,
  IPersonalNoteService,
  PersonalNoteRecord,
  PersonalNoteTargetType,
} from "../domain/interfaces/index.js";

const PERSONAL_NOTES_TTL_SECONDS = 1800;

/**
 * Application service governing private user-only notes across pins, outfits,
 * vehicles, Easter Eggs, and cheats.
 */
export class PersonalNoteService implements IPersonalNoteService {
  private readonly noteRepo: IPersonalNoteRepository;
  private readonly cache: ICacheService;

  constructor(noteRepo: IPersonalNoteRepository, cache: ICacheService) {
    this.noteRepo = noteRepo;
    this.cache = cache;
  }

  public async listNotes(
    userId: number,
    targetType?: PersonalNoteTargetType
  ): Promise<PersonalNoteRecord[]> {
    const cacheKey = CacheKeys.userPersonalNotes(userId);
    let allNotes = await this.cache.getJson<PersonalNoteRecord[]>(cacheKey);

    if (!allNotes) {
      allNotes = await this.noteRepo.listByUserId(userId);
      await this.cache.setJson(cacheKey, allNotes, PERSONAL_NOTES_TTL_SECONDS);
    }

    return targetType
      ? allNotes.filter((note) => note.targetType === targetType)
      : allNotes;
  }

  public async upsertNote(input: {
    userId: number;
    targetType: PersonalNoteTargetType;
    targetSlug: string;
    targetTitle?: string | null;
    content: string;
  }): Promise<PersonalNoteRecord> {
    const note = await this.noteRepo.upsertNote({
      userId: input.userId,
      targetType: input.targetType,
      targetSlug: input.targetSlug.trim(),
      targetTitle: input.targetTitle?.trim() ?? null,
      content: input.content.trim(),
    });
    await this.cache.del(CacheKeys.userPersonalNotes(input.userId));
    return note;
  }

  public async deleteNote(
    userId: number,
    targetType: PersonalNoteTargetType,
    targetSlug: string
  ): Promise<void> {
    const deleted = await this.noteRepo.deleteNote(
      userId,
      targetType,
      targetSlug.trim()
    );
    if (!deleted) {
      throw new NotFoundError(
        "note.error.not_found",
        "Anotação pessoal não encontrada."
      );
    }
    await this.cache.del(CacheKeys.userPersonalNotes(userId));
  }
}
