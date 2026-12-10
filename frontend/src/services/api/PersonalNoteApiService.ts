import type {
  ApiEnvelopeDto,
  PersonalNoteDto,
  PersonalNoteTargetType,
} from "@/types/config";
import { HttpClient } from "./HttpClient";

export class PersonalNoteApiService {
  private readonly httpClient: HttpClient;

  constructor(httpClient: HttpClient = new HttpClient()) {
    this.httpClient = httpClient;
  }

  public async listNotes(
    token?: string,
    targetType?: PersonalNoteTargetType
  ): Promise<PersonalNoteDto[]> {
    const qs = targetType ? `?targetType=${encodeURIComponent(targetType)}` : "";
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ notes: PersonalNoteDto[]; totalCount: number }>
    >(`/v1/me/notes${qs}`, { bearerToken: token });
    return response.data.notes;
  }

  public async upsertNote(
    targetType: PersonalNoteTargetType,
    targetSlug: string,
    payload: { content: string; targetTitle?: string | null },
    token?: string
  ): Promise<PersonalNoteDto> {
    const response = await this.httpClient.put<
      ApiEnvelopeDto<{ note: PersonalNoteDto }>
    >(
      `/v1/me/notes/${encodeURIComponent(targetType)}/${encodeURIComponent(targetSlug)}`,
      payload,
      { bearerToken: token }
    );
    return response.data.note;
  }

  public async deleteNote(
    targetType: PersonalNoteTargetType,
    targetSlug: string,
    token?: string
  ): Promise<void> {
    await this.httpClient.delete(
      `/v1/me/notes/${encodeURIComponent(targetType)}/${encodeURIComponent(targetSlug)}`,
      { bearerToken: token }
    );
  }
}
