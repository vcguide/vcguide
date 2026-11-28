import type { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type { ITranslationService } from "../../../domain/interfaces/index.js";

/**
 * Parses arbitrary HTTP input against a Zod schema and throws an RFC 9457
 * `ValidationError` populated with localized field-level `invalidParams`.
 */
export function parseOrThrow<T>(
  schema: z.ZodType<T>,
  input: unknown,
  translator?: ITranslationService,
  lang?: string,
  defaultField = "body"
): T {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return parsed.data;
  }

  const invalidParams = parsed.error.issues.map((issue) => {
    const rawMsg = issue.message;
    const translated =
      translator && rawMsg.includes(".")
        ? translator.t(rawMsg, lang, undefined, rawMsg)
        : rawMsg;
    return {
      name: issue.path.join(".") || defaultField,
      reason: translated,
    };
  });

  throw new ValidationError(undefined, invalidParams);
}
