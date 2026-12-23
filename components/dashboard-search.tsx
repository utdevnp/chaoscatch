import Link from "next/link";
import type { AppDatabase } from "@/lib/db/client";
import { countLabel } from "@/lib/format";
import {
  confidenceTierClass,
  KNOWLEDGE_KIND_LABELS,
} from "@/lib/knowledge/present";
import {
  filterKnowledge,
  listKnowledgeEntries,
} from "@/lib/knowledge/read";
import { listTopics } from "@/lib/meetings/read";

function tokens(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

export function DashboardSearchForm({
  defaultValue,
}: {
  defaultValue: string;
}) {
  return (
    <form method="get" action="/" className="mt-6">
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-[0_1px_2px_rgba(23,35,29,0.03)] focus-within:border-accent/40">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5 shrink-0 text-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          name="search"
          defaultValue={defaultValue}
          placeholder="Search knowledge, decisions, topics..."
          className="w-full min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted"
        />
        <button
          type="submit"
          className="inline-flex min-h-10 shrink-0 items-center rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-accent"
        >
          Search
        </button>
      </div>
    </form>
  );
}

export function DashboardSearchResults({
  db,
  query,
}: {
  db: AppDatabase;
  query: string;
}) {
  const terms = tokens(query);

  if (terms.length === 0) {
    return null;
  }

  const entries = listKnowledgeEntries(db);
  const matchedKnowledge = filterKnowledge(entries, { query });
  const topics = listTopics(db);
  const matchedTopics = topics.filter((topic) =>
    terms.every(
      (term) =>
        topic.name.toLowerCase().includes(term) ||
        topic.category.name.toLowerCase().includes(term),
    ),
  );
  const topicMap = new Map<
    string,
    { slug: string; name: string; meetingCount: number | null }
  >();

  for (const topic of matchedTopics) {
    topicMap.set(topic.slug, {
      slug: topic.slug,
      name: topic.name,
      meetingCount: topic.meetingCount,
    });
  }

  for (const entry of matchedKnowledge) {
    for (const topic of entry.topics) {
      if (!topicMap.has(topic.slug)) {
        topicMap.set(topic.slug, {
          slug: topic.slug,
          name: topic.name,
          meetingCount: null,
        });
      }
    }
  }

  const resultTopics = [...topicMap.values()];
  const hasResults = resultTopics.length > 0 || matchedKnowledge.length > 0;

  return (
    <section className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-[-0.02em] text-ink">
          Search results
        </h2>
        <p className="text-xs text-muted">
          for “{query}”
        </p>
      </div>

      {!hasResults ? (
        <p className="mt-4 text-sm leading-6 text-muted">
          No matching knowledge or topics found.
        </p>
      ) : (
        <div className="mt-4 space-y-6">
          {resultTopics.length > 0 ? (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                Topics
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {resultTopics.map((topic) => (
                  <li key={topic.slug}>
                    <Link
                      href={`/topics/${topic.slug}`}
                      className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-ink transition-colors hover:border-accent/35 hover:text-accent"
                    >
                      {topic.name}
                      {topic.meetingCount !== null ? (
                        <span className="text-muted/70">
                          {countLabel(topic.meetingCount, "meeting")}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {matchedKnowledge.length > 0 ? (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                Knowledge
              </p>
              <ul className="mt-3 space-y-2">
                {matchedKnowledge.map((entry) => (
                  <li key={entry.id}>
                    <Link
                      href={`/knowledge/${entry.id}`}
                      className="block rounded-xl border border-line bg-white p-4 transition-colors hover:border-accent/35"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex rounded-full border border-line px-2 py-0.5 text-[10px] font-semibold text-muted">
                          {KNOWLEDGE_KIND_LABELS[entry.kind]}
                        </span>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${confidenceTierClass(entry.confidenceTier)}`}
                        >
                          {entry.confidence} · {entry.confidenceTier}
                        </span>
                        {entry.status === "draft" ? (
                          <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            Needs review
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2 text-sm font-semibold text-ink">
                        {entry.title}
                      </p>
                      <p className="mt-1 text-sm leading-6 text-muted">
                        {entry.statement}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
