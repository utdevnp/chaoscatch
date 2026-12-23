import { getDb } from "@/lib/db/client";
import { errorResponse, jsonWithNoStore } from "@/lib/http";
import {
  createConfiguredCompletion,
  createConfiguredExtractor,
} from "@/lib/meetings/configured-extractor";
import { parsePositiveInteger } from "@/lib/meetings/ids";
import { getMeetingDetail } from "@/lib/meetings/read";
import { retryMeeting } from "@/lib/meetings/service";
import { DEEPSEEK_NOT_CONFIGURED_MESSAGE } from "@/lib/meetings/settings";
import { distillMeetingKnowledge } from "@/lib/knowledge/distiller";
import { linkMeetingThreads } from "@/lib/threads/matching";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const meetingId = parsePositiveInteger(id);

    if (meetingId === null) {
      return errorResponse(404, "MEETING_NOT_FOUND", "Meeting not found.");
    }

    const db = getDb();
    const extractor = createConfiguredExtractor(db);

    if (!extractor) {
      return errorResponse(
        503,
        "CONFIGURATION_ERROR",
        DEEPSEEK_NOT_CONFIGURED_MESSAGE,
      );
    }

    const result = await retryMeeting(meetingId, {
      db,
      extractor,
    });

    if (result.status === "not_found") {
      return errorResponse(404, "MEETING_NOT_FOUND", "Meeting not found.");
    }

    if (result.status === "conflict") {
      return errorResponse(
        409,
        "RETRY_NOT_AVAILABLE",
        "This meeting is not eligible for another extraction attempt.",
      );
    }

    if (result.status === "failed") {
      return errorResponse(
        502,
        "EXTRACTION_FAILED",
        result.failure.message,
        { meetingId: result.meetingId },
      );
    }

    const completion = createConfiguredCompletion(db);

    if (completion) {
      try {
        await linkMeetingThreads(db, result.meetingId, completion);
      } catch (error) {
        console.error("[api] failed to link retried meeting conversations", {
          meetingId: result.meetingId,
          errorName: error instanceof Error ? error.name : "unknown",
        });
      }

      try {
        await distillMeetingKnowledge(db, result.meetingId, completion);
      } catch (error) {
        console.error("[api] failed to distill retried meeting knowledge", {
          meetingId: result.meetingId,
          errorName: error instanceof Error ? error.name : "unknown",
        });
      }
    }

    const meeting = getMeetingDetail(db, result.meetingId);

    return meeting
      ? jsonWithNoStore({ meeting })
      : errorResponse(
          500,
          "INTERNAL_ERROR",
          "The meeting was processed but could not be loaded.",
        );
  } catch (error) {
    console.error("[api] failed to retry meeting", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The extraction could not be retried.",
    );
  }
}
