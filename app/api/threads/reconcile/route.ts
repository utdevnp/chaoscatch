import { reconcileThreadLinks } from "@/lib/threads/matching";
import { getDb } from "@/lib/db/client";
import { ExtractionError } from "@/lib/meetings/errors";
import { createConfiguredCompletion } from "@/lib/meetings/configured-extractor";
import { DEEPSEEK_NOT_CONFIGURED_MESSAGE } from "@/lib/meetings/settings";
import { errorResponse, jsonWithNoStore } from "@/lib/http";

export async function POST() {
  try {
    const db = getDb();
    const complete = createConfiguredCompletion(db);

    if (!complete) {
      return errorResponse(
        503,
        "CONFIGURATION_ERROR",
        DEEPSEEK_NOT_CONFIGURED_MESSAGE,
      );
    }

    const summary = await reconcileThreadLinks(db, complete);

    return jsonWithNoStore({ result: summary });
  } catch (error) {
    if (error instanceof ExtractionError) {
      return errorResponse(
        502,
        "RECONCILIATION_FAILED",
        "DeepSeek could not finish finding conversation links. Try again.",
      );
    }

    console.error("[api] failed to reconcile conversations", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Conversation links could not be reconciled.",
    );
  }
}
