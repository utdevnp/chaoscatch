import { io } from "next/cache";
import { getDb } from "@/lib/db/client";
import {
  errorResponse,
  fieldErrorsFromZod,
  jsonWithNoStore,
  readJsonBody,
  validationError,
} from "@/lib/http";
import { meetingInputSchema } from "@/lib/meetings/contracts";
import {
  createConfiguredCompletion,
  createConfiguredExtractor,
} from "@/lib/meetings/configured-extractor";
import { getMeetingDetail, listMeetings } from "@/lib/meetings/read";
import { createMeeting } from "@/lib/meetings/service";
import { DEEPSEEK_NOT_CONFIGURED_MESSAGE } from "@/lib/meetings/settings";
import { distillMeetingKnowledge } from "@/lib/knowledge/distiller";
import { linkMeetingThreads } from "@/lib/threads/matching";

export async function GET() {
  await io();

  try {
    return jsonWithNoStore({ meetings: listMeetings(getDb()) });
  } catch (error) {
    console.error("[api] failed to list meetings", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Meetings could not be loaded.",
    );
  }
}

export async function POST(request: Request) {
  const body = await readJsonBody(request);

  if (!body.ok) {
    return body.response;
  }

  const parsed = meetingInputSchema.safeParse(body.value);

  if (!parsed.success) {
    return validationError(
      "Check the meeting details and try again.",
      fieldErrorsFromZod(parsed.error),
    );
  }

  try {
    const db = getDb();
    const extractor = createConfiguredExtractor(db);

    if (!extractor) {
      return errorResponse(
        503,
        "CONFIGURATION_ERROR",
        DEEPSEEK_NOT_CONFIGURED_MESSAGE,
      );
    }

    const result = await createMeeting(parsed.data, {
      db,
      extractor,
    });

    if (!result.ok) {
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
        console.error("[api] failed to link meeting conversations", {
          meetingId: result.meetingId,
          errorName: error instanceof Error ? error.name : "unknown",
        });
      }

      try {
        await distillMeetingKnowledge(db, result.meetingId, completion);
      } catch (error) {
        console.error("[api] failed to distill meeting knowledge", {
          meetingId: result.meetingId,
          errorName: error instanceof Error ? error.name : "unknown",
        });
      }
    }

    const meeting = getMeetingDetail(db, result.meetingId);

    if (!meeting) {
      return errorResponse(
        500,
        "INTERNAL_ERROR",
        "The meeting was saved but could not be loaded.",
      );
    }

    return jsonWithNoStore({ meeting }, { status: 201 });
  } catch (error) {
    console.error("[api] failed to create meeting", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The meeting could not be saved.",
    );
  }
}
