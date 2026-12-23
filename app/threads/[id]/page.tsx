import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { ItemGroupsView } from "@/components/item-groups";
import { DetailSkeleton } from "@/components/skeletons";
import { ThreadManager } from "@/components/thread-manager";
import { categoryToneStyles } from "@/lib/categories/tone";
import { getDb } from "@/lib/db/client";
import {
  countLabel,
  formatDate,
  formatMeetingDateLabel,
  formatRelativeDay,
  meetingTitle,
} from "@/lib/format";
import { parsePositiveInteger } from "@/lib/meetings/ids";
import {
  getThreadChain,
  listThreads,
  type ChainMeeting,
  type ThreadChainEvent,
} from "@/lib/threads/read";

export const metadata: Metadata = {
  title: "Conversation chain",
};

function dateLabel(meeting: ChainMeeting): string {
  const relative = formatRelativeDay(meeting.effectiveDate);

  if (meeting.dateIsFallback) {
    return `Date not stated · added ${formatDate(meeting.createdAt)} · ${relative}`;
  }

  return `${formatMeetingDateLabel(meeting.meetingDate, meeting.createdAt)} · ${relative}`;
}

function statusLabel(position: "first" | "continued" | "resumed"): string {
  switch (position) {
    case "first":
      return "First recorded discussion";
    case "continued":
      return "Continued";
    case "resumed":
      return "Resumed";
  }
}

