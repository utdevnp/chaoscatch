import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { MeetingListSkeleton } from "@/components/skeletons";
import { categoryToneStyles } from "@/lib/categories/tone";
import { getDb } from "@/lib/db/client";
import { countLabel, formatDate } from "@/lib/format";
import { listTopics } from "@/lib/meetings/read";

export const metadata: Metadata = {
  title: "Topics",
};

async function TopicList() {
  await io();
  const topics = listTopics(getDb());

  if (topics.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-white/35 px-6 py-12 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
          No topics yet
        </p>
        <h2 className="mt-3 text-2xl font-semibold tracking-[-0.035em] text-ink">
          Topics appear after your first extraction.
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
          Each extracted subject gets its own meeting history, so you can
          follow how it changed from meeting to meeting.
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
    <ul className="grid gap-3 sm:grid-cols-2">
      {topics.map((topic) => (
        <li key={topic.slug}>
          <Link
            href={`/topics/${topic.slug}`}
            className="group flex h-full flex-col justify-between rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(23,35,29,0.03)] transition duration-200 hover:-translate-y-0.5 hover:border-accent/35 hover:shadow-[0_10px_30px_rgba(23,35,29,0.06)] sm:p-6"
          >
            <div>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${categoryToneStyles[topic.category.tone].chip}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-1.5 rounded-full ${categoryToneStyles[topic.category.tone].dot}`}
                    />
                    {topic.category.name}
                  </span>
                  <h2 className="mt-3 text-pretty text-xl font-semibold leading-7 tracking-[-0.025em] text-ink transition-colors group-hover:text-accent">
                    {topic.name}
                  </h2>
                </div>
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-line text-muted transition-colors group-hover:border-accent/30 group-hover:bg-accent-soft group-hover:text-accent"
                >
                  &rarr;
                </span>
              </div>
              <p className="mt-4 text-sm text-muted">
                Last discussed{" "}
                <span className="font-medium text-ink/80">
                  {formatDate(topic.lastDiscussedAt)}
                </span>
              </p>
            </div>
            <p className="mt-8 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              {countLabel(topic.meetingCount, "meeting")}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function TopicsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
        Across meetings
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-ink sm:text-5xl">
        Topics
      </h1>
      <p className="mt-4 max-w-2xl text-pretty text-base leading-7 text-muted">
        Follow a subject from its first appearance to its latest decision.
        Topics are grouped by normalized name, so punctuation, spacing, and
        capitalization don&apos;t split a topic.
      </p>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
        A topic is one meeting&apos;s label. To follow a longer-running
        conversation across differently named topics and see its silent
        meetings, open{" "}
        <Link
          href="/threads"
          className="font-semibold text-ink underline decoration-line underline-offset-2 hover:text-accent"
        >
          Conversations
        </Link>
        .
      </p>
      <div className="mt-8">
        <Suspense fallback={<MeetingListSkeleton />}>
          <TopicList />
        </Suspense>
      </div>
    </main>
  );
}
