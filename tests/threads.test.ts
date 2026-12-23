import { afterEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  actionItems,
  meetings,
  threadSuggestions,
  threads,
  topics,
} from "@/lib/db/schema";
import {
  meetingInputSchema,
  type ExtractedMeeting,
  type MeetingInput,
} from "@/lib/meetings/contracts";
import { ExtractionError } from "@/lib/meetings/errors";
import type { ExtractionCompletion } from "@/lib/meetings/extractor";
import {
  createMeeting,
  updateMeetingDate,
} from "@/lib/meetings/service";
import { linkMeetingThreads } from "@/lib/threads/matching";
import {
  getThreadChain,
  listPendingThreadSuggestions,
} from "@/lib/threads/read";
import { getItemRelatedContent } from "@/lib/threads/related-content";
import {
  moveTopicToThread,
  renameThread,
  resolveThreadSuggestion,
  splitTopicToNewThread,
} from "@/lib/threads/service";
import {
  baseInput,
  fakeExtractor,
  makeExtraction,
  openTestDatabase,
  type TestDatabase,
} from "./helpers";

const databases: TestDatabase[] = [];

function setupDatabase(): TestDatabase {
  const database = openTestDatabase();
  databases.push(database);
  return database;
}

afterEach(() => {
  databases.splice(0).forEach((database) => database.close());
});

function input(overrides: Partial<MeetingInput>): MeetingInput {
  return meetingInputSchema.parse({
    ...baseInput,
    ...overrides,
  });
}

function extractionWithTopics(...names: string[]): ExtractedMeeting {
  return makeExtraction({
    topics: names.map((name) => ({
      name,
      summary: `${name} was discussed.`,
      categoryId: 1,
    })),
    questions: [],
    plans: [],
    decisions: [],
    actionItems: [],
  });
}

async function createMeetingWith(
  database: TestDatabase,
  meeting: MeetingInput,
  extraction: ExtractedMeeting | Error,
): Promise<number> {
  const { extractor } = fakeExtractor([extraction]);
  const result = await createMeeting(meeting, {
    db: database.db,
    extractor,
    now: () => new Date("2026-12-19T10:00:00.000Z"),
  });
  return result.meetingId;
}

