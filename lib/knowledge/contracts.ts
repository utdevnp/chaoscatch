import { z } from "zod";
import { KNOWLEDGE_KINDS } from "../db/schema";
import { ITEM_TYPES } from "../meetings/item-types";

export const knowledgeDraftSourceSchema = z.object({
  itemType: z.enum(ITEM_TYPES),
  itemId: z.number().int().positive(),
  quote: z.string().trim().min(1).max(1_200),
});

export const knowledgeDraftSchema = z.object({
  kind: z.enum(KNOWLEDGE_KINDS),
  title: z.string().trim().min(1).max(160),
  statement: z.string().trim().min(1).max(1_200),
  detail: z.string().trim().max(3_000).nullable(),
  people: z.array(z.string().trim().min(1).max(100)).max(12).default([]),
  sources: z.array(knowledgeDraftSourceSchema).min(1).max(8),
});

export const knowledgeDistillationSchema = z.object({
  entries: z.array(knowledgeDraftSchema).max(60).default([]),
});

export type KnowledgeDraft = z.infer<typeof knowledgeDraftSchema>;
export type KnowledgeDraftSource = z.infer<typeof knowledgeDraftSourceSchema>;
export type KnowledgeDistillation = z.infer<
  typeof knowledgeDistillationSchema
>;

export const knowledgeEditSchema = z.object({
  kind: z.enum(KNOWLEDGE_KINDS),
  title: z.string().trim().min(1).max(160),
  statement: z.string().trim().min(1).max(1_200),
  detail: z.string().trim().max(3_000).nullable(),
  people: z.array(z.string().trim().min(1).max(100)).max(12).default([]),
});

export const knowledgeSourceAttributionSchema = z.object({
  speaker: z.string().trim().max(100).nullable(),
  timestamp: z.string().trim().max(60).nullable(),
});

export const knowledgeReviewSchema = z.object({
  action: z.enum(["approve", "reject"]),
});

export const knowledgeMergeSchema = z.object({
  targetId: z.number().int().positive(),
});
