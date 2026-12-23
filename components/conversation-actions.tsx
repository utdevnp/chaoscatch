"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ItemInfoLine } from "@/components/item-info-line";
import { categoryToneStyles } from "@/lib/categories/tone";
import type { CategoryTone } from "@/lib/categories/constants";
import type { ActionSource, Citation } from "@/lib/meetings/contracts";
import type { ItemType } from "@/lib/meetings/item-types";
import {
  ITEM_TYPE_BADGES,
  ITEM_TYPE_LABELS,
} from "@/lib/meetings/item-types";
import {
  formatDate,
  formatMeetingDateLabel,
  meetingTitle,
} from "@/lib/format";

type ContextItem = {
  id: number;
  text: string;
  saidBy: string | null;
  owner: string | null;
  dueDate: string | null;
  involvedPeople: string[];
  isUrgent: boolean;
  citations: Citation[];
  rationale?: string | null;
  source?: ActionSource;
};

type ContextItems = {
  questions: ContextItem[];
  plans: ContextItem[];
  decisions: ContextItem[];
  actionItems: ContextItem[];
};

type ContextTopic = ContextItems & {
  id: number;
  slug: string;
  name: string;
  summary: string;
  category: {
    id: number;
    slug: string;
    name: string;
    tone: CategoryTone;
  };
};

type ContextMeeting = {
  meetingId: number;
  title: string | null;
  meetingDate: string | null;
  createdAt: string;
  effectiveDate: string;
  dateIsFallback: boolean;
  topics: ContextTopic[];
};

type RelatedData = {
  conversation: { id: number; title: string } | null;
  current: {
    type: ItemType;
    id: number;
    meetingId: number;
    topicId: number | null;
    topicSlug: string | null;
    topicName: string | null;
  };
  meetings: ContextMeeting[];
};

type RelatedResponse = { related?: RelatedData };

const groupDefinitions: {
  type: ItemType;
  key: keyof ContextItems;
}[] = [
  { type: "action", key: "actionItems" },
  { type: "decision", key: "decisions" },
  { type: "plan", key: "plans" },
  { type: "question", key: "questions" },
];

function TypeBadge({ type }: { type: ItemType }) {
  return (
    <span
      className={`inline-flex rounded-md px-2 py-1 text-[9px] font-bold uppercase tracking-[0.1em] ring-1 ring-inset ${ITEM_TYPE_BADGES[type]}`}
    >
      {ITEM_TYPE_LABELS[type]}
    </span>
  );
}

function dateLabel(meeting: ContextMeeting): string {
  if (meeting.dateIsFallback) {
    return `Date not stated · added ${formatDate(new Date(meeting.createdAt))}`;
  }

  return formatMeetingDateLabel(
    meeting.meetingDate,
    new Date(meeting.createdAt),
  );
}

