import { eq } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import {
  actionItems,
  decisions,
  meetings,
  plans,
  questions,
  threads,
  topics,
} from "../db/schema";
import { ExtractionError } from "../meetings/errors";
import type {
  ExtractionCompletion,
} from "../meetings/extractor";
import type { Citation } from "../meetings/contracts";
import type { KnowledgeItemType } from "../db/schema";
import {
  contradictionClassificationSchema,
  type ContradictionClassification,
} from "./contracts";
import {
  buildContradictionMessages,
  type ContradictionCandidate,
} from "./prompt";
import { createContradiction } from "./service";

type DetectedItem = {
  type: KnowledgeItemType;
  id: number;
  topicId: number;
  topicName: string;
  threadId: number;
  threadTitle: string;
  meetingId: number;
  meetingDate: string | null;
  text: string;
  saidBy: string | null;
  owner: string | null;
  involvedPeople: string[];
  citations: Citation[];
};

export type ContradictionDetectionResult = {
  candidates: number;
  contradictions: number;
};

function parseJson(
  raw: string,
): { ok: true; value: ContradictionClassification } | { ok: false; issues: string[] } {
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw.trim());
  } catch {
    return { ok: false, issues: ["The response was not valid JSON."] };
  }

  const result = contradictionClassificationSchema.safeParse(parsed);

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

async function classify(
  complete: ExtractionCompletion,
  candidate: ContradictionCandidate,
): Promise<ContradictionClassification> {
  const messages = buildContradictionMessages(candidate);
  let raw: string;

  try {
    raw = await complete(messages);
  } catch {
    throw new ExtractionError(
      "provider",
      "The extraction provider did not return a contradiction response.",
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
      "The extraction provider did not return a contradiction correction.",
    );
  }

  const corrected = parseJson(correctedRaw);

  if (corrected.ok) {
    return corrected.value;
  }

  throw new ExtractionError(
    "invalid_output",
    "The extraction provider returned invalid contradiction JSON.",
  );
}

function loadDetectedItems(db: AppDatabase): DetectedItem[] {
  const meetingMap = new Map(
    db
      .select({
        id: meetings.id,
        meetingDate: meetings.meetingDate,
      })
      .from(meetings)
      .where(eq(meetings.status, "ready"))
      .all()
      .map((meeting) => [meeting.id, meeting.meetingDate]),
  );
  const topicMap = new Map(
    db
      .select({
        id: topics.id,
        name: topics.name,
        threadId: topics.threadId,
      })
      .from(topics)
      .all()
      .map((topic) => [topic.id, topic]),
  );
  const threadMap = new Map(
    db
      .select({ id: threads.id, title: threads.title })
      .from(threads)
      .all()
      .map((thread) => [thread.id, thread.title]),
  );

  const raw: Array<{
    type: KnowledgeItemType;
    id: number;
    topicId: number | null;
    meetingId: number;
    text: string;
    saidBy: string | null;
    owner: string | null;
    involvedPeople: string[];
    citations: Citation[];
  }> = [];

  for (const row of db.select().from(questions).all()) {
    raw.push({ type: "question", ...row });
  }
  for (const row of db.select().from(plans).all()) {
    raw.push({ type: "plan", ...row });
  }
  for (const row of db.select().from(decisions).all()) {
    raw.push({ type: "decision", ...row });
  }
  for (const row of db.select().from(actionItems).all()) {
    raw.push({ type: "action", ...row });
  }

  const result: DetectedItem[] = [];

  for (const item of raw) {
    if (item.topicId === null || !meetingMap.has(item.meetingId)) {
      continue;
    }

    const topic = topicMap.get(item.topicId);

    if (!topic) {
      continue;
    }

    result.push({
      ...item,
      topicId: item.topicId,
      topicName: topic.name,
      threadId: topic.threadId,
      threadTitle: threadMap.get(topic.threadId) ?? topic.name,
      meetingDate: meetingMap.get(item.meetingId) ?? null,
    });
  }

  return result;
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

function namesMatch(left: string, right: string): boolean {
  const a = normalizeName(left);
  const b = normalizeName(right);

  if (!a || !b) {
    return false;
  }

  if (a === b) {
    return true;
  }

  const shorter = a.length < b.length ? a : b;
  const longer = a.length < b.length ? b : a;

  return shorter.length >= 4 && longer.includes(shorter);
}

function attributionNames(item: DetectedItem): string[] {
  const names = new Set<string>();

  if (item.saidBy) names.add(item.saidBy);
  if (item.owner) names.add(item.owner);
  for (const person of item.involvedPeople) names.add(person);
  for (const citation of item.citations) {
    if (citation.speaker) names.add(citation.speaker);
  }

  return [...names];
}

function sharedPeople(left: DetectedItem, right: DetectedItem): string[] {
  const rightNames = attributionNames(right);

  return attributionNames(left).filter((leftName) =>
    rightNames.some((rightName) => namesMatch(leftName, rightName)),
  );
}

function firstQuote(item: DetectedItem): string | null {
  return item.citations[0]?.quote ?? null;
}

function toStatement(item: DetectedItem) {
  return {
    itemType: item.type,
    itemId: item.id,
    text: item.text,
    meetingDate: item.meetingDate,
    saidBy: item.saidBy,
    owner: item.owner,
    involvedPeople: item.involvedPeople,
    quote: firstQuote(item),
  };
}

export async function detectContradictions(
  db: AppDatabase,
  complete: ExtractionCompletion,
  now: Date = new Date(),
): Promise<ContradictionDetectionResult> {
  const items = loadDetectedItems(db);
  const byThread = new Map<number, DetectedItem[]>();

  for (const item of items) {
    const group = byThread.get(item.threadId) ?? [];
    group.push(item);
    byThread.set(item.threadId, group);
  }

  const candidates: ContradictionCandidate[] = [];

  for (const topicItems of byThread.values()) {
    for (let i = 0; i < topicItems.length; i += 1) {
      for (let j = i + 1; j < topicItems.length; j += 1) {
        const left = topicItems[i];
        const right = topicItems[j];

        if (left.meetingId === right.meetingId) {
          continue;
        }

        for (const person of sharedPeople(left, right)) {
          candidates.push({
            topicId: null,
            threadId: left.threadId,
            topicName: left.threadTitle,
            person,
            meetingAId: left.meetingId,
            meetingBId: right.meetingId,
            statementA: toStatement(left),
            statementB: toStatement(right),
          });
        }
      }
    }
  }

  let contradictions = 0;

  for (const candidate of candidates) {
    const classification = await classify(complete, candidate);

    if (classification.contradictory) {
      const created = createContradiction(
        db,
        {
          candidate,
          explanation: classification.explanation ?? "",
          confidence: classification.confidence,
        },
        now,
      );

      if (created) {
        contradictions += 1;
      }
    }
  }

  return { candidates: candidates.length, contradictions };
}
