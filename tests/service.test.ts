import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import {
  actionItems,
  decisions,
  meetingTopics,
  meetings,
  plans,
  questions,
  topics,
} from "@/lib/db/schema";
import { ExtractionError } from "@/lib/meetings/errors";
import { getMeetingDetail } from "@/lib/meetings/read";
import {
  createMeeting,
  retryMeeting,
  STALE_PROCESSING_MS,
} from "@/lib/meetings/service";
import type { ExtractedMeeting } from "@/lib/meetings/contracts";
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

function countRows(
  db: TestDatabase["db"],
  table:
    | typeof questions
    | typeof plans
    | typeof decisions
    | typeof actionItems
    | typeof topics
    | typeof meetingTopics,
): number {
  return db.select().from(table).all().length;
}

async function insertMeeting(
  db: TestDatabase["db"],
  options: { status: "failed" | "processing" | "ready"; updatedAt: Date },
): Promise<number> {
  return db
    .insert(meetings)
    .values({
      title: baseInput.title,
      meetingDate: baseInput.meetingDate,
      transcript: baseInput.transcript,
      tldrActions: baseInput.tldrActions,
      status: options.status,
      errorMessage: null,
      createdAt: new Date("2026-09-01T10:00:00.000Z"),
      updatedAt: options.updatedAt,
    })
    .returning({ id: meetings.id })
    .get().id;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  databases.splice(0).forEach((database) => database.close());
});

describe("meeting creation", () => {
  it("persists every item type and citation, then marks the meeting ready", async () => {
    const timestamp = new Date("2026-10-02T12:00:00.000Z");
    const { db } = setupDatabase();
    const { extractor } = fakeExtractor([makeExtraction()]);

    const result = await createMeeting(baseInput, {
      db,
      extractor,
      now: () => timestamp,
    });

    expect(result).toEqual({ meetingId: 1, ok: true });
    const detail = getMeetingDetail(db, 1);
    expect(detail?.status).toBe("ready");
    expect(detail?.title).toBe(baseInput.title);
    expect(detail?.transcript).toBe(baseInput.transcript);
    expect(detail?.topics).toHaveLength(2);
    expect(detail?.topics[0].actionItems[0]).toMatchObject({
      owner: "Priya",
      source: "both",
      dueDate: "Friday",
    });
    expect(detail?.topics[0].actionItems[0].citations).toHaveLength(2);
    expect(detail?.topics[0].plans[0].owner).toBe("Priya");
    expect(detail?.topics[1].decisions).toHaveLength(0);
    expect(detail?.topics[0].decisions[0].text).toContain("October 14");
    expect(detail?.topics[0].questions[0].citations[0].speaker).toBe("Alex");
    expect(countRows(db, questions)).toBe(1);
    expect(countRows(db, plans)).toBe(2);
    expect(countRows(db, decisions)).toBe(1);
    expect(countRows(db, actionItems)).toBe(2);
    expect(countRows(db, topics)).toBe(2);
  });

  it("keeps the input and no partial extraction when the provider fails", async () => {
    const { db } = setupDatabase();
    const { extractor } = fakeExtractor([
      new ExtractionError("provider", "upstream is unavailable"),
    ]);

    const result = await createMeeting(baseInput, { db, extractor });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.failure.kind).toBe("provider");
      expect(result.failure.message).toContain("DeepSeek");
    }

    const detail = getMeetingDetail(db, result.meetingId);
    expect(detail?.status).toBe("failed");
    expect(detail?.errorMessage).toContain("DeepSeek");
    expect(detail?.transcript).toBe(baseInput.transcript);
    expect(detail?.tldrActions).toBe(baseInput.tldrActions);
    expect(detail?.topics).toEqual([]);
    expect(countRows(db, questions)).toBe(0);
    expect(countRows(db, topics)).toBe(0);
  });

  it("stores topicless items when the extraction contains no topics", async () => {
    const { db } = setupDatabase();
    const action = {
      ...makeExtraction().actionItems[0],
      topic: null,
    };
    const { extractor } = fakeExtractor([
      makeExtraction({
        topics: [],
        questions: [],
        plans: [],
        decisions: [],
        actionItems: [action],
      }),
    ]);

    const result = await createMeeting(baseInput, { db, extractor });

    expect(result.ok).toBe(true);
    const detail = getMeetingDetail(db, result.meetingId);
    expect(detail?.status).toBe("ready");
    expect(detail?.topics).toEqual([]);
    expect(detail?.otherItems.actionItems).toHaveLength(1);
    expect(detail?.otherItems.actionItems[0].text).toBe(action.text);
    expect(countRows(db, topics)).toBe(0);
  });

  it("rolls back all extracted rows if persistence fails", async () => {
    const { db } = setupDatabase();
    db.run(
      "CREATE TRIGGER fail_actions BEFORE INSERT ON action_items BEGIN SELECT RAISE(ABORT, 'forced failure'); END;",
    );
    const meetingId = await insertMeeting(db, {
      status: "failed",
      updatedAt: new Date("2026-09-01T10:00:00.000Z"),
    });
    const { extractor } = fakeExtractor([makeExtraction(), makeExtraction()]);
    const now = new Date("2026-09-02T10:00:00.000Z");

    const failed = await retryMeeting(meetingId, {
      db,
      extractor,
      now: () => now,
    });

    expect(failed).toMatchObject({ status: "failed" });
    expect(countRows(db, topics)).toBe(0);
    expect(countRows(db, meetingTopics)).toBe(0);
    expect(countRows(db, questions)).toBe(0);
    expect(countRows(db, plans)).toBe(0);
    expect(countRows(db, decisions)).toBe(0);
    expect(countRows(db, actionItems)).toBe(0);
    expect(getMeetingDetail(db, meetingId)?.status).toBe("failed");

    db.run("DROP TRIGGER fail_actions;");
    const retried = await retryMeeting(meetingId, {
      db,
      extractor,
      now: () => new Date("2026-09-03T10:00:00.000Z"),
    });

    expect(retried).toEqual({ status: "completed", meetingId });
    expect(countRows(db, topics)).toBe(2);
    expect(countRows(db, actionItems)).toBe(2);
  });
});

