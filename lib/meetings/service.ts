import { and, eq, inArray, lt, or } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import {
  actionItems,
  categories,
  decisions,
  meetingTopics,
  meetings,
  plans,
  questions,
  threads,
  topics,
} from "../db/schema";
import { listCategories } from "../categories/read";
import type { MeetingInput } from "./contracts";
import {
  EXTRACTION_FAILURE_MESSAGES,
  ExtractionError,
  type ExtractionFailureKind,
} from "./errors";
import {
  prepareExtraction,
  type PreparedExtraction,
} from "./prepare";
import type { MeetingExtractor } from "./extractor";

export const STALE_PROCESSING_MS = 5 * 60_000;

export type MeetingFailure = {
  kind: ExtractionFailureKind;
  message: string;
};

export type ExtractionServiceDeps = {
  db: AppDatabase;
  extractor: MeetingExtractor;
  now?: () => Date;
};

export type CreateMeetingResult =
  | { meetingId: number; ok: true }
  | { meetingId: number; ok: false; failure: MeetingFailure };

export type RetryMeetingResult =
  | { status: "not_found" }
  | { status: "conflict" }
  | { status: "completed"; meetingId: number }
  | {
      status: "failed";
      meetingId: number;
      failure: MeetingFailure;
    };

function failureFor(error: unknown): MeetingFailure {
  let kind: ExtractionFailureKind;

  if (error instanceof ExtractionError) {
    kind = error.code;
  } else {
    kind = "internal";
  }

  return { kind, message: EXTRACTION_FAILURE_MESSAGES[kind] };
}

function logFailure(meetingId: number, failure: MeetingFailure, error: unknown) {
  console.error("[meetings] extraction failed", {
    meetingId,
    kind: failure.kind,
    errorName: error instanceof Error ? error.name : "unknown",
  });
}

function markFailed(
  db: AppDatabase,
  meetingId: number,
  message: string,
  now: Date,
) {
  db.update(meetings)
    .set({
      status: "failed",
      errorMessage: message,
      updatedAt: now,
    })
    .where(eq(meetings.id, meetingId))
    .run();
}

function mapTopicId(
  topicIds: Map<string, number>,
  topicSlug: string | null,
): number | null {
  return topicSlug === null ? null : (topicIds.get(topicSlug) ?? null);
}

/**
 * Replaces all extraction rows for a meeting inside a single transaction. The
 * caller is responsible for having claimed the meeting as `processing`.
 */
