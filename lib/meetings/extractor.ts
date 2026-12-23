import OpenAI from "openai";
import {
  extractionSchema,
  type ExtractedMeeting,
  type ExtractionSource,
  type MeetingExtractionInput,
} from "./contracts";
import { ExtractionError } from "./errors";
import { groundingIssues } from "./prepare";
import { applyTranscriptSpeakers } from "./speakers";
import {
  buildCorrectionMessage,
  buildExtractionMessages,
  referenceDateFor,
} from "./prompt";

export const DEEPSEEK_BASE_URL = "https://api.deepseek.com";
export const DEEPSEEK_MODEL = "deepseek-chat";
export const DEEPSEEK_TIMEOUT_MS = 90_000;

export type ExtractionMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type ExtractionCompletion = (
  messages: readonly ExtractionMessage[],
) => Promise<string>;

export type MeetingExtractor = (
  input: MeetingExtractionInput,
) => Promise<ExtractedMeeting>;

type RunnerOptions = {
  now?: () => Date;
};

type ParseResult =
  | { ok: true; value: ExtractedMeeting }
  | { ok: false; issues: string[] };

function parseExtraction(
  raw: string,
  source: ExtractionSource,
): ParseResult {
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw.trim());
  } catch {
    return { ok: false, issues: ["The response was not valid JSON."] };
  }

  const result = extractionSchema.safeParse(parsed);

  if (!result.success) {
    return {
      ok: false,
      issues: result.error.issues.map((issue) => {
        const location =
          issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
        return `${location}${issue.message}`;
      }),
    };
  }

  const grounded = groundingIssues(result.data, source);

  if (grounded.length > 0) {
    return {
      ok: false,
      issues: grounded.map(
        (issue) => `${issue.path}: ${issue.message}`,
      ),
    };
  }

  return { ok: true, value: result.data };
}

export function createExtractionRunner(
  complete: ExtractionCompletion,
  options: RunnerOptions = {},
): MeetingExtractor {
  const now = options.now ?? (() => new Date());

  return async (input) => {
    const referenceDate = referenceDateFor(input.meetingDate, now());
    const messages: ExtractionMessage[] = buildExtractionMessages(
      input,
      referenceDate,
    );
    const source: ExtractionSource = {
      transcript: input.transcript,
      tldrActions: input.tldrActions,
    };

    let raw: string;

    try {
      raw = await complete(messages);
    } catch {
      throw new ExtractionError(
        "provider",
        "The extraction provider did not return a response.",
      );
    }

    const first = parseExtraction(raw, source);

    if (first.ok) {
      return applyTranscriptSpeakers(first.value, input.transcript);
    }

    const correctionMessages: ExtractionMessage[] = [
      ...messages,
      { role: "assistant", content: raw },
      { role: "user", content: buildCorrectionMessage(first.issues) },
    ];

    let correctedRaw: string;

    try {
      correctedRaw = await complete(correctionMessages);
    } catch {
      throw new ExtractionError(
        "provider",
        "The extraction provider did not return a correction response.",
      );
    }

    const second = parseExtraction(correctedRaw, source);

    if (second.ok) {
      return applyTranscriptSpeakers(second.value, input.transcript);
    }

    throw new ExtractionError(
      "invalid_output",
      "The extraction provider returned an invalid extraction.",
    );
  };
}

export function createDeepSeekCompletion(
  apiKey: string,
): ExtractionCompletion {
  const client = new OpenAI({
    apiKey,
    baseURL: DEEPSEEK_BASE_URL,
    timeout: DEEPSEEK_TIMEOUT_MS,
    maxRetries: 0,
  });

  return async (messages) => {
    const response = await client.chat.completions.create({
      model: DEEPSEEK_MODEL,
      messages: messages.map((message) => ({
        role: message.role,
        content: message.content,
      })),
      response_format: { type: "json_object" },
      temperature: 0.1,
      max_tokens: 8_192,
      stream: false,
    });
    const content = response.choices[0]?.message.content;

    if (!content) {
      throw new ExtractionError(
        "provider",
        "The extraction provider returned an empty response.",
      );
    }

    return content;
  };
}

export function createDeepSeekExtractor(
  apiKey: string,
  options: RunnerOptions = {},
): MeetingExtractor {
  return createExtractionRunner(createDeepSeekCompletion(apiKey), options);
}
