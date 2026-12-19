import { io } from "next/cache";
import { topicCategoryInputSchema } from "@/lib/categories/contracts";
import { categoryErrorResponse } from "@/lib/categories/http";
import { setTopicCategory } from "@/lib/categories/service";
import { getDb } from "@/lib/db/client";
import {
  errorResponse,
  fieldErrorsFromZod,
  jsonWithNoStore,
  readJsonBody,
  validationError,
} from "@/lib/http";
import { getTopicHistory } from "@/lib/meetings/read";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  await io();

  try {
    const topic = getTopicHistory(getDb(), slug);

    return topic
      ? jsonWithNoStore({ topic })
      : errorResponse(404, "TOPIC_NOT_FOUND", "Topic not found.");
  } catch (error) {
    console.error("[api] failed to load topic", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The topic could not be loaded.",
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const body = await readJsonBody(request);

  if (!body.ok) {
    return body.response;
  }

  const parsed = topicCategoryInputSchema.safeParse(body.value);

  if (!parsed.success) {
    return validationError(
      "Choose a valid category.",
      fieldErrorsFromZod(parsed.error),
    );
  }

  try {
    const result = setTopicCategory(getDb(), slug, parsed.data.categoryId);

    return jsonWithNoStore({
      topic: {
        slug: result.topic.slug,
        name: result.topic.name,
        category: result.category,
      },
    });
  } catch (error) {
    const known = categoryErrorResponse(error);

    if (known) {
      return known;
    }

    console.error("[api] failed to update topic category", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The topic category could not be updated.",
    );
  }
}
