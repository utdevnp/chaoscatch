import Link from "next/link";
import { DashboardDateFilter } from "@/components/dashboard-date-filter";
import { DashboardNameFilter } from "@/components/dashboard-name-filter";
import { buildDashboardHref } from "@/lib/dashboard-filters";
import type { ItemType } from "@/lib/meetings/item-types";
import type {
  DashboardDateFilterEntry,
  DashboardTypeFilterEntry,
} from "@/lib/meetings/read";

export function DashboardFilters({
  typeFilters,
  nameOptions,
  activeName,
  activeType,
  activeDate,
  dateFilters,
  scopeKey,
}: {
  typeFilters: DashboardTypeFilterEntry[];
  nameOptions: string[];
  activeName: string | null;
  activeType: ItemType | null;
  activeDate: string | null;
  dateFilters: DashboardDateFilterEntry[];
  scopeKey: string;
}) {
  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <nav
          aria-label="Filter by item type"
          className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1"
        >
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
            Type
          </span>
          {typeFilters.map((entry) => {
            const href = buildDashboardHref({
              show: scopeKey,
              type: entry.type,
              name: activeName,
              date: activeDate,
            });

            return (
              <Link
                key={entry.type ?? "all"}
                href={href}
                aria-current={entry.active ? "page" : undefined}
                className={`inline-flex min-h-6 items-center gap-1 text-[11px] font-semibold leading-5 underline-offset-4 transition-colors ${
                  entry.active
                    ? "text-accent underline decoration-accent/60"
                    : "text-muted hover:text-ink hover:underline"
                }`}
              >
                {entry.label}
                <span
                  className={`font-mono text-[9px] font-medium ${
                    entry.active ? "text-accent/70" : "text-muted/60"
                  }`}
                >
                  {entry.count}
                </span>
              </Link>
            );
          })}
        </nav>

        <DashboardNameFilter
          nameOptions={nameOptions}
          selectedName={activeName}
          scopeKey={scopeKey}
          activeType={activeType}
          activeDate={activeDate}
        />
      </div>

      <DashboardDateFilter
        dateFilters={dateFilters}
        activeDate={activeDate}
        scopeKey={scopeKey}
        activeType={activeType}
        activeName={activeName}
      />
    </div>
  );
}
