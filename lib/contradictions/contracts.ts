import { z } from "zod";

export const contradictionClassificationSchema = z.object({
  contradictory: z.boolean(),
  explanation: z.string().trim().min(1).max(2_000).nullable(),
  confidence: z.enum(["high", "medium", "low"]),
});

export type ContradictionClassification = z.infer<
  typeof contradictionClassificationSchema
>;

export const contradictionStatusSchema = z.object({
  status: z.enum(["open", "resolved", "dismissed"]),
});
