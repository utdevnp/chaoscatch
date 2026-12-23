import { io } from "next/cache";
import { getDb } from "@/lib/db/client";
import {
  errorResponse,
  fieldErrorsFromZod,
  jsonWithNoStore,
  readJsonBody,
  validationError,
} from "@/lib/http";
import { meetingDateUpdateSchema } from "@/lib/meetings/contracts";
import { parsePositiveInteger } from "@/lib/meetings/ids";
import { getMeetingDetail } from "@/lib/meetings/read";
import { updateMeetingDate } from "@/lib/meetings/service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  await io();

  try {
    const meetingId = parsePositiveInteger(id);

    if (meetingId === null) {
      return errorResponse(404, "MEETING_NOT_FOUND", "Meeting not found.");
    }

    const meeting = getMeetingDetail(getDb(), meetingId);

    return meeting
      ? jsonWithNoStore({ meeting })
      : errorResponse(404, "MEETING_NOT_FOUND", "Meeting not found.");
  } catch (error) {
    console.error("[api] failed to load meeting", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The meeting could not be loaded.",
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const meetingId = parsePositiveInteger(id);

  if (meetingId === null) {
    return errorResponse(404, "MEETING_NOT_FOUND", "Meeting not found.");
  }

  const body = await readJsonBody(request);

  if (!body.ok) {
    return body.response;
  }

  const parsed = meetingDateUpdateSchema.safeParse(body.value);

  if (!parsed.success) {
    return validationError(
      "Use a real meeting date in YYYY-MM-DD format.",
      fieldErrorsFromZod(parsed.error),
    );
  }

  try {
    const updated = updateMeetingDate(
      getDb(),
      meetingId,
      parsed.data.meetingDate,
    );

    return updated
      ? jsonWithNoStore({ ok: true })
      : errorResponse(404, "MEETING_NOT_FOUND", "Meeting not found.");
  } catch (error) {
    console.error("[api] failed to update meeting date", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The meeting date could not be saved.",
    );
  }
}
