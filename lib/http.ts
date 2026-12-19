import type { ZodError } from "zod";

export type FieldErrors = Record<string, string[]>;

const NO_STORE = {
  "Cache-Control": "no-store, max-age=0",
} as const;

export function jsonWithNoStore(
  body: unknown,
  init: ResponseInit = {},
): Response {
  return Response.json(body, {
    ...init,
    headers: {
      ...NO_STORE,
      ...init.headers,
    },
  });
}

export function validationError(
  message: string,
  fieldErrors: FieldErrors = {},
): Response {
  return jsonWithNoStore(
    {
      error: {
        code: "VALIDATION_ERROR",
        message,
        fields: fieldErrors,
      },
    },
    { status: 400 },
  );
}

export function fieldErrorsFromZod(error: ZodError): FieldErrors {
  const fields: FieldErrors = {};

  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "form";
    const existing = fields[key] ?? [];
    existing.push(issue.message);
    fields[key] = existing;
  }

  return fields;
}

export function errorResponse(
  status: number,
  code: string,
  message: string,
  extras: { fields?: FieldErrors; meetingId?: number } = {},
): Response {
  return jsonWithNoStore(
    {
      error: {
        code,
        message,
        ...(extras.fields ? { fields: extras.fields } : {}),
      },
      ...(extras.meetingId !== undefined
        ? { meetingId: extras.meetingId }
        : {}),
    },
    { status },
  );
}

const MAX_REQUEST_BYTES = 600_000;

export async function readJsonBody(
  request: Request,
): Promise<
  | { ok: true; value: unknown }
  | { ok: false; response: Response }
> {
  const declaredLength = Number(request.headers.get("content-length"));

  if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
    return {
      ok: false,
      response: errorResponse(
        413,
        "PAYLOAD_TOO_LARGE",
        "The request is larger than this app accepts.",
      ),
    };
  }

  let text: string;

  try {
    text = await request.text();
  } catch {
    return {
      ok: false,
      response: errorResponse(
        400,
        "INVALID_BODY",
        "The request body could not be read.",
      ),
    };
  }

  if (Buffer.byteLength(text, "utf8") > MAX_REQUEST_BYTES) {
    return {
      ok: false,
      response: errorResponse(
        413,
        "PAYLOAD_TOO_LARGE",
        "The request is larger than this app accepts.",
      ),
    };
  }

  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return {
      ok: false,
      response: errorResponse(
        400,
        "INVALID_JSON",
        "The request body must be valid JSON.",
      ),
    };
  }
}
