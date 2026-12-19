import { z } from "zod";

function emptyToNull(value: unknown): unknown {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "string" && value.trim() === "") {
    return null;
  }

  return value;
}

export const categoryInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Add a category name.")
    .max(60, "Keep the category name to 60 characters or fewer."),
  description: z.preprocess(
    emptyToNull,
    z
      .string()
      .trim()
      .max(280, "Keep the description to 280 characters or fewer.")
      .nullable(),
  ),
});

export const categoryOrderSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(100),
});

export const topicCategoryInputSchema = z.object({
  categoryId: z.number().int().positive(),
});

export const itemUrgencyInputSchema = z.object({
  urgent: z.boolean(),
});
