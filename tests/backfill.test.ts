import { afterEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import {
  classifyFallbackTopics,
  runBackfill,
} from "@/lib/categories/backfill";
import { getBackfillStatus } from "@/lib/categories/read";
import {
  actionItems,
  decisions,
  plans,
  questions,
  topics,
} from "@/lib/db/schema";
import type {
  ExtractionCompletion,
  ExtractionMessage,
} from "@/lib/meetings/extractor";
import { createMeeting } from "@/lib/meetings/service";
import {
  baseInput,
  fakeExtractor,
  makeExtraction,
  openTestDatabase,
  type TestDatabase,
} from "./helpers";

const databases: TestDatabase[] = [];

function setupDatabase() {
  const database = openTestDatabase();
  databases.push(database);
  return database;
}

afterEach(() => {
  databases.splice(0).forEach((database) => database.close());
  vi.restoreAllMocks();
});

function payloadFrom(messages: readonly ExtractionMessage[]) {
  const content = messages.at(-1)?.content ?? "";
  return JSON.parse(content.slice(content.indexOf("{"))) as {
    topics?: { topicId: number; name: string; summaries: string[] }[];
    items?: { type: string; id: number; owner: string | null }[];
  };
}

async function seedMeeting(db: TestDatabase["db"]) {
  await createMeeting(baseInput, {
    db,
    extractor: fakeExtractor([makeExtraction()]).extractor,
    now: () => new Date("2026-10-02T12:00:00.000Z"),
  });
}

function clearItemDetails(db: TestDatabase["db"]) {
  for (const table of [questions, plans, decisions, actionItems] as const) {
    db.update(table)
      .set({
        saidBy: null,
        involvedPeople: [],
        isUrgent: false,
        urgencySource: "none",
      })
      .run();
  }
}

function markTopicsFallback(db: TestDatabase["db"]) {
  db.update(topics)
    .set({ categoryId: 8, categorySource: "fallback" })
    .run();
}

describe("AI backfill", () => {
  it("classifies fallback topics and enriches only missing item details", async () => {
    const { db } = setupDatabase();
    await seedMeeting(db);
    markTopicsFallback(db);
    clearItemDetails(db);
    const manualQuestion = db.select().from(questions).get();
    db.update(questions)
      .set({ isUrgent: true, urgencySource: "manual" })
      .where(eq(questions.id, manualQuestion!.id))
      .run();

    const completion = vi.fn<ExtractionCompletion>(async (messages) => {
      const system = messages[0]?.content ?? "";

      if (system.includes("assign meeting topics")) {
        const payload = payloadFrom(messages);
        return JSON.stringify({
          assignments: (payload.topics ?? []).map((topic) => ({
            topicId: topic.topicId,
            categoryId: 1,
          })),
        });
      }

      const payload = payloadFrom(messages);
      return JSON.stringify({
        items: (payload.items ?? []).map((item) => ({
          type: item.type,
          id: item.id,
          saidBy: "Backfill Speaker",
          owner: "Model Owner",
          dueDate: "Model Due",
          involvedPeople: ["Backfill Speaker", "Backfill Peer"],
          urgent: item.type === "action",
        })),
      });
    });

    const result = await runBackfill(db, completion);

    expect(result).toEqual({
      classifiedTopics: 2,
      remainingFallbackTopics: 0,
      enrichedItems: 5,
      remainingUnprocessedItems: 0,
    });
    expect(completion).toHaveBeenCalledTimes(2);
    expect(
      db.select().from(topics).all().map((topic) => topic.categoryId),
    ).toEqual([1, 1]);

    const action = db.select().from(actionItems).all()[0];
    expect(action).toMatchObject({
      owner: "Priya",
      dueDate: "Friday",
      saidBy: "Backfill Speaker",
      involvedPeople: ["Backfill Speaker", "Backfill Peer"],
      isUrgent: true,
      urgencySource: "ai",
    });

    const plan = db
      .select()
      .from(plans)
      .all()
      .find((row) => row.dueDate === "before launch");
    expect(plan).toMatchObject({
      dueDate: "before launch",
      saidBy: "Backfill Speaker",
      owner: "Model Owner",
      urgencySource: "ai",
    });

    const question = db.select().from(questions).get();
    expect(question).toMatchObject({
      id: manualQuestion!.id,
      saidBy: null,
      isUrgent: true,
      urgencySource: "manual",
    });
    expect(getBackfillStatus(db)).toEqual({
      unclassifiedTopics: 0,
      unprocessedItems: 0,
    });

    const second = await runBackfill(db, completion);
    expect(second).toEqual({
      classifiedTopics: 0,
      remainingFallbackTopics: 0,
      enrichedItems: 0,
      remainingUnprocessedItems: 0,
    });
    expect(completion).toHaveBeenCalledTimes(2);
  });

  it("classifies only fallback topics and never touches manual categories", async () => {
    const { db } = setupDatabase();
    await seedMeeting(db);
    db.update(topics)
      .set({ categoryId: 8, categorySource: "fallback" })
      .where(eq(topics.slug, "launch-planning"))
      .run();
    db.update(topics)
      .set({ categoryId: 7, categorySource: "manual" })
      .where(eq(topics.slug, "pricing-review"))
      .run();

    const payloads: { topics?: { topicId: number }[] }[] = [];
    const completion = vi.fn<ExtractionCompletion>(async (messages) => {
      const payload = payloadFrom(messages);
      payloads.push(payload);
      return JSON.stringify({
        assignments: (payload.topics ?? []).map((topic) => ({
          topicId: topic.topicId,
          categoryId: 1,
        })),
      });
    });

    const result = await classifyFallbackTopics(db, completion);

    expect(result).toEqual({ classified: 1, remaining: 0 });
    expect(payloads[0].topics).toHaveLength(1);
    expect(completion).toHaveBeenCalledTimes(1);
    const launch = db
      .select()
      .from(topics)
      .where(eq(topics.slug, "launch-planning"))
      .get();
    const pricing = db
      .select()
      .from(topics)
      .where(eq(topics.slug, "pricing-review"))
      .get();
    expect(launch).toMatchObject({ categoryId: 1, categorySource: "ai" });
    expect(pricing).toMatchObject({
      categoryId: 7,
      categorySource: "manual",
    });
  });
});
