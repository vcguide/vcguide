import type {
  IMessageResponseBuilder,
  ITranslationService,
  MessageEnvelope,
} from "../../domain/interfaces/index.js";

export type { MessageEnvelope };

/**
 * Standardized localized success payload builder (`Messages` framework).
 */
export class MessageResponseBuilder implements IMessageResponseBuilder {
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