export function persistExtraction(
  db: AppDatabase,
  meetingId: number,
  extraction: PreparedExtraction,
  now: Date,
) {
  db.transaction((tx) => {
    tx.delete(questions).where(eq(questions.meetingId, meetingId)).run();
    tx.delete(plans).where(eq(plans.meetingId, meetingId)).run();
    tx.delete(decisions).where(eq(decisions.meetingId, meetingId)).run();
    tx.delete(actionItems).where(eq(actionItems.meetingId, meetingId)).run();
    tx.delete(meetingTopics)
      .where(eq(meetingTopics.meetingId, meetingId))
      .run();

    const topicIds = new Map<string, number>();
    const categoryRows = tx.select().from(categories).all();
    const categoryById = new Map(
      categoryRows.map((category) => [category.id, category]),
    );
    const fallbackCategory = categoryRows.find((category) => category.isFallback);

    if (!fallbackCategory) {
      throw new Error("The Uncategorized fallback category is missing.");
    }

    if (extraction.topics.length > 0) {
      const slugs = extraction.topics.map((topic) => topic.slug);
      const existingRows = tx
        .select({
          id: topics.id,
          slug: topics.slug,
          categoryId: topics.categoryId,
          categorySource: topics.categorySource,
        })
        .from(topics)
        .where(inArray(topics.slug, slugs))
        .all();
      const existingTopics = new Map(
        existingRows.map((topic) => [topic.slug, topic]),
      );

      for (const topic of extraction.topics) {
        const existing = existingTopics.get(topic.slug);
        const suggested =
          topic.suggestedCategoryId === null
            ? null
            : (categoryById.get(topic.suggestedCategoryId) ?? null);
        const usableSuggestion =
          suggested && !suggested.isFallback ? suggested : null;

        if (!existing) {
          const thread = tx
            .insert(threads)
            .values({
              title: topic.name,
              description: null,
              createdAt: now,
              updatedAt: now,
            })
            .returning({ id: threads.id })
            .get();

          tx.insert(topics)
            .values({
              slug: topic.slug,
              name: topic.name,
              threadId: thread.id,
              threadLinkSource: "initial",
              threadLinkConfidence: null,
              threadLinkReason: null,
              threadLinkedAt: now,
              categoryId: usableSuggestion?.id ?? fallbackCategory.id,
              categorySource: usableSuggestion ? "ai" : "fallback",
              categoryUpdatedAt: now,
              createdAt: now,
            })
            .run();
          continue;
        }

        if (
          existing.categorySource === "fallback" &&
          usableSuggestion &&
          existing.categoryId !== usableSuggestion.id
        ) {
          tx.update(topics)
            .set({
              categoryId: usableSuggestion.id,
              categorySource: "ai",
              categoryUpdatedAt: now,
            })
            .where(eq(topics.id, existing.id))
            .run();
        }
      }

      const topicRows = tx
        .select({ id: topics.id, slug: topics.slug })
        .from(topics)
        .where(inArray(topics.slug, slugs))
        .all();
      const existingTopicIds = new Map(
        topicRows.map((topic) => [topic.slug, topic.id]),
      );
      for (const [slug, id] of existingTopicIds) {
        topicIds.set(slug, id);
      }

      tx.insert(meetingTopics)
        .values(
          extraction.topics.map((topic, index) => ({
            meetingId,
            topicId: topicIds.get(topic.slug) ?? 0,
            summary: topic.summary,
            position: index,
          })),
        )
        .run();
    }

    const itemMetadata = (item: PreparedExtraction["questions"][number]) => ({
      text: item.text,
      saidBy: item.saidBy,
      owner: item.owner,
      dueDate: item.dueDate,
      involvedPeople: item.involvedPeople,
      isUrgent: item.urgent,
      urgencySource: "ai" as const,
      citations: item.citations,
    });

    if (extraction.questions.length > 0) {
      tx.insert(questions)
        .values(
          extraction.questions.map((item, index) => ({
            meetingId,
            topicId: mapTopicId(topicIds, item.topicSlug),
            ...itemMetadata(item),
            position: index,
          })),
        )
        .run();
    }

    if (extraction.plans.length > 0) {
      tx.insert(plans)
        .values(
          extraction.plans.map((item, index) => ({
            meetingId,
            topicId: mapTopicId(topicIds, item.topicSlug),
            ...itemMetadata(item),
            position: index,
          })),
        )
        .run();
    }

    if (extraction.decisions.length > 0) {
      tx.insert(decisions)
        .values(
          extraction.decisions.map((item, index) => ({
            meetingId,
            topicId: mapTopicId(topicIds, item.topicSlug),
            ...itemMetadata(item),
            rationale: item.rationale,
            position: index,
          })),
        )
        .run();
    }

    if (extraction.actionItems.length > 0) {
      tx.insert(actionItems)
        .values(
          extraction.actionItems.map((item, index) => ({
            meetingId,
            topicId: mapTopicId(topicIds, item.topicSlug),
            ...itemMetadata(item),
            source: item.source,
            position: index,
          })),
        )
        .run();
    }

    tx.update(meetings)
      .set({ status: "ready", errorMessage: null, updatedAt: now })
      .where(eq(meetings.id, meetingId))
      .run();
  });
}

