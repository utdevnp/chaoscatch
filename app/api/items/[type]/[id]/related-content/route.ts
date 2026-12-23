import { io } from "next/cache";
import { getDb } from "@/lib/db/client";
import { errorResponse, jsonWithNoStore } from "@/lib/http";
import { parsePositiveInteger } from "@/lib/meetings/ids";
import { isItemType } from "@/lib/meetings/item-types";
import { getItemRelatedContent } from "@/lib/threads/related-content";

type RouteContext = { params: Promise<{ type: string; id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { type, id } = await context.params;
  const itemId = parsePositiveInteger(id);

  if (itemId === null || !isItemType(type)) {
    return errorResponse(404, "ITEM_NOT_FOUND", "Item not found.");
  }

  await io();

  try {
    const related = getItemRelatedContent(getDb(), type, itemId);

    return related
      ? jsonWithNoStore({ related })
      : errorResponse(404, "ITEM_NOT_FOUND", "Item not found.");
  } catch (error) {
    console.error("[api] failed to load related content", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Related content could not be loaded.",
    );
  }
}
