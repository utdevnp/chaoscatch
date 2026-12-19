import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { MeetingListSkeleton } from "@/components/skeletons";
import { StatusBadge } from "@/components/status-badge";
import { getDb } from "@/lib/db/client";
import {
  countLabel,
  formatMeetingDateLabel,
  meetingTitle,
} from "@/lib/format";
import { listMeetings, type MeetingSummaryView } from "@/lib/meetings/read";

export const metadata: Metadata = {
  title: "Meetings",
};

function MeetingCard({ meeting }: { meeting: MeetingSummaryView }) {
  const date = formatMeetingDateLabel(
    meeting.meetingDate,
    meeting.createdAt,
  );
  const hasExtraction = meeting.status === "ready";

  return (
    <li>
      <Link
        href={`/meetings/${meeting.id}`}
        className="group block rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(23,35,29,0.03)] transition duration-200 hover:-translate-y-0.5 hover:border-accent/35 hover:shadow-[0_10px_30px_rgba(23,35,29,0.06)] sm:p-6"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                {date}
              </span>
              <StatusBadge status={meeting.status} />
            </div>
            <h2 className="mt-3 text-pretty text-xl font-semibold leading-7 tracking-[-0.025em] text-ink transition-colors group-hover:text-accent">
              {meetingTitle(meeting.title)}
            </h2>
            <p className="mt-2 text-sm text-muted">
              {hasExtraction
                ? `${countLabel(meeting.topicCount, "topic")} · ${countLabel(meeting.actionItemCount, "action item")}`
                : meeting.status === "processing"
                  ? "Extraction in progress"
                  : "Extraction needs another attempt"}
            </p>
          </div>
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line text-muted transition-colors group-hover:border-accent/30 group-hover:bg-accent-soft group-hover:text-accent"
          >
            &rarr;
          </span>
        </div>
      </Link>
    </li>
  );
}

async function MeetingLibrary() {
  await io();
  const meetings = listMeetings(getDb());

  if (meetings.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-white/35 px-6 py-12 text-center sm:px-10">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
          Your notes start here
        </p>
        <h2 className="mt-3 text-balance text-2xl font-semibold tracking-[-0.035em] text-ink">
          Paste a transcript. Leave with a clear record.
        </h2>
        <p className="mx-auto mt-3 max-w-md text-pretty text-sm leading-6 text-muted">
          Add a meeting and Cahos Catch will organize what was discussed,
          decided, planned, and assigned, with citations back to the source.
        </p>
        <Link
          href="/meetings/new"
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-accent"
        >
          Add your first meeting
          <span aria-hidden="true">&rarr;</span>
        </Link>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {meetings.map((meeting) => (
        <MeetingCard key={meeting.id} meeting={meeting} />
      ))}
    </ul>
  );
}

export default function MeetingsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            Library
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-ink sm:text-5xl">
            Meetings
          </h1>
          <p className="mt-4 max-w-2xl text-pretty text-base leading-7 text-muted">
            Every source record you have added, newest first.
          </p>
        </div>
        <Link
          href="/meetings/new"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-accent"
        >
          Add a meeting
          <span aria-hidden="true">&rarr;</span>
        </Link>
      </div>
      <div className="mt-8">
        <Suspense fallback={<MeetingListSkeleton />}>
          <MeetingLibrary />
        </Suspense>
      </div>
    </main>
  );
}
