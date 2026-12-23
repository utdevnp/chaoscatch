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
        { key: "urges", label: "Urges", count: 1 },
      ]);
      expect(
        view.typeFilters.map(({ type, label, count }) => ({
          type,
          label,
          count,
        })),
      ).toEqual([
        { type: null, label: "All types", count: 14 },
        { type: "action", label: "Action", count: 6 },
        { type: "decision", label: "Decision", count: 2 },
        { type: "plan", label: "Plan", count: 4 },
        { type: "question", label: "Question", count: 2 },
      ]);
      expect(view.nameOptions).toEqual(["Alex", "Jordan", "Priya"]);
      expect(view.activeDate).toBeNull();
      expect(
        view.dateFilters.map(({ key, label, active }) => ({
          key,
          label,
          active,
        })),
      ).toEqual([
        { key: null, label: "All dates", active: true },
        { key: "today", label: "Today", active: false },
        { key: "yesterday", label: "Yesterday", active: false },
        { key: "2d", label: "2 days ago", active: false },
        { key: "3d", label: "3 days ago", active: false },
        { key: "4d", label: "4 days ago", active: false },
        { key: "5d", label: "5 days ago", active: false },
      ]);
      expect(view).toMatchObject({
        activeType: null,
        activeName: null,
        scopeKey: "all",
      });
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

  it("filters by scope and type and keeps legacy action-items URLs working", async () => {
    const { database, db } = await seedDashboard();

    try {
      const actions = getDashboardView(db, { type: "action" });
      expect(actions.items).toHaveLength(6);
      expect(actions.items.every((item) => item.type === "action")).toBe(true);
      expect(actions.activeType).toBe("action");
      expect(actions.scopeKey).toBe("all");

      const legacyActions = getDashboardView(db, { show: "action-items" });
      expect(legacyActions.items).toHaveLength(6);
      expect(legacyActions.activeType).toBe("action");

      const urges = getDashboardView(db, { show: "urges" });
      expect(urges.items).toHaveLength(1);
      expect(urges.items[0].isUrgent).toBe(true);
      expect(urges.activeFilter.kind).toBe("urges");

      const product = getDashboardView(db, { show: "product-planning" });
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
      expect(
        product.typeFilters.map(({ type, count }) => ({ type, count })),
      ).toEqual([
        { type: null, count: 4 },
        { type: "action", count: 2 },
        { type: "plan", count: 2 },
      ]);

      const uncategorized = getDashboardView(db, { show: "uncategorized" });
      expect(uncategorized.items).toHaveLength(2);
      expect(
        uncategorized.items.every(
          (item) => item.category.isFallback && item.topicId === null,
        ),
      ).toBe(true);

      const invalid = getDashboardView(db, { show: "not-a-filter" });
      expect(invalid.totalItemCount).toBe(14);
      expect(invalid.activeFilter.kind).toBe("all");
      expect(invalid.items).toHaveLength(14);
    } finally {
      database.close();
    }
  });

  it("combines scope, type, and name filters", async () => {
    const { database, db } = await seedDashboard();

    try {
      const priya = getDashboardView(db, { name: "priya" });
      expect(priya.items).toHaveLength(6);
      expect(priya.activeName).toBe("Priya");
      expect(
        priya.items.every(
          (item) =>
            item.saidBy === "Priya" ||
            item.owner === "Priya" ||
            item.involvedPeople.includes("Priya"),
        ),
      ).toBe(true);
      expect(
        priya.typeFilters.map(({ type, count }) => ({ type, count })),
      ).toEqual([
        { type: null, count: 6 },
        { type: "action", count: 4 },
        { type: "plan", count: 2 },
      ]);

      const combined = getDashboardView(db, {
        show: "product-planning",
        type: "plan",
        name: "Alex",
      });
      expect(combined.items).toHaveLength(2);
      expect(
        combined.items.every(
          (item) =>
            item.category.slug === "product-planning" &&
            item.type === "plan",
        ),
      ).toBe(true);
      expect(combined.activeName).toBe("Alex");
      expect(combined.activeType).toBe("plan");
      expect(
        combined.typeFilters.map(({ type, count, active }) => ({
          type,
          count,
          active,
        })),
      ).toEqual([
        { type: null, count: 2, active: false },
        { type: "plan", count: 2, active: true },
      ]);

      const urgentForPriya = getDashboardView(db, {
        show: "urges",
        type: "action",
        name: "Priya",
      });
      expect(urgentForPriya.items).toHaveLength(1);
      expect(urgentForPriya.scopeKey).toBe("urges");
    } finally {
      database.close();
    }
  });

  it("keeps empty active filters visible and falls back for invalid URLs", async () => {
    const { database, db } = await seedDashboard();

    try {
      const empty = getDashboardView(db, { show: "security" });
      expect(empty.items).toHaveLength(0);
      expect(empty.activeFilter).toMatchObject({
        label: "Security",
        kind: "category",
      });
      expect(
        empty.switchEntries.find((entry) => entry.key === "security"),
      ).toMatchObject({ count: 0, active: true });

      const emptyType = getDashboardView(db, {
        show: "product-planning",
        type: "decision",
      });
      expect(emptyType.items).toHaveLength(0);
      expect(
        emptyType.typeFilters.find((entry) => entry.type === "decision"),
      ).toMatchObject({ count: 0, active: true });

      const unknownName = getDashboardView(db, { name: "Nobody" });
      expect(unknownName.activeName).toBeNull();
      expect(unknownName.items).toHaveLength(14);
    } finally {
      database.close();
    }
  });

  it("filters by relative dates and a custom date", async () => {
    const { database, db } = await seedDashboard();
    const now = new Date("2026-09-03T12:00:00.000Z");

    try {
      const twoDaysAgo = getDashboardView(db, { date: "2d" }, now);
      expect(twoDaysAgo.items).toHaveLength(7);
      expect(twoDaysAgo.activeDate).toBe("2d");
      expect(
        twoDaysAgo.dateFilters.find((entry) => entry.key === "2d"),
      ).toMatchObject({ active: true });
      expect(twoDaysAgo.activeType).toBeNull();

      const today = getDashboardView(db, { date: "today" }, now);
      expect(today.items).toHaveLength(0);
      expect(today.activeDate).toBe("today");

      const yesterday = getDashboardView(
        db,
        { date: "yesterday" },
        new Date("2026-10-02T12:00:00.000Z"),
      );
      expect(yesterday.items).toHaveLength(7);
      expect(yesterday.activeDate).toBe("yesterday");

      const custom = getDashboardView(
        db,
        { date: "2026-10-01" },
        now,
      );
      expect(custom.items).toHaveLength(7);
      expect(custom.activeDate).toBe("2026-10-01");
      expect(
        custom.dateFilters.find((entry) => entry.key === null),
      ).toMatchObject({ active: false });

      const combined = getDashboardView(
        db,
        { date: "2026-09-01", type: "action", name: "Priya" },
        now,
      );
      expect(combined.items).toHaveLength(2);
      expect(
        combined.items.every(
          (item) =>
            item.type === "action" &&
            item.meetingDate === "2026-09-01" &&
            item.saidBy === "Priya",
        ),
      ).toBe(true);

      const invalid = getDashboardView(db, { date: "not-a-date" }, now);
      expect(invalid.activeDate).toBeNull();
      expect(invalid.items).toHaveLength(14);
    } finally {
      database.close();
    }
  });
});
