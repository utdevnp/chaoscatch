import {
  knowledgeEditSchema,
  knowledgeMergeSchema,
  knowledgeReviewSchema,
} from "@/lib/knowledge/contracts";
import { knowledgeErrorResponse } from "@/lib/knowledge/http";
import {
  approveKnowledge,
  editKnowledge,
  mergeKnowledge,
  rejectKnowledge,
} from "@/lib/knowledge/service";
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
  const entryId = parsePositiveInteger(id);

  if (entryId === null) {
    return errorResponse(
      404,
      "KNOWLEDGE_NOT_FOUND",
      "Knowledge not found.",
    );
  }

  const body = await readJsonBody(request);

  if (!body.ok) {
    return body.response;
  }

  const value = body.value as { action?: unknown };

  try {
    if (value.action === "approve" || value.action === "reject") {
      const parsed = knowledgeReviewSchema.safeParse(body.value);

      if (!parsed.success) {
        return validationError(
          "Choose a valid review action.",
          fieldErrorsFromZod(parsed.error),
        );
      }

      if (parsed.data.action === "approve") {
        approveKnowledge(getDb(), entryId);
      } else {
        rejectKnowledge(getDb(), entryId);
      }

      return jsonWithNoStore({ ok: true });
    }

    if (value.action === "merge") {
      const parsed = knowledgeMergeSchema.safeParse(body.value);

      if (!parsed.success) {
        return validationError(
          "Choose a valid target to merge into.",
          fieldErrorsFromZod(parsed.error),
        );
      }

      mergeKnowledge(getDb(), entryId, parsed.data.targetId);
      return jsonWithNoStore({ ok: true });
    }

    const parsed = knowledgeEditSchema.safeParse(body.value);

    if (!parsed.success) {
      return validationError(
        "Check the knowledge fields and try again.",
        fieldErrorsFromZod(parsed.error),
      );
    }

    editKnowledge(getDb(), entryId, parsed.data);
    return jsonWithNoStore({ ok: true });
  } catch (error) {
    const known = knowledgeErrorResponse(error);

    if (known) {
      return known;
    }

    console.error("[api] failed to update knowledge", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Knowledge could not be updated.",
    );
  }
}
