import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { ItemGroupsView, hasAnyItems } from "@/components/item-groups";
import { MeetingDateEditor } from "@/components/meeting-date-editor";
import { DetailSkeleton } from "@/components/skeletons";
import { RetryButton } from "@/components/retry-button";
import { StatusBadge } from "@/components/status-badge";
import { categoryToneStyles } from "@/lib/categories/tone";
import { getDb } from "@/lib/db/client";
import {
  countLabel,
  meetingTitle,
} from "@/lib/format";
import { parsePositiveInteger } from "@/lib/meetings/ids";
import {
  getMeetingDetail,
  type ItemGroups,
  type MeetingDetailView,
} from "@/lib/meetings/read";
import { isRetryEligible } from "@/lib/meetings/service";

export const metadata: Metadata = {
  title: "Meeting",
};

type PagePropsWithParams = {
  params: Promise<{ id: string }>;
};

function totalItems(groups: ItemGroups): number {
  return (
    groups.questions.length +
    groups.plans.length +
    groups.decisions.length +
    groups.actionItems.length
  );
}

function SourceMaterial({
  transcript,
  tldrActions,
}: {
  transcript: string;
  tldrActions: string;
}) {
  return (
    <details className="group mt-10 rounded-2xl border border-line bg-surface/60">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-6 [&::-webkit-details-marker]:hidden">
        <div>
          <span className="block text-sm font-semibold text-ink">
            Original source material
          </span>
          <span className="mt-0.5 block text-xs text-muted">
            Transcript and TL;DR action items
          </span>
        </div>
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line text-muted transition-transform group-open:rotate-45"
        >
          +
        </span>
      </summary>
      <div className="border-t border-line px-5 py-5 sm:px-6">
        {tldrActions ? (
          <section className="mb-7">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              TL;DR action items
            </h2>
            <pre className="mt-3 whitespace-pre-wrap break-words font-sans text-sm leading-6 text-ink/85">
              {tldrActions}
            </pre>
          </section>
        ) : null}
        <section>
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            Transcript
          </h2>
          <pre className="mt-3 max-h-[32rem] overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-white/60 p-4 font-sans text-sm leading-6 text-ink/80">
            {transcript}
          </pre>
        </section>
      </div>
    </details>
  );
}

function InProgressPanel({
  meeting,
  canRetry,
}: {
  meeting: MeetingDetailView;
  canRetry: boolean;
}) {
  return (
    <section className="rounded-2xl border border-amber-700/15 bg-amber-50/70 p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-900/70">
        {canRetry ? "Extraction stalled" : "Reading the room"}
      </p>
      <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-ink">
        {canRetry
          ? "This attempt has been running longer than expected."
          : "The transcript is being turned into a structured record."}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-amber-950/75">
        {canRetry
          ? "The original text is safe. Start another attempt to finish extracting the meeting."
          : "Your original text is saved. Reload this page in a moment to see the extraction."}
      </p>
      {canRetry ? (
        <div className="mt-4">
          <RetryButton meetingId={meeting.id} />
        </div>
      ) : null}
    </section>
  );
}

function FailedPanel({
  meeting,
}: {
  meeting: MeetingDetailView;
}) {
  return (
    <section className="rounded-2xl border border-rose-700/15 bg-rose-50/70 p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-rose-900/65">
        Extraction not completed
      </p>
      <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-ink">
        We couldn&apos;t build the structured record.
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-rose-950/75">
        {meeting.errorMessage ??
          "The extraction did not complete. The original transcript and TL;DR are still available below."}
      </p>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-rose-950/65">
        Your source text is unchanged. Retry when you&apos;re ready.
      </p>
      <div className="mt-4">
        <RetryButton meetingId={meeting.id} />
      </div>
    </section>
  );
}

