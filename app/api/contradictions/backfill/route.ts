import { detectContradictions } from "@/lib/contradictions/detector";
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

    const result = await detectContradictions(db, complete);
    return jsonWithNoStore({ result });
  } catch (error) {
    if (error instanceof ExtractionError) {
      return errorResponse(
        502,
        "CONTRADICTION_DETECTION_FAILED",
        "DeepSeek could not finish detecting contradictions. Try again.",
      );
    }

    console.error("[api] failed to detect contradictions", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Contradictions could not be detected.",
    );
  }
}
