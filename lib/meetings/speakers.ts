import type { Citation, ExtractedMeeting } from "./contracts";

type LabeledLine = {
  speaker: string;
  timestamp: string | null;
  content: string;
  normalized: string;
  normalizedContent: string;
};

const SPEAKER_LINE =
  /^\s*(?:\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*)?([A-Z][A-Za-z0-9.'-]*(?:\s+[A-Z][A-Za-z0-9.'-]*){0,4})\s*:\s*(.+)$/;
const NON_SPEAKER_LABELS = new Set([
  "notes",
  "agenda",
  "summary",
  "action items",
  "action item",
  "actions",
  "decisions",
  "questions",
  "transcript",
  "meeting",
  "attendees",
  "participants",
  "tldr",
  "next steps",
]);

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

function parseLabeledLines(transcript: string): LabeledLine[] {
  const lines: LabeledLine[] = [];

  for (const line of transcript.split(/\r?\n/)) {
    const match = SPEAKER_LINE.exec(line);

    if (!match) {
      continue;
    }

    const speaker = match[2].trim();

    if (NON_SPEAKER_LABELS.has(speaker.toLowerCase())) {
      continue;
    }

    const content = match[3].trim();
    lines.push({
      speaker,
      timestamp: match[1] ?? null,
      content,
      normalized: normalizeText(line),
      normalizedContent: normalizeText(content),
    });
  }

  return lines;
}

function fillCitation(
  citation: Citation,
  lines: LabeledLine[],
): Citation {
  if (
    citation.source !== "transcript" ||
    (citation.speaker?.trim().length ?? 0) > 0 ||
    !citation.quote
  ) {
    return citation;
  }

  const quote = normalizeText(citation.quote);

  if (!quote) {
    return citation;
  }

  const matches = lines.filter(
    (line) =>
      line.normalized.includes(quote) ||
      line.normalizedContent.includes(quote),
  );
  const speakers = new Set(matches.map((line) => line.speaker));

  if (speakers.size !== 1) {
    return citation;
  }

  const timestamps = new Set(
    matches
      .map((line) => line.timestamp)
      .filter((timestamp): timestamp is string => Boolean(timestamp)),
  );

  return {
    ...citation,
    speaker: [...speakers][0],
    timestamp:
      citation.timestamp ??
      (timestamps.size === 1 ? [...timestamps][0] : null),
  };
}

function fillItems<T extends { citations: Citation[] }>(
  items: T[],
  lines: LabeledLine[],
): T[] {
  return items.map((item) => ({
    ...item,
    citations: item.citations.map((citation) =>
      fillCitation(citation, lines),
    ),
  }));
}

/**
 * Fills citation attribution only when the transcript has explicit
 * speaker-labelled lines and the quoted text identifies one speaker.
 */
export function applyTranscriptSpeakers(
  extracted: ExtractedMeeting,
  transcript: string,
): ExtractedMeeting {
  const lines = parseLabeledLines(transcript);
  const speakers = new Set(lines.map((line) => line.speaker));

  if (speakers.size < 2) {
    return extracted;
  }

  return {
    ...extracted,
    questions: fillItems(extracted.questions, lines),
    plans: fillItems(extracted.plans, lines),
    decisions: fillItems(extracted.decisions, lines),
    actionItems: fillItems(extracted.actionItems, lines),
  };
}
