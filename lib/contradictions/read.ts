import { eq } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import {
  contradictions,
  meetings,
  topics,
  type ContradictionConfidence,
  type ContradictionStatus,
  type KnowledgeItemType,
} from "../db/schema";

export type ContradictionView = {
  id: number;
  topicId: number | null;
  threadId: number | null;
  topicName: string;
  topicSlug: string | null;
  person: string;
  itemAType: KnowledgeItemType;
  itemAId: number | null;
  itemBType: KnowledgeItemType;
  itemBId: number | null;
  statementA: string;
  statementB: string;
  quoteA: string | null;
  quoteB: string | null;
  meetingAId: number | null;
  meetingBId: number | null;
  meetingATitle: string | null;
  meetingADate: string | null;
  meetingBTitle: string | null;
  meetingBDate: string | null;
  explanation: string;
  confidence: ContradictionConfidence;
  status: ContradictionStatus;
  createdAt: Date;
  updatedAt: Date;
};

function toView(
  db: AppDatabase,
  row: typeof contradictions.$inferSelect,
): ContradictionView {
  const meetingA = row.meetingAId
    ? db
        .select({ title: meetings.title, meetingDate: meetings.meetingDate })
        .from(meetings)
        .where(eq(meetings.id, row.meetingAId))
        .get()
    : null;
  const meetingB = row.meetingBId
    ? db
        .select({ title: meetings.title, meetingDate: meetings.meetingDate })
        .from(meetings)
        .where(eq(meetings.id, row.meetingBId))
        .get()
    : null;
  const topic = row.topicId
    ? db
        .select({ slug: topics.slug })
        .from(topics)
        .where(eq(topics.id, row.topicId))
        .get()
    : null;

  return {
    ...row,
    topicSlug: topic?.slug ?? null,
    meetingATitle: meetingA?.title ?? null,
    meetingADate: meetingA?.meetingDate ?? null,
    meetingBTitle: meetingB?.title ?? null,
    meetingBDate: meetingB?.meetingDate ?? null,
  };
}

export function listContradictions(db: AppDatabase): ContradictionView[] {
  return db
    .select()
    .from(contradictions)
    .all()
    .map((row) => toView(db, row))
    .sort(
      (left, right) => right.createdAt.getTime() - left.createdAt.getTime(),
    );
}

export function getContradiction(
  db: AppDatabase,
  id: number,
): ContradictionView | null {
  const row = db
    .select()
    .from(contradictions)
    .where(eq(contradictions.id, id))
    .get();

  return row ? toView(db, row) : null;
}
