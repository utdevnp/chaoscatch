import { io } from "next/cache";
import { getDb } from "@/lib/db/client";
import { errorResponse, jsonWithNoStore } from "@/lib/http";
import { listTopics } from "@/lib/meetings/read";

export async function GET() {
  await io();

  try {
    return jsonWithNoStore({ topics: listTopics(getDb()) });
  } catch (error) {
    console.error("[api] failed to list topics", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Topics could not be loaded.",
    );
  }
}
