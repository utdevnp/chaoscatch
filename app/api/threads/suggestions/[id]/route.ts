import { threadSuggestionDecisionSchema } from "@/lib/threads/contracts";
import { threadErrorResponse } from "@/lib/threads/http";
import { resolveThreadSuggestion } from "@/lib/threads/service";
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

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const suggestionId = parsePositiveInteger(id);

  if (suggestionId === null) {
    return errorResponse(
      404,
      "SUGGESTION_NOT_FOUND",
      "Conversation link suggestion not found.",
    );
  }

  const body = await readJsonBody(request);

  if (!body.ok) {
    return body.response;
  }

  const parsed = threadSuggestionDecisionSchema.safeParse(body.value);

  if (!parsed.success) {
    return validationError(
      "Choose whether to confirm or reject this suggestion.",
      fieldErrorsFromZod(parsed.error),
    );
  }

  try {
    resolveThreadSuggestion(
      getDb(),
      suggestionId,
      parsed.data.decision,
    );
    return jsonWithNoStore({ ok: true });
  } catch (error) {
    const known = threadErrorResponse(error);

    if (known) {
      return known;
    }

    console.error("[api] failed to resolve conversation suggestion", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The conversation link suggestion could not be resolved.",
    );
  }
}
