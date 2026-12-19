import { runBackfill } from "@/lib/categories/backfill";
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

    const result = await runBackfill(db, complete);

    return jsonWithNoStore({ result });
  } catch (error) {
    if (error instanceof ExtractionError) {
      return errorResponse(
        502,
        "CLASSIFICATION_FAILED",
        "DeepSeek could not finish classifying the existing records. Try again.",
      );
    }

    console.error("[api] failed to rerun classification", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Existing records could not be classified.",
    );
  }
}
