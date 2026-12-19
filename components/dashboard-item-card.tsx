import Link from "next/link";
import { CitationList } from "@/components/citation-list";
import { ItemMetadata } from "@/components/item-metadata";
import { RelatedContextButton } from "@/components/related-context-button";
import { UrgencyToggle } from "@/components/urgency-toggle";
import { categoryToneStyles } from "@/lib/categories/tone";
import {
  formatDate,
  meetingTitle,
  sourceLabel,
} from "@/lib/format";
import type { DashboardItemView } from "@/lib/meetings/read";
import {
  ITEM_TYPE_BADGES,
  ITEM_TYPE_LABELS,
} from "@/lib/meetings/item-types";

export function DashboardItemCard({ item }: { item: DashboardItemView }) {
  const tone = categoryToneStyles[item.category.tone];
  const date = formatDate(item.effectiveDate);

  return (
    <article className="flex flex-col rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgba(23,35,29,0.03)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex rounded-md px-2 py-1 text-[9px] font-bold uppercase tracking-[0.1em] ring-1 ring-inset ${ITEM_TYPE_BADGES[item.type]}`}
          >
            {ITEM_TYPE_LABELS[item.type]}
          </span>
          <Link
            href={`/?show=${encodeURIComponent(item.category.slug)}`}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[9px] font-semibold transition-opacity hover:opacity-80 ${tone.chip}`}
          >
            <span
              aria-hidden="true"
              className={`size-1.5 rounded-full ${tone.dot}`}
            />
            {item.category.name}
          </Link>
        </div>
        <p className="flex max-w-[62%] flex-wrap items-center justify-end gap-x-1.5 gap-y-1 text-right text-[10px] leading-4 text-muted">
          <span>{date}</span>
          <span aria-hidden="true">·</span>
          <Link
            href={`/meetings/${item.meetingId}`}
            className="font-medium text-ink/70 hover:text-accent"
          >
            {meetingTitle(item.meetingTitle)}
          </Link>
          {item.topicName && item.topicSlug ? (
            <>
              <span aria-hidden="true">·</span>
              <Link
                href={`/topics/${encodeURIComponent(item.topicSlug)}`}
                className="font-medium text-ink/70 hover:text-accent"
              >
                {item.topicName}
              </Link>
            </>
          ) : null}
        </p>
      </div>

      <p className="mt-3 text-pretty text-sm font-medium leading-6 text-ink">
        {item.text}
      </p>
      {item.rationale ? (
        <p className="mt-1 text-xs leading-5 text-muted">
          <span className="font-medium text-ink/70">Why: </span>
          {item.rationale}
        </p>
      ) : null}

      <ItemMetadata item={item} className="mt-3" />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line/75 pt-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <CitationList citations={item.citations} />
          {item.type === "action" && item.source ? (
            <span className="text-[10px] text-muted">
              {sourceLabel(item.source)}
            </span>
          ) : null}
          <UrgencyToggle
            type={item.type}
            itemId={item.id}
            urgent={item.isUrgent}
          />
        </div>
        {item.topicSlug && item.topicName ? (
          <RelatedContextButton
            topicSlug={item.topicSlug}
            topicName={item.topicName}
            categoryName={item.category.name}
            categoryTone={item.category.tone}
            currentMeetingId={item.meetingId}
            currentItemType={item.type}
            currentItemId={item.id}
          />
        ) : null}
      </div>
    </article>
  );
}
