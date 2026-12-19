export const CATEGORY_TONES = [
  "green",
  "blue",
  "rust",
  "ochre",
  "violet",
  "slate",
] as const;

export type CategoryTone = (typeof CATEGORY_TONES)[number];

export function categoryToneFor(
  categoryId: number,
  isFallback: boolean,
): CategoryTone {
  if (isFallback) {
    return "slate";
  }

  return CATEGORY_TONES[(categoryId - 1) % CATEGORY_TONES.length];
}

export const UNCATEGORIZED_SLUG = "uncategorized";
export const ACTION_ITEMS_FILTER = "action-items";
export const URGES_FILTER = "urges";

export const RESERVED_CATEGORY_SLUGS = new Set([
  UNCATEGORIZED_SLUG,
  ACTION_ITEMS_FILTER,
  URGES_FILTER,
]);

export const RESERVED_CATEGORY_NAMES = new Set([
  "action items",
  "urges",
  "uncategorized",
]);

export function normalizedCategoryName(name: string): string {
  return name.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}
