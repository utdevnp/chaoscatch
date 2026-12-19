export type ExtractionFailureCode = "provider" | "invalid_output";

export class ExtractionError extends Error {
  readonly code: ExtractionFailureCode;

  constructor(code: ExtractionFailureCode, message: string) {
    super(message);
    this.name = "ExtractionError";
    this.code = code;
  }
}

export const EXTRACTION_FAILURE_MESSAGES = {
  provider:
    "DeepSeek could not complete the extraction. Check the connection and service status, then try again.",
  invalid_output:
    "DeepSeek returned a response that could not be validated against the transcript. Try again.",
  persistence:
    "The extraction completed, but its results could not be saved. Try again.",
  internal: "Extraction could not be completed. Try again.",
} as const;

export type ExtractionFailureKind = keyof typeof EXTRACTION_FAILURE_MESSAGES;