async function runExtraction(
  meetingId: number,
  input: {
    transcript: string;
    tldrActions: string;
    meetingDate: string | null;
  },
  deps: ExtractionServiceDeps,
  now: Date,
): Promise<MeetingFailure | null> {
  let extracted;

  try {
    const categoryOptions = listCategories(deps.db).map((category) => ({
      id: category.id,
      name: category.name,
      description: category.description,
      isFallback: category.isFallback,
    }));

    extracted = await deps.extractor({
      transcript: input.transcript,
      tldrActions: input.tldrActions,
      meetingDate: input.meetingDate,
      categories: categoryOptions,
    });
  } catch (error) {
    const failure = failureFor(error);
    logFailure(meetingId, failure, error);
    markFailed(deps.db, meetingId, failure.message, now);
    return failure;
  }

  let prepared: PreparedExtraction;

  try {
    prepared = prepareExtraction(extracted);
  } catch (error) {
    const failure: MeetingFailure = {
      kind: "internal",
      message: EXTRACTION_FAILURE_MESSAGES.internal,
    };
    logFailure(meetingId, failure, error);
    markFailed(deps.db, meetingId, failure.message, now);
    return failure;
  }

  try {
    persistExtraction(deps.db, meetingId, prepared, now);
    return null;
  } catch (error) {
    const failure: MeetingFailure = {
      kind: "persistence",
      message: EXTRACTION_FAILURE_MESSAGES.persistence,
    };
    logFailure(meetingId, failure, error);
    markFailed(deps.db, meetingId, failure.message, now);
    return failure;
  }
}

export async function createMeeting(
  input: MeetingInput,
  deps: ExtractionServiceDeps,
): Promise<CreateMeetingResult> {
  const now = deps.now?.() ?? new Date();
  const meeting = deps.db
    .insert(meetings)
    .values({
      title: input.title,
      meetingDate: input.meetingDate,
      transcript: input.transcript,
      tldrActions: input.tldrActions,
      status: "processing",
      errorMessage: null,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: meetings.id })
    .get();

  const failure = await runExtraction(meeting.id, input, deps, now);

  return failure
    ? { meetingId: meeting.id, ok: false, failure }
    : { meetingId: meeting.id, ok: true };
}

export function isRetryEligible(
  meeting: { status: string; updatedAt: Date },
  now: Date = new Date(),
): boolean {
  if (meeting.status === "failed") {
    return true;
  }

  return (
    meeting.status === "processing" &&
    meeting.updatedAt.getTime() < now.getTime() - STALE_PROCESSING_MS
  );
}

export function updateMeetingDate(
  db: AppDatabase,
  meetingId: number,
  meetingDate: string | null,
  now: Date = new Date(),
): boolean {
  const existing = db
    .select({ id: meetings.id })
    .from(meetings)
    .where(eq(meetings.id, meetingId))
    .get();

  if (!existing) {
    return false;
  }

  db.update(meetings)
    .set({ meetingDate, updatedAt: now })
    .where(eq(meetings.id, meetingId))
    .run();

  return true;
}

export async function retryMeeting(
  meetingId: number,
  deps: ExtractionServiceDeps,
): Promise<RetryMeetingResult> {
  const now = deps.now?.() ?? new Date();
  const staleBefore = new Date(now.getTime() - STALE_PROCESSING_MS);
  const claimable = or(
    eq(meetings.status, "failed"),
    and(
      eq(meetings.status, "processing"),
      lt(meetings.updatedAt, staleBefore),
    ),
  );

  const claimed = deps.db
    .update(meetings)
    .set({ status: "processing", errorMessage: null, updatedAt: now })
    .where(and(eq(meetings.id, meetingId), claimable))
    .returning({
      id: meetings.id,
      transcript: meetings.transcript,
      tldrActions: meetings.tldrActions,
      meetingDate: meetings.meetingDate,
    })
    .get();

  if (!claimed) {
    const existing = deps.db
      .select({ id: meetings.id })
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .get();

    return existing ? { status: "conflict" } : { status: "not_found" };
  }

  const failure = await runExtraction(claimed.id, claimed, deps, now);

  return failure
    ? { status: "failed", meetingId: claimed.id, failure }
    : { status: "completed", meetingId: claimed.id };
}
