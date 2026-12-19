import { describe, expect, it } from "vitest";
import {
  extractionSchema,
  meetingInputSchema,
} from "@/lib/meetings/contracts";
import {
  normalizeForCitationMatch,
  normalizeTopicReference,
  topicSlug,
} from "@/lib/meetings/normalize";
import {
  groundingIssues,
  prepareExtraction,
} from "@/lib/meetings/prepare";
import {
  baseInput,
  makeExtraction,
} from "./helpers";

const sources = {
  transcript: baseInput.transcript,
  tldrActions: baseInput.tldrActions,
};

describe("topic normalization", () => {
  it("normalizes case, spacing, punctuation, and accents", () => {
    expect(topicSlug("Launch Planning")).toBe("launch-planning");
    expect(topicSlug("  launch   planning! ")).toBe("launch-planning");
    expect(topicSlug("Crème Brûlée")).toBe("creme-brulee");
    expect(topicSlug("Q3 / Pricing Review")).toBe("q3-pricing-review");
  });

  it("keeps non-Latin letters and gives punctuation-only names a stable fallback", () => {
    expect(topicSlug("产品 路线")).toBe("产品-路线");
    expect(topicSlug("Growth — 2026")).toBe("growth-2026");

    const fallback = topicSlug("!!!");
    expect(fallback).toMatch(/^topic-[a-f0-9]{10}$/);
    expect(topicSlug("!!!")).toBe(fallback);
    expect(topicSlug("???")).not.toBe(fallback);
  });

  it("uses a looser normalized form only for model topic references", () => {
    expect(normalizeTopicReference("  Launch   Planning ")).toBe(
      "launch planning",
    );
    expect(normalizeForCitationMatch("A  quote\nfrom the source")).toBe(
      "a quote from the source",
    );
  });
});

describe("extraction validation", () => {
  it("accepts the complete fixture and rejects unknown topic references", () => {
    const extraction = makeExtraction();
    expect(extractionSchema.safeParse(extraction).success).toBe(true);

    const invalid = makeExtraction({
      topics: extraction.topics.slice(0, 1),
    });
    const result = extractionSchema.safeParse(invalid);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) =>
          issue.message.includes('Topic "Pricing review"'),
        ),
      ).toBe(true);
    }
  });

  it("requires at least one citation on every extracted item", () => {
    const extraction = makeExtraction();
    extraction.questions[0].citations = [];
    expect(extractionSchema.safeParse(extraction).success).toBe(false);
  });
});

describe("meeting input validation", () => {
  it("normalizes optional fields and only requires a non-empty transcript", () => {
    const parsed = meetingInputSchema.parse({
      title: "  ",
      meetingDate: "",
      transcript: "  A short meeting.  ",
    });

    expect(parsed).toEqual({
      title: null,
      meetingDate: null,
      transcript: "A short meeting.",
      tldrActions: "",
    });
  });

  it("rejects a missing transcript and impossible dates", () => {
    expect(
      meetingInputSchema.safeParse({
        title: "No transcript",
        meetingDate: "2026-02-30",
        transcript: "   ",
      }).success,
    ).toBe(false);
    expect(
      meetingInputSchema.safeParse({
        transcript: "A meeting",
        meetingDate: "2026-02-30",
      }).success,
    ).toBe(false);
  });
});

describe("citation grounding", () => {
  it("accepts quotes that differ only by case and whitespace", () => {
    const extraction = makeExtraction();
    extraction.questions[0].citations[0].quote =
      "DO WE HAVE A BACKUP DATE\nIF LEGAL REVIEW SLIPS?";
    extraction.questions[0].citations[0].source = "transcript";

    expect(groundingIssues(extraction, sources)).toEqual([]);
  });

  it("rejects paraphrases and citations attributed to the wrong source", () => {
    const extraction = makeExtraction();
    extraction.plans[0].citations[0].quote =
      "Priya will circulate an updated launch plan.";
    extraction.actionItems[0].citations[0].source = "tldr";

    const issues = groundingIssues(extraction, sources);

    expect(issues.length).toBe(2);
    expect(issues[0].message).toContain("transcript");
    expect(issues[1].message).toContain("TL;DR action items");
  });
});

describe("extraction preparation", () => {
  it("collapses aliases, combines distinct summaries, and maps items to slugs", () => {
    const extraction = makeExtraction({
      topics: [
        {
          name: "Launch Planning",
          summary: "The team picked a launch date.",
          categoryId: 7,
        },
        {
          name: "launch-planning",
          summary: "Contingency planning for legal review is still open.",
          categoryId: 7,
        },
        {
          name: "Pricing Review",
          summary: "Finance will review pricing before launch.",
          categoryId: 1,
        },
      ],
      actionItems: [
        ...makeExtraction().actionItems,
        {
          topic: null,
          text: "Share the launch notes with the wider team.",
          saidBy: "Alex",
          owner: null,
          dueDate: null,
          involvedPeople: ["Alex"],
          urgent: false,
          source: "transcript",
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
    });

    const prepared = prepareExtraction(extraction);

    expect(prepared.topics).toHaveLength(2);
    expect(prepared.topics[0]).toMatchObject({
      slug: "launch-planning",
      name: "Launch Planning",
    });
    expect(prepared.topics[0].summary).toContain("picked a launch date");
    expect(prepared.topics[0].summary).toContain("Contingency planning");
    expect(prepared.actionItems[0].topicSlug).toBe("launch-planning");
    expect(prepared.actionItems[2].topicSlug).toBeNull();
    expect(prepared.questions[0].topicSlug).toBe("launch-planning");
  });

  it("does not repeat an identical duplicate summary", () => {
    const summary = "The team picked a launch date.";
    const prepared = prepareExtraction(
      makeExtraction({
        topics: [
          { name: "Launch Planning", summary, categoryId: 7 },
          { name: "launch-planning", summary: `  ${summary}  `, categoryId: 7 },
        ],
      }),
    );

    expect(prepared.topics).toHaveLength(1);
    expect(prepared.topics[0].summary).toBe(summary);
  });
});
