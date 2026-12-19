import { afterEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  getCategoryBySlug,
  listCategories,
  listCategoriesWithUsage,
} from "@/lib/categories/read";
import {
  CategoryError,
  createCategory,
  deleteCategory,
  reorderCategories,
  setTopicCategory,
  updateCategory,
} from "@/lib/categories/service";
import { topics } from "@/lib/db/schema";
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
});

function expectCategoryError(action: () => unknown, code: string) {
  try {
    action();
    throw new Error("Expected a category error");
  } catch (error) {
    expect(error).toBeInstanceOf(CategoryError);
    expect((error as CategoryError).code).toBe(code);
  }
}

async function createSeededMeeting(db: TestDatabase["db"]) {
  return createMeeting(baseInput, {
    db,
    extractor: fakeExtractor([makeExtraction()]).extractor,
    now: () => new Date("2026-10-02T12:00:00.000Z"),
  });
}

describe("category management", () => {
  it("seeds the editable domains and the protected fallback", () => {
    const { db } = setupDatabase();
    const categories = listCategories(db);

    expect(categories.map((category) => category.name)).toEqual([
      "Development",
      "Infra / DevOps",
      "Prod issue",
      "Security",
      "QA / Testing",
      "People / Process",
      "Product / Planning",
      "Uncategorized",
    ]);
    expect(categories.at(-1)).toMatchObject({
      slug: "uncategorized",
      isFallback: true,
      tone: "slate",
    });
  });

  it("creates, renames, reorders, and deletes unused categories", () => {
    const { db } = setupDatabase();
    const created = createCategory(db, {
      name: "  Release readiness ",
      description: "Release gates and readiness checks.",
    });

    expect(created).toMatchObject({
      name: "Release readiness",
      slug: "release-readiness",
      description: "Release gates and readiness checks.",
    });
    expect(created.position).toBe(7);

    const renamed = updateCategory(db, created.id, {
      name: "Launch readiness",
      description: null,
    });
    expect(renamed).toMatchObject({
      name: "Launch readiness",
      slug: "release-readiness",
      description: null,
    });

    const movable = listCategories(db).filter(
      (category) => !category.isFallback,
    );
    const reversedIds = [...movable].reverse().map((category) => category.id);
    reorderCategories(db, reversedIds);
    expect(
      listCategories(db)
        .filter((category) => !category.isFallback)
        .map((category) => category.id),
    ).toEqual(reversedIds);

    deleteCategory(db, created.id);
    expect(getCategoryBySlug(db, created.slug)).toBeNull();
  });

  it("rejects reserved, missing, and duplicate category names", () => {
    const { db } = setupDatabase();

    expectCategoryError(
      () =>
        createCategory(db, {
          name: "Urges",
          description: null,
        }),
      "CATEGORY_CONFLICT",
    );
    expectCategoryError(
      () =>
        createCategory(db, {
          name: "Action Items!",
          description: null,
        }),
      "CATEGORY_CONFLICT",
    );
    expectCategoryError(
      () =>
        createCategory(db, {
          name: "development",
          description: null,
        }),
      "CATEGORY_CONFLICT",
    );
    expectCategoryError(
      () => updateCategory(db, 999, { name: "Nope", description: null }),
      "CATEGORY_NOT_FOUND",
    );
  });

  it("protects the fallback and blocks deleting a category that has topics", async () => {
    const { db } = setupDatabase();
    await createSeededMeeting(db);

    expectCategoryError(
      () =>
        updateCategory(db, 8, {
          name: "Other",
          description: null,
        }),
      "CATEGORY_PROTECTED",
    );
    expectCategoryError(
      () => deleteCategory(db, 8),
      "CATEGORY_PROTECTED",
    );
    expectCategoryError(
      () => deleteCategory(db, 1),
      "CATEGORY_IN_USE",
    );
    expectCategoryError(
      () => reorderCategories(db, [1, 2, 3, 4, 5, 6]),
      "INVALID_CATEGORY_ORDER",
    );
  });

  it("counts topics per category", async () => {
    const { db } = setupDatabase();
    await createSeededMeeting(db);

    const usage = listCategoriesWithUsage(db);
    expect(usage.find((category) => category.slug === "development")).toMatchObject({
      topicCount: 1,
    });
    expect(
      usage.find((category) => category.slug === "product-planning"),
    ).toMatchObject({ topicCount: 1 });
    expect(usage.find((category) => category.slug === "security")).toMatchObject({
      topicCount: 0,
    });
  });
});

describe("topic category rules", () => {
  it("lets a manual choice win over later AI extraction", async () => {
    const { db } = setupDatabase();
    await createSeededMeeting(db);

    setTopicCategory(db, "launch-planning", 7);
    await createMeeting(
      {
        ...baseInput,
        title: "Launch follow-up",
        meetingDate: "2026-11-01",
      },
      {
        db,
        extractor: fakeExtractor([makeExtraction()]).extractor,
        now: () => new Date("2026-11-02T12:00:00.000Z"),
      },
    );

    const topic = db
      .select()
      .from(topics)
      .where(eq(topics.slug, "launch-planning"))
      .get();
    expect(topic).toMatchObject({
      categoryId: 7,
      categorySource: "manual",
    });
  });

  it("upgrades a fallback topic on a later valid AI classification", async () => {
    const { db } = setupDatabase();
    await createSeededMeeting(db);
    db.update(topics)
      .set({ categoryId: 8, categorySource: "fallback" })
      .where(eq(topics.slug, "launch-planning"))
      .run();

    await createMeeting(
      {
        ...baseInput,
        title: "Launch follow-up",
        meetingDate: "2026-11-01",
      },
      {
        db,
        extractor: fakeExtractor([makeExtraction()]).extractor,
        now: () => new Date("2026-11-02T12:00:00.000Z"),
      },
    );

    const topic = db
      .select()
      .from(topics)
      .where(eq(topics.slug, "launch-planning"))
      .get();
    expect(topic).toMatchObject({
      categoryId: 1,
      categorySource: "ai",
    });
  });

  it("uses the fallback for unknown category IDs", async () => {
    const { db } = setupDatabase();
    const extraction = makeExtraction();
    extraction.topics[0].categoryId = 9999;

    await createMeeting(baseInput, {
      db,
      extractor: fakeExtractor([extraction]).extractor,
    });

    const topic = db
      .select()
      .from(topics)
      .where(eq(topics.slug, "launch-planning"))
      .get();
    expect(topic).toMatchObject({
      categoryId: 8,
      categorySource: "fallback",
    });
  });
});