describe("conversation chains", () => {
  it("shows ready gaps, resumptions, and unanalyzed meetings distinctly", async () => {
    const database = setupDatabase();
    const { db } = database;
    await createMeetingWith(
      database,
      input({ title: "First", meetingDate: "2026-12-01" }),
      extractionWithTopics("Launch planning"),
    );
    await createMeetingWith(
      database,
      input({ title: "Second", meetingDate: "2026-12-02" }),
      extractionWithTopics("Pricing review"),
    );
    await createMeetingWith(
      database,
      input({ title: "Third", meetingDate: "2026-12-03" }),
      extractionWithTopics("Launch planning"),
    );
    await createMeetingWith(
      database,
      input({ title: "Fourth", meetingDate: "2026-12-04" }),
      new ExtractionError("provider", "Provider unavailable."),
    );

    const topic = db
      .select({ threadId: topics.threadId })
      .from(topics)
      .where(eq(topics.name, "Launch planning"))
      .get();

    expect(topic).toBeDefined();
    const chain = getThreadChain(db, topic!.threadId);

    expect(chain).not.toBeNull();
    expect(chain!.events.map((event) => event.kind)).toEqual([
      "discussion",
      "gap",
      "discussion",
      "not_analyzed",
    ]);

    const first = chain!.events[0];
    const lastDiscussion = chain!.events[2];

    if (first.kind !== "discussion" || lastDiscussion.kind !== "discussion") {
      throw new Error("Expected discussion events");
    }

    expect(first.position).toBe("first");
    expect(lastDiscussion.position).toBe("resumed");
    expect(lastDiscussion.gapBefore).toBe(1);
    expect(chain!.summary).toMatchObject({
      discussionCount: 2,
      gapCount: 1,
      resumedCount: 1,
      quietReadyMeetings: 0,
    });
    expect(chain!.summary.firstDiscussedAt.toISOString()).toBe(
      "2026-12-01T00:00:00.000Z",
    );
    expect(chain!.summary.lastDiscussedAt.toISOString()).toBe(
      "2026-12-03T00:00:00.000Z",
    );
  });

  it("auto-links only high-confidence matches and queues review suggestions", async () => {
    const database = setupDatabase();
    const { db } = database;
    const meetingA = await createMeetingWith(
      database,
      input({ title: "A", meetingDate: "2026-12-01" }),
      extractionWithTopics("Billing migration", "Billing migration notes"),
    );
    const meetingB = await createMeetingWith(
      database,
      input({ title: "B", meetingDate: "2026-12-02" }),
      extractionWithTopics(
        "Billing migration continuation",
        "Billing dashboard",
      ),
    );
    const aTopics = db
      .select({ id: topics.id, name: topics.name, threadId: topics.threadId })
      .from(topics)
      .all();
    const aHigh = aTopics.find(
      (topic) => topic.name === "Billing migration",
    )!;
    const aLow = aTopics.find(
      (topic) => topic.name === "Billing migration notes",
    )!;
    const bTopics = db
      .select({ id: topics.id, name: topics.name, threadId: topics.threadId })
      .from(topics)
      .where(
        // Only the newer meeting's topics are targets for this link pass.
        eq(topics.name, "Billing migration continuation"),
      )
      .all();
    const bHigh = bTopics[0];
    const bLow = db
      .select()
      .from(topics)
      .where(eq(topics.name, "Billing dashboard"))
      .get()!;
    expect(bHigh).toBeDefined();
    const sourceThreadId = bHigh.threadId;
    const completion: ExtractionCompletion = async () =>
      JSON.stringify({
        links: [
          {
            topicId: bHigh.id,
            threadId: aHigh.threadId,
            confidence: "high",
            reason: "Same billing migration follow-up.",
          },
          {
            topicId: bLow.id,
            threadId: aLow.threadId,
            confidence: "medium",
            reason: "Related billing documentation.",
          },
        ],
      });

    const result = await linkMeetingThreads(
      db,
      meetingB,
      completion,
    );

    expect(meetingA).toBeGreaterThan(0);
    expect(result).toEqual({ targets: 2, linked: 1, suggested: 1 });
    expect(
      db
        .select({ threadId: topics.threadId })
        .from(topics)
        .where(eq(topics.id, bHigh.id))
        .get()?.threadId,
    ).toBe(aHigh.threadId);
    expect(
      db.select().from(threads).where(eq(threads.id, sourceThreadId)).get(),
    ).toBeUndefined();
    expect(
      db
        .select({ threadId: topics.threadId })
        .from(topics)
        .where(eq(topics.id, bLow.id))
        .get()?.threadId,
    ).toBe(bLow.threadId);

    const suggestions = listPendingThreadSuggestions(db);
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0]).toMatchObject({
      topicName: "Billing dashboard",
      suggestedThreadTitle: "Billing migration notes",
      confidence: "medium",
    });

    resolveThreadSuggestion(db, suggestions[0].id, "confirm");

    expect(
      db
        .select({ threadId: topics.threadId })
        .from(topics)
        .where(eq(topics.id, bLow.id))
        .get()?.threadId,
    ).toBe(aLow.threadId);
    expect(
      db
        .select({ status: threadSuggestions.status })
        .from(threadSuggestions)
        .where(eq(threadSuggestions.id, suggestions[0].id))
        .get()?.status,
    ).toBe("confirmed");
  });

  it("supports manual conversation moves, renames, splits, and date correction", async () => {
    const database = setupDatabase();
    const { db } = database;
    const meetingId = await createMeetingWith(
      database,
      input({ title: "Manual", meetingDate: "2026-12-01" }),
      extractionWithTopics("Alpha work", "Beta work"),
    );
    const alpha = db
      .select({ id: topics.id, threadId: topics.threadId })
      .from(topics)
      .where(eq(topics.name, "Alpha work"))
      .get()!;
    const beta = db
      .select({ id: topics.id, threadId: topics.threadId })
      .from(topics)
      .where(eq(topics.name, "Beta work"))
      .get()!;

    moveTopicToThread(db, beta.id, alpha.threadId, {
      source: "manual",
      reason: "Move for the test.",
    });
    expect(
      db
        .select({ threadId: topics.threadId })
        .from(topics)
        .where(eq(topics.id, beta.id))
        .get()?.threadId,
    ).toBe(alpha.threadId);

    renameThread(db, alpha.threadId, "Alpha and beta");
    expect(
      db
        .select({ title: threads.title })
        .from(threads)
        .where(eq(threads.id, alpha.threadId))
        .get()?.title,
    ).toBe("Alpha and beta");

    const splitThreadId = splitTopicToNewThread(db, beta.id);
    const splitThread = db
      .select({ title: threads.title })
      .from(threads)
      .where(eq(threads.id, splitThreadId))
      .get();
    expect(splitThread?.title).toBe("Beta work");
    expect(
      db
        .select({ threadId: topics.threadId })
        .from(topics)
        .where(eq(topics.id, beta.id))
        .get()?.threadId,
    ).toBe(splitThreadId);

    expect(updateMeetingDate(db, meetingId, "2026-12-09")).toBe(true);
    expect(
      db
        .select({ meetingDate: meetings.meetingDate })
        .from(meetings)
        .where(eq(meetings.id, meetingId))
        .get()?.meetingDate,
    ).toBe("2026-12-09");
  });

  it("resolves an item's conversation through its topic for related content", async () => {
    const database = setupDatabase();
    const { db } = database;
    const meetingId = await createMeetingWith(
      database,
      input({ title: "Related content", meetingDate: "2026-12-01" }),
      makeExtraction(),
    );
    const topicRows = db
      .select({ id: topics.id, name: topics.name, threadId: topics.threadId })
      .from(topics)
      .all();
    const launch = topicRows.find((topic) => topic.name === "Launch planning")!;
    const pricing = topicRows.find((topic) => topic.name === "Pricing review")!;

    moveTopicToThread(db, pricing.id, launch.threadId, {
      source: "manual",
      reason: "Group for related-content test.",
    });

    const item = db
      .select({ id: actionItems.id, topicId: actionItems.topicId })
      .from(actionItems)
      .where(eq(actionItems.meetingId, meetingId))
      .all()
      .find((entry) => entry.topicId === pricing.id)!;
    const related = getItemRelatedContent(db, "action", item.id);

    expect(related?.conversation?.id).toBe(launch.threadId);
    expect(related?.current).toMatchObject({
      type: "action",
      id: item.id,
      meetingId,
      topicId: pricing.id,
      topicName: "Pricing review",
    });
    expect(related?.meetings).toHaveLength(1);
    expect(
      related?.meetings[0].topics.map((topic) => topic.name).sort(),
    ).toEqual(["Launch planning", "Pricing review"]);
  });

  it("does not invent related content for an item with no topic", async () => {
    const database = setupDatabase();
    const { db } = database;
    const base = makeExtraction();
    const meetingId = await createMeetingWith(
      database,
      input({ title: "Unlinked", meetingDate: "2026-12-01" }),
      makeExtraction({
        actionItems: [{ ...base.actionItems[0], topic: null }],
      }),
    );
    const item = db
      .select({ id: actionItems.id })
      .from(actionItems)
      .where(eq(actionItems.meetingId, meetingId))
      .get()!;
    const related = getItemRelatedContent(db, "action", item.id);

    expect(related).toMatchObject({
      conversation: null,
      meetings: [],
      current: { topicId: null, topicSlug: null, topicName: null },
    });
  });
});
