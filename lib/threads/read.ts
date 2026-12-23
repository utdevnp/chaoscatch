import { asc, eq, inArray } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import {
  meetingTopics,
  meetings,
  threadSuggestions,
  threads,
  topics,
  type MeetingStatus,
  type ThreadLinkConfidence,
  type ThreadLinkSource,
} from "../db/schema";
import {
  getMeetingDetail,
  listMeetings,
  type MeetingTopicView,
} from "../meetings/read";

export type ThreadIndexEntry = {
  id: number;
  title: string;
  description: string | null;
  topicNames: string[];
  topicCount: number;
  meetingCount: number;
  firstDiscussedAt: Date;
  lastDiscussedAt: Date;
};

export type ThreadSuggestionView = {
  id: number;
  topicId: number;
  topicName: string;
  topicSlug: string;
  currentThreadId: number;
  currentThreadTitle: string;
  suggestedThreadId: number;
  suggestedThreadTitle: string;
  confidence: "high" | "medium" | "low";
  reason: string;
  createdAt: Date;
};

export type ChainMeeting = {
  id: number;
  title: string | null;
  meetingDate: string | null;
  createdAt: Date;
  effectiveDate: Date;
  status: MeetingStatus;
  dateIsFallback: boolean;
};

export type ThreadChainEvent =
  | {
      kind: "discussion";
      meeting: ChainMeeting;
      topics: MeetingTopicView[];
      position: "first" | "continued" | "resumed";
      gapBefore: number;
    }
  | {
      kind: "gap";
      meeting: ChainMeeting;
    }
  | {
      kind: "not_analyzed";
      meeting: ChainMeeting;
    };

export type ThreadChainView = {
  thread: {
    id: number;
    title: string;
    description: string | null;
  };
  topics: {
    id: number;
    slug: string;
    name: string;
    linkSource: ThreadLinkSource;
    linkConfidence: ThreadLinkConfidence | null;
    linkReason: string | null;
  }[];
  events: ThreadChainEvent[];
  summary: {
    discussionCount: number;
    gapCount: number;
    resumedCount: number;
    firstDiscussedAt: Date;
    lastDiscussedAt: Date;
    quietReadyMeetings: number;
  };
};

export function listThreads(db: AppDatabase): ThreadIndexEntry[] {
  const rows = db
    .select({
      threadId: threads.id,
      title: threads.title,
      description: threads.description,
      topicId: topics.id,
      topicName: topics.name,
      meetingId: meetings.id,
      meetingDate: meetings.meetingDate,
      meetingCreatedAt: meetings.createdAt,
    })
    .from(threads)
    .innerJoin(topics, eq(topics.threadId, threads.id))
    .innerJoin(meetingTopics, eq(meetingTopics.topicId, topics.id))
    .innerJoin(meetings, eq(meetingTopics.meetingId, meetings.id))
    .where(eq(meetings.status, "ready"))
    .all();
  const entries = new Map<
    number,
    {
      id: number;
      title: string;
      description: string | null;
      topicNames: Set<string>;
      topicIds: Set<number>;
      meetingIds: Set<number>;
      firstDiscussedAt: Date;
      lastDiscussedAt: Date;
    }
  >();

  for (const row of rows) {
    const effectiveDate = effectiveDateFor(
      row.meetingDate,
      row.meetingCreatedAt,
    );
    let entry = entries.get(row.threadId);

    if (!entry) {
      entry = {
        id: row.threadId,
        title: row.title,
        description: row.description,
        topicNames: new Set(),
        topicIds: new Set(),
        meetingIds: new Set(),
        firstDiscussedAt: effectiveDate,
        lastDiscussedAt: effectiveDate,
      };
      entries.set(row.threadId, entry);
    }

    entry.topicNames.add(row.topicName);
    entry.topicIds.add(row.topicId);
    entry.meetingIds.add(row.meetingId);

    if (effectiveDate.getTime() < entry.firstDiscussedAt.getTime()) {
      entry.firstDiscussedAt = effectiveDate;
    }

    if (effectiveDate.getTime() > entry.lastDiscussedAt.getTime()) {
      entry.lastDiscussedAt = effectiveDate;
    }
  }

  return [...entries.values()]
    .map((entry) => ({
      id: entry.id,
      title: entry.title,
      description: entry.description,
      topicNames: [...entry.topicNames],
      topicCount: entry.topicIds.size,
      meetingCount: entry.meetingIds.size,
      firstDiscussedAt: entry.firstDiscussedAt,
      lastDiscussedAt: entry.lastDiscussedAt,
    }))
    .sort(
      (left, right) =>
        right.lastDiscussedAt.getTime() - left.lastDiscussedAt.getTime() ||
        left.title.localeCompare(right.title),
    );
}

function effectiveDateFor(
  meetingDate: string | null,
  createdAt: Date,
): Date {
  if (meetingDate && /^\d{4}-\d{2}-\d{2}$/.test(meetingDate)) {
    const date = new Date(`${meetingDate}T00:00:00.000Z`);

    if (!Number.isNaN(date.getTime())) {
      return date;
    }
  }

  return createdAt;
}

