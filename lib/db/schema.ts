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

export const topics = sqliteTable("topics", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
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

export const topicsRelations = relations(topics, ({ many, one }) => ({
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
