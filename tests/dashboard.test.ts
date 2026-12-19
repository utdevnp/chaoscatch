import { afterEach, describe, expect, it, vi } from "vitest";
import { ExtractionError } from "@/lib/meetings/errors";
import { getDashboardView } from "@/lib/meetings/read";
import { createMeeting } from "@/lib/meetings/service";
import {
  baseInput,
  fakeExtractor,
  makeExtraction,
  openTestDatabase,
} from "./helpers";

afterEach(() => {
  vi.restoreAllMocks();
});

function dashboardExtraction(urgent: boolean) {
  const extraction = makeExtraction();
  const launchAction = {
    ...extraction.actionItems[0],
    urgent,
  };
  const topiclessAction = {
    ...extraction.actionItems[0],
    topic: null,
    text: "Share the launch notes with the wider team.",
  };

  return {
    ...extraction,
    actionItems: [launchAction, ...extraction.actionItems.slice(1), topiclessAction],
  };
}

async function seedDashboard() {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const database = openTestDatabase();
  const { db } = database;

  const older = await createMeeting(
    {
      ...baseInput,
      title: "Older launch sync",
      meetingDate: "2026-09-01",
    },
    {
      db,
      extractor: fakeExtractor([dashboardExtraction(false)]).extractor,
      now: () => new Date("2026-09-02T09:00:00.000Z"),
    },
  );
  const newer = await createMeeting(
    {
      ...baseInput,
      title: "Newer launch sync",
      meetingDate: "2026-10-01",
    },
    {
      db,
      extractor: fakeExtractor([dashboardExtraction(true)]).extractor,
      now: () => new Date("2026-10-02T09:00:00.000Z"),
    },
  );
  await createMeeting(
    {
      ...baseInput,
      title: "Failed sync",
      meetingDate: "2026-11-01",
    },
    {
      db,
      extractor: fakeExtractor([
        new ExtractionError("provider", "upstream failed"),
      ]).extractor,
      now: () => new Date("2026-11-02T09:00:00.000Z"),
    },
  );

  return { database, db, olderId: older.meetingId, newerId: newer.meetingId };
}

describe("dashboard read model", () => {
  it("lists all items from ready meetings and builds counted switch entries", async () => {
    const { database, db, newerId } = await seedDashboard();

    try {
      const view = getDashboardView(db);

      expect(view.totalItemCount).toBe(14);
      expect(view.meetingCount).toBe(2);
      expect(view.activeFilter).toMatchObject({
        key: "all",
        kind: "all",
        label: "All items",
      });
      expect(
        view.switchEntries.map(({ key, label, count }) => ({
          key,
          label,
          count,
        })),
      ).toEqual([
        { key: "all", label: "All items", count: 14 },
        { key: "development", label: "Development", count: 8 },
        { key: "product-planning", label: "Product / Planning", count: 4 },
        { key: "uncategorized", label: "Uncategorized", count: 2 },
        { key: "action-items", label: "Action items", count: 6 },
        { key: "urges", label: "Urges", count: 1 },
      ]);
      expect(
        view.switchEntries.some((entry) => entry.key === "security"),
      ).toBe(false);
      expect(view.items[0]).toMatchObject({
        meetingId: newerId,
        category: { id: 1, name: "Development" },
        type: "action",
        saidBy: "Priya",
        owner: "Priya",
        dueDate: "Friday",
        isUrgent: true,
      });
      expect(view.items[0].involvedPeople).toEqual(["Priya", "Alex"]);
    } finally {
      database.close();
    }
  });

  it("filters every switch entry over the same item list", async () => {
    const { database, db } = await seedDashboard();

    try {
      const actions = getDashboardView(db, "action-items");
      expect(actions.items).toHaveLength(6);
      expect(actions.items.every((item) => item.type === "action")).toBe(true);
      expect(actions.activeFilter.kind).toBe("action-items");

      const urges = getDashboardView(db, "urges");
      expect(urges.items).toHaveLength(1);
      expect(urges.items[0].isUrgent).toBe(true);
      expect(urges.activeFilter.kind).toBe("urges");

      const product = getDashboardView(db, "product-planning");
      expect(product.items).toHaveLength(4);
      expect(
        product.items.every(
          (item) => item.category.slug === "product-planning",
        ),
      ).toBe(true);
      expect(product.activeFilter).toMatchObject({
        label: "Product / Planning",
        kind: "category",
      });

      const uncategorized = getDashboardView(db, "uncategorized");
      expect(uncategorized.items).toHaveLength(2);
      expect(
        uncategorized.items.every(
          (item) => item.category.isFallback && item.topicId === null,
        ),
      ).toBe(true);

      const invalid = getDashboardView(db, "not-a-filter");
      expect(invalid.totalItemCount).toBe(14);
      expect(invalid.activeFilter.kind).toBe("all");
      expect(invalid.items).toHaveLength(14);
    } finally {
      database.close();
    }
  });

  it("keeps an empty selected category visible and falls back for invalid URLs", async () => {
    const { database, db } = await seedDashboard();

    try {
      const empty = getDashboardView(db, "security");
      expect(empty.items).toHaveLength(0);
      expect(empty.activeFilter).toMatchObject({
        label: "Security",
        kind: "category",
      });
      expect(
        empty.switchEntries.find((entry) => entry.key === "security"),
      ).toMatchObject({ count: 0, active: true });
    } finally {
      database.close();
    }
  });
});
