import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { CategoryPicker } from "@/components/category-picker";
import { ItemGroupsView, hasAnyItems } from "@/components/item-groups";
import { DetailSkeleton } from "@/components/skeletons";
import { listCategories } from "@/lib/categories/read";
import { categoryToneStyles } from "@/lib/categories/tone";
import { getDb } from "@/lib/db/client";
import { countLabel, formatDate, meetingTitle } from "@/lib/format";
import {
  getTopicHistory,
  type TopicHistoryView,
  type TopicHistoryMeeting,
} from "@/lib/meetings/read";

export const metadata: Metadata = {
  title: "Topic history",
};

type PagePropsWithParams = {
  params: Promise<{ slug: string }>;
};

async function TopicScreen({ params }: PagePropsWithParams) {
  const { slug } = await params;

  await io();
  const db = getDb();
  const topic = getTopicHistory(db, slug);

  if (!topic) {
    notFound();
  }

  const categories = listCategories(db);
  const tone = categoryToneStyles[topic.category.tone];

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
      <Link
        href="/topics"
        className="inline-flex items-center gap-2 rounded-md text-sm font-medium text-muted transition-colors hover:text-ink"
      >
        <span aria-hidden="true">&larr;</span>
        All topics
      </Link>

      <header className="mt-6 border-b border-line pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
          Topic history
        </p>
        <span
          className={`mt-4 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${tone.chip}`}
        >
          <span aria-hidden="true" className={`size-1.5 rounded-full ${tone.dot}`} />
          {topic.category.name}
        </span>
        <h1 className="mt-3 max-w-3xl text-balance text-4xl font-semibold leading-[1.1] tracking-[-0.04em] text-ink sm:text-5xl">
          {topic.name}
        </h1>
        <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
          <p className="mt-2 text-sm text-muted">
            {countLabel(topic.meetings.length, "meeting")} in this topic history
          </p>
          <div className="flex flex-wrap items-center justify-end gap-3">
            <Link
              href={`/threads/${topic.threadId}`}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-xs font-semibold text-ink transition-colors hover:border-accent/35 hover:text-accent"
            >
              Open conversation chain
              <span aria-hidden="true">&rarr;</span>
            </Link>
            <CategoryPicker
              key={topic.category.id}
              slug={topic.slug}
              currentCategoryId={topic.category.id}
              categories={categories.map((category) => ({
                id: category.id,
                name: category.name,
              }))}
            />
          </div>
        </div>
      </header>

      {topic.meetings.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-line bg-white/35 px-6 py-12 text-center">
          <h2 className="text-2xl font-semibold tracking-[-0.03em] text-ink">
            No meetings are attached to this topic yet.
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            This can happen if a meeting was removed. Add a meeting that
            discusses {topic.name} to add to this topic.
          </p>
        </div>
      ) : (
        <ol className="relative mt-10 space-y-8 border-l border-line pl-6 sm:pl-8">
          {topic.meetings.map((meeting) => (
            <TopicMeetingEntry
              key={meeting.meetingId}
              meeting={meeting}
              topic={topic}
            />
          ))}
        </ol>
      )}
    </main>
  );
}

function TopicMeetingEntry({
  meeting,
  topic,
}: {
  meeting: TopicHistoryMeeting;
  topic: TopicHistoryView;
}) {
  return (
    <li className="relative">
      <span
        aria-hidden="true"
        className="absolute -left-[29px] top-2 size-2.5 rounded-full border-2 border-canvas bg-accent sm:-left-[37px]"
      />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
        <span className="font-semibold uppercase tracking-[0.14em] text-muted">
          {formatDate(meeting.effectiveDate)}
        </span>
        <span aria-hidden="true" className="h-px w-5 bg-line" />
        <Link
          href={`/meetings/${meeting.meetingId}`}
          className="font-semibold text-accent transition-colors hover:text-ink"
        >
          {meetingTitle(meeting.title)}
          <span aria-hidden="true" className="ml-1.5">
            &rarr;
          </span>
        </Link>
      </div>

      <article className="mt-3 rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(23,35,29,0.025)] sm:p-6">
        <p className="text-pretty text-[15px] leading-7 text-muted">
          {meeting.summary}
        </p>
        {hasAnyItems(meeting) ? (
          <div className="mt-5 border-t border-line/80 pt-5">
            <ItemGroupsView
              groups={meeting}
              context={{
                threadId: topic.threadId,
                threadTitle: topic.threadTitle,
                categoryName: topic.category.name,
                categoryTone: topic.category.tone,
              }}
            />
          </div>
        ) : null}
      </article>
    </li>
  );
}

export default function TopicPage({ params }: PagePropsWithParams) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <TopicScreen params={params} />
    </Suspense>
  );
}