describe("retrying extraction", () => {
  it("replaces data for a failed meeting without duplicating rows", async () => {
    const { db } = setupDatabase();
    const { extractor, calls } = fakeExtractor([
      makeExtraction(),
      makeExtraction(),
    ]);
    const created = await createMeeting(baseInput, { db, extractor });
    expect(created.ok).toBe(true);
    db.update(meetings)
      .set({ status: "failed", errorMessage: "force a retry" })
      .where(eq(meetings.id, created.meetingId))
      .run();

    const retried = await retryMeeting(created.meetingId, {
      db,
      extractor,
      now: () => new Date("2026-10-03T12:00:00.000Z"),
    });

    expect(retried).toEqual({
      status: "completed",
      meetingId: created.meetingId,
    });
    expect(calls()).toBe(2);
    expect(countRows(db, topics)).toBe(2);
    expect(countRows(db, meetingTopics)).toBe(2);
    expect(countRows(db, actionItems)).toBe(2);
    expect(getMeetingDetail(db, created.meetingId)?.topics).toHaveLength(2);
  });

  it("does not re-extract a ready meeting", async () => {
    const { db } = setupDatabase();
    const { extractor, calls } = fakeExtractor([
      makeExtraction(),
      makeExtraction(),
    ]);
    const created = await createMeeting(baseInput, { db, extractor });

    const retried = await retryMeeting(created.meetingId, {
      db,
      extractor,
    });

    expect(retried).toEqual({ status: "conflict" });
    expect(calls()).toBe(1);
  });

  it("reports a missing meeting", async () => {
    const { db } = setupDatabase();
    const { extractor } = fakeExtractor([makeExtraction()]);

    await expect(retryMeeting(999, { db, extractor })).resolves.toEqual({
      status: "not_found",
    });
  });

  it("allows a stale processing claim but rejects a fresh one", async () => {
    const { db } = setupDatabase();
    const now = new Date("2026-10-02T12:00:00.000Z");
    const freshId = await insertMeeting(db, {
      status: "processing",
      updatedAt: new Date(now.getTime() - 60_000),
    });
    const staleId = await insertMeeting(db, {
      status: "processing",
      updatedAt: new Date(now.getTime() - STALE_PROCESSING_MS - 60_000),
    });
    const { extractor, calls } = fakeExtractor([makeExtraction()]);

    await expect(
      retryMeeting(freshId, { db, extractor, now: () => now }),
    ).resolves.toEqual({ status: "conflict" });
    expect(calls()).toBe(0);

    await expect(
      retryMeeting(staleId, { db, extractor, now: () => now }),
    ).resolves.toEqual({ status: "completed", meetingId: staleId });
    expect(calls()).toBe(1);
  });

  it("allows only one concurrent claim", async () => {
    const { db } = setupDatabase();
    const meetingId = await insertMeeting(db, {
      status: "failed",
      updatedAt: new Date("2026-09-01T10:00:00.000Z"),
    });
    let releaseExtraction!: (value: ExtractedMeeting) => void;
    const extraction = new Promise<ExtractedMeeting>((resolve) => {
      releaseExtraction = resolve;
    });
    let started!: () => void;
    const extractionStarted = new Promise<void>((resolve) => {
      started = resolve;
    });
    let calls = 0;
    const extractor = async () => {
      calls += 1;
      started();
      return extraction;
    };

    const first = retryMeeting(meetingId, { db, extractor });
    await extractionStarted;
    const second = await retryMeeting(meetingId, { db, extractor });

    expect(second).toEqual({ status: "conflict" });
    expect(calls).toBe(1);

    releaseExtraction(makeExtraction());
    await expect(first).resolves.toEqual({
      status: "completed",
      meetingId,
    });
  });
});
