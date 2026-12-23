import { distillAllMeetings } from "@/lib/knowledge/distiller";
import { getDb } from "@/lib/db/client";
import { errorResponse, jsonWithNoStore } from "@/lib/http";
import { createConfiguredCompletion } from "@/lib/meetings/configured-extractor";
import { ExtractionError } from "@/lib/meetings/errors";
import { DEEPSEEK_NOT_CONFIGURED_MESSAGE } from "@/lib/meetings/settings";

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

    const result = await distillAllMeetings(db, complete);
    return jsonWithNoStore({ result });
  } catch (error) {
    if (error instanceof ExtractionError) {
      return errorResponse(
        502,
        "KNOWLEDGE_DISTILLATION_FAILED",
        "DeepSeek could not finish distilling knowledge. Try again.",
      );
    }

    console.error("[api] failed to distill knowledge", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Knowledge could not be distilled.",
    );
  }
}