function ContextItemRow({
  item,
  type,
  isCurrent,
}: {
  item: ContextItem;
  type: ItemType;
  isCurrent: boolean;
}) {
  return (
    <li
      className={`rounded-xl border p-3 ${
        isCurrent
          ? "border-sky-300/70 bg-white ring-4 ring-sky-100/60"
          : "border-line/75 bg-surface"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <TypeBadge type={type} />
        {isCurrent ? (
          <span className="rounded-full bg-sky-50 px-2 py-1 text-[8px] font-bold uppercase tracking-[0.1em] text-sky-800">
            Current item
          </span>
        ) : item.isUrgent ? (
          <span className="rounded-full bg-[#f8ebe3] px-2 py-1 text-[8px] font-bold uppercase tracking-[0.1em] text-[#a14627]">
            Urgent
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-xs font-medium leading-5 text-ink">
        {item.text}
      </p>
      {item.rationale ? (
        <p className="mt-1 text-[11px] leading-5 text-muted">
          Why: {item.rationale}
        </p>
      ) : null}
      <ItemInfoLine
        item={item}
        type={type}
        source={item.source}
        showUrgency={false}
        className="mt-2"
      />
    </li>
  );
}

function TopicContext({
  meetingId,
  topic,
  currentMeetingId,
  currentType,
  currentItemId,
}: {
  meetingId: number;
  topic: ContextTopic;
  currentMeetingId: number;
  currentType: ItemType;
  currentItemId: number;
}) {
  const tone = categoryToneStyles[topic.category.tone];
  const items = groupDefinitions.flatMap(({ type, key }) =>
    topic[key].map((item) => ({ type, item })),
  );

  return (
    <div className="pb-4 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9px] font-semibold ${tone.chip}`}
        >
          <span
            aria-hidden="true"
            className={`size-1.5 rounded-full ${tone.dot}`}
          />
          {topic.category.name}
        </span>
        <Link
          href={`/topics/${topic.slug}`}
          className="text-xs font-semibold text-sky-800 hover:underline"
        >
          {topic.name}
        </Link>
      </div>
      <p className="mt-2 text-xs leading-5 text-muted">{topic.summary}</p>
      {items.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {items.map(({ type, item }) => (
            <ContextItemRow
              key={`${type}-${item.id}`}
              item={item}
              type={type}
              isCurrent={
                meetingId === currentMeetingId &&
                type === currentType &&
                item.id === currentItemId
              }
            />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-xs italic text-muted">
          No extracted items in this meeting for this topic.
        </p>
      )}
    </div>
  );
}

function MeetingContext({
  meeting,
  currentMeetingId,
  currentType,
  currentItemId,
}: {
  meeting: ContextMeeting;
  currentMeetingId: number;
  currentType: ItemType;
  currentItemId: number;
}) {
  const isCurrentMeeting = meeting.meetingId === currentMeetingId;

  return (
    <div className="relative pb-5 pl-6 last:pb-0">
      <span
        aria-hidden="true"
        className={`absolute left-0 top-1.5 size-2 rounded-full border-2 border-[#fbf9f3] ${
          isCurrentMeeting ? "bg-sky-700 ring-4 ring-sky-100" : "bg-line"
        }`}
      />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted">
        <span className="font-semibold uppercase tracking-[0.11em]">
          {dateLabel(meeting)}
        </span>
        <span aria-hidden="true">·</span>
        <Link
          href={`/meetings/${meeting.meetingId}`}
          className="font-semibold text-sky-800 hover:underline"
        >
          {meetingTitle(meeting.title)}
        </Link>
      </div>
      <div className="mt-3 space-y-4">
        {meeting.topics.map((topic) => (
          <TopicContext
            key={topic.id}
            meetingId={meeting.meetingId}
            topic={topic}
            currentMeetingId={currentMeetingId}
            currentType={currentType}
            currentItemId={currentItemId}
          />
        ))}
      </div>
    </div>
  );
}

export function ConversationActions({
  threadId,
  threadTitle,
  categoryName,
  categoryTone,
  currentItemType,
  currentItemId,
}: {
  threadId: number;
  threadTitle: string;
  categoryName: string;
  categoryTone: CategoryTone;
  currentItemType: ItemType;
  currentItemId: number;
}) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<RelatedData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [scope, setScope] = useState<"conversation" | "topic">("conversation");
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  async function load() {
    setLoading(true);
    setError(false);

    try {
      const response = await fetch(
        `/api/items/${currentItemType}/${currentItemId}/related-content`,
      );

      if (!response.ok) {
        throw new Error("Could not load related content.");
      }

      const payload = (await response.json()) as RelatedResponse;

      if (!payload.related) {
        throw new Error("Related content is unavailable.");
      }

      setData(payload.related);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  function openDrawer() {
    setScope("conversation");
    setOpen(true);
    void load();
  }

  function closeDrawer() {
    setOpen(false);
  }

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }

      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );

      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open]);

  const allTopics = data?.meetings.flatMap((meeting) => meeting.topics) ?? [];
  const uniqueTopics = new Map(allTopics.map((topic) => [topic.id, topic]));
  const currentTopic = data?.current.topicId
    ? uniqueTopics.get(data.current.topicId)
    : undefined;
  const currentCategory =
    currentTopic?.category ?? {
      name: categoryName,
      tone: categoryTone,
    };
  const tone = categoryToneStyles[currentCategory.tone];
  const scopedMeetings = (data?.meetings ?? [])
    .map((meeting) => ({
      ...meeting,
      topics:
        scope === "topic" && data?.current.topicId
          ? meeting.topics.filter(
              (topic) => topic.id === data.current.topicId,
            )
          : meeting.topics,
    }))
    .filter((meeting) => meeting.topics.length > 0);
  const currentIndex = data
    ? scopedMeetings.findIndex(
        (meeting) => meeting.meetingId === data.current.meetingId,
      )
    : -1;
  const currentMeeting =
    currentIndex >= 0 ? scopedMeetings[currentIndex] : undefined;
  const earlier =
    currentIndex >= 0 ? scopedMeetings.slice(0, currentIndex) : scopedMeetings;
  const later =
    currentIndex >= 0 ? scopedMeetings.slice(currentIndex + 1) : [];
  const showScopeToggle = uniqueTopics.size > 1;
  const visibleTopicIds = new Set(
    scopedMeetings.flatMap((meeting) =>
      meeting.topics.map((topic) => topic.id),
    ),
  );
  const scopeLabel = scope === "conversation" ? "conversation" : "topic";

  return (
    <>
      <span className="inline-flex items-center gap-2">
        <Link
          href={`/threads/${threadId}`}
          aria-label={`Open conversation ${threadTitle}`}
          className="inline-flex min-h-6 items-center text-[11px] font-semibold leading-[18px] text-muted underline-offset-2 transition-colors hover:text-accent hover:underline"
        >
          Conversation
        </Link>
        <span aria-hidden="true" className="text-muted/30">
          |
        </span>
        <button
          type="button"
          onClick={openDrawer}
          aria-haspopup="dialog"
          className="inline-flex min-h-6 items-center text-[11px] font-semibold leading-[18px] text-muted underline-offset-2 transition-colors hover:text-accent hover:underline"
        >
          Related content
        </button>
      </span>

      {open
        ? createPortal(
            <div className="fixed inset-0 z-50">
              <button
                type="button"
                aria-label="Close related content"
                onClick={closeDrawer}
                className="absolute inset-0 cursor-default bg-ink/40 backdrop-blur-[2px]"
              />
              <aside
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="related-content-title"
                className="absolute right-0 top-0 flex h-full w-full max-w-[540px] flex-col overflow-hidden border-l border-line bg-[#fbf9f3] shadow-[-24px_0_80px_rgba(10,20,14,0.25)] sm:rounded-l-[22px]"
              >
                <div className={`h-1 shrink-0 ${tone.dot}`} />
                <header className="shrink-0 border-b border-line/80 px-6 pb-4 pt-5">
                  <div className="flex items-center justify-between gap-4">
                    <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-accent">
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="size-3"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      >
                        <path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1 1" />
                        <path d="M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20l1-1" />
                      </svg>
                      Related content
                    </p>
                    <button
                      ref={closeRef}
                      type="button"
                      onClick={closeDrawer}
                      aria-label="Close related content"
                      className="flex size-8 items-center justify-center rounded-full border border-line bg-white/50 text-muted transition-colors hover:text-ink"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="size-3.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      >
                        <path d="m6 6 12 12M18 6 6 18" />
                      </svg>
                    </button>
                  </div>
                  <span
                    className={`mt-4 inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[9px] font-semibold ${tone.chip}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-1.5 rounded-full ${tone.dot}`}
                    />
                    {currentCategory.name}
                  </span>
                  <h2
                    id="related-content-title"
                    className="mt-2.5 text-pretty text-[28px] font-semibold leading-tight tracking-[-0.04em] text-ink"
                  >
                    {data?.conversation?.title ?? threadTitle}
                  </h2>
                  <p className="mt-2 text-xs leading-5 text-muted">
                    {data?.conversation ? (
                      <>
                        {scopedMeetings.length}{" "}
                        {scopedMeetings.length === 1 ? "meeting" : "meetings"} ·
                        {" "}
                        {visibleTopicIds.size}{" "}
                        {visibleTopicIds.size === 1 ? "topic" : "topics"} in
                        this {scopeLabel}.
                      </>
                    ) : (
                      "This item is not linked to a conversation."
                    )}
                  </p>
                  {data?.current.topicSlug && data.current.topicName ? (
                    <p className="mt-2 text-xs leading-5 text-muted">
                      Current topic:{" "}
                      <Link
                        href={`/topics/${data.current.topicSlug}`}
                        className="font-semibold text-ink underline decoration-line underline-offset-2 hover:text-accent"
                      >
                        {data.current.topicName}
                      </Link>
                    </p>
                  ) : null}
                  {showScopeToggle ? (
                    <div
                      className="mt-4 inline-flex rounded-full border border-line bg-white/60 p-0.5"
                      role="group"
                      aria-label="Related content scope"
                    >
                      <button
                        type="button"
                        aria-pressed={scope === "conversation"}
                        onClick={() => setScope("conversation")}
                        className={`rounded-full px-3 py-1 text-[10px] font-semibold transition-colors ${
                          scope === "conversation"
                            ? "bg-ink text-white"
                            : "text-muted hover:text-ink"
                        }`}
                      >
                        Whole conversation
                      </button>
                      <button
                        type="button"
                        aria-pressed={scope === "topic"}
                        onClick={() => setScope("topic")}
                        className={`rounded-full px-3 py-1 text-[10px] font-semibold transition-colors ${
                          scope === "topic"
                            ? "bg-ink text-white"
                            : "text-muted hover:text-ink"
                        }`}
                      >
                        This topic
                      </button>
                    </div>
                  ) : null}
                </header>

                <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                  {loading ? (
                    <div className="space-y-4" aria-label="Loading related content">
                      <span className="block h-4 w-32 animate-pulse rounded-full bg-line/80" />
                      <span className="block h-24 w-full animate-pulse rounded-xl bg-line/60" />
                      <span className="block h-24 w-full animate-pulse rounded-xl bg-line/60" />
                    </div>
                  ) : error ? (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm leading-6 text-rose-900">
                      <p>Related content could not be loaded.</p>
                      <button
                        type="button"
                        onClick={() => void load()}
                        className="mt-2 font-semibold underline underline-offset-4"
                      >
                        Try again
                      </button>
                    </div>
                  ) : !data?.conversation ? (
                    <div className="rounded-xl border border-dashed border-line bg-white/40 p-5 text-sm leading-6 text-muted">
                      This item has no topic, so it is not linked to a
                      conversation. It was not assigned a guessed conversation.
                    </div>
                  ) : scopedMeetings.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-line bg-white/40 p-5 text-sm leading-6 text-muted">
                      No related meetings were found in this conversation.
                    </div>
                  ) : (
                    <div className="relative">
                      <div className="absolute bottom-0 left-[3px] top-0 w-px bg-line" />
                      <section>
                        <p className="mb-3 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.15em] text-muted">
                          Earlier
                          <span className="rounded-full border border-line bg-white/50 px-1.5 py-0.5 text-[8px] tracking-[0.06em]">
                            {earlier.length}{" "}
                            {earlier.length === 1 ? "meeting" : "meetings"}
                          </span>
                        </p>
                        {earlier.length > 0 ? (
                          earlier.map((meeting) => (
                            <MeetingContext
                              key={meeting.meetingId}
                              meeting={meeting}
                              currentMeetingId={data.current.meetingId}
                              currentType={currentItemType}
                              currentItemId={currentItemId}
                            />
                          ))
                        ) : (
                          <p className="mb-4 pl-6 text-xs italic leading-5 text-muted">
                            No earlier meetings {scope === "topic" ? "on this topic" : "in this conversation"} yet.
                          </p>
                        )}
                      </section>

                      {currentMeeting ? (
                        <section>
                          <p className="mb-3 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.15em] text-muted">
                            This meeting
                            <span className="rounded-full bg-sky-50 px-1.5 py-0.5 text-[8px] tracking-[0.06em] text-sky-800">
                              Current
                            </span>
                          </p>
                          <MeetingContext
                            meeting={currentMeeting}
                            currentMeetingId={data.current.meetingId}
                            currentType={currentItemType}
                            currentItemId={currentItemId}
                          />
                        </section>
                      ) : null}

                      <section className="pt-5">
                        <p className="mb-3 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.15em] text-muted">
                          Later
                        </p>
                        {later.length > 0 ? (
                          later.map((meeting) => (
                            <MeetingContext
                              key={meeting.meetingId}
                              meeting={meeting}
                              currentMeetingId={data.current.meetingId}
                              currentType={currentItemType}
                              currentItemId={currentItemId}
                            />
                          ))
                        ) : (
                          <p className="pl-6 text-xs italic leading-5 text-muted">
                            No later meetings {scope === "topic" ? "on this topic" : "in this conversation"} yet.
                          </p>
                        )}
                      </section>
                    </div>
                  )}
                </div>

                {data?.conversation ? (
                  <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line/80 bg-[#fbf9f3]/95 px-6 py-3.5">
                    <span className="text-[10px] text-muted">
                      {visibleTopicIds.size}{" "}
                      {visibleTopicIds.size === 1 ? "topic" : "topics"} in
                      this conversation
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/threads/${data.conversation.id}`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[11px] font-semibold text-white transition-colors hover:bg-accent"
                      >
                        Conversation chain
                        <span aria-hidden="true">&rarr;</span>
                      </Link>
                      {data.current.topicSlug ? (
                        <Link
                          href={`/topics/${data.current.topicSlug}`}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-[11px] font-semibold text-ink transition-colors hover:border-accent/30 hover:bg-accent-soft hover:text-accent"
                        >
                          Topic history
                          <span aria-hidden="true">&rarr;</span>
                        </Link>
                      ) : null}
                    </div>
                  </footer>
                ) : null}
              </aside>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
