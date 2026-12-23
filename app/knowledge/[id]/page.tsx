import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { KnowledgeReviewActions } from "@/components/knowledge-review-actions";
import { KnowledgeSourceAttribution } from "@/components/knowledge-source-attribution";
import { DetailSkeleton } from "@/components/skeletons";
import { getDb } from "@/lib/db/client";
import { formatDate, meetingTitle } from "@/lib/format";
import {
  confidenceTierClass,
  KNOWLEDGE_KIND_LABELS,
  KNOWLEDGE_STATUS_LABELS,
} from "@/lib/knowledge/present";
import {
  getKnowledgeEntry,
  listKnowledgeEntries,
} from "@/lib/knowledge/read";
import { parsePositiveInteger } from "@/lib/meetings/ids";

export const metadata: Metadata = {
  title: "Knowledge",
};

async function KnowledgeDetailScreen({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const entryId = parsePositiveInteger(id);

  if (entryId === null) {
    notFound();
  }

  await io();
  const db = getDb();
  const entry = getKnowledgeEntry(db, entryId);

  if (!entry) {
    notFound();
  }

  const otherEntries = listKnowledgeEntries(db)
    .filter((candidate) => candidate.id !== entry.id)
    .map((candidate) => ({ id: candidate.id, title: candidate.title }));

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
      <Link
        href="/knowledge"
        className="inline-flex items-center gap-2 rounded-md text-sm font-medium text-muted transition-colors hover:text-ink"
      >
        <span aria-hidden="true">&larr;</span>
        All knowledge
      </Link>

      <header className="mt-6 border-b border-line pb-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex rounded-full border border-line bg-white px-2.5 py-0.5 text-[10px] font-semibold text-muted">
            {KNOWLEDGE_KIND_LABELS[entry.kind]}
          </span>
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${confidenceTierClass(entry.confidenceTier)}`}
          >
            {entry.confidence} · {entry.confidenceTier} confidence
          </span>
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
              entry.status === "draft"
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-[#d4e3d8] bg-[#e5f0e9] text-[#1d5c43]"
            }`}
          >
            {KNOWLEDGE_STATUS_LABELS[entry.status]}
          </span>
        </div>
        <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold leading-[1.1] tracking-[-0.04em] text-ink sm:text-5xl">
          {entry.title}
        </h1>
        <p className="mt-4 max-w-3xl text-pretty text-lg leading-8 text-ink/90">
          {entry.statement}
        </p>
        {entry.detail ? (
          <p className="mt-3 max-w-3xl text-pretty text-base leading-7 text-muted">
            {entry.detail}
          </p>
        ) : null}
        {entry.people.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {entry.people.map((person) => (
              <span
                key={person}
                className="rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-muted"
              >
                {person}
              </span>
            ))}
          </div>
        ) : null}
        {entry.topics.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {entry.topics.map((topic) => (
              <Link
                key={topic.id}
                href={`/topics/${topic.slug}`}
                className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink transition-colors hover:border-accent/35 hover:text-accent"
              >
                {topic.name}
              </Link>
            ))}
          </div>
        ) : null}
        {entry.reviewedAt ? (
          <p className="mt-4 text-xs text-muted">
            Reviewed {formatDate(entry.reviewedAt)}
          </p>
        ) : null}
      </header>

      <section className="mt-8 rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-ink">Why this confidence</h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-4">
          {[
            { label: "Corroboration", value: entry.confidenceBreakdown.corroboration },
            { label: "Attribution", value: entry.confidenceBreakdown.attribution },
            { label: "Source quality", value: entry.confidenceBreakdown.sourceQuality },
            { label: "Review", value: entry.confidenceBreakdown.review },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-line bg-white p-4">
              <dt className="text-xs text-muted">{item.label}</dt>
              <dd className="mt-1 text-xl font-semibold tracking-[-0.03em] text-ink">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
        <ul className="mt-4 space-y-1.5">
          {entry.confidenceBreakdown.reasons.map((reason) => (
            <li key={reason} className="text-sm leading-6 text-muted">
              {reason}
            </li>
          ))}
        </ul>
      </section>

      <KnowledgeReviewActions
        entryId={entry.id}
        status={entry.status}
        kind={entry.kind}
        title={entry.title}
        statement={entry.statement}
        detail={entry.detail}
        people={entry.people}
        otherEntries={otherEntries}
      />

      <section className="mt-8">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
              Sources
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-ink">
              Where this comes from
            </h2>
          </div>
        </div>
        <ul className="mt-5 space-y-3">
          {entry.sources.map((source) => (
            <li
              key={source.id}
              className="rounded-2xl border border-line bg-surface p-4 sm:p-5"
            >
              <blockquote className="text-pretty text-sm leading-6 text-ink">
                &ldquo;{source.quote}&rdquo;
              </blockquote>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                {source.meetingId ? (
                  <Link
                    href={`/meetings/${source.meetingId}`}
                    className="font-semibold text-ink/80 hover:text-accent"
                  >
                    {meetingTitle(source.meetingTitle)}
                  </Link>
                ) : (
                  <span className="italic">Source meeting removed</span>
                )}
                {source.topicId && source.topicSlug && source.topicName ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <Link
                      href={`/topics/${source.topicSlug}`}
                      className="hover:text-accent"
                    >
                      {source.topicName}
                    </Link>
                  </>
                ) : null}
                <span aria-hidden="true">·</span>
                <span>{source.source === "transcript" ? "Transcript" : "TL;DR"}</span>
              </div>
              <div className="mt-2 text-[11px] leading-5 text-muted">
                <span className="font-semibold">Speaker:</span>{" "}
                {source.speaker ?? "Not identified"}
                {source.timestamp ? (
                  <>
                    {" "}
                    <span aria-hidden="true">·</span> {source.timestamp}
                  </>
                ) : null}
              </div>
              {source.saidBy || source.owner ? (
                <div className="mt-1 text-[11px] leading-5 text-muted">
                  {source.saidBy ? (
                    <>
                      <span className="font-semibold">Said by:</span> {source.saidBy}
                    </>
                  ) : null}
                  {source.owner ? (
                    <>
                      {source.saidBy ? " · " : ""}
                      <span className="font-semibold">Responsible:</span> {source.owner}
                    </>
                  ) : null}
                </div>
              ) : null}
              <KnowledgeSourceAttribution
                sourceId={source.id}
                speaker={source.speaker}
                timestamp={source.timestamp}
                itemType={source.itemType}
                itemId={source.itemId}
              />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export default function KnowledgeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <KnowledgeDetailScreen params={params} />
    </Suspense>
  );
}
