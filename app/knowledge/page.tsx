import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { KnowledgeDistillButton } from "@/components/knowledge-distill-button";
import { MeetingListSkeleton } from "@/components/skeletons";
import { getDb } from "@/lib/db/client";
import { countLabel } from "@/lib/format";
import {
  confidenceTierClass,
  KNOWLEDGE_KIND_LABELS,
  KNOWLEDGE_STATUS_LABELS,
} from "@/lib/knowledge/present";
import {
  filterKnowledge,
  listKnowledgeEntries,
  listKnowledgeKinds,
  listKnowledgeTopics,
} from "@/lib/knowledge/read";
import { KNOWLEDGE_KINDS } from "@/lib/db/schema";

export const metadata: Metadata = {
  title: "Knowledge",
};

type SearchParams = Promise<{
  q?: string | string[] | undefined;
  status?: string | string[] | undefined;
  kind?: string | string[] | undefined;
  topic?: string | string[] | undefined;
}>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function KnowledgeBody({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const query = first(params.q);
  const statusValue = first(params.status);
  const kindValue = first(params.kind);
  const topicValue = first(params.topic);

  await io();
  const db = getDb();
  const entries = listKnowledgeEntries(db);
  const kinds = listKnowledgeKinds(db);
  const topics = listKnowledgeTopics(db);
  const status =
    statusValue === "draft" || statusValue === "reviewed"
      ? statusValue
      : null;
  const kind = KNOWLEDGE_KINDS.includes(
    kindValue as (typeof KNOWLEDGE_KINDS)[number],
  )
    ? (kindValue as (typeof KNOWLEDGE_KINDS)[number])
    : null;
  const topicId = topicValue ? Number(topicValue) : null;
  const filtered = filterKnowledge(entries, {
    status,
    kind,
    topicId: topicId && Number.isInteger(topicId) ? topicId : null,
    query,
  });
  const draftCount = entries.filter((entry) => entry.status === "draft").length;
  const reviewedCount = entries.length - draftCount;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted">
            {countLabel(reviewedCount, "reviewed entry", "reviewed entries")} ·{" "}
            {countLabel(draftCount, "draft", "drafts")} to review
          </p>
        </div>
        <KnowledgeDistillButton />
      </div>

      <form method="get" action="/knowledge" className="flex flex-wrap gap-3">
        <input
          type="search"
          name="q"
          defaultValue={query ?? ""}
          placeholder="Search knowledge..."
          className="min-w-0 flex-1 rounded-full border border-line bg-white px-4 py-2 text-sm text-ink outline-none focus:border-accent/50"
        />
        <select
          name="status"
          defaultValue={status ?? ""}
          className="rounded-full border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent/50"
        >
          <option value="">All statuses</option>
          <option value="draft">Needs review</option>
          <option value="reviewed">Reviewed</option>
        </select>
        <select
          name="kind"
          defaultValue={kind ?? ""}
          className="rounded-full border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent/50"
        >
          <option value="">All kinds</option>
          {kinds.map((entryKind) => (
            <option key={entryKind} value={entryKind}>
              {KNOWLEDGE_KIND_LABELS[entryKind]}
            </option>
          ))}
        </select>
        <select
          name="topic"
          defaultValue={topicValue ?? ""}
          className="rounded-full border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent/50"
        >
          <option value="">All topics</option>
          {topics.map((topic) => (
            <option key={topic.id} value={topic.id}>
              {topic.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-accent/40 hover:text-accent"
        >
          Apply
        </button>
      </form>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white/35 px-6 py-12 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            No knowledge yet
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-[-0.035em] text-ink">
            {entries.length === 0
              ? "Distill your meetings into durable knowledge."
              : "No entries match these filters."}
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
            {entries.length === 0
              ? "Knowledge is distilled from ready meetings and their action items, then reviewed before it is published."
              : "Try clearing a filter or searching for a different term."}
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {filtered.map((entry) => (
            <li key={entry.id}>
              <Link
                href={`/knowledge/${entry.id}`}
                className="group flex h-full flex-col justify-between rounded-2xl border border-line bg-surface p-5 transition duration-200 hover:-translate-y-0.5 hover:border-accent/35 hover:shadow-[0_10px_30px_rgba(23,35,29,0.06)] sm:p-6"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex rounded-full border border-line bg-white px-2.5 py-0.5 text-[10px] font-semibold text-muted">
                      {KNOWLEDGE_KIND_LABELS[entry.kind]}
                    </span>
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${confidenceTierClass(entry.confidenceTier)}`}
                    >
                      {entry.confidence} · {entry.confidenceTier}
                    </span>
                    {entry.status === "draft" ? (
                      <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        {KNOWLEDGE_STATUS_LABELS.draft}
                      </span>
                    ) : null}
                  </div>
                  <h2 className="mt-3 text-pretty text-lg font-semibold leading-6 tracking-[-0.02em] text-ink transition-colors group-hover:text-accent">
                    {entry.title}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-muted">
                    {entry.statement}
                  </p>
                  {entry.topics.length > 0 ? (
                    <p className="mt-3 text-xs leading-5 text-muted/80">
                      {entry.topics.map((topic) => topic.name).join(" · ")}
                    </p>
                  ) : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function KnowledgePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
        Durable, cited knowledge
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-ink sm:text-5xl">
        Knowledge
      </h1>
      <p className="mt-4 max-w-2xl text-pretty text-base leading-7 text-muted">
        Decisions, policies, facts, procedures, risks, and terms distilled from
        your meetings and action items — each with an exact source quote and an
        evidence-based confidence score.
      </p>
      <div className="mt-8">
        <Suspense fallback={<MeetingListSkeleton />}>
          <KnowledgeBody searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
