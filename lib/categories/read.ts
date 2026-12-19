import { asc, count, eq } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import {
  actionItems,
  categories,
  decisions,
  plans,
  questions,
  topics,
} from "../db/schema";
import { categoryToneFor } from "./constants";
import type { CategoryView, CategoryWithUsage } from "./types";

type CategoryRow = typeof categories.$inferSelect;

function toCategoryView(row: CategoryRow): CategoryView {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    position: row.position,
    isFallback: row.isFallback,
    tone: categoryToneFor(row.id, row.isFallback),
  };
}

export function listCategories(db: AppDatabase): CategoryView[] {
  return db
    .select()
    .from(categories)
    .orderBy(asc(categories.position), asc(categories.id))
    .all()
    .map(toCategoryView);
}

export function listCategoriesWithUsage(
  db: AppDatabase,
): CategoryWithUsage[] {
  const categoryRows = listCategories(db);
  const usageRows = db
    .select({
      categoryId: topics.categoryId,
      count: count(),
    })
    .from(topics)
    .groupBy(topics.categoryId)
    .all();
  const usage = new Map(
    usageRows.map((row) => [row.categoryId, Number(row.count)]),
  );

  return categoryRows.map((category) => ({
    ...category,
    topicCount: usage.get(category.id) ?? 0,
  }));
}

export function getCategoryById(
  db: AppDatabase,
  categoryId: number,
): CategoryView | null {
  const row = db
    .select()
    .from(categories)
    .where(eq(categories.id, categoryId))
    .get();

  return row ? toCategoryView(row) : null;
}

export function getCategoryBySlug(
  db: AppDatabase,
  slug: string,
): CategoryView | null {
  const row = db
    .select()
    .from(categories)
    .where(eq(categories.slug, slug))
    .get();

  return row ? toCategoryView(row) : null;
}

export type BackfillStatus = {
  unclassifiedTopics: number;
  unprocessedItems: number;
};

export function getBackfillStatus(db: AppDatabase): BackfillStatus {
  const unclassifiedTopics = db
    .select({ count: count() })
    .from(topics)
    .where(eq(topics.categorySource, "fallback"))
    .get()?.count;
  const unprocessedItems = [
    questions,
    plans,
    decisions,
    actionItems,
  ].reduce(
    (total, table) =>
      total +
      Number(
        db
          .select({ count: count() })
          .from(table)
          .where(eq(table.urgencySource, "none"))
          .get()?.count ?? 0,
      ),
    0,
  );

  return {
    unclassifiedTopics: Number(unclassifiedTopics ?? 0),
    unprocessedItems,
  };
}
