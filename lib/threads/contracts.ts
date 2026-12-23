import { z } from "zod";

export const threadRenameSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Add a conversation title.")
    .max(160, "Keep the conversation title to 160 characters or fewer."),
});

export const topicThreadActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("move"),
    threadId: z.number().int().positive(),
  }),
  z.object({
    action: z.literal("split"),
  }),
]);

export const threadSuggestionDecisionSchema = z.object({
  decision: z.enum(["confirm", "reject"]),
});
