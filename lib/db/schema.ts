import { relations } from "drizzle-orm";
import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type { Citation } from "../meetings/contracts";

export const MEETING_STATUSES = ["processing", "ready", "failed"] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export const ACTION_SOURCES = ["tldr", "transcript", "both"] as const;
export type ActionSource = (typeof ACTION_SOURCES)[number];

export const CATEGORY_SOURCES = ["ai", "manual", "fallback"] as const;
export type CategorySource = (typeof CATEGORY_SOURCES)[number];

export const URGENCY_SOURCES = ["ai", "manual", "none"] as const;
export type UrgencySource = (typeof URGENCY_SOURCES)[number];

export const THREAD_LINK_CONFIDENCES = ["high", "medium", "low"] as const;
export type ThreadLinkConfidence =
  (typeof THREAD_LINK_CONFIDENCES)[number];

export const THREAD_SUGGESTION_STATUSES = [
  "pending",
  "confirmed",
  "rejected",
] as const;
export type ThreadSuggestionStatus =
  (typeof THREAD_SUGGESTION_STATUSES)[number];

export const THREAD_LINK_SOURCES = ["initial", "ai", "manual"] as const;
export type ThreadLinkSource = (typeof THREAD_LINK_SOURCES)[number];

export const KNOWLEDGE_KINDS = [
  "decision",
  "fact",
  "policy",
  "procedure",
  "risk",
  "term",
] as const;
export type KnowledgeKind = (typeof KNOWLEDGE_KINDS)[number];

export const KNOWLEDGE_STATUSES = ["draft", "reviewed"] as const;
export type KnowledgeStatus = (typeof KNOWLEDGE_STATUSES)[number];

export const KNOWLEDGE_SOURCES = ["ai", "manual"] as const;
export type KnowledgeSource = (typeof KNOWLEDGE_SOURCES)[number];

export const KNOWLEDGE_CONFIDENCE_TIERS = ["high", "medium", "low"] as const;
export type KnowledgeConfidenceTier =
  (typeof KNOWLEDGE_CONFIDENCE_TIERS)[number];

export const KNOWLEDGE_ITEM_TYPES = [
  "question",
  "plan",
  "decision",
  "action",
] as const;
export type KnowledgeItemType = (typeof KNOWLEDGE_ITEM_TYPES)[number];

export const KNOWLEDGE_SOURCE_TYPES = ["transcript", "tldr"] as const;
export type KnowledgeSourceType = (typeof KNOWLEDGE_SOURCE_TYPES)[number];

export const CONTRADICTION_STATUSES = ["open", "resolved", "dismissed"] as const;
export type ContradictionStatus = (typeof CONTRADICTION_STATUSES)[number];

export const CONTRADICTION_CONFIDENCES = ["high", "medium", "low"] as const;
export type ContradictionConfidence =
  (typeof CONTRADICTION_CONFIDENCES)[number];

export type KnowledgeConfidenceBreakdown = {
  corroboration: number;
  attribution: number;
  sourceQuality: number;
  review: number;
  reasons: string[];
};

const citationsColumn = () =>
  text("citations", { mode: "json" }).$type<Citation[]>().notNull();

const itemMetadataColumns = () => ({
  saidBy: text("said_by"),
  owner: text("owner"),
  dueDate: text("due_date"),
  involvedPeople: text("involved_people", { mode: "json" })
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'`),
  isUrgent: integer("is_urgent", { mode: "boolean" })
    .notNull()
    .default(false),
  urgencySource: text("urgency_source", { enum: URGENCY_SOURCES })
    .notNull()
    .default("none"),
});

export const meetings = sqliteTable(
  "meetings",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title"),
    meetingDate: text("meeting_date"),
    transcript: text("transcript").notNull(),
    tldrActions: text("tldr_actions").notNull(),
    status: text("status", { enum: MEETING_STATUSES }).notNull(),
    errorMessage: text("error_message"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("meetings_created_at_idx").on(table.createdAt),
    index("meetings_status_idx").on(table.status),
  ],
);

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  nameKey: text("name_key").notNull().unique(),
  description: text("description"),
  position: integer("position").notNull(),
  isFallback: integer("is_fallback", { mode: "boolean" })
    .notNull()
    .default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const threads = sqliteTable(
  "threads",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    description: text("description"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("threads_updated_at_idx").on(table.updatedAt)],
);