function TopicSection({
  index,
  topic,
}: {
  index: number;
  topic: MeetingDetailView["topics"][number];
}) {
  const tone = categoryToneStyles[topic.category.tone];

  return (
    <article className="rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(23,35,29,0.025)] sm:p-7">
      <div className="flex items-start gap-4">
        <span className="mt-1 font-mono text-xs font-medium text-accent/80">
          {String(index + 1).padStart(2, "0")}
        </span>
        <div className="min-w-0 flex-1">
          <Link
            href={`/?show=${encodeURIComponent(topic.category.slug)}`}
            className={`mb-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-opacity hover:opacity-80 ${tone.chip}`}
          >
            <span
              aria-hidden="true"
              className={`size-1.5 rounded-full ${tone.dot}`}
            />
            {topic.category.name}
          </Link>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 className="text-pretty text-xl font-semibold leading-7 tracking-[-0.03em] text-ink sm:text-2xl">
              {topic.name}
            </h2>
            <Link
              href={`/topics/${topic.slug}`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-accent/30 hover:bg-accent-soft hover:text-accent"
            >
              Topic history
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
          <p className="mt-3 max-w-3xl text-pretty text-[15px] leading-7 text-muted">
            {topic.summary}
          </p>
          {hasAnyItems(topic) ? (
            <div className="mt-6 border-t border-line/80 pt-6">
              <ItemGroupsView
                groups={topic}
                context={{
                  threadId: topic.threadId,
                  threadTitle: topic.threadTitle,
                  categoryName: topic.category.name,
                  categoryTone: topic.category.tone,
                }}
              />
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

async function MeetingScreen({ params }: PagePropsWithParams) {
  const { id } = await params;
  const meetingId = parsePositiveInteger(id);

  if (meetingId === null) {
    notFound();
  }

  await io();
  const meeting = getMeetingDetail(getDb(), meetingId);

  if (!meeting) {
    notFound();
  }

  const canRetry = isRetryEligible(meeting, new Date());
  const decisionCount = meeting.topics.reduce(
    (total, topic) => total + topic.decisions.length,
    meeting.otherItems.decisions.length,
  );
  const actionCount = meeting.topics.reduce(
    (total, topic) => total + topic.actionItems.length,
    meeting.otherItems.actionItems.length,
  );
  const total = meeting.topics.reduce(
    (count, topic) => count + totalItems(topic),
    totalItems(meeting.otherItems),
  );
  const hasContent = meeting.topics.length > 0 || total > 0;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
      <Link
        href="/meetings"
        className="inline-flex items-center gap-2 rounded-md text-sm font-medium text-muted transition-colors hover:text-ink"
      >
        <span aria-hidden="true">&larr;</span>
        All meetings
      </Link>

      <header className="mt-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <MeetingDateEditor
            key={`${meeting.id}-${meeting.meetingDate ?? "undated"}`}
            meetingId={meeting.id}
            meetingDate={meeting.meetingDate}
            createdAt={meeting.createdAt}
          />
          <StatusBadge status={meeting.status} />
        </div>
        <h1 className="mt-3 max-w-4xl text-balance text-4xl font-semibold leading-[1.1] tracking-[-0.045em] text-ink sm:text-5xl">
          {meetingTitle(meeting.title)}
        </h1>
        {meeting.status === "ready" ? (
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
            <span>{countLabel(meeting.topics.length, "topic")}</span>
            <span aria-hidden="true" className="size-1 rounded-full bg-line" />
            <span>{countLabel(decisionCount, "decision")}</span>
            <span aria-hidden="true" className="size-1 rounded-full bg-line" />
            <span>{countLabel(actionCount, "action item")}</span>
          </div>
        ) : null}
      </header>

      <div className="mt-8">
        {meeting.status === "ready" ? (
          !hasContent ? (
            <section className="rounded-2xl border border-dashed border-line bg-white/35 p-8 text-center sm:p-12">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                Nothing to structure yet
              </p>
              <h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-ink">
                No structured information was extracted.
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
                The source material is still saved below. If a point is
                missing, add another meeting with a fuller transcript.
              </p>
            </section>
          ) : (
            <div className="space-y-5">
              {meeting.topics.map((topic, index) => (
                <TopicSection
                  key={topic.id}
                  index={index}
                  topic={topic}
                />
              ))}
              {hasAnyItems(meeting.otherItems) ? (
                <article className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                    Cross-cutting notes
                  </span>
                  <h2 className="mt-2 text-xl font-semibold tracking-[-0.03em] text-ink sm:text-2xl">
                    Other items
                  </h2>
                  <div className="mt-6">
                    <ItemGroupsView
                      groups={meeting.otherItems}
                      showUnlinkedConversation
                    />
                  </div>
                </article>
              ) : null}
            </div>
          )
        ) : meeting.status === "processing" ? (
          <InProgressPanel meeting={meeting} canRetry={canRetry} />
        ) : (
          <FailedPanel meeting={meeting} />
        )}
      </div>

      <SourceMaterial
        transcript={meeting.transcript}
        tldrActions={meeting.tldrActions}
      />
    </main>
  );
}

export default function MeetingPage({ params }: PagePropsWithParams) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <MeetingScreen params={params} />
    </Suspense>
  );
}
