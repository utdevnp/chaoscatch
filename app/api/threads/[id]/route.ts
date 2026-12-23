import { threadRenameSchema } from "@/lib/threads/contracts";
import { threadErrorResponse } from "@/lib/threads/http";
import { renameThread } from "@/lib/threads/service";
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
  const threadId = parsePositiveInteger(id);

  if (threadId === null) {
    return errorResponse(404, "THREAD_NOT_FOUND", "Conversation not found.");
  }

  const body = await readJsonBody(request);

  if (!body.ok) {
    return body.response;
  }

  const parsed = threadRenameSchema.safeParse(body.value);

  if (!parsed.success) {
    return validationError(
      "Check the conversation title and try again.",
      fieldErrorsFromZod(parsed.error),
    );
  }

  try {
    renameThread(getDb(), threadId, parsed.data.title);
    return jsonWithNoStore({ ok: true });
  } catch (error) {
    const known = threadErrorResponse(error);

    if (known) {
      return known;
    }

    console.error("[api] failed to rename conversation", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The conversation could not be renamed.",
    );
  }
}
