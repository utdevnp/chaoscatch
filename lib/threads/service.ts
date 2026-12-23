import { and, count, eq, ne } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import {
  threadSuggestions,
  threads,
  topics,
  type ThreadLinkConfidence,
  type ThreadLinkSource,
} from "../db/schema";

export type ThreadErrorCode =
  | "THREAD_NOT_FOUND"
  | "TOPIC_NOT_FOUND"
  | "SUGGESTION_NOT_FOUND"
  | "SUGGESTION_ALREADY_RESOLVED"
  | "INVALID_THREAD_MOVE";

export class ThreadError extends Error {
  readonly code: ThreadErrorCode;

  constructor(code: ThreadErrorCode, message: string) {
    super(message);
    this.name = "ThreadError";
    this.code = code;
  }
}

export function renameThread(
  db: AppDatabase,
  threadId: number,
  title: string,
  now: Date = new Date(),
): void {
  const trimmed = title.trim();

  if (!trimmed) {
    throw new ThreadError(
      "INVALID_THREAD_MOVE",
      "A conversation title is required.",
    );
  }

  const existing = db
    .select({ id: threads.id })
    .from(threads)
    .where(eq(threads.id, threadId))
    .get();

  if (!existing) {
    throw new ThreadError("THREAD_NOT_FOUND", "Conversation not found.");
  }

  db.update(threads)
    .set({ title: trimmed.slice(0, 160), updatedAt: now })
    .where(eq(threads.id, threadId))
    .run();
}

function applyTopicMove(
  tx: AppDatabase,
  topic: { id: number; threadId: number },
  targetThreadId: number,
  source: ThreadLinkSource,
  confidence: ThreadLinkConfidence | null,
  reason: string | null,
  now: Date,
  preserveSuggestionId?: number,
): boolean {
  if (topic.threadId === targetThreadId) {
    return false;
  }

  const targetThread = tx
    .select({ id: threads.id })
    .from(threads)
    .where(eq(threads.id, targetThreadId))
    .get();

  if (!targetThread) {
    throw new ThreadError("THREAD_NOT_FOUND", "Conversation not found.");
  }

  tx.update(topics)
    .set({
      threadId: targetThreadId,
      threadLinkSource: source,
      threadLinkConfidence: confidence,
      threadLinkReason: reason,
      threadLinkedAt: now,
    })
    .where(eq(topics.id, topic.id))
    .run();

  const pendingForTopic = preserveSuggestionId
    ? and(
        eq(threadSuggestions.topicId, topic.id),
        eq(threadSuggestions.status, "pending"),
        ne(threadSuggestions.id, preserveSuggestionId),
      )
    : and(
        eq(threadSuggestions.topicId, topic.id),
        eq(threadSuggestions.status, "pending"),
      );
  tx.delete(threadSuggestions).where(pendingForTopic).run();

  const remainingInSource = tx
    .select({ count: count() })
    .from(topics)
    .where(eq(topics.threadId, topic.threadId))
    .get()?.count;

  if (Number(remainingInSource ?? 0) === 0) {
    tx.delete(threads).where(eq(threads.id, topic.threadId)).run();
  }

  tx.update(threads)
    .set({ updatedAt: now })
    .where(eq(threads.id, targetThreadId))
    .run();

  return true;
}

export function moveTopicToThread(
  db: AppDatabase,
  topicId: number,
  targetThreadId: number,
  metadata: {
    source: ThreadLinkSource;
    confidence?: ThreadLinkConfidence | null;
    reason?: string | null;
  },
  now: Date = new Date(),
): boolean {
  return db.transaction((tx) => {
    const topic = tx
      .select({ id: topics.id, threadId: topics.threadId })
      .from(topics)
      .where(eq(topics.id, topicId))
      .get();

    if (!topic) {
      throw new ThreadError("TOPIC_NOT_FOUND", "Topic not found.");
    }

    return applyTopicMove(
      tx,
      topic,
      targetThreadId,
      metadata.source,
      metadata.confidence ?? null,
      metadata.reason ?? null,
      now,
    );
  });
}

