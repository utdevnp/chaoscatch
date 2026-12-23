import { errorResponse } from "../http";
import { KnowledgeError } from "./service";

export function knowledgeErrorResponse(error: unknown): Response | null {
  if (!(error instanceof KnowledgeError)) {
    return null;
  }

  switch (error.code) {
    case "KNOWLEDGE_NOT_FOUND":
    case "SOURCE_NOT_FOUND":
      return errorResponse(404, error.code, error.message);
    case "INVALID_KNOWLEDGE_MERGE":
      return errorResponse(400, error.code, error.message);
  }
}
