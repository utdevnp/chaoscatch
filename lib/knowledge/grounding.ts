import { eq } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import {
  actionItems,
  decisions,
  plans,
  questions,
  type KnowledgeKind,
  type KnowledgeItemType,
} from "../db/schema";
import type { Citation } from "../meetings/contracts";
import type { KnowledgeDistillation } from "./contracts";

type ItemEvidence = {
  meetingId: number;
  topicId: number | null;
  saidBy: string | null;
  owner: string | null;
  citations: Citation[];
};

export type GroundedSource = {
  meetingId: number;
  topicId: number | null;
  itemType: KnowledgeItemType;
  itemId: number;
  quote: string;
  source: "transcript" | "tldr";
  speaker: string | null;
  timestamp: string | null;
  saidBy: string | null;
  owner: string | null;
};

export type GroundedKnowledge = {
  kind: KnowledgeKind;
  title: string;
  statement: string;
  detail: string | null;
  people: string[];
  sources: GroundedSource[];
};

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

function loadItemEvidence(
  db: AppDatabase,
  itemType: KnowledgeItemType,
  itemId: number,
): ItemEvidence | null {
  switch (itemType) {
    case "question":
      return (
        db.select().from(questions).where(eq(questions.id, itemId)).get() ??
        null
      );
    case "plan":
      return db.select().from(plans).where(eq(plans.id, itemId)).get() ?? null;
    case "decision":
      return (
        db.select().from(decisions).where(eq(decisions.id, itemId)).get() ??
        null
      );
    case "action":
      return (
        db.select().from(actionItems).where(eq(actionItems.id, itemId)).get() ??
        null
      );
  }
}

function matchCitation(
  citations: Citation[],
  quote: string,
): Citation | null {
  const normalizedQuote = normalizeText(quote);

  for (const citation of citations) {
    const normalizedCitation = normalizeText(citation.quote);

    if (
      normalizedCitation === normalizedQuote ||
      normalizedCitation.includes(normalizedQuote)
    ) {
      return citation;
    }
  }

  return null;
}

export function groundKnowledge(
  db: AppDatabase,
  distillation: KnowledgeDistillation,
): GroundedKnowledge[] {
  const grounded: GroundedKnowledge[] = [];

  for (const draft of distillation.entries) {
    const sources: GroundedSource[] = [];

    for (const source of draft.sources) {
      const item = loadItemEvidence(db, source.itemType, source.itemId);

      if (!item) {
        continue;
      }

      const citation = matchCitation(item.citations, source.quote);

      if (!citation) {
        continue;
      }

      sources.push({
        meetingId: item.meetingId,
        topicId: item.topicId,
        itemType: source.itemType,
        itemId: source.itemId,
        quote: source.quote,
        source: citation.source,
        speaker: citation.speaker,
        timestamp: citation.timestamp,
        saidBy: item.saidBy,
        owner: item.owner,
      });
    }

    if (sources.length > 0) {
      grounded.push({
        kind: draft.kind,
        title: draft.title,
        statement: draft.statement,
        detail: draft.detail,
        people: draft.people,
        sources,
      });
    }
  }

  return grounded;
}
