import { io } from "next/cache";
import { getDb } from "@/lib/db/client";
import {
  errorResponse,
  fieldErrorsFromZod,
  jsonWithNoStore,
  readJsonBody,
  validationError,
} from "@/lib/http";
import {
  deepSeekKeyRequestSchema,
  getDeepSeekSettingsStatus,
  removeSavedDeepSeekApiKey,
  saveDeepSeekApiKey,
} from "@/lib/meetings/settings";

export async function GET() {
  await io();

  try {
    return jsonWithNoStore({
      settings: getDeepSeekSettingsStatus(getDb()),
    });
  } catch (error) {
    console.error("[api] failed to read DeepSeek settings", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "DeepSeek settings could not be loaded.",
    );
  }
}

export async function PUT(request: Request) {
  const body = await readJsonBody(request);

  if (!body.ok) {
    return body.response;
  }

  const parsed = deepSeekKeyRequestSchema.safeParse(body.value);

  if (!parsed.success) {
    return validationError(
      "Check the API key and try again.",
      fieldErrorsFromZod(parsed.error),
    );
  }

  try {
    const db = getDb();
    saveDeepSeekApiKey(db, parsed.data.apiKey);

    return jsonWithNoStore({
      settings: getDeepSeekSettingsStatus(db),
    });
  } catch (error) {
    console.error("[api] failed to save DeepSeek settings", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The API key could not be saved.",
    );
  }
}

export async function DELETE() {
  try {
    const db = getDb();
    removeSavedDeepSeekApiKey(db);

    return jsonWithNoStore({
      settings: getDeepSeekSettingsStatus(db),
    });
  } catch (error) {
    console.error("[api] failed to remove DeepSeek settings", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The saved API key could not be removed.",
    );
  }
}
