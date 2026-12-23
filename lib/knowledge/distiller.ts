import type { AppDatabase } from "../db/client";
import { meetings } from "../db/schema";
import { ExtractionError } from "../meetings/errors";
import type {
  ExtractionCompletion,
  ExtractionMessage,
} from "../meetings/extractor";
import { getMeetingDetail } from "../meetings/read";
import {
  knowledgeDistillationSchema,
  type KnowledgeDistillation,
} from "./contracts";
import { groundKnowledge } from "./grounding";
import { buildKnowledgeMessages } from "./prompt";
import { createKnowledgeDraft } from "./service";

export type DistillResult = {
  meetingId: number;
  proposed: number;
  grounded: number;
  created: number;
};

function parseJson(
  raw: string,
): { ok: true; value: KnowledgeDistillation } | { ok: false; issues: string[] } {
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw.trim());
  } catch {
    return { ok: false, issues: ["The response was not valid JSON."] };
  }

  const result = knowledgeDistillationSchema.safeParse(parsed);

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

  return { ok: true, value: result.data };
}

async function requestDistillation(
  complete: ExtractionCompletion,
  messages: ExtractionMessage[],
): Promise<KnowledgeDistillation> {
  let raw: string;

  try {
    raw = await complete(messages);
  } catch {
    throw new ExtractionError(
      "provider",
      "The extraction provider did not return a knowledge response.",
    );
  }

  const first = parseJson(raw);

  if (first.ok) {
    return first.value;
  }

  let correctedRaw: string;

  try {
    correctedRaw = await complete([
      ...messages,
      { role: "assistant", content: raw },
      {
        role: "user",
        content: `Your previous JSON was rejected:\n${first.issues
          .map((issue) => `- ${issue}`)
          .join("\n")}\n\nReturn a corrected JSON object only.`,
      },
    ]);
  } catch {
    throw new ExtractionError(
      "provider",
      "The extraction provider did not return a knowledge correction.",
    );
  }

  const corrected = parseJson(correctedRaw);

  if (corrected.ok) {
    return corrected.value;
  }

  throw new ExtractionError(
    "invalid_output",
    "The extraction provider returned invalid knowledge JSON.",
  );
}

export async function distillMeetingKnowledge(
  db: AppDatabase,
  meetingId: number,
  complete: ExtractionCompletion,
  now: Date = new Date(),
): Promise<DistillResult> {
  const meeting = getMeetingDetail(db, meetingId);

  if (!meeting || meeting.status !== "ready") {
    return { meetingId, proposed: 0, grounded: 0, created: 0 };
  }

  const messages = buildKnowledgeMessages(meeting);
  const distillation = await requestDistillation(complete, messages);
  const grounded = groundKnowledge(db, distillation);
  let created = 0;

  for (const entry of grounded) {
    if (createKnowledgeDraft(db, entry, now) !== null) {
      created += 1;
    }
  }

  return {
    meetingId,
    proposed: distillation.entries.length,
    grounded: grounded.length,
    created,
  };
}

export async function distillAllMeetings(
  db: AppDatabase,
  complete: ExtractionCompletion,
  now: Date = new Date(),
): Promise<{ meetings: number; proposed: number; grounded: number; created: number }> {
  const meetingRows = db.select({ id: meetings.id }).from(meetings).all();
  const summary = {
    meetings: meetingRows.length,
    proposed: 0,
    grounded: 0,
    created: 0,
  };

  for (const meeting of meetingRows) {
    try {
      const result = await distillMeetingKnowledge(db, meeting.id, complete, now);
      summary.proposed += result.proposed;
      summary.grounded += result.grounded;
      summary.created += result.created;
    } catch {
      // Keep going; a single meeting failure must not stop the backfill.
    }
  }

  return summary;
}
