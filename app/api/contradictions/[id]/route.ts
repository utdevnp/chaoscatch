import { contradictionStatusSchema } from "@/lib/contradictions/contracts";
import { contradictionErrorResponse } from "@/lib/contradictions/http";
import { setContradictionStatus } from "@/lib/contradictions/service";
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
  const contradictionId = parsePositiveInteger(id);

  if (contradictionId === null) {
    return errorResponse(
      404,
      "CONTRADICTION_NOT_FOUND",
      "Contradiction not found.",
    );
  }

  const body = await readJsonBody(request);

  if (!body.ok) {
    return body.response;
  }

  const parsed = contradictionStatusSchema.safeParse(body.value);

  if (!parsed.success) {
    return validationError(
      "Choose a valid contradiction status.",
      fieldErrorsFromZod(parsed.error),
    );
  }

  try {
    setContradictionStatus(getDb(), contradictionId, parsed.data.status);
    return jsonWithNoStore({ ok: true });
  } catch (error) {
    const known = contradictionErrorResponse(error);

    if (known) {
      return known;
    }

    console.error("[api] failed to update contradiction", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Contradiction could not be updated.",
    );
  }
}
