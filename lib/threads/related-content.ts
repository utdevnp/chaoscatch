import { eq } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import {
  actionItems,
  decisions,
  plans,
  questions,
  threads,
  topics,
} from "../db/schema";
import type { ItemType } from "../meetings/item-types";
import type { MeetingTopicView } from "../meetings/read";
import { getThreadChain } from "./read";

type ItemReference = {
  meetingId: number;
  topicId: number | null;
};

function findItemReference(
  db: AppDatabase,
  type: ItemType,
  id: number,
): ItemReference | null {
  switch (type) {
    case "question":
      return (
        db
          .select({
            meetingId: questions.meetingId,
            topicId: questions.topicId,
          })
          .from(questions)
          .where(eq(questions.id, id))
          .get() ?? null
      );
    case "plan":
      return (
        db
          .select({ meetingId: plans.meetingId, topicId: plans.topicId })
          .from(plans)
          .where(eq(plans.id, id))
          .get() ?? null
      );
    case "decision":
      return (
        db
          .select({
            meetingId: decisions.meetingId,
            topicId: decisions.topicId,
          })
          .from(decisions)
          .where(eq(decisions.id, id))
          .get() ?? null
      );
    case "action":
      return (
        db
          .select({
            meetingId: actionItems.meetingId,
            topicId: actionItems.topicId,
          })
          .from(actionItems)
          .where(eq(actionItems.id, id))
          .get() ?? null
      );
  }
}

export type RelatedContentMeeting = {
  meetingId: number;
  title: string | null;
  meetingDate: string | null;
  createdAt: Date;
  effectiveDate: Date;
  dateIsFallback: boolean;
  topics: MeetingTopicView[];
};

export type ItemRelatedContentView = {
  conversation: {
    id: number;
    title: string;
  } | null;
  current: {
    type: ItemType;
    id: number;
    meetingId: number;
    topicId: number | null;
    topicSlug: string | null;
    topicName: string | null;
  };
  meetings: RelatedContentMeeting[];
};

export function getItemRelatedContent(
  db: AppDatabase,
  type: ItemType,
  id: number,
): ItemRelatedContentView | null {
  const item = findItemReference(db, type, id);

  if (!item) {
    return null;
  }

  const current = {
    type,
    id,
    meetingId: item.meetingId,
    topicId: null as number | null,
    topicSlug: null as string | null,
    topicName: null as string | null,
  };

  if (item.topicId === null) {
    return { conversation: null, current, meetings: [] };
  }

  const topic = db
    .select({
      id: topics.id,
      slug: topics.slug,
      name: topics.name,
      threadId: topics.threadId,
    })
    .from(topics)
    .where(eq(topics.id, item.topicId))
    .get();

  if (!topic) {
    return { conversation: null, current, meetings: [] };
  }

  current.topicId = topic.id;
  current.topicSlug = topic.slug;
  current.topicName = topic.name;

  const thread = db
    .select({ id: threads.id, title: threads.title })
    .from(threads)
    .where(eq(threads.id, topic.threadId))
    .get();

  if (!thread) {
    return { conversation: null, current, meetings: [] };
  }

  const chain = getThreadChain(db, topic.threadId);
  const meetings: RelatedContentMeeting[] = (chain?.events ?? [])
    .filter((event) => event.kind === "discussion")
    .map((event) => ({
      meetingId: event.meeting.id,
      title: event.meeting.title,
      meetingDate: event.meeting.meetingDate,
      createdAt: event.meeting.createdAt,
      effectiveDate: event.meeting.effectiveDate,
      dateIsFallback: event.meeting.dateIsFallback,
      topics: event.topics,
    }));

  return {
    conversation: { id: thread.id, title: thread.title },
    current,
    meetings,
  };
}
