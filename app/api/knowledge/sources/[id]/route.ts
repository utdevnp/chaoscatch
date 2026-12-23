import { knowledgeSourceAttributionSchema } from "@/lib/knowledge/contracts";
import { knowledgeErrorResponse } from "@/lib/knowledge/http";
import { setSourceAttribution } from "@/lib/knowledge/service";
import { getDb } from "@/lib/db/client";
import {
  errorResponse,
  fieldErrorsFromZod,
  jsonWithNoStore,
  readJsonBody,
  validationError,
} from "@/lib/http";
import { parsePositiveInteger } from "@/lib/meetings/ids";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const sourceId = parsePositiveInteger(id);

  if (sourceId === null) {
    return errorResponse(404, "SOURCE_NOT_FOUND", "Source not found.");
  }

  const body = await readJsonBody(request);

  if (!body.ok) {
    return body.response;
  }

  const parsed = knowledgeSourceAttributionSchema.safeParse(body.value);

  if (!parsed.success) {
    return validationError(
      "Check the attribution fields and try again.",
      fieldErrorsFromZod(parsed.error),
    );
  }

  try {
    setSourceAttribution(
      getDb(),
      sourceId,
      parsed.data.speaker,
      parsed.data.timestamp,
    );
    return jsonWithNoStore({ ok: true });
  } catch (error) {
    const known = knowledgeErrorResponse(error);

    if (known) {
      return known;
    }

    console.error("[api] failed to update source attribution", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Source attribution could not be updated.",
    );
  }
}
