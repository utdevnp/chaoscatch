import { eq } from "drizzle-orm";
import { topicThreadActionSchema } from "@/lib/threads/contracts";
import { threadErrorResponse } from "@/lib/threads/http";
import {
  moveTopicToThread,
  splitTopicToNewThread,
} from "@/lib/threads/service";
import { getDb } from "@/lib/db/client";
import { topics } from "@/lib/db/schema";
import {
  errorResponse,
  fieldErrorsFromZod,
  jsonWithNoStore,
  readJsonBody,
  validationError,
} from "@/lib/http";

type RouteContext = { params: Promise<{ slug: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { slug } = await context.params;
  const body = await readJsonBody(request);

  if (!body.ok) {
    return body.response;
  }

  const parsed = topicThreadActionSchema.safeParse(body.value);

  if (!parsed.success) {
    return validationError(
      "Choose a valid conversation action.",
      fieldErrorsFromZod(parsed.error),
    );
  }

  const db = getDb();
  const topic = db
    .select({ id: topics.id })
    .from(topics)
    .where(eq(topics.slug, slug))
    .get();

  if (!topic) {
    return errorResponse(404, "TOPIC_NOT_FOUND", "Topic not found.");
  }

  try {
    if (parsed.data.action === "split") {
      const threadId = splitTopicToNewThread(db, topic.id);
      return jsonWithNoStore({ threadId });
    }

    const moved = moveTopicToThread(
      db,
      topic.id,
      parsed.data.threadId,
      { source: "manual", reason: "Moved by the user." },
    );
    return jsonWithNoStore({ moved });
  } catch (error) {
    const known = threadErrorResponse(error);

    if (known) {
      return known;
    }

    console.error("[api] failed to update topic conversation", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The topic conversation could not be updated.",
    );
  }
}