function ChainEvent({ event }: { event: ThreadChainEvent }) {
  if (event.kind === "gap") {
    return (
      <article className="rounded-2xl border border-dashed border-line bg-white/35 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              {dateLabel(event.meeting)}
            </p>
            <Link
              href={`/meetings/${event.meeting.id}`}
              className="mt-1 inline-block text-base font-semibold text-ink hover:text-accent"
            >
              {meetingTitle(event.meeting.title)}
            </Link>
          </div>
          <span className="rounded-full border border-line bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
            No recorded discussion
          </span>
        </div>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
          No linked topic was extracted for this conversation in this meeting.
          This is an observation about the recorded topics, not proof that the
          subject never came up.
        </p>
      </article>
    );
  }

  if (event.kind === "not_analyzed") {
    const reason =
      event.meeting.status === "processing"
        ? "Extraction is still running."
        : "Extraction failed for this meeting.";

    return (
      <article className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-800">
              {dateLabel(event.meeting)}
            </p>
            <Link
              href={`/meetings/${event.meeting.id}`}
              className="mt-1 inline-block text-base font-semibold text-ink hover:text-accent"
            >
              {meetingTitle(event.meeting.title)}
            </Link>
          </div>
          <span className="rounded-full border border-amber-200 bg-amber-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-amber-800">
            Not analyzed
          </span>
        </div>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-amber-900/80">
          {reason} This meeting is not counted as a meeting without discussion.
        </p>
      </article>
    );
  }

  return (
    <article className="rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(23,35,29,0.03)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            {dateLabel(event.meeting)}
          </p>
          <Link
            href={`/meetings/${event.meeting.id}`}
            className="mt-1 inline-block text-base font-semibold text-ink hover:text-accent"
          >
            {meetingTitle(event.meeting.title)}
          </Link>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {event.position === "resumed" ? (
            <span className="rounded-full border border-line bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
              Resumed after{" "}
              {countLabel(event.gapBefore, "meeting")}
            </span>
          ) : null}
          <span className="rounded-full border border-accent/25 bg-accent-soft px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-accent">
            {statusLabel(event.position)}
          </span>
        </div>
      </div>

      <div className="mt-5 space-y-6">
        {event.topics.map((topic) => {
          const tone = categoryToneStyles[topic.category.tone];

          return (
            <section key={topic.id}>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tone.chip}`}
                >
                  <span
                    aria-hidden="true"
                    className={`size-1.5 rounded-full ${tone.dot}`}
                  />
                  {topic.category.name}
                </span>
                <Link
                  href={`/topics/${topic.slug}`}
                  className="text-lg font-semibold tracking-[-0.02em] text-ink hover:text-accent"
                >
                  {topic.name}
                </Link>
              </div>
              <p className="mt-2 max-w-3xl text-pretty text-sm leading-6 text-muted">
                {topic.summary}
              </p>
              <div className="mt-4">
                <ItemGroupsView groups={topic} />
              </div>
            </section>
          );
        })}
      </div>
    </article>
  );
}

async function ThreadScreen({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const threadId = parsePositiveInteger(id);

  if (threadId === null) {
    notFound();
  }

  await io();
  const db = getDb();
  const chain = getThreadChain(db, threadId);

  if (!chain) {
    notFound();
  }

  const allThreads = listThreads(db).map((thread) => ({
    id: thread.id,
    title: thread.title,
  }));
  const summary = chain.summary;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
      <Link
        href="/threads"
        className="inline-flex items-center gap-2 rounded-md text-sm font-medium text-muted transition-colors hover:text-ink"
      >
        <span aria-hidden="true">&larr;</span>
        All conversations
      </Link>

      <header className="mt-6 border-b border-line pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
          Conversation chain
        </p>
        <h1 className="mt-3 max-w-3xl text-balance text-4xl font-semibold leading-[1.1] tracking-[-0.04em] text-ink sm:text-5xl">
          {chain.thread.title}
        </h1>
        {chain.thread.description ? (
          <p className="mt-4 max-w-2xl text-sm leading-6 text-muted">
            {chain.thread.description}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-2">
          {chain.topics.map((topic) => (
            <Link
              key={topic.id}
              href={`/topics/${topic.slug}`}
              className="rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-muted transition-colors hover:border-accent/35 hover:text-ink"
            >
              {topic.name}
            </Link>
          ))}
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-xl font-semibold tracking-[-0.03em] text-ink">
              {summary.discussionCount}
            </p>
            <p className="mt-1 text-xs text-muted">meetings with discussion</p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-xl font-semibold tracking-[-0.03em] text-ink">
              {summary.gapCount}
            </p>
            <p className="mt-1 text-xs text-muted">no recorded mention</p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-xl font-semibold tracking-[-0.03em] text-ink">
              {summary.resumedCount}
            </p>
            <p className="mt-1 text-xs text-muted">resumptions</p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-xl font-semibold tracking-[-0.03em] text-ink">
              {summary.quietReadyMeetings}
            </p>
            <p className="mt-1 text-xs text-muted">quiet meetings now</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted">
          <p>
            First discussed{" "}
            <span className="font-medium text-ink/80">
              {formatDate(summary.firstDiscussedAt)}
            </span>
            <span className="text-muted/70">
              {" "}
              · {formatRelativeDay(summary.firstDiscussedAt)}
            </span>
          </p>
          <p>
            Last discussed{" "}
            <span className="font-medium text-ink/80">
              {formatDate(summary.lastDiscussedAt)}
            </span>
            <span className="text-muted/70">
              {" "}
              · {formatRelativeDay(summary.lastDiscussedAt)}
            </span>
          </p>
        </div>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
          &ldquo;No recorded mention&rdquo; means no linked topic was extracted
          for this conversation in that meeting. Processing or failed meetings
          are shown separately and are never counted as silent.
        </p>
      </header>

      <ThreadManager
        threadId={chain.thread.id}
        title={chain.thread.title}
        topicCount={chain.topics.length}
        topics={chain.topics}
        threads={allThreads}
      />

      <div className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
              Timeline
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-ink">
              Every meeting, including the gaps
            </h2>
          </div>
        </div>
        <ol className="relative mt-6 space-y-4 border-l border-line pl-5 sm:pl-7">
          {chain.events.map((event) => (
            <li key={event.meeting.id} className="relative">
              <span
                aria-hidden="true"
                className={`absolute top-6 -left-[25px] size-2.5 rounded-full ring-4 ring-canvas sm:-left-[33px] ${
                  event.kind === "discussion"
                    ? "bg-accent"
                    : event.kind === "gap"
                      ? "bg-line"
                      : "bg-amber-400"
                }`}
              />
              <ChainEvent event={event} />
            </li>
          ))}
        </ol>
        <p className="mt-5 max-w-2xl text-xs leading-5 text-muted">
          Speaker names and in-meeting timestamps are shown only when they
          were recorded in the source. Items without a recorded speaker show
          &ldquo;Said by: Not stated&rdquo; and do not guess.
        </p>
      </div>
    </main>
  );
}

export default function ThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ThreadScreen params={params} />
    </Suspense>
  );
}
