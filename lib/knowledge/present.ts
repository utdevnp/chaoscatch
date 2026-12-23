import type {
  KnowledgeConfidenceTier,
  KnowledgeKind,
  KnowledgeStatus,
} from "../db/schema";

export const KNOWLEDGE_KIND_LABELS: Record<KnowledgeKind, string> = {
  decision: "Decision",
  fact: "Fact",
  policy: "Policy",
  procedure: "Procedure",
  risk: "Risk",
  term: "Term",
};

export const KNOWLEDGE_STATUS_LABELS: Record<KnowledgeStatus, string> = {
  draft: "Needs review",
  reviewed: "Reviewed",
};

export function confidenceTierClass(
  tier: KnowledgeConfidenceTier,
): string {
  switch (tier) {
    case "high":
      return "border-[#d4e3d8] bg-[#e5f0e9] text-[#1d5c43]";
    case "medium":
      return "border-[#eadfc5] bg-[#fbf2df] text-[#8a6215]";
    case "low":
      return "border-line bg-white/60 text-muted";
  }
}
