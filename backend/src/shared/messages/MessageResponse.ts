import type { ITranslationService } from "../../domain/interfaces/index.js";

export interface MessageEnvelope<T = unknown> {
  ok: true;
  code: string;
  messageKey: string;
  message: string;
  data: T;
  timestamp: number;
}

/**
 * Standardized localized success payload builder (`Messages` framework).
 */
export class MessageResponseBuilder {
  private readonly translator: ITranslationService;

  constructor(translator: ITranslationService) {
    this.translator = translator;
  }

  public build<T>(params: {
    code: string;
    messageKey: string;
    data: T;
    lang?: string;
    messageParams?: Record<string, string | number>;
    fallback?: string;
  }): MessageEnvelope<T> {
    return {
      ok: true,
      code: params.code,
      messageKey: params.messageKey,
      message: this.translator.t(
        params.messageKey,
        params.lang,
        params.messageParams,
        params.fallback
      ),
      data: params.data,
      timestamp: Date.now(),
    };
  }
}
