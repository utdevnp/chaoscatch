import type { ActionSource, MeetingStatus } from "@/lib/db/schema";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(date: Date): string {
  return dateFormatter.format(date);
}

export function formatRelativeDay(date: Date, now: Date = new Date()): string {
  const dayNumber = (value: Date) =>
    Date.UTC(
      value.getUTCFullYear(),
      value.getUTCMonth(),
      value.getUTCDate(),
    ) / 86_400_000;
  const difference = Math.round(dayNumber(date) - dayNumber(now));

  if (difference === 0) {
    return "today";
  }

  if (difference === -1) {
    return "yesterday";
  }

  if (difference < 0) {
    return `${-difference} days ago`;
  }

  if (difference === 1) {
    return "tomorrow";
  }

  return `in ${difference} days`;
}

export function formatMeetingDateLabel(
  meetingDate: string | null,
  createdAt: Date,
): string {
  if (meetingDate) {
    const parsed = new Date(`${meetingDate}T00:00:00.000Z`);

    if (!Number.isNaN(parsed.getTime())) {
      return dateFormatter.format(parsed);
    }
  }

  return dateFormatter.format(createdAt);
}

export function meetingTitle(title: string | null): string {
  return title?.trim() || "Untitled meeting";
}

export function statusLabel(status: MeetingStatus): string {
  switch (status) {
    case "ready":
      return "Ready";
    case "processing":
      return "Extracting";
    case "failed":
      return "Needs attention";
  }
}

export function sourceLabel(source: ActionSource): string {
  switch (source) {
    case "tldr":
      return "TL;DR";
    case "transcript":
      return "Transcript";
    case "both":
      return "TL;DR + transcript";
  }
}

export function citationSourceLabel(source: "transcript" | "tldr"): string {
  return source === "tldr" ? "TL;DR" : "Transcript";
}

export function countLabel(count: number, singular: string, plural?: string) {
  return `${count} ${count === 1 ? singular : (plural ?? `${singular}s`)}`;
}
