import { categoryOrderSchema } from "@/lib/categories/contracts";
import { categoryErrorResponse } from "@/lib/categories/http";
import { listCategoriesWithUsage } from "@/lib/categories/read";
import { reorderCategories } from "@/lib/categories/service";
import { getDb } from "@/lib/db/client";
import {
  errorResponse,
  fieldErrorsFromZod,
  jsonWithNoStore,
  readJsonBody,
  validationError,
} from "@/lib/http";

export async function PUT(request: Request) {
  const body = await readJsonBody(request);

  if (!body.ok) {
    return body.response;
  }

  const parsed = categoryOrderSchema.safeParse(body.value);

  if (!parsed.success) {
    return validationError(
      "Check the category order and try again.",
      fieldErrorsFromZod(parsed.error),
    );
  }

  try {
    const db = getDb();
    reorderCategories(db, parsed.data.ids);

    return jsonWithNoStore({
      categories: listCategoriesWithUsage(db),
    });
  } catch (error) {
    const known = categoryErrorResponse(error);

    if (known) {
      return known;
    }

    console.error("[api] failed to reorder categories", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The category order could not be saved.",
    );
  }
}
