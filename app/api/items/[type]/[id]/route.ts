import { eq } from "drizzle-orm";
import { itemUrgencyInputSchema } from "@/lib/categories/contracts";
import {
  actionItems,
  decisions,
  plans,
  questions,
} from "@/lib/db/schema";
import { getDb } from "@/lib/db/client";
import {
  errorResponse,
  fieldErrorsFromZod,
  jsonWithNoStore,
  readJsonBody,
  validationError,
} from "@/lib/http";
import { parsePositiveInteger } from "@/lib/meetings/ids";
import { isItemType, type ItemType } from "@/lib/meetings/item-types";

const itemTables = {
  question: questions,
  plan: plans,
  decision: decisions,
  action: actionItems,
} as const;

type RouteContext = { params: Promise<{ type: string; id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { type, id } = await context.params;
  const itemId = parsePositiveInteger(id);

  if (itemId === null || !isItemType(type)) {
    return errorResponse(404, "ITEM_NOT_FOUND", "Item not found.");
  }

  const body = await readJsonBody(request);

  if (!body.ok) {
    return body.response;
  }

  const parsed = itemUrgencyInputSchema.safeParse(body.value);

  if (!parsed.success) {
    return validationError(
      "Check the urgency value and try again.",
      fieldErrorsFromZod(parsed.error),
    );
  }

  try {
    const db = getDb();
    const table = itemTables[type as ItemType];
    const existing = db
      .select({ id: table.id })
      .from(table)
      .where(eq(table.id, itemId))
      .get();

    if (!existing) {
      return errorResponse(404, "ITEM_NOT_FOUND", "Item not found.");
    }

    db.update(table)
      .set({
        isUrgent: parsed.data.urgent,
        urgencySource: "manual",
      })
      .where(eq(table.id, itemId))
      .run();

    return jsonWithNoStore({
      item: { type, id: itemId, urgent: parsed.data.urgent },
    });
  } catch (error) {
    console.error("[api] failed to update item urgency", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The item urgency could not be updated.",
    );
  }
}