export const topics = sqliteTable("topics", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  threadId: integer("thread_id")
    .notNull()
    .references(() => threads.id, { onDelete: "restrict" }),
  threadLinkSource: text("thread_link_source", {
    enum: THREAD_LINK_SOURCES,
  })
    .notNull()
    .default("initial"),
  threadLinkConfidence: text("thread_link_confidence", {
    enum: THREAD_LINK_CONFIDENCES,
  }),
  threadLinkReason: text("thread_link_reason"),
  threadLinkedAt: integer("thread_linked_at", { mode: "timestamp_ms" }),
  categoryId: integer("category_id")
    .notNull()
    .references(() => categories.id, { onDelete: "restrict" }),
  categorySource: text("category_source", { enum: CATEGORY_SOURCES })
    .notNull()
    .default("fallback"),
  categoryUpdatedAt: integer("category_updated_at", {
    mode: "timestamp_ms",
  }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const threadSuggestions = sqliteTable(
  "thread_suggestions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    topicId: integer("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    suggestedThreadId: integer("suggested_thread_id")
      .notNull()
      .references(() => threads.id, { onDelete: "cascade" }),
    confidence: text("confidence", { enum: THREAD_LINK_CONFIDENCES }).notNull(),
    reason: text("reason").notNull(),
    status: text("status", { enum: THREAD_SUGGESTION_STATUSES })
      .notNull()
      .default("pending"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    resolvedAt: integer("resolved_at", { mode: "timestamp_ms" }),
  },
  (table) => [
    index("thread_suggestions_status_idx").on(table.status),
    index("thread_suggestions_topic_idx").on(table.topicId),
    index("thread_suggestions_target_idx").on(table.suggestedThreadId),
  ],
);

export const knowledgeEntries = sqliteTable(
  "knowledge_entries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    kind: text("kind", { enum: KNOWLEDGE_KINDS }).notNull(),
    title: text("title").notNull(),
    statement: text("statement").notNull(),
    detail: text("detail"),
    status: text("status", { enum: KNOWLEDGE_STATUSES })
      .notNull()
      .default("draft"),
    source: text("source", { enum: KNOWLEDGE_SOURCES })
      .notNull()
      .default("ai"),
    confidence: integer("confidence").notNull().default(0),
    confidenceTier: text("confidence_tier", {
      enum: KNOWLEDGE_CONFIDENCE_TIERS,
    })
      .notNull()
      .default("low"),
    confidenceBreakdown: text("confidence_breakdown", { mode: "json" })
      .$type<KnowledgeConfidenceBreakdown>()
      .notNull(),
    people: text("people", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
    reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }),
  },
  (table) => [
    index("knowledge_entries_status_idx").on(table.status),
    index("knowledge_entries_kind_idx").on(table.kind),
  ],
);

export const knowledgeSources = sqliteTable(
  "knowledge_sources",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    entryId: integer("entry_id")
      .notNull()
      .references(() => knowledgeEntries.id, { onDelete: "cascade" }),
    meetingId: integer("meeting_id").references(() => meetings.id, {
      onDelete: "set null",
    }),
    topicId: integer("topic_id").references(() => topics.id, {
      onDelete: "set null",
    }),
    itemType: text("item_type", { enum: KNOWLEDGE_ITEM_TYPES }),
    itemId: integer("item_id"),
    quote: text("quote").notNull(),
    source: text("source", { enum: KNOWLEDGE_SOURCE_TYPES }).notNull(),
    speaker: text("speaker"),
    timestamp: text("timestamp"),
    saidBy: text("said_by"),
    owner: text("owner"),
    position: integer("position").notNull(),
  },
  (table) => [
    index("knowledge_sources_entry_idx").on(table.entryId),
    index("knowledge_sources_meeting_idx").on(table.meetingId),
  ],
);

