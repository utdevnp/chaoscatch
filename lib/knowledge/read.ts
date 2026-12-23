import { asc, eq } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import {
  knowledgeEntries,
  knowledgeEntryTopics,
  knowledgeSources,
  meetings,
  topics,
  type KnowledgeConfidenceBreakdown,
  type KnowledgeKind,
  type KnowledgeSourceType,
  type KnowledgeStatus,
} from "../db/schema";

export type KnowledgeSourceView = {
  id: number;
  meetingId: number | null;
  meetingTitle: string | null;
  meetingDate: string | null;
  topicId: number | null;
  topicName: string | null;
  topicSlug: string | null;
  itemType: "question" | "plan" | "decision" | "action" | null;
  itemId: number | null;
  quote: string;
  source: KnowledgeSourceType;
  speaker: string | null;
  timestamp: string | null;
  saidBy: string | null;
  owner: string | null;
  position: number;
};

export type KnowledgeTopicView = {
  id: number;
  slug: string;
  name: string;
};

export type KnowledgeEntryView = {
  id: number;
  kind: KnowledgeKind;
  title: string;
  statement: string;
  detail: string | null;
  status: KnowledgeStatus;
  source: "ai" | "manual";
  confidence: number;
  confidenceTier: "high" | "medium" | "low";
  confidenceBreakdown: KnowledgeConfidenceBreakdown;
  people: string[];
  createdAt: Date;
  updatedAt: Date;
  reviewedAt: Date | null;
  topics: KnowledgeTopicView[];
  sources: KnowledgeSourceView[];
};

export type KnowledgeFilters = {
  status?: KnowledgeStatus | null;
  kind?: KnowledgeKind | null;
  topicId?: number | null;
  query?: string | null;
};

function loadTopics(db: AppDatabase, entryId: number): KnowledgeTopicView[] {
  return db
    .select({
      id: topics.id,
      slug: topics.slug,
      name: topics.name,
    })
    .from(knowledgeEntryTopics)
    .innerJoin(topics, eq(knowledgeEntryTopics.topicId, topics.id))
    .where(eq(knowledgeEntryTopics.entryId, entryId))
    .orderBy(asc(topics.name))
    .all();
}

function loadSources(db: AppDatabase, entryId: number): KnowledgeSourceView[] {
  return db
    .select({
      id: knowledgeSources.id,
      meetingId: knowledgeSources.meetingId,
      meetingTitle: meetings.title,
      meetingDate: meetings.meetingDate,
      topicId: knowledgeSources.topicId,
      topicName: topics.name,
      topicSlug: topics.slug,
      itemType: knowledgeSources.itemType,
      itemId: knowledgeSources.itemId,
      quote: knowledgeSources.quote,
      source: knowledgeSources.source,
      speaker: knowledgeSources.speaker,
      timestamp: knowledgeSources.timestamp,
      saidBy: knowledgeSources.saidBy,
      owner: knowledgeSources.owner,
      position: knowledgeSources.position,
    })
    .from(knowledgeSources)
    .leftJoin(meetings, eq(knowledgeSources.meetingId, meetings.id))
    .leftJoin(topics, eq(knowledgeSources.topicId, topics.id))
    .where(eq(knowledgeSources.entryId, entryId))
    .orderBy(asc(knowledgeSources.position), asc(knowledgeSources.id))
    .all();
}

function toView(
  db: AppDatabase,
  row: typeof knowledgeEntries.$inferSelect,
): KnowledgeEntryView {
  return {
    ...row,
    confidenceBreakdown: row.confidenceBreakdown as KnowledgeConfidenceBreakdown,
    topics: loadTopics(db, row.id),
    sources: loadSources(db, row.id),
  };
}

export function listKnowledgeEntries(
  db: AppDatabase,
): KnowledgeEntryView[] {
  const rows = db.select().from(knowledgeEntries).all();

  return rows
    .map((row) => toView(db, row))
    .sort(
      (left, right) =>
        right.updatedAt.getTime() - left.updatedAt.getTime(),
    );
}

export function getKnowledgeEntry(
  db: AppDatabase,
  entryId: number,
): KnowledgeEntryView | null {
  const row = db
    .select()
    .from(knowledgeEntries)
    .where(eq(knowledgeEntries.id, entryId))
    .get();

  return row ? toView(db, row) : null;
}

export function filterKnowledge(
  entries: KnowledgeEntryView[],
  filters: KnowledgeFilters,
): KnowledgeEntryView[] {
  const tokens = (filters.query ?? "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return entries.filter((entry) => {
    if (filters.status && entry.status !== filters.status) {
      return false;
    }

    if (filters.kind && entry.kind !== filters.kind) {
      return false;
    }

    if (
      filters.topicId &&
      !entry.topics.some((topic) => topic.id === filters.topicId)
    ) {
      return false;
    }

    if (tokens.length > 0) {
      const haystack = [
        entry.title,
        entry.statement,
        entry.detail ?? "",
        entry.kind,
        ...entry.people,
        ...entry.topics.map((topic) => topic.name),
      ]
        .join(" ")
        .toLowerCase();

      if (!tokens.every((token) => haystack.includes(token))) {
        return false;
      }
    }

    return true;
  });
}

export function listKnowledgeKinds(db: AppDatabase): KnowledgeKind[] {
  return [
    ...new Set(
      db
        .select({ kind: knowledgeEntries.kind })
        .from(knowledgeEntries)
        .all()
        .map((row) => row.kind),
    ),
  ];
}

export function listKnowledgeTopics(db: AppDatabase): KnowledgeTopicView[] {
  const rows = db
    .select({
      id: topics.id,
      slug: topics.slug,
      name: topics.name,
    })
    .from(knowledgeEntryTopics)
    .innerJoin(topics, eq(knowledgeEntryTopics.topicId, topics.id))
    .all();
  const seen = new Map<number, KnowledgeTopicView>();

  for (const row of rows) {
    seen.set(row.id, row);
  }

  return [...seen.values()].sort((left, right) =>
    left.name.localeCompare(right.name),
  );
}
