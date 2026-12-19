import { and, eq, max } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import { categories, topics } from "../db/schema";
import {
  normalizedCategoryName,
  RESERVED_CATEGORY_NAMES,
  RESERVED_CATEGORY_SLUGS,
} from "./constants";
import { getCategoryById, listCategories } from "./read";
import type { CategoryView } from "./types";
import { topicSlug } from "../meetings/normalize";

export type CategoryErrorCode =
  | "CATEGORY_NOT_FOUND"
  | "TOPIC_NOT_FOUND"
  | "CATEGORY_CONFLICT"
  | "CATEGORY_PROTECTED"
  | "CATEGORY_IN_USE"
  | "INVALID_CATEGORY_ORDER";

export class CategoryError extends Error {
  readonly code: CategoryErrorCode;

  constructor(code: CategoryErrorCode, message: string) {
    super(message);
    this.name = "CategoryError";
    this.code = code;
  }
}

function categorySlugBase(name: string): string {
  return topicSlug(name);
}

function uniqueCategorySlug(db: AppDatabase, name: string): string {
  const existing = new Set(listCategories(db).map((category) => category.slug));
  const base = categorySlugBase(name);

  if (!RESERVED_CATEGORY_SLUGS.has(base) && !existing.has(base)) {
    return base;
  }

  let suffix = 2;

  while (existing.has(`${base}-${suffix}`)) {
    suffix += 1;
  }

  return `${base}-${suffix}`;
}

function assertUsableName(db: AppDatabase, name: string, exceptId?: number) {
  const nameKey = normalizedCategoryName(name);
  const slug = categorySlugBase(name);

  if (
    RESERVED_CATEGORY_NAMES.has(nameKey) ||
    RESERVED_CATEGORY_SLUGS.has(slug)
  ) {
    throw new CategoryError(
      "CATEGORY_CONFLICT",
      `"${name}" is reserved for an automatic view.`,
    );
  }

  const conflicting = db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.nameKey, nameKey))
    .get();

  if (conflicting && conflicting.id !== exceptId) {
    throw new CategoryError(
      "CATEGORY_CONFLICT",
      "A category with that name already exists.",
    );
  }

  return nameKey;
}

export function createCategory(
  db: AppDatabase,
  input: { name: string; description: string | null },
  now: Date = new Date(),
): CategoryView {
  const name = input.name.trim();
  const nameKey = assertUsableName(db, name);
  const slug = uniqueCategorySlug(db, name);
  const currentMax = db
    .select({ position: max(categories.position) })
    .from(categories)
    .where(eq(categories.isFallback, false))
    .get()?.position;

  const inserted = db
    .insert(categories)
    .values({
      slug,
      name,
      nameKey,
      description: input.description?.trim() || null,
      position: (currentMax ?? -1) + 1,
      isFallback: false,
      createdAt: now,
      updatedAt: now,
    })
    .returning()
    .get();

  return getCategoryById(db, inserted.id) as CategoryView;
}

export function updateCategory(
  db: AppDatabase,
  categoryId: number,
  input: { name: string; description: string | null },
  now: Date = new Date(),
): CategoryView {
  const existing = getCategoryById(db, categoryId);

  if (!existing) {
    throw new CategoryError("CATEGORY_NOT_FOUND", "Category not found.");
  }

  if (existing.isFallback) {
    throw new CategoryError(
      "CATEGORY_PROTECTED",
      "Uncategorized is the protected fallback and cannot be edited.",
    );
  }

  const name = input.name.trim();
  const nameKey = assertUsableName(db, name, categoryId);

  db.update(categories)
    .set({
      name,
      nameKey,
      description: input.description?.trim() || null,
      updatedAt: now,
    })
    .where(eq(categories.id, categoryId))
    .run();

  return getCategoryById(db, categoryId) as CategoryView;
}

export function deleteCategory(db: AppDatabase, categoryId: number) {
  const existing = getCategoryById(db, categoryId);

  if (!existing) {
    throw new CategoryError("CATEGORY_NOT_FOUND", "Category not found.");
  }

  if (existing.isFallback) {
    throw new CategoryError(
      "CATEGORY_PROTECTED",
      "Uncategorized is the protected fallback and cannot be deleted.",
    );
  }

  const inUse = db
    .select({ id: topics.id })
    .from(topics)
    .where(eq(topics.categoryId, categoryId))
    .limit(1)
    .get();

  if (inUse) {
    throw new CategoryError(
      "CATEGORY_IN_USE",
      "Move the topics in this category before deleting it.",
    );
  }

  db.delete(categories).where(eq(categories.id, categoryId)).run();
}

export function reorderCategories(db: AppDatabase, ids: number[]) {
  const current = listCategories(db);
  const movable = current.filter((category) => !category.isFallback);
  const requested = new Set(ids);

  if (
    ids.length !== movable.length ||
    requested.size !== ids.length ||
    movable.some((category) => !requested.has(category.id))
  ) {
    throw new CategoryError(
      "INVALID_CATEGORY_ORDER",
      "The category order must include every editable category exactly once.",
    );
  }

  db.transaction((tx) => {
    ids.forEach((id, index) => {
      tx.update(categories)
        .set({ position: index })
        .where(and(eq(categories.id, id), eq(categories.isFallback, false)))
        .run();
    });
  });
}

export function setTopicCategory(
  db: AppDatabase,
  topicSlugValue: string,
  categoryId: number,
  now: Date = new Date(),
) {
  const topic = db
    .select({ id: topics.id, slug: topics.slug, name: topics.name })
    .from(topics)
    .where(eq(topics.slug, topicSlugValue))
    .get();

  if (!topic) {
    throw new CategoryError("TOPIC_NOT_FOUND", "Topic not found.");
  }

  const category = getCategoryById(db, categoryId);

  if (!category) {
    throw new CategoryError("CATEGORY_NOT_FOUND", "Category not found.");
  }

  db.update(topics)
    .set({
      categoryId: category.id,
      categorySource: "manual",
      categoryUpdatedAt: now,
    })
    .where(eq(topics.id, topic.id))
    .run();

  return { topic, category };
}
