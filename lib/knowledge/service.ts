import { eq } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import {
  actionItems,
  decisions,
  knowledgeEntries,
  knowledgeEntryTopics,
  knowledgeSources,
  plans,
  questions,
  type KnowledgeKind,
  type KnowledgeSourceType,
} from "../db/schema";
import type { GroundedKnowledge, GroundedSource } from "./grounding";
import { computeConfidence } from "./scoring";

export type KnowledgeErrorCode =
  | "KNOWLEDGE_NOT_FOUND"
  | "INVALID_KNOWLEDGE_MERGE"
  | "SOURCE_NOT_FOUND";

export class KnowledgeError extends Error {
  readonly code: KnowledgeErrorCode;

  constructor(code: KnowledgeErrorCode, message: string) {
    super(message);
    this.name = "KnowledgeError";
    this.code = code;
  }
}

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

function normalizePeople(people: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const person of people) {
    const name = person.trim();
    const key = name.toLowerCase();

    if (name && !seen.has(key)) {
      seen.add(key);
      result.push(name);
    }
  }

  return result;
}

type EditableKnowledge = {
  kind: KnowledgeKind;
  title: string;
  statement: string;
  detail: string | null;
  people: string[];
};

function findDuplicate(
  db: AppDatabase,
  kind: KnowledgeKind,
  statement: string,
  title: string,
): number | null {
  const statementKey = normalizeText(statement);
  const titleKey = normalizeText(title);
  const rows = db
    .select({
      id: knowledgeEntries.id,
      statement: knowledgeEntries.statement,
      title: knowledgeEntries.title,
    })
    .from(knowledgeEntries)
    .where(eq(knowledgeEntries.kind, kind))
    .all();

  for (const row of rows) {
    if (
      normalizeText(row.statement) === statementKey ||
      normalizeText(row.title) === titleKey
    ) {
      return row.id;
    }
  }

  return null;
}

function insertSources(
  tx: AppDatabase,
  entryId: number,
  sources: GroundedSource[],
): void {
  sources.forEach((source, index) => {
    tx.insert(knowledgeSources)
      .values({
        entryId,
        meetingId: source.meetingId,
        topicId: source.topicId,
        itemType: source.itemType,
        itemId: source.itemId,
        quote: source.quote,
        source: source.source,
        speaker: source.speaker,
        timestamp: source.timestamp,
        saidBy: source.saidBy,
        owner: source.owner,
        position: index,
      })
      .run();
  });
}

function insertEntryTopics(
  tx: AppDatabase,
  entryId: number,
  sources: GroundedSource[],
): void {
  const topicIds = new Set(
    sources
      .map((source) => source.topicId)
      .filter((id): id is number => id !== null),
  );

  for (const topicId of topicIds) {
    tx.insert(knowledgeEntryTopics)
      .values({ entryId, topicId })
      .onConflictDoNothing()
      .run();
  }
}

export function createKnowledgeDraft(
  db: AppDatabase,
  grounded: GroundedKnowledge,
  now: Date = new Date(),
): number | null {
  const duplicateId = findDuplicate(
    db,
    grounded.kind,
    grounded.statement,
    grounded.title,
  );

  if (duplicateId !== null) {
    return null;
  }

  const people = normalizePeople(grounded.people);
  const score = computeConfidence(grounded.sources, "draft");
  const entryId = db.transaction((tx) => {
    const inserted = tx
      .insert(knowledgeEntries)
      .values({
        kind: grounded.kind,
        title: grounded.title.trim(),
        statement: grounded.statement.trim(),
        detail: grounded.detail,
        status: "draft",
        source: "ai",
        confidence: score.confidence,
        confidenceTier: score.tier,
        confidenceBreakdown: score.breakdown,
        people,
        createdAt: now,
        updatedAt: now,
        reviewedAt: null,
      })
      .returning({ id: knowledgeEntries.id })
      .get();
    insertSources(tx, inserted.id, grounded.sources);
    insertEntryTopics(tx, inserted.id, grounded.sources);
    return inserted.id;
  });

  return entryId;
}

