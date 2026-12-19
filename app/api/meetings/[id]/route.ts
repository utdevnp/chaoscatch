import { io } from "next/cache";
import { getDb } from "@/lib/db/client";
import { errorResponse, jsonWithNoStore } from "@/lib/http";
import { parsePositiveInteger } from "@/lib/meetings/ids";
import { getMeetingDetail } from "@/lib/meetings/read";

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
