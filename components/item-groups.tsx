import { CitationList } from "@/components/citation-list";
import { ItemMetadata } from "@/components/item-metadata";
import { RelatedContextButton } from "@/components/related-context-button";
import { UrgencyToggle } from "@/components/urgency-toggle";
import type { CategoryTone } from "@/lib/categories/constants";
import { countLabel, sourceLabel } from "@/lib/format";
import type { ItemType } from "@/lib/meetings/item-types";
import type {
  ActionItemView,
  DecisionView,
  ItemGroups,
  PlanView,
  QuestionView,
} from "@/lib/meetings/read";

type GroupConfig = {
  key: keyof ItemGroups;
  type: ItemType;
  label: string;
  accent: string;
};

const groupConfig: GroupConfig[] = [
  { key: "actionItems", type: "action", label: "Action items", accent: "bg-accent" },
  { key: "decisions", type: "decision", label: "Decisions", accent: "bg-sky-600" },
  { key: "plans", type: "plan", label: "Plans", accent: "bg-amber-600" },
  { key: "questions", type: "question", label: "Open questions", accent: "bg-violet-500" },
];

export type ItemGroupContext = {
  meetingId: number;
  topicSlug: string;
  topicName: string;
  categoryName: string;
  categoryTone: CategoryTone;
};

function ItemFooter({
  item,
  type,
  source,
  context,
}: {
  item: QuestionView;
  type: ItemType;
  source?: ActionItemView["source"];
  context?: ItemGroupContext;
}) {
  return (
    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <CitationList citations={item.citations} />
        {source ? (
          <span className="text-[10px] text-muted">{sourceLabel(source)}</span>
        ) : null}
        <UrgencyToggle type={type} itemId={item.id} urgent={item.isUrgent} />
      </div>
      {context ? (
        <RelatedContextButton
          topicSlug={context.topicSlug}
          topicName={context.topicName}
          categoryName={context.categoryName}
          categoryTone={context.categoryTone}
          currentMeetingId={context.meetingId}
          currentItemType={type}
          currentItemId={item.id}
        />
      ) : null}
    </div>
  );
}

function ItemBody({
  item,
  type,
  source,
  rationale,
  marker,
  context,
}: {
  item: QuestionView;
  type: ItemType;
  source?: ActionItemView["source"];
  rationale?: string | null;
  marker: string;
  context?: ItemGroupContext;
}) {
  return (
    <li className="border-t border-line/80 pt-3 first:border-t-0 first:pt-0">
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className={`mt-[7px] size-2 shrink-0 rounded-[3px] ${marker}`}
        />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium leading-6 text-ink">
            {item.text}
          </p>
          {rationale ? (
            <p className="mt-1 text-sm leading-5 text-muted">
              <span className="font-medium text-ink/70">Why: </span>
              {rationale}
            </p>
          ) : null}
          <ItemMetadata item={item} className="mt-3" />
          <ItemFooter
            item={item}
            type={type}
            source={source}
            context={context}
          />
        </div>
      </div>
    </li>
  );
}

function ItemsForGroup({
  groupKey,
  groups,
  context,
}: {
  groupKey: keyof ItemGroups;
  groups: ItemGroups;
  context?: ItemGroupContext;
}) {
  if (groupKey === "actionItems") {
    return (
      <>
        {groups.actionItems.map((item) => (
          <ItemBody
            key={item.id}
            item={item}
            type="action"
            source={item.source}
            marker="border border-accent/40 bg-accent-soft"
            context={context}
          />
        ))}
      </>
    );
  }

  if (groupKey === "decisions") {
    return (
      <>
        {groups.decisions.map((item: DecisionView) => (
          <ItemBody
            key={item.id}
            item={item}
            type="decision"
            rationale={item.rationale}
            marker="bg-sky-600/80"
            context={context}
          />
        ))}
      </>
    );
  }

  if (groupKey === "plans") {
    return (
      <>
        {groups.plans.map((item: PlanView) => (
          <ItemBody
            key={item.id}
            item={item}
            type="plan"
            marker="bg-amber-600/80"
            context={context}
          />
        ))}
      </>
    );
  }

  return (
    <>
      {groups.questions.map((item) => (
        <ItemBody
          key={item.id}
          item={item}
          type="question"
          marker="bg-violet-500/80"
          context={context}
        />
      ))}
    </>
  );
}

export function ItemGroupsView({
  groups,
  context,
}: {
  groups: ItemGroups;
  context?: ItemGroupContext;
}) {
  const populated = groupConfig.filter(
    (group) => groups[group.key].length > 0,
  );

  if (populated.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
      {populated.map((group) => (
        <section key={group.key}>
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            <span
              aria-hidden="true"
              className={`size-2 rounded-[3px] ${group.accent}`}
            />
            {group.label}
            <span className="font-normal text-muted/70">
              {countLabel(
                groups[group.key].length,
                group.key === "actionItems" ? "item" : "entry",
                group.key === "actionItems" ? "items" : "entries",
              )}
            </span>
          </h3>
          <ul className="mt-3 space-y-3">
            <ItemsForGroup
              groupKey={group.key}
              groups={groups}
              context={context}
            />
          </ul>
        </section>
      ))}
    </div>
  );
}

export function hasAnyItems(groups: ItemGroups): boolean {
  return Object.values(groups).some((items) => items.length > 0);
}
