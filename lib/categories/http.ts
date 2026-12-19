import { errorResponse } from "../http";
import { CategoryError } from "./service";

export function categoryErrorResponse(error: unknown): Response | null {
  if (!(error instanceof CategoryError)) {
    return null;
  }

  switch (error.code) {
    case "CATEGORY_NOT_FOUND":
    case "TOPIC_NOT_FOUND":
      return errorResponse(404, error.code, error.message);
    case "CATEGORY_CONFLICT":
    case "CATEGORY_PROTECTED":
    case "CATEGORY_IN_USE":
      return errorResponse(409, error.code, error.message);
    case "INVALID_CATEGORY_ORDER":
      return errorResponse(400, error.code, error.message);
  }
}
