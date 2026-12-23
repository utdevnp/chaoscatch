import { describe, expect, it } from "vitest";
import { applyTranscriptSpeakers } from "@/lib/meetings/speakers";
import { makeExtraction } from "./helpers";

describe("transcript speaker grounding", () => {
  it("fills a missing citation speaker from an unambiguous labeled line", () => {
    const extraction = makeExtraction();
    extraction.questions[0].citations = [
      {
        source: "transcript",
        quote: "We need two approvals before the release.",
        speaker: null,
        timestamp: null,
      },
    ];
    const transcript =
      "[00:12] Priya: We need two approvals before the release.\nJordan: I will send the pricing plan.";

    const result = applyTranscriptSpeakers(extraction, transcript);

    expect(result.questions[0].citations[0]).toEqual({
      source: "transcript",
      quote: "We need two approvals before the release.",
      speaker: "Priya",
      timestamp: "00:12",
    });
  });

  it("does not guess when a quote matches different speakers", () => {
    const extraction = makeExtraction();
    extraction.questions[0].citations = [
      {
        source: "transcript",
        quote: "We need two approvals.",
        speaker: null,
        timestamp: null,
      },
    ];
    const transcript =
      "Priya: We need two approvals.\nJordan: We need two approvals.";

    const result = applyTranscriptSpeakers(extraction, transcript);

    expect(result.questions[0].citations[0].speaker).toBeNull();
  });

  it("leaves a speakerless transcript untouched", () => {
    const extraction = makeExtraction();
    extraction.questions[0].citations = [
      {
        source: "transcript",
        quote: "We need two approvals.",
        speaker: null,
        timestamp: null,
      },
    ];
    const result = applyTranscriptSpeakers(
      extraction,
      "We need two approvals.",
    );

    expect(result.questions[0].citations[0].speaker).toBeNull();
  });
});
