import { z } from "zod";

export type OpenApiSchemaObject = Record<string, unknown>;

/**
 * Converts a Zod v4 schema into an OpenAPI 3.0-compatible JSON Schema object
 * using native `z.toJSONSchema()` while stripping `$schema` for Fastify AJV.
 */
export function zodToOpenApi(schema: z.ZodType): OpenApiSchemaObject {
  const jsonSchema = z.toJSONSchema(schema, {
    io: "input",
    unrepresentable: "any",
  }) as OpenApiSchemaObject;
  const cleaned = { ...jsonSchema };
  delete cleaned.$schema;
  return cleaned;
}

export const problemDetailsSchema: OpenApiSchemaObject = {
  type: "object",
  additionalProperties: true,
  properties: {
    type: { type: "string" },
    title: { type: "string" },
    status: { type: "integer" },
    detail: { type: "string" },
    code: { type: "string" },
    messageKey: { type: "string" },
    instance: { type: "string" },
    incidentId: { type: "string" },
    timestamp: { type: "integer" },
    invalidParams: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: true,
        properties: {
          name: { type: "string" },
          reason: { type: "string" },
        },
      },
    },
  },
};

export function apiEnvelopeSchema(description = "Resposta padrão da API"): OpenApiSchemaObject {
  return {
    type: "object",
    description,
    additionalProperties: true,
    properties: {
      ok: { type: "boolean" },
      code: { type: "string" },
      messageKey: { type: "string" },
      message: { type: "string" },
      data: { type: "object", additionalProperties: true },
      timestamp: { type: "integer" },
    },
  };
}

export function errorResponses(
  ...statuses: Array<400 | 401 | 403 | 404 | 409 | 422 | 429 | 500 | 503>
): Record<number, OpenApiSchemaObject> {
  const result: Record<number, OpenApiSchemaObject> = {};
  for (const status of statuses) {
    result[status] = problemDetailsSchema;
  }
  return result;
}
