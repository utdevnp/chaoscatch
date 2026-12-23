import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { MeetingListSkeleton } from "@/components/skeletons";
import { ThreadReconcileButton } from "@/components/thread-reconcile-button";
import { ThreadSuggestionActions } from "@/components/thread-suggestion-actions";
import { getDb } from "@/lib/db/client";
import {
  countLabel,
  formatDate,
  formatRelativeDay,
} from "@/lib/format";
import {
  listPendingThreadSuggestions,
  listThreads,
} from "@/lib/threads/read";

export const metadata: Metadata = {
  title: "Conversations",
};

function confidenceTone(confidence: "high" | "medium" | "low"): string {
  switch (confidence) {
    case "high":
      return "border-[#d4e3d8] bg-[#e5f0e9] text-[#1d5c43]";
    case "medium":
      return "border-[#eadfc5] bg-[#fbf2df] text-[#8a6215]";
    case "low":
      return "border-line bg-white/60 text-muted";
  }
}

async function ConversationsScreen() {
  await io();
  const db = getDb();
  const threads = listThreads(db);
  const suggestions = listPendingThreadSuggestions(db);

  if (threads.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-white/35 px-6 py-12 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
          No conversations yet
        </p>
        <h2 className="mt-3 text-2xl font-semibold tracking-[-0.035em] text-ink">
          Conversations appear after a meeting is extracted.
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
          Each meeting topic starts a conversation. Over time, related topics
          are grouped so you can see the chain of discussion and its gaps.
        </p>
        <Link
          href="/meetings/new"
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-accent"
        >
          Add a meeting
          <span aria-hidden="true">&rarr;</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-lg font-semibold tracking-[-0.02em] text-ink">
              Connect related topics
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              DeepSeek compares topic names and summaries from different
              meetings. Clear matches are linked automatically; uncertain
              matches wait for your confirmation. Each suggestion is
              reversible.
            </p>
          </div>
          <ThreadReconcileButton />
        </div>
      </section>

      {suggestions.length > 0 ? (
        <section>
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                Review
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-ink">
                Suggested links
              </h2>
            </div>
            <p className="text-sm text-muted">
              {countLabel(suggestions.length, "suggestion")}
            </p>
          </div>
          <ul className="mt-5 space-y-3">
            {suggestions.map((suggestion) => (
              <li
                key={suggestion.id}
                className="rounded-2xl border border-line bg-surface p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${confidenceTone(suggestion.confidence)}`}
                      >
                        {suggestion.confidence} confidence
                      </span>
                      <span className="text-xs text-muted">Suggested link</span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-ink">
                      <Link
                        href={`/topics/${suggestion.topicSlug}`}
                        className="font-semibold underline decoration-line underline-offset-2 hover:text-accent"
                      >
                        {suggestion.topicName}
                      </Link>{" "}
                      may continue{" "}
                      <Link
                        href={`/threads/${suggestion.suggestedThreadId}`}
                        className="font-semibold underline decoration-line underline-offset-2 hover:text-accent"
                      >
                        {suggestion.suggestedThreadTitle}
                      </Link>
                      .
                    </p>
                    <p className="mt-1 text-xs leading-5 text-muted">
                      Currently in{" "}
                      <Link
                        href={`/threads/${suggestion.currentThreadId}`}
                        className="underline decoration-line underline-offset-2 hover:text-ink"
                      >
                        {suggestion.currentThreadTitle}
                      </Link>
                      . {suggestion.reason}
                    </p>
                  </div>
                  <ThreadSuggestionActions suggestionId={suggestion.id} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
              Across meetings
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-ink">
              Conversation chains
            </h2>
          </div>
          <p className="text-sm text-muted">
            {countLabel(threads.length, "conversation")}
          </p>
        </div>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {threads.map((thread) => (
            <li key={thread.id}>
              <Link
                href={`/threads/${thread.id}`}
                className="group flex h-full flex-col justify-between rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(23,35,29,0.03)] transition duration-200 hover:-translate-y-0.5 hover:border-accent/35 hover:shadow-[0_10px_30px_rgba(23,35,29,0.06)] sm:p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="text-pretty text-xl font-semibold leading-7 tracking-[-0.025em] text-ink transition-colors group-hover:text-accent">
                        {thread.title}
                      </h2>
                      <p className="mt-2 text-xs leading-5 text-muted">
                        {thread.topicNames.join(" · ")}
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-line text-muted transition-colors group-hover:border-accent/30 group-hover:bg-accent-soft group-hover:text-accent"
                    >
                      &rarr;
                    </span>
                  </div>
                </div>
                <div className="mt-7 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-muted">
                    Last discussed{" "}
                    <span className="font-medium text-ink/80">
                      {formatDate(thread.lastDiscussedAt)}
                    </span>
                    <span className="text-muted/70">
                      {" "}
                      · {formatRelativeDay(thread.lastDiscussedAt)}
                    </span>
                  </p>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                    {countLabel(thread.topicCount, "topic")} ·{" "}
                    {countLabel(thread.meetingCount, "meeting")}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function ConversationsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
        Across meetings
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-ink sm:text-5xl">
        Conversations
      </h1>
      <p className="mt-4 max-w-2xl text-pretty text-base leading-7 text-muted">
        Follow a conversation across meetings, including the meetings where it
        was not recorded. A conversation can contain more than one meeting
        topic, so differently named versions of the same discussion stay
        together.
      </p>
      <div className="mt-8">
        <Suspense fallback={<MeetingListSkeleton />}>
          <ConversationsScreen />
        </Suspense>
      </div>
    </main>
  );
}