export function splitTopicToNewThread(
  db: AppDatabase,
  topicId: number,
  now: Date = new Date(),
): number {
  return db.transaction((tx) => {
    const topic = tx
      .select({ id: topics.id, name: topics.name, threadId: topics.threadId })
      .from(topics)
      .where(eq(topics.id, topicId))
      .get();

    if (!topic) {
      throw new ThreadError("TOPIC_NOT_FOUND", "Topic not found.");
    }

    const newThread = tx
      .insert(threads)
      .values({
        title: topic.name,
        description: null,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: threads.id })
      .get();
    applyTopicMove(
      tx,
      topic,
      newThread.id,
      "manual",
      null,
      "Split into a separate conversation.",
      now,
    );
    return newThread.id;
  });
}

export function createThreadSuggestion(
  db: AppDatabase,
  topicId: number,
  suggestedThreadId: number,
  confidence: ThreadLinkConfidence,
  reason: string,
  now: Date = new Date(),
): void {
  db.transaction((tx) => {
    tx.delete(threadSuggestions)
      .where(
        and(
          eq(threadSuggestions.topicId, topicId),
          eq(threadSuggestions.status, "pending"),
        ),
      )
      .run();
    tx.insert(threadSuggestions)
      .values({
        topicId,
        suggestedThreadId,
        confidence,
        reason: reason.slice(0, 2_000),
        status: "pending",
        createdAt: now,
        resolvedAt: null,
      })
      .run();
  });
}

export function clearPendingThreadSuggestions(
  db: AppDatabase,
  topicIds: number[],
): void {
  if (topicIds.length === 0) {
    return;
  }

  db.transaction((tx) => {
    for (const topicId of topicIds) {
      tx.delete(threadSuggestions)
        .where(
          and(
            eq(threadSuggestions.topicId, topicId),
            eq(threadSuggestions.status, "pending"),
          ),
        )
        .run();
    }
  });
}

export function resolveThreadSuggestion(
  db: AppDatabase,
  suggestionId: number,
  decision: "confirm" | "reject",
  now: Date = new Date(),
): void {
  db.transaction((tx) => {
    const suggestion = tx
      .select()
      .from(threadSuggestions)
      .where(eq(threadSuggestions.id, suggestionId))
      .get();

    if (!suggestion) {
      throw new ThreadError(
        "SUGGESTION_NOT_FOUND",
        "Conversation link suggestion not found.",
      );
    }

    if (suggestion.status !== "pending") {
      throw new ThreadError(
        "SUGGESTION_ALREADY_RESOLVED",
        "This conversation link suggestion has already been resolved.",
      );
    }

    if (decision === "reject") {
      tx.update(threadSuggestions)
        .set({ status: "rejected", resolvedAt: now })
        .where(eq(threadSuggestions.id, suggestionId))
        .run();
      return;
    }

    const topic = tx
      .select({ id: topics.id, threadId: topics.threadId })
      .from(topics)
      .where(eq(topics.id, suggestion.topicId))
      .get();

    if (!topic) {
      throw new ThreadError("TOPIC_NOT_FOUND", "Topic not found.");
    }

    const targetThread = tx
      .select({ id: threads.id })
      .from(threads)
      .where(eq(threads.id, suggestion.suggestedThreadId))
      .get();

    if (!targetThread || targetThread.id === topic.threadId) {
      throw new ThreadError(
        "INVALID_THREAD_MOVE",
        "The suggested conversation is no longer available.",
      );
    }

    tx.update(threadSuggestions)
      .set({ status: "confirmed", resolvedAt: now })
      .where(eq(threadSuggestions.id, suggestionId))
      .run();
    applyTopicMove(
      tx,
      topic,
      suggestion.suggestedThreadId,
      "manual",
      suggestion.confidence,
      `Confirmed conversation link: ${suggestion.reason}`,
      now,
      suggestionId,
    );
  });
}
