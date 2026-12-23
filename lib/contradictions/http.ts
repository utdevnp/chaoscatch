import { errorResponse } from "../http";
import { ContradictionError } from "./service";

export function contradictionErrorResponse(error: unknown): Response | null {
  if (!(error instanceof ContradictionError)) {
    return null;
  }

  switch (error.code) {
    case "CONTRADICTION_NOT_FOUND":
      return errorResponse(404, error.code, error.message);
    case "INVALID_CONTRADICTION_STATUS":
      return errorResponse(400, error.code, error.message);
  }
}
