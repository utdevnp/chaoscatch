"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { buildDashboardHref } from "@/lib/dashboard-filters";
import type { ItemType } from "@/lib/meetings/item-types";
import type { DashboardDateFilterEntry } from "@/lib/meetings/read";

export function DashboardDateFilter({
  dateFilters,
  activeDate,
  scopeKey,
  activeType,
  activeName,
}: {
  dateFilters: DashboardDateFilterEntry[];
  activeDate: string | null;
  scopeKey: string;
  activeType: ItemType | null;
  activeName: string | null;
}) {
  const router = useRouter();
  const customDate =
    activeDate && /^\d{4}-\d{2}-\d{2}$/.test(activeDate) ? activeDate : "";

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
      <nav
        aria-label="Filter by date"
        className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1"
      >
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
          Date
        </span>
        {dateFilters.map((entry) => (
          <Link
            key={entry.key ?? "all"}
            href={buildDashboardHref({
              show: scopeKey,
              type: activeType,
              name: activeName,
              date: entry.key,
            })}
            aria-current={entry.active ? "page" : undefined}
            className={`inline-flex min-h-6 items-center text-[11px] font-semibold leading-5 underline-offset-4 transition-colors ${
              entry.active
                ? "text-accent underline decoration-accent/60"
                : "text-muted hover:text-ink hover:underline"
            }`}
          >
            {entry.label}
          </Link>
        ))}
      </nav>

      <div className="flex min-w-0 items-center gap-2">
        <label
          htmlFor="dashboard-custom-date"
          className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted"
        >
          Custom
        </label>
        <input
          id="dashboard-custom-date"
          type="date"
          value={customDate}
          onChange={(event) =>
            router.push(
              buildDashboardHref({
                show: scopeKey,
                type: activeType,
                name: activeName,
                date: event.target.value || null,
              }),
              { scroll: false },
            )
          }
          title="Pick a custom meeting date"
          className={`min-h-8 max-w-[min(190px,calc(100vw-6rem))] rounded-full border bg-white/40 px-3 text-[11px] font-medium text-ink outline-none transition-colors hover:border-accent/30 focus:border-accent/50 ${
            customDate ? "border-accent/40" : "border-line"
          }`}
        />
      </div>
    </div>
  );
}
