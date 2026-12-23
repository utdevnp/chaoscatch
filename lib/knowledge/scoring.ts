import type {
  KnowledgeConfidenceBreakdown,
  KnowledgeConfidenceTier,
  KnowledgeStatus,
} from "../db/schema";

type ScoreInput = {
  meetingId: number | null;
  source: "transcript" | "tldr";
  speaker: string | null;
  saidBy: string | null;
  owner: string | null;
};

export type ScoredConfidence = {
  confidence: number;
  tier: KnowledgeConfidenceTier;
  breakdown: KnowledgeConfidenceBreakdown;
};

function tierFor(confidence: number): KnowledgeConfidenceTier {
  if (confidence >= 80) {
    return "high";
  }

  if (confidence >= 50) {
    return "medium";
  }

  return "low";
}

export function computeConfidence(
  sources: ScoreInput[],
  status: KnowledgeStatus,
): ScoredConfidence {
  const distinctMeetings = new Set(
    sources
      .map((source) => source.meetingId)
      .filter((id): id is number => id !== null),
  );
  const corroboration = Math.min(30, distinctMeetings.size * 10);
  const hasSpeaker = sources.some(
    (source) => source.speaker && source.speaker.trim().length > 0,
  );
  const hasAttribution = sources.some(
    (source) =>
      (source.saidBy && source.saidBy.trim().length > 0) ||
      (source.owner && source.owner.trim().length > 0),
  );
  const attribution = hasSpeaker ? 25 : hasAttribution ? 10 : 0;
  const hasTranscript = sources.some((source) => source.source === "transcript");
  const hasTldr = sources.some((source) => source.source === "tldr");
  const sourceQuality = Math.min(
    25,
    (hasTranscript ? 15 : 0) + (hasTldr ? 10 : 0),
  );
  const review = status === "reviewed" ? 20 : 0;
  const confidence = corroboration + attribution + sourceQuality + review;
  const reasons = [
    `Corroboration: ${distinctMeetings.size} supporting ${distinctMeetings.size === 1 ? "meeting" : "meetings"}.`,
    hasSpeaker
      ? "Attribution: an explicit speaker is recorded."
      : hasAttribution
        ? "Attribution: only a proposer or owner is recorded, not a speaker."
        : "Attribution: no speaker, proposer, or owner is recorded.",
    hasTranscript && hasTldr
      ? "Source quality: transcript and TL;DR both support this."
      : hasTranscript
        ? "Source quality: supported by the transcript."
        : "Source quality: supported only by the TL;DR.",
    status === "reviewed"
      ? "Review: approved by a person."
      : "Review: still in draft.",
  ];

  return {
    confidence,
    tier: tierFor(confidence),
    breakdown: {
      corroboration,
      attribution,
      sourceQuality,
      review,
      reasons,
    },
  };
}