export function recomputeKnowledgeEntry(
  db: AppDatabase,
  entryId: number,
  now: Date = new Date(),
): void {
  const entry = db
    .select({
      status: knowledgeEntries.status,
    })
    .from(knowledgeEntries)
    .where(eq(knowledgeEntries.id, entryId))
    .get();

  if (!entry) {
    throw new KnowledgeError("KNOWLEDGE_NOT_FOUND", "Knowledge not found.");
  }

  const sources = db
    .select({
      meetingId: knowledgeSources.meetingId,
      source: knowledgeSources.source,
      speaker: knowledgeSources.speaker,
      saidBy: knowledgeSources.saidBy,
      owner: knowledgeSources.owner,
    })
    .from(knowledgeSources)
    .where(eq(knowledgeSources.entryId, entryId))
    .all();
  const score = computeConfidence(
    sources.map((source) => ({
      meetingId: source.meetingId,
      source: source.source as KnowledgeSourceType,
      speaker: source.speaker,
      saidBy: source.saidBy,
      owner: source.owner,
    })),
    entry.status,
  );

  db.update(knowledgeEntries)
    .set({
      confidence: score.confidence,
      confidenceTier: score.tier,
      confidenceBreakdown: score.breakdown,
      updatedAt: now,
    })
    .where(eq(knowledgeEntries.id, entryId))
    .run();
}

export function approveKnowledge(
  db: AppDatabase,
  entryId: number,
  now: Date = new Date(),
): void {
  const entry = db
    .select({ id: knowledgeEntries.id })
    .from(knowledgeEntries)
    .where(eq(knowledgeEntries.id, entryId))
    .get();

  if (!entry) {
    throw new KnowledgeError("KNOWLEDGE_NOT_FOUND", "Knowledge not found.");
  }

  db.transaction((tx) => {
    tx.update(knowledgeEntries)
      .set({ status: "reviewed", reviewedAt: now, updatedAt: now })
      .where(eq(knowledgeEntries.id, entryId))
      .run();
  });
  recomputeKnowledgeEntry(db, entryId, now);
}

export function rejectKnowledge(
  db: AppDatabase,
  entryId: number,
): void {
  const entry = db
    .select({ id: knowledgeEntries.id })
    .from(knowledgeEntries)
    .where(eq(knowledgeEntries.id, entryId))
    .get();

  if (!entry) {
    throw new KnowledgeError("KNOWLEDGE_NOT_FOUND", "Knowledge not found.");
  }

  db.delete(knowledgeEntries).where(eq(knowledgeEntries.id, entryId)).run();
}

export function editKnowledge(
  db: AppDatabase,
  entryId: number,
  patch: EditableKnowledge,
  now: Date = new Date(),
): void {
  const entry = db
    .select({ id: knowledgeEntries.id })
    .from(knowledgeEntries)
    .where(eq(knowledgeEntries.id, entryId))
    .get();

  if (!entry) {
    throw new KnowledgeError("KNOWLEDGE_NOT_FOUND", "Knowledge not found.");
  }

  db.transaction((tx) => {
    tx.update(knowledgeEntries)
      .set({
        kind: patch.kind,
        title: patch.title.trim(),
        statement: patch.statement.trim(),
        detail: patch.detail,
        people: normalizePeople(patch.people),
        updatedAt: now,
      })
      .where(eq(knowledgeEntries.id, entryId))
      .run();
  });
  recomputeKnowledgeEntry(db, entryId, now);
}

export function mergeKnowledge(
  db: AppDatabase,
  sourceId: number,
  targetId: number,
  now: Date = new Date(),
): void {
  if (sourceId === targetId) {
    throw new KnowledgeError(
      "INVALID_KNOWLEDGE_MERGE",
      "Choose a different target to merge into.",
    );
  }

  db.transaction((tx) => {
    const source = tx
      .select({ id: knowledgeEntries.id })
      .from(knowledgeEntries)
      .where(eq(knowledgeEntries.id, sourceId))
      .get();
    const target = tx
      .select({ id: knowledgeEntries.id })
      .from(knowledgeEntries)
      .where(eq(knowledgeEntries.id, targetId))
      .get();

    if (!source || !target) {
      throw new KnowledgeError(
        "KNOWLEDGE_NOT_FOUND",
        "Knowledge not found.",
      );
    }

    tx.update(knowledgeSources)
      .set({ entryId: targetId })
      .where(eq(knowledgeSources.entryId, sourceId))
      .run();

    const sourceTopics = tx
      .select({ topicId: knowledgeEntryTopics.topicId })
      .from(knowledgeEntryTopics)
      .where(eq(knowledgeEntryTopics.entryId, sourceId))
      .all();

    for (const topic of sourceTopics) {
      tx.insert(knowledgeEntryTopics)
        .values({ entryId: targetId, topicId: topic.topicId })
        .onConflictDoNothing()
        .run();
    }

    tx.delete(knowledgeEntries).where(eq(knowledgeEntries.id, sourceId)).run();
  });
  recomputeKnowledgeEntry(db, targetId, now);
}

