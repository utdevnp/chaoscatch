import { io } from "next/cache";
import { categoryInputSchema } from "@/lib/categories/contracts";
import { categoryErrorResponse } from "@/lib/categories/http";
import {
  listCategoriesWithUsage,
} from "@/lib/categories/read";
import { createCategory } from "@/lib/categories/service";
import { getDb } from "@/lib/db/client";
import {
  errorResponse,
  fieldErrorsFromZod,
  jsonWithNoStore,
  readJsonBody,
  validationError,
} from "@/lib/http";

export async function GET() {
  await io();

  try {
    return jsonWithNoStore({
      categories: listCategoriesWithUsage(getDb()),
    });
  } catch (error) {
    console.error("[api] failed to list categories", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Categories could not be loaded.",
    );
  }
}

export async function POST(request: Request) {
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
    const category = createCategory(getDb(), parsed.data);

    return jsonWithNoStore({ category }, { status: 201 });
  } catch (error) {
    const known = categoryErrorResponse(error);

    if (known) {
      return known;
    }

    console.error("[api] failed to create category", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The category could not be created.",
    );
  }
}
