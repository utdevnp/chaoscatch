import { z } from "zod";
import { normalizeTopicReference } from "./normalize";

const MAX_TRANSCRIPT_LENGTH = 100_000;
const MAX_TLDR_LENGTH = 20_000;

function emptyToNull(value: unknown): unknown {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "string" && value.trim() === "") {
    return null;
  }

  return value;
}

function isRealDate(value: string): boolean {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const meetingDateSchema = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date in YYYY-MM-DD format.")
    .refine(isRealDate, "Use a real calendar date.")
    .nullable(),
);

export const meetingDateUpdateSchema = z.object({
  meetingDate: meetingDateSchema,
});

export const meetingInputSchema = z.object({
  title: z.preprocess(
    emptyToNull,
    z
      .string()
      .trim()
      .max(120, "Keep the title to 120 characters or fewer.")
      .nullable(),
  ),
  meetingDate: meetingDateSchema,
  transcript: z
    .string()
    .trim()
    .min(1, "Paste a meeting transcript.")
    .max(
      MAX_TRANSCRIPT_LENGTH,
      `Keep the transcript to ${MAX_TRANSCRIPT_LENGTH.toLocaleString("en-US")} characters or fewer.`,
    ),
  tldrActions: z
    .string()
    .trim()
    .max(
      MAX_TLDR_LENGTH,
      `Keep the TL;DR action items to ${MAX_TLDR_LENGTH.toLocaleString("en-US")} characters or fewer.`,
    )
    .optional()
    .default(""),
});

export type MeetingInput = z.infer<typeof meetingInputSchema>;

function nullableText(max: number) {
  return z.preprocess(
    emptyToNull,
    z.string().trim().max(max).nullable(),
  );
}

export const citationSchema = z.object({
  source: z.enum(["transcript", "tldr"]),
  quote: z.string().trim().min(1).max(1_200),
  speaker: nullableText(100),
  timestamp: nullableText(60),
});

export type Citation = z.infer<typeof citationSchema>;

const citationsSchema = z.array(citationSchema).min(1).max(4);

const involvedPeopleSchema = z.array(
  z.string().trim().min(1).max(100),
).max(12).default([]);

const itemBaseShape = {
  topic: nullableText(80),
  text: z.string().trim().min(1).max(2_000),
  saidBy: nullableText(100),
  owner: nullableText(100),
  dueDate: nullableText(120),
  involvedPeople: involvedPeopleSchema,
  urgent: z.boolean().default(false),
  citations: citationsSchema,
};

const questionSchema = z.object(itemBaseShape);

const planSchema = z.object({
  ...itemBaseShape,
});

const decisionSchema = z.object({
  ...itemBaseShape,
  rationale: nullableText(2_000),
});

const actionItemSchema = z.object({
  ...itemBaseShape,
  source: z.enum(["tldr", "transcript", "both"]),
});

const topicSchema = z.object({
  name: z.string().trim().min(1).max(80),
  summary: z.string().trim().min(1).max(1_200),
  categoryId: z.number().int().positive().nullable().default(null),
});

type TopicReference = { topic: string | null };

function addUnknownTopicIssues(
  context: z.RefinementCtx,
  items: TopicReference[],
  validTopics: Set<string>,
  collectionName: string,
) {
  items.forEach((item, index) => {
    if (
      item.topic !== null &&
      !validTopics.has(normalizeTopicReference(item.topic))
    ) {
      context.addIssue({
        code: "custom",
        path: [collectionName, index, "topic"],
        message: `Topic "${item.topic}" is not in this result's topics list.`,
      });
    }
  });
}

export const extractionSchema = z
  .object({
    topics: z.array(topicSchema).max(20).default([]),
    questions: z.array(questionSchema).max(60).default([]),
    plans: z.array(planSchema).max(40).default([]),
    decisions: z.array(decisionSchema).max(40).default([]),
    actionItems: z.array(actionItemSchema).max(60).default([]),
  })
  .superRefine((value, context) => {
    const validTopics = new Set(
      value.topics.map((topic) => normalizeTopicReference(topic.name)),
    );

    addUnknownTopicIssues(context, value.questions, validTopics, "questions");
    addUnknownTopicIssues(context, value.plans, validTopics, "plans");
    addUnknownTopicIssues(context, value.decisions, validTopics, "decisions");
    addUnknownTopicIssues(
      context,
      value.actionItems,
      validTopics,
      "actionItems",
    );
  });

export type ExtractedMeeting = z.infer<typeof extractionSchema>;

export type ActionSource = ExtractedMeeting["actionItems"][number]["source"];

export type ExtractionSource = {
  transcript: string;
  tldrActions: string;
};

export type ExtractionCategory = {
  id: number;
  name: string;
  description: string | null;
  isFallback: boolean;
};

export type MeetingExtractionInput = {
  transcript: string;
  tldrActions: string;
  meetingDate: string | null;
  categories: ExtractionCategory[];
};
