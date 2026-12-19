import { categoryInputSchema } from "@/lib/categories/contracts";
import { categoryErrorResponse } from "@/lib/categories/http";
import { deleteCategory, updateCategory } from "@/lib/categories/service";
import { getDb } from "@/lib/db/client";
import {
  errorResponse,
  fieldErrorsFromZod,
  jsonWithNoStore,
  readJsonBody,
  validationError,
} from "@/lib/http";
import { parsePositiveInteger } from "@/lib/meetings/ids";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const categoryId = parsePositiveInteger(id);

  if (categoryId === null) {
    return errorResponse(404, "CATEGORY_NOT_FOUND", "Category not found.");
  }

  const body = await readJsonBody(request);

  if (!body.ok) {
    return body.response;
  }

  const parsed = categoryInputSchema.safeParse(body.value);

  if (!parsed.success) {
    return validationError(
      "Check the category details and try again.",
      fieldErrorsFromZod(parsed.error),
    );
  }

  try {
    const category = updateCategory(getDb(), categoryId, parsed.data);

    return jsonWithNoStore({ category });
  } catch (error) {
    const known = categoryErrorResponse(error);

    if (known) {
      return known;
    }

    console.error("[api] failed to update category", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The category could not be updated.",
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const categoryId = parsePositiveInteger(id);

  if (categoryId === null) {
    return errorResponse(404, "CATEGORY_NOT_FOUND", "Category not found.");
  }

  try {
    deleteCategory(getDb(), categoryId);
    return jsonWithNoStore({ ok: true });
  } catch (error) {
    const known = categoryErrorResponse(error);

    if (known) {
      return known;
    }

    console.error("[api] failed to delete category", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The category could not be deleted.",
    );
  }
}