export const knowledgeEntryTopics = sqliteTable(
  "knowledge_entry_topics",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    entryId: integer("entry_id")
      .notNull()
      .references(() => knowledgeEntries.id, { onDelete: "cascade" }),
    topicId: integer("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("knowledge_entry_topics_entry_topic_idx").on(
      table.entryId,
      table.topicId,
    ),
  ],
);

export const contradictions = sqliteTable(
  "contradictions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    topicId: integer("topic_id").references(() => topics.id, {
      onDelete: "set null",
    }),
    threadId: integer("thread_id").references(() => threads.id, {
      onDelete: "set null",
    }),
    topicName: text("topic_name").notNull(),
    person: text("person").notNull(),
    itemAType: text("item_a_type", { enum: KNOWLEDGE_ITEM_TYPES }).notNull(),
    itemAId: integer("item_a_id"),
    itemBType: text("item_b_type", { enum: KNOWLEDGE_ITEM_TYPES }).notNull(),
    itemBId: integer("item_b_id"),
    statementA: text("statement_a").notNull(),
    statementB: text("statement_b").notNull(),
    quoteA: text("quote_a"),
    quoteB: text("quote_b"),
    meetingAId: integer("meeting_a_id"),
    meetingBId: integer("meeting_b_id"),
    explanation: text("explanation").notNull(),
    confidence: text("confidence", { enum: CONTRADICTION_CONFIDENCES }).notNull(),
    status: text("status", { enum: CONTRADICTION_STATUSES })
      .notNull()
      .default("open"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("contradictions_status_idx").on(table.status),
    index("contradictions_topic_idx").on(table.topicId),
  ],
);

export const appSettings = sqliteTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const meetingTopics = sqliteTable(
  "meeting_topics",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    meetingId: integer("meeting_id")
      .notNull()
      .references(() => meetings.id, { onDelete: "cascade" }),
    topicId: integer("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    summary: text("summary").notNull(),
    position: integer("position").notNull(),
  },
  (table) => [
    uniqueIndex("meeting_topics_meeting_topic_idx").on(
      table.meetingId,
      table.topicId,
    ),
    index("meeting_topics_topic_idx").on(table.topicId),
  ],
);

export const questions = sqliteTable(
  "questions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    meetingId: integer("meeting_id")
      .notNull()
      .references(() => meetings.id, { onDelete: "cascade" }),
    topicId: integer("topic_id").references(() => topics.id, {
      onDelete: "set null",
    }),
    text: text("text").notNull(),
    ...itemMetadataColumns(),
    citations: citationsColumn(),
    position: integer("position").notNull(),
  },
  (table) => [
    index("questions_meeting_idx").on(table.meetingId),
    index("questions_topic_idx").on(table.topicId),
  ],
);

export const plans = sqliteTable(
  "plans",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    meetingId: integer("meeting_id")
      .notNull()
      .references(() => meetings.id, { onDelete: "cascade" }),
    topicId: integer("topic_id").references(() => topics.id, {
      onDelete: "set null",
    }),
    text: text("text").notNull(),
    ...itemMetadataColumns(),
    citations: citationsColumn(),
    position: integer("position").notNull(),
  },
  (table) => [
    index("plans_meeting_idx").on(table.meetingId),
    index("plans_topic_idx").on(table.topicId),
  ],
);

export const decisions = sqliteTable(
  "decisions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    meetingId: integer("meeting_id")
      .notNull()
      .references(() => meetings.id, { onDelete: "cascade" }),
    topicId: integer("topic_id").references(() => topics.id, {
      onDelete: "set null",
    }),
    text: text("text").notNull(),
    rationale: text("rationale"),
    ...itemMetadataColumns(),
    citations: citationsColumn(),
    position: integer("position").notNull(),
  },
  (table) => [
    index("decisions_meeting_idx").on(table.meetingId),
    index("decisions_topic_idx").on(table.topicId),
  ],
);

export const actionItems = sqliteTable(
  "action_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    meetingId: integer("meeting_id")
      .notNull()
      .references(() => meetings.id, { onDelete: "cascade" }),
    topicId: integer("topic_id").references(() => topics.id, {
      onDelete: "set null",
    }),
    text: text("text").notNull(),
    ...itemMetadataColumns(),
    source: text("source", { enum: ACTION_SOURCES }).notNull(),
    citations: citationsColumn(),
    position: integer("position").notNull(),
  },
  (table) => [
    index("action_items_meeting_idx").on(table.meetingId),
    index("action_items_topic_idx").on(table.topicId),
  ],
);

