import Link from "next/link";
import { ItemInfoLine } from "@/components/item-info-line";
import { ConversationActions } from "@/components/conversation-actions";
import { categoryToneStyles } from "@/lib/categories/tone";
import { formatDate, meetingTitle } from "@/lib/format";
import type { DashboardItemView } from "@/lib/meetings/read";
import {
  ITEM_TYPE_BADGES,
  ITEM_TYPE_LABELS,
} from "@/lib/meetings/item-types";

export function DashboardItemRow({ item }: { item: DashboardItemView }) {
  const tone = categoryToneStyles[item.category.tone];
  const date = formatDate(item.effectiveDate);

  return (
    <article className="px-4 py-3 sm:px-[18px]">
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
        <p className="flex w-full flex-wrap items-center gap-x-1.5 gap-y-1 text-left text-[10px] leading-4 text-muted sm:w-auto sm:max-w-[62%] sm:justify-end sm:text-right">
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

      <p className="mt-2 text-pretty text-sm font-medium leading-[1.45] text-ink">
        {item.text}
      </p>
      {item.rationale ? (
        <p className="mt-1 text-xs leading-5 text-muted">
          <span className="font-medium text-ink/70">Why: </span>
          {item.rationale}
        </p>
      ) : null}

      <ItemInfoLine
        item={item}
        type={item.type}
        source={item.type === "action" ? item.source : null}
        className="mt-1.5"
        trailing={
          item.threadId && item.threadTitle ? (
            <ConversationActions
              threadId={item.threadId}
              threadTitle={item.threadTitle}
              categoryName={item.category.name}
              categoryTone={item.category.tone}
              currentItemType={item.type}
              currentItemId={item.id}
            />
          ) : (
            <span className="text-[11px] italic leading-[18px] text-muted">
              No conversation
            </span>
          )
        }
      />
    </article>
  );
}
