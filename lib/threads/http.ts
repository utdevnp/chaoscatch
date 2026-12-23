import { errorResponse } from "../http";
import { ThreadError } from "./service";

export function threadErrorResponse(error: unknown): Response | null {
  if (!(error instanceof ThreadError)) {
    return null;
  }

  switch (error.code) {
    case "THREAD_NOT_FOUND":
    case "TOPIC_NOT_FOUND":
    case "SUGGESTION_NOT_FOUND":
      return errorResponse(404, error.code, error.message);
    case "SUGGESTION_ALREADY_RESOLVED":
      return errorResponse(409, error.code, error.message);
    case "INVALID_THREAD_MOVE":
      return errorResponse(400, error.code, error.message);
  }
}