export function listPendingThreadSuggestions(
  db: AppDatabase,
): ThreadSuggestionView[] {
  const rows = db
    .select({
      id: threadSuggestions.id,
      topicId: topics.id,
      topicName: topics.name,
      topicSlug: topics.slug,
      currentThreadId: topics.threadId,
      suggestedThreadId: threads.id,
      suggestedThreadTitle: threads.title,
      confidence: threadSuggestions.confidence,
      reason: threadSuggestions.reason,
      createdAt: threadSuggestions.createdAt,
    })
    .from(threadSuggestions)
    .innerJoin(topics, eq(threadSuggestions.topicId, topics.id))
    .innerJoin(threads, eq(threadSuggestions.suggestedThreadId, threads.id))
    .where(eq(threadSuggestions.status, "pending"))
    .orderBy(asc(threadSuggestions.createdAt), asc(threadSuggestions.id))
    .all();
  const titles = new Map(
    db
      .select({ id: threads.id, title: threads.title })
      .from(threads)
      .all()
      .map((thread) => [thread.id, thread.title]),
  );

  return rows.map((row) => ({
    ...row,
    currentThreadTitle:
      titles.get(row.currentThreadId) ?? "Unknown conversation",
  }));
}

export function getThreadChain(
  db: AppDatabase,
  threadId: number,
): ThreadChainView | null {
  const thread = db
    .select({
      id: threads.id,
      title: threads.title,
      description: threads.description,
    })
    .from(threads)
    .where(eq(threads.id, threadId))
    .get();

  if (!thread) {
    return null;
  }

  const threadTopics = db
    .select({
      id: topics.id,
      slug: topics.slug,
      name: topics.name,
      linkSource: topics.threadLinkSource,
      linkConfidence: topics.threadLinkConfidence,
      linkReason: topics.threadLinkReason,
    })
    .from(topics)
    .where(eq(topics.threadId, threadId))
    .all();

  if (threadTopics.length === 0) {
    return null;
  }

  const memberIds = new Set(threadTopics.map((topic) => topic.id));
  const presenceRows = db
    .select({
      meetingId: meetingTopics.meetingId,
      topicId: meetingTopics.topicId,
    })
    .from(meetingTopics)
    .where(inArray(meetingTopics.topicId, [...memberIds]))
    .all();
  const presentByMeeting = new Map<number, Set<number>>();

  for (const row of presenceRows) {
    const set = presentByMeeting.get(row.meetingId) ?? new Set<number>();
    set.add(row.topicId);
    presentByMeeting.set(row.meetingId, set);
  }

  const orderedMeetings = listMeetings(db).sort(
    (left, right) =>
      left.effectiveDate.getTime() - right.effectiveDate.getTime() ||
      left.createdAt.getTime() - right.createdAt.getTime() ||
      left.id - right.id,
  );
  const firstIndex = orderedMeetings.findIndex(
    (meeting) =>
      meeting.status === "ready" && presentByMeeting.has(meeting.id),
  );

  if (firstIndex === -1) {
    return null;
  }

  const events: ThreadChainEvent[] = [];
  let seenDiscussion = false;
  let gapBefore = 0;
  let discussionCount = 0;
  let gapCount = 0;
  let resumedCount = 0;
  let firstDiscussedAt: Date | null = null;
  let lastDiscussedAt: Date | null = null;

  for (const meeting of orderedMeetings.slice(firstIndex)) {
    const chainMeeting: ChainMeeting = {
      id: meeting.id,
      title: meeting.title,
      meetingDate: meeting.meetingDate,
      createdAt: meeting.createdAt,
      effectiveDate: meeting.effectiveDate,
      status: meeting.status,
      dateIsFallback: !meeting.meetingDate,
    };

    if (meeting.status !== "ready") {
      events.push({ kind: "not_analyzed", meeting: chainMeeting });
      continue;
    }

    const presentIds = presentByMeeting.get(meeting.id);

    if (!presentIds) {
      if (seenDiscussion) {
        gapBefore += 1;
        gapCount += 1;
        events.push({ kind: "gap", meeting: chainMeeting });
      }
      continue;
    }

    const detail = getMeetingDetail(db, meeting.id);
    const matchingTopics = (detail?.topics ?? []).filter((topic) =>
      presentIds.has(topic.id),
    );
    const position: "first" | "continued" | "resumed" = !seenDiscussion
      ? "first"
      : gapBefore > 0
        ? "resumed"
        : "continued";

    if (position === "resumed") {
      resumedCount += 1;
    }

    events.push({
      kind: "discussion",
      meeting: chainMeeting,
      topics: matchingTopics,
      position,
      gapBefore,
    });
    seenDiscussion = true;
    discussionCount += 1;
    gapBefore = 0;
    firstDiscussedAt ??= meeting.effectiveDate;
    lastDiscussedAt = meeting.effectiveDate;
  }

  if (!firstDiscussedAt || !lastDiscussedAt) {
    return null;
  }

  return {
    thread,
    topics: threadTopics,
    events,
    summary: {
      discussionCount,
      gapCount,
      resumedCount,
      firstDiscussedAt,
      lastDiscussedAt,
      quietReadyMeetings: gapBefore,
    },
  };
}
