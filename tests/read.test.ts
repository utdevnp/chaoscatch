import { afterEach, describe, expect, it, vi } from "vitest";
import { ExtractionError } from "@/lib/meetings/errors";
import {
  getMeetingDetail,
  getTopicHistory,
  listMeetings,
  listTopics,
} from "@/lib/meetings/read";
import { createMeeting } from "@/lib/meetings/service";
import type {
  ExtractedMeeting,
  MeetingInput,
} from "@/lib/meetings/contracts";
import { meetingInputSchema } from "@/lib/meetings/contracts";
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
  vi.restoreAllMocks();
  databases.splice(0).forEach((database) => database.close());
});

function input(overrides: Partial<MeetingInput>): MeetingInput {
  return meetingInputSchema.parse({
    ...baseInput,
    ...overrides,
  });
}

function extractionWithCaseVariantsAndUnassignedItem(): ExtractedMeeting {
  const extraction = makeExtraction();

  return {
    ...extraction,
    topics: [
      {
        name: "LAUNCH PLANNING",
        summary: "The team confirmed the October 14 target.",
        categoryId: 1,
      },
      {
        name: "launch-planning",
        summary: "Legal review readiness was raised as a follow-up.",
        categoryId: 1,
      },
      {
        name: "Pricing Review",
        summary: "Finance will review pricing before launch.",
        categoryId: 7,
      },
    ],
    actionItems: [
      ...extraction.actionItems,
      {
        topic: null,
        text: "Share the launch notes with the wider team.",
        saidBy: "Alex",
        owner: null,
        dueDate: null,
        involvedPeople: ["Alex"],
        urgent: false,
        source: "transcript",
        citations: [
          {
            source: "transcript",
            quote: "The pricing review should happen before launch.",
            speaker: "Alex",
            timestamp: null,
          },
        ],
      },
    ],
  };
}

async function seedTwoMeetings(db: TestDatabase["db"]) {
  vi.spyOn(console, "error").mockImplementation(() => undefined);

  const first = await createMeeting(
    input({
      title: "Launch kickoff",
      meetingDate: "2026-09-01",
    }),
    {
      db,
      extractor: fakeExtractor([makeExtraction()]).extractor,
      now: () => new Date("2026-09-02T09:00:00.000Z"),
    },
  );
  const second = await createMeeting(
    input({
      title: "Launch readiness",
      meetingDate: "2026-10-01",
    }),
    {
      db,
      extractor: fakeExtractor([
        extractionWithCaseVariantsAndUnassignedItem(),
      ]).extractor,
      now: () => new Date("2026-10-02T09:00:00.000Z"),
    },
  );
  const third = await createMeeting(
    input({
      title: "Failed follow-up",
      meetingDate: "2026-09-15",
    }),
    {
      db,
      extractor: fakeExtractor([
        new ExtractionError("provider", "upstream failed"),
      ]).extractor,
      now: () => new Date("2026-09-16T09:00:00.000Z"),
    },
  );

  return {
    firstId: first.meetingId,
    secondId: second.meetingId,
    thirdId: third.meetingId,
  };
}