export const meetingsRelations = relations(meetings, ({ many }) => ({
  meetingTopics: many(meetingTopics),
  questions: many(questions),
  plans: many(plans),
  decisions: many(decisions),
  actionItems: many(actionItems),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  topics: many(topics),
}));

export const threadsRelations = relations(threads, ({ many }) => ({
  topics: many(topics),
  suggestions: many(threadSuggestions),
}));

export const topicsRelations = relations(topics, ({ many, one }) => ({
  thread: one(threads, {
    fields: [topics.threadId],
    references: [threads.id],
  }),
  category: one(categories, {
    fields: [topics.categoryId],
    references: [categories.id],
  }),
  meetingTopics: many(meetingTopics),
  questions: many(questions),
  plans: many(plans),
  decisions: many(decisions),
  actionItems: many(actionItems),
}));

export const threadSuggestionsRelations = relations(
  threadSuggestions,
  ({ one }) => ({
    topic: one(topics, {
      fields: [threadSuggestions.topicId],
      references: [topics.id],
    }),
    suggestedThread: one(threads, {
      fields: [threadSuggestions.suggestedThreadId],
      references: [threads.id],
    }),
  }),
);

export const knowledgeEntriesRelations = relations(
  knowledgeEntries,
  ({ many }) => ({
    sources: many(knowledgeSources),
    topics: many(knowledgeEntryTopics),
  }),
);

export const knowledgeSourcesRelations = relations(
  knowledgeSources,
  ({ one }) => ({
    entry: one(knowledgeEntries, {
      fields: [knowledgeSources.entryId],
      references: [knowledgeEntries.id],
    }),
    meeting: one(meetings, {
      fields: [knowledgeSources.meetingId],
      references: [meetings.id],
    }),
    topic: one(topics, {
      fields: [knowledgeSources.topicId],
      references: [topics.id],
    }),
  }),
);

export const knowledgeEntryTopicsRelations = relations(
  knowledgeEntryTopics,
  ({ one }) => ({
    entry: one(knowledgeEntries, {
      fields: [knowledgeEntryTopics.entryId],
      references: [knowledgeEntries.id],
    }),
    topic: one(topics, {
      fields: [knowledgeEntryTopics.topicId],
      references: [topics.id],
    }),
  }),
);

export const contradictionsRelations = relations(contradictions, ({ one }) => ({
  topic: one(topics, {
    fields: [contradictions.topicId],
    references: [topics.id],
  }),
  thread: one(threads, {
    fields: [contradictions.threadId],
    references: [threads.id],
  }),
}));

export const meetingTopicsRelations = relations(meetingTopics, ({ one }) => ({
  meeting: one(meetings, {
    fields: [meetingTopics.meetingId],
    references: [meetings.id],
  }),
  topic: one(topics, {
    fields: [meetingTopics.topicId],
    references: [topics.id],
  }),
}));

export const questionsRelations = relations(questions, ({ one }) => ({
  meeting: one(meetings, {
    fields: [questions.meetingId],
    references: [meetings.id],
  }),
  topic: one(topics, {
    fields: [questions.topicId],
    references: [topics.id],
  }),
}));

export const plansRelations = relations(plans, ({ one }) => ({
  meeting: one(meetings, {
    fields: [plans.meetingId],
    references: [meetings.id],
  }),
  topic: one(topics, {
    fields: [plans.topicId],
    references: [topics.id],
  }),
}));

export const decisionsRelations = relations(decisions, ({ one }) => ({
  meeting: one(meetings, {
    fields: [decisions.meetingId],
    references: [meetings.id],
  }),
  topic: one(topics, {
    fields: [decisions.topicId],
    references: [topics.id],
  }),
}));

export const actionItemsRelations = relations(actionItems, ({ one }) => ({
  meeting: one(meetings, {
    fields: [actionItems.meetingId],
    references: [meetings.id],
  }),
  topic: one(topics, {
    fields: [actionItems.topicId],
    references: [topics.id],
  }),
}));