function updateItemCitation(
  db: AppDatabase,
  itemType: "question" | "plan" | "decision" | "action",
  itemId: number,
  quote: string,
  speaker: string | null,
  timestamp: string | null,
): void {
  const normalizedQuote = normalizeText(quote);

  switch (itemType) {
    case "question": {
      const item = db
        .select()
        .from(questions)
        .where(eq(questions.id, itemId))
        .get();
      if (!item) return;
      const citations = item.citations.map((citation) =>
        normalizeText(citation.quote) === normalizedQuote ||
        normalizeText(citation.quote).includes(normalizedQuote)
          ? { ...citation, speaker, timestamp }
          : citation,
      );
      db.update(questions)
        .set({ citations })
        .where(eq(questions.id, itemId))
        .run();
      return;
    }
    case "plan": {
      const item = db
        .select()
        .from(plans)
        .where(eq(plans.id, itemId))
        .get();
      if (!item) return;
      const citations = item.citations.map((citation) =>
        normalizeText(citation.quote) === normalizedQuote ||
        normalizeText(citation.quote).includes(normalizedQuote)
          ? { ...citation, speaker, timestamp }
          : citation,
      );
      db.update(plans)
        .set({ citations })
        .where(eq(plans.id, itemId))
        .run();
      return;
    }
    case "decision": {
      const item = db
        .select()
        .from(decisions)
        .where(eq(decisions.id, itemId))
        .get();
      if (!item) return;
      const citations = item.citations.map((citation) =>
        normalizeText(citation.quote) === normalizedQuote ||
        normalizeText(citation.quote).includes(normalizedQuote)
          ? { ...citation, speaker, timestamp }
          : citation,
      );
      db.update(decisions)
        .set({ citations })
        .where(eq(decisions.id, itemId))
        .run();
      return;
    }
    case "action": {
      const item = db
        .select()
        .from(actionItems)
        .where(eq(actionItems.id, itemId))
        .get();
      if (!item) return;
      const citations = item.citations.map((citation) =>
        normalizeText(citation.quote) === normalizedQuote ||
        normalizeText(citation.quote).includes(normalizedQuote)
          ? { ...citation, speaker, timestamp }
          : citation,
      );
      db.update(actionItems)
        .set({ citations })
        .where(eq(actionItems.id, itemId))
        .run();
      return;
    }
  }
}

export function setSourceAttribution(
  db: AppDatabase,
  sourceId: number,
  speaker: string | null,
  timestamp: string | null,
  now: Date = new Date(),
): void {
  const source = db
    .select({
      id: knowledgeSources.id,
      entryId: knowledgeSources.entryId,
      itemType: knowledgeSources.itemType,
      itemId: knowledgeSources.itemId,
      quote: knowledgeSources.quote,
    })
    .from(knowledgeSources)
    .where(eq(knowledgeSources.id, sourceId))
    .get();

  if (!source) {
    throw new KnowledgeError("SOURCE_NOT_FOUND", "Source not found.");
  }

  db.update(knowledgeSources)
    .set({
      speaker: speaker?.trim() ? speaker.trim() : null,
      timestamp: timestamp?.trim() ? timestamp.trim() : null,
    })
    .where(eq(knowledgeSources.id, sourceId))
    .run();

  if (source.itemType && source.itemId) {
    updateItemCitation(
      db,
      source.itemType,
      source.itemId,
      source.quote,
      speaker?.trim() ? speaker.trim() : null,
      timestamp?.trim() ? timestamp.trim() : null,
    );
  }

  recomputeKnowledgeEntry(db, source.entryId, now);
}