describe("meeting reads", () => {
  it("orders meetings newest first and counts only attached extraction rows", async () => {
    const { db } = setupDatabase();
    const { firstId, secondId, thirdId } = await seedTwoMeetings(db);

    const list = listMeetings(db);

    expect(list.map((meeting) => meeting.id)).toEqual([
      secondId,
      thirdId,
      firstId,
    ]);
    expect(list[0]).toMatchObject({
      id: secondId,
      title: "Launch readiness",
      status: "ready",
      topicCount: 2,
      actionItemCount: 3,
      effectiveDate: new Date("2026-10-01T00:00:00.000Z"),
    });
    expect(list[1]).toMatchObject({
      status: "failed",
      topicCount: 0,
      actionItemCount: 0,
    });
    expect(list[2]).toMatchObject({
      id: firstId,
      topicCount: 2,
      actionItemCount: 2,
    });
  });

  it("falls back to creation time when a meeting has no date", async () => {
    const { db } = setupDatabase();
    const now = new Date("2026-08-21T15:30:00.000Z");
    const created = await createMeeting(input({ meetingDate: "" }), {
      db,
      extractor: fakeExtractor([makeExtraction()]).extractor,
      now: () => now,
    });

    const [summary] = listMeetings(db);

    expect(summary).toMatchObject({
      id: created.meetingId,
      meetingDate: null,
      createdAt: now,
      effectiveDate: now,
    });
  });

  it("returns a complete grouped detail and null for a missing meeting", async () => {
    const { db } = setupDatabase();
    const { secondId } = await seedTwoMeetings(db);

    const detail = getMeetingDetail(db, secondId);

    expect(detail).not.toBeNull();
    expect(detail?.topics).toHaveLength(2);
    expect(detail?.topics[0].summary).toContain("October 14 target");
    expect(detail?.topics[0].summary).toContain("Legal review readiness");
    expect(detail?.otherItems.actionItems).toHaveLength(1);
    expect(getMeetingDetail(db, 999)).toBeNull();
  });
});

describe("topic reads", () => {
  it("aggregates normalized topics across meetings and orders by recency", async () => {
    const { db } = setupDatabase();
    const { secondId } = await seedTwoMeetings(db);

    const topics = listTopics(db);

    expect(topics).toHaveLength(2);
    expect(topics[0]).toMatchObject({
      slug: "launch-planning",
      name: "Launch planning",
      meetingCount: 2,
      lastDiscussedAt: new Date("2026-10-01T00:00:00.000Z"),
    });
    expect(topics[1]).toMatchObject({
      slug: "pricing-review",
      meetingCount: 2,
    });

    const history = getTopicHistory(db, "launch-planning");

    expect(history?.name).toBe("Launch planning");
    expect(history?.meetings.map((meeting) => meeting.meetingId)).toEqual([
      1,
      secondId,
    ]);
    expect(history?.meetings[0].summary).toBe(
      "The team chose an October 14 launch target and asked about contingency planning for legal review.",
    );
    expect(history?.meetings[1].summary).toContain("Legal review readiness");
    expect(history?.meetings[0].actionItems).toHaveLength(1);
    expect(history?.meetings[1].actionItems).toHaveLength(1);
    expect(history?.meetings[1].actionItems[0].text).toBe(
      "Send the revised launch plan.",
    );
    expect(history?.meetings[0].plans[0].owner).toBe("Priya");
    expect(history?.meetings[0].questions).toHaveLength(1);
    expect(getTopicHistory(db, "does-not-exist")).toBeNull();
  });

  it("keeps failed meetings out of the topic index and history", async () => {
    const { db } = setupDatabase();
    const { thirdId } = await seedTwoMeetings(db);

    const topics = listTopics(db);
    const history = getTopicHistory(db, "launch-planning");

    expect(topics.every((topic) => topic.meetingCount === 2)).toBe(true);
    expect(
      history?.meetings.some((meeting) => meeting.meetingId === thirdId),
    ).toBe(false);
  });

  it("orders history by effective date, using creation time for undated meetings", async () => {
    const { db } = setupDatabase();
    const dated = await createMeeting(
      input({
        title: "Dated later",
        meetingDate: "2026-12-01",
      }),
      {
        db,
        extractor: fakeExtractor([makeExtraction()]).extractor,
        now: () => new Date("2026-06-01T10:00:00.000Z"),
      },
    );
    const undated = await createMeeting(
      input({
        title: "Undated",
        meetingDate: "",
      }),
      {
        db,
        extractor: fakeExtractor([makeExtraction()]).extractor,
        now: () => new Date("2026-11-01T10:00:00.000Z"),
      },
    );

    const history = getTopicHistory(db, "launch-planning");

    expect(history?.meetings.map((meeting) => meeting.meetingId)).toEqual([
      undated.meetingId,
      dated.meetingId,
    ]);
    expect(history?.meetings[0].effectiveDate).toEqual(
      new Date("2026-11-01T10:00:00.000Z"),
    );
  });
});
