import type {
  ActionSource,
  Citation,
  ExtractedMeeting,
  ExtractionSource,
} from "./contracts";
import {
  normalizeForCitationMatch,
  normalizeTopicReference,
  topicSlug,
} from "./normalize";

export type PreparedTopic = {
  slug: string;
  name: string;
  summary: string;
  suggestedCategoryId: number | null;
};

type PreparedItemFields = {
  text: string;
  saidBy: string | null;
  owner: string | null;
  dueDate: string | null;
  involvedPeople: string[];
  urgent: boolean;
  citations: Citation[];
};

export type PreparedQuestion = PreparedItemFields & {
  topicSlug: string | null;
};

export type PreparedPlan = PreparedItemFields & {
  topicSlug: string | null;
};

export type PreparedDecision = PreparedItemFields & {
  topicSlug: string | null;
  rationale: string | null;
};

export type PreparedActionItem = PreparedItemFields & {
  topicSlug: string | null;
  source: ActionSource;
};

export type PreparedExtraction = {
  topics: PreparedTopic[];
  questions: PreparedQuestion[];
  plans: PreparedPlan[];
  decisions: PreparedDecision[];
  actionItems: PreparedActionItem[];
};

export type GroundingIssue = {
  path: string;
  message: string;
};

export function groundingIssues(
  extraction: ExtractedMeeting,
  source: ExtractionSource,
): GroundingIssue[] {
  const sourceText = {
    transcript: normalizeForCitationMatch(source.transcript),
    tldr: normalizeForCitationMatch(source.tldrActions),
  };
  const issues: GroundingIssue[] = [];

  const collections = [
    ["questions", extraction.questions],
    ["plans", extraction.plans],
    ["decisions", extraction.decisions],
    ["actionItems", extraction.actionItems],
  ] as const;

  for (const [collectionName, items] of collections) {
    items.forEach((item, itemIndex) => {
      item.citations.forEach((citation, citationIndex) => {
        const quote = normalizeForCitationMatch(citation.quote);
        const available = sourceText[citation.source];

        if (quote.length === 0 || !available.includes(quote)) {
          issues.push({
            path: `${collectionName}[${itemIndex}].citations[${citationIndex}]`,
            message: `Quote was not found verbatim in the ${citation.source === "tldr" ? "TL;DR action items" : "transcript"}.`,
          });
        }
      });
    });
  }

  return issues;
}

/**
 * Collapses topic aliases that normalize to the same slug and replaces model
 * topic names with those canonical slugs for persistence.
 */
export function prepareExtraction(
  extraction: ExtractedMeeting,
): PreparedExtraction {
  const topicsBySlug = new Map<string, PreparedTopic>();
  const slugByReference = new Map<string, string>();
  const summaryKeysBySlug = new Map<string, Set<string>>();

  for (const topic of extraction.topics) {
    const slug = topicSlug(topic.name);
    const existing = topicsBySlug.get(slug);

    if (!existing) {
      topicsBySlug.set(slug, {
        slug,
        name: topic.name,
        summary: topic.summary,
        suggestedCategoryId: topic.categoryId,
      });
      summaryKeysBySlug.set(slug, new Set([normalizeSummary(topic.summary)]));
    } else {
      const summaries = summaryKeysBySlug.get(slug) ?? new Set<string>();
      const normalizedSummary = normalizeSummary(topic.summary);

      if (!summaries.has(normalizedSummary)) {
        existing.summary = `${existing.summary}\n\n${topic.summary}`;
        summaries.add(normalizedSummary);
        summaryKeysBySlug.set(slug, summaries);
      }

      if (
        existing.suggestedCategoryId === null &&
        topic.categoryId !== null
      ) {
        existing.suggestedCategoryId = topic.categoryId;
      }
    }

    slugByReference.set(normalizeTopicReference(topic.name), slug);
  }

  const resolveTopic = (topic: string | null): string | null => {
    if (topic === null) {
      return null;
    }

    return slugByReference.get(normalizeTopicReference(topic)) ?? null;
  };

  return {
    topics: [...topicsBySlug.values()],
    questions: extraction.questions.map((item) => ({
      topicSlug: resolveTopic(item.topic),
      text: item.text,
      saidBy: item.saidBy,
      owner: item.owner,
      dueDate: item.dueDate,
      involvedPeople: normalizePeople(item.involvedPeople),
      urgent: item.urgent,
      citations: item.citations,
    })),
    plans: extraction.plans.map((item) => ({
      topicSlug: resolveTopic(item.topic),
      text: item.text,
      saidBy: item.saidBy,
      owner: item.owner,
      dueDate: item.dueDate,
      involvedPeople: normalizePeople(item.involvedPeople),
      urgent: item.urgent,
      citations: item.citations,
    })),
    decisions: extraction.decisions.map((item) => ({
      topicSlug: resolveTopic(item.topic),
      text: item.text,
      saidBy: item.saidBy,
      owner: item.owner,
      dueDate: item.dueDate,
      involvedPeople: normalizePeople(item.involvedPeople),
      urgent: item.urgent,
      rationale: item.rationale,
      citations: item.citations,
    })),
    actionItems: extraction.actionItems.map((item) => ({
      topicSlug: resolveTopic(item.topic),
      text: item.text,
      saidBy: item.saidBy,
      owner: item.owner,
      dueDate: item.dueDate,
      involvedPeople: normalizePeople(item.involvedPeople),
      urgent: item.urgent,
      source: item.source,
      citations: item.citations,
    })),
  };
}

function normalizeSummary(summary: string): string {
  return normalizeTopicReference(summary);
}

function normalizePeople(people: string[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const person of people) {
    const name = person.trim();
    const key = name.toLowerCase();

    if (name && !seen.has(key)) {
      seen.add(key);
      normalized.push(name);
    }
  }

  return normalized;
}
