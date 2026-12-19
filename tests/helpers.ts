import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createDatabase, type AppDatabase } from "@/lib/db/client";
import type {
  ExtractedMeeting,
  MeetingInput,
} from "@/lib/meetings/contracts";
import { meetingInputSchema } from "@/lib/meetings/contracts";
import type { MeetingExtractor } from "@/lib/meetings/extractor";

export const baseTranscript = `Alex: Welcome. We need to settle the launch date and a backup plan.
Priya: I can send the revised launch plan by Friday.
Alex: Let's go with October 14 for the launch. Do we have a backup date if legal review slips?
Jordan: Not yet. I will book the pricing review with finance for next Tuesday.
Alex: Good. The pricing review should happen before launch.`;

export const baseTldrActions = `- Priya to send the revised launch plan by Friday
- Jordan to book the pricing review with finance`;

export const baseInput: MeetingInput = meetingInputSchema.parse({
  title: "Launch planning sync",
  meetingDate: "2026-10-01",
  transcript: baseTranscript,
  tldrActions: baseTldrActions,
});

export const testCategories = [
  {
    id: 1,
    name: "Development",
    description: "Feature delivery and code health.",
    isFallback: false,
  },
  {
    id: 7,
    name: "Product / Planning",
    description: "Roadmap, requirements, and scope.",
    isFallback: false,
  },
  {
    id: 8,
    name: "Uncategorized",
    description: null,
    isFallback: true,
  },
];

export function makeExtraction(
  overrides: Partial<ExtractedMeeting> = {},
): ExtractedMeeting {
  return {
    topics: [
      {
        name: "Launch planning",
        summary:
          "The team chose an October 14 launch target and asked about contingency planning for legal review.",
        categoryId: 1,
      },
      {
        name: "Pricing review",
        summary:
          "A pricing review with finance will take place before the launch.",
        categoryId: 7,
      },
    ],
    questions: [
      {
        topic: "Launch planning",
        text: "What is the backup launch date if legal review slips?",
        saidBy: "Alex",
        owner: null,
        dueDate: null,
        involvedPeople: ["Alex"],
        urgent: false,
        citations: [
          {
            source: "transcript",
            quote: "Do we have a backup date if legal review slips?",
            speaker: "Alex",
            timestamp: null,
          },
        ],
      },
    ],
    plans: [
      {
        topic: "Launch planning",
        text: "Send the revised launch plan.",
        saidBy: "Priya",
        owner: "Priya",
        dueDate: "by Friday",
        involvedPeople: ["Priya"],
        urgent: false,
        citations: [
          {
            source: "transcript",
            quote: "I can send the revised launch plan by Friday.",
            speaker: "Priya",
            timestamp: null,
          },
        ],
      },
      {
        topic: "Pricing review",
        text: "Complete the pricing review before launch.",
        saidBy: "Alex",
        owner: null,
        dueDate: "before launch",
        involvedPeople: ["Alex"],
        urgent: false,
        citations: [
          {
            source: "transcript",
            quote: "The pricing review should happen before launch.",
            speaker: "Alex",
            timestamp: null,
          },
        ],
      },
    ],
    decisions: [
      {
        topic: "Launch planning",
        text: "Use October 14 as the launch date.",
        saidBy: "Alex",
        owner: null,
        dueDate: null,
        involvedPeople: ["Alex"],
        urgent: false,
        rationale: null,
        citations: [
          {
            source: "transcript",
            quote: "Let's go with October 14 for the launch.",
            speaker: "Alex",
            timestamp: null,
          },
        ],
      },
    ],
    actionItems: [
      {
        topic: "Launch planning",
        text: "Send the revised launch plan.",
        saidBy: "Priya",
        owner: "Priya",
        dueDate: "Friday",
        involvedPeople: ["Priya", "Alex"],
        urgent: false,
        source: "both",
        citations: [
          {
            source: "transcript",
            quote: "I can send the revised launch plan by Friday.",
            speaker: "Priya",
            timestamp: null,
          },
          {
            source: "tldr",
            quote: "- Priya to send the revised launch plan by Friday",
            speaker: null,
            timestamp: null,
          },
        ],
      },
      {
        topic: "Pricing review",
        text: "Book the pricing review with finance.",
        saidBy: "Jordan",
        owner: "Jordan",
        dueDate: "next Tuesday",
        involvedPeople: ["Jordan"],
        urgent: false,
        source: "both",
        citations: [
          {
            source: "transcript",
            quote:
              "I will book the pricing review with finance for next Tuesday.",
            speaker: "Jordan",
            timestamp: null,
          },
          {
            source: "tldr",
            quote: "- Jordan to book the pricing review with finance",
            speaker: null,
            timestamp: null,
          },
        ],
      },
    ],
    ...overrides,
  };
}

export function fakeExtractor(
  outputs: Array<ExtractedMeeting | Error>,
): { extractor: MeetingExtractor; calls: () => number } {
  let callCount = 0;

  return {
    extractor: async () => {
      const output = outputs[Math.min(callCount, outputs.length - 1)];
      callCount += 1;

      if (!output) {
        throw new Error("No fake extraction configured");
      }

      if (output instanceof Error) {
        throw output;
      }

      return structuredClone(output);
    },
    calls: () => callCount,
  };
}

export type TestDatabase = {
  db: AppDatabase;
  close: () => void;
};

export function openTestDatabase(): TestDatabase {
  const directory = mkdtempSync(path.join(os.tmpdir(), "cahoscatch-test-"));
  const databasePath = path.join(directory, "meetings.db");
  const connection = createDatabase(databasePath);

  return {
    db: connection.db,
    close: () => {
      connection.close();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}
