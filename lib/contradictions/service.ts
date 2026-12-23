import { eq } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import {
  contradictions,
  type ContradictionConfidence,
  type ContradictionStatus,
} from "../db/schema";
import type { ContradictionCandidate } from "./prompt";

export type ContradictionErrorCode =
  | "CONTRADICTION_NOT_FOUND"
  | "INVALID_CONTRADICTION_STATUS";

export class ContradictionError extends Error {
  readonly code: ContradictionErrorCode;

  constructor(code: ContradictionErrorCode, message: string) {
    super(message);
    this.name = "ContradictionError";
    this.code = code;
  }
}

function samePair(
  existing: { itemAType: string; itemAId: number | null; itemBType: string; itemBId: number | null },
  itemAType: string,
  itemAId: number,
  itemBType: string,
  itemBId: number,
): boolean {
  return (
    (existing.itemAType === itemAType &&
      existing.itemAId === itemAId &&
      existing.itemBType === itemBType &&
      existing.itemBId === itemBId) ||
    (existing.itemAType === itemBType &&
      existing.itemAId === itemBId &&
      existing.itemBType === itemAType &&
      existing.itemBId === itemAId)
  );
}

export function createContradiction(
  db: AppDatabase,
  input: {
    candidate: ContradictionCandidate;
    explanation: string;
    confidence: ContradictionConfidence;
  },
  now: Date = new Date(),
): boolean {
  const { candidate } = input;
  const itemAType = candidate.statementA.itemType;
  const itemAId = candidate.statementA.itemId;
  const itemBType = candidate.statementB.itemType;
  const itemBId = candidate.statementB.itemId;
  const existing = db
    .select()
    .from(contradictions)
    .where(eq(contradictions.person, candidate.person))
    .all()
    .filter((row) =>
      samePair(
        row,
        itemAType,
        itemAId,
        itemBType,
        itemBId,
      ),
    );

  if (existing.length > 0) {
    return false;
  }

  db.insert(contradictions)
    .values({
      topicId: candidate.topicId,
      threadId: candidate.threadId,
      topicName: candidate.topicName,
      person: candidate.person,
      itemAType,
      itemAId,
      itemBType,
      itemBId,
      statementA: candidate.statementA.text,
      statementB: candidate.statementB.text,
      quoteA: candidate.statementA.quote ?? null,
      quoteB: candidate.statementB.quote ?? null,
      meetingAId: candidate.meetingAId,
      meetingBId: candidate.meetingBId,
      explanation: input.explanation.trim() || "The two statements conflict.",
      confidence: input.confidence,
      status: "open",
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return true;
}

export function setContradictionStatus(
  db: AppDatabase,
  id: number,
  status: ContradictionStatus,
  now: Date = new Date(),
): void {
  const existing = db
    .select({ id: contradictions.id })
    .from(contradictions)
    .where(eq(contradictions.id, id))
    .get();

  if (!existing) {
    throw new ContradictionError(
      "CONTRADICTION_NOT_FOUND",
      "Contradiction not found.",
    );
  }

  db.update(contradictions)
    .set({ status, updatedAt: now })
    .where(eq(contradictions.id, id))
    .run();
}
