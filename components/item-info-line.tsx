"use client";

import { Fragment, useId, useState, type ReactNode } from "react";
import { UrgencyToggle } from "@/components/urgency-toggle";
import { citationSourceLabel, sourceLabel } from "@/lib/format";
import type { ActionSource, Citation } from "@/lib/meetings/contracts";
import type { ItemType } from "@/lib/meetings/item-types";

export type ItemInfoValue = {
  id: number;
  saidBy: string | null;
  owner: string | null;
  dueDate: string | null;
  involvedPeople: string[];
  citations: Citation[];
  isUrgent: boolean;
};

type InfoSegment = {
  key: string;
  node: ReactNode;
};

function Dot() {
  return (
    <span
      aria-hidden="true"
      className="select-none text-[11px] leading-[18px] text-muted/35"
    >
      ·
    </span>
  );
}

function MetaValue({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <span className="inline-flex min-w-0 items-baseline gap-1">
      <span className="shrink-0 text-[11px] font-semibold leading-[18px] text-muted">
        {label}:
      </span>
      <span
        className={`min-w-0 break-words text-[11px] leading-[18px] ${
          value ? "text-ink/85" : "italic text-muted/70"
        }`}
      >
        {value ?? "Not stated"}
      </span>
    </span>
  );
}

function CitationQuotes({ citations }: { citations: Citation[] }) {
  return (
    <ul className="mt-2.5 space-y-2 border-l-2 border-line pl-3.5">
      {citations.map((citation, index) => (
        <li key={`${citation.source}-${index}`} className="text-sm">
          <blockquote className="text-pretty leading-6 text-ink">
            &ldquo;{citation.quote}&rdquo;
          </blockquote>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
            <span>{citationSourceLabel(citation.source)}</span>
            {citation.speaker ? (
              <>
                <span aria-hidden="true">/</span>
                <span className="normal-case tracking-normal text-ink/70">
                  {citation.speaker}
                </span>
              </>
            ) : null}
            {citation.timestamp ? (
              <>
                <span aria-hidden="true">/</span>
                <span>{citation.timestamp}</span>
              </>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ItemInfoLine({
  item,
  type,
  source,
  showUrgency = true,
  trailing,
  className = "",
}: {
  item: ItemInfoValue;
  type: ItemType;
  source?: ActionSource | null;
  showUrgency?: boolean;
  trailing?: ReactNode;
  className?: string;
}) {
  const citationsPanelId = useId();
  const [citationsOpen, setCitationsOpen] = useState(false);
  const involved =
    item.involvedPeople.length > 0
      ? item.involvedPeople.join(", ")
      : null;
  const segments: InfoSegment[] = [
    {
      key: "said-by",
      node: <MetaValue label="Said by" value={item.saidBy} />,
    },
    {
      key: "responsible",
      node: <MetaValue label="Responsible" value={item.owner} />,
    },
    {
      key: "due",
      node: <MetaValue label="Due" value={item.dueDate} />,
    },
    {
      key: "involved",
      node: <MetaValue label="Involved" value={involved} />,
    },
  ];

  if (item.citations.length > 0) {
    segments.push({
      key: "citations",
      node: (
        <button
          type="button"
          onClick={() => setCitationsOpen((open) => !open)}
          aria-expanded={citationsOpen}
          aria-controls={citationsOpen ? citationsPanelId : undefined}
          className="inline-flex min-h-6 items-center text-[11px] font-semibold leading-[18px] text-muted underline-offset-2 transition-colors hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {item.citations.length === 1
            ? "1 citation"
            : `${item.citations.length} citations`}
        </button>
      ),
    });
  }

  if (source) {
    segments.push({
      key: "source",
      node: (
        <span className="text-[11px] leading-[18px] text-muted">
          {sourceLabel(source)}
        </span>
      ),
    });
  }

  if (showUrgency) {
    segments.push({
      key: "urgency",
      node: (
        <UrgencyToggle
          type={type}
          itemId={item.id}
          urgent={item.isUrgent}
        />
      ),
    });
  }

  if (trailing) {
    segments.push({ key: "trailing", node: trailing });
  }

  return (
    <div className={className}>
      <div
        role="group"
        aria-label="Item details"
        className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5"
      >
        {segments.map((segment, index) => (
          <Fragment key={segment.key}>
            {index > 0 ? <Dot /> : null}
            {segment.node}
          </Fragment>
        ))}
      </div>
      {citationsOpen ? (
        <div id={citationsPanelId}>
          <CitationQuotes citations={item.citations} />
        </div>
      ) : null}
    </div>
  );
}
